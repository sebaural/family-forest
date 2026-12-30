import "server-only";
import { env } from "@/env";
import { db } from "@/lib/db";
import { PUBLIC_USER_SELECT, toPublicUser } from "@/lib/user-picture";
import { linkedGenders } from "@/server/linked-gender";

/**
 * True only for the one account named by SITE_OWNER_USER_ID. Ids are never
 * reused, unlike email addresses. While the variable is unset, nobody matches.
 */
export function isSiteOwner(userId: string | undefined): boolean {
  return !!env.SITE_OWNER_USER_ID && userId === env.SITE_OWNER_USER_ID;
}

/**
 * Every account and a summary of its trees, for /owner-dashboard. It has no
 * access check of its own: call it only after isSiteOwner. It must not return
 * anything about the people inside a tree beyond how many there are.
 */
export async function getSiteOverview() {
  const users = await db.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      ...PUBLIC_USER_SELECT,
      createdAt: true,
      userSessions: { select: { lastSeenAt: true }, orderBy: { lastSeenAt: "desc" }, take: 1 },
      trees: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          createdAt: true,
          _count: { select: { members: true } },
          collaborators: {
            orderBy: { createdAt: "asc" },
            select: { role: true, approvedAt: true, user: { select: { id: true, name: true, email: true } } },
          },
        },
      },
      collaborations: {
        orderBy: { createdAt: "asc" },
        select: {
          role: true,
          approvedAt: true,
          tree: { select: { id: true, name: true, owner: { select: { name: true, email: true } } } },
        },
      },
    },
  });
  const genders = await linkedGenders(users.map((user) => user.id));

  // Every tree has an owner, so the owned trees add up to all of them.
  const trees = users.flatMap((user) => user.trees);
  return {
    totals: {
      users: users.length,
      trees: trees.length,
      people: trees.reduce((sum, tree) => sum + tree._count.members, 0),
    },
    users: users.map((user) => ({
      ...toPublicUser(user, genders.get(user.id)),
      joinedAt: user.createdAt,
      lastActiveAt: user.userSessions[0]?.lastSeenAt ?? null,
      trees: user.trees,
      sharedWithThem: user.collaborations,
    })),
  };
}

export type SiteUser = Awaited<ReturnType<typeof getSiteOverview>>["users"][number];
