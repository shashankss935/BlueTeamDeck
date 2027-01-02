// ============================================================
// SOC Simulator — server-side platform store (singleton)
// Holds live alerts/incidents, applies user actions, scores
// performance, persists career progress via Prisma.
// ============================================================

import { db } from '@/lib/db'
import { gzipSync, gunzipSync } from 'node:zlib'
import { scrubPreVerdictAlert, scrubRawLogSpoilersShared, type EngineAlert, type GroundTruth, type GradingRecord, type Severity, type AlertStatus } from '@/lib/soc/shared/ids'
import { workedIncidentSeed, WORKED_INCIDENT_ID } from '@/lib/soc/shared/case-seeds'
import type { AlertScenario } from '@/lib/soc/shared/scenario-questions'
import { scenarioFor } from '@/lib/soc/shared/scenario-questions'
// v215 BATCH 2: the guide-mode contract (B2/B3/B5)
import {
  GUIDE_MODE_SPECS, HINT_PRICE, resolveGuideMode, type GuideDebrief, type GuideUsage,
} from '@/lib/soc/shared/guide-modes'
import { buildGuideServer, buildGuideClient } from '@/lib/soc/shared/guide-script'
import { catalogueSummary, type CatalogueSummary } from '@/lib/soc/catalogue'
import {
  VM_ASSETS, VM_ZONES, VM_SCANNERS, VM_TEAMS, buildFindings, computeVmMetrics,
  isResolved, scanDurationMs, scanProgress, slaBreachDue, verificationOutcome, vprScore, cvssVectorChips,
  VM_TRANSITIONS,
  type VmActivity, type VmAsset, type VmCatalog, type VmMetrics, type VmSeverity,
  type VmScanRun, type VmScanType, type VmScanner, type VmStatus, type VmTier, type VmZone,
} from '@/lib/soc/vuln-mgmt'
import { PLAYBOOKS, playbookStepsFor, type PlaybookStep, type PlaybookSlice, type CustomPlaybookMeta } from '@/lib/soc/playbooks'
import { ACHIEVEMENTS, levelFor } from '@/lib/soc/academy'
// v213 (MULTIUSER): signed-in learners get per-user academy persistence —
// recordQuizFor / completeLessonFor mirror the singleton write path against
// userId-scoped rows (see src/lib/soc/academy-user.ts). Anonymous requests
// keep the singleton store behavior untouched.
import { recordQuizFor as recordQuizForUser, completeLessonFor as completeLessonForUser, academySliceOf } from '@/lib/soc/academy-user'
import type { Actor } from '@/lib/soc/auth'
import { startHunt as startHuntSession, type HuntFinding, type HuntOutcome, type HuntSession, type HuntStoreSection, type HuntCall } from '@/lib/soc/hunt'
import { recordPickup, recordResolve, normalizeShiftConfig, summarize, type TimedShiftState } from '@/lib/soc/timed-shift'
import type { WorldWatchFinding, WorldWatchReport } from '@/lib/soc/world-watch'
import { SOC_EXAMS, examById, examKey, isExamPassed } from '@/lib/soc/academy-exams'
import { ACADEMY_TRACKS } from '@/lib/soc/academy-curriculum'
import { trackExtras } from '@/lib/soc/academy-modules'
import { lessonKcKey, rewindKey, LESSON_KC_QUESTIONS, REWIND_QUESTIONS, QUIZ_PASS_PCT } from '@/lib/soc/academy-quiz-types'
import { capstoneKey } from '@/lib/soc/academy-progress'
import { recordCalibration, recordTechnique } from '@/lib/soc/insights'
import { sealColdCases } from '@/lib/soc/coldcase'
import type { PlatformMetricsData } from '@/lib/soc/platform-metrics'
import { evaluateProofGate, gradeDisposition, type ProofSubmission } from '@/lib/soc/proof-board'

export interface TriageNote { at: string; by: string; text: string }
export interface TimelineEntry { at: string; by: string; text: string }

export interface SeverityAdjust { from: Severity; to: Severity; justification: string; at: string }
export interface ScoreLine { label: string; max: number; got: number; note: string }
export interface ScoreBreakdown { total: number; lines: ScoreLine[]; at: string }

export interface PlatformAlert extends EngineAlert {
  status: AlertStatus
  classification?: GroundTruth
  classifiedAt?: string
  escalationTier?: number // 1=Tier2, 2=Tier3/IR, 3=CSIRT
  escalatedAt?: string
  resolvedAt?: string
  investigationStartedAt?: string
  triageNotes: TriageNote[]
  timeline: TimelineEntry[]
  /* v10 investigation model */
  viewedTabs: string[]        // evidence tabs the analyst opened (drives scoring)
  peerOpened: boolean         // opened a correlated campaign peer
  checklistDone: string[]     // evidence-collection checklist items ticked
  containment: string[]       // containment actions executed in the simulation
  /* v602 Response Desk: closure-requirement items the analyst ticked
   * on the response plan's closure contract (derived server-side from
   * evidence.response.closure; the resolve gate reads this). Optional:
   * alerts created before v602 have no field and read as empty. */
  closureChecks?: string[]
  severityAdjust?: SeverityAdjust
  closureSummary?: string
  investigationScore?: ScoreBreakdown
  classificationCorrect?: boolean  // v13: server-judged — replaces client-side `classification === groundTruth`
  /* v215 BATCH 2 (B5): the guide-mode contract on the alert — hint
   * usage, stage tracking, submit-gate answers and the post-verdict
   * debrief (rides the snapshot persistence like every other field).
   * Usage is PUBLIC (the learner's own record); the debrief is built
   * server-side at classify time from the GuideScript server half. */
  guide?: import('@/lib/soc/shared/guide-modes').GuideUsage
  guideDebrief?: import('@/lib/soc/shared/guide-modes').GuideDebrief
  /* v60 P1.1: playbook scenario content, resolved SERVER-side from the
   * alert's template key (which itself never reaches the browser) */
  scenario?: AlertScenario
  /* v203: repeat-cluster count — how many alerts with the SAME detection
   * fingerprint (template + primary entity) this pool already holds, this
   * one included. Purely triage metadata for the queue's noise chip; the
   * fingerprint itself is computed server-side and never ships. */
  repeatCount?: number
  /* v233: learner proof board + falsification + proof-chain grade,
   * stored at classify time (learner's own record, no ground truth). */
  proof?: ProofSubmission & { grade?: ReturnType<typeof gradeDisposition> }
}

/** What the browser may hold for any alert: the full shape MINUS the fields
 *  that are only revealed through authenticated grading responses. The live
 *  socket feed and pre-classification REST both conform to this type. */
export type AlertView = Omit<PlatformAlert, 'groundTruth' | 'levels' | 'templateKey'> & {
  groundTruth?: GroundTruth
  levels?: string[]
  templateKey?: string
}

// ---------------- v13 answer-leak protection ----------------
// Hidden grading truth (groundTruth / why) must never reach the client before
// the analyst has committed a classification. Once classified, the verdict is
// already revealed by the grading feedback, so the full record ships again.
// v60 P1.1: templateKey joins the ALWAYS-hidden set (key + catalogue maps to
// ground truth), and the playbook scenario is resolved server-side so the UI
// no longer needs the key either.
// v73d: `levels` LEAVES the hidden set (restores the v58/v59 level-aware
// triage). Levels are tier-routing tags, not grading data: many templates
// share the same triple, noise templates map to L1/L2 too, and "fits L2"
// never reveals true/false-positive. With templateKey still hidden, the
// triple alone cannot fingerprint a template. This makes Alert Triage's
// L1/L2/L3 queues real again — since v60 P1.1 stripped it, every alert fell
// back to ['L1','L2','L3'] and all three queues were identical.
// v202: exported — sigma-pool's newest-first window (redacted upstream of
// the Sigma run so a why-trace can never leak grading truth).
export function listAlertsNewestFirst(cap: number): PlatformAlert[] {
  const s = store()
  return s.alertOrder
    .slice(0, Math.max(0, cap))
    .map((id) => s.alerts.get(id))
    .filter(Boolean) as PlatformAlert[]
}

/** Strip grading-truth / verdict markers from raw telemetry strings so no
 *  pre-classification alert payload or log line leaks the expected call. */
export function scrubRawLogSpoilers(text: string): string {
  return scrubRawLogSpoilersShared(text)
}

export function redactAlert<T extends PlatformAlert>(a: T): T {
  const classified = !!a.classification
  const out = scrubPreVerdictAlert(a as unknown as Record<string, unknown>, classified) as Record<string, unknown>
  // Always delete internal generator / queue-lane identifiers so keys are
  // structurally absent from the serialized payload (not just `undefined`).
  delete out.templateKey
  delete out.variantKey
  delete out.variantTell
  delete out.eventKind
  if (classified) {
    // Post-verdict debrief: preserve triageGuide, actions, evidence.response,
    // groundTruth, why, and scenario for review/learning.
    out.scenario = a.templateKey ? scenarioFor(a.templateKey) : undefined
    return out as T
  }
  // Pre-verdict: zero answer-leaking guidance, suggested actions, response
  // playbooks, scenario explanations, or verdict-predicting metadata.
  delete out.groundTruth
  delete out.why
  delete out.triageGuide
  delete out.detectionConfidence
  delete out.expectedVerdict
  delete out.isTruePositive
  delete out.verdictLabel
  delete out.classificationReason
  const fullScenario = a.templateKey ? scenarioFor(a.templateKey) : undefined
  if (fullScenario) {
    // Keep only neutral prompt metadata pre-verdict; withhold model response,
    // investigation answer steps, queries, and explains until after verdict.
    out.scenario = {
      n: fullScenario.n,
      title: fullScenario.title,
      mitre: fullScenario.mitre,
      question: fullScenario.question,
    }
  } else {
    delete out.scenario
  }
  out.actions = []
  if (out.evidence && typeof out.evidence === 'object') {
    const ev = { ...(out.evidence as Record<string, unknown>) }
    delete ev.response
    delete ev.verdict
    delete ev.classification
    out.evidence = ev
  }
  return out as T
}

export interface IncidentStep { id: string; title: string; description: string; done: boolean }
export interface IncidentPhase { name: string; steps: IncidentStep[] }

export interface Incident {
  id: string
  title: string
  severity: Severity
  status: 'Open' | 'In Progress' | 'Closed'
  phaseIdx: number
  phases: IncidentPhase[]
  relatedAlerts: string[]
  createdBy: string
  createdAt: string
  closedAt?: string
  timeline: TimelineEntry[]
  lessons: string
  /** v168 (P4): evidence pinned at manual case-open — relevance-graded
   *  (core/supporting/noise), capped at 20, carried from L1 triage. */
  carriedEvidence?: Array<{ kind: string; label: string; detail: string; relevance: 'core' | 'supporting' | 'noise' }>
  /** v168 (P4): the L1→L2 handoff note recorded at open. */
  handoffNote?: string
  /** v216 BATCH 4: the seat lane the case belongs to (from the linked
   *  alerts' tier bands; the worked exemplar seeds its own). */
  tierBand?: 'L1' | 'L2' | 'L3_BASIC' | 'L3_DEEP'
  /** v216 BATCH 4: the company estate the case plays on. */
  estate?: string
}

export interface Progress {
  xp: number
  totalTriages: number
  correctTriages: number
  escalations: number
  incidentsClosed: number
  playbooksUsed: number
  shiftCount: number
  guidedMode: boolean
  streak: number
  bestStreak: number
  /** v26 — the analyst's chosen goal role (Career "Set as my goal"); drives the
   *  next-action engine and stays anchored across reloads. */
  targetTrack?: string | null
  achievements: Array<{ id: string; unlockedAt: string }>
  lessonsDone: string[]
  quizScores: Record<string, number>
}

export interface ShiftState {
  active: boolean
  startedAt?: string
  endedAt?: string
  triageDuringShift: number
  correctDuringShift: number
  /** v75 — epoch-ms heartbeat of the analyst's last work action. Drives the
   *  automatic idle-close of the background shift window. Not a UI concept;
   *  never rendered anywhere. */
  lastActivityAtMs?: number
}

export interface Metrics {
  mttdSec: number | null
  mttrSec: number | null
  accuracy: number
  openAlerts: number
  activeIncidents: number
  bySeverity: Record<string, number>
  byStatus: Record<string, number>
  bySource: Record<string, number>
  /** total alerts in the server pool (queue-depth proxy) */
  pool: number
}

// v17 — time-series sample for the metrics-over-time dashboard
export interface MetricSample {
  t: string
  open: number          // alerts not yet Resolved
  critical: number      // open Criticals
  accuracy: number      // lifetime classification accuracy %
  mttdSec: number | null
  mttrSec: number | null
  incidents: number     // active incidents
  xp: number
  pool: number          // total alerts ingested (queue depth proxy)
}

export interface ActionOutcome {
  ok: boolean
  message: string
  kind?: 'good' | 'bad' | 'info' | 'achievement'
  xpDelta?: number
  alert?: PlatformAlert
  incidents?: Incident[]
  progress?: Progress
  metrics?: Metrics
  newAchievements?: string[]
  shift?: ShiftState
  hunt?: import('@/lib/soc/hunt').HuntSession
  /* v18 hunt investigation results */
  result?: import('@/lib/soc/hunt').HuntQueryResult
  /* v22 hunter-written custom query results */
  custom?: import('@/lib/soc/hunt').CustomHuntQueryResult
  matches?: import('@/lib/soc/hunt').HuntCandidate[]
  pivotKey?: string
  pivotValue?: string
  /** v216 BATCH 4: the id of a freshly-created incident — the client
   *  selects BY ID (the positional incidents[0] assumption died with
   *  this field; list order is not a selection contract). */
  incidentId?: string
}

// ---------------- incident phase templates ----------------
const PHASE_DEFS: Array<{ name: string; steps: Array<[string, string]> }> = [
  { name: 'Detection & Analysis', steps: [
    ['Gather evidence', 'Collect the alert payload, raw logs and enrichment. Query for related activity: same IPs/users/hosts across sources.'],
    ['Determine scope', 'Which assets, accounts and data are involved? Is the activity historical or ONGOING?'],
    ['Assess severity & notify', 'Set incident severity based on asset criticality + confirmed impact. Notify stakeholders per the severity matrix.'],
  ]},
  { name: 'Containment', steps: [
    ['Isolate affected systems', 'Network-isolate via EDR/switching. Keep hosts RUNNING to preserve memory evidence.'],
    ['Block attacker infrastructure', 'Block IOCs (IPs, domains, hashes) at firewall, proxy, DNS — after capturing PCAP of live channels.'],
    ['Preserve forensic evidence', 'Memory capture, disk triage packages, log snapshots. Begin the evidence chain-of-custody log.'],
  ]},
  { name: 'Eradication', steps: [
    ['Remove malware & persistence', 'Delete implants, backdoors, rogue accounts/keys, scheduled tasks and run keys. Verify nothing remains.'],
    ['Close the initial access vector', 'Patch the exploited vulnerability, purge the phish, rotate the leaked keys — or you will be re-compromised.'],
    ['Rotate compromised credentials', 'All accounts/sessions/tokens active on affected hosts, prioritizing privileged identities.'],
  ]},
  { name: 'Recovery', steps: [
    ['Restore from clean state', 'Rebuild or restore from VERIFIED-clean backups. Do not trust partial cleanup for critical assets.'],
    ['Validate integrity', 'Confirm systems behave normally, data is intact, monitoring agents are reinstalled and reporting.'],
    ['Heightened monitoring', 'Watch for re-compromise: same TTPs, same infra, unusual auth. Attackers often still hold access.'],
  ]},
  { name: 'Post-Incident', steps: [
    ['Document lessons learned', 'Blameless review: timeline, root cause, what detection/response did well or missed.'],
    ['Feed improvements back', 'Detection rules tuned/written, playbooks amended, VM tickets raised — close the continual-improvement loop.'],
  ]},
]

let incidentSeq = 0
function nextIncidentId(): string {
  incidentSeq += 1
  return `INC-2026-${String(incidentSeq).padStart(4, '0')}`
}

// ---------------- v2 vulnerability management ----------------
export interface VmFindingOverride {
  status?: VmStatus
  assignedTo?: string
  activity?: VmActivity[]
  risk?: { by: string; justification: string; expiresAt: string }
  fp?: string
  attempts?: number
  discoveredAt?: string
  verifiedAt?: string
}

export function freshPhases(): IncidentPhase[] {
  return PHASE_DEFS.map((p) => ({
    name: p.name,
    steps: p.steps.map(([title, description], i) => ({ id: `s-${p.name.slice(0, 4).replace(/[^A-Za-z]/g, '')}-${i}`, title, description, done: false })),
  }))
}

// ---------------- global singleton ----------------
interface SocStore {
  alerts: Map<string, PlatformAlert>
  alertOrder: string[]
  incidents: Incident[]
  progress: Progress
  shift: ShiftState
  playbookStepState: Record<string, string[]> // playbookId -> completed step ids (session)
  playbookRuns: Record<string, boolean>       // playbookId -> fully completed once
  hunt: HuntStoreSection                       // v17 threat-hunt sessions (TaHiTI)
  metricHistory: MetricSample[]                // v17 metrics-over-time samples (60s)
  lastSampleMs: number
  vm: {
    findingState: Record<string, VmFindingOverride> // FND-#### -> lifecycle overrides
    scans: VmScanRun[]
    scanSeq: number
    scansSeeded: boolean
    events: Array<{ id: string; kind: 'ok' | 'info' | 'crit'; text: string }>
  }
  selectedAlertFallback?: string | null
  worldWatch: WorldWatchReport[]          // AI Threat Radar scan history (newest first)
  /** v63: the bounded timed-shift training window (see timed-shift.ts).
   *  null = no shift running. Server-side clock; picked up by
   *  startInvestigation and classified resolutions. */
  timedShift: TimedShiftState | null
  /** v60 P1.1: grading records keyed by alert id — server-side ONLY.
   *  Written by the authenticated ingest path, read by grading routes. */
  grading: Map<string, GradingRecord>
  loaded: boolean
  loadingPromise?: Promise<void>
}

const g = globalThis as unknown as { __socStore?: SocStore }

/** v60 P1.10: test isolation. The store is a global singleton, so a test
 *  that exercises ingestAlert races the async loadPersisted() hydration
 *  (which pulls the real persisted shift snapshot into the same store —
 *  on a dev machine that is 250 live alerts). Tests call this to get a
 *  pristine, already-"loaded" store: hydration is marked done so nothing
 *  async ever mutates the store mid-test. Test-only by contract. */
export function resetStoreForTests(): SocStore {
  const s = store()
  s.alerts.clear()
  s.alertOrder = []
  s.grading.clear()
  s.incidents = []
  s.timedShift = null
  s.loaded = true            // block loadPersisted() from hydrating mid-test
  s.loadingPromise = Promise.resolve()
  return s                   // v171: callers bind the pristine store directly
}

function freshVmState() {
  return { findingState: {}, scans: [], scanSeq: 41, scansSeeded: false, events: [] as Array<{ id: string; kind: 'ok' | 'info' | 'crit'; text: string }> }
}

/** v213 (G6): read-only progress snapshot for server-side prerequisite
 *  gating of anonymous requests — the same shape the pure evaluators
 *  take (lessonsDone + quizScores). Hydrates first. */
export async function progressSnapshot(): Promise<{ lessonsDone: string[]; quizScores: Record<string, number> }> {
  await loadPersisted()
  const s = store()
  return { lessonsDone: s.progress.lessonsDone, quizScores: s.progress.quizScores }
}

function store(): SocStore {
  if (!g.__socStore) {
    g.__socStore = {
      alerts: new Map(),
      alertOrder: [],
      incidents: [],
      progress: {
        xp: 0, totalTriages: 0, correctTriages: 0, escalations: 0, incidentsClosed: 0,
        playbooksUsed: 0, shiftCount: 0, guidedMode: true, streak: 0, bestStreak: 0,
        achievements: [], lessonsDone: [], quizScores: {},
      },
      shift: { active: false, triageDuringShift: 0, correctDuringShift: 0 },
      timedShift: null,
      playbookStepState: {},
      playbookRuns: {},
      hunt: { sessions: [], seq: 0 },
      metricHistory: [],
      lastSampleMs: 0,
      vm: freshVmState(),
      worldWatch: [],
      grading: new Map(),
      loaded: false,
    }
  } else if (!g.__socStore.vm) {
    // module hot-reload / legacy singleton — backfill the v2 VM section
    g.__socStore.vm = freshVmState()
  } else if (!g.__socStore.hunt) {
    g.__socStore.hunt = { sessions: [], seq: 0 }
  } else {
    if (!g.__socStore.worldWatch) g.__socStore.worldWatch = []
    if (!g.__socStore.metricHistory) g.__socStore.metricHistory = []
    if (!g.__socStore.lastSampleMs) g.__socStore.lastSampleMs = 0
  }
  return g.__socStore
}

// ---------------- persistence ----------------

/* ---------------- v17 shift persistence (live state survives restarts) ----------------
 * Everything the analyst produced DURING a shift — queue with classifications,
 * triage notes, timelines, containment actions, incidents with phases, playbook
 * runs — used to live only in this module's memory and evaporated on server
 * restart / redeploy / dev reload. The snapshot below gzips the live state into
 * one SQLite row (~140 KB for a full 250-alert queue) and restores it on cold
 * start, so the platform reopens exactly where the shift left off.
 * Sections already persisted in dedicated tables (profile, achievements,
 * lessons, playbook amendments, VM lifecycle, scans) are NOT duplicated here. */

interface ShiftSnapshotData {
  v: 1
  savedAt: string
  alerts: PlatformAlert[]          // includes the evidence blob (needed to reopen investigations)
  alertOrder: string[]             // newest-first
  incidents: Incident[]
  incidentSeq: number
  shift: ShiftState
  playbookStepState: Record<string, string[]>
  playbookRuns: Record<string, boolean>
  hunts?: HuntSession[]
  huntSeq?: number
  metricHistory?: MetricSample[]
  selectedAlertFallback?: string | null
  worldWatch?: WorldWatchReport[]   // AI Threat Radar scan history
}

