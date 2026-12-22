"use server";

import { signOut } from "@/lib/auth";

/**
 * Ends this device's session. Goes to the form's `redirectTo` when it's a path on
 * this site, else to the home page.
 */
export async function signOutAction(formData?: FormData) {
  const target = formData?.get("redirectTo");
  const redirectTo =
    typeof target === "string" && target.startsWith("/") && !target.startsWith("//") && !target.startsWith("/\\")
      ? target
      : "/";
  await signOut({ redirectTo });
}
