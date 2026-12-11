import { randomBytes } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { env } from "@/env";
import { db } from "@/lib/db";
import { sendApprovalRequestEmail } from "@/lib/email";
import { broadcastTreeEvent } from "@/lib/realtime";
import { assertTreeAccess } from "@/server/access";
import { isReadOnly } from "@/server/account-status";
import { protectedProcedure, router } from "@/server/trpc";

/**
 * A tree's reusable share link. Opening it lets a signed-in person ask to join
 * as a viewer; nobody gets in until the owner approves (TreeCollaborator with
 * approvedAt null, the same queue as invites sent by collaborators).
 */

/** How many share-link requests may wait on one tree, so a leaked link can't flood the owner. */
const MAX_PENDING_JOIN_REQUESTS = 20;

const INACTIVE = "This link is no longer active";

const newToken = () => randomBytes(32).toString("base64url");

export const joinUrl = (token: string) => new URL(`/join/${token}`, env.NEXT_PUBLIC_APP_URL).toString();

const treeInput = z.object({ treeId: z.cuid() });

export const joinLinkRouter = router({
  /** The link, if it's on; everyone with access may share it, only the owner manages it. */
  get: protectedProcedure.input(treeInput).query(async ({ ctx, input }) => {
    const { role } = await assertTreeAccess(input.treeId, ctx.session.user.id);
    const tree = await db.familyTree.findUniqueOrThrow({
      where: { id: input.treeId },
      select: { joinToken: true },
    });
    return { url: tree.joinToken ? joinUrl(tree.joinToken) : null, canManage: role === "OWNER" };
  }),

  /** Turns the link on, keeping the current one if it's already on. */
  enable: protectedProcedure.input(treeInput).mutation(async ({ ctx, input }) => {
    await assertTreeAccess(input.treeId, ctx.session.user.id, "OWNER");
    const tree = await db.familyTree.findUniqueOrThrow({
      where: { id: input.treeId },
      select: { joinToken: true },
    });
    if (tree.joinToken) return { url: joinUrl(tree.joinToken) };
    // Only set it if still unset, so two tabs opening the menu agree on one link.
    await db.familyTree.updateMany({
      where: { id: input.treeId, joinToken: null },
      data: { joinToken: newToken() },
    });
    const fresh = await db.familyTree.findUniqueOrThrow({
      where: { id: input.treeId },
      select: { joinToken: true },
    });
    return { url: fresh.joinToken ? joinUrl(fresh.joinToken) : null };
  }),

  /** A new link; the old one stops working. */
  reset: protectedProcedure.input(treeInput).mutation(async ({ ctx, input }) => {
    await assertTreeAccess(input.treeId, ctx.session.user.id, "OWNER");
    const token = newToken();
    await db.familyTree.update({ where: { id: input.treeId }, data: { joinToken: token } });
    return { url: joinUrl(token) };
  }),

  disable: protectedProcedure.input(treeInput).mutation(async ({ ctx, input }) => {
    await assertTreeAccess(input.treeId, ctx.session.user.id, "OWNER");
    await db.familyTree.update({ where: { id: input.treeId }, data: { joinToken: null } });
    return { url: null };
  }),

  /** Asks to join the link's tree as a viewer, pending the owner's approval. */
  request: protectedProcedure
    .input(z.object({ token: z.string().min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const tree = await db.familyTree.findUnique({
        where: { joinToken: input.token },
        select: {
          id: true,
          name: true,
          ownerId: true,
          owner: { select: { email: true } },
          collaborators: { where: { userId }, select: { approvedAt: true } },
        },
      });
      if (!tree) throw new TRPCError({ code: "NOT_FOUND", message: INACTIVE });

      const existing = tree.collaborators[0];
      if (tree.ownerId === userId || existing?.approvedAt) {
        return { status: "member" as const, treeId: tree.id };
      }
      if (existing) return { status: "pending" as const, treeId: tree.id };
      if (await isReadOnly(tree.ownerId)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This tree isn't accepting new members right now",
        });
      }

      const user = await db.user.findUniqueOrThrow({
        where: { id: userId },
        select: { name: true, email: true },
      });
      const created = await db.$transaction(async (tx) => {
        // Lock the tree row so parallel requests can't slip past the cap.
        await tx.$queryRaw`SELECT id FROM "FamilyTree" WHERE id = ${tree.id} FOR UPDATE`;
        const waiting = await tx.treeCollaborator.count({
          where: { treeId: tree.id, approvedAt: null, viaJoinLink: true },
        });
        if (waiting >= MAX_PENDING_JOIN_REQUESTS) {
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: "This tree has too many requests waiting. Please try again later.",
          });
        }
        const result = await tx.treeCollaborator.createMany({
          data: [{ treeId: tree.id, userId, role: "VIEWER", approvedAt: null, viaJoinLink: true }],
          skipDuplicates: true,
        });
        return result.count > 0;
      });

      if (created) {
        await broadcastTreeEvent(tree.id, "access_changed");
        // An action for the owner, so it's sent whatever their notification settings.
        await sendApprovalRequestEmail({
          to: tree.owner.email,
          personName: user.name ?? user.email,
          personEmail: user.email,
          treeName: tree.name,
        });
      }
      return { status: "pending" as const, treeId: tree.id };
    }),
});