// v23: the ingest ceiling lets the pool sit between 250 and 300 alerts
// (splice(250) only fires past 300) — snapshotting 250 silently lost up to 50
// alerts on every restart, which aged out hunt candidates mid-investigation.
const SNAPSHOT_MAX_ALERTS = 300

function serializeLiveState(): ShiftSnapshotData {
  const s = store()
  const order = s.alertOrder.slice(0, SNAPSHOT_MAX_ALERTS)
  return {
    v: 1,
    savedAt: new Date().toISOString(),
    alerts: order.map((id) => s.alerts.get(id)).filter(Boolean) as PlatformAlert[],
    alertOrder: order,
    incidents: s.incidents,
    incidentSeq,
    shift: { ...s.shift },
    playbookStepState: s.playbookStepState,
    playbookRuns: s.playbookRuns,
    hunts: s.hunt.sessions,
    huntSeq: s.hunt.seq,
    metricHistory: s.metricHistory.slice(-288),
    selectedAlertFallback: s.selectedAlertFallback ?? null,
    worldWatch: s.worldWatch.slice(0, 12),
  }
}

function hydrateLiveState(data: ShiftSnapshotData): void {
  const s = store()
  if (!data || data.v !== 1 || !Array.isArray(data.alerts)) return
  // MERGE, never clear: the detection engine may already have ingested fresh
  // alerts before this restore runs (async cold start) — those are newer and win.
  for (const a of data.alerts) {
    if (a && a.id && !s.alerts.has(a.id)) s.alerts.set(a.id, a as PlatformAlert)
  }
  const seen = new Set(s.alertOrder)
  // live alertOrder is newest-first and all its entries are newer than the
  // snapshot's — append missing snapshot ids at the tail (oldest) in order.
  for (const id of data.alertOrder ?? []) {
    if (!seen.has(id) && s.alerts.has(id)) { s.alertOrder.push(id); seen.add(id) }
  }
  if (s.alertOrder.length > 320) {
    const overflow = s.alertOrder.splice(300)
    for (const id of overflow) s.alerts.delete(id)
  }
  // incidents: merge by id, newest first
  if (Array.isArray(data.incidents) && data.incidents.length) {
    const byId = new Map(s.incidents.map((i) => [i.id, i]))
    for (const inc of data.incidents) if (inc?.id && !byId.has(inc.id)) byId.set(inc.id, inc)
    s.incidents = Array.from(byId.values()).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  }
  incidentSeq = Math.max(incidentSeq, data.incidentSeq ?? 0)
  // an active shift survives the restart — the banner and counters come back
  if (data.shift?.active && !s.shift.active) s.shift = data.shift
  for (const [k, v] of Object.entries(data.playbookStepState ?? {})) {
    if (!s.playbookStepState[k]) s.playbookStepState[k] = v
  }
  for (const [k, v] of Object.entries(data.playbookRuns ?? {})) {
    if (!s.playbookRuns[k]) s.playbookRuns[k] = v
  }
  if (Array.isArray(data.hunts) && data.hunts.length && !s.hunt.sessions.length) {
    s.hunt.sessions = data.hunts
    s.hunt.seq = Math.max(s.hunt.seq, data.huntSeq ?? 0)
  }
  if (Array.isArray(data.metricHistory) && data.metricHistory.length && !s.metricHistory.length) {
    s.metricHistory = data.metricHistory
    s.lastSampleMs = new Date(data.metricHistory[data.metricHistory.length - 1].t).getTime()
  }
  if (!s.selectedAlertFallback && data.selectedAlertFallback) s.selectedAlertFallback = data.selectedAlertFallback
  // AI Threat Radar history: merge by id, newest first (cap 12)
  if (Array.isArray(data.worldWatch) && data.worldWatch.length) {
    const byId = new Map(s.worldWatch.map((r) => [r.id, r]))
    for (const r of data.worldWatch) if (r?.id && !byId.has(r.id)) byId.set(r.id, r)
    s.worldWatch = Array.from(byId.values())
      .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))
      .slice(0, 12)
  }
}

// ---------------- AI Threat Radar (World Watch) ----------------

/** Store one finished radar scan (history cap 12, newest first). */
export function pushWorldWatchReport(report: WorldWatchReport): void {
  const s = store()
  if (s.worldWatch.some((r) => r.id === report.id)) return
  s.worldWatch = [report, ...s.worldWatch].slice(0, 12)
  touchLiveState()
}

/** Return the radar scan history, newest first. */
export function getWorldWatchReports(): WorldWatchReport[] {
  return store().worldWatch
}

/** Keyword bridges: finding kind → incident-title words worth notifying. */
const INCIDENT_KIND_WORDS: Record<string, string[]> = {
  ransomware: ['ransom', 'encrypt'],
  phishing: ['phish', 'mail', 'email', 'bec'],
  malware: ['malware', 'dropper', 'loader', 'implant'],
  apt: ['apt', 'lateral', 'c2', 'beacon', 'intrusion'],
  cve: ['exploit', 'cve', 'vulnerab', 'patch'],
  vulnerability: ['exploit', 'cve', 'vulnerab', 'patch'],
  'data breach': ['exfil', 'breach', 'leak', 'data'],
  'supply chain': ['supply', 'vendor', 'third-party'],
  botnet: ['botnet', 'c2', 'beacon'],
}

/** Push a radar finding onto related OPEN incidents as an intel-update
 *  timeline entry. Deterministic keyword match on incident titles; at most
 *  one update per incident per scan, max 3 incidents per finding. */
export function applyWorldWatchToIncidents(findings: WorldWatchFinding[]): Array<{ id: string; title: string; note: string }> {
  const s = store()
  const touched: Array<{ id: string; title: string; note: string }> = []
  const open = s.incidents.filter((i) => i.status !== 'Closed')
  if (!open.length || !findings.length) return touched
  const now = new Date().toISOString()
  for (const f of findings) {
    const words = INCIDENT_KIND_WORDS[f.kind.toLowerCase()] ?? INCIDENT_KIND_WORDS[f.templateKey] ?? []
    if (!words.length) continue
    let hits = 0
    for (const inc of open) {
      if (hits >= 3) break
      const title = inc.title.toLowerCase()
      if (!words.some((w) => title.includes(w))) continue
      // one radar update per incident per scan day
      const dup = inc.timeline.some((t) => t.by === 'AI Threat Radar' && t.text.startsWith(`Live-web intel: ${f.threat}`))
      if (dup) continue
      const note = `Live-web intel: ${f.threat} — ${f.detectionIdea}${f.indicators.length ? ` Indicators: ${f.indicators.slice(0, 4).join(', ')}.` : ''}`
      inc.timeline.push({ at: now, by: 'AI Threat Radar', text: note })
      touched.push({ id: inc.id, title: inc.title, note })
      hits += 1
    }
  }
  if (touched.length) touchLiveState()
  return touched
}

let snapshotTimer: ReturnType<typeof setTimeout> | null = null
let snapshotWriting = false
let snapshotFailures = 0
let snapshotRetryAt = 0

/** v75 — automatic shift lifecycle. The START/END SHIFT buttons are gone
 *  from the UI; the shift window survives as a pure background construct
 *  because the AAR, the handover card and the shift achievements key on
 *  it. Rules (pure + exported for tests):
 *    • autoArmShift (v43): the window opens itself on the analyst's first
 *      work action — classification, escalation, incident work, lab run.
 *    • autoCloseShiftIfIdle: the window closes itself once the analyst has
 *      been idle for SHIFT_IDLE_CLOSE_MS, banking the shiftCount and the
 *      "shift-complete" achievement the way END SHIFT used to.
 *    • re-arm after close: the next work action opens a fresh window, so
 *      the cycle runs entirely in the background, hands-off. */
export const SHIFT_IDLE_CLOSE_MS = 15 * 60 * 1000

/** v155 P2-9 — the 12-hour shift length cap. A window older than this is
 *  stale (analyst left it open, machine slept) and closes itself so the
 *  handover/AAR can bank it and a fresh window can re-arm. */
export const SHIFT_MAX_DURATION_MS = 12 * 60 * 60 * 1000

/** v155 P2-9 — pure length-cap close. Closes the window (banks the
 *  shiftCount + achievement counters via the hook) if the shift is active
 *  AND the window is older than the cap. Returns true when a close
 *  happened. Mirrors autoCloseShiftIfIdle's contract. */
export function autoCloseShiftIfOverdue(
  s: ShiftState,
  nowMs: number,
  opts?: { maxMs?: number; onShiftClosed?: (closed: ShiftState) => void },
): boolean {
  if (!s.active) return false
  const maxMs = opts?.maxMs ?? SHIFT_MAX_DURATION_MS
  if ((s.startedAt ? new Date(s.startedAt).getTime() : 0) + maxMs > nowMs) return false
  s.active = false
  s.endedAt = new Date(nowMs).toISOString()
  opts?.onShiftClosed?.(s)
  return true
}

/** v75 — pure idle-close logic. Closes the window (banks shiftCount +
 *  achievement counters) if the shift is active AND the last activity is
 *  older than the idle threshold. Returns true when a close happened. */
export function autoCloseShiftIfIdle(
  s: ShiftState & { shiftCountBank?: never },
  nowMs: number,
  lastActivityMs: number | null | undefined,
  opts?: { idleMs?: number; onShiftClosed?: (closed: ShiftState) => void },
): boolean {
  if (!s.active) return false
  const idleMs = opts?.idleMs ?? SHIFT_IDLE_CLOSE_MS
  if (lastActivityMs == null || nowMs - (lastActivityMs as number) < idleMs) return false
  s.active = false
  s.endedAt = new Date(nowMs).toISOString()
  opts?.onShiftClosed?.(s)
  return true
}

/** Mark live SOC state as dirty — debounced gzip snapshot to SQLite (2.5s).
 *  Cheap to call from every mutator; the write happens once, after bursts.
 *  Never writes before loadPersisted() has hydrated — otherwise a premature
 *  engine ingest at cold start could overwrite the stored shift with an
 *  almost-empty state and wipe the analyst's queue.
 *  v75: also the "the analyst is here" heartbeat — every touched state
 *  refreshes lastActivityAtMs and re-arms the idle-close timer that closes
 *  the background shift window after 15 minutes of inactivity. */
let shiftIdleTimer: ReturnType<typeof setTimeout> | null = null

/** v75 — heartbeat + idle-close for the background shift window. Called from
 *  touchLiveState on every work-driven mutation. Best-effort async: banking
 *  the shiftCount and the shift-complete achievement touches the profile
 *  (persistProfile), which is already the pattern shiftAction used. */
function markAnalystActivity(s: SocStore): void {
  s.shift.lastActivityAtMs = Date.now()
  armShiftIdleTimer()
}

function armShiftIdleTimer(): void {
  if (shiftIdleTimer) clearTimeout(shiftIdleTimer)
  shiftIdleTimer = setTimeout(() => {
    shiftIdleTimer = null
    const s = store()
    const now = Date.now()
    const last = s.shift.lastActivityAtMs
    const closed = autoCloseShiftIfIdle(s.shift, now, last, {
      onShiftClosed: () => {
        // bank exactly what END SHIFT banked: shiftCount + achievement + persist.
        // The achievement unlock persists server-side via unlock(); the browser
        // picks it up on the next state refresh (same as every other unlock).
        s.progress.shiftCount += 1
        void unlock('shift-complete')
        void persistProfile()
        touchLiveState()
      },
    })
    if (closed) console.log(`[soc-store] background shift auto-closed after idle (ended ${new Date(now).toISOString()})`)
  }, SHIFT_IDLE_CLOSE_MS + 5_000) // check a beat AFTER the threshold
}

function touchLiveState(): void {
  const s = store()
  if (!s.loaded) {
    // Not hydrated yet — make sure hydration is running and re-mark when done.
    s.loadingPromise ??= loadPersisted()
    void s.loadingPromise.then(() => touchLiveState()).catch(() => { /* load errors surface elsewhere */ })
    return
  }
  markAnalystActivity(s)
  if (snapshotTimer) return
  // Pool-pressure backoff: after a persist failure (e.g. Prisma P2024
  // on the connection_limit=2 serverless pool) coalesce retries —
  // one trailing write after the backoff window, never a write storm
  // competing with auth/AI/stream requests for the same 2 connections.
  const delay = Math.max(2500, snapshotRetryAt - Date.now())
  snapshotTimer = setTimeout(() => {
    snapshotTimer = null
    if (snapshotWriting) { touchLiveState(); return } // write in flight — re-arm for the trailing write
    snapshotWriting = true
    try {
      const payload = serializeLiveState()
      const data = gzipSync(JSON.stringify(payload), { level: 6 }).toString('base64')
      db.shiftSnapshot.upsert({
        where: { id: 'singleton' },
        create: { id: 'singleton', data, alerts: payload.alerts.length },
        update: { data, alerts: payload.alerts.length },
      })
        .then(() => { snapshotFailures = 0; snapshotRetryAt = 0 })
        .catch((e) => {
          snapshotFailures += 1
          snapshotRetryAt = Date.now() + Math.min(120_000, 15_000 * 2 ** Math.min(snapshotFailures - 1, 3))
          // warn once per backoff window, not an error per mutation
          console.warn('[soc-store] shift snapshot persist deferred (pool pressure); coalesced retry scheduled', e instanceof Error ? e.message.split('\n')[0] : 'unknown')
          snapshotTimer = setTimeout(() => { snapshotTimer = null; touchLiveState() }, Math.max(1000, snapshotRetryAt - Date.now()))
        })
        .finally(() => { snapshotWriting = false })
    } catch (e) {
      console.error('[soc-store] shift snapshot serialize failed', e)
      snapshotWriting = false
    }
  }, delay)
}

// v202: exported — sigma-pool awaits hydration before slicing its window.
export async function loadPersisted(): Promise<void> {
  const s = store()
  if (s.loaded || s.loadingPromise) return s.loadingPromise
  s.loadingPromise = (async () => {
    try {
      const [profile, achievements, lessons, pbSteps, vulnAssigns, scanRuns, snapshot] = await Promise.all([
        db.analystProfile.findUnique({ where: { id: 'singleton' } }),
        db.achievement.findMany(),
        db.lessonProgress.findMany(),
        db.playbookStep.findMany(),
        db.vulnAssignment.findMany(),
        db.scanRun.findMany(),
        db.shiftSnapshot.findUnique({ where: { id: 'singleton' } }).catch(() => null),
      ])
      // v17: restore the live shift state BEFORE anything else can read the
      // (still in-memory) store — the merge keeps any alerts the engine
      // already ingested during cold start.
      if (snapshot?.data) {
        try {
          hydrateLiveState(JSON.parse(gunzipSync(Buffer.from(snapshot.data, 'base64')).toString('utf8')) as ShiftSnapshotData)
        } catch (e) {
          console.error('[soc-store] shift snapshot restore failed', e)
        }
      }
      if (profile) {
        s.progress.xp = profile.xp
        s.progress.totalTriages = profile.totalTriages
        s.progress.correctTriages = profile.correctTriages
        s.progress.escalations = profile.escalations
        s.progress.incidentsClosed = profile.incidentsClosed
        s.progress.playbooksUsed = profile.playbooksUsed
        s.progress.shiftCount = profile.shiftCount
        s.progress.guidedMode = profile.guidedMode
        if (profile.targetTrack) s.progress.targetTrack = profile.targetTrack
      }
      s.progress.achievements = achievements.map((a) => ({ id: a.id, unlockedAt: a.unlockedAt.toISOString() }))
      // v181: hydration keeps lessonsDone clean — quiz-score rows
      // (kcq:<lesson>:<n> / lesson:<id> / exam rows) are quizScores, never
      // completed-lesson ids; filter any colon-keyed rows that leak in.
      s.progress.lessonsDone = lessons.map((l) => l.id).filter((id) => !id.includes(':'))
      for (const l of lessons) if (l.quizScore != null) s.progress.quizScores[l.id.replace(/:quiz$/, '')] = l.quizScore
      // Academy 2.0 module restructure: carry pre-restructure module-assessment
      // scores onto the new module ids (best-effort — only unambiguous maps).
      for (const [oldKey, newId] of Object.entries(LEGACY_MODULE_MAP)) {
        const v = s.progress.quizScores[oldKey]
        if (v != null && s.progress.quizScores[rewindKey(newId)] == null) {
          s.progress.quizScores[rewindKey(newId)] = v
        }
      }
      // v2 VM lifecycle state (new finding ids FND-####; legacy v1..v12 rows simply don't match)
      for (const v of vulnAssigns) {
        s.vm.findingState[v.id] = {
          status: v.status as VmStatus,
          assignedTo: v.assignedTo === 'Unassigned' ? undefined : v.assignedTo,
          activity: v.activity ? (JSON.parse(v.activity) as VmActivity[]) : undefined,
          risk: v.riskBy && v.riskJustification && v.riskExpiresAt
            ? { by: v.riskBy, justification: v.riskJustification, expiresAt: v.riskExpiresAt.toISOString() }
            : undefined,
          fp: v.fpJustification ?? undefined,
          attempts: v.attempts,
          discoveredAt: v.discoveredAt?.toISOString(),
          verifiedAt: v.verifiedAt?.toISOString(),
        }
      }
      for (const r of scanRuns) {
        s.vm.scans.push({
          id: r.id, zone: r.zone, type: r.type as VmScanType, status: r.status as VmScanRun['status'],
          targetAssets: JSON.parse(r.targetAssets) as string[], targetFindingId: r.targetFindingId ?? undefined,
          startedAt: r.startedAt.toISOString(), durationMs: r.durationMs,
          completedAt: r.completedAt?.toISOString(),
          newFindingIds: JSON.parse(r.newFindings) as string[], resolvedFindingIds: JSON.parse(r.newResolved) as string[],
        })
      }
      s.vm.scans.sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))
      const maxSeq = s.vm.scans.reduce((m, r) => {
        const n = parseInt(r.id.split('-').pop() ?? '0', 10)
        return Number.isFinite(n) ? Math.max(m, n) : m
      }, 41)
      s.vm.scanSeq = Math.max(s.vm.scanSeq, maxSeq)
      s.vm.scansSeeded = scanRuns.length > 0
      // playbook amendments are read on demand in getPlaybooks()
    } catch (e) {
      console.error('[soc-store] persistence load failed', e)
    } finally {
      // v216 BATCH 4 → v222 P0-6: the demonstrable floor — ONE fully-worked
      // incident (every phase done, timeline authored, closed) so the NIST
      // lifecycle is visible in Review from the first session on.
      // v222 fix: moved OUT of the try — a failed DB read (e.g. dev sqlite
      // without the generated client, or a cold DB) previously aborted the
      // whole load and silently skipped this pure in-memory seed, leaving
      // Incidents empty on the audited site. Idempotent by fixed id;
      // merge-safe (hydrate keeps one copy); needs no DB.
      try {
        if (!s.incidents.some((i) => i.id === WORKED_INCIDENT_ID)) {
          s.incidents.push(workedIncidentSeed(freshPhases()))
          s.incidents.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
        }
      } catch (e) {
        console.error('[soc-store] worked-incident seed failed', e)
      }
      s.loaded = true
    }
  })()
  return s.loadingPromise
}

async function persistProfile(): Promise<void> {
  const s = store()
  const p = s.progress
  try {
    await db.analystProfile.upsert({
      where: { id: 'singleton' },
      create: {
        id: 'singleton', xp: p.xp, totalTriages: p.totalTriages, correctTriages: p.correctTriages,
        escalations: p.escalations, incidentsClosed: p.incidentsClosed, playbooksUsed: p.playbooksUsed,
        shiftCount: p.shiftCount, guidedMode: p.guidedMode, targetTrack: p.targetTrack ?? null,
      },
      update: {
        xp: p.xp, totalTriages: p.totalTriages, correctTriages: p.correctTriages,
        escalations: p.escalations, incidentsClosed: p.incidentsClosed, playbooksUsed: p.playbooksUsed,
        shiftCount: p.shiftCount, guidedMode: p.guidedMode, targetTrack: p.targetTrack ?? null,
      },
    })
  } catch (e) {
    console.error('[soc-store] profile persist failed', e)
  }
}

async function unlock(achievementId: string): Promise<string | null> {
  const s = store()
  if (s.progress.achievements.some((a) => a.id === achievementId)) return null
  const meta = ACHIEVEMENTS.find((a) => a.id === achievementId)
  if (!meta) return null
  const at = new Date().toISOString()
  s.progress.achievements.push({ id: achievementId, unlockedAt: at })
  s.progress.xp += meta.xp
  try { await db.achievement.create({ data: { id: achievementId } }) } catch { /* already there */ }
  return meta.title
}

// ---------------- ingest ----------------

/** v203: the detection fingerprint behind the queue's repeat chip —
 *  same template fired on the same primary entity (host/user/src).
 *  Pure + server-side; the key itself never ships to the browser
 *  (templateKey is grading-adjacent and stays hidden — only the
 *  derived repeatCount crosses the API). */
export function alertClusterKey(
  a: Pick<EngineAlert, 'templateKey' | 'type' | 'hostname' | 'username' | 'srcIP'>,
): string {
  return `${a.templateKey ?? a.type}|${a.hostname || '-'}|${a.username || '-'}|${a.srcIP || '-'}`
}

