import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { PUBLIC_USER_SELECT, toPublicUser } from "@/lib/user-picture";
import { getPlanLimits } from "@/lib/plan-limits";
import { isReadOnly } from "@/server/account-status";
import { deleteTreePhotos, isR2Configured } from "@/lib/r2";
import { broadcastTreeEvent } from "@/lib/realtime";
import { assertTreeAccess, canCreateTree, CREATE_TREE_FORBIDDEN } from "@/server/access";
import { linkedGenders } from "@/server/linked-gender";
import { protectedProcedure, router } from "@/server/trpc";

const treeId = z.cuid();
const name = z.string().trim().min(1).max(120);
const description = z.string().trim().max(1000);

export const treesRouter = router({
  create: protectedProcedure
    .input(z.object({ name, description: description.optional() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      if (!(await canCreateTree(userId))) {
        throw new TRPCError({ code: "FORBIDDEN", message: CREATE_TREE_FORBIDDEN });
      }
      const [limits, owned] = await Promise.all([
        getPlanLimits(userId),
        db.familyTree.count({ where: { ownerId: userId } }),
      ]);
      if (owned >= limits.trees) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Upgrade to Pro to create more trees" });
      }
      return db.familyTree.create({
        data: { name: input.name, description: input.description, ownerId: userId },
      });
    }),

  list: protectedProcedure.query(({ ctx }) => {
    const userId = ctx.session.user.id;
    return db.familyTree.findMany({
      where: { OR: [{ ownerId: userId }, { collaborators: { some: { userId, approvedAt: { not: null } } } }] },
      select: {
        id: true,
        name: true,
        description: true,
        ownerId: true,
        createdAt: true,
        _count: { select: { members: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }),

  get: protectedProcedure.input(z.object({ treeId })).query(async ({ ctx, input }) => {
    const { ownerId, role } = await assertTreeAccess(input.treeId, ctx.session.user.id);
    // The database is a slow round trip away, so everything runs side by side. Separate
    // queries rather than one nested include: Prisma loads included relations one by one.
    const [tree, members, { collaborators, genders }, limits, ownerMemberCount, locked] = await Promise.all([
      db.familyTree.findUniqueOrThrow({
        where: { id: input.treeId },
        include: { owner: { select: PUBLIC_USER_SELECT } },
      }),
      db.member.findMany({
        where: { treeId: input.treeId },
        select: { id: true, firstName: true, lastName: true },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      }),
      db.treeCollaborator
        .findMany({
          where: { treeId: input.treeId, approvedAt: { not: null } },
          select: {
            role: true,
            createdAt: true,
            user: { select: PUBLIC_USER_SELECT },
          },
        })
        .then(async (collaborators) => ({
          collaborators,
          genders: await linkedGenders([ownerId, ...collaborators.map((c) => c.user.id)]),
        })),
      // The member cap follows the tree owner's plan, not the caller's.
      getPlanLimits(ownerId),
      // The member cap counts every tree the owner has; a read-only owner locks the tree.
      db.member.count({ where: { tree: { ownerId } } }),
      isReadOnly(ownerId),
    ]);
    return {
      ...tree,
      members,
      ownerMemberCount,
      locked,
      owner: toPublicUser(tree.owner, genders.get(tree.owner.id)),
      collaborators: collaborators.map((c) => ({ ...c, user: toPublicUser(c.user, genders.get(c.user.id)) })),
      role,
      memberLimit: limits.members,
      collaboratorLimit: limits.collaborators,
      photoUploadsEnabled: isR2Configured(),
    };
  }),

  update: protectedProcedure
    .input(
      z.object({
        treeId,
        name: name.optional(),
        // null clears the description
        description: description.nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertTreeAccess(input.treeId, ctx.session.user.id, "OWNER");
      const updated = await db.familyTree.update({
        where: { id: input.treeId },
        data: { name: input.name, description: input.description },
      });
      await broadcastTreeEvent(input.treeId, "members_changed");
      return updated;
    }),

  delete: protectedProcedure.input(z.object({ treeId })).mutation(async ({ ctx, input }) => {
    // Allowed on a locked tree, so a read-only owner can still remove their data.
    await assertTreeAccess(input.treeId, ctx.session.user.id, "OWNER", { allowLocked: true });
    // Members, relationships, invitations and collaborators cascade.
    await db.familyTree.delete({ where: { id: input.treeId } });
    // Pictures live in R2, outside the cascade.
    await deleteTreePhotos(input.treeId);
    // Collaborators' open workspaces refetch, get NOT_FOUND and leave.
    await broadcastTreeEvent(input.treeId, "access_changed");
    return { id: input.treeId };
  }),
});
