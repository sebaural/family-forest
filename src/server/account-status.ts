import "server-only";
import { cache } from "react";
import { accountStatus, type AccountStatus } from "@/lib/account-lifecycle";
import { db } from "@/lib/db";

const subscriptionSelect = {
  plan: true,
  status: true,
  currentPeriodEnd: true,
  freeUntil: true,
} as const;

/**
 * Where an account stands in its free year (active, expiring, read-only).
 * Cached per request, since every mutation checks it. Null if the user is gone.
 */
export const getAccountStatus = cache(async (userId: string): Promise<AccountStatus | null> => {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { createdAt: true, role: true, subscription: { select: subscriptionSelect } },
  });
  return user ? accountStatus(user) : null;
});

export async function isReadOnly(userId: string): Promise<boolean> {
  return (await getAccountStatus(userId))?.state === "readOnly";
}
