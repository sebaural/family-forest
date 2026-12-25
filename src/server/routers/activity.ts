import { z } from "zod";
import { db } from "@/lib/db";
import { userPictureOrDefault } from "@/lib/user-picture";
import { assertTreeAccess } from "@/server/access";
import { linkedGenders } from "@/server/linked-gender";
import { protectedProcedure, router } from "@/server/trpc";

export const ACTIVITY_LIMIT = 50;

export const activityRouter = router({
  /** The 50 newest entries, newest first. Only the tree owner can read them. */
  list: protectedProcedure.input(z.object({ treeId: z.cuid() })).query(async ({ ctx, input }) => {
    await assertTreeAccess(input.treeId, ctx.session.user.id, "OWNER");
    const entries = await db.activityLog.findMany({
      where: { treeId: input.treeId },
      orderBy: { createdAt: "desc" },
      take: ACTIVITY_LIMIT,
      select: {
        id: true,
        action: true,
        description: true,
        createdAt: true,
        actor: { select: { id: true, name: true, email: true, image: true, avatarUrl: true } },
      },
    });
    const genders = await linkedGenders(entries.flatMap(({ actor }) => (actor ? [actor.id] : [])));
    return entries.map(({ actor, ...entry }) => ({
      ...entry,
      actorName: actor ? actor.name?.trim() || actor.email : "Deleted user",
      actorImage: actor ? userPictureOrDefault(actor, genders.get(actor.id)) : null,
    }));
  }),
});
