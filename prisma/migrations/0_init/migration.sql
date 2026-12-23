-- CreateTable
CREATE TABLE "AnalystProfile" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "xp" INTEGER NOT NULL DEFAULT 0,
    "totalTriages" INTEGER NOT NULL DEFAULT 0,
    "correctTriages" INTEGER NOT NULL DEFAULT 0,
    "escalations" INTEGER NOT NULL DEFAULT 0,
    "incidentsClosed" INTEGER NOT NULL DEFAULT 0,
    "playbooksUsed" INTEGER NOT NULL DEFAULT 0,
    "shiftCount" INTEGER NOT NULL DEFAULT 0,
    "guidedMode" BOOLEAN NOT NULL DEFAULT true,
    "targetTrack" TEXT,
    "techniqueLog" TEXT,
    "calibrationLog" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnalystProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Achievement" (
    "id" TEXT NOT NULL,
    "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Achievement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LessonProgress" (
    "id" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "quizScore" INTEGER,

    CONSTRAINT "LessonProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlaybookStep" (
    "id" TEXT NOT NULL,
    "playbookId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "amended" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PlaybookStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VulnAssignment" (
    "id" TEXT NOT NULL,
    "assignedTo" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Assigned',
    "note" TEXT,
    "activity" TEXT,
    "riskBy" TEXT,
    "riskJustification" TEXT,
    "riskExpiresAt" TIMESTAMP(3),
    "fpJustification" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "discoveredAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VulnAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScanRun" (
    "id" TEXT NOT NULL,
    "zone" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "targetAssets" TEXT NOT NULL DEFAULT '[]',
    "targetFindingId" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "durationMs" INTEGER NOT NULL DEFAULT 20000,
    "completedAt" TIMESTAMP(3),
    "newFindings" TEXT NOT NULL DEFAULT '[]',
    "newResolved" TEXT NOT NULL DEFAULT '[]',

    CONSTRAINT "ScanRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftSnapshot" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "data" TEXT NOT NULL,
    "alerts" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShiftSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyRun" (
    "id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "dayNumber" INTEGER NOT NULL,
    "scenarioKey" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "maxScore" INTEGER NOT NULL,
    "hintsUsed" INTEGER NOT NULL,
    "durationSec" INTEGER NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ColdCase" (
    "id" TEXT NOT NULL,
    "templateKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "snapshot" TEXT NOT NULL,
    "sealedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'cold',
    "reopenedAlertId" TEXT,
    "reopenedAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "ColdCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewRun" (
    "id" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "band" TEXT NOT NULL DEFAULT '',
    "mode" TEXT NOT NULL DEFAULT 'knowledge',
    "questionIds" TEXT NOT NULL,
    "answers" TEXT NOT NULL,
    "avgScore" INTEGER NOT NULL,
    "voiceUsed" BOOLEAN NOT NULL DEFAULT true,
    "durationSec" INTEGER NOT NULL DEFAULT 0,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingAttempt" (
    "id" TEXT NOT NULL,
    "scenarioKey" TEXT NOT NULL,
    "templateVersion" TEXT,
    "level" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "length" TEXT NOT NULL,
    "categories" TEXT NOT NULL,
    "skills" TEXT NOT NULL,
    "pathId" TEXT,
    "score" INTEGER NOT NULL,
    "maxScore" INTEGER NOT NULL,
    "skillScores" TEXT NOT NULL,
    "decisions" TEXT NOT NULL,
    "hintsUsed" INTEGER NOT NULL DEFAULT 0,
    "durationSec" INTEGER NOT NULL DEFAULT 0,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TrainingAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Case" (
    "id" TEXT NOT NULL,
    "scenarioKey" TEXT NOT NULL,
    "blueprintId" TEXT NOT NULL,
    "analyst" TEXT NOT NULL DEFAULT 'anonymous',
    "tier" TEXT NOT NULL DEFAULT 'L1',
    "status" TEXT NOT NULL DEFAULT 'open',
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    "verdict" TEXT,
    "verdictRationale" TEXT,
    "confidence" INTEGER,

    CONSTRAINT "Case_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseReport" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "dataClassification" TEXT NOT NULL DEFAULT '',
    "behaviorAnalysis" TEXT NOT NULL DEFAULT '',
    "destinationReputation" TEXT NOT NULL DEFAULT '',
    "logCorrelation" TEXT NOT NULL DEFAULT '',
    "endpointAnalysis" TEXT NOT NULL DEFAULT '',
    "businessImpact" TEXT NOT NULL DEFAULT '',
    "iocs" TEXT NOT NULL DEFAULT '',
    "finalNotes" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CaseReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Handoff" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "fromTier" TEXT NOT NULL,
    "toTier" TEXT NOT NULL,
    "ticket" TEXT,
    "brief" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "gateErrors" TEXT,

    CONSTRAINT "Handoff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceItem" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "eventIds" TEXT NOT NULL,
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "collectedBy" TEXT NOT NULL,
    "integrityHash" TEXT NOT NULL,
    "classification" TEXT NOT NULL DEFAULT 'internal',
    "confidence" TEXT NOT NULL DEFAULT 'medium',
    "custody" TEXT NOT NULL,

    CONSTRAINT "EvidenceItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActionRecord" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'proposed',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActionRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScoreRecord" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "earned" INTEGER NOT NULL,
    "max" INTEGER NOT NULL,
    "detail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScoreRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScenarioBlueprint" (
    "id" TEXT NOT NULL,
    "scenarioKey" TEXT NOT NULL,
    "seed" INTEGER NOT NULL,
    "variantOf" TEXT,
    "payload" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScenarioBlueprint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SimEvent" (
    "id" TEXT NOT NULL,
    "scenarioKey" TEXT NOT NULL,
    "seed" INTEGER NOT NULL,
    "blueprintId" TEXT NOT NULL,
    "ts" TIMESTAMP(3) NOT NULL,
    "source" TEXT NOT NULL,
    "host" TEXT,
    "user" TEXT,
    "ip" TEXT,
    "fields" TEXT NOT NULL,
    "isDecoy" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "SimEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TutorSession" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "view" TEXT,
    "selectionId" TEXT,
    "mode" TEXT,
    "level" TEXT,
    "stepsDone" INTEGER NOT NULL DEFAULT 1,
    "hintsUsed" INTEGER NOT NULL DEFAULT 0,
    "tier2Actions" INTEGER NOT NULL DEFAULT 0,
    "turns" TEXT NOT NULL DEFAULT '[]',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    "debriefJson" TEXT,
    "timeSpentSec" INTEGER,

    CONSTRAINT "TutorSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvestigationSession" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "scenarioId" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'guided',
    "pins" TEXT NOT NULL DEFAULT '[]',
    "ticket" TEXT NOT NULL DEFAULT '[]',
    "actions" TEXT NOT NULL DEFAULT '[]',
    "chat" TEXT NOT NULL DEFAULT '[]',
    "grade" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvestigationSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DailyRun_date_key" ON "DailyRun"("date");

-- CreateIndex
CREATE UNIQUE INDEX "CaseReport_caseId_key" ON "CaseReport"("caseId");

-- CreateIndex
CREATE UNIQUE INDEX "ScenarioBlueprint_scenarioKey_seed_key" ON "ScenarioBlueprint"("scenarioKey", "seed");

-- CreateIndex
CREATE INDEX "SimEvent_scenarioKey_seed_source_ts_idx" ON "SimEvent"("scenarioKey", "seed", "source", "ts");

-- CreateIndex
CREATE INDEX "TutorSession_sessionId_idx" ON "TutorSession"("sessionId");

-- CreateIndex
CREATE INDEX "InvestigationSession_scenarioId_idx" ON "InvestigationSession"("scenarioId");

-- CreateIndex
CREATE UNIQUE INDEX "InvestigationSession_sessionId_scenarioId_attemptId_key" ON "InvestigationSession"("sessionId", "scenarioId", "attemptId");

-- AddForeignKey
ALTER TABLE "CaseReport" ADD CONSTRAINT "CaseReport_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handoff" ADD CONSTRAINT "Handoff_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceItem" ADD CONSTRAINT "EvidenceItem_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActionRecord" ADD CONSTRAINT "ActionRecord_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScoreRecord" ADD CONSTRAINT "ScoreRecord_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

