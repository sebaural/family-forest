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

/** Only tree owners answer approval requests, so only they get Settings › Approvals. */
export async function ownsTree(userId: string): Promise<boolean> {
  const tree = await db.familyTree.findFirst({ where: { ownerId: userId }, select: { id: true } });
  return tree !== null;
}
