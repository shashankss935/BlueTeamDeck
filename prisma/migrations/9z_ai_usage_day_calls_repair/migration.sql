-- Repair: production AiUsageDay may pre-exist with a different shape
-- (provisioned by a preview/branch build), making migration 9's
-- CREATE TABLE IF NOT EXISTS a no-op and leaving "calls" missing.
-- Additive only: create if absent, add every required column if
-- absent, drop exact (userId, day) duplicates keeping the highest
-- call count, then ensure the unique/day indexes Prisma upsert needs.
CREATE TABLE IF NOT EXISTS "AiUsageDay" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "calls" INTEGER NOT NULL DEFAULT 0,
    "tokens" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiUsageDay_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "AiUsageDay" ADD COLUMN IF NOT EXISTS "id" TEXT NOT NULL DEFAULT '';
ALTER TABLE "AiUsageDay" ADD COLUMN IF NOT EXISTS "userId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "AiUsageDay" ADD COLUMN IF NOT EXISTS "day" TEXT NOT NULL DEFAULT '';
ALTER TABLE "AiUsageDay" ADD COLUMN IF NOT EXISTS "calls" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "AiUsageDay" ADD COLUMN IF NOT EXISTS "tokens" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "AiUsageDay" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
DELETE FROM "AiUsageDay" a USING "AiUsageDay" b WHERE a."userId" = b."userId" AND a."day" = b."day" AND (a."calls" < b."calls" OR (a."calls" = b."calls" AND a."id" < b."id"));
CREATE UNIQUE INDEX IF NOT EXISTS "AiUsageDay_userId_day_key" ON "AiUsageDay"("userId", "day");
CREATE INDEX IF NOT EXISTS "AiUsageDay_day_idx" ON "AiUsageDay"("day");
