-- v230: additive migration for refresh-token rotation + guest invite links + feedback inbox.
-- Safe and idempotent with db-ensure (ADD COLUMN IF NOT EXISTS + CREATE TABLE/INDEX IF NOT EXISTS).

ALTER TABLE "AuthSession" ADD COLUMN IF NOT EXISTS "familyId" TEXT;
ALTER TABLE "AuthSession" ADD COLUMN IF NOT EXISTS "refreshHash" TEXT;
ALTER TABLE "AuthSession" ADD COLUMN IF NOT EXISTS "refreshRotatedAt" TIMESTAMP(3);
ALTER TABLE "AuthSession" ADD COLUMN IF NOT EXISTS "absoluteExpiresAt" TIMESTAMP(3);
ALTER TABLE "AuthSession" ADD COLUMN IF NOT EXISTS "isGuest" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AuthSession" ADD COLUMN IF NOT EXISTS "guestLinkId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "AuthSession_refreshHash_key" ON "AuthSession"("refreshHash");
CREATE INDEX IF NOT EXISTS "AuthSession_familyId_idx" ON "AuthSession"("familyId");
CREATE INDEX IF NOT EXISTS "AuthSession_guestLinkId_idx" ON "AuthSession"("guestLinkId");

CREATE TABLE IF NOT EXISTS "GuestLink" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "label" TEXT NOT NULL,
    "note" TEXT,
    "tokenHash" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "maxUses" INTEGER NOT NULL DEFAULT 1,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "revokedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "allowedModules" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "GuestLink_tokenHash_key" ON "GuestLink"("tokenHash");
CREATE INDEX IF NOT EXISTS "GuestLink_expiresAt_idx" ON "GuestLink"("expiresAt");

CREATE TABLE IF NOT EXISTS "GuestEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "guestLinkId" TEXT,
    "kind" TEXT NOT NULL,
    "ipHash" TEXT,
    "detail" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "GuestEvent_guestLinkId_at_idx" ON "GuestEvent"("guestLinkId", "at");

CREATE TABLE IF NOT EXISTS "FeedbackItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "source" TEXT NOT NULL,
    "userId" TEXT,
    "guestLinkId" TEXT,
    "guestLabel" TEXT,
    "module" TEXT,
    "rating" INTEGER,
    "tried" TEXT,
    "worked" TEXT,
    "confusing" TEXT,
    "bugs" TEXT,
    "suggestions" TEXT,
    "contactEmail" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "FeedbackItem_status_createdAt_idx" ON "FeedbackItem"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "FeedbackItem_guestLinkId_idx" ON "FeedbackItem"("guestLinkId");
