"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { secondaryButton } from "@/components/ui/styles";
import {
  deleteAnalyticsCookies,
  gtmScript,
  isMeasuredHost,
  isMeasuredPath,
  OPEN_COOKIE_SETTINGS_EVENT,
  readConsent,
  saveConsent,
  subscribeToConsent,
  type AnalyticsConsent,
} from "@/lib/analytics";

/**
 * Loads Google Tag Manager on the live site's public pages, and only after the
 * visitor accepts. Elsewhere (localhost, previews) the banner shows but nothing loads.
 *
 * Next.js links don't reload the page, so a loaded GTM would follow the visitor
 * into their trees. Leaving the public pages is therefore a full page load, and
 * GTM never starts in a page load that began on a private page (Back could
 * return there). There is no <noscript> tag: it would track without consent.
 */
export function Analytics({ gtmId }: { gtmId: string }) {
  const pathname = usePathname();
  const [startedOnMeasuredPage] = useState(() => isMeasuredPath(pathname));
  // undefined while rendering on the server and hydrating: show and load nothing yet.
  const consent = useSyncExternalStore<AnalyticsConsent | null | undefined>(
    subscribeToConsent,
    readConsent,
    () => undefined,
  );
  const [loaded, setLoaded] = useState(false);
  const measured = isMeasuredPath(pathname);

  useEffect(() => {
    if (!isMeasuredHost(window.location.hostname)) return;
    if (consent === "granted" && startedOnMeasuredPage && measured) setLoaded(true);
  }, [consent, startedOnMeasuredPage, measured]);

  // Consent withdrawn here or in another tab: a running GTM only stops with a reload.
  useEffect(() => {
    if (consent !== "denied") return;
    deleteAnalyticsCookies();
    if (loaded) window.location.reload();
  }, [consent, loaded]);

  // Safety net for navigations that aren't link clicks.
  useEffect(() => {
    if (loaded && !measured) window.location.reload();
  }, [loaded, measured]);

  useEffect(() => {
    if (!loaded) return;
    const leaveWithFullLoad = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link?.href || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || isMeasuredPath(url.pathname)) return;
      // next/link ignores a click that is already prevented; GTM click triggers still see it.
      event.preventDefault();
      window.location.assign(url.href);
    };
    window.addEventListener("click", leaveWithFullLoad, true);
    return () => window.removeEventListener("click", leaveWithFullLoad, true);
  }, [loaded]);

  return (
    <>
      {loaded && (
        <Script id="gtm" strategy="afterInteractive">
          {gtmScript(gtmId)}
        </Script>
      )}
      <ConsentBanner undecided={consent === null && measured} />
    </>
  );
}

function ConsentBanner({ undecided }: { undecided: boolean }) {
  const [reopened, setReopened] = useState(false);
  const banner = useRef<HTMLElement>(null);

  useEffect(() => {
    const open = () => {
      setReopened(true);
      // Already open: move there, since the footer button may be far from it.
      banner.current?.focus();
    };
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, open);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, open);
  }, []);

  useEffect(() => {
    if (reopened) banner.current?.focus();
  }, [reopened]);

  if (!undecided && !reopened) return null;

  const choose = (choice: AnalyticsConsent) => {
    setReopened(false);
    saveConsent(choice);
  };

  return (
    <section
      ref={banner}
      tabIndex={-1}
      aria-label="Analytics cookies"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-lg border border-gray-300 bg-white p-4 text-sm text-gray-800 shadow-lg dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
    >
      <p>
        May we use Google Analytics cookies to see how our public pages are used? They never run on your
        family trees.{" "}
        <Link href="/privacy" className="font-medium text-emerald-700 underline dark:text-emerald-400">
          Privacy Policy
        </Link>
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button type="button" className={secondaryButton} onClick={() => choose("denied")}>
          Decline
        </button>
        <button type="button" className={secondaryButton} onClick={() => choose("granted")}>
          Accept
        </button>
      </div>
    </section>
  );
}
