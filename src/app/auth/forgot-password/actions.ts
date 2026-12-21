"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { appUrl, sendPasswordResetEmail } from "@/lib/email";
import { createResetToken, RESET_TTL_MINUTES } from "@/lib/password-reset";

export type ForgotPasswordState = { error?: string; sent?: boolean };

const schema = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email address.") });

/** Emails a reset link if the account exists. The reply is the same either way. */
export async function requestPasswordReset(
  _prevState: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const parsed = schema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const user = await db.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true, name: true, email: true },
  });
  if (user) {
    const token = await createResetToken(user.id);
    if (token) {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl: appUrl(`/auth/reset-password?token=${encodeURIComponent(token)}`),
        ttlMinutes: RESET_TTL_MINUTES,
      });
    }
  }
  return { sent: true };
}
