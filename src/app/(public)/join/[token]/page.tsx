import type { Metadata, Route } from "next";
import Link from "next/link";
import { JoinRequest } from "@/app/(public)/join/[token]/join-request";
import { mutedText, primaryButton, secondaryButton } from "@/components/ui/styles";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// Generic on purpose: link previews and signed-out visitors never see the tree's name.
export const metadata: Metadata = {
  title: "Join a family tree · FamilyForest",
  description: "You've been invited to a family tree on FamilyForest.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Join our family tree on FamilyForest",
    description: "You've been invited to a family tree on FamilyForest.",
  },
};

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-4 py-10">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children}
    </main>
  );
}

export default async function JoinPage({ params }: { params: { token: string } }) {
  const token = decodeURIComponent(params.token);
  const tree =
    token.length <= 200
      ? await db.familyTree.findUnique({
          where: { joinToken: token },
          select: { id: true, name: true, ownerId: true, owner: { select: { name: true, email: true } } },
        })
      : null;
  if (!tree) {
    return (
      <Shell title="Link no longer active">
        <p className={mutedText}>This share link was turned off or replaced by a newer one.</p>
        <p className={mutedText}>Ask whoever shared it for a new link.</p>
        <Link href="/" className={`${secondaryButton} self-start`}>
          Go to FamilyForest
        </Link>
      </Shell>
    );
  }

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    const callbackUrl = `/join/${encodeURIComponent(token)}`;
    return (
      <Shell title="You're invited">
        <p>You&apos;ve been invited to a family tree on FamilyForest.</p>
        <p className={mutedText}>
          Sign in, or create a free account, to ask to join. The tree&apos;s owner approves each new member.
        </p>
        <div className="flex gap-2">
          <Link
            href={`/auth/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}` as Route}
            className={primaryButton}
          >
            Sign in
          </Link>
          <Link
            href={`/auth/sign-up?callbackUrl=${encodeURIComponent(callbackUrl)}` as Route}
            className={secondaryButton}
          >
            Create account
          </Link>
        </div>
      </Shell>
    );
  }

  const access =
    tree.ownerId === userId
      ? { approvedAt: new Date() }
      : await db.treeCollaborator.findUnique({
          where: { treeId_userId: { treeId: tree.id, userId } },
          select: { approvedAt: true },
        });
  const ownerName = tree.owner.name ?? tree.owner.email;

  if (access?.approvedAt) {
    return (
      <Shell title="You're already a member">
        <p className={mutedText}>You already have access to {tree.name}.</p>
        <Link href={`/tree/${tree.id}` as Route} className={`${primaryButton} self-start`}>
          Open tree
        </Link>
      </Shell>
    );
  }

  return (
    <Shell title="Join this family tree">
      <p>
        <strong>{ownerName}</strong> owns <strong>{tree.name}</strong>. Ask to join as a viewer; you can see
        the tree once they approve.
      </p>
      <JoinRequest token={token} ownerName={ownerName} alreadyPending={Boolean(access)} />
    </Shell>
  );
}
