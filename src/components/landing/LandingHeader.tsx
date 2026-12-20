import Link from "next/link";
import { SoonBadge, navLink } from "@/components/landing/LandingSections";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { primaryButton } from "@/components/ui/styles";

function NavLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} data-label={label} className={`${navLink} inline-flex`}>
      {label}
    </a>
  );
}

/** Landing page header. Signed-in visitors get "Your trees" in place of Sign in / Start free. */
export function LandingHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/85 backdrop-blur dark:bg-[#0f1418]/85 dark:border-gray-800">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="whitespace-nowrap font-semibold">
          🌳 FamilyForest
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
          <NavLink href="#features" label="Features" />
          <NavLink href="#how-it-works" label="How it works" />
          <NavLink href="#pricing" label="Pricing" />
          <span
            aria-disabled="true"
            className="flex items-center gap-1.5 text-sm text-gray-400 dark:text-gray-500"
          >
            Interactive demo <SoonBadge />
          </span>
          <span
            aria-disabled="true"
            className="flex items-center gap-1.5 text-sm text-gray-400 dark:text-gray-500"
          >
            Print shop <SoonBadge />
          </span>
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          {signedIn ? (
            <Link href="/dashboard" className={`${primaryButton} whitespace-nowrap`}>
              Your trees
            </Link>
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
        </div>
      </div>
    </header>
  );
}
