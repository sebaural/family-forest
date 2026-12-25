import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/landing/SiteShell";
import { mutedText, primaryButton } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Page not found · FamilyForest" };

export default function NotFound() {
  return (
    <SiteShell>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-10 text-center">
        <h1 className="text-2xl font-semibold">Page not found</h1>
        <p className={mutedText}>This page doesn&apos;t exist, or it has moved.</p>
        <Link href="/" className={primaryButton}>
          Go to the home page
        </Link>
      </main>
    </SiteShell>
  );
}
