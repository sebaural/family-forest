import "server-only";
import { accountStatus, dueExpiryStep, type ExpiryStep } from "@/lib/account-lifecycle";
import { db } from "@/lib/db";
import { sendAccountExpiringEmail, sendAccountLockedEmail } from "@/lib/email";
import { deleteUserCompletely } from "@/server/account-delete";

export interface ExpiryAction {
  userId: string;
  email: string;
  step: ExpiryStep;
}

export interface ExpiryResult {
  now: string;
  dryRun: boolean;
  actions: ExpiryAction[];
  reminded: number;
  locked: number;
  deleted: number;
  failed: number;
}

/**
 * Daily: walks every account through its free year. Unpaid accounts get a
 * reminder 30, 7 and 1 days before the year ends, an email when they turn
 * read-only, and are deleted (with the trees they own) 30 days after that.
 * Each account gets at most one step per run, the latest one due; the stage is
 * saved only after the email is sent, so a failed send is retried next run.
 * `userIds` restricts the run to those accounts (tests).
 */
export async function runAccountExpiry({
  dryRun = false,
  now = new Date(),
  userIds,
}: { dryRun?: boolean; now?: Date; userIds?: string[] } = {}): Promise<ExpiryResult> {
  const users = await db.user.findMany({
    where: { role: "USER", ...(userIds ? { id: { in: userIds } } : {}) },
    select: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
      role: true,
      subscription: {
        select: {
          id: true,
          plan: true,
          status: true,
          currentPeriodEnd: true,
          freeUntil: true,
          expiryNoticeStage: true,
        },
      },
    },
  });

  const result: ExpiryResult = {
    now: now.toISOString(),
    dryRun,
    actions: [],
    reminded: 0,
    locked: 0,
    deleted: 0,
    failed: 0,
  };

  for (const user of users) {
    const status = accountStatus(user, now);
    const step = dueExpiryStep(status, user.subscription?.expiryNoticeStage ?? 0, now);
    if (!step) continue;
    result.actions.push({ userId: user.id, email: user.email, step });
    if (dryRun) continue;

    try {
      if (step.kind === "delete") {
        if (await deleteUserCompletely(user.id)) result.deleted += 1;
        continue;
      }
      const sent =
        step.kind === "locked"
          ? await sendAccountLockedEmail({ to: user.email, name: user.name, deleteAt: status.deleteAt })
          : await sendAccountExpiringEmail({
              to: user.email,
              name: user.name,
              daysLeft: step.daysLeft,
              freeUntil: status.freeUntil,
            });
      if (!sent) {
        result.failed += 1;
        continue;
      }
      // Accounts made before subscriptions existed get one now, holding the stage.
      await db.subscription.upsert({
        where: { userId: user.id },
        create: { userId: user.id, freeUntil: status.freeUntil, expiryNoticeStage: step.stage },
        update: { expiryNoticeStage: step.stage, freeUntil: status.freeUntil },
      });
      if (step.kind === "locked") result.locked += 1;
      else result.reminded += 1;
    } catch (error) {
      console.error("Account expiry step failed", { userId: user.id, step: step.kind, error });
      result.failed += 1;
    }
  }
  return result;
}