export function ingestAlert(a: EngineAlert, grading?: GradingRecord): { stored: boolean; alert: PlatformAlert } {
  const s = store()
  // v60 P1.1: the grading record is stored server-side keyed by alert id.
  // Idempotent: an outbox retry re-posts the same alert id and lands here.
  if (grading && grading.alertId === a.id) s.grading.set(a.id, grading)
  if (s.alerts.has(a.id)) return { stored: false, alert: s.alerts.get(a.id)! }
  // v203: repeat-cluster size — same detection on the same entity is the
  // SOC's classic noise signature ("the same alert, again"). Computed
  // BEFORE the insert so the count includes this alert.
  const clusterKey = alertClusterKey(a)
  let repeatCount = 1
  for (const x of s.alerts.values()) {
    if (alertClusterKey(x) === clusterKey) repeatCount += 1
  }
  // v12 migration: when the upgraded engine delivers its first product-realistic
  // alert (risk score + entities + hunt queries), sweep legacy alerts generated by
  // previous engine builds — they would render with empty product/risk metadata.
  if (a.evidence && a.productName) {
    const legacy = s.alertOrder.filter((id) => {
      const x = s.alerts.get(id)
      return !x?.evidence || !x?.productName
    })
    if (legacy.length) {
      for (const id of legacy) s.alerts.delete(id)
      s.alertOrder = s.alertOrder.filter((id) => s.alerts.has(id))
    }
  }
  const pa: PlatformAlert = {
    ...a,
    // v60 P1.1: the returning-adversary note travels as its own field from the
    // engine (so the socket split can withhold it); the platform re-joins it
    // into the description server-side — UI text identical to v59
    description: a.campaignNote && !a.description.includes(a.campaignNote)
      ? `${a.description} ${a.campaignNote}`
      : a.description,
    status: 'New',
    triageNotes: [],
    timeline: [{ at: a.createdAt, by: 'system', text: `Alert created by ${a.source} detection` }],
    viewedTabs: [],
    peerOpened: false,
    checklistDone: [],
    containment: [],
    repeatCount,
  }
  s.alerts.set(a.id, pa)
  s.alertOrder.unshift(a.id)
  // capacity control
  if (s.alertOrder.length > 300) {
    const overflow = s.alertOrder.splice(250)
    // v30 #11 — before the evicted alerts vanish forever, seal the juicy
    // ones into the Cold Case archive (fire-and-forget, best-effort).
    const evicted = overflow
      .map((id) => s.alerts.get(id))
      .filter((x): x is PlatformAlert => !!x)
    void sealColdCases(evicted).catch(() => { /* archive is best-effort */ })
    for (const id of overflow) s.alerts.delete(id)
  }
  touchLiveState()
  return { stored: true, alert: pa }
}

/** v60 P1.1: the grading record for one alert — SERVER-side read model for
 *  grading/debrief routes. Never shipped inside alert lists or state. */
export function getGrading(alertId: string): GradingRecord | null {
  return store().grading.get(alertId) ?? null
}

// ---------------- metrics ----------------
export function computeMetrics(): Metrics {
  const s = store()
  const alerts = [...s.alerts.values()]
  const bySeverity: Record<string, number> = {}
  const byStatus: Record<string, number> = {}
  const bySource: Record<string, number> = {}
  let mttdSum = 0, mttdN = 0, mttrSum = 0, mttrN = 0
  let openAlerts = 0
  for (const a of alerts) {
    bySeverity[a.severity] = (bySeverity[a.severity] ?? 0) + 1
    byStatus[a.status] = (byStatus[a.status] ?? 0) + 1
    bySource[a.source] = (bySource[a.source] ?? 0) + 1
    if (a.status !== 'Resolved') openAlerts += 1
    if (a.classifiedAt) { mttdSum += new Date(a.classifiedAt).getTime() - new Date(a.createdAt).getTime(); mttdN += 1 }
    if (a.resolvedAt) { mttrSum += new Date(a.resolvedAt).getTime() - new Date(a.createdAt).getTime(); mttrN += 1 }
  }
  return {
    mttdSec: mttdN ? Math.round(mttdSum / mttdN / 1000) : null,
    mttrSec: mttrN ? Math.round(mttrSum / mttrN / 1000) : null,
    accuracy: s.progress.totalTriages ? Math.round((s.progress.correctTriages / s.progress.totalTriages) * 100) : 0,
    openAlerts,
    activeIncidents: s.incidents.filter((i) => i.status !== 'Closed').length,
    bySeverity, byStatus, bySource,
    pool: s.alerts.size,
  }
}

/** v17 — 60s-throttled estate snapshot for the metrics-over-time chart.
 *  Sampled lazily inside getFullState (the client polls it continuously);
 *  persisted via the shift snapshot so trends survive restarts. */
export function sampleMetrics(): void {
  const s = store()
  const now = Date.now()
  if (now - s.lastSampleMs < 60_000) return
  s.lastSampleMs = now
  const m = computeMetrics()
  s.metricHistory.push({
    t: new Date(now).toISOString(),
    open: m.openAlerts,
    critical: m.bySeverity.Critical ?? 0,
    accuracy: m.accuracy,
    mttdSec: m.mttdSec,
    mttrSec: m.mttrSec,
    incidents: m.activeIncidents,
    xp: s.progress.xp,
    pool: s.alerts.size,
  })
  if (s.metricHistory.length > 288) s.metricHistory.splice(0, s.metricHistory.length - 288)
}
const XP_BY_SEV: Record<Severity, number> = { Critical: 25, High: 15, Medium: 10, Low: 5, Info: 5 }

// ---------------- actions ----------------
type ActionResult = ActionOutcome

// ---------------- v215 BATCH 2: guide-mode events (B4/B5) ----------------
// Hints, reveals, stage tracking and the submit gate all flow through
// the server: the GuideScript server half never reaches the browser
// except through reveal (Learn surrender / post-verdict debrief), and
// the XP pricing is applied where the XP lives.

function ensureGuide(a: PlatformAlert): GuideUsage {
  if (!a.guide) {
    a.guide = {
      mode: 'guided', stagesVisited: [], stagesSkipped: [],
      hints: [], surrendered: false, discriminatingEvidence: '', confidence: null,
    }
  }
  return a.guide
}

/** Track a loop-stage visit (the loop bar / tab-focus events). */
export function guideStageVisited(alertId: string, stage: number, mode?: string): ActionResult {
  const s = store()
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  const g = ensureGuide(a)
  g.mode = resolveGuideMode(mode, g.mode)
  if (!g.stagesVisited.includes(stage)) g.stagesVisited.push(stage)
  g.stagesSkipped = [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => !g.stagesVisited.includes(n))
  touchLiveState()
  return { ok: true, alert: a, message: `Stage ${stage} visited — the loop tracks which stages your verdict rode on.` }
}

/** Request a hint rung. XP-priced in guided mode (H1 -2 / H2 -5 / H3 -10),
 *  free in learn, refused in solo/review. The hint TEXT is the client-safe
 *  half — the server returns it, the browser never held the script. */
export function guideHint(alertId: string, stage: number, rung: 1 | 2 | 3, mode?: string): ActionResult & { hint?: string } {
  const s = store()
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  const g = ensureGuide(a)
  const m = resolveGuideMode(mode, g.mode)
  g.mode = m
  const spec = GUIDE_MODE_SPECS[m]
  if (!spec.hints) {
    return { ok: false, kind: 'bad', alert: a, message: m === 'solo' ? 'Solo mode: no hints — the debrief lands after you submit.' : 'Review mode replays a completed attempt; hints are not part of it.' }
  }
  const alreadyUnlocked = g.hints.some((h) => h.stage === stage && h.rung === rung)
  if (alreadyUnlocked) {
    return {
      ok: true, kind: 'info', xpDelta: 0, alert: a,
      hint: buildGuideClient(a as never, m).hints[rung],
      message: `Hint H${rung} (already unlocked — no extra XP charged).`,
    }
  }
  let price = 0
  if (spec.pricedLadder) {
    price = HINT_PRICE[rung]
    s.progress.xp = Math.max(0, s.progress.xp - price)
  }
  g.hints.push({ stage, rung, at: new Date().toISOString() })
  touchLiveState()
  return {
    ok: true, kind: price ? 'bad' : 'info', xpDelta: price ? -price : 0, alert: a,
    hint: buildGuideClient(a as never, m).hints[rung],
    message: price ? `Hint H${rung} — ${price} XP. The cost is visible on purpose: buy the next rung only when the current one stops teaching.` : `Hint H${rung} (free in Learn mode).`,
  }
}

/** The submit gate (stage 6): the discriminating-evidence answer. In
 *  learn/guided the verdict needs it; in solo it is accepted but not
 *  required (debrief still uses it when present). */
export function guideSubmitCheck(alertId: string, discriminatingEvidence: string, confidence: number | null, mode?: string): ActionResult & { accepted?: boolean } {
  const s = store()
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  const g = ensureGuide(a)
  const m = resolveGuideMode(mode, g.mode)
  g.mode = m
  g.confidence = confidence
  const answer = (discriminatingEvidence ?? '').trim()
  const gated = m === 'learn' || m === 'guided'
  if (gated && answer.length < 12) {
    return { ok: false, kind: 'bad', alert: a, accepted: false, message: 'Name the record that decides this for you — one specific line (a ticket window, a pivot log, a baseline volume). Vague answers do not gate a verdict.' }
  }
  g.discriminatingEvidence = answer
  if (!g.stagesVisited.includes(6)) g.stagesVisited.push(6)
  g.stagesSkipped = [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => !g.stagesVisited.includes(n))
  touchLiveState()
  return { ok: true, kind: 'good', alert: a, accepted: true, message: 'Submit gate passed — verdict controls unlocked.' }
}

/** The Learn-mode surrender reveal (B3: Reveal on demand). Marks the
 *  alert surrendered (0 verdict XP at classify) and returns the SERVER
 *  half — the only pre-verdict path to it. */
export function guideReveal(alertId: string, mode?: string): ActionResult & { reveal?: { revealReasoning: string; expertPath: Array<{ stage: number; note: string }>; commonMistakes: string[]; discriminator: string } } {
  const s = store()
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  const g = ensureGuide(a)
  const m = resolveGuideMode(mode, g.mode)
  if (!GUIDE_MODE_SPECS[m].revealAllowed) {
    return { ok: false, kind: 'bad', alert: a, message: m === 'solo' ? 'Solo mode: the reveal is part of the debrief, after submission.' : 'Review replays completed attempts — the reveal is already in the debrief.' }
  }
  g.surrendered = true
  g.mode = m
  touchLiveState()
  const server = buildGuideServer(a as never)
  return {
    ok: true, kind: 'info', alert: a,
    reveal: {
      revealReasoning: server.revealReasoning,
      expertPath: server.expertPath,
      commonMistakes: server.commonMistakes,
      discriminator: server.discriminator,
    },
    message: 'Revealed (surrender) — 0 verdict XP on this alert; the debrief still pays for what you learned.',
  }
}

/** Build the post-verdict debrief (B1.6/B1.7) from the usage record +
 *  the GuideScript server half. Server-only: reads groundTruth. */
export function buildDebriefFor(a: PlatformAlert, ctx: { correct: boolean; confidence: number | null; mode: string; discriminatingEvidence: string }): GuideDebrief {
  const g = a.guide ?? ensureGuide(a)
  const server = buildGuideServer(a as never)
  const visited = g.stagesVisited.slice()
  const learnerPath = visited.filter((n) => n >= 1 && n <= 8)
  const missedStages = [1, 2, 3, 4, 5, 7, 8].filter((n) => !visited.includes(n))
  const missedEvidence = missedStages.map((n) => {
    const st = [ 'Intake (Case File)', 'Baseline & change ticket', 'Adjacent-sensor pivots', 'Enrichment lines', 'Scope: entity peers', '', 'Tier-proportionate action', 'Closure note quality' ][n - 1]
    return st || `Stage ${n}`
  })
  const conf = ctx.confidence
  let calibration: GuideDebrief['calibration'] = 'calibrated'
  if (conf != null) {
    if (!ctx.correct && conf >= 85) calibration = 'over'
    else if (ctx.correct && conf < 60) calibration = 'under'
    else if (!ctx.correct && conf < 60) calibration = 'calibrated'
  }
  const hintsUsed = g.hints.length
  const takeaway = `${a.type} alerts turn on ${server.discriminator} — ${ctx.correct ? 'you named it' : 'this is the record that decided it'}.`
  const estate = a.companyEstate ?? 'rotating'
  const nextRep = hintsUsed >= 2 || !ctx.correct
    ? `Run the same pattern again — switch the estate (${estate === 'rotating' ? 'pin bfsi or mnc' : 'rotate to another estate'}) or the seat, and reach H3 with one fewer hint.`
    : `Same pattern, different estate or seat: try it in ${estate === 'rotating' ? 'a pinned estate' : 'the rotating lane'} with zero hints.`
  return {
    usage: g,
    correct: ctx.correct,
    calibration,
    learnerPath,
    expertPath: server.expertPath,
    missedEvidence,
    discriminator: server.discriminator,
    commonMistakes: server.commonMistakes,
    takeaway,
    nextRep,
    durationMs: null,
  }
}

export async function classifyAlert(alertId: string, classification: GroundTruth, confidence?: number, guide?: { mode?: string; discriminatingEvidence?: string; proof?: ProofSubmission | null }): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  if (a.classification) return { ok: false, message: `Already classified as ${a.classification}` }
  // v233 proof gate (server-side): when a proof submission is supplied
  // (the action API always requires one), the verdict is rejected below
  // the severity-scaled minimum — pinned items, independent sources,
  // against/unknown, scope/baseline/business pivots, falsification
  // actually checked, and stated confidence. No mutation on rejection.
  if (guide && 'proof' in guide) {
    const proof = guide.proof ?? null
    const gate = evaluateProofGate(
      proof ? { ...proof, confidence: proof.confidence ?? confidence ?? null } : null,
      a.severity,
    )
    if (!gate.ok) {
      return { ok: false, kind: 'bad', alert: a, message: `Proof gate: verdict not accepted yet — ${gate.missing.join('; ')}.` }
    }
    const clean = (t: unknown, n: number) => scrubRawLogSpoilers(String(t ?? '')).slice(0, n)
    a.proof = {
      board: (proof!.board ?? []).slice(0, 24).map((x) => ({
        id: clean(x.id, 120), claim: clean(x.claim, 400), source: clean(x.source, 120),
        sourceKind: clean(x.sourceKind, 40), timestamp: clean(x.timestamp, 60),
        reliability: x.reliability === 'high' || x.reliability === 'low' ? x.reliability : 'medium',
        simulated: true, column: x.column === 'against' || x.column === 'unknown' ? x.column : 'for',
        why: clean(x.why, 200),
      })),
      falsification: { statement: clean(proof!.falsification?.statement, 400), checkedPivot: (proof!.falsification?.checkedPivot ?? '') as ProofSubmission['falsification']['checkedPivot'] },
      confidence: proof!.confidence ?? confidence ?? null,
      pivotsRun: (proof!.pivotsRun ?? []).slice(0, 40),
      closureNote: proof!.closureNote ? clean(proof!.closureNote, 600) : undefined,
    }
    a.proof.grade = gradeDisposition(classification, a.groundTruth, a.proof.confidence, a.proof)
  }
  const now = new Date().toISOString()
  // v43 — the shift window auto-arms on the first classification (see
  // autoArmShift): the triage that opens the window counts into it, so the
  // handover report and AAR window start at the analyst's first real action
  // instead of at wherever they happened to find the START SHIFT button.
  const autoArmed = armShiftOnWork(s, now)
  if (autoArmed) touchLiveState()
  a.classification = classification
  a.classificationCorrect = classification === a.groundTruth
  a.classifiedAt = now
  a.status = 'Classified'
  a.timeline.push({ at: now, by: 'you', text: `Classified as ${classification}${confidence ? ` (${confidence}% confidence)` : ''}` })
  // v63 timed shift: the classification is the resolution — lands within /
  // past the severity's resolution SLA when the window is running.
  if (s.timedShift) recordResolve(s.timedShift, alertId, a.severity, Date.now())
  s.progress.totalTriages += 1
  if (s.shift.active) s.shift.triageDuringShift += 1
  touchLiveState()

  const correct = classification === a.groundTruth
  // v30 #10/#12 — insight logging (calibration + ATT&CK coverage). Best-effort:
  // never blocks the classification outcome.
  if (confidence != null) {
    void recordCalibration({
      t: now, category: a.category ?? 'Uncategorized', technique: a.mitreId, correct,
      confidence: Math.max(50, Math.min(100, Math.round(confidence))),
    })
  }
  void recordTechnique(a.mitreId)
  // v30 #11 — a reopened cold case that got classified is resolved
  void db.coldCase.updateMany({
    where: { reopenedAlertId: alertId, status: 'reopened' },
    data: { status: 'resolved', resolvedAt: new Date() },
  }).catch(() => { /* best-effort */ })
  if (correct) {
    s.progress.correctTriages += 1
    if (s.shift.active) s.shift.correctDuringShift += 1
    s.progress.streak += 1
    s.progress.bestStreak = Math.max(s.progress.bestStreak, s.progress.streak)
    let xp = XP_BY_SEV[a.severity]
    if (s.progress.streak >= 3) xp += 5
    // v215 BATCH 2 (B3): the guide-mode XP contract. Learn pays 60%;
    // a Learn/Guided SURRENDER (pre-submit reveal) pays 0 verdict XP and
    // a 1-XP debrief credit instead. Solo/Guided full price. The pricing
    // is applied AFTER the streak bonus so the contract reads on the
    // final number the learner sees.
    const gMode = resolveGuideMode(guide?.mode)
    const spec = GUIDE_MODE_SPECS[gMode]
    let debriefOnly = false
    if (a.guide?.surrendered) {
      debriefOnly = true
    }
    if (debriefOnly) {
      xp = 1
    } else {
      xp = Math.max(1, Math.round(xp * spec.xpMultiplier))
    }
    s.progress.xp += xp
    // v215 (B5): the post-verdict debrief is built server-side from the
    // usage record + the GuideScript server half — it rides the alert.
    a.guideDebrief = buildDebriefFor(a, {
      correct, confidence: confidence ?? null, mode: gMode,
      discriminatingEvidence: guide?.discriminatingEvidence ?? a.guide?.discriminatingEvidence ?? '',
    })
    const out: ActionResult = {
      ok: true, kind: 'good', xpDelta: xp, alert: a,
      message: `Correct — ${classification}. +${xp} XP${s.progress.streak >= 3 && !debriefOnly ? ` (streak x${s.progress.streak})` : ''}${debriefOnly ? ' · surrendered verdict: 0 verdict XP, +1 debrief credit' : gMode === 'learn' ? ' · Learn mode pricing' : ''}${autoArmed ? ' · shift window armed — triage logs to handover' : ''}`,
    }
    await checkTriageAchievements(out)
    return out
  }
  s.progress.streak = 0
  let penalty = a.severity === 'Critical' ? -15 : a.severity === 'High' ? -10 : a.severity === 'Medium' ? -5 : -3
  // v215: learn-mode pricing softens penalties the same way it softens wins
  const gMode = resolveGuideMode(guide?.mode)
  penalty = Math.min(0, Math.round(penalty * GUIDE_MODE_SPECS[gMode].xpMultiplier))
  s.progress.xp = Math.max(0, s.progress.xp + penalty)
  a.guideDebrief = buildDebriefFor(a, {
    correct, confidence: confidence ?? null, mode: gMode,
    discriminatingEvidence: guide?.discriminatingEvidence ?? a.guide?.discriminatingEvidence ?? '',
  })
  // v147a P0-1: wrong triages persist too — the DB profile row must carry
  // the incremented totals and the penalty BEFORE the response returns,
  // or a reload mid-shift resurrects the pre-penalty numbers (48-vs-40).
  await persistProfile()
  return {
    ok: true, kind: 'bad', xpDelta: penalty, alert: a,
    message: `Incorrect — this was a ${a.groundTruth}, not ${classification}. ${a.why}${autoArmed ? ' · shift window armed — triage logs to handover' : ''}`,
  }
}

/** v24 — SEG-style phish report, filed straight from the Mail workbench.
 *  The real SOC/SEC workflow: submit the sample to the gateway, which pulls
 *  matching messages from every recipient mailbox and feeds the TI pipeline.
 *  +2 XP the first time an alert is reported (report-fatigue guard); the
 *  submission lands on the alert timeline so the graded investigation sees it. */
export async function reportPhishAlert(alertId: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  const already = a.timeline.some((t) => t.text.startsWith('Phish report submitted'))
  a.timeline.push({ at: new Date().toISOString(), by: 'you', text: 'Phish report submitted to the SEC/gateway — campaign pull requested' })
  touchLiveState()
  if (already) {
    return { ok: true, kind: 'info', xpDelta: 0, alert: a, message: 'Phish report re-confirmed — the gateway already holds this submission.' }
  }
  s.progress.xp += 2
  await persistProfile()
  return {
    ok: true, kind: 'good', xpDelta: 2, alert: a,
    message: 'Phish report filed — +2 XP. The gateway will pull matching messages from every recipient mailbox and burn the URL at the proxy.',
  }
}

/** v25 — SEG mailbox actions: quarantine / release / purge, straight from the
 *  Mail workbench. This is the workflow the phish-report message always
 *  PROMISED ("the gateway will pull matching messages") but never delivered —
 *  now the gateway state actually changes, the timeline records it, and the
 *  decision is graded against ground truth:
 *    quarantine a malicious message  +5 XP   · quarantine legitimate mail −3 XP
 *    release wrongly-blocked mail    +3 XP   · release a live phish      −8 XP
 *    purge a malicious message       +4 XP   · purge legitimate mail     −2 XP */
