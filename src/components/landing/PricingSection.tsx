import Link from "next/link";
import { SectionHeading, SoonBadge, landingCard } from "@/components/landing/LandingSections";
import { secondaryButton } from "@/components/ui/styles";
import { GRACE_DAYS } from "@/lib/account-lifecycle";
import { PLAN_LIMITS } from "@/lib/plan-limits";

// Server component only: plan-limits imports the database client.
// Limits come from PLAN_LIMITS so this copy can't drift from what the server enforces.
// Prices stay "Coming soon" until Stripe checkout (Phase 7).

const count = (n: number, one: string, many = `${one}s`) =>
  Number.isFinite(n) ? `${n} ${n === 1 ? one : many}` : `Unlimited ${many}`;

const free = PLAN_LIMITS.FREE;
const pro = PLAN_LIMITS.PRO;
const family = PLAN_LIMITS.FAMILY;

type Plan = {
  name: string;
  price: React.ReactNode;
  features: string[];
  recommended?: boolean;
  cta: React.ReactNode;
  note?: string;
};

function ComingSoonPrice() {
  return (
    <p className="flex items-center gap-2">
      <span className="text-3xl font-bold tracking-tight">—</span>
      <SoonBadge />
    </p>
  );
}

function ComingSoonButton() {
  return (
    <button type="button" disabled className={`${secondaryButton} w-full`}>
      Coming soon
    </button>
  );
}

export function PricingSection({ signedIn }: { signedIn: boolean }) {
  const plans: Plan[] = [
    {
      name: "Free",
      price: (
        <p>
          <span className="text-3xl font-bold tracking-tight">$0</span>
          <span className="text-sm text-gray-500"> for your first year</span>
        </p>
      ),
      features: [
        `Up to ${count(free.members, "member")} across your trees`,
        count(free.trees, "tree"),
        `${count(free.collaborators, "editor")} per tree`,
        "Unlimited viewers",
        "PDF, SVG & JPEG export",
      ],
      cta: (
        <Link
          href={signedIn ? "/tree" : "/auth/sign-up"}
          prefetch={signedIn ? false : undefined}
          className={`${secondaryButton} w-full`}
        >
          {signedIn ? "Go to your trees" : "Start building free"}
        </Link>
      ),
      note: `After the free year, a paid plan keeps your trees; without one the account is read-only for ${GRACE_DAYS} days, then deleted.`,
    },
    {
      name: "Pro",
      recommended: true,
      price: <ComingSoonPrice />,
      features: [
        `${count(pro.trees, "tree")} & ${count(pro.members, "member").toLowerCase()}`,
        `Up to ${count(pro.collaborators, "editor")} per tree`,
        "Unlimited viewers",
        "PDF, SVG & JPEG export",
      ],
      cta: <ComingSoonButton />,
    },
    {
      name: "Family",
      price: <ComingSoonPrice />,
      features: ["Everything in Pro", `${count(family.collaborators, "editor")} per tree`],
      cta: <ComingSoonButton />,
    },
  ];

  return (
    <section id="pricing" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-4 md:py-8">
      <SectionHeading
        title="Flexible plans for casual builders and family reunions"
        subtitle="Start free for a year. No card needed."
      />
      <div className="grid gap-5 md:grid-cols-3">
        {plans.map((plan) => (
          <article
            key={plan.name}
            className={`${landingCard} relative flex flex-col ${
              plan.recommended ? "!border-emerald-500 ring-1 ring-emerald-500 dark:!border-emerald-500" : ""
            }`}
          >
            {plan.recommended && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-emerald-600 px-3 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                Recommended
              </span>
            )}
            <h3 className="font-semibold">{plan.name}</h3>
            <div className="mt-3">{plan.price}</div>
            <ul className="mt-5 flex-1 space-y-2 text-sm text-gray-600 dark:text-gray-400">
              {plan.features.map((feature) => (
                <li key={feature} className="flex gap-2">
                  <span aria-hidden="true" className="text-emerald-600 dark:text-emerald-400">
                    ✓
                  </span>
                  {feature}
                </li>
              ))}
            </ul>
            <div className="mt-6">{plan.cta}</div>
            {plan.note && <p className="mt-3 text-xs text-gray-500">{plan.note}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}
