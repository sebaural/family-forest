import type { Route } from "next";
import Link from "next/link";
import { signInWithProvider } from "@/app/auth/sign-in/actions";
import { SignInForm } from "@/app/auth/sign-in/sign-in-form";
import { configuredOAuthProviders } from "@/lib/auth.config";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata({
  title: "Sign in · FamilyForest",
  description: "Sign in to FamilyForest to open your family trees and the trees shared with you.",
  path: "/auth/sign-in",
});

type SignInPageProps = {
  searchParams: { callbackUrl?: string; registered?: string; expired?: string; reset?: string };
};

export default function SignInPage({ searchParams }: SignInPageProps) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-10 dark:text-[rgb(142,162,203)]">
      <h1 className="text-2xl font-semibold">Sign in to FamilyForest</h1>

      {searchParams.registered && (
        <p className="rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Account created. Please sign in.
        </p>
      )}

      {searchParams.reset && (
        <p className="rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Password updated. Please sign in.
        </p>
      )}

      {searchParams.expired && (
        <p className="rounded bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Your session has expired. Please sign in again.
        </p>
      )}

      <SignInForm callbackUrl={searchParams.callbackUrl} />

      {configuredOAuthProviders.length > 0 && (
        <div className="space-y-2">
          <p className="text-center text-sm text-gray-500">or continue with</p>
          {configuredOAuthProviders.map((provider) => (
            <form key={provider.id} action={signInWithProvider}>
              <input type="hidden" name="provider" value={provider.id} />
              {searchParams.callbackUrl && (
                <input type="hidden" name="callbackUrl" value={searchParams.callbackUrl} />
              )}
              <button
                type="submit"
                className="w-full rounded border border-gray-300 px-4 py-2 font-medium hover:bg-gray-50 hover:text-gray-900"
              >
                Sign in with {provider.name}
              </button>
            </form>
          ))}
        </div>
      )}

      <p className="text-center text-sm">
        No account yet?{" "}
        <Link
          href={
            (searchParams.callbackUrl
              ? `/auth/sign-up?callbackUrl=${encodeURIComponent(searchParams.callbackUrl)}`
              : "/auth/sign-up") as Route
          }
          className="font-medium text-emerald-700 underline"
        >
          Create one
        </Link>
      </p>
    </main>
  );
}
