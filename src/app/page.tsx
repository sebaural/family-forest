import { Faq } from "@/components/landing/Faq";
import {
  Features,
  FinalCta,
  Hero,
  Steps,
  TrustStrip,
} from "@/components/landing/LandingSections";
import { PricingSection } from "@/components/landing/PricingSection";
import { SiteShell } from "@/components/landing/SiteShell";
import { HomeJsonLd } from "@/components/seo/JsonLd";
import { auth } from "@/lib/auth";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata({
  title: "FamilyForest: private online family tree maker",
  description:
    "FamilyForest is a private online family tree maker. Build an interactive tree, invite relatives to add what they know, and export it as PDF, SVG or JPEG.",
  path: "/",
});

export default async function HomePage() {
  const session = await auth();
  const signedIn = !!session?.user;

  return (
    <SiteShell>
      <HomeJsonLd />
      <main>
        <Hero signedIn={signedIn} />
        <Features />
        <Steps />
        <PricingSection signedIn={signedIn} />
        <TrustStrip />
        <Faq />
        <FinalCta signedIn={signedIn} />
      </main>
    </SiteShell>
  );
}
