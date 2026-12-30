"use client";

import { useLayoutEffect } from "react";
import { themeInitScript } from "@/lib/theme";

/**
 * Starts the theme script where the one in <head> couldn't run. When a page calls
 * notFound(), Next.js builds the whole document in the browser, and browsers don't
 * run scripts that React inserts. Without this, the page would turn light and the
 * theme switch would stay dead until a reload. Elsewhere the script has already
 * run, and running it again does nothing.
 */
export function ThemeInit() {
  // A layout effect, so the theme is set before the content is painted.
  useLayoutEffect(() => {
    const script = document.createElement("script");
    script.textContent = themeInitScript;
    document.head.appendChild(script);
    script.remove();
  }, []);
  return null;
}
