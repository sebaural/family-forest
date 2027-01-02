import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { memberFullName } from "@/lib/member-format";
import { COUPLE_KINDS } from "@/lib/relationship-kind";
import { buildKinship, edgeAsKind, kindError, subjectView } from "@/lib/relationship-rules";
import { CYCLE_ERROR_MESSAGE } from "@/lib/trpc-error";
import { broadcastTreeEvent } from "@/lib/realtime";
import { actorLabel, logActivity, RELATIONSHIP_NOUN, relationshipPhrase } from "@/server/activity";
import { assertTreeAccess } from "@/server/access";
import { wouldCreateCycle } from "@/server/relationship-graph";
import { protectedProcedure, router } from "@/server/trpc";

export const relationshipsRouter = router({
  add: protectedProcedure
    .input(
      z.object({
        treeId: z.cuid(),
        fromId: z.cuid(),
        toId: z.cuid(),
        type: z.enum(["PARENT_CHILD", ...COUPLE_KINDS]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { treeId, fromId, toId, type } = input;
      // Viewers may link only themselves to others; removing a link stays with editors.
      const { role } = await assertTreeAccess(treeId, ctx.session.user.id, "VIEWER");

      if (fromId === toId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "A person cannot be linked to themselves",
        });
      }

      const [people, edges] = await Promise.all([
        db.member.findMany({
          where: { treeId, id: { in: [fromId, toId] } },
          select: { id: true, firstName: true, middleName: true, lastName: true, birthDate: true, userId: true },
        }),
        db.relationship.findMany({ where: { treeId }, select: { type: true, fromId: true, toId: true } }),
      ]);
      const from = people.find((member) => member.id === fromId);
      const to = people.find((member) => member.id === toId);
      if (!from || !to) throw new TRPCError({ code: "NOT_FOUND", message: "Member not found" });
      if (role === "VIEWER" && !people.some((member) => member.userId === ctx.session.user.id)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Viewers can only add relationships between themselves and another member",
        });
      }

      // The same rules the Add relationship dialog applies.
      const { personId, kind } = edgeAsKind(input);
      const [person, relative] = personId === from.id ? [from, to] : [to, from];
      const ruleError = kindError(subjectView(buildKinship(edges), person), relative, kind);
      if (ruleError) throw new TRPCError({ code: "BAD_REQUEST", message: ruleError });

      if (type === "PARENT_CHILD" && (await wouldCreateCycle(treeId, fromId, toId))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: CYCLE_ERROR_MESSAGE });
      }

      // Couples are symmetric, so B→A duplicates A→B.
      const pairs =
        type === "PARENT_CHILD"
          ? [{ fromId, toId }]
          : [
              { fromId, toId },
              { fromId: toId, toId: fromId },
            ];
      const existing = await db.relationship.findFirst({
        where: { treeId, type, OR: pairs },
        select: { id: true },
      });
      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "This relationship already exists" });
      }

      const actor = await actorLabel(ctx.session.user.id);
      const created = await db.$transaction(async (tx) => {
        const relationship = await tx.relationship.create({ data: { treeId, fromId, toId, type } });
        await logActivity(tx, {
          treeId,
          actorId: ctx.session.user.id,
          action: "RELATIONSHIP_ADDED",
          description: `${actor} linked ${relationshipPhrase(type, from, to)}`,
        });
        return relationship;
      });
      await broadcastTreeEvent(treeId, "members_changed");
      return created;
    }),

  /** Changes how a couple is linked, e.g. from spouses to divorced. */
  setType: protectedProcedure
    .input(z.object({ relationshipId: z.cuid(), type: z.enum(COUPLE_KINDS) }))
    .mutation(async ({ ctx, input }) => {
      const relationship = await db.relationship.findUnique({
        where: { id: input.relationshipId },
        include: {
          from: { select: { firstName: true, middleName: true, lastName: true } },
          to: { select: { firstName: true, middleName: true, lastName: true } },
        },
      });
      if (!relationship) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Relationship not found" });
      }
      const { from, to, ...current } = relationship;
      await assertTreeAccess(current.treeId, ctx.session.user.id, "EDITOR");
      if (current.type === "PARENT_CHILD") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "A parent link can't become a couple" });
      }
      if (current.type === input.type) return current;

      const actor = await actorLabel(ctx.session.user.id);
      const updated = await db.$transaction(async (tx) => {
        const saved = await tx.relationship.update({
          where: { id: current.id },
          data: { type: input.type },
        });
        await logActivity(tx, {
          treeId: current.treeId,
          actorId: ctx.session.user.id,
          action: "RELATIONSHIP_UPDATED",
          description: `${actor} marked ${relationshipPhrase(input.type, from, to)}`,
        });
        return saved;
      });
      await broadcastTreeEvent(current.treeId, "members_changed");
      return updated;
    }),

  remove: protectedProcedure
    .input(z.object({ relationshipId: z.cuid() }))
    .mutation(async ({ ctx, input }) => {
      const relationship = await db.relationship.findUnique({
        where: { id: input.relationshipId },
        select: {
          treeId: true,
          type: true,
          from: { select: { firstName: true, middleName: true, lastName: true } },
          to: { select: { firstName: true, middleName: true, lastName: true } },
        },
      });
      if (!relationship) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Relationship not found" });
      }
      await assertTreeAccess(relationship.treeId, ctx.session.user.id, "EDITOR");
      const actor = await actorLabel(ctx.session.user.id);
      const { from, to, type } = relationship;
      const between =
        type === "PARENT_CHILD"
          ? `between ${memberFullName(from)} and their child ${memberFullName(to)}`
          : `between ${memberFullName(from)} and ${memberFullName(to)}`;
      await db.$transaction(async (tx) => {
        await tx.relationship.delete({ where: { id: input.relationshipId } });
        await logActivity(tx, {
          treeId: relationship.treeId,
          actorId: ctx.session.user.id,
          action: "RELATIONSHIP_REMOVED",
          description: `${actor} removed the ${RELATIONSHIP_NOUN[type]} ${between}`,
        });
      });
      await broadcastTreeEvent(relationship.treeId, "members_changed");
      return { id: input.relationshipId };
    }),

  list: protectedProcedure.input(z.object({ treeId: z.cuid() })).query(async ({ ctx, input }) => {
    await assertTreeAccess(input.treeId, ctx.session.user.id);
    return db.relationship.findMany({ where: { treeId: input.treeId } });
  }),
});
