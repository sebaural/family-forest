"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { signUp, type SignUpResult } from "@/app/auth/sign-up/actions";
import { PasswordInput } from "@/components/ui/PasswordInput";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
    >
      {pending ? "Creating account…" : "Create account"}
    </button>
  );
}

export function SignUpForm({ callbackUrl }: { callbackUrl?: string }) {
  const router = useRouter();
  const [state, formAction] = useFormState<SignUpResult | null, FormData>(signUp, null);

  useEffect(() => {
    if (state && "success" in state) {
      // The sign-in action only honors same-origin callback URLs.
      const next = callbackUrl ? `&callbackUrl=${encodeURIComponent(callbackUrl)}` : "";
      router.push(`/auth/sign-in?registered=1${next}` as Route);
    }
  }, [state, router, callbackUrl]);

  return (
    <form action={formAction} className="space-y-4">
      <label className="block space-y-1">
        <span className="text-sm font-medium">First Name</span>
        <input
          name="firstName"
          type="text"
          autoComplete="given-name"
          required
          maxLength={100}
          className="w-full rounded border border-gray-300 px-3 py-2 text-gray-900"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium">
          Middle Name <span className="font-normal text-gray-500 dark:text-gray-400">(optional)</span>
        </span>
        <input
          name="middleName"
          type="text"
          autoComplete="additional-name"
          maxLength={100}
          className="w-full rounded border border-gray-300 px-3 py-2 text-gray-900"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium">Last Name</span>
        <input
          name="lastName"
          type="text"
          autoComplete="family-name"
          required
          maxLength={100}
          className="w-full rounded border border-gray-300 px-3 py-2 text-gray-900"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium">Email</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="w-full rounded border border-gray-300 px-3 py-2 text-gray-900"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium">Password</span>
        <PasswordInput
          name="password"
          autoComplete="new-password"
          minLength={8}
          required
          className="w-full rounded border border-gray-300 px-3 py-2 text-gray-900"
        />
      </label>
      {state && "error" in state && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
      <SubmitButton />
    </form>
  );
}
