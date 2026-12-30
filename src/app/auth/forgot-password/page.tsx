import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/app/auth/forgot-password/forgot-password-form";
import { RESET_TTL_MINUTES } from "@/lib/password-reset";
import { NO_INDEX } from "@/lib/seo";

export const metadata: Metadata = { title: "Forgot password · FamilyForest", robots: NO_INDEX };

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-10 dark:text-[rgb(142,162,203)]">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Forgot your password?</h1>
        <p className="text-sm">Enter your account email and we&apos;ll send you a link to choose a new password.</p>
      </div>
      <ForgotPasswordForm ttlMinutes={RESET_TTL_MINUTES} />
      <p className="text-center text-sm">
        Remembered it?{" "}
        <Link href="/auth/sign-in" className="font-medium text-emerald-700 underline">
          Sign in
        </Link>
      </p>
    </main>
  );
}
