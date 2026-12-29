/**
 * Google Tag Manager rules: which pages may be measured, and the visitor's choice.
 * Any tag added in GTM can read the whole page, so it must never run where family
 * data or private links (invite, join, password reset) appear.
 */

/** Exact paths only: a new page isn't measured until it is added here. */
const MEASURED_PATHS = new Set(["/", "/pricing", "/demo", "/privacy", "/data", "/contact"]);

export function isMeasuredPath(pathname: string): boolean {
  return MEASURED_PATHS.has(pathname.replace(/\/+$/, "") || "/");
}

/** The live site only: localhost and Vercel preview addresses must never count as visits. */
const MEASURED_HOST = "family-forest.online";

export function isMeasuredHost(hostname: string): boolean {
  return hostname === MEASURED_HOST;
}

export type AnalyticsConsent = "granted" | "denied";

const CONSENT_STORAGE_KEY = "ff:analytics-consent";
/** Fired on window after the choice changes in this tab (the storage event covers other tabs). */
const CONSENT_CHANGE_EVENT = "ff:analytics-consent-change";
/** Fired on window by the footer's "Cookie settings" button. */
export const OPEN_COOKIE_SETTINGS_EVENT = "ff:open-cookie-settings";

// Holds the choice for this page load when localStorage is blocked.
let unsavedChoice: AnalyticsConsent | null = null;

export function readConsent(): AnalyticsConsent | null {
  try {
    const saved = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (saved === "granted" || saved === "denied") return saved;
  } catch {
    // Storage is blocked: fall through to this page load's choice.
  }
  return unsavedChoice;
}

export function saveConsent(choice: AnalyticsConsent) {
  unsavedChoice = choice;
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // Storage is blocked: the choice lasts until the next page load.
  }
  window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));
}

export function subscribeToConsent(onChange: () => void): () => void {
  window.addEventListener(CONSENT_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CONSENT_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Google Analytics sets its cookies on the widest domain it can, so try each one. */
export function deleteAnalyticsCookies() {
  const names = document.cookie
    .split("; ")
    .map((cookie) => cookie.split("=")[0] ?? "")
    .filter((name) => name === "_ga" || name.startsWith("_ga_"));
  const labels = window.location.hostname.split(".");
  const domains = labels.map((_, index) => `; domain=${labels.slice(index).join(".")}`);
  for (const name of names) {
    for (const domain of ["", ...domains]) {
      document.cookie = `${name}=; path=/; max-age=0${domain}`;
    }
  }
}

/**
 * Google's standard GTM start, preceded by Consent Mode: the banner asks about
 * analytics only, so everything to do with ads stays denied.
 */
export function gtmScript(gtmId: string): string {
  return `(function(w,d,i){
w.dataLayer=w.dataLayer||[];
function gtag(){w.dataLayer.push(arguments)}
gtag("consent","default",{analytics_storage:"granted",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});
w.dataLayer.push({"gtm.start":new Date().getTime(),event:"gtm.js"});
var s=d.createElement("script");s.async=true;
s.src="https://www.googletagmanager.com/gtm.js?id="+encodeURIComponent(i);
d.head.appendChild(s);
})(window,document,${JSON.stringify(gtmId)});`;
}
