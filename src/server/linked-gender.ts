import type { Gender } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * Accounts have no gender of their own, so their default avatar follows the tree
 * member they're linked to. Users with no linked member that has a gender, or
 * with linked members that disagree, are left out: they get the neutral avatar.
 */
export async function linkedGenders(userIds: string[]): Promise<Map<string, Gender>> {
  const genders = new Map<string, Gender>();
  if (userIds.length === 0) return genders;

  const members = await db.member.findMany({
    where: { userId: { in: Array.from(new Set(userIds)) }, gender: { not: null } },
    select: { userId: true, gender: true },
    distinct: ["userId", "gender"],
  });
  const conflicting = new Set<string>();
  for (const { userId, gender } of members) {
    if (!userId || !gender) continue;
    if (genders.has(userId)) conflicting.add(userId);
    genders.set(userId, gender);
  }
  conflicting.forEach((userId) => genders.delete(userId));
  return genders;
}
