import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApprovalSettings } from "@/components/settings/ApprovalSettings";
import { auth } from "@/lib/auth";
import { ownsTree } from "@/server/access";

export const metadata: Metadata = { title: "Approvals" };

export default async function ApprovalSettingsPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/sign-in");
  if (!(await ownsTree(session.user.id))) redirect("/settings/profile");

  return <ApprovalSettings />;
}
