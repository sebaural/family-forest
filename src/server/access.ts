import { TRPCError } from "@trpc/server";
import { TREE_LOCKED } from "@/lib/account-lifecycle";
import { db } from "@/lib/db";
import { isReadOnly } from "@/server/account-status";
import { isWriting } from "@/server/request-context";

const ROLE_RANK = { VIEWER: 0, EDITOR: 1, OWNER: 2 } as const;

export type TreeRole = keyof typeof ROLE_RANK;

/**
 * Resolves the caller's role on a tree. Callers with no access get NOT_FOUND
 * (so tree ids don't leak); callers whose role is below `minRole` get FORBIDDEN.
 * In a mutation, a tree whose owner's account is read-only (free year over,
 * unpaid) is locked for everyone: FORBIDDEN, unless `allowLocked` (the owner
 * deleting their own tree).
 */
export async function assertTreeAccess(
  treeId: string,
  userId: string,
  minRole: TreeRole = "VIEWER",
  { allowLocked = false }: { allowLocked?: boolean } = {},
): Promise<{ ownerId: string; role: TreeRole }> {
  const tree = await db.familyTree.findUnique({
    where: { id: treeId },
    select: { ownerId: true, collaborators: { where: { userId, approvedAt: { not: null } }, select: { role: true } } },
  });

  const role: TreeRole | undefined =
    tree?.ownerId === userId ? "OWNER" : tree?.collaborators[0]?.role;
  if (!tree || !role) throw new TRPCError({ code: "NOT_FOUND", message: "Tree not found" });

  if (ROLE_RANK[role] < ROLE_RANK[minRole]) {
    throw new TRPCError({ code: "FORBIDDEN", message: "You don't have permission to do that" });
  }
  if (isWriting() && !allowLocked && (await isReadOnly(tree.ownerId))) {
    throw new TRPCError({ code: "FORBIDDEN", message: TREE_LOCKED });
  }
  return { ownerId: tree.ownerId, role };
}

export const CREATE_TREE_FORBIDDEN = "Only tree Owners and Editors can create a new tree.";

/**
 * Only an account that owns a tree or is an approved Editor on one may start a
 * new tree. Viewers and new accounts join existing trees by invitation. Admins
 * are exempt so a tree can always be started.
 */
export async function canCreateTree(userId: string): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      _count: {
        select: {
          trees: true,
          collaborations: { where: { role: "EDITOR", approvedAt: { not: null } } },
        },
      },
    },
  });
  if (!user) return false;
  return user.role === "ADMIN" || user._count.trees > 0 || user._count.collaborations > 0;
}

/** Only tree owners answer approval requests, so only they get Settings › Approvals. */
export async function ownsTree(userId: string): Promise<boolean> {
  const tree = await db.familyTree.findFirst({ where: { ownerId: userId }, select: { id: true } });
  return tree !== null;
}
