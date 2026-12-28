"use client";

import { createContext, useContext } from "react";

export interface DemoInfo {
  /** The visitor has an account, so they are sent to their trees rather than to sign-up. */
  signedIn: boolean;
}

export const DemoContext = createContext<DemoInfo | null>(null);

/** Set inside the live demo; null in a real tree. */
export const useDemo = () => useContext(DemoContext);
