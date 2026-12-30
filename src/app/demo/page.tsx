import { DemoTree } from "@/components/demo/DemoTree";
import { SiteShell } from "@/components/landing/SiteShell";
import { auth } from "@/lib/auth";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata({
  title: "Try the family tree maker, no sign-up · FamilyForest",
  description:
    "Try the FamilyForest family tree maker on a sample family, without signing up. Add people, link them and export the tree.",
  path: "/demo",
});

export default async function DemoPage() {
  const session = await auth();
  return (
    <SiteShell>
      <DemoTree signedIn={!!session?.user} />
    </SiteShell>
  );
}
