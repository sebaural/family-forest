"use client";

import { OPEN_COOKIE_SETTINGS_EVENT } from "@/lib/analytics";

/** Reopens the analytics banner, so a visitor can change their choice. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      data-label="Cookie settings"
      className={className}
      onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT))}
    >
      Cookie settings
    </button>
  );
}
