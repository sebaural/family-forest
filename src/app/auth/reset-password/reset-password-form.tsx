"use client";

import { useFormState, useFormStatus } from "react-dom";
import { resetPassword, type ResetPasswordState } from "@/app/auth/reset-password/actions";
import { PasswordInput } from "@/components/ui/PasswordInput";

const inputClass = "w-full rounded border border-gray-300 px-3 py-2 text-gray-900";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
    >
      {pending ? "Saving…" : "Set new password"}
    </button>
  );
}

export function ResetPasswordForm({ token, minLength }: { token: string; minLength: number }) {
  const [state, formAction] = useFormState<ResetPasswordState, FormData>(resetPassword, {});

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <div className="space-y-1">
        <label className="block space-y-1">
          <span className="text-sm font-medium">New password</span>
          <PasswordInput
            name="newPassword"
            autoComplete="new-password"
            minLength={minLength}
            required
            aria-describedby="new-password-hint"
            className={inputClass}
          />
        </label>
        <p id="new-password-hint" className="text-xs opacity-80">
          At least {minLength} characters.
        </p>
      </div>
      <label className="block space-y-1">
        <span className="text-sm font-medium">Confirm new password</span>
        <PasswordInput
          name="confirmPassword"
          autoComplete="new-password"
          minLength={minLength}
          required
          className={inputClass}
        />
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
      <SubmitButton />
    </form>
  );
}
