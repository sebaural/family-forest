import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsClose } from "@/components/settings/SettingsClose";
import { SettingsNav } from "@/components/settings/SettingsNav";
import { auth } from "@/lib/auth";
import { ownsTree } from "@/server/access";
import { isSiteOwner } from "@/server/site-owner";

export const metadata: Metadata = {
  title: { template: "%s · Settings · FamilyForest", default: "Settings · FamilyForest" },
  description: "Manage your FamilyForest profile, security, notifications and account.",
};

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/auth/sign-in");
  const showApprovals = await ownsTree(session.user.id);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:flex-row dark:text-[rgb(142,162,203)]">
      <aside className="sm:w-48 sm:shrink-0">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h1 className="text-xl font-semibold">Settings</h1>
          <SettingsClose />
        </div>
        <SettingsNav showApprovals={showApprovals} showOwnerDashboard={isSiteOwner(session.user.id)} />
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </main>
  );
}
