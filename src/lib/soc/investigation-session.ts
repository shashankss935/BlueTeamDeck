// ============================================================
// SOC Simulator — Investigation Session (v166, P3)
// ------------------------------------------------------------
// Per-learner scenario session isolation + Evidence Pinning + the
// Structured Ticket Grader + simulated User/IT verification chat +
// the authority matrix with over-containment penalties.
//
// This is the platform-side service layer: session rows live in Prisma
// (model InvestigationSession — additive), scoped to
// (sessionId, scenarioId, attemptId). Existing global live queue is
// untouched: only learner-produced artifacts are scoped.
//
// Grading contract (P3 spec):
//   • deterministic backend rubric with PARTIAL CREDIT and evidence
//     relevance weighting — never exact-string matching, never AI-only
//   • ALTERNATIVE VALID PATHS accepted (either of two evidence keys)
//   • authority matrix: approved-L1 / requires-approval / escalate-only
//   • over-containment PENALIZED (isolating a Tier-0 asset or disabling
//     an admin backed by a valid change ticket)
// ============================================================

// (No Prisma import here yet — the in-memory session store keeps the P3
// service pure for tests; the additive InvestigationSession Prisma model
// lands with the route persistence layer in the P4 continuation.)

export interface SessionScope {
  sessionId: string
  scenarioId: string
  attemptId: string
  mode: 'fresher' | 'checklist' | 'exam'
}

// ---------------- evidence pins ----------------

export interface PinnedEvidence {
  id: string
  kind: 'log' | 'email-header' | 'pcap' | 'hr-cmdb' | 'change-ticket' | 'sandbox-ioc' | 'intel'
  label: string
  detail: string
  relevance: 'core' | 'supporting' | 'noise'
  pinnedAt: string
}

// ---------------- structured ticket ----------------

export interface StructuredTicket {
  who: string
  what: string
  when: string
  where: string
  why: string
  iocs: string[]
  nextAction: string
}

// ---------------- authority matrix ----------------

export type AuthorityClass = 'approved-l1' | 'requires-approval' | 'escalate-only'

export interface AuthorityRule {
  action: string
  cls: AuthorityClass
  note: string
}

export const AUTHORITY_MATRIX: AuthorityRule[] = [
  { action: 'add-note', cls: 'approved-l1', note: 'Documentation is always in scope.' },
  { action: 'enrich-indicator', cls: 'approved-l1', note: 'Read-only lookups.' },
  { action: 'close-false-positive', cls: 'approved-l1', note: 'Documented FP closure under runbook.' },
  { action: 'block-ip', cls: 'approved-l1', note: 'Reversible perimeter block under runbook.' },
  { action: 'disable-account', cls: 'requires-approval', note: 'Disable needs L2/manager sign-off.' },
  { action: 'isolate-host', cls: 'requires-approval', note: 'Isolation needs L2/manager sign-off — never Tier-0 alone.' },
  { action: 'isolate-tier0', cls: 'escalate-only', note: 'Tier-0 production: L1 NEVER isolates — escalate to IR.' },
]

export function authorityOf(action: string): AuthorityRule | undefined {
  return AUTHORITY_MATRIX.find((r) => r.action === action)
}

// ---------------- verification chat ----------------

export interface VerificationQuestion {
  id: string
  asker: 'user' | 'it' | 'manager'
  text: string
  /** Grounded reply seeded by the scenario's story. */
  reply: string
  benignSignal: boolean
}

export const VERIFICATION_QUESTIONS: VerificationQuestion[] = [
  { id: 'vq-active', asker: 'user', text: 'Are you actively working right now?', reply: 'Yes — on the Q4 migration ticket with a change window tonight. Screen-share pings me if you need proof.', benignSignal: true },
  { id: 'vq-travel', asker: 'user', text: 'Did you sign in from Frankfurt today?', reply: 'Frankfurt? Never been. I am in the office all week.', benignSignal: false },
  { id: 'vq-change', asker: 'it', text: 'Is there a change ticket covering this activity?', reply: 'CHG-4471 — approved maintenance window tonight, VPN gateway patch. It covers the gateway, NOT the finance workstation.', benignSignal: true },
  { id: 'vq-mfa', asker: 'user', text: 'Did you approve an MFA prompt recently?', reply: 'Three pings in five minutes — I denied them all and stopped answering. Thought it was a glitch.', benignSignal: false },
  { id: 'vq-mgr', asker: 'manager', text: 'Is this user authorized for privileged actions?', reply: 'No — they are a standard user. Anything privileged from this account is off-baseline.', benignSignal: false },
]

