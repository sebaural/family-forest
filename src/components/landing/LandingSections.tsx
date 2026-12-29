import type { Route } from "next";
import Link from "next/link";
import { signOutAction } from "@/app/(app)/actions";
import { CookieSettingsButton } from "@/components/analytics/CookieSettingsButton";
import { HeroTreeAnimation } from "@/components/landing/HeroTreeAnimation";
import { Logo } from "@/components/ui/Logo";
import { primaryButton, secondaryButton } from "@/components/ui/styles";
import { env } from "@/env";

/** Shared landing-page pieces: card surface, section heading and the "Coming soon" badge. */
export const landingCard =
  "rounded-[2px] border border-[rgb(102,156,91)] bg-white p-5 dark:border-[rgba(107,131,182,0.6)] dark:bg-gray-900/60";

export function SoonBadge() {
  return (
    <span className="rounded-full border border-amber-300 bg-amber-50 px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-300">
      Coming soon
    </span>
  );
}

export function SectionHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6 text-center md:mb-10">
      <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
      {subtitle && <p className="mt-2 text-gray-600 dark:text-gray-400">{subtitle}</p>}
    </div>
  );
}

function Tick() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      aria-hidden="true"
      className="text-emerald-600 dark:text-emerald-400"
    >
      <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconBox({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-400">
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </svg>
    </span>
  );
}

// ── Hero ─────────────────────────────────────────────────────────────────

export function Hero({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="relative overflow-hidden border-b border-gray-200 dark:border-gray-800">
      <div className="relative mx-auto grid max-w-6xl gap-6 px-4 py-4 md:grid-cols-2 md:gap-12 md:py-8">
        <div className="md:flex md:flex-col md:justify-between">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl md:-mt-1.5">
            Start your family tree in minutes. Uncover the stories behind every name.
          </h1>
          <p className="mt-5 max-w-lg text-lg text-gray-600 dark:text-gray-400">
            An interactive family tree builder for private family collaboration, with exports ready to print.
          </p>
          <div className="mt-8 flex flex-wrap items-start gap-3">
            <Link
              href={signedIn ? "/tree" : "/auth/sign-up"}
              prefetch={signedIn ? false : undefined}
              className={`${primaryButton} flex-col !gap-0 px-6 py-2.5`}
            >
              <span className="text-base">{signedIn ? "Go to your trees" : "Build your free tree"}</span>
              {!signedIn && (
                <span className="text-xs font-normal text-emerald-100">Free for your first year</span>
              )}
            </Link>
            <Link href="/demo" className={`${secondaryButton} px-6 py-3.5 text-base`}>
              Try live demo ⚡
            </Link>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-600 dark:text-gray-400">
            {["Private by invitation", "Light & dark themes", "Invite unlimited viewers"].map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <Tick /> {item}
              </li>
            ))}
          </ul>
        </div>
        <HeroTreeAnimation />
      </div>
    </section>
  );
}

// ── Features ─────────────────────────────────────────────────────────────

export function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-4 md:py-8">
      <SectionHeading title="Built for visual storytellers and family archivists" />
      <div className="grid gap-5 md:grid-cols-3">
        <article className={landingCard}>
          <IconBox>
            <circle cx="6" cy="6" r="2.5" />
            <circle cx="18" cy="6" r="2.5" />
            <circle cx="12" cy="18" r="2.5" />
            <path d="M6 8.5v2a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-2M12 12.5v3" />
          </IconBox>
          <h3 className="mt-4 font-semibold">Interactive graph &amp; list view</h3>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Switch between a visual tree with generation lanes and colour-coded relationship lines, and a
            searchable list of everyone in it.
          </p>
        </article>
        <article className={landingCard}>
          <IconBox>
            <circle cx="9" cy="8" r="3" />
            <path d="M3 19a6 6 0 0 1 12 0M16 5.5a3 3 0 0 1 0 5.5M18 19a6 6 0 0 0-2.5-4.9" />
          </IconBox>
          <h3 className="mt-4 font-semibold">Private family collaboration</h3>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Invite relatives by email or with a join link. Owner, Editor and Viewer roles, owner approval for
            new people, and an activity log where the Owner can see every change.
          </p>
        </article>
        <article className={landingCard}>
          <div className="flex items-start justify-between">
            <IconBox>
              <rect x="5" y="3" width="14" height="18" rx="1.5" />
              <path d="M8 15l2.5-3 2 2 1.5-2 2 3M9 8h.01" />
            </IconBox>
            <SoonBadge />
          </div>
          <h3 className="mt-4 font-semibold">Print-ready wall art &amp; keepsakes</h3>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            A print shop for framed tree posters and keepsake gifts is on its way. Today you can already
            export your tree as PDF, SVG or JPEG.
          </p>
        </article>
      </div>
    </section>
  );
}

