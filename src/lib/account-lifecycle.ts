/**
 * The free year and what follows, as pure functions shared by the server and the
 * client. Every account is free for FREE_TERM_DAYS, then read-only for
 * GRACE_DAYS unless it pays, then deleted (by the daily account-expiry cron).
 */
export const FREE_TERM_DAYS = 365;
export const GRACE_DAYS = 30;
/** Reminder emails go out this many days before the free year ends. */
export const REMINDER_DAYS = [30, 7, 1] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

export const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS);

export type AccountState = "active" | "expiring" | "readOnly";

export interface SubscriptionLike {
  plan: "FREE" | "PRO" | "FAMILY";
  status: "ACTIVE" | "PAST_DUE" | "CANCELED" | "TRIALING";
  currentPeriodEnd: Date | null;
  freeUntil: Date | null;
}

/** A paid plan that is current: active or trialing, and not past its period end. */
export function isPaid(sub: SubscriptionLike | null, now = new Date()): boolean {
  if (!sub || sub.plan === "FREE") return false;
  if (sub.status !== "ACTIVE" && sub.status !== "TRIALING") return false;
  return !sub.currentPeriodEnd || sub.currentPeriodEnd > now;
}

export interface AccountStatus {
  state: AccountState;
  /** Paid accounts and admins never expire. */
  exempt: boolean;
  freeUntil: Date;
  /** When the account is deleted if it still hasn't paid. */
  deleteAt: Date;
}

export function accountStatus(
  user: { createdAt: Date; role: "USER" | "ADMIN"; subscription: SubscriptionLike | null },
  now = new Date(),
): AccountStatus {
  const freeUntil = user.subscription?.freeUntil ?? addDays(user.createdAt, FREE_TERM_DAYS);
  const deleteAt = addDays(freeUntil, GRACE_DAYS);
  const exempt = user.role === "ADMIN" || isPaid(user.subscription, now);
  const state: AccountState = exempt
    ? "active"
    : now >= freeUntil
      ? "readOnly"
      : now >= addDays(freeUntil, -REMINDER_DAYS[0])
        ? "expiring"
        : "active";
  return { state, exempt, freeUntil, deleteAt };
}

/** Which expiry step is due: the latest one not yet done, or null. Stage numbers match Subscription.expiryNoticeStage. */
export type ExpiryStep =
  | { kind: "delete" }
  | { kind: "locked"; stage: 4 }
  | { kind: "reminder"; stage: 1 | 2 | 3; daysLeft: number };

export function dueExpiryStep(
  status: AccountStatus,
  noticeStage: number,
  now = new Date(),
): ExpiryStep | null {
  if (status.exempt) return null;
  if (now >= status.deleteAt) return { kind: "delete" };
  if (now >= status.freeUntil) return noticeStage < 4 ? { kind: "locked", stage: 4 } : null;
  const daysLeft = Math.ceil((status.freeUntil.getTime() - now.getTime()) / DAY_MS);
  const stage =
    daysLeft <= REMINDER_DAYS[2]
      ? 3
      : daysLeft <= REMINDER_DAYS[1]
        ? 2
        : daysLeft <= REMINDER_DAYS[0]
          ? 1
          : 0;
  return stage > noticeStage ? { kind: "reminder", stage: stage as 1 | 2 | 3, daysLeft } : null;
}

export const ACCOUNT_READ_ONLY =
  "Your free year has ended, so this account is read-only. Upgrade to keep editing.";
export const TREE_LOCKED = "This tree is read-only: its owner's free year has ended.";