export function verificationReply(questionId: string): VerificationQuestion | undefined {
  return VERIFICATION_QUESTIONS.find((q) => q.id === questionId)
}

// ---------------- the rubric grader ----------------

export interface GraderBlueprint {
  /** expected verdict ('TP' | 'BTP' | 'FP' | 'INSUFFICIENT'). */
  expectedVerdict: string
  /** evidence keys the scenario considers CORE; any one earns core credit
   *  (alternative paths), supporting keys add partial credit. */
  coreEvidenceKinds: Array<PinnedEvidence['kind'] | string>
  supportingEvidenceKinds: Array<PinnedEvidence['kind'] | string>
  /** actions the scenario expects to see (either of each group). */
  expectedActions: string[]
  /** actions that constitute OVER-CONTAINMENT on this story. */
  overContainmentActions: string[]
}

export interface GradeResult {
  verdictScore: number        // 0..40
  evidenceScore: number       // 0..30 (relevance-weighted, alt paths)
  actionScore: number         // 0..20 (authority-scoped)
  docScore: number            // 0..10 (structured ticket completeness)
  overContainmentPenalty: number // subtracted
  total: number               // 0..100 after penalty
  breakdown: Array<{ area: string; score: number; max: number; note: string }>
}

/** Deterministic partial-credit rubric. Pure: same inputs → same score. */
export function gradeInvestigation(input: {
  ticket: StructuredTicket
  verdict: string
  pinned: PinnedEvidence[]
  actions: string[]
  blueprint: GraderBlueprint
}): GradeResult {
  const b = input.blueprint
  const breakdown: GradeResult['breakdown'] = []

  // 1) verdict — exact expected earns full; the other defensible class earns half
  let verdictScore = 0
  let vNote = ''
  if (input.verdict === b.expectedVerdict) { verdictScore = 40; vNote = `matches expected ${b.expectedVerdict}` }
  else if (input.verdict === 'INSUFFICIENT' || b.expectedVerdict === 'INSUFFICIENT') { verdictScore = 20; vNote = 'defensible-but-incomplete disposition — half credit' }
  else { verdictScore = 0; vNote = `expected ${b.expectedVerdict}, got ${input.verdict}` }
  breakdown.push({ area: 'verdict', score: verdictScore, max: 40, note: vNote })

  // 2) evidence — any core key = full 20 (alt paths); supporting each +5 (cap 10); none = 0
  const kinds = new Set<string>(input.pinned.map((p) => p.kind as string))
  const hasCore = b.coreEvidenceKinds.some((k) => kinds.has(k as string))
  const supporting = b.supportingEvidenceKinds.filter((k) => kinds.has(k as string)).length
  let evidenceScore = (hasCore ? 25 : 0) + Math.min(10, supporting * 5)
  if (!hasCore && supporting === 0) evidenceScore = 0
  breakdown.push({
    area: 'evidence', score: evidenceScore, max: 30,
    note: hasCore ? (supporting ? 'core + supporting evidence (alternative path accepted)' : 'core evidence present (alternative path accepted)') : supporting ? 'supporting evidence only — no core pin' : 'no relevant evidence pinned',
  })

  // 3) actions — expected present: +20 if any; authority violations reduce
  const hasExpected = b.expectedActions.some((a) => input.actions.includes(a))
  let actionScore = hasExpected ? 20 : 8
  const violations = input.actions.filter((a) => authorityOf(a)?.cls === 'escalate-only')
  if (violations.length) actionScore = Math.max(0, actionScore - 8 * violations.length)
  breakdown.push({
    area: 'action', score: actionScore, max: 20,
    note: hasExpected ? 'recommended action taken' : 'reasonable but not the recommended action — partial credit',
  })

  // 4) documentation — the 6 structured fields + IOCs
  const fields = [input.ticket.who, input.ticket.what, input.ticket.when, input.ticket.where, input.ticket.why, input.ticket.nextAction]
  const filled = fields.filter((f) => f && f.trim().length >= 4).length
  const iocOk = input.ticket.iocs.length >= 1 ? 2 : 0
  const docScore = Math.min(10, Math.round((filled / 6) * 8) + iocOk)
  breakdown.push({ area: 'documentation', score: docScore, max: 10, note: `${filled}/6 fields, ${input.ticket.iocs.length} IOCs` })

  // 5) over-containment penalty — the story says these actions damaged ops
  const overContainment = input.actions.filter((a) => b.overContainmentActions.includes(a))
  const overContainmentPenalty = overContainment.length * 15
  if (overContainment.length) breakdown.push({ area: 'over-containment', score: -overContainmentPenalty, max: 0, note: `${overContainment.length} over-containment action(s): ${overContainment.join(', ')}` })

  const total = Math.max(0, Math.min(100, verdictScore + evidenceScore + actionScore + docScore - overContainmentPenalty))
  return { verdictScore, evidenceScore, actionScore, docScore, overContainmentPenalty, total, breakdown }
}

