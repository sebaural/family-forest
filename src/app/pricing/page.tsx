import Link from "next/link";
import { mutedText, secondaryButton } from "@/components/ui/styles";

// Placeholder: plans and checkout arrive with Stripe in Phase 7.
export default function PricingPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-semibold">Pricing</h1>
      <p className={mutedText}>
        Every FamilyForest account is free for its first year, with up to 25 family members across
        your trees. After the free year an account needs a paid plan: without one it turns
        read-only for 30 days and is then deleted, together with the trees it owns.
      </p>
      <p className={mutedText}>
        Paid plans with unlimited members are coming soon. We&apos;ll email you 30, 7 and 1 days
        before your free year ends.
      </p>
      <Link href="/dashboard" className={secondaryButton}>
        Back to your trees
      </Link>
    </main>
  );
}
