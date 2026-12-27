import type { Gender } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * The gender each account's default avatar follows: the one set in its profile,
 * else that of the tree member it's linked to. Users without either, or whose
 * linked members disagree, are left out: they get the neutral avatar.
 */
export async function linkedGenders(userIds: string[]): Promise<Map<string, Gender>> {
  const genders = new Map<string, Gender>();
  if (userIds.length === 0) return genders;

  const ids = Array.from(new Set(userIds));
  const [accounts, members] = await Promise.all([
    db.user.findMany({ where: { id: { in: ids }, gender: { not: null } }, select: { id: true, gender: true } }),
    db.member.findMany({
      where: { userId: { in: ids }, gender: { not: null } },
      select: { userId: true, gender: true },
      distinct: ["userId", "gender"],
    }),
  ]);
  const conflicting = new Set<string>();
  for (const { userId, gender } of members) {
    if (!userId || !gender) continue;
    if (genders.has(userId)) conflicting.add(userId);
    genders.set(userId, gender);
  }
  conflicting.forEach((userId) => genders.delete(userId));
  for (const { id, gender } of accounts) if (gender) genders.set(id, gender);
  return genders;
}