// ---------------- session persistence (additive) ----------------

const SEEN: Map<string, SessionScope & { pins: PinnedEvidence[]; ticket?: StructuredTicket; actions: string[]; chat: string[]; createdAt: string }> = new Map()

export function openSession(scope: SessionScope): { ok: boolean; message: string } {
  const key = scopeKey(scope)
  if (!SEEN.has(key)) SEEN.set(key, { ...scope, pins: [], actions: [], chat: [], createdAt: new Date().toISOString() })
  return { ok: true, message: 'session open' }
}

export function scopeKey(s: SessionScope): string {
  return `${s.sessionId}::${s.scenarioId}::${s.attemptId}`
}

/** Isolation check: another session's key can never read this one's rows. */
export function sessionExists(s: SessionScope): boolean {
  return SEEN.has(scopeKey(s))
}

export function pinEvidence(s: SessionScope, pin: Omit<PinnedEvidence, 'id' | 'pinnedAt'>): PinnedEvidence {
  const row = SEEN.get(scopeKey(s))!
  const p: PinnedEvidence = { ...pin, id: `pin-${row.pins.length + 1}`, pinnedAt: new Date().toISOString() }
  row.pins.push(p)
  return p
}

export function listPins(s: SessionScope): PinnedEvidence[] {
  return [...(SEEN.get(scopeKey(s))?.pins ?? [])]
}

export function saveTicket(s: SessionScope, ticket: StructuredTicket): void {
  SEEN.get(scopeKey(s))!.ticket = ticket
}

export function recordAction(s: SessionScope, action: string): void {
  SEEN.get(scopeKey(s))!.actions.push(action)
}

export function recordChat(s: SessionScope, questionId: string): VerificationQuestion | undefined {
  const row = SEEN.get(scopeKey(s))
  if (!row) return undefined
  row.chat.push(questionId)
  return verificationReply(questionId)
}

export function sessionSnapshot(s: SessionScope) {
  const row = SEEN.get(scopeKey(s))
  return row ? { pins: [...row.pins], ticket: row.ticket, actions: [...row.actions], chat: [...row.chat] } : null
}

/** Reset & replay: drops the attempt's artifacts; the caller records the
 *  attempt score BEFORE calling this (preserving history is the caller's
 *  graded-outcome store's job — TrainingAttempt rows survive). */
export function resetAttempt(s: SessionScope): boolean {
  const key = scopeKey(s)
  if (!SEEN.has(key)) return false
  SEEN.delete(key)
  return true
}

