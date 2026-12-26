-- Allow fractional PBQ partial scores (0.25/0.5/0.75) and PBQ draft autosave
ALTER TABLE "ExamAttempt" ALTER COLUMN "score" TYPE DOUBLE PRECISION;
ALTER TABLE "ExamAttempt" ALTER COLUMN "pbqScore" TYPE DOUBLE PRECISION;
ALTER TABLE "ExamAttempt" ADD COLUMN IF NOT EXISTS "pbqDraft" TEXT;
