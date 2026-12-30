import { isPaid } from "@/lib/account-lifecycle";
import { db } from "@/lib/db";

export const PLAN_LIMITS = {
  FREE: { trees: 1, members: 25, collaborators: 2 },
  PRO: { trees: Infinity, members: Infinity, collaborators: 20 },
  FAMILY: { trees: Infinity, members: Infinity, collaborators: Infinity },
} as const;

export type PlanName = keyof typeof PLAN_LIMITS;
export type PlanLimits = { readonly trees: number; readonly members: number; readonly collaborators: number };

/**
 * The website owner's account (role ADMIN, set only in the database). Not a plan:
 * it is unlimited whatever the plans are, and never expires (see accountStatus).
 */
export const OWNER_LIMITS: PlanLimits = { trees: Infinity, members: Infinity, collaborators: Infinity };

/** The plan in force: a paid plan only while it is current (see isPaid), otherwise FREE. */
export async function getPlan(userId: string): Promise<PlanName> {
  const sub = await db.subscription.findUnique({
    where: { userId },
    select: { plan: true, status: true, currentPeriodEnd: true, freeUntil: true },
  });
  if (!sub || !isPaid(sub)) return "FREE";
  return sub.plan in PLAN_LIMITS ? sub.plan : "FREE";
}

/** What the account may have: no limits for the website owner, otherwise its plan's. */
export async function getPlanLimits(userId: string): Promise<PlanLimits> {
  const [user, plan] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { role: true } }),
    getPlan(userId),
  ]);
  return user?.role === "ADMIN" ? OWNER_LIMITS : PLAN_LIMITS[plan];
}

/** Shown when an add would pass the owner's member cap (counted across all their trees). */
export function memberLimitMessage(limit: number): string {
  return `You've reached the ${limit}-member limit across your trees. Upgrade to Pro for unlimited members.`;
}
