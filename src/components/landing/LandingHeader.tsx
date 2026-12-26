import Link from "next/link";
import { signOutAction } from "@/app/(app)/actions";
import { navLink } from "@/components/landing/LandingSections";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { primaryButton } from "@/components/ui/styles";

function NavLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} data-label={label} className={`${navLink} inline-flex whitespace-nowrap`}>
      {label}
    </a>
  );
}

/** The site links shared by this header and the app's; phones have them in the footer only. */
export function SiteNav() {
  return (
    <nav aria-label="Main" className="ml-auto mr-2 hidden items-center gap-6 md:flex">
      <NavLink href="/#features" label="Features" />
      <NavLink href="/#how-it-works" label="How it works" />
      <NavLink href="/#pricing" label="Pricing" />
    </nav>
  );
}

/** Header of every page outside the app area. Signed-in visitors get Sign out / "Your trees" in place of Sign in / Start free. */
export function LandingHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/85 backdrop-blur dark:bg-[#0f1418]/85 dark:border-gray-800">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 max-sm:gap-1.5">
        <Link href="/" className="shrink-0">
          <Logo />
        </Link>
        <SiteNav />
        <div className="flex items-center gap-2 sm:gap-3">
          {signedIn ? (
            <>
              <form action={signOutAction}>
                <button type="submit" data-label="Sign out" className={`${navLink} inline-flex`}>
                  Sign out
                </button>
              </form>
              <Link
                href="/tree"
                prefetch={false}
                className={`${primaryButton} whitespace-nowrap max-sm:px-2.5 max-sm:py-1.5 max-sm:text-xs`}
              >
                Your trees
              </Link>
            </>
          ) : (
            <>
              <Link href="/auth/sign-in" data-label="Sign in" className={`${navLink} hidden sm:inline-flex`}>
                Sign in
              </Link>
              <Link href="/auth/sign-up" className={`${primaryButton} whitespace-nowrap`}>
                {/* One span: the button is a flex container, and its gap would split the words. */}
                <span>
                  Start free<span className="hidden sm:inline"> tree</span>
                </span>
              </Link>
            </>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
