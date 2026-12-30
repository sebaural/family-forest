"use client";

import { useSyncExternalStore } from "react";
import { secondaryButton } from "@/components/ui/styles";
import { readConsent, saveConsent, subscribeToConsent } from "@/lib/analytics";

/** The Privacy page's switch for Google Analytics in this browser. */
export function AnalyticsOptOut() {
  const off = useSyncExternalStore(
    subscribeToConsent,
    () => readConsent() === "denied",
    () => false,
  );
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        className={secondaryButton}
        onClick={() => saveConsent(off ? "granted" : "denied")}
      >
        {off ? "Turn analytics on" : "Turn analytics off"}
      </button>
      <span role="status">Analytics is {off ? "off" : "on"} in this browser.</span>
    </div>
  );
}
