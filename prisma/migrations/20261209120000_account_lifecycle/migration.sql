-- Account lifecycle: every account is free for one year, then read-only for 30 days, then deleted.
-- Additive only.

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "expiryNoticeStage" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "freeUntil" TIMESTAMP(3);

-- Backfill: existing accounts get one year from when they signed up.
UPDATE "Subscription" AS s
SET "freeUntil" = u."createdAt" + INTERVAL '365 days'
FROM "User" AS u
WHERE u."id" = s."userId" AND s."freeUntil" IS NULL;
