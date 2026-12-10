import { isPaid } from "@/lib/account-lifecycle";
import { db } from "@/lib/db";

export const PLAN_LIMITS = {
  FREE: { trees: 1, members: 25, collaborators: 2 },
  PRO: { trees: Infinity, members: Infinity, collaborators: 20 },
  FAMILY: { trees: Infinity, members: Infinity, collaborators: Infinity },
} as const;

export type PlanName = keyof typeof PLAN_LIMITS;
export type PlanLimits = (typeof PLAN_LIMITS)[PlanName];

/** The plan in force: a paid plan only while it is current (see isPaid), otherwise FREE. */
export async function getPlan(userId: string): Promise<PlanName> {
  const sub = await db.subscription.findUnique({
    where: { userId },
    select: { plan: true, status: true, currentPeriodEnd: true, freeUntil: true },
  });
  if (!sub || !isPaid(sub)) return "FREE";
  return sub.plan in PLAN_LIMITS ? sub.plan : "FREE";
}

export async function getPlanLimits(userId: string): Promise<PlanLimits> {
  return PLAN_LIMITS[await getPlan(userId)];
}

/** Shown when an add would pass the owner's member cap (counted across all their trees). */
export function memberLimitMessage(limit: number): string {
  return `You've reached the ${limit}-member limit across your trees. Upgrade to Pro for unlimited members.`;
}
