import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/app/auth/reset-password/reset-password-form";
import { PASSWORD_MIN_LENGTH } from "@/lib/password-policy";
import { findValidResetToken } from "@/lib/password-reset";
import { NO_INDEX } from "@/lib/seo";

export const metadata: Metadata = { title: "Reset password · FamilyForest", robots: NO_INDEX };
// The token check reads the database on every visit.
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({ searchParams }: { searchParams: { token?: string } }) {
  const token = searchParams.token ?? "";
  const valid = (await findValidResetToken(token)) !== null;

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-10 dark:text-[rgb(142,162,203)]">
      <h1 className="text-2xl font-semibold">Choose a new password</h1>
      {valid ? (
        <ResetPasswordForm token={token} minLength={PASSWORD_MIN_LENGTH} />
      ) : (
        <p role="alert" className="rounded bg-amber-50 px-3 py-2 text-sm text-amber-900">
          This link is invalid or has expired.{" "}
          <Link href="/auth/forgot-password" className="font-medium underline">
            Request a new one
          </Link>
          .
        </p>
      )}
      <p className="text-center text-sm">
        <Link href="/auth/sign-in" className="font-medium text-emerald-700 underline">
          Back to sign in
        </Link>
      </p>
    </main>
  );
}
