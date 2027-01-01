-- AUDIT 2026-12-31 (MUST 11 — per-account daily AI budget)
CREATE TABLE "AiUsageDay" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AiUsageDay_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AiUsageDay_userId_day_idx" ON "AiUsageDay"("userId", "day");
