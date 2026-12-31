import { supportEmail } from "@/components/landing/InfoPage";
import { env } from "@/env";
import { AFTER_FREE_TERM, FREE_OFFER, SITE_FAQ, SITE_FEATURES, SITE_NAME, SITE_SUMMARY } from "@/lib/site-facts";

export const dynamic = "force-static";

/** A plain-text summary for AI assistants, in the llms.txt format (https://llmstxt.org). */
export function GET() {
  const link = (path: string, name: string, about: string) =>
    `- [${name}](${new URL(path, env.NEXT_PUBLIC_APP_URL).href}): ${about}`;
  const text = [
    `# ${SITE_NAME}`,
    `> ${SITE_SUMMARY}`,
    "## Features",
    SITE_FEATURES.map((feature) => `- ${feature}`).join("\n"),
    "## Pricing",
    `- ${FREE_OFFER}\n- ${AFTER_FREE_TERM}`,
    "## Not available yet",
    "- The Family plan and its price\n- Print shop for posters and keepsakes\n- GEDCOM import or export",
    "## Questions and answers",
    ...SITE_FAQ.map(({ question, answer }) => `### ${question}\n${answer}`),
    "## Pages",
    [
      link("/", "Home", "what FamilyForest does and how it works"),
      link("/demo", "Live demo", "a sample family tree to try without an account"),
      link("/pricing", "Pricing", "the free year and what follows"),
      link("/privacy", "Privacy Policy", "what is stored, why, and who can see it"),
      link("/data", "Export or delete your data", "how to download a tree or remove data"),
      link("/contact", "Contact and support", "how to get help"),
    ].join("\n"),
    ...(supportEmail ? [`Support: ${supportEmail}`] : []),
  ].join("\n\n");
  return new Response(`${text}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
