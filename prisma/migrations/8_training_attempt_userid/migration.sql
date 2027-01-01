-- AUDIT 2026-12-31 (MUST 8/9 — per-account training attempts)
-- Additive only: legacy rows stay NULL (the anonymous shared floor) and
-- remain readable by the unscoped queries; new signed-in attempts carry userId.
ALTER TABLE "TrainingAttempt" ADD COLUMN "userId" TEXT;
CREATE INDEX "TrainingAttempt_userId_idx" ON "TrainingAttempt"("userId");
