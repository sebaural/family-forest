import { landingCard, SectionHeading } from "@/components/landing/LandingSections";
import { SITE_FAQ } from "@/lib/site-facts";

/** The same questions and answers as the FAQPage structured data, which must match what is shown. */
export function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-4 md:py-8">
      <SectionHeading title="Family tree maker questions and answers" />
      <div className="grid gap-5 md:grid-cols-2">
        {SITE_FAQ.map(({ question, answer }) => (
          <article key={question} className={landingCard}>
            <h3 className="font-semibold">{question}</h3>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{answer}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
