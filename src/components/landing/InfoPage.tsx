import type { Route } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/landing/SiteShell";
import { env } from "@/env";

const textLink =
  "font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300";

/** Frame for the public text pages (Privacy, Data, Contact): landing header, a readable column, landing footer. */
export function InfoPage({
  title,
  intro,
  updated,
  children,
}: {
  title: string;
  intro: string;
  updated?: string;
  children: React.ReactNode;
}) {
  return (
    <SiteShell>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 md:py-14">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {updated && <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">Last updated {updated}</p>}
        <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">{intro}</p>
        {children}
      </main>
    </SiteShell>
  );
}

export function InfoSection({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-10 scroll-mt-20">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-gray-700 dark:text-gray-300">{children}</div>
    </section>
  );
}

export function InfoList({ children }: { children: React.ReactNode }) {
  return <ul className="list-disc space-y-2 pl-5 marker:text-emerald-600">{children}</ul>;
}

export function InfoLink({ href, children }: { href: Route; children: React.ReactNode }) {
  return (
    <Link href={href} className={textLink}>
      {children}
    </Link>
  );
}

export const supportEmail = env.NEXT_PUBLIC_SUPPORT_EMAIL;

/** The support address as a link, or a plain note while NEXT_PUBLIC_SUPPORT_EMAIL isn't set. */
export function SupportEmail() {
  if (!supportEmail) return <span>our support email (not available yet)</span>;
  return (
    <a href={`mailto:${supportEmail}`} className={`${textLink} break-words`}>
      {supportEmail}
    </a>
  );
}
