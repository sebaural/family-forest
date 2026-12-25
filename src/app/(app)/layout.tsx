import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountStatusBanner } from "@/components/account/AccountStatusBanner";
import { SiteNav } from "@/components/landing/LandingHeader";
import { LandingFooter } from "@/components/landing/LandingSections";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { UserMenu } from "@/components/user/UserMenu";
import { auth } from "@/lib/auth";
import { sessionExpiredPath, sessionStatus } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/auth/sign-in");
  // A pre-Phase 6 ("legacy") token renders on: the page's first tRPC call gets
  // UNAUTHORIZED and goes through /api/session-expired with this page as the
  // callbackUrl, which upgrades the token and comes straight back. The layout
  // doesn't know the current path, so redirecting from here would lose it.
  const status = await sessionStatus(session.user.id, session.user.sid);
  if (status === "revoked" || status === "gone") redirect(sessionExpiredPath());

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 max-sm:gap-2 border-b border-gray-200 px-4 max-[359px]:px-2 dark:border-gray-800">
        <Link href="/dashboard" className="shrink-0">
          <Logo />
        </Link>
        <SiteNav />
        <div className="flex min-w-0 items-center gap-3 max-sm:gap-2">
          <UserMenu initialName={session.user.name ?? null} email={session.user.email ?? ""} />
          <ThemeToggle />
        </div>
      </header>
      <AccountStatusBanner />
      {children}
      <LandingFooter signedIn />
    </div>
  );
}