export async function mailGatewayAction(alertId: string, action: 'quarantine' | 'release' | 'purge'): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  const e = a.evidence?.email
  if (!e) return { ok: false, message: 'No email evidence on this alert — SEG actions apply to mailbox items only' }
  // v67: SEG action feedback discloses the verdict ("this was the malicious
  // message") — on an UNCLASSIFIED alert it was a free truth oracle for the
  // whole queue. Same discipline as containment (v13): classify first.
  if (!a.classification) {
    return { ok: false, message: 'Classify the alert first — SEG actions grade against ground truth, so their feedback would disclose the verdict.' }
  }
  const now = new Date().toISOString()
  const malicious = a.groundTruth === 'True Positive'

  if (action === 'quarantine') {
    if (/quarantined by analyst/i.test(e.deliveryStatus)) return { ok: false, message: 'Already quarantined by you — purge it or release it from here.' }
    e.deliveryStatus = 'quarantined by analyst — held at the SEG, purge or release pending'
    a.timeline.push({ at: now, by: 'you', text: 'SEG action: message quarantined — removed from recipient mailboxes' })
    touchLiveState()
    if (malicious) {
      s.progress.xp += 5
      await persistProfile()
      return { ok: true, kind: 'good', xpDelta: 5, alert: a, message: 'Quarantined — +5 XP. Every recipient just lost access to this message; purge to make the removal permanent.' }
    }
    s.progress.xp = Math.max(0, s.progress.xp - 3)
    await persistProfile()
    return { ok: true, kind: 'bad', xpDelta: -3, alert: a, message: 'Quarantined — −3 XP. This message was NOT malicious: over-quarantining burns the mail trust budget. Judge DMARC, sender context and recipients before pulling mail.' }
  }

  if (action === 'release') {
    if (!/quarantin/i.test(e.deliveryStatus)) return { ok: false, message: 'Only quarantined mail can be released — this message is not being held.' }
    e.deliveryStatus = 'released by analyst — delivered to recipient mailboxes'
    a.timeline.push({ at: now, by: 'you', text: 'SEG action: message released from quarantine' })
    touchLiveState()
    if (malicious) {
      s.progress.xp = Math.max(0, s.progress.xp - 8)
      await persistProfile()
      return { ok: true, kind: 'bad', xpDelta: -8, alert: a, message: 'Released — −8 XP. This was the malicious message: recipients are exposed to a live phish again. Check who clicked and contain endpoints.' }
    }
    s.progress.xp += 3
    await persistProfile()
    return { ok: true, kind: 'good', xpDelta: 3, alert: a, message: 'Released — +3 XP. Correct call: the block was over-cautious and the business gets its mail back.' }
  }

  // purge
  if (!/quarantin/i.test(e.deliveryStatus)) return { ok: false, message: 'Purge applies to quarantined mail — quarantine first (purging live mail destroys evidence).' }
  e.deliveryStatus = 'purged by analyst — removed from all mailboxes and the gateway queue'
  a.timeline.push({ at: now, by: 'you', text: 'SEG action: message purged estate-wide' })
  touchLiveState()
  if (malicious) {
    s.progress.xp += 4
    await persistProfile()
    return { ok: true, kind: 'good', xpDelta: 4, alert: a, message: 'Purged — +4 XP. Estate-wide eradication complete; the SEG already retained a forensic copy for the investigation.' }
  }
  s.progress.xp = Math.max(0, s.progress.xp - 2)
  await persistProfile()
  return { ok: true, kind: 'bad', xpDelta: -2, alert: a, message: 'Purged — −2 XP. The message was not malicious — the action was unnecessary, though the forensic copy is retained.' }
}

async function checkTriageAchievements(out: ActionResult): Promise<void> {
  const s = store()
  const news: string[] = []
  const t1 = await unlock('first-triage'); if (t1) news.push(t1)
  if (s.progress.correctTriages >= 10) { const t = await unlock('correct-10'); if (t) news.push(t) }
  if (s.progress.streak >= 5) { const t = await unlock('streak-5'); if (t) news.push(t) }
  if (s.progress.streak >= 10) { const t = await unlock('streak-10'); if (t) news.push(t) }
  const lvl = levelFor(s.progress.xp).name
  if (lvl === 'Analyst') { const t = await unlock('level-analyst'); if (t) news.push(t) }
  if (lvl === 'Senior Analyst') { const t = await unlock('level-senior'); if (t) news.push(t) }
  if (lvl === 'Lead Analyst') { const t = await unlock('level-lead'); if (t) news.push(t) }
  if (news.length) { out.newAchievements = news; out.kind = 'achievement' }
  await persistProfile()
}

export async function escalateAlert(alertId: string, tier: number): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  // v75: background shift window — any work action arms it
  armShiftOnWork(s)
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  if (a.status === 'Resolved') return { ok: false, message: 'Alert already resolved' }
  const now = new Date().toISOString()
  const wasEscalated = a.status === 'Escalated'
  const tierName = tier === 1 ? 'Tier 2 (Senior Analyst)' : tier === 2 ? 'Tier 3 (IR Team)' : 'CSIRT (Emergency)'
  a.status = 'Escalated'
  a.escalationTier = tier
  a.escalatedAt = now
  a.timeline.push({ at: now, by: 'you', text: `Escalated to ${tierName}` })
  if (!wasEscalated) s.progress.escalations += 1

  let xp = wasEscalated ? 0 : 5
  let message = wasEscalated ? `Re-escalated to ${tierName} (no extra XP).` : `Escalated to ${tierName}. +5 XP`
  let kind: ActionOutcome['kind'] = 'info'

  // v13: escalation judgment scoring — never discloses the hidden verdict while
  // the alert is unclassified (the old copy leaked TP/FP in the message).
  if (!a.classification) {
    message = wasEscalated
      ? `Re-escalated to ${tierName} (unclassified).`
      : `Escalated to ${tierName} (unclassified). Tip: classify first so Tier 2 inherits your documented conclusion. +5 XP`
  } else if (a.classification !== a.groundTruth) {
    if (!wasEscalated) xp -= 5
    kind = 'bad'
    message = `Escalation was based on a wrong classification (${a.classification} vs ${a.groundTruth}). Re-verify before escalating next time. ${a.why}`
  } else if (a.groundTruth === 'True Positive' && a.severity === 'Critical' && tier >= 2) {
    if (!wasEscalated) xp += 20
    kind = 'good'
    message = `Right call — a Critical true positive belongs with ${tierName}.${wasEscalated ? '' : ' +25 XP'}`
  } else if (a.groundTruth === 'True Positive' && a.severity === 'High' && tier >= 1) {
    if (!wasEscalated) xp += 10
    kind = 'good'
    message = `Good escalation — High true positive handled by ${tierName}.${wasEscalated ? '' : ' +15 XP'}`
  } else if ((a.groundTruth === 'False Positive' || a.groundTruth === 'Benign True Positive') && tier >= 3) {
    if (!wasEscalated) xp -= 10
    kind = 'bad'
    message = `Over-escalation — a ${a.groundTruth} does not need the CSIRT. This burns emergency capacity.${wasEscalated ? '' : ' -5 XP.'} ${a.why}`
  }
  s.progress.xp = Math.max(0, s.progress.xp + xp)

  // Tier 3+ creates an incident
  if (tier >= 2) {
    const inc: Incident = {
      id: nextIncidentId(),
      title: `${a.type}: ${a.title}`,
      severity: a.severity,
      status: 'Open',
      phaseIdx: 0,
      phases: freshPhases(),
      relatedAlerts: [a.id],
      createdBy: 'you',
      createdAt: now,
      timeline: [
        { at: now, by: 'you', text: `Incident opened from escalation of ${a.id}` },
        { at: now, by: 'system', text: `Severity: ${a.severity} · Source alert: ${a.id}` },
      ],
      lessons: '',
    }
    s.incidents.unshift(inc)
  }
  touchLiveState()
  const out: ActionResult = { ok: true, kind, xpDelta: xp, alert: a, message, incidents: s.incidents }
  const t = await unlock('first-escalation'); if (t) { out.newAchievements = [t]; out.kind = 'achievement' }
  if (a.groundTruth === 'True Positive' && a.severity === 'Critical' && tier >= 2) {
    const t2 = await unlock('good-escalation'); if (t2) { (out.newAchievements ??= []).push(t2); out.kind = 'achievement' }
  }
  await persistProfile()
  return out
}

export async function resolveAlert(alertId: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  // v75: background shift window — any work action arms it
  armShiftOnWork(s)
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  if (a.status === 'Resolved') return { ok: false, message: 'Already resolved' }
  if (!a.classification) return { ok: false, kind: 'bad', message: 'Classify the alert before resolving — closures without classification destroy triage quality data.' }
  const now = new Date().toISOString()
  a.status = 'Resolved'
  a.resolvedAt = now
  a.timeline.push({ at: now, by: 'you', text: 'Resolved' })
  // ---- v10: 100-point investigation scoring (rubric-driven, not click-to-win) ----
  const score = computeInvestigationScore(a)
  a.investigationScore = score
  const bonus = score.total >= 85 ? 15 : score.total >= 70 ? 8 : score.total >= 50 ? 3 : 0
  s.progress.xp += 3 + bonus
  touchLiveState()
  await persistProfile()
  return {
    ok: true, kind: bonus >= 8 ? 'good' : 'info', xpDelta: 3 + bonus, alert: a,
    message: `Resolved — investigation score ${score.total}/100 (+${3 + bonus} XP${bonus ? `, incl. ${bonus} quality bonus` : ''}). See the score breakdown in the detail pane.`,
  }
}

// ---------------- v10 investigation scoring (100 pts) ----------------
// Rubric: classification 15 · evidence collection 20 · log analysis 15 ·
// correlation 15 · MITRE 10 · containment 15 · report 10
export function computeInvestigationScore(a: PlatformAlert): ScoreBreakdown {
  const viewed = new Set(a.viewedTabs)
  const hasPeers = !!a.chainId
  const lines: ScoreLine[] = []

  // 1. classification correctness — 15
  lines.push({
    label: 'Alert classification', max: 15,
    got: a.classification === a.groundTruth ? 15 : 0,
    note: a.classification === a.groundTruth ? 'Correct disposition' : `Misclassified (answer: ${a.groundTruth})`,
  })

  // 2. evidence collection breadth — 20 (4 pts per evidence area examined)
  const areas = ['logs', 'events', 'intel', 'secdata', 'timeline'] // secdata = email/identity/endpoint/network/cloud
  const seenAreas = new Set<string>()
  if (viewed.has('logs')) seenAreas.add('logs')
  if (viewed.has('logs') && a.evidence?.events.length) seenAreas.add('events')
  if (viewed.has('intel')) seenAreas.add('intel')
  if (['email', 'identity', 'endpoint', 'network', 'cloud'].some((t) => viewed.has(t))) seenAreas.add('secdata')
  if (viewed.has('timeline')) seenAreas.add('timeline')
  lines.push({
    label: 'Evidence collection', max: 20, got: seenAreas.size * 4,
    note: `${seenAreas.size}/5 evidence areas examined (logs, events, intel, technical evidence, timeline)`,
  })

  // 3. log analysis — 15 (raw logs 8 + related events 7)
  lines.push({
    label: 'Log analysis', max: 15,
    got: (viewed.has('logs') ? 8 : 0) + (viewed.has('logs') && a.evidence?.events.length ? 7 : 0),
    note: viewed.has('logs') ? 'Raw detection log opened' : 'Raw log never opened',
  })

  // 4. correlation — 15 (related tab 8 + peer opened 7; n/a for solo alerts)
  if (hasPeers) {
    lines.push({
      label: 'Attack correlation', max: 15,
      got: (viewed.has('related') ? 8 : 0) + (a.peerOpened ? 7 : 0),
      note: a.peerOpened ? 'Campaign peer investigated' : viewed.has('related') ? 'Campaign seen, peers not opened' : 'Campaign correlation not examined',
    })
  } else {
    lines.push({ label: 'Attack correlation', max: 15, got: 15, note: 'n/a — no correlated alerts for this detection (auto-credit)' })
  }

  // 5. MITRE mapping — 10
  lines.push({
    label: 'MITRE ATT&CK review', max: 10, got: viewed.has('mitre') ? 10 : 0,
    note: viewed.has('mitre') ? 'Technique mapping reviewed' : 'MITRE tab not opened',
  })

  // 6. containment decisions — 15 (behavior differs by disposition)
  const tp = a.groundTruth === 'True Positive'
  const fp = a.groundTruth === 'False Positive'
  let containGot: number, containNote: string
  if (tp) {
    if (a.containment.length >= 1) { containGot = 15; containNote = 'Containment executed on a true positive' }
    else if (a.status === 'Escalated' || a.escalationTier) { containGot = 8; containNote = 'Escalated — containment handed to IR' }
    else { containGot = 0; containNote = 'True positive resolved with NO containment or escalation' }
  } else if (fp) {
    containGot = a.containment.length === 0 ? 15 : 5
    containNote = a.containment.length === 0 ? 'Correct: no containment on a false positive' : 'Containment executed on a false positive — documented overreaction'
  } else {
    containGot = a.containment.length >= 1 || a.escalationTier ? 12 : 8
    containNote = a.containment.length >= 1 || a.escalationTier ? 'Benign TP handled proportionately' : 'Benign TP — consider light containment or monitoring note'
  }
  lines.push({ label: 'Containment decisions', max: 15, got: containGot, note: containNote })

  // 7. investigation report — 10 (notes 5 each up to 10; closure summary adds 2, capped)
  const notePts = Math.min(10, a.triageNotes.length * 5) + (a.closureSummary ? 2 : 0)
  lines.push({
    label: 'Investigation report', max: 10, got: Math.min(10, notePts),
    note: a.triageNotes.length ? `${a.triageNotes.length} note(s) documented${a.closureSummary ? ' + closure summary' : ''}` : 'No notes — undocumented investigations cannot be audited',
  })

  const total = lines.reduce((sum, l) => sum + l.got, 0)
  return { total: Math.min(100, total), lines, at: new Date().toISOString() }
}

// ---------------- v10 investigation actions ----------------

export function trackView(alertId: string, tab: string): ActionResult {
  const s = store()
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  if (!a.viewedTabs.includes(tab)) {
    a.viewedTabs.push(tab)
    a.timeline.push({ at: new Date().toISOString(), by: 'you', text: `Examined ${tab} evidence` })
    touchLiveState()
  }
  return { ok: true, kind: 'info', alert: a, message: '' }
}

export function openPeerAlert(alertId: string): ActionResult {
  const s = store()
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  a.peerOpened = true
  touchLiveState()
  return { ok: true, kind: 'info', alert: a, message: '' }
}

export function checkListItem(alertId: string, item: string): ActionResult {
  const s = store()
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  if (a.checklistDone.includes(item)) {
    a.checklistDone = a.checklistDone.filter((x) => x !== item)
    touchLiveState()
    return { ok: true, kind: 'info', alert: a, message: '' }
  }
  a.checklistDone.push(item)
  // v67: XP only on the FIRST check of an item — the tick/untick/re-tick loop
  // re-granted +1 XP every time (unlimited faucet) and duplicated the
  // "Checklist: …" timeline entry on every re-tick.
  const firstCheck = !a.timeline.some((t) => t.text === `Checklist: ${item}`)
  if (firstCheck) a.timeline.push({ at: new Date().toISOString(), by: 'you', text: `Checklist: ${item}` })
  const capped = firstCheck && a.checklistDone.length <= 4
  if (capped) s.progress.xp += 1
  return {
    ok: true, kind: 'good', xpDelta: capped ? 1 : 0, alert: a,
    message: capped ? `Evidence step ticked (+1 XP): ${item}` : `Evidence step ticked: ${item}`,
  }
}

export async function executeContainment(alertId: string, action: string, phase: 'contain' | 'eradicate' | 'recover' = 'contain'): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  // v75: background shift window — any work action arms it
  armShiftOnWork(s)
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  if (a.status === 'Resolved') return { ok: false, message: 'Alert already resolved' }
  if (a.containment.includes(action)) return { ok: false, message: 'Action already executed' }
  const now = new Date().toISOString()
  a.containment.push(action)
  // v602 Response Desk: the phase label rides the timeline (grading reads
  // a.containment identically for every phase — an eradication on a false
  // positive is an operational overreaction exactly like a containment).
  const phaseLabel = phase === 'eradicate' ? 'Eradication' : phase === 'recover' ? 'Recovery' : 'Containment'
  a.timeline.push({ at: now, by: 'you', text: `${phaseLabel}: ${action}` })
  touchLiveState()
  // v13: verdict never disclosed pre-classification — disruptive actions on an
  // unverified alert are penalized with process feedback, not the answer.
  if (!a.classification) {
    s.progress.xp = Math.max(0, s.progress.xp - 2)
    await persistProfile()
    return {
      ok: true, kind: 'info', xpDelta: -2, alert: a,
      message: `Containment executed on an UNCLASSIFIED alert (-2 XP). Verify evidence first — disruptive action before verification is a documented SOC process error.`,
    }
  }
  if (a.groundTruth === 'True Positive') {
    s.progress.xp += 5
    await persistProfile()
    return { ok: true, kind: 'good', xpDelta: 5, alert: a, message: `${phaseLabel} executed (+5 XP): ${action}` }
  }
  s.progress.xp = Math.max(0, s.progress.xp - 3)
  await persistProfile()
  return {
    ok: true, kind: 'bad', xpDelta: -3, alert: a,
    message: `Response action executed but your classification (${a.classification}) says this is ${a.groundTruth} — disruptive action on a non-malicious alert has operational cost. -3 XP`,
  }
}

/* v602 Response Desk — the closure gate. The response plan's closure
 * contract (evidence.response.closure) becomes checkable requirements:
 * the analyst ticks each one as satisfied, and the resolve gate checks
 * the ticks before accepting a closure summary. Server-side only bookkeeping
 * of the learner's own record — no grading impact, no XP cost. */
export async function toggleClosureCheck(alertId: string, item: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  if (a.status === 'Resolved') return { ok: false, message: 'Alert already resolved' }
  if (!a.closureChecks) a.closureChecks = []
  const i = a.closureChecks.indexOf(item)
  if (i >= 0) a.closureChecks.splice(i, 1)
  else a.closureChecks.push(item)
  const on = i < 0
  a.timeline.push({ at: new Date().toISOString(), by: 'you', text: `Closure requirement ${on ? 'ticked' : 'unticked'}: ${item}` })
  touchLiveState()
  await persistProfile()
  return {
    ok: true, kind: 'info', xpDelta: 0, alert: a,
    message: `Closure requirement ${on ? 'ticked' : 'unticked'}: ${item}`,
  }
}

export async function adjustSeverity(alertId: string, to: Severity, justification: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  if (a.status === 'Resolved') return { ok: false, message: 'Alert already resolved' }
  if (to === a.severity) return { ok: false, message: 'Severity unchanged' }
  if (justification.trim().length < 10) return { ok: false, kind: 'bad', message: 'Severity changes require a written justification (10+ chars) — undocumented downgrades are an audit finding.' }
  const from = a.severity
  a.severity = to
  a.severityAdjust = { from, to, justification: justification.trim(), at: new Date().toISOString() }
  a.timeline.push({ at: new Date().toISOString(), by: 'you', text: `Severity adjusted ${from} → ${to}: ${justification.trim().substring(0, 60)}` })
  s.progress.xp += 2
  touchLiveState()
  await persistProfile()
  return { ok: true, kind: 'good', xpDelta: 2, alert: a, message: `Severity adjusted ${from} → ${to} with justification (+2 XP).` }
}

export async function saveClosureSummary(alertId: string, summary: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  if (summary.trim().length < 30) return { ok: false, kind: 'bad', message: 'Closure summary needs 30+ chars — state what happened, what you did and the outcome.' }
  a.closureSummary = summary.trim()
  a.timeline.push({ at: new Date().toISOString(), by: 'you', text: 'Closure summary recorded' })
  touchLiveState()
  return { ok: true, kind: 'good', alert: a, message: 'Closure summary saved — include it before resolving.' }
}

export async function createCampaignIncident(chainId: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  // v75: background shift window — any work action arms it
  armShiftOnWork(s)
  const related = s.alertOrder.map((id) => s.alerts.get(id)!).filter((x) => x && x.chainId === chainId)
  if (!related.length) return { ok: false, message: 'No alerts found for this campaign' }
  const label = related[0].chainLabel ?? 'Correlated campaign'
  const now = new Date().toISOString()
  const inc: Incident = {
    id: nextIncidentId(),
    title: `Campaign: ${label}`,
    severity: related.reduce((worst, x) => (['Critical', 'High', 'Medium', 'Low', 'Info'].indexOf(x.severity) < ['Critical', 'High', 'Medium', 'Low', 'Info'].indexOf(worst.severity) ? x : worst), related[0]).severity,
    status: 'Open',
    phaseIdx: 0,
    phases: freshPhases(),
    relatedAlerts: related.map((x) => x.id),
    createdBy: 'you',
    createdAt: now,
    timeline: [
      { at: now, by: 'you', text: `Campaign incident opened from ${related.length} correlated alerts (${chainId})` },
      { at: now, by: 'system', text: `Alerts: ${related.map((x) => x.id).join(', ')}` },
    ],
    lessons: '',
  }
  s.incidents.unshift(inc)
  s.progress.xp += 10
  touchLiveState()
  const out: ActionResult = { ok: true, kind: 'good', xpDelta: 10, incidents: s.incidents, incidentId: inc.id, message: `Incident ${inc.id} created from ${related.length} correlated alerts (+10 XP). Manage it in the Incidents module.` }
  const t = await unlock('first-escalation'); if (t) { out.newAchievements = [t]; out.kind = 'achievement' }
  await persistProfile()
  return out
}

/**
 * v33: manual incident creation — the analyst opens a case without a
 * campaign chain (single critical alert, a hunt finding, an IOA match
 * worth promoting, or a judgment call the engine did not correlate).
 * Mirrors createCampaignIncident: same NIST phases, same timeline shape,
 * links only alerts that still exist in the live pool.
 */
/** v168 (P4): manual case open with optional pinned evidence + handoff note
 *  carried from L1 triage into the L2 case room. */
