-- Additive migration for InterviewRun.userId (matches schema.prisma:178)
ALTER TABLE "InterviewRun" ADD COLUMN IF NOT EXISTS "userId" TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS "InterviewRun_userId_completedAt_idx" ON "InterviewRun"("userId", "completedAt");
