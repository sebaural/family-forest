import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export { memberLabel, RELATIONSHIP_NOUN, relationshipPhrase } from "@/lib/activity-text";

export const ACTIVITY_ACTIONS = [
  "MEMBER_ADDED",
  "MEMBER_UPDATED",
  "MEMBER_DELETED",
  "RELATIONSHIP_ADDED",
  "RELATIONSHIP_UPDATED",
  "RELATIONSHIP_REMOVED",
] as const;
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

/** The acting user's display name, snapshotted into the description. */
export async function actorLabel(userId: string): Promise<string> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
  return user?.name?.trim() || user?.email || "Someone";
}

/** Writes an entry inside the caller's transaction, so it commits with the change. */
export function logActivity(
  tx: Prisma.TransactionClient,
  entry: { treeId: string; actorId: string; action: ActivityAction; description: string },
) {
  return tx.activityLog.create({ data: entry });
}
