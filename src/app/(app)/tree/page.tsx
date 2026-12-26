import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

/** "Your trees" links land here: forwards to the tree that changed last. */
export default async function LatestTreePage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/sign-in");
  const userId = session.user.id;

  const trees = await db.familyTree.findMany({
    where: { OR: [{ ownerId: userId }, { collaborators: { some: { userId, approvedAt: { not: null } } } }] },
    select: {
      id: true,
      updatedAt: true,
      // Member and relationship edits don't touch the tree's updatedAt.
      activity: { select: { createdAt: true }, orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  const [latest] = trees
    .map(({ id, updatedAt, activity }) => ({
      id,
      changedAt: Math.max(updatedAt.getTime(), activity[0]?.createdAt.getTime() ?? 0),
    }))
    .sort((a, b) => b.changedAt - a.changedAt);

  // The dashboard handles onboarding, pending approvals and the empty state.
  redirect(latest ? `/tree/${latest.id}` : "/dashboard");
}
