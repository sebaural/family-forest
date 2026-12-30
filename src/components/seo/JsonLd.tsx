import { supportEmail } from "@/components/landing/InfoPage";
import { env } from "@/env";
import { SHARE_IMAGE } from "@/lib/seo";
import { FREE_OFFER, SITE_FAQ, SITE_FEATURES, SITE_NAME, SITE_SUMMARY } from "@/lib/site-facts";

/**
 * Structured data for the home page. It may only state what the page shows: the free
 * year is the one real offer (no paid prices yet), and there are no reviews to rate.
 */
export function HomeJsonLd() {
  const home = new URL("/", env.NEXT_PUBLIC_APP_URL).href;
  const organization = { "@id": `${home}#organization` };
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        ...organization,
        name: SITE_NAME,
        url: home,
        logo: new URL("/logo.png", home).href,
        ...(supportEmail && {
          contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: supportEmail },
        }),
      },
      {
        "@type": "WebSite",
        "@id": `${home}#website`,
        name: SITE_NAME,
        alternateName: "Family Forest",
        url: home,
        inLanguage: "en",
        publisher: organization,
      },
      {
        "@type": "WebApplication",
        "@id": `${home}#app`,
        name: SITE_NAME,
        url: home,
        description: SITE_SUMMARY,
        image: new URL(SHARE_IMAGE.url, home).href,
        applicationCategory: "LifestyleApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires JavaScript and a modern web browser",
        featureList: SITE_FEATURES,
        offers: {
          "@type": "Offer",
          name: "Free",
          price: 0,
          priceCurrency: "USD",
          description: FREE_OFFER,
          url: new URL("/pricing", home).href,
        },
        publisher: organization,
      },
      {
        "@type": "FAQPage",
        "@id": `${home}#faq`,
        mainEntity: SITE_FAQ.map(({ question, answer }) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      },
    ],
  };
  // "<" is escaped so no text can close the script tag.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
