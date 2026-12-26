-- 50x-upgrade (Part 3) — enforced workflow tables (additive; sqlite test
-- provider uses db push, production Postgres provisions via the runtime
-- schema guard in migration order). Non-destructive: no drops, defaults
-- backfill every new column.

-- CreateTable
CREATE TABLE IF NOT EXISTS "WorkflowAlert" (
    "id" TEXT NOT NULL,
    "alertId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "severity" TEXT NOT NULL,
    "assignedTo" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "raisePacket" TEXT,
    "returnCount" INTEGER NOT NULL DEFAULT 0,
    "returnCodes" TEXT,
    "closedReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WorkflowAlert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "WorkflowIncident" (
    "id" TEXT NOT NULL,
    "alertId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'INCIDENT_L3',
    "commander" TEXT,
    "scribe" TEXT,
    "commsLead" TEXT,
    "artefacts" TEXT NOT NULL DEFAULT '[]',
    "version" INTEGER NOT NULL DEFAULT 1,
    "pirActions" TEXT NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WorkflowIncident_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "WorkflowTransition" (
    "id" TEXT NOT NULL,
    "alertId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "from" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "via" TEXT NOT NULL,
    "note" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WorkflowTransition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "QAReview" (
    "id" TEXT NOT NULL,
    "alertId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sampled" BOOLEAN NOT NULL DEFAULT true,
    "verdict" TEXT NOT NULL,
    "feedback" TEXT,
    "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QAReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "WorkflowSla" (
    "id" TEXT NOT NULL,
    "alertId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "breachedAt" TIMESTAMP(3),
    "ackAt" TIMESTAMP(3),
    CONSTRAINT "WorkflowSla_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ShiftHandover" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "items" TEXT NOT NULL DEFAULT '[]',
    "fromSeat" TEXT NOT NULL,
    "toSeat" TEXT NOT NULL,
    "open" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ShiftHandover_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "WorkflowAlert_alertId_key" ON "WorkflowAlert"("alertId");
CREATE INDEX IF NOT EXISTS "WorkflowAlert_userId_status_idx" ON "WorkflowAlert"("userId", "status");
CREATE INDEX IF NOT EXISTS "WorkflowAlert_status_severity_idx" ON "WorkflowAlert"("status", "severity");
CREATE UNIQUE INDEX IF NOT EXISTS "WorkflowIncident_alertId_key" ON "WorkflowIncident"("alertId");
CREATE INDEX IF NOT EXISTS "WorkflowIncident_userId_status_idx" ON "WorkflowIncident"("userId", "status");
CREATE INDEX IF NOT EXISTS "WorkflowTransition_alertId_at_idx" ON "WorkflowTransition"("alertId", "at");
CREATE INDEX IF NOT EXISTS "WorkflowTransition_userId_idx" ON "WorkflowTransition"("userId");
CREATE INDEX IF NOT EXISTS "QAReview_userId_reviewedAt_idx" ON "QAReview"("userId", "reviewedAt");
CREATE UNIQUE INDEX IF NOT EXISTS "WorkflowSla_alertId_key" ON "WorkflowSla"("alertId");
CREATE INDEX IF NOT EXISTS "WorkflowSla_userId_dueAt_idx" ON "WorkflowSla"("userId", "dueAt");
CREATE UNIQUE INDEX IF NOT EXISTS "ShiftHandover_userId_key" ON "ShiftHandover"("userId");
