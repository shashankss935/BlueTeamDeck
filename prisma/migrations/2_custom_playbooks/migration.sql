-- BATCH 6 (v219) — authoring beyond add-step: fully custom runbooks.
-- Adds CustomPlaybook on top of the 1_multiuser_identity baseline; the
-- steps themselves live in the existing PlaybookStep table with
-- playbookId = the custom id, so the amendment pipeline serves them.
-- Applied at build time by `prisma migrate deploy` and, when the
-- build environment cannot reach the database, by the runtime schema
-- guard (src/lib/db-ensure.ts) — statement-by-statement idempotent
-- (42P07/42710 already-exists tolerated).

-- CreateTable
CREATE TABLE "CustomPlaybook" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'workflow',
    "severity" TEXT NOT NULL DEFAULT 'Medium',
    "appliesTo" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomPlaybook_pkey" PRIMARY KEY ("id")
);
