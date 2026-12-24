-- v223 (AUTH WALL) — email identity, roles, hashed sessions, provider
-- identities, auth events, admin audit. Applied at build time by
-- `prisma migrate deploy`. ADDITIVE ONLY on the live database: new
-- columns with defaults, new tables + indexes; no destructive change,
-- no data loss. Existing rows keep their progress, attempts and
-- certificates; existing accounts read as LEARNER (the single-admin
-- bootstrap rule promotes exactly one ADMIN_EMAIL match, once).
--
-- One deliberate, documented session reset: the AuthSession rows from
-- v213 store the RAW cookie token as the row id. v223 stores the
-- SHA-256 of the token (hashed at rest — a database leak must not hand
-- out live sessions). Raw rows can never match the hashed lookup, so
-- the migration deletes them: every learner re-logs in exactly once.

-- AlterTable: User gains email (unique, nullable — v213 legacy rows
-- have none), role, disabled, passwordChangedAt.
ALTER TABLE "User" ADD COLUMN "email" TEXT;
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
ALTER TABLE "User" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'LEARNER';
ALTER TABLE "User" ADD COLUMN "disabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN "passwordChangedAt" TIMESTAMP(3);

-- documented one-time session reset (raw-token rows -> hashed-token era)
DELETE FROM "AuthSession";

-- CreateTable: linked login methods (password | google | apple)
CREATE TABLE "UserIdentity" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserIdentity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserIdentity_provider_subject_key" ON "UserIdentity"("provider", "subject");
CREATE INDEX "UserIdentity_userId_idx" ON "UserIdentity"("userId");

-- CreateTable: auth outcomes — DB-backed rate-limit counters + audit
CREATE TABLE "AuthEvent" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "identifier" TEXT,
    "userId" TEXT,
    "ipHash" TEXT,
    "ok" BOOLEAN NOT NULL,
    "detail" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AuthEvent_identifier_at_idx" ON "AuthEvent"("identifier", "at");
CREATE INDEX "AuthEvent_userId_at_idx" ON "AuthEvent"("userId", "at");

-- CreateTable: the admin action ledger
CREATE TABLE "AdminAudit" (
    "id" TEXT NOT NULL,
    "adminUserId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetUserId" TEXT,
    "detail" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdminAudit_at_idx" ON "AdminAudit"("at");
