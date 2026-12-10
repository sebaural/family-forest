"use client";

import { useCallback, useSyncExternalStore } from "react";
import { THEME_CHANGE_EVENT, THEME_STORAGE_KEY, isThemeChoice, type ThemeChoice } from "@/lib/theme";

function readChoice(): ThemeChoice {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeChoice(value) ? value : "system";
  } catch {
    return "system";
  }
}

/** The theme the page shows right now: the init script keeps the html class current. */
function readResolved(): "light" | "dark" {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function subscribe(onChange: () => void) {
  // The init script listens first, so the html class is already updated when these run.
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  media.addEventListener("change", onChange);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
    media.removeEventListener("change", onChange);
  };
}

/**
 * The saved choice (light/dark/system) and the theme actually shown.
 * Both are null during server rendering and hydration, since only the browser knows them.
 */
export function useTheme() {
  const choice = useSyncExternalStore(subscribe, readChoice, () => null);
  const resolved = useSyncExternalStore(subscribe, readResolved, () => null);

  const setChoice = useCallback((next: ThemeChoice) => {
    try {
      if (next === "system") window.localStorage.removeItem(THEME_STORAGE_KEY);
      else window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage blocked: the change still applies to this page below.
      const dark =
        next === "dark" || (next === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.classList.toggle("dark", dark);
      document.documentElement.style.colorScheme = dark ? "dark" : "light";
    }
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }, []);

  return { choice, resolved, setChoice };
}