export async function createManualIncident(
  title: string,
  severity: Severity,
  alertIds: string[],
  opts?: { carriedEvidence?: Array<{ kind?: unknown; label?: unknown; detail?: unknown; relevance?: unknown }>; handoffNote?: string },
): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  armShiftOnWork(s)
  const cleanTitle = (title ?? '').trim()
  if (cleanTitle.length < 5) return { ok: false, message: 'Give the incident a descriptive title (at least 5 characters)' }
  const validSev: Severity[] = ['Critical', 'High', 'Medium', 'Low', 'Info']
  if (!validSev.includes(severity)) return { ok: false, message: 'Invalid severity' }
  const related = (alertIds ?? []).filter((id) => s.alerts.has(id))
  const now = new Date().toISOString()
  const carriedSource: unknown[] = Array.isArray(opts?.carriedEvidence) ? (opts?.carriedEvidence as unknown[]) : []
  const carried: NonNullable<Incident['carriedEvidence']> = carriedSource.slice(0, 20).map((raw) => {
    const e = raw as Record<string, unknown>
    const relevance: 'core' | 'supporting' | 'noise' = e.relevance === 'core' ? 'core' : e.relevance === 'supporting' ? 'supporting' : 'noise'
    return {
      kind: String(e.kind).slice(0, 24),
      label: String(e.label).slice(0, 120),
      detail: String(e.detail).slice(0, 400),
      relevance,
    }
  })
  const handoff = (opts?.handoffNote ?? '').trim().slice(0, 600) || undefined
  const inc: Incident = {
    id: nextIncidentId(),
    title: cleanTitle,
    severity,
    status: 'Open',
    phaseIdx: 0,
    phases: freshPhases(),
    relatedAlerts: related,
    createdBy: 'you',
    createdAt: now,
    timeline: [
      { at: now, by: 'you', text: 'Incident opened manually by the analyst' },
      ...(related.length
        ? [{ at: now, by: 'system' as const, text: `Linked alerts: ${related.join(', ')}` }]
        : [{ at: now, by: 'system' as const, text: 'No alerts linked yet — link members from the triage queue or the entity graph' }]),
      ...(carried.length
        ? [{ at: now, by: 'system' as const, text: `Carried evidence from L1: ${carried.map((e) => `${e.label} (${e.relevance})`).join('; ')}` }]
        : []),
      ...(handoff ? [{ at: now, by: 'you' as const, text: `Handoff note: ${handoff}` }] : []),
    ],
    lessons: '',
    carriedEvidence: carried.length ? carried : undefined,
    handoffNote: handoff,
  }
  s.incidents.unshift(inc)
  s.progress.xp += 5
  touchLiveState()
  const out: ActionResult = { ok: true, kind: 'good', xpDelta: 5, incidents: s.incidents, incidentId: inc.id, message: `Incident ${inc.id} opened${related.length ? ` with ${related.length} linked alert${related.length === 1 ? '' : 's'}` : ''} (+5 XP). Run the NIST response phases in the Incidents module.` }
  await persistProfile()
  return out
}

// ------------------------------------------------------------
// v171 (P5): the TIMED TRAINING SHIFT — store actions. The pure
// state machine lives in lib/soc/timed-shift.ts (presets, SLA
// ladder, summarize); these are the two verbs the route/UI call.
// ------------------------------------------------------------
export async function timedShiftStart(input: { minutes?: unknown; poolFocus?: unknown; slaEnabled?: unknown }): Promise<ActionResult & { summary?: import('@/lib/soc/timed-shift').ShiftSummary }> {
  await loadPersisted()
  const s = store()
  if (s.timedShift) return { ok: false, message: 'A timed shift is already running — end it before starting another.' }
  const norm = normalizeShiftConfig(input)
  if (!norm.ok) return { ok: false, message: norm.error }
  const config = { ...norm.config, startedAt: new Date().toISOString() }
  s.timedShift = { config, startedAt: config.startedAt!, pickups: {}, resolved: {} }
  touchLiveState()
  const focus = config.poolFocus.includes('all') ? 'the live queue' : config.poolFocus.join(', ')
  return {
    ok: true, kind: 'good',
    message: `Timed shift started — ${config.minutes} minutes, ${focus}${config.slaEnabled ? '. SLA clock ON: pick-up and resolution windows follow the severity ladder.' : ' (SLA clock off).'}`,
  }
}

export async function timedShiftEnd(): Promise<ActionResult & { summary?: import('@/lib/soc/timed-shift').ShiftSummary }> {
  await loadPersisted()
  const s = store()
  if (!s.timedShift) return { ok: false, message: 'No timed shift is running.' }
  const summary = summarize(s.timedShift)
  s.timedShift = null
  s.progress.xp += 10
  touchLiveState()
  const out: ActionResult & { summary?: import('@/lib/soc/timed-shift').ShiftSummary } = {
    ok: true, kind: 'good', xpDelta: 10, summary,
    message: `Timed shift closed — ${summary.pickups} pick-up${summary.pickups === 1 ? '' : 's'}, ${summary.resolved} resolved${summary.slaCompliancePct != null ? `, ${summary.slaCompliancePct}% within SLA` : ''} (+10 XP). Read the debrief and run another with a tighter focus.`,
  }
  await persistProfile()
  return out
}

// ------------------------------------------------------------
// v170: ESCALATE A CLOSED HUNT into an incident — the findings'
// journal becomes the case's carried evidence: suspicious = core,
// uncertain = supporting, benign dropped (the hunt already cleared
// those). Escalating twice is legal (a second incident from the
// same hunt); an OPEN hunt refuses.
// ------------------------------------------------------------
export async function escalateHunt(huntId: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const sess = s.hunt.sessions.find((h) => h.id === huntId)
  if (!sess) return { ok: false, message: 'Hunt not found' }
  if (sess.status !== 'closed') return { ok: false, message: 'Close the hunt before escalating it — an open hunt has no conclusion to hand off.' }

  const sev: Severity = sess.outcome === 'gap' ? 'Medium' : 'High'
  const byCall = (call: string) => sess.findings.filter((f) => f.call === call)
  const core = byCall('suspicious')
  const supporting = byCall('uncertain')
  const carried = [...core, ...supporting].map((f) => ({
    kind: 'hunt-finding',
    label: f.title,
    detail: f.note,
    relevance: (f.call === 'suspicious' ? 'core' : 'supporting') as 'core' | 'supporting',
  }))
  const related = [...new Set([...core, ...supporting].map((f) => f.alertId))]
  const now = new Date().toISOString()
  const handoff = `Hunt ${sess.id} escalated — ${sess.conclusion ?? 'no conclusion recorded'}`
  const inc: Incident = {
    id: nextIncidentId(),
    title: `Escalated from hunt: ${sess.title}`,
    severity: sev,
    status: 'Open',
    phaseIdx: 0,
    phases: freshPhases(),
    relatedAlerts: related,
    createdBy: 'you',
    createdAt: now,
    timeline: [
      { at: now, by: 'you', text: 'Incident escalated from a closed threat hunt' },
      { at: now, by: 'system', text: `Carried evidence from L1: ${carried.length} hunt finding${carried.length === 1 ? '' : 's'} (${core.length} core, ${supporting.length} supporting)` },
      { at: now, by: 'you', text: `Handoff note: ${handoff}` },
    ],
    lessons: '',
    carriedEvidence: carried.length ? carried : undefined,
    handoffNote: handoff,
  }
  s.incidents.unshift(inc)
  s.progress.xp += 15
  touchLiveState()
  return { ok: true, kind: 'good', xpDelta: 15, incidents: s.incidents, message: `Hunt ${sess.id} escalated into incident ${inc.id} — ${carried.length} finding${carried.length === 1 ? '' : 's'} carried into the case room (+15 XP).` }
}

// ------------------------------------------------------------
// v183: hydrate the live state from a (possibly malformed) client
// snapshot. The browser posts its alert list back on load; a bad
// row must be DROPPED, never crash the boot — the exact fixture
// that once poisoned production.
// ------------------------------------------------------------
export function hydrateAlertsFromSnapshot(rows: unknown): void {
  const s = store()
  if (!Array.isArray(rows)) return
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue
    const e = raw as Record<string, unknown>
    if (typeof e.id !== 'string' || !e.id) continue
    if (typeof e.title !== 'string' || typeof e.source !== 'string' || typeof e.rawLog !== 'string') continue
    if (typeof e.createdAt !== 'string' || !e.createdAt) continue
    if (s.alerts.has(e.id)) continue
    const a = e as unknown as PlatformAlert
    if (!s.alertOrder.includes(a.id)) s.alertOrder.push(a.id)
    s.alerts.set(a.id, a)
  }
}

export async function startInvestigation(alertId: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  if (a.status !== 'New') return { ok: false, message: 'Investigation already started' }
  const now = new Date().toISOString()
  a.status = 'Investigating'
  a.investigationStartedAt = now
  a.timeline.push({ at: now, by: 'you', text: 'Investigation started' })
  // v63 timed shift: a pick-up starts the severity-based SLA timer when
  // the window is running (out-of-pool alerts still record the pickup).
  if (s.timedShift) recordPickup(s.timedShift, alertId, a.severity, Date.now(), a.category)
  touchLiveState()
  return { ok: true, kind: 'info', alert: a, message: 'Investigation started — remember: verify before you classify.' }
}

export async function addNote(alertId: string, text: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  // v75: background shift window — any work action arms it
  armShiftOnWork(s)
  const a = s.alerts.get(alertId)
  if (!a) return { ok: false, message: 'Alert not found' }
  const now = new Date().toISOString()
  a.triageNotes.push({ at: now, by: 'you', text })
  a.timeline.push({ at: now, by: 'you', text: `Note: ${text.substring(0, 80)}` })
  s.progress.xp += 1
  touchLiveState()
  return { ok: true, kind: 'good', xpDelta: 1, alert: a, message: 'Investigation note added. +1 XP — good documentation habit.' }
}

// Queue hygiene: remove a duplicate / malformed / test artifact from the store
export function deleteAlert(alertId: string): ActionResult {
  const s = store()
  if (!s.alerts.has(alertId)) return { ok: false, message: 'Alert not found' }
  s.alerts.delete(alertId)
  s.alertOrder = s.alertOrder.filter((id) => id !== alertId)
  if (s.selectedAlertFallback === alertId) s.selectedAlertFallback = null
  touchLiveState()
  return { ok: true, kind: 'info', message: `Alert ${alertId} removed from the queue (duplicate/junk cleanup).` }
}

export async function incidentStep(incidentId: string, stepId: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  // v75: background shift window — any work action arms it
  armShiftOnWork(s)
  const inc = s.incidents.find((i) => i.id === incidentId)
  if (!inc) return { ok: false, message: 'Incident not found' }
  if (inc.status === 'Closed') return { ok: false, message: 'Incident is closed' }
  const phase = inc.phases[inc.phaseIdx]
  const step = phase?.steps.find((st) => st.id === stepId)
  if (!step) return { ok: false, message: 'Step not in the current phase' }
  if (step.done) return { ok: false, message: 'Step already done' }
  const now = new Date().toISOString()
  step.done = true
  inc.status = 'In Progress'
  inc.timeline.push({ at: now, by: 'you', text: `${phase.name}: ${step.title}` })
  s.progress.xp += 2
  touchLiveState()
  // advance phase when all steps done
  let message = `Step complete: ${step.title}. +2 XP`
  if (phase.steps.every((st) => st.done)) {
    if (inc.phaseIdx < inc.phases.length - 1) {
      inc.phaseIdx += 1
      message = `Phase "${phase.name}" complete — advancing to ${inc.phases[inc.phaseIdx].name}. +2 XP`
    }
  }
  await persistProfile()
  return { ok: true, kind: 'good', xpDelta: 2, incidents: s.incidents, message }
}

export async function incidentLessons(incidentId: string, lessons: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  // v75: background shift window — any work action arms it
  armShiftOnWork(s)
  const inc = s.incidents.find((i) => i.id === incidentId)
  if (!inc) return { ok: false, message: 'Incident not found' }
  inc.lessons = lessons
  touchLiveState()
  return { ok: true, kind: 'info', incidents: s.incidents, message: 'Lessons learned saved.' }
}

// v12 — analyst activity comment on an incident (Sentinel-style incident notes)
export function incidentComment(incidentId: string, text: string): ActionResult {
  const s = store()
  const inc = s.incidents.find((i) => i.id === incidentId)
  if (!inc) return { ok: false, message: 'Incident not found' }
  const t = text.trim()
  if (t.length < 3) return { ok: false, kind: 'bad', message: 'Comment is too short.' }
  inc.timeline.push({ at: new Date().toISOString(), by: 'you', text: t })
  touchLiveState()
  return { ok: true, kind: 'good', incidents: s.incidents, message: 'Activity comment posted — investigation documentation is scored in the post-incident review.' }
}

export async function incidentClose(incidentId: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  // v75: background shift window — any work action arms it
  armShiftOnWork(s)
  const inc = s.incidents.find((i) => i.id === incidentId)
  if (!inc) return { ok: false, message: 'Incident not found' }
  const last = inc.phases[inc.phases.length - 1]
  if (inc.phaseIdx < inc.phases.length - 1 || !last.steps.every((st) => st.done)) {
    return { ok: false, kind: 'bad', message: 'Cannot close: complete all phases (especially Post-Incident) first. Closing early is how attackers stay in.' }
  }
  if (inc.lessons.trim().length < 20) {
    return { ok: false, kind: 'bad', message: 'Post-incident review requires lessons learned (20+ chars) — this is the continual-improvement engine of the SOC.' }
  }
  const now = new Date().toISOString()
  inc.status = 'Closed'
  inc.closedAt = now
  inc.timeline.push({ at: now, by: 'you', text: 'Incident closed after full lifecycle' })
  s.progress.incidentsClosed += 1
  s.progress.xp += 30
  touchLiveState()
  const out: ActionResult = { ok: true, kind: 'good', xpDelta: 30, incidents: s.incidents, message: 'Incident closed — full NIST lifecycle completed. +30 XP' }
  const t = await unlock('incident-cdr'); if (t) { out.newAchievements = [t]; out.kind = 'achievement' }
  await persistProfile()
  return out
}

// ---------------- playbooks ----------------
export async function getPlaybooks(): Promise<PlaybookSlice[]> {
  await loadPersisted()
  const amendments = await db.playbookStep.findMany().catch(() => [])
  const base = PLAYBOOKS.map((pb) => ({
    id: pb.id,
    steps: playbookStepsFor(pb, amendments.filter((a) => a.playbookId === pb.id)),
  }))
  // BATCH 6: authored runbooks ride the same slice — full metadata, steps
  // from the same PlaybookStep table, most recent first.
  const customs = await db.customPlaybook.findMany({ orderBy: { createdAt: 'desc' } }).catch(() => [])
  const custom: PlaybookSlice[] = customs.map((c) => ({
    id: c.id,
    steps: amendments
      .filter((a) => a.playbookId === c.id)
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((a) => ({ id: a.id, title: a.title, description: a.description, amended: true })),
    custom: {
      title: c.title,
      description: c.description,
      icon: c.icon,
      severity: (['Critical', 'High', 'Medium'].includes(c.severity) ? c.severity : 'Medium') as CustomPlaybookMeta['severity'],
      appliesTo: c.appliesTo.split(',').map((t) => t.trim()).filter(Boolean),
    },
  }))
  return [...base, ...custom]
}

export async function playbookStepDone(playbookId: string, stepId: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const list = (s.playbookStepState[playbookId] ??= [])
  if (!list.includes(stepId)) list.push(stepId)
  const books = await getPlaybooks()
  const book = books.find((b) => b.id === playbookId)
  const doneAll = book ? book.steps.every((st) => list.includes(st.id)) : false
  let message = 'Playbook step checked. +1 XP'
  let xp = 1
  if (doneAll && !s.playbookRuns[playbookId]) {
    s.playbookRuns[playbookId] = true
    s.progress.playbooksUsed += 1
    xp += 20
    message = 'Playbook fully executed. +21 XP — runbooks build muscle memory.'
  }
  s.progress.xp += xp
  touchLiveState()
  const out: ActionResult = { ok: true, kind: 'good', xpDelta: xp, message }
  if (doneAll) { const t = await unlock('playbook-runner'); if (t) { out.newAchievements = [t]; out.kind = 'achievement' } }
  await persistProfile()
  return out
}

export async function playbookAddStep(playbookId: string, title: string, description: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const existing = await db.playbookStep.findMany({ where: { playbookId } }).catch(() => [])
  const order = existing.length ? Math.max(...existing.map((e) => e.order)) + 1 : 99
  await db.playbookStep.create({
    data: { id: `pb-${playbookId}-custom-${Date.now()}`, playbookId, order, title, description, amended: true },
  })
  s.progress.xp += 10
  const out: ActionResult = { ok: true, kind: 'good', xpDelta: 10, message: `Step "${title}" added to the playbook. +10 XP — amending runbooks is exactly how SOC process improves.` }
  const t = await unlock('playbook-author'); if (t) { out.newAchievements = [t]; out.kind = 'achievement' }
  await persistProfile()
  return out
}

export async function playbookRemoveStep(stepId: string): Promise<ActionResult> {
  await loadPersisted()
  try { await db.playbookStep.delete({ where: { id: stepId } }) } catch { return { ok: false, message: 'Step not found' } }
  return { ok: true, kind: 'info', message: 'Custom step removed.' }
}

// ---------------- BATCH 6: authoring beyond add-step ----------------
// create → delete runbook → reorder steps. Custom runbooks live in
// CustomPlaybook (metadata) + PlaybookStep (steps, playbookId = custom
// id), so the SAME amendment pipeline serves them; base runbooks stay
// canonical (delete/reorder only touch authored rows, never PLAYBOOKS).

const CUSTOM_PB_PREFIX = 'pb-custom-'

export async function playbookCreate(input: {
  title: string
  description: string
  severity: string
  appliesTo: string[]
  steps: Array<{ title: string; description: string }>
}): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const title = input.title.trim()
  const description = input.description.trim()
  const severity = ['Critical', 'High', 'Medium'].includes(input.severity) ? input.severity : 'Medium'
  const appliesTo = input.appliesTo.map((t) => t.trim()).filter(Boolean).slice(0, 4)
  const steps = input.steps.map((st) => ({ title: st.title.trim(), description: st.description.trim() })).filter((st) => st.title)
  if (title.length < 3) return { ok: false, message: 'Runbook title needs at least 3 characters.' }
  if (!steps.length) return { ok: false, message: 'A runbook needs at least one step with a title.' }
  if (steps.length > 20) return { ok: false, message: 'Cap is 20 steps per runbook.' }
  const id = `${CUSTOM_PB_PREFIX}${Date.now().toString(36)}${Math.floor(Math.random() * 1e3).toString(36)}`
  await db.customPlaybook.create({
    data: { id, title, description: description || 'Authored runbook.', icon: 'workflow', severity, appliesTo: appliesTo.join(',') },
  })
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i]!
    await db.playbookStep.create({
      data: { id: `${id}-s${i + 1}`, playbookId: id, order: i + 1, title: st.title, description: st.description || '—', amended: true },
    })
  }
  s.progress.xp += 25
  const out: ActionResult = { ok: true, kind: 'good', xpDelta: 25, message: `Runbook "${title}" created with ${steps.length} step${steps.length === 1 ? '' : 's'}. +25 XP — authored process is process you own.` }
  const t = await unlock('playbook-author'); if (t) { out.newAchievements = [t]; out.kind = 'achievement' }
  await persistProfile()
  return out
}

export async function playbookDeleteCustom(playbookId: string): Promise<ActionResult> {
  await loadPersisted()
  if (!playbookId.startsWith(CUSTOM_PB_PREFIX)) {
    return { ok: false, message: 'Only runbooks you authored here can be deleted — the base library is canonical.' }
  }
  const existing = await db.customPlaybook.findUnique({ where: { id: playbookId } }).catch(() => null)
  if (!existing) return { ok: false, message: 'Runbook not found.' }
  await db.playbookStep.deleteMany({ where: { playbookId } }).catch(() => {})
  await db.customPlaybook.delete({ where: { id: playbookId } }).catch(() => {})
  return { ok: true, kind: 'info', message: `Runbook "${existing.title}" deleted.` }
}

export async function playbookMoveStep(stepId: string, dir: 'up' | 'down'): Promise<ActionResult> {
  await loadPersisted()
  const row = await db.playbookStep.findUnique({ where: { id: stepId } }).catch(() => null)
  if (!row) return { ok: false, message: 'Step not found.' }
  const siblings = (await db.playbookStep.findMany({ where: { playbookId: row.playbookId } }).catch(() => []))
    .slice()
    .sort((a, b) => a.order - b.order)
  const idx = siblings.findIndex((r) => r.id === stepId)
  if (idx === -1) return { ok: false, message: 'Step not found in its runbook.' }
  // Canonical steps of BASE runbooks are not rows — movement happens
  // within the authored rows only (amendments after the canonical
  // block, custom runbooks fully reorderable).
  const target = dir === 'up' ? siblings[idx - 1] : siblings[idx + 1]
  if (!target) {
    return { ok: false, kind: 'info', message: dir === 'up' ? 'Already the first authored step.' : 'Already the last authored step.' }
  }
  const a = row.order, b = target.order
  await db.playbookStep.update({ where: { id: row.id }, data: { order: b } }).catch(() => {})
  await db.playbookStep.update({ where: { id: target.id }, data: { order: a } }).catch(() => {})
  return { ok: true, kind: 'info', message: `Moved "${row.title}" ${dir === 'up' ? 'up' : 'down'}.` }
}

// ---------------- vulnerability management (v2) ----------------
// Tenable/Qualys-grade lifecycle: asset inventory, scanner fleet, zone scans,
// CVSS 3.1 + EPSS/KEV threat context, workflow state machine and
// verification re-scans. Ground rules:
//  - the catalog is deterministic (stable FND-#### ids)
//  - only lifecycle overrides persist (VulnAssignment) — the matrix regenerates
//  - 'Fixed' can only be reached through a verification re-scan

interface VmRuntimeFinding {
  cat: VmCatalog
  status: VmStatus
  assignedTo?: string
  activity: VmActivity[]
  risk?: { by: string; justification: string; expiresAt: string }
  fp?: string
  attempts: number
  discoveredAt?: string
  verifiedAt?: string
  active: boolean
}