// ── How it works ─────────────────────────────────────────────────────────

function MiniCard({ initials, name }: { initials: string; name: string }) {
  return (
    <span
      className="flex flex-col items-center rounded-lg border bg-[var(--card)] px-2 py-1.5 text-[10px] shadow-sm"
      style={{ borderColor: "var(--member-card-border)" }}
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-700 text-[9px] font-semibold text-white">
        {initials}
      </span>
      <span className="mt-1">{name}</span>
    </span>
  );
}

const STEPS = [
  {
    title: "Add your first branch",
    text: "Start with yourself, then add parents, grandparents, partners and children.",
    art: (
      <div className="flex flex-col items-center gap-2">
        <div className="flex items-center gap-2">
          <MiniCard initials="TM" name="Grandpa" />
          <span className="text-[var(--line-spouse)]">⚭</span>
          <MiniCard initials="RG" name="Grandma" />
        </div>
        <span className="rounded bg-emerald-700 px-2 py-0.5 text-[10px] font-medium text-white">
          + Add member
        </span>
      </div>
    ),
  },
  {
    title: "Invite the family",
    text: "Send an email invite or share a join link, so cousins, siblings and parents can add what they know.",
    art: (
      <div className="flex w-44 flex-col gap-2">
        {["Copy join link", "Invite by email"].map((label, i) => (
          <span
            key={label}
            className="flex items-center gap-2 rounded-lg border border-gray-200 bg-[var(--card)] px-3 py-1.5 text-[10px] dark:border-gray-700"
          >
            <span className={`h-4 w-4 rounded-full ${i ? "bg-sky-500" : "bg-emerald-500"}`} />
            {label}
          </span>
        ))}
      </div>
    ),
  },
  {
    title: "Export & frame",
    text: "Download your tree as PDF, SVG or JPEG, ready for reunions, framing and gifts.",
    art: (
      <div className="flex items-end gap-2">
        {["SVG", "JPEG", "PDF"].map((format) => (
          <span
            key={format}
            className="flex h-14 w-11 items-end justify-center rounded-lg border border-gray-300 bg-[var(--card)] pb-1 text-[10px] font-medium dark:border-gray-600"
          >
            {format}
          </span>
        ))}
      </div>
    ),
  },
];

