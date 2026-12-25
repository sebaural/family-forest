import { LandingHeader } from "@/components/landing/LandingHeader";
import { LandingFooter } from "@/components/landing/LandingSections";
import { auth } from "@/lib/auth";

/**
 * Site header and footer around a page outside the app area (the app layout has
 * its own header). Give the page's <main> flex-1 to keep the footer at the bottom.
 */
export async function SiteShell({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const signedIn = !!session?.user;
  return (
    <div className="flex min-h-dvh flex-col">
      <LandingHeader signedIn={signedIn} />
      {children}
      <LandingFooter signedIn={signedIn} />
    </div>
  );
}
