"use client";

import Link from "next/link";
import { trpc } from "@/trpc/client";

const longDate = (date: Date) =>
  date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

/**
 * Under the app header: a warning in the last 30 days of the free year, and a
 * read-only notice with the deletion date after it. Nothing while active.
 */
export function AccountStatusBanner() {
  const me = trpc.users.me.useQuery();
  const account = me.data?.account;
  if (!account || account.state === "active") return null;

  const upgrade = (
    <Link href="/pricing" className="font-medium underline">
      Upgrade
    </Link>
  );
  if (account.state === "expiring") {
    return (
      <p
        role="status"
        className="shrink-0 border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
      >
        Your free year ends on {longDate(account.freeUntil)}. {upgrade} to keep editing your trees.
      </p>
    );
  }
  return (
    <p
      role="alert"
      className="shrink-0 border-b border-red-300 bg-red-50 px-4 py-2 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
    >
      Your free year has ended, so your account is read-only. {upgrade} before {longDate(account.deleteAt)},
      or the account and the trees you own will be deleted.
    </p>
  );
}
