"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  deleteAnalyticsCookies,
  gtmScript,
  isMeasuredHost,
  isMeasuredPath,
  readConsent,
  subscribeToConsent,
  type AnalyticsConsent,
} from "@/lib/analytics";

/**
 * Loads Google Tag Manager on the live site's public pages, unless the visitor
 * turned analytics off on the Privacy page. Nothing loads on localhost or previews.
 *
 * Next.js links don't reload the page, so a loaded GTM would follow the visitor
 * into their trees. Leaving the public pages is therefore a full page load, and
 * GTM never starts in a page load that began on a private page (Back could
 * return there). There is no <noscript> tag: it would ignore the opt-out.
 */
export function Analytics({ gtmId }: { gtmId: string }) {
  const pathname = usePathname();
  const [startedOnMeasuredPage] = useState(() => isMeasuredPath(pathname));
  // undefined while rendering on the server and hydrating: load nothing yet.
  const consent = useSyncExternalStore<AnalyticsConsent | null | undefined>(
    subscribeToConsent,
    readConsent,
    () => undefined,
  );
  const [loaded, setLoaded] = useState(false);
  const measured = isMeasuredPath(pathname);

  useEffect(() => {
    if (!isMeasuredHost(window.location.hostname)) return;
    if (consent === undefined || consent === "denied") return;
    if (startedOnMeasuredPage && measured) setLoaded(true);
  }, [consent, startedOnMeasuredPage, measured]);

  // Turned off here or in another tab: a running GTM only stops with a reload.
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
    loaded && (
      <Script id="gtm" strategy="afterInteractive">
        {gtmScript(gtmId)}
      </Script>
    )
  );
}
