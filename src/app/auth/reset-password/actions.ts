"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { PASSWORD_MIN_LENGTH } from "@/lib/password-policy";
import { findValidResetToken, resetTokenFilter } from "@/lib/password-reset";

export type ResetPasswordState = { error?: string };

const schema = z
  .object({
    token: z.string().min(1),
    newPassword: z
      .string()
      .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
      .max(200),
    confirmPassword: z.string(),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    message: "The passwords don't match.",
  });

export async function resetPassword(
  _prevState: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  const parsed = schema.safeParse({
    token: formData.get("token"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const hash = await bcrypt.hash(parsed.data.newPassword, 12);
  const done = await db.$transaction(async (tx) => {
    // Checked inside the transaction and deleted with it, so a link works only once.
    const userId = await findValidResetToken(parsed.data.token);
    if (!userId) return false;
    const { count } = await tx.verificationToken.deleteMany({ where: resetTokenFilter(userId) });
    if (count === 0) return false;
    await tx.user.update({ where: { id: userId }, data: { password: hash } });
    // Anyone signed in with the old password is signed out.
    await tx.userSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    return true;
  });
  if (!done) return { error: "This link is invalid or has expired. Request a new one." };

  redirect("/auth/sign-in?reset=1");
}
