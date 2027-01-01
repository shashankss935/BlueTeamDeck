-- Additive migration for TrainingAttempt.userId (per-user training isolation).
-- Non-destructive: legacy rows keep userId = '' and are excluded from individual
-- learner views so existing data is preserved without cross-user leakage.
ALTER TABLE "TrainingAttempt" ADD COLUMN IF NOT EXISTS "userId" TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS "TrainingAttempt_userId_completedAt_idx" ON "TrainingAttempt"("userId", "completedAt");