/** Resolve catalog + persisted overrides into authoritative runtime findings.
 * 50x-upgrade (Part 1.5): `now` anchors to the UTC DAY floor — finding ages
 * are day-granular by design (ageDays), so second-level wall-clock churn
 * here made every /api/soc/state snapshot byte-different and defeated the
 * ETag/304 conditional poll for zero informational gain. Day-anchoring
 * keeps ages honest across midnight while making consecutive polls within
 * a day byte-stable. */
function vmDayAnchor(): Date {
  const d = new Date()
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}
function vmRuntime(): VmRuntimeFinding[] {
  const s = store()
  return buildFindings(vmDayAnchor()).map((cat) => {
    const ini = cat.finding.initial
    const ov = s.vm.findingState[cat.finding.id]
    return {
      cat,
      status: ov?.status ?? ini.status,
      assignedTo: ov?.assignedTo ?? ini.assignedTo,
      activity: ov?.activity ?? ini.activity,
      risk: ov?.risk ?? ini.risk,
      fp: ov?.fp ?? ini.fp,
      attempts: ov?.attempts ?? ini.attempts,
      discoveredAt: ov?.discoveredAt,
      verifiedAt: ov?.verifiedAt,
      active: !cat.finding.dormant || !!ov?.discoveredAt,
    }
  })
}

/** Mutable per-finding override (created on first touch from initial state). */
function vmOverrideFor(cat: VmCatalog): VmFindingOverride {
  const s = store()
  let ov = s.vm.findingState[cat.finding.id]
  if (!ov) {
    const ini = cat.finding.initial
    ov = {
      status: ini.status,
      assignedTo: ini.assignedTo,
      activity: ini.activity,
      risk: ini.risk,
      fp: ini.fp,
      attempts: ini.attempts,
      verifiedAt: cat.finding.resolvedAt,
    }
    s.vm.findingState[cat.finding.id] = ov
  }
  return ov
}

function persistFinding(id: string, ov: VmFindingOverride): void {
  const data = {
    assignedTo: ov.assignedTo ?? 'Unassigned',
    status: ov.status ?? 'Open',
    activity: ov.activity ? JSON.stringify(ov.activity.slice(-80)) : undefined,
    riskBy: ov.risk?.by,
    riskJustification: ov.risk?.justification,
    riskExpiresAt: ov.risk ? new Date(ov.risk.expiresAt) : undefined,
    fpJustification: ov.fp,
    attempts: ov.attempts ?? 0,
    discoveredAt: ov.discoveredAt ? new Date(ov.discoveredAt) : undefined,
    verifiedAt: ov.verifiedAt ? new Date(ov.verifiedAt) : undefined,
  }
  void db.vulnAssignment.upsert({ where: { id }, create: { id, ...data }, update: data })
    .catch((e) => console.error('[soc-store] vm persist failed', e))
}

function persistScan(run: VmScanRun): void {
  void db.scanRun.upsert({
    where: { id: run.id },
    create: {
      id: run.id, zone: run.zone, type: run.type, status: run.status,
      targetAssets: JSON.stringify(run.targetAssets), targetFindingId: run.targetFindingId,
      startedAt: new Date(run.startedAt), durationMs: run.durationMs,
      completedAt: run.completedAt ? new Date(run.completedAt) : undefined,
      newFindings: JSON.stringify(run.newFindingIds), newResolved: JSON.stringify(run.resolvedFindingIds),
    },
    update: {
      status: run.status, targetAssets: JSON.stringify(run.targetAssets),
      completedAt: run.completedAt ? new Date(run.completedAt) : undefined,
      newFindings: JSON.stringify(run.newFindingIds), newResolved: JSON.stringify(run.resolvedFindingIds),
    },
  }).catch((e) => console.error('[soc-store] scan persist failed', e))
}