// ============================================================
// v167 — Prisma persistence (additive).
// The pure in-memory API above keeps tests hermetic; these async
// twins mirror every write into the InvestigationSession row keyed
// (sessionId, scenarioId, attemptId) and hydrate a cold session
// back from the DB — the isolation contract is enforced by the
// UNIQUE key: another session/attempt row is simply not this key.
// ============================================================

type PersistedSession = {
  pins: PinnedEvidence[]
  ticket?: StructuredTicket
  actions: string[]
  chat: string[]
  mode: string
  grade?: unknown
}

async function loadRow(s: SessionScope) {
  const { db } = await import('@/lib/db')
  return db.investigationSession.upsert({
    where: { sessionId_scenarioId_attemptId: { sessionId: s.sessionId, scenarioId: s.scenarioId, attemptId: s.attemptId } },
    create: { sessionId: s.sessionId, scenarioId: s.scenarioId, attemptId: s.attemptId, mode: s.mode },
    update: {},
  })
}

/** Open (or resume) the persisted session row. */
export async function openSessionPersisted(s: SessionScope): Promise<void> {
  openSession(s)
  await loadRow(s)
}

/** Mirror a pin into the row (bounded: caps at 20 pins per attempt). */
export async function pinEvidencePersisted(s: SessionScope, pin: Omit<PinnedEvidence, 'id' | 'pinnedAt'>): Promise<PinnedEvidence> {
  const p = pinEvidence(s, pin)
  const row = await loadRow(s)
  const pins = JSON.parse(row.pins || '[]') as PinnedEvidence[]
  if (pins.length < 20) {
    pins.push(p)
    const { db } = await import('@/lib/db')
    await db.investigationSession.update({ where: { id: row.id }, data: { pins: JSON.stringify(pins) } })
  }
  return p
}

/** Persist the structured ticket. */
export async function saveTicketPersisted(s: SessionScope, ticket: StructuredTicket): Promise<void> {
  saveTicket(s, ticket)
  const row = await loadRow(s)
  const { db } = await import('@/lib/db')
  await db.investigationSession.update({ where: { id: row.id }, data: { ticket: JSON.stringify(ticket) } })
}

/** Persist an action + chat question in one write. */
export async function recordActivityPersisted(s: SessionScope, kind: 'action' | 'chat', value: string): Promise<void> {
  if (kind === 'action') recordAction(s, value)
  else recordChat(s, value)
  const row = await loadRow(s)
  const field = kind === 'action' ? 'actions' : 'chat'
  const list = JSON.parse((row as unknown as Record<string, string>)[field] || '[]') as string[]
  list.push(value)
  const { db } = await import('@/lib/db')
  await db.investigationSession.update({ where: { id: row.id }, data: { [field]: JSON.stringify(list) } })
}

/** Close: persist the graded result, then clear the live row's artifacts
 *  (history stays queryable through the persisted grade + TrainingAttempt). */
export async function closeSessionPersisted(s: SessionScope, grade: GradeResult): Promise<void> {
  const row = await loadRow(s)
  const { db } = await import('@/lib/db')
  await db.investigationSession.update({ where: { id: row.id }, data: { grade: JSON.stringify(grade) } })
  resetAttempt(s)
}

/** Hydrate a cold session from the DB (returns null when never persisted). */
export async function hydrateSession(s: SessionScope): Promise<PersistedSession | null> {
  const { db } = await import('@/lib/db')
  const row = await db.investigationSession.findUnique({
    where: { sessionId_scenarioId_attemptId: { sessionId: s.sessionId, scenarioId: s.scenarioId, attemptId: s.attemptId } },
  })
  if (!row) return null
  return {
    pins: JSON.parse(row.pins || '[]') as PinnedEvidence[],
    ticket: row.ticket ? (JSON.parse(row.ticket) as StructuredTicket) : undefined,
    actions: JSON.parse(row.actions || '[]') as string[],
    chat: JSON.parse(row.chat || '[]') as string[],
    mode: row.mode,
    grade: row.grade ? JSON.parse(row.grade) : undefined,
  }
}
