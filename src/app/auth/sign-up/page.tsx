import Link from "next/link";
import { SignUpForm } from "@/app/auth/sign-up/sign-up-form";

export default function SignUpPage({
  searchParams,
}: {
  searchParams: { callbackUrl?: string };
}) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-10 dark:text-[rgb(142,162,203)]">
      <h1 className="text-2xl font-semibold">Create your FamilyForest account</h1>
      <SignUpForm callbackUrl={searchParams.callbackUrl} />
      <p className="text-center text-sm">
        Already have an account?{" "}
        <Link href="/auth/sign-in" className="font-medium text-emerald-700 underline">
          Sign in
        </Link>
      </p>
    </main>
  );
}
