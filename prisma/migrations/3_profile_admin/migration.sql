-- v224 (PROFILE PAGE + ADMIN CONSOLE 8A) — additive only, no destructive
-- change, no data loss. Applied at build time by `prisma migrate deploy`.

-- ProfileMeta: display identity + avatar preference + per-section public
-- profile privacy + share slug. Absent row = all defaults (sharing OFF).
CREATE TABLE "ProfileMeta" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "displayName" TEXT,
    "avatarInitials" TEXT,
    "avatarColor" TEXT,
    "publicSlug" TEXT,
    "publicEnabled" BOOLEAN NOT NULL DEFAULT false,
    "privacy" TEXT NOT NULL DEFAULT '{}',
    "prefsJson" TEXT NOT NULL DEFAULT '{}',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedAt_" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "ProfileMeta_publicSlug_key" ON "ProfileMeta"("publicSlug");

-- Assignment: admin -> learner (or broadcast when learnerId is NULL).
-- Completion is auto-detected from graded rows, never manual.
CREATE TABLE "Assignment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "learnerId" TEXT,
    "kind" TEXT NOT NULL,
    "refId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "note" TEXT,
    "dueAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "cancelledAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Assignment_learnerId_idx" ON "Assignment"("learnerId");
CREATE INDEX "Assignment_kind_refId_idx" ON "Assignment"("kind", "refId");

-- Invite: single-use expiring learner invites (hashed tokens only).
CREATE TABLE "Invite" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "Invite_tokenHash_key" ON "Invite"("tokenHash");

-- ExternalCert: self-reported outside credentials (never in rank/skills).
CREATE TABLE "ExternalCert" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "issuer" TEXT NOT NULL,
    "obtainedAt" TIMESTAMP(3) NOT NULL,
    "verifyUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ExternalCert_userId_idx" ON "ExternalCert"("userId");

-- SocialLink: optional public https links (github | linkedin).
CREATE TABLE "SocialLink" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "SocialLink_userId_provider_key" ON "SocialLink"("userId", "provider");
