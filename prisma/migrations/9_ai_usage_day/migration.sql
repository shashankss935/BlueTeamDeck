-- Additive migration for AiUsageDay (per-user daily AI budget ledger).
-- Protects paid LLM/vision/TTS endpoints from open-signup cost exhaustion.
CREATE TABLE IF NOT EXISTS "AiUsageDay" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "calls" INTEGER NOT NULL DEFAULT 0,
    "tokens" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiUsageDay_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AiUsageDay_userId_day_key" ON "AiUsageDay"("userId", "day");
CREATE INDEX IF NOT EXISTS "AiUsageDay_day_idx" ON "AiUsageDay"("day");
