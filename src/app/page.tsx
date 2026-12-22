import type { Metadata } from "next";
import { LandingHeader } from "@/components/landing/LandingHeader";
import {
  Features,
  FinalCta,
  Hero,
  LandingFooter,
  Steps,
  TrustStrip,
} from "@/components/landing/LandingSections";
import { PricingSection } from "@/components/landing/PricingSection";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "FamilyForest: start your family tree in minutes",
  description:
    "Build an interactive family tree, invite your relatives to add what they know, and export it ready to print. Free for your first year.",
};

export default async function HomePage() {
  const session = await auth();
  const signedIn = !!session?.user;

  return (
    <>
      <LandingHeader signedIn={signedIn} />
      <main>
        <Hero signedIn={signedIn} />
        <Features />
        <Steps />
        <PricingSection signedIn={signedIn} />
        <TrustStrip />
        <FinalCta signedIn={signedIn} />
      </main>
      <LandingFooter signedIn={signedIn} />
    </>
  );
}
