import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { deleteAvatarFolder, deleteTreePhotos } from "@/lib/r2";
import { broadcastTreeEvent } from "@/lib/realtime";

/**
 * Deletes an account and everything it owns: the user row (trees, members,
 * sessions and subscription cascade), then the R2 photos of its trees and its
 * avatar folder, which live outside the database. Collaborators with one of
 * its trees open are sent back to their dashboard, and owners of trees it had
 * joined see their access list update. Its member records in other people's
 * trees stay, unlinked.
 *
 * `check` runs inside the transaction first (e.g. the typed email matches) and
 * may throw to cancel. Returns false when the user no longer exists.
 */
export async function deleteUserCompletely(
  userId: string,
  check?: (tx: Prisma.TransactionClient) => Promise<void>,
): Promise<boolean> {
  const result = await db.$transaction(async (tx) => {
    await check?.(tx);
    const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) return null;
    const [owned, shared] = await Promise.all([
      tx.familyTree.findMany({ where: { ownerId: userId }, select: { id: true } }),
      tx.treeCollaborator.findMany({ where: { userId }, select: { treeId: true } }),
    ]);
    await tx.user.delete({ where: { id: userId } });
    return {
      ownedTreeIds: owned.map((tree) => tree.id),
      sharedTreeIds: shared.map((row) => row.treeId),
    };
  });
  if (!result) return false;

  for (const treeId of result.ownedTreeIds) await deleteTreePhotos(treeId);
  await Promise.all(
    [...result.ownedTreeIds, ...result.sharedTreeIds].map((treeId) =>
      broadcastTreeEvent(treeId, "access_changed"),
    ),
  );
  await deleteAvatarFolder(userId);
  return true;
}