function vmEvent(kind: 'ok' | 'info' | 'crit', text: string): void {
  const s = store()
  s.vm.events.push({ id: `vme-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, kind, text })
  if (s.vm.events.length > 40) s.vm.events.splice(0, s.vm.events.length - 40)
}

function queueVmReward(xp: number, achievementId?: string): void {
  const s = store()
  if (xp) s.progress.xp += xp
  void persistProfile()
  if (achievementId) void unlock(achievementId).then(() => persistProfile())
}

// -------- wire model (state payload — plugin output stays server-side) --------

export interface VmFindingWire {
  id: string
  checkId: string
  cve?: string
  title: string
  family: string
  severity: VmSeverity
  cvss: number
  vector?: string
  isPolicy: boolean
  epss?: number
  epssTrend?: 'rising' | 'stable' | 'falling'
  kev?: boolean
  kevSince?: string
  exploitMaturity?: 'Weaponized' | 'POC' | 'None'
  cwe?: string
  assetId: string
  hostname: string
  ip: string
  os: string
  kind: string
  zone: string
  tier: VmTier
  ownerTeam: string
  internetFacing: boolean
  credential: string
  port: string
  proto: string
  status: VmStatus
  assignedTo?: string
  vpr: number
  slaDays: number
  ageDays: number
  dueInDays: number
  firstSeen: string
  lastSeen: string
  resolvedAt?: string
  verifiedAt?: string
  attempts: number
  verification: 'none' | 'pending' | 'verified' | 'regressed'
  campaign?: string
  solutionType: string
  credentialedOnly: boolean
}

export interface VmWireState {
  findings: VmFindingWire[]
  assets: VmAsset[]
  zones: VmZone[]
  scanners: VmScanner[]
  scans: VmScanRun[]
  metrics: VmMetrics
  teams: string[]
  events: Array<{ id: string; kind: 'ok' | 'info' | 'crit'; text: string }>
}

function vmToWire(rf: VmRuntimeFinding): VmFindingWire {
  const { cat } = rf
  const c = cat.check
  const a = cat.asset
  const firstSeen = rf.discoveredAt ?? cat.finding.firstSeen
  // Part 1.5: age derived from the same day anchor as buildFindings — the
  // value is day-granular, so this keeps vmToWire byte-stable across polls.
  const ageDays = Math.round(((vmDayAnchor().getTime() - new Date(firstSeen).getTime()) / 86400000) * 10) / 10
  return {
    id: cat.finding.id,
    checkId: c.id,
    cve: c.cve,
    title: c.title,
    family: c.family,
    severity: cat.severity,
    cvss: cat.cvss,
    vector: cat.vector,
    isPolicy: !c.cve,
    epss: c.epss,
    epssTrend: c.epssTrend,
    kev: c.kev,
    kevSince: c.kevSince,
    exploitMaturity: c.exploitMaturity,
    cwe: c.cwe,
    assetId: a.id, hostname: a.hostname, ip: a.ip, os: a.os, kind: a.kind, zone: a.zone,
    tier: a.tier, ownerTeam: a.ownerTeam, internetFacing: a.internetFacing, credential: a.credential,
    port: cat.finding.port, proto: cat.finding.proto,
    status: rf.status,
    assignedTo: rf.assignedTo,
    vpr: vprScore({ cvss: cat.cvss, epss: c.epss, kev: c.kev, exploitMaturity: c.exploitMaturity, internetFacing: a.internetFacing, tier: a.tier, ageDays, slaDays: cat.slaDays, status: rf.status }),
    slaDays: cat.slaDays,
    ageDays,
    dueInDays: Math.round((cat.slaDays - ageDays) * 10) / 10,
    firstSeen,
    lastSeen: cat.finding.lastSeen,
    resolvedAt: rf.status === 'Fixed' ? (rf.verifiedAt ?? cat.finding.resolvedAt) : undefined,
    verifiedAt: rf.verifiedAt,
    attempts: rf.attempts,
    verification: rf.status === 'Fix-Pending-Verification' ? 'pending' : rf.verifiedAt ? 'verified' : rf.attempts > 0 ? 'regressed' : 'none',
    campaign: c.campaign,
    solutionType: c.solutionType,
    credentialedOnly: cat.finding.credentialedOnly,
  }
}

// -------- scan simulation --------

function startVerificationScan(cat: VmCatalog): VmScanRun {
  const s = store()
  s.vm.scanSeq += 1
  const run: VmScanRun = {
    id: `SCN-2026-${String(s.vm.scanSeq).padStart(4, '0')}`,
    zone: cat.asset.zone,
    type: 'verification',
    status: 'running',
    targetAssets: [cat.asset.id],
    targetFindingId: cat.finding.id,
    startedAt: new Date().toISOString(),
    durationMs: scanDurationMs('verification', 1),
    newFindingIds: [],
    resolvedFindingIds: [],
  }
  s.vm.scans.unshift(run)
  persistScan(run)
  return run
}

function completeScanSync(run: VmScanRun, now: Date): void {
  const s = store()
  run.status = 'completed'
  run.completedAt = now.toISOString()
  if (run.type === 'verification' && run.targetFindingId) {
    const cat = buildFindings(now).find((c) => c.finding.id === run.targetFindingId)
    const ov = cat ? s.vm.findingState[run.targetFindingId] : undefined
    if (cat && ov && ov.status === 'Fix-Pending-Verification') {
      const outcome = verificationOutcome(cat.finding.id, cat.check.id, ov.attempts ?? 0, cat.check)
      const base = ov.activity ?? cat.finding.initial.activity
      if (outcome === 'verified') {
        ov.status = 'Fixed'
        ov.verifiedAt = now.toISOString()
        ov.activity = [...base, { at: now.toISOString(), by: 'system', text: `Verification scan ${run.id} confirmed the fix — the plugin no longer detects the vulnerable version. Finding closed as Fixed.` }]
        run.resolvedFindingIds = [run.targetFindingId]
        queueVmReward(15, 'vuln-verified')
        vmEvent('ok', `Verification scan ${run.id}: fix VERIFIED — ${cat.check.cve ?? cat.check.title} closed as Fixed. +15 XP`)
      } else {
        ov.status = 'Reopened'
        ov.attempts = (ov.attempts ?? 0) + 1
        ov.activity = [...base, { at: now.toISOString(), by: 'system', text: `Verification scan ${run.id} STILL DETECTS the vulnerable version — the fix did not take effect (was the service restarted? was the right component patched?). Finding reopened.` }]
        vmEvent('crit', `Verification scan ${run.id}: fix FAILED verification — ${cat.check.cve ?? cat.check.title} reopened`)
      }
      persistFinding(run.targetFindingId, ov)
    }
  } else {
    // zone scan — dormant findings on targeted assets become visible
    const discovered: string[] = []
    for (const cat of buildFindings(now)) {
      if (!cat.finding.dormant) continue
      if (!run.targetAssets.includes(cat.asset.id)) continue
      if (cat.finding.credentialedOnly && run.type !== 'credentialed') continue
      if (s.vm.findingState[cat.finding.id]?.discoveredAt) continue
      const ov = vmOverrideFor(cat)
      ov.status = 'Open'
      ov.discoveredAt = now.toISOString()
      ov.activity = [...(ov.activity ?? []), { at: now.toISOString(), by: 'system', text: `Discovered by ${run.type} scan ${run.id} (${VM_ZONES.find((z) => z.id === run.zone)?.name ?? run.zone}).` }]
      discovered.push(cat.finding.id)
      persistFinding(cat.finding.id, ov)
    }
    run.newFindingIds = discovered
    queueVmReward(5)
    vmEvent('ok', `Scan ${run.id} completed — ${discovered.length} new finding${discovered.length === 1 ? '' : 's'} discovered. +5 XP`)
    const zones = new Set(s.vm.scans.filter((r) => r.status === 'completed' && r.type !== 'verification').map((r) => r.zone))
    if (VM_ZONES.every((z) => zones.has(z.id))) queueVmReward(0, 'vuln-sweep')
  }
  persistScan(run)
}

/** Advance the simulated world on read: complete scans, expire risk acceptances. */
let vmTicking = false
export function vmTick(): void {
  const s = store()
  if (vmTicking) return
  vmTicking = true
  try {
    const now = new Date()
    for (const run of s.vm.scans) {
      if (run.status !== 'running') continue
      if (scanProgress(run, now) < 100) continue
      completeScanSync(run, now)
    }
    for (const cat of buildFindings(now)) {
      const ov = s.vm.findingState[cat.finding.id]
      const status = ov?.status ?? cat.finding.initial.status
      if (status !== 'Risk-Accepted') continue
      const exp = (ov?.risk ?? cat.finding.initial.risk)?.expiresAt
      if (exp && new Date(exp).getTime() <= now.getTime()) {
        const o = ov ?? vmOverrideFor(cat)
        o.status = 'Reopened'
        o.activity = [...(o.activity ?? cat.finding.initial.activity), { at: now.toISOString(), by: 'system', text: 'Risk acceptance EXPIRED — finding reopened automatically. The window bought time, not safety.' }]
        persistFinding(cat.finding.id, o)
        vmEvent('crit', `Risk acceptance expired — ${cat.check.cve ?? cat.check.title} on ${cat.asset.hostname} reopened`)
      }
    }
    // 2b) v203 — remediation-SLA breach automation (Tenable/Qualys parity):
    // an OPEN finding that outlived its severity window is escalated on the
    // record — an 'automation' activity entry + an owning-team page — instead
    // of silently growing a red number on the dashboard. The pure scan in
    // vuln-mgmt.ts is idempotent (the activity text is the marker), so this
    // holds across restarts. Toasts fire only for FRESH crossings, capped
    // at 3 per tick so a boot-time batch of ancient findings stays quiet.
    {
      const cats = buildFindings(now)
      const catById = new Map(cats.map((c) => [c.finding.id, c]))
      let breachToasts = 0
      for (const b of slaBreachDue(cats, s.vm.findingState, now)) {
        const cat = catById.get(b.findingId)!
        const o = s.vm.findingState[b.findingId] ?? vmOverrideFor(cat)
        o.activity = [...(o.activity ?? cat.finding.initial.activity), { at: now.toISOString(), by: 'automation', text: b.activityText }]
        persistFinding(b.findingId, o)
        if (b.fresh && breachToasts < 3) {
          breachToasts += 1
          vmEvent('crit', `SLA breach: ${b.label} on ${b.hostname} is ${b.ageDaysRounded}d old (target ${b.slaDays}d) — escalated to the remediation board`)
        }
      }
    }
    // 3) recovery — a finding awaiting verification whose scan vanished (server
    // restart mid-scan) gets its verification re-queued automatically
    const liveVerify = new Set(
      s.vm.scans.filter((r) => r.status === 'running' && r.type === 'verification' && r.targetFindingId).map((r) => r.targetFindingId!),
    )
    for (const cat of buildFindings(now)) {
      const ov = s.vm.findingState[cat.finding.id]
      if ((ov?.status ?? cat.finding.initial.status) !== 'Fix-Pending-Verification') continue
      if (liveVerify.has(cat.finding.id)) continue
      startVerificationScan(cat)
      vmEvent('info', `Recovered: verification re-scan re-queued for ${cat.check.cve ?? cat.check.title} on ${cat.asset.hostname} (the original scan was interrupted)`)
    }
  } finally {
    vmTicking = false
  }
}

/** Seed the scan history once (matches the story the findings tell). */
function seedScanHistory(): void {
  const s = store()
  if (s.vm.scansSeeded) return
  s.vm.scansSeeded = true
  const cats = buildFindings(vmDayAnchor())
  const mk = (id: string, zone: string, type: VmScanType, daysAgo: number): VmScanRun => {
    const targetAssets = VM_ASSETS.filter((a) => a.zone === zone).map((a) => a.id)
    const started = Date.now() - daysAgo * 86400000
    const dur = scanDurationMs(type, targetAssets.length)
    const newIds = cats.filter((c) => c.finding.initial.activity.some((x) => x.text.includes(id))).map((c) => c.finding.id)
    return {
      id, zone, type, status: 'completed', targetAssets,
      startedAt: new Date(started).toISOString(), durationMs: dur,
      completedAt: new Date(started + dur).toISOString(),
      newFindingIds: newIds, resolvedFindingIds: [],
    }
  }
  const runs = [
    mk('SCN-2026-0030', 'infra', 'discovery', 33),
    mk('SCN-2026-0033', 'core', 'discovery', 26),
    mk('SCN-2026-0037', 'devops', 'credentialed', 12),
    mk('SCN-2026-0041', 'external', 'discovery', 5),
  ]
  s.vm.scans = [...runs, ...s.vm.scans]
  for (const r of runs) persistScan(r)
}

// -------- VM actions --------

async function checkVmAchievements(): Promise<void> {
  const s = store()
  const assigned = Object.values(s.vm.findingState).filter((v) => v.assignedTo).length
  if (assigned >= 5) await unlock('vuln-triage')
  await persistProfile()
}

export async function vmAssign(findingId: string, team: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const cat = buildFindings(vmDayAnchor()).find((c) => c.finding.id === findingId)
  if (!cat) return { ok: false, message: 'Finding not found' }
  const ov = vmOverrideFor(cat)
  if (isResolved(ov.status ?? 'Open')) return { ok: false, kind: 'bad', message: 'This finding is closed — assignment no longer applies.' }
  ov.assignedTo = team
  if ((ov.status ?? 'Open') === 'Open') ov.status = 'Assigned'
  ov.activity = [...(ov.activity ?? []), { at: new Date().toISOString(), by: 'you', text: `Assigned to ${team}` }]
  persistFinding(findingId, ov)
  const rec = cat.asset.ownerTeam
  if (team === rec) {
    s.progress.xp += 5
    await checkVmAchievements()
    return { ok: true, kind: 'good', xpDelta: 5, progress: s.progress, message: `Assigned to ${team} — correct owner for ${cat.asset.hostname}. +5 XP` }
  }
  return { ok: true, kind: 'info', message: `Assigned to ${team}. Consider: ${cat.asset.hostname} (${cat.asset.kind}) is owned by ${rec}.` }
}

export async function vmSetStatus(findingId: string, status: VmStatus): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const cat = buildFindings(vmDayAnchor()).find((c) => c.finding.id === findingId)
  if (!cat) return { ok: false, message: 'Finding not found' }
  const ov = vmOverrideFor(cat)
  const cur = ov.status ?? 'Open'
  if (cur === status) return { ok: true, kind: 'info', message: `Already ${status}.` }
  if (isResolved(cur)) return { ok: false, kind: 'bad', message: 'This finding is closed — Fixed and False-Positive are terminal states.' }
  if (status === 'Risk-Accepted') return { ok: false, kind: 'bad', message: 'Risk acceptance needs a justification and an expiry — use the Risk-Accept dialog.' }
  if (status === 'False-Positive') return { ok: false, kind: 'bad', message: 'A false-positive claim needs evidence — use the False-Positive dialog.' }
  if (status === 'Fixed') return { ok: false, kind: 'bad', message: 'Fixed can only be set by a verification re-scan — mark the fix and let the scanner prove it.' }
  if (status === 'Reopened') return { ok: false, kind: 'bad', message: 'Reopened is set by the system — a failed verification or an expired risk acceptance.' }
  if (status === 'Remediating' && !ov.assignedTo) return { ok: false, kind: 'bad', message: 'Assign an owner first — remediation without an owner is how findings rot for 200 days.' }
  if (status === 'Fix-Pending-Verification') {
    if (cur !== 'Remediating') return { ok: false, kind: 'bad', message: 'Only findings in remediation can be submitted for verification.' }
    ov.status = 'Fix-Pending-Verification'
    ov.activity = [...(ov.activity ?? []), { at: new Date().toISOString(), by: 'you', text: 'Remediation performed — submitted for verification re-scan.' }]
    persistFinding(findingId, ov)
    const run = startVerificationScan(cat)
    return { ok: true, kind: 'good', message: `Fix submitted — verification scan ${run.id} is running (~${Math.round(run.durationMs / 1000)}s). The scanner decides, not the checkbox.` }
  }
  if (!(VM_TRANSITIONS[cur] ?? []).includes(status)) {
    return { ok: false, kind: 'bad', message: `Illegal lifecycle transition ${cur} → ${status}.` }
  }
  ov.status = status
  if (status === 'Open') ov.assignedTo = undefined
  ov.activity = [...(ov.activity ?? []), { at: new Date().toISOString(), by: 'you', text: `Status → ${status}` }]
  persistFinding(findingId, ov)
  return { ok: true, kind: 'info', message: `Status set to ${status}.` }
}

export async function vmNote(findingId: string, text: string): Promise<ActionResult> {
  await loadPersisted()
  const cat = buildFindings(vmDayAnchor()).find((c) => c.finding.id === findingId)
  if (!cat) return { ok: false, message: 'Finding not found' }
  const t = text.trim()
  if (!t) return { ok: false, message: 'Empty note.' }
  const ov = vmOverrideFor(cat)
  ov.activity = [...(ov.activity ?? []), { at: new Date().toISOString(), by: 'you', text: `Note: ${t.slice(0, 500)}` }]
  persistFinding(findingId, ov)
  return { ok: true, kind: 'info', message: 'Note added to the finding activity log.' }
}

export async function vmRiskAccept(findingId: string, justification: string, days: number, approver: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const cat = buildFindings(vmDayAnchor()).find((c) => c.finding.id === findingId)
  if (!cat) return { ok: false, message: 'Finding not found' }
  const ov = vmOverrideFor(cat)
  const cur = ov.status ?? 'Open'
  if (isResolved(cur)) return { ok: false, kind: 'bad', message: 'This finding is closed.' }
  if (cur === 'Fix-Pending-Verification') return { ok: false, kind: 'bad', message: 'A verification scan is in flight — let it finish.' }
  const j = justification.trim()
  if (j.length < 25) return { ok: false, kind: 'bad', message: 'A risk acceptance needs a real justification (25+ characters) — "we will fix it later" is not a decision.' }
  const d = Math.max(7, Math.min(365, Math.round(days)))
  const by = approver.trim() || 'SOC analyst'
  ov.status = 'Risk-Accepted'
  ov.risk = { by, justification: j, expiresAt: new Date(Date.now() + d * 86400000).toISOString() }
  ov.activity = [...(ov.activity ?? []), { at: new Date().toISOString(), by: 'you', text: `Risk accepted by ${by} for ${d} days: "${j}"` }]
  persistFinding(findingId, ov)
  s.progress.xp += 5
  await persistProfile() // v67: the +5 XP must survive a restart like every sibling reward path
  return { ok: true, kind: 'good', xpDelta: 5, progress: s.progress, message: `Risk accepted for ${d} days — it reopens automatically on expiry, so the debt stays visible. +5 XP` }
}

export async function vmFalsePositive(findingId: string, justification: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const cat = buildFindings(vmDayAnchor()).find((c) => c.finding.id === findingId)
  if (!cat) return { ok: false, message: 'Finding not found' }
  const ov = vmOverrideFor(cat)
  const cur = ov.status ?? 'Open'
  if (isResolved(cur)) return { ok: false, kind: 'bad', message: 'This finding is already closed.' }
  const j = justification.trim()
  if (j.length < 25) return { ok: false, kind: 'bad', message: 'A false positive needs evidence (25+ characters) — what did you verify? Package version? Compensating control?' }
  ov.status = 'False-Positive'
  ov.fp = j
  ov.activity = [...(ov.activity ?? []), { at: new Date().toISOString(), by: 'you', text: `Marked false positive: "${j}"` }]
  persistFinding(findingId, ov)
  s.progress.xp += 5
  await persistProfile() // v67: persist the XP like every sibling reward path
  return { ok: true, kind: 'good', xpDelta: 5, progress: s.progress, message: 'Marked false positive with evidence — the plugin owner should hear about this. +5 XP' }
}

export async function vmScanStart(zone: string, type: VmScanType): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const z = VM_ZONES.find((x) => x.id === zone)
  if (!z) return { ok: false, message: 'Unknown zone.' }
  if (type === 'verification') return { ok: false, kind: 'bad', message: 'Verification scans are launched from a finding, not the scan console.' }
  const targets = VM_ASSETS.filter((a) => a.zone === zone).map((a) => a.id)
  if (!targets.length) return { ok: false, message: 'Zone has no assets.' }
  if (s.vm.scans.filter((r) => r.status === 'running').length >= 2) {
    return { ok: false, kind: 'bad', message: 'Both healthy scan slots are busy — wait for a running scan to finish (scanner-03 is degraded and out of rotation).' }
  }
  s.vm.scanSeq += 1
  const run: VmScanRun = {
    id: `SCN-2026-${String(s.vm.scanSeq).padStart(4, '0')}`,
    zone, type, status: 'running', targetAssets: targets,
    startedAt: new Date().toISOString(), durationMs: scanDurationMs(type, targets.length),
    newFindingIds: [], resolvedFindingIds: [],
  }
  s.vm.scans.unshift(run)
  persistScan(run)
  return {
    ok: true, kind: 'info',
    message: `${type === 'credentialed' ? 'Credentialed' : 'Discovery'} scan ${run.id} started on ${z.name} — ${targets.length} assets, ~${Math.round(run.durationMs / 1000)}s.${type === 'discovery' ? ' Note: uncredentialed scans cannot see local/credentialed checks.' : ''}`,
  }
}

export async function vmScanCancel(scanId: string): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const run = s.vm.scans.find((r) => r.id === scanId)
  if (!run) return { ok: false, message: 'Scan not found.' }
  if (run.status !== 'running') return { ok: false, kind: 'bad', message: 'Scan already finished.' }
  run.status = 'cancelled'
  persistScan(run)
  return { ok: true, kind: 'info', message: `Scan ${run.id} cancelled.` }
}

// -------- VM state export / detail / CSV --------

export async function vmStateExport(): Promise<VmWireState> {
  await loadPersisted()
  seedScanHistory()
  vmTick()
  const s = store()
  const findings = vmRuntime().filter((f) => f.active).map(vmToWire)
  const metrics = computeVmMetrics(
    findings.map((f) => ({
      id: f.id, severity: f.severity, cvss: f.cvss, kev: !!f.kev, exploitMaturity: f.exploitMaturity,
      assetId: f.assetId, hostname: f.hostname, tier: f.tier, internetFacing: f.internetFacing,
      status: f.status, ageDays: f.ageDays, slaDays: f.slaDays, firstSeen: f.firstSeen,
      resolvedAt: f.resolvedAt, dormant: false, vpr: f.vpr,
    })),
    VM_ASSETS,
    s.vm.scans,
  )
  return {
    findings,
    assets: VM_ASSETS,
    zones: VM_ZONES,
    scanners: VM_SCANNERS,
    scans: [...s.vm.scans].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1)).slice(0, 30),
    metrics,
    teams: VM_TEAMS,
    events: s.vm.events.slice(-15),
  }
}

export interface VmFindingDetail extends VmFindingWire {
  description: string
  solution: string
  solutionType: string
  references: string[]
  pluginOutput: string[]
  activity: VmActivity[]
  risk?: { by: string; justification: string; expiresAt: string }
  fp?: string
  recommendedTeam: string
  vectorChips?: Array<{ code: string; label: string }>
  transitions: VmStatus[]
}

export async function getVmFindingDetail(id: string): Promise<VmFindingDetail | null> {
  await loadPersisted()
  vmTick()
  const rf = vmRuntime().find((f) => f.cat.finding.id === id)
  if (!rf || !rf.active) return null
  const { cat } = rf
  const c = cat.check
  return {
    ...vmToWire(rf),
    description: c.description,
    solution: c.solution,
    solutionType: c.solutionType,
    references: c.references,
    pluginOutput: c.pluginOutput.map((l) =>
      l.replace(/\{host\}/g, cat.asset.hostname).replace(/\{ip\}/g, cat.asset.ip).replace(/\{port\}/g, cat.finding.port),
    ),
    activity: rf.activity,
    risk: rf.risk,
    fp: rf.fp,
    recommendedTeam: cat.asset.ownerTeam,
    vectorChips: cat.vector ? cvssVectorChips(cat.vector) : undefined,
    transitions: VM_TRANSITIONS[rf.status] ?? [],
  }
}

export async function vmExportCsv(): Promise<string> {
  const st = await vmStateExport()
  const esc = (v: unknown) => {
    const t = String(v ?? '')
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  const header = ['id', 'cve', 'title', 'severity', 'cvss', 'epss_pct', 'kev', 'exploit_maturity', 'asset', 'ip', 'tier', 'owner_team', 'zone', 'exposure', 'port', 'status', 'assigned_to', 'vpr', 'sla_days', 'age_days', 'due_in_days', 'first_seen', 'last_seen', 'resolved_at']
  const rows = st.findings.map((f) => [
    f.id, f.cve ?? '', f.title, f.severity, f.cvss, f.epss ?? '', f.kev ? 'KEV' : '', f.exploitMaturity ?? '',
    f.hostname, f.ip, f.tier, f.ownerTeam, f.zone, f.internetFacing ? 'internet' : 'internal', `${f.port}/${f.proto}`,
    f.status, f.assignedTo ?? '', f.vpr, f.slaDays, f.ageDays, f.dueInDays, f.firstSeen, f.lastSeen, f.resolvedAt ?? '',
  ])
  return [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n')
}

// ---------------- academy ----------------
export async function completeLesson(lessonId: string, actor?: Actor | null): Promise<ActionResult> {
  // v213 (MULTIUSER): signed-in learners complete lessons in their own namespace.
  if (actor) return completeLessonForUser(actor, lessonId)
  await loadPersisted()
  const s = store()
  if (s.progress.lessonsDone.includes(lessonId)) return { ok: true, kind: 'info', message: 'Lesson already completed.' }
  // v54: completion is earned, not clicked — the server-graded knowledge
  // check must be passed before a lesson banks (Academy 2.0 rule: lesson =
  // read AND checkpoint ≥70%). XP comes from the graded check itself
  // (completeQuiz), never from the click.
  const kc = s.progress.quizScores[lessonKcKey(lessonId)] ?? 0
  if (kc < Math.ceil(LESSON_KC_QUESTIONS * QUIZ_PASS_PCT)) {
    return { ok: false, kind: 'bad', message: `Checkpoint not passed yet (${kc}/${LESSON_KC_QUESTIONS}) — pass the knowledge check to complete this lesson.` }
  }
  s.progress.lessonsDone.push(lessonId)
  await db.lessonProgress.create({ data: { id: lessonId } }).catch(() => {})
  await checkScholarAchievements()
  await checkPathGraduate()
  await persistProfile()
  return { ok: true, kind: 'good', message: 'Lesson verified — checkpoint passed.' }
}

export async function completeQuiz(moduleId: string, score: number, total: number, xpPerCorrect = 6, actor?: Actor | null): Promise<ActionResult> {
  // v213 (MULTIUSER): a signed-in learner's quiz/exam score banks to THEIR
  // namespace — best-score + improvement-only XP + achievement checks all
  // read the user's own rows. The shared singleton store is not touched.
  if (actor) {
    const r = await recordQuizForUser(actor, moduleId, score, total, xpPerCorrect)
    return { ok: r.ok, kind: r.kind, message: r.message, xpDelta: r.xpDelta }
  }
  await loadPersisted()
  const s = store()
  // v75: background shift window — training work arms it too
  armShiftOnWork(s)
  const prior = s.progress.quizScores[moduleId]
  const exam = moduleId.startsWith('exam:') ? examById(moduleId.slice(5)) : undefined
  const per = exam?.xpPerCorrect ?? xpPerCorrect
  if (prior != null && prior >= score) {
    return { ok: true, kind: 'info', message: `Scored ${score}/${total} — your best remains ${prior}/${total}.` }
  }
  s.progress.quizScores[moduleId] = score
  // only the improvement over the previous best pays XP
  const xp = (score - (prior ?? 0)) * per
  if (xp > 0) s.progress.xp += xp
  await db.lessonProgress.upsert({
    where: { id: `${moduleId}:quiz` },
    create: { id: `${moduleId}:quiz`, quizScore: score },
    update: { quizScore: score },
  }).catch(() => {})
  await checkScholarAchievements()
  await checkPathGraduate()
  await persistProfile()
  const perfect = score === total
  const noun = moduleId.startsWith('exam:') ? 'Exam' : moduleId.startsWith('rewind:') ? 'Module assessment' : moduleId.startsWith('lab:') ? 'Hands-on lab' : 'Knowledge check'
  return { ok: true, kind: perfect ? 'achievement' : 'good', xpDelta: xp, message: `${noun} scored ${score}/${total}.${xp > 0 ? ` +${xp} XP` : ''}${perfect ? ' — perfect run!' : ''}` }
}

/** Legacy → Academy 2.0 module-id migration (rewind-assessment scores).
 *  Only modules whose lesson set carried over with a clear majority. */
const LEGACY_MODULE_MAP: Record<string, string> = {
  'l1-m1': 'soc101-m1', 'l1-m2': 'soc101-m2', 'l1-m3': 'soc101-m4',
  'l1-m4': 'soc101-m6', 'l1-m5': 'soc101-m7',
  'l2-m1': 'soc201-m2', 'l2-m2': 'soc201-m7', 'l2-m3': 'soc201-m5', 'l2-m4': 'soc201-m9',
  'l3-m1': 'soc301-m3', 'l3-m2': 'soc301-m4', 'l3-m3': 'soc301-m8', 'l3-m4': 'soc301-m6',
  'net-m1': 'net401-m1', 'net-m2': 'net401-m2', 'net-m3': 'net401-m3',
  'net-m4': 'net401-m8', 'net-m5': 'net401-m2', 'net-m6': 'net401-m6',
}

/**
 * Hands-on lab completion (Academy 2.0). Called by the training engine when a
 * scenario launched from an Academy module preset finishes. Score is the 0-100
 * percentage; pass mark 70 (LAB_PASS_PCT). Best score kept, improvement pays XP.
 */
export async function completeLab(moduleId: string, pct: number): Promise<ActionResult> {
  const key = `lab:${moduleId}`
  return completeQuiz(key, pct, 100, 0.2)
}

/** v180: task-room progress — which inline knowledge-check questions are
 *  credited for a lesson (from the persisted per-question scores) plus the
 *  classic lesson-KC best score. Read-only; the task-room POST route pays
 *  the credits through completeQuiz itself. */
export async function taskRoomProgress(lessonId: string, actor?: Actor | null): Promise<{ credited: boolean[]; kcScore: number }> {
  const { creditedQuestions } = await import('./academy-taskroom')
  // v213 (MULTIUSER): signed-in learners read their OWN credit state.
  if (actor) {
    const slice = await academySliceOf(actor)
    const credited = creditedQuestions(slice.quizScores, lessonId)
    const kcScore = slice.quizScores[`lesson:${lessonId}`] ?? 0
    return { credited, kcScore }
  }
  await loadPersisted()
  const scores = store().progress.quizScores
  const credited = creditedQuestions(scores, lessonId)
  const kcScore = scores[`lesson:${lessonId}`] ?? 0
  return { credited, kcScore }
}

/** v122: platform metrics snapshot (GET /api/soc/metrics) — a read-only
 *  scrape of the FULL server store (not the 100-alert wire diet): queue
 *  composition by status/severity/tier/difficulty, active chains, open
 *  incidents. Counts only — no secrets, no grading material. */
export async function storeMetrics(): Promise<PlatformMetricsData['store']> {
  await loadPersisted()
  const s = store()
  const alerts = Array.from(s.alerts.values())
  const byStatus: Record<string, number> = {}
  const bySeverity: Record<string, number> = {}
  const byTier: Record<string, number> = {}
  const byDifficulty: Record<string, number> = {}
  const chains = new Set<string>()
  let incidentsOpen = 0
  for (const a of alerts) {
    byStatus[a.status ?? 'New'] = (byStatus[a.status ?? 'New'] ?? 0) + 1
    bySeverity[a.severity] = (bySeverity[a.severity] ?? 0) + 1
    if (a.chainId) chains.add(a.chainId)
    for (const lvl of a.levels ?? []) byTier[lvl] = (byTier[lvl] ?? 0) + 1
    if (a.difficulty) byDifficulty[a.difficulty] = (byDifficulty[a.difficulty] ?? 0) + 1
  }
  for (const inc of s.incidents ?? []) if (inc.status !== 'Closed') incidentsOpen += 1
  return {
    alertsTotal: alerts.length,
    byStatus,
    bySeverity,
    byTier,
    byDifficulty,
    chainsActive: chains.size,
    incidentsOpen,
  }
}

/** Academy 2.0 course completion: every module (lessons + KCs + assessment +
 *  lab) complete, capstone passed, final exam passed → per-course certificate
 *  achievement + 'path-graduate' when the FIRST course completes. */
async function checkPathGraduate(): Promise<void> {
  const s = store()
  const p = { lessonsDone: s.progress.lessonsDone, quizScores: s.progress.quizScores }
  for (const track of ACADEMY_TRACKS) {
    const extras = trackExtras(track.code)
    if (!extras) continue
    const modulesOk = extras.modules.every((m) => {
      const lessonsOk = m.lessonIds.every((id) => s.progress.lessonsDone.includes(id)
        && (s.progress.quizScores[lessonKcKey(id)] ?? 0) >= Math.ceil(LESSON_KC_QUESTIONS * QUIZ_PASS_PCT))
      const assessOk = (s.progress.quizScores[rewindKey(m.id)] ?? 0) >= Math.ceil(REWIND_QUESTIONS * QUIZ_PASS_PCT)
      const labOk = (s.progress.quizScores[`lab:${m.id}`] ?? 0) >= 70
      return lessonsOk && assessOk && labOk
    })
    if (!modulesOk) continue
    // v71: exam-only capstones (no lab, e.g. NET-401) complete through the
    // exam itself; lab capstones read the case-normalized key plus the
    // legacy uppercase spelling so historical scores still count.
    const capstoneHasLab = !!extras.capstone?.lab
    if (capstoneHasLab) {
      const capScore = Math.max(
        s.progress.quizScores[capstoneKey(track.code)] ?? 0,
        s.progress.quizScores[`lab:${track.code}-capstone`] ?? 0,
      )
      if (capScore < 70) continue
    }
    const exam = track.examId ? examById(track.examId) : undefined
    const examOk = exam ? isExamPassed(exam, s.progress.quizScores[examKey(exam)]) : false
    if (!examOk) continue
    // course certificate achievement (one per course — v71: all seven)
    const certAch: Record<string, string> = {
      'SOC-101': 'cert-soc-foundations', 'SOC-201': 'cert-soc-investigation',
      'SOC-301': 'cert-threat-hunting', 'NET-401': 'cert-network-monitoring',
      'CLOUD-401': 'cert-cloud-identity', 'DET-401': 'cert-detection-engineering',
      'CTI-401': 'cert-threat-intelligence',
    }
    const achId = certAch[track.code]
    if (achId) await unlock(achId)
    await unlock('path-graduate')
  }
}

async function checkScholarAchievements(): Promise<void> {
  const s = store()
  // v54: scholar ranks count VERIFIED lessons (checkpoint passed), not clicks
  const lessonsDone = s.progress.lessonsDone.filter(
    (id) => (s.progress.quizScores[lessonKcKey(id)] ?? 0) >= Math.ceil(LESSON_KC_QUESTIONS * QUIZ_PASS_PCT),
  ).length
  if (lessonsDone >= 1) await unlock('scholar-1')
  if (lessonsDone >= 10) await unlock('scholar-10')
  // v71: every exam in the program awards its scholar achievement — the
  // three tier gates and the four advanced certifications, equal footing.
  const examAch: Record<string, string> = {
    easy: 'scholar-l1', medium: 'scholar-l2', hard: 'scholar-l3',
    wire: 'scholar-net', cloud: 'scholar-cloud', det: 'scholar-det', cti: 'scholar-cti',
  }
  for (const exam of SOC_EXAMS) {
    if (isExamPassed(exam, s.progress.quizScores[examKey(exam)])) {
      await unlock(examAch[exam.id])
    }
  }
  const allPassed = SOC_EXAMS
    .every((e) => isExamPassed(e, s.progress.quizScores[examKey(e)]))
  if (allPassed) await unlock('scholar-all')
}

// ---------------- shift ----------------
/** v43 — auto-arm: the shift window opens itself the moment the analyst
 *  actually works. Off-shift triage always counted toward XP and global
 *  stats, but the handover card and the AAR window only see work done
 *  inside a shift — so instead of requiring the START SHIFT button to be
 *  found first, the first classification opens the window. The engine's
 *  alert stream was never gated on this state (it runs continuously), so
 *  nothing about the queue changes — only the reporting window is armed.
 *  Pure + exported for tests; the manual start/end controls remain fully
 *  functional (start from minute zero, end for the handover + achievement). */
/** v75 — arm the background shift window on ANY analyst work action
 *  (escalation, containment, incident work, notes, labs). Thin wrapper over
 *  autoArmShift that stamps the heartbeat too; returns true if it opened. */
function armShiftOnWork(s: SocStore, nowIso?: string): boolean {
  const opened = autoArmShift(s.shift, nowIso ?? new Date().toISOString())
  markAnalystActivity(s)
  return opened
}

export function autoArmShift(s: ShiftState, now: string): boolean {
  if (s.active) return false
  s.active = true
  s.startedAt = now
  delete s.endedAt
  s.triageDuringShift = 0
  s.correctDuringShift = 0
  return true
}

export async function shiftAction(action: 'start' | 'end'): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  // v75 — the manual shift controls are retired. The shift window is a
  // background construct now: it arms itself on the analyst's first work
  // action (autoArmShift) and closes itself after 15 idle minutes
  // (autoCloseShiftIfIdle via the touchLiveState heartbeat). The action
  // stays routable (older clients, the terminal, the API) but no longer
  // changes the lifecycle — it only reports the current window.
  const win = s.shift.active
    ? `Shift window active since ${s.shift.startedAt ? new Date(s.shift.startedAt).toLocaleTimeString([], { hour12: false }) : '—'} — it closes itself after 15 idle minutes.`
    : 'No shift window open — your next triage opens one automatically. Nothing to press: work logs itself.'
  return { ok: true, kind: 'info', message: win }
}

export async function setGuidedMode(enabled: boolean): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  s.progress.guidedMode = enabled
  await persistProfile()
  // v200: ship the updated progress in the action outcome so the client's
  // act() patches guidedMode IMMEDIATELY — before this, the switch only
  // took effect on the next /state poll (up to 10s of "OFF still teaching"
  // lag on every module).
  return { ok: true, kind: 'info', progress: s.progress, message: enabled ? 'Guided mode ON — every module teaches: how it works + how to investigate.' : 'Guided mode OFF — exam conditions. Trust your methodology.' }
}

/** v26 — set / clear the analyst's goal role (Career roadmaps). The choice is
 *  persisted in the profile so the next-action engine and roadmap anchors
 *  survive reloads, and every "do this next" hint now serves the goal. */
export async function setTargetTrack(trackId: string | null): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  if (trackId) {
    const { CAREER_TRACKS } = await import('@/lib/soc/career-paths')
    if (!CAREER_TRACKS.some((t) => t.id === trackId)) return { ok: false, message: 'Unknown career track' }
  }
  s.progress.targetTrack = trackId
  await persistProfile()
  if (!trackId) return { ok: true, kind: 'info', message: 'Goal role cleared — the roadmap ranks every track again.' }
  const track = (await import('@/lib/soc/career-paths')).CAREER_TRACKS.find((t) => t.id === trackId)
  return { ok: true, kind: 'good', message: `Goal role set: ${track?.name ?? trackId}. "Do this next" and the curriculum order now serve this track.` }
}

// ---------------- v17 threat hunt (TaHiTI) ----------------

const HUNT_XP: Record<HuntOutcome, number> = { tp: 20, gap: 12, bp: 8 }

/**
 * v25 — candidate adoption. The hunt UI surfaces leads from THREE sources:
 * the preset matcher (candidates at start), pivot results, and custom-query
 * hits. Only the first was cached at hunt start — so when the rolling pool
 * (250–300, engine ingesting continuously) evicted a pivot hit or custom
 * hit before the analyst triaged it, the finding died with "Alert not found
 * in the pool and not a candidate of this hunt". Every lead the UI shows is
 * now adopted into the session's candidate cache at the moment it surfaces
 * (and, as a second net, at triage time), so it stays triageable and
 * pivotable for the whole hunt — exactly how SIEM pivot data outlives raw
 * events rolling off the hot index.
 */
function adoptHuntCandidate(hunt: HuntSession, a: PlatformAlert, reason: string): void {
  if (hunt.candidates.some((c) => c.alertId === a.id)) return
  const raw = a.rawLog ?? ''
  hunt.candidates.push({
    alertId: a.id, title: a.title, type: a.type, severity: a.severity, source: a.source,
    attackId: a.mitreId, createdAt: a.createdAt, reason,
    hostname: a.hostname, username: a.username, chainId: a.chainId, srcIP: a.srcIP,
    rawLog: raw.length > 260 ? `${raw.slice(0, 260)}…` : raw,
  })
}

export async function huntAction(body:
  | { type: 'start'; hypothesisId: string }
  | { type: 'finding'; huntId: string; alertId: string; call: HuntCall; note: string }
  | { type: 'close'; huntId: string; conclusion: string; outcome: HuntOutcome }
  | { type: 'abandon'; huntId: string }
  | { type: 'query'; huntId: string; qIdx: number }
  | { type: 'pivot'; huntId: string; alertId: string; kind: import('@/lib/soc/hunt').HuntEntityKind }
  | { type: 'pivot-value'; huntId: string; kind: import('@/lib/soc/hunt').HuntEntityKind; value: string }
  | { type: 'note'; huntId: string; text: string }
  | { type: 'custom-query'; huntId: string; q: string }
  | { type: 'consider-alternative'; huntId: string; hypothesisId: string }
): Promise<ActionResult> {
  await loadPersisted()
  const s = store()
  const huntMod = await import('@/lib/soc/hunt')
  const { HUNT_HYPOTHESES } = huntMod
  for (const sess of s.hunt.sessions) huntMod.normalizeHuntSession(sess)

  if (body.type === 'start') {
    if (s.hunt.sessions.some((h) => h.status === 'active')) return { ok: false, message: 'A hunt is already active — close or abandon it first.' }
    const hyp = HUNT_HYPOTHESES.find((h) => h.id === body.hypothesisId)
    if (!hyp) return { ok: false, message: 'Unknown hypothesis' }
    const session = startHuntSession(s.hunt, hyp, [...s.alerts.values()])
    touchLiveState()
    return {
      ok: true, kind: 'good',
      message: `Hunt ${session.id} started — ${session.candidates.length} candidate(s) surfaced from the live pool. Run the query plan, pivot entities, triage each lead, then close with a documented outcome.`,
      hunt: session,
    }
  }

  const hunt = s.hunt.sessions.find((h) => h.id === body.huntId)
  if (!hunt) return { ok: false, message: 'Hunt not found' }

  if (body.type === 'finding') {
    if (hunt.status !== 'active') return { ok: false, message: 'Hunt is closed' }
    const alert = s.alerts.get(body.alertId)
    // v23: the pool is a rolling window — a candidate can age out mid-hunt.
    // The candidate's cached title keeps the finding (and the report) readable.
    const cand = hunt.candidates.find((c) => c.alertId === body.alertId)
    // v25: second adoption net — a lead triaged while still in the pool is
    // cached here so its call, note and pivot data survive later age-out.
    if (alert && !cand) adoptHuntCandidate(hunt, alert, 'adopted lead — triaged from a pivot or custom-query hit outside the preset candidate list')
    if (!alert && !cand) return { ok: false, kind: 'bad', message: 'This lead rolled off the live pool and was never cached in this hunt — re-run the query or pivot that surfaced it, then triage. (Real SOCs hit the same wall when raw events roll off the hot index; pivot data is what survives.)' }
    const f: HuntFinding = {
      alertId: body.alertId,
      title: alert?.title ?? cand?.title ?? body.alertId,
      call: body.call,
      note: body.note.trim().slice(0, 400),
      at: new Date().toISOString(),
    }
    hunt.findings = [...hunt.findings.filter((x) => x.alertId !== body.alertId), f]
    if (!hunt.steps.some((st) => st.kind === 'triage' && st.label.includes(body.alertId))) {
      hunt.steps.push({ at: f.at, kind: 'triage', label: `triaged ${body.alertId} → ${body.call}` })
    }
    touchLiveState()
    return { ok: true, kind: 'info', message: `Candidate marked ${body.call}${f.note ? ' with notes' : ''}.`, hunt }
  }

  if (body.type === 'query') {
    if (hunt.status !== 'active') return { ok: false, message: 'Hunt is closed' }
    const result = huntMod.runHuntQuery(hunt.hypothesisId, body.qIdx, [...s.alerts.values()])
    if (!result) return { ok: false, message: 'Unknown query step for this hypothesis' }
    if (!hunt.queriesRun.includes(body.qIdx)) hunt.queriesRun.push(body.qIdx)
    hunt.steps.push({ at: new Date().toISOString(), kind: 'query', label: `ran query step ${(body.qIdx + 1)} — ${result.rows.length} row(s), ${result.matched} match(es) in pool` })
    touchLiveState()
    return { ok: true, kind: 'info', message: `Query ${(body.qIdx + 1)} executed against the live pool.`, hunt, result }
  }

  if (body.type === 'pivot' || body.type === 'pivot-value') {
    if (hunt.status !== 'active') return { ok: false, message: 'Hunt is closed' }
    const kind = body.kind
    let value = body.type === 'pivot-value' ? body.value : ''
    if (body.type === 'pivot') {
      const alert = s.alerts.get(body.alertId)
      if (alert) {
        const v = huntMod.huntEntityValue(alert, kind)
        if (!v) return { ok: false, message: `No ${kind} entity on ${alert.id} to pivot on` }
        value = v
      } else {
        // v23: aged-out candidate — pivot from the candidate's cached entity
        // snapshot instead of failing. Real SIEMs keep pivot data for the
        // investigation window even after raw events roll off the hot index.
        const cand = hunt.candidates.find((c) => c.alertId === body.alertId)
        if (!cand) return { ok: false, message: 'Alert not found in the pool and not a candidate of this hunt' }
        const v = huntMod.candidateEntityValue(cand, kind)
        if (!v) return { ok: false, message: `No ${kind} entity cached on ${cand.alertId} to pivot on` }
        value = v
      }
    }
    const matches = huntMod.pivotHunt(kind, value, [...s.alerts.values()], body.type === 'pivot' ? body.alertId : undefined)
    // v25: adopt every pivot hit into the session cache — the UI invites
    // triaging these inline, so they must survive pool rollover.
    for (const m of matches) {
      const a = s.alerts.get(m.alertId)
      if (a) adoptHuntCandidate(hunt, a, `pivot lead — shares ${kind} ${value}`)
    }
    if (!hunt.pivots.some((p) => p.key === `${kind}:${value}`)) {
      hunt.pivots.push({ key: `${kind}:${value}`, kind, at: new Date().toISOString() })
    }
    hunt.steps.push({ at: new Date().toISOString(), kind: 'pivot', label: `pivoted on ${kind} ${value} — ${matches.length} related alert(s)` })
    touchLiveState()
    return { ok: true, kind: 'info', message: `Pivot on ${kind} ${value}: ${matches.length} related alert(s).`, hunt, matches, pivotKey: `${kind}:${value}`, pivotValue: value }
  }

  if (body.type === 'note') {
    if (hunt.status !== 'active') return { ok: false, message: 'Hunt is closed' }
    const text = body.text.trim().slice(0, 400)
    if (!text) return { ok: false, message: 'Note is empty' }
    hunt.steps.push({ at: new Date().toISOString(), kind: 'note', label: text })
    touchLiveState()
    return { ok: true, kind: 'info', message: 'Note added to the hunt journal.', hunt }
  }

  // v22 — the hunter's own query against the live pool. Senior hunting is
  // writing your own queries, not only running the preset plan.
  if (body.type === 'custom-query') {
    if (hunt.status !== 'active') return { ok: false, message: 'Hunt is closed' }
    const q = body.q.trim().slice(0, 200)
    if (q.length < 3) return { ok: false, message: 'Query too short — try type:c2-beacon host:WEB-01 sev:high,critical or free text.' }
    const result = huntMod.runCustomHuntQuery(q, [...s.alerts.values()], hunt.hypothesisId)
    // v25: adopt the custom query's top hits (the ones the UI renders for
    // inline triage) so triaging them never dies on pool rollover.
    for (const c of result.candidates.slice(0, 6)) {
      const a = s.alerts.get(c.alertId)
      if (a) adoptHuntCandidate(hunt, a, `custom query hit — “${q}”`)
    }
    hunt.customQueries = (hunt.customQueries ?? 0) + 1
    hunt.steps.push({ at: new Date().toISOString(), kind: 'query', label: `custom query “${q}” — ${result.matched} hit(s), aggregated by ${result.dim}` })
    touchLiveState()
    return { ok: true, kind: 'info', message: `Custom query executed — ${result.matched} alert(s) matched out of ${result.scanned}.`, hunt, custom: result }
  }

  // v22 — PEAK discipline: record that an alternative explanation was considered
  if (body.type === 'consider-alternative') {
    if (hunt.status !== 'active') return { ok: false, message: 'Hunt is closed' }
    const alt = HUNT_HYPOTHESES.find((h) => h.id === body.hypothesisId)
    if (!alt) return { ok: false, message: 'Unknown alternative hypothesis' }
    if (alt.id === hunt.hypothesisId) return { ok: false, message: 'That is the hypothesis under test — pick a different one to consider.' }
    hunt.alternativesConsidered ??= []
    if (!hunt.alternativesConsidered.includes(alt.id)) hunt.alternativesConsidered.push(alt.id)
    hunt.steps.push({ at: new Date().toISOString(), kind: 'note', label: `considered alternative explanation: ${alt.title}` })
    touchLiveState()
    return { ok: true, kind: 'info', message: `Alternative noted in the journal: “${alt.title}”. Ruling alternatives in or out is what makes the conclusion defensible.`, hunt }
  }

  if (body.type === 'abandon') {
    hunt.status = 'abandoned'
    hunt.closedAt = new Date().toISOString()
    touchLiveState()
    return { ok: true, kind: 'info', message: `Hunt ${hunt.id} abandoned — nothing graded. Hypotheses can be revisited any time.` }
  }

  // close — with investigation gating: a hunt report is only credible when
  // the work behind it is visible (triaged candidates, consistent outcome).
  if (hunt.status !== 'active') return { ok: false, message: 'Hunt is already closed' }
  const triaged = hunt.findings.length
  const minTriage = Math.min(3, hunt.candidates.length)
  if (triaged < minTriage) return { ok: false, kind: 'bad', message: `Triage at least ${minTriage} candidate${minTriage === 1 ? '' : 's'} before closing (${triaged}/${minTriage} done) — a hunt report without triage is a guess, not a finding.` }
  const susp = hunt.findings.filter((f) => f.call === 'suspicious').length
  const unc = hunt.findings.filter((f) => f.call === 'uncertain').length
  if (body.outcome === 'tp' && susp === 0) return { ok: false, kind: 'bad', message: 'Cannot close as TRUE POSITIVE with zero suspicious findings — mark the malicious candidates suspicious first (or close as gap/benign).' }
  if (body.outcome === 'bp' && susp > 0) return { ok: false, kind: 'bad', message: `Cannot close as BENIGN PROVEN with ${susp} suspicious finding(s) — re-triage them as benign with a note, or close as TP/gap.` }
  if (body.outcome === 'gap' && (susp > 0 || unc === 0)) return { ok: false, kind: 'bad', message: 'A detection gap needs at least one UNCERTAIN lead and no confirmed suspicious findings — uncertainty you cannot rule out IS the gap.' }
  if (body.conclusion.trim().length < 30) return { ok: false, kind: 'bad', message: 'A hunt report needs a 30+ char conclusion — state what the hunt found, what it ruled out and any detection gap.' }
  // v170: EXECUTION BINDING — a TRUE POSITIVE close is only credible when
  // the planned query work was actually run. Unexecuted plan + TP verdict
  // = a conclusion with no investigation behind it.
  {
    const hyp = HUNT_HYPOTHESES.find((h) => h.id === hunt.hypothesisId)
    const planned = hyp?.queryPlan.length ?? 0
    const run = hunt.queriesRun.length
    if (body.outcome === 'tp' && planned > 0 && run < planned) {
      return { ok: false, kind: 'bad', message: `Execution binding: you closed TRUE POSITIVE with ${run}/${planned} planned queries run. Run the query plan (or write custom queries) before concluding — a TP verdict needs the work behind it.` }
    }
  }
  hunt.status = 'closed'
  hunt.closedAt = new Date().toISOString()
  hunt.conclusion = body.conclusion.trim()
  hunt.outcome = body.outcome
  // XP rewards the work, not just the verdict: base + triage/query/pivot quality bonus
  const bonus = Math.min(10, Math.max(0, triaged - minTriage) * 2)
    + Math.min(8, hunt.queriesRun.length * 2 + hunt.pivots.length + (hunt.customQueries ?? 0) * 2 + (hunt.alternativesConsidered?.length ?? 0))
  const xp = (HUNT_XP[body.outcome] ?? 8) + bonus
  s.progress.xp += xp
  touchLiveState()
  await persistProfile()
  const outcomeLine = body.outcome === 'tp'
    ? 'TRUE POSITIVE hunt — escalate the suspicious findings to a case (hunt-escalate) and hand the IOCs to detection engineering.'
    : body.outcome === 'gap'
      ? 'Detection gap documented — write the candidate rule from this hunt in the detection-engineering backlog.'
      : 'Benign proven — the hypothesis is answered for now; archive the baseline you validated.'
  return {
    ok: true, kind: 'good', xpDelta: xp,
    message: `Hunt ${hunt.id} closed (+${xp} XP incl. +${bonus} investigation quality). ${outcomeLine}`,
    hunt,
  }
}

export async function huntState(): Promise<{
  hypotheses: Array<import('@/lib/soc/hunt').HuntHypothesis>
  sessions: HuntSession[]
  active: HuntSession | null
  poolSize: number
  /** v23: the server's live pool ids — the client wire is dieted to the newest
   *  100 alerts, so the client cannot tell "aged out" from "not wired" on its
   *  own. The hunt UI uses this to badge aged-out candidates accurately. */
  poolIds: string[]
}> {
  await loadPersisted()
  const s = store()
  const huntMod = await import('@/lib/soc/hunt')
  for (const sess of s.hunt.sessions) huntMod.normalizeHuntSession(sess)
  return {
    hypotheses: huntMod.HUNT_HYPOTHESES,
    sessions: s.hunt.sessions,
    active: s.hunt.sessions.find((h) => h.status === 'active') ?? null,
    poolSize: s.alerts.size,
    poolIds: [...s.alerts.keys()],
  }
}

// ---------------- state export ----------------
export interface FullState {
  alerts: PlatformAlert[]
  incidents: Incident[]
  metrics: Metrics
  metricsHistory: MetricSample[]
  progress: Progress
  shift: ShiftState
  vm: VmWireState
  playbooks: Array<{ id: string; steps: PlaybookStep[] }>
  levels: typeof import('@/lib/soc/academy').LEVELS
  /** v60 P1.1: catalogue metadata served server-side so client components
   *  never bundle (or see) the template catalogue with its ground truths */
  catalogue: CatalogueSummary
}

// Full alert detail (evidence blob included) — served on demand by
// /api/soc/alert/[id] when the analyst opens the alert in triage.
export async function getAlertById(id: string): Promise<PlatformAlert | null> {
  await loadPersisted()
  const s = store()
  const a = s.alerts.get(id)
  // v13: hidden verdict fields are stripped until the analyst classifies
  return a ? redactAlert(a) : null
}

// v13 training-engine accessors — raw (server-side) alert access without the
// redaction wrapper: the training grader legitimately needs the ground truth.
export function getAlertRaw(id: string): PlatformAlert | null {
  return store().alerts.get(id) ?? null
}
export function getAlertsByChain(chainId: string): PlatformAlert[] {
  const s = store()
  return s.alertOrder.map((id) => s.alerts.get(id)!).filter((x) => x && x.chainId === chainId)
}

// Threat-intelligence pivot — light scan of the live alert pool for any alert
// that mentions the looked-up indicator (used by /api/soc/intel/lookup).
// Deliberately NOT getFullState(): that ships ~100 alerts + metrics to the wire.
export interface IntelAlertMatch { id: string; title: string; severity: Severity; createdAt: string }

const INTEL_SEV_RANK: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3, Info: 4 }

export async function findIntelMatches(value: string): Promise<IntelAlertMatch[]> {
  await loadPersisted()
  const q = value.trim().toLowerCase()
  if (!q) return []
  const out: IntelAlertMatch[] = []
  for (const a of store().alerts.values()) {
    const hay = `${a.srcIP ?? ''} ${a.dstIP ?? ''} ${a.hostname ?? ''} ${a.username ?? ''} ${a.rawLog ?? ''}`.toLowerCase()
    if (hay.includes(q)) out.push({ id: a.id, title: a.title, severity: a.severity, createdAt: a.createdAt })
  }
  return out
    .sort((x, y) => (INTEL_SEV_RANK[x.severity] ?? 9) - (INTEL_SEV_RANK[y.severity] ?? 9) || (x.createdAt < y.createdAt ? 1 : -1))
    .slice(0, 6)
}

// v13 — training rewards: XP (level-multiplied) + achievements on completion
export async function grantTrainingRewards(xp: number, pct: number, level: string): Promise<string[]> {
  await loadPersisted()
  const s = store()
  s.progress.xp += Math.max(0, xp)
  const news: string[] = []
  const first = await unlock('first-scenario'); if (first) news.push(first)
  if (pct >= 85) { const t = await unlock('scenario-ace'); if (t) news.push(t) }
  if (level === 'L3' && pct >= 65) { const t = await unlock('scenario-l3'); if (t) news.push(t) }
  await persistProfile()
  return news
}

export async function getFullState(): Promise<FullState> {
  await loadPersisted()
  const s = store()
  // Wire diet: ship the newest 100 alerts WITHOUT the heavy `evidence` blob
  // (logs / attack timeline / correlation / checklist — ~70% of the payload).
  // Full detail is fetched on demand from /api/soc/alert/[id] on open.
  // Keeps the bootstrap payload small so the app connects fast on slow links.
  const alerts = s.alertOrder
    .slice(0, 100)
    .map((id) => {
      const a = s.alerts.get(id)
      // v13: strip the evidence blob (wire diet) AND the hidden grading truth.
      // v215: the A1 investigation packet rides the DETAIL fetch only
      // (openAlert → /api/soc/alert/[id]) — the queue list stays lean
      // (100 rows × ~1.5 KB of packet prose would double the poll payload).
      return a ? redactAlert({ ...a, evidence: undefined, packet: undefined }) : null
    })
    .filter(Boolean) as PlatformAlert[]
  sampleMetrics() // v17: 60s-throttled estate sample — the client polls state, so this is our metrics clock
  const { LEVELS } = await import('@/lib/soc/academy')
  return {
    alerts,
    incidents: s.incidents,
    metrics: computeMetrics(),
    metricsHistory: s.metricHistory.slice(-288),
    progress: s.progress,
    shift: s.shift,
    vm: await vmStateExport(),
    playbooks: await getPlaybooks(),
    levels: LEVELS,
    catalogue: catalogueSummary(),
  }
}

/**
 * v215 BATCH 1 (A6) — the Triage control bar's "New Shift Queue" button.
 * A shift change = a fresh queue: every UNCLASSIFIED alert leaves the
 * visible queue (classified history, incidents, XP and grading records
 * all stay — they are the learner's record, not the queue's), the SLA
 * clocks restart with the new queue (the client clock floor rides the
 * session), and the shift counters advance so AAR reads the new window.
 */
export function newShiftQueue(): ActionResult {
  const s = store()
  const dropped: string[] = []
  for (const id of s.alertOrder) {
    const a = s.alerts.get(id)
    if (a && !a.classification && !a.chainId) {
      s.alerts.delete(id)
      dropped.push(id)
    }
  }
  s.alertOrder = s.alertOrder.filter((id) => s.alerts.has(id))
  touchLiveState()
  return {
    ok: true,
    message: `New shift queue — ${dropped.length} unclassified alert${dropped.length === 1 ? '' : 's'} cleared. Classified history, incidents and XP are kept; fresh alerts land with the next feed tick.`,
    kind: 'info',
    metrics: computeMetrics(),
  }
}

export async function resetProgress(): Promise<ActionResult> {
  const s = store()
  try {
    await Promise.all([
      db.analystProfile.deleteMany({ where: { id: 'singleton' } }),
      db.achievement.deleteMany({ where: { NOT: { id: { startsWith: 'user:' } } } }),
      db.lessonProgress.deleteMany({ where: { NOT: { id: { startsWith: 'user:' } } } }),
      db.playbookStep.deleteMany(),
      db.vulnAssignment.deleteMany(),
      db.scanRun.deleteMany(),
      db.shiftSnapshot.deleteMany(),
    ])
  } catch (e) {
    console.error('[soc-store] reset failed', e)
  }
  s.progress = {
    xp: 0, totalTriages: 0, correctTriages: 0, escalations: 0, incidentsClosed: 0,
    playbooksUsed: 0, shiftCount: 0, guidedMode: true, streak: 0, bestStreak: 0,
    achievements: [], lessonsDone: [], quizScores: {}, targetTrack: null,
  }
  s.vm = freshVmState()
  s.playbookStepState = {}
  s.playbookRuns = {}
  s.metricHistory = []
  s.lastSampleMs = 0
  s.hunt = { sessions: [], seq: 0 }
  // full fresh shift: clear live operational state too (engine re-fills the queue immediately)
  s.alerts.clear()
  s.alertOrder = []
  s.incidents = []
  incidentSeq = 0
  return { ok: true, kind: 'info', message: 'Full reset — career cleared, queue fresh. The engine is already generating new alerts.' }
}

export { VM_TEAMS }
