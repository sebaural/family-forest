import type { Metadata } from "next";
import { DemoTree } from "@/components/demo/DemoTree";
import { SiteShell } from "@/components/landing/SiteShell";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Live demo · FamilyForest",
  description:
    "Try FamilyForest on a sample family tree, without signing up. Add people, link them and export the tree.",
};

export default async function DemoPage() {
  const session = await auth();
  return (
    <SiteShell>
      <DemoTree signedIn={!!session?.user} />
    </SiteShell>
  );
}
