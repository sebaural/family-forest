import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";

export const RESET_TTL_MINUTES = 60;
/** At most one reset email per account per minute. */
const RESEND_COOLDOWN_MS = 60_000;

// Reset tokens live in NextAuth's VerificationToken table (unused otherwise),
// keyed by user. Only a sha256 of the token is stored, so a DB leak can't be used to reset.
const identifierFor = (userId: string) => `reset:${userId}`;
const hashToken = (raw: string) => createHash("sha256").update(raw).digest("hex");

/**
 * Replaces the user's reset token with a new one and returns the raw token,
 * or null when one was issued less than a minute ago.
 */
export async function createResetToken(userId: string): Promise<string | null> {
  const identifier = identifierFor(userId);
  const ttlMs = RESET_TTL_MINUTES * 60_000;
  const recent = await db.verificationToken.findFirst({
    // A token's expiry is its creation time + TTL.
    where: { identifier, expires: { gt: new Date(Date.now() + ttlMs - RESEND_COOLDOWN_MS) } },
    select: { token: true },
  });
  if (recent) return null;

  const raw = randomBytes(32).toString("base64url");
  await db.$transaction([
    db.verificationToken.deleteMany({ where: { identifier } }),
    db.verificationToken.create({
      data: { identifier, token: hashToken(raw), expires: new Date(Date.now() + ttlMs) },
    }),
  ]);
  return raw;
}

/** The user id a raw token belongs to, if it's a live reset token. */
export async function findValidResetToken(raw: string): Promise<string | null> {
  if (!raw) return null;
  const row = await db.verificationToken.findUnique({ where: { token: hashToken(raw) } });
  if (!row || !row.identifier.startsWith("reset:") || row.expires <= new Date()) return null;
  return row.identifier.slice("reset:".length);
}

/** Removes every reset token of a user (after a successful reset). */
export function resetTokenFilter(userId: string) {
  return { identifier: identifierFor(userId) };
}