export function Steps() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-16 border-y border-gray-200 bg-[var(--canvas)] dark:border-gray-800"
    >
      <div className="mx-auto max-w-6xl px-4 py-4 md:py-8">
        <SectionHeading title="Three simple steps to preserve your roots" />
        <ol className="grid gap-5 md:grid-cols-3 md:gap-8">
          {STEPS.map((step, i) => (
            <li key={step.title} className={`${landingCard} flex flex-col`}>
              <div className="flex h-32 items-center justify-center rounded-[2px] border border-dashed border-[rgb(122,130,140)]">
                {step.art}
              </div>
              <h3 className="mt-4 font-semibold">
                <span className="mr-1 text-emerald-600 dark:text-emerald-400">{i + 1}.</span>{" "}
                {step.title}
              </h3>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ── Trust strip, final CTA, footer ───────────────────────────────────────

export function TrustStrip() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-4 md:py-8">
      <div className={`${landingCard} text-center`}>
        <h2 className="font-semibold">Your family history is yours to keep.</h2>
        <ul className="mt-3 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-gray-600 dark:text-gray-400">
          {[
            "Private: trees are visible only to people you invite",
            "No ads",
            "Export your tree anytime (SVG/JPEG)",
          ].map((item) => (
            <li key={item} className="flex items-center gap-1.5">
              <Tick /> {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function FinalCta({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="mx-auto max-w-3xl px-4 py-4 md:py-8">
      <div className={`${landingCard} px-6 py-12 text-center`}>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Preserve your roots before the stories fade.
        </h2>
        <p className="mt-3 text-gray-600 dark:text-gray-400">
          Start with the people you know; your family fills in the rest.
        </p>
        <Link
          href={signedIn ? "/tree" : "/auth/sign-up"}
          prefetch={signedIn ? false : undefined}
          className={`${primaryButton} mt-6 px-6 py-2.5 text-base`}
        >
          {signedIn ? "Go to your trees" : "Build your free tree"}
        </Link>
      </div>
    </section>
  );
}

// Light theme: hover turns forest green and semibold; dark theme keeps its plain hover.
// The invisible bold ::after copy of the label (data-label) reserves the bold width,
// so neighbouring links don't shift on hover. Set the display (inline-flex) where used.
export const navLink =
  "flex-col text-sm text-gray-600 transition-colors hover:font-semibold hover:text-emerald-800 after:invisible after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-label)] dark:text-gray-400 dark:hover:font-normal dark:hover:text-gray-100";

/** Landing-page sections (/#…) stay plain <a>; app pages go through Link (typed routes). */
function FooterLink({ href, label }: { href: Route | `/#${string}`; label: string }) {
  const className = `${navLink} inline-flex`;
  return href.startsWith("/#") ? (
    <a href={href} data-label={label} className={className}>
      {label}
    </a>
  ) : (
    <Link href={href as Route} data-label={label} className={className}>
      {label}
    </Link>
  );
}

export function LandingFooter({ signedIn }: { signedIn: boolean }) {
  return (
    <footer className="border-t border-gray-200 dark:border-gray-800">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-4 md:py-8 text-sm grid-cols-2 sm:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="max-sm:col-span-2">
          <Logo />
          <p className="mt-2 text-gray-500">© 2026 FamilyForest. All rights reserved.</p>
        </div>
        <nav aria-label="Product">
          <p className="font-medium">Product</p>
          <ul className="mt-3 space-y-2">
            <li>
              <FooterLink href="/#features" label="Features" />
            </li>
            <li>
              <FooterLink href="/#how-it-works" label="How it works" />
            </li>
            <li>
              <FooterLink href="/#pricing" label="Pricing" />
            </li>
          </ul>
        </nav>
        <nav aria-label="Privacy and support">
          <p className="font-medium">Privacy &amp; support</p>
          <ul className="mt-3 space-y-2">
            <li>
              <FooterLink href="/privacy" label="Privacy Policy" />
            </li>
            <li>
              <FooterLink href="/data" label="Export or delete data" />
            </li>
            <li>
              <FooterLink href="/contact" label="Contact" />
            </li>
            {env.NEXT_PUBLIC_GTM_ID && (
              <li>
                <CookieSettingsButton className={`${navLink} inline-flex`} />
              </li>
            )}
          </ul>
        </nav>
        <nav aria-label="Account">
          <p className="font-medium">Account</p>
          <ul className="mt-3 space-y-2">
            {signedIn ? (
              <li>
                <form action={signOutAction}>
                  <button type="submit" data-label="Sign out" className={`${navLink} inline-flex`}>
                    Sign out
                  </button>
                </form>
              </li>
            ) : (
              <>
                <li>
                  <FooterLink href="/auth/sign-in" label="Sign in" />
                </li>
                <li>
                  <FooterLink href="/auth/sign-up" label="Sign up" />
                </li>
              </>
            )}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
