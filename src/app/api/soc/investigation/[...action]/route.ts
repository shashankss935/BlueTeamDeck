// ============================================================
// v61 Phase 2 — investigation server-side store + API routes helper.
// Persists cases, blueprints, SimEvents, evidence, actions, scores.
// Grading data never reaches a browser: the result projection emits
// only earned/max/kind + public notes.
//
// v63.2 (review round 2):
//   - CASE OWNERSHIP: open() issues a signed analyst token; every
//     case-scoped action verifies it against Case.analyst (403 for
//     other learners; admin bypass). Identity = HMAC token, see
//     access.ts.
//   - ONE-SHOT VERDICT: verdict may be submitted exactly once; the
//     result projection withholds the recorded verdict until closed;
//     hints never expose stage truth; replay stays closed-case-only.
//   - CONTAINMENT API (Phase 3): propose/authorize/execute/verify via
//     the pure lifecycle; a VERIFIED containment emits
//     containment:applied to the live engine socket, which cancels
//     pending chain steps (closed loop, end to end).
// ============================================================
import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { db } from '@/lib/db'
import {
  scenarioFor, deriveBlueprint, deriveWorld, queryWorld, coverageOf,
  collectEvidence, tierCan, validateHandoff, gradeVerdict, gradeLink,
  hintLadder, type Tier,
} from '@/lib/soc/investigation'
import { advanceContainment, type ContainmentAction } from '@/lib/soc/investigation/advanced'
import { runKql } from '@/lib/soc/investigation/kql'
import { recoveryChecklist, gradeRecovery } from '@/lib/soc/shared/campaign-plan'
import { buildCaseReport, type ReportAnalystInput, type ReportCaseState } from '@/lib/soc/investigation-report'
// v211.1: platform guard — per-IP throttle (60/min: case actions at human
// pace; the scenario-count cap inside stays) + 256 KiB body cap. The old
// code tolerated an empty/unreadable body ({}) for bodyless actions — the
// guard preserves that: an empty body passes through as {}.
import { guard } from '@/lib/soc/request-guard'
import {
  canOpenAt, effectiveTier, tierAfterHandoff, replayAllowed,
  issueAnalystToken, ownsCase, verdictWritable,
  type SessionRole,
} from '@/lib/soc/investigation/access'

export const dynamic = 'force-dynamic'

/** Minimal identity for the investigation routes: same env-configured
 *  admin token as the engine (P1.2); everyone else is an analyst whose
 *  identity is the SIGNED TOKEN issued at open (v63.2) — the tier
 *  header remains a downgrade-only request (v61.1). */
function tokenEq(a: string | null, b: string | undefined): boolean {
  if (!a || !b) return false
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

function callerRole(req: NextRequest): { role: SessionRole; requestedTier: Tier | 'case'; analystToken: string | null } {
  const role: SessionRole = tokenEq(req.headers.get('x-soc-admin-token'), process.env.SOC_ADMIN_TOKEN) ? 'admin' : 'analyst'
  const tierHeader = req.headers.get('x-soc-tier')
  // v63.2: ABSENT header = act at the case tier (the normal path);
  // an explicit header can only DOWNGRADE against the case row
  // (see effectiveTier — elevation is impossible either way).
  const requestedTier: Tier | 'case' = tierHeader === 'L1' || tierHeader === 'L2' || tierHeader === 'L3' ? tierHeader : 'case'
  const analystToken = req.headers.get('x-soc-analyst-token')
  return { role, requestedTier, analystToken }
}

/** Resolve the acting tier AND enforce ownership for a case-scoped
 *  action. Admin bypasses ownership (instructional review); an analyst
 *  must present the token issued at open — another learner's token or
 *  a guessed case id gets 403. */
async function authorizeCaseAction(
  caseId: string,
  role: SessionRole,
  requestedTier: Tier | 'case',
  analystToken: string | null,
): Promise<{ tier: Tier; row: { id: string; analyst: string; tier: string; status: string; verdict: string | null; scenarioKey: string } } | { error: string; status: number }> {
  const row = await db.case.findUnique({
    where: { id: caseId },
    select: { id: true, analyst: true, tier: true, status: true, verdict: true, scenarioKey: true },
  })
  if (!row) return { error: 'case not found', status: 404 }
  if (role !== 'admin' && !ownsCase(analystToken, row.analyst, row.id)) {
    return { error: 'not your case', status: 403 }
  }
  // 'case' (no header) => the case tier; an explicit tier can only downgrade
  const effective = requestedTier === 'case'
    ? (row.tier as Tier) // no header: act at the case tier
    : effectiveTier(row.tier as Tier, requestedTier, role)
  return { tier: effective, row }
}

// ---------------- case open ----------------

async function openCase(scenarioKey: string, seed: number, tier: Tier, analyst: string) {
  const sc = scenarioFor(scenarioKey)
  if (!sc) return { error: 'unknown scenario', status: 400 }
  const bp = deriveBlueprint(scenarioKey, seed)
  const world = deriveWorld(scenarioKey, seed)
  if (!bp || !world) return { error: 'scenario derivation failed', status: 500 }

  // blueprint: immutable, one per (scenarioKey, seed)
  let bpRow = await db.scenarioBlueprint.findFirst({ where: { scenarioKey, seed } })
  if (!bpRow) {
    // v67: bound blueprint creation — every unique seed minted a blueprint
    // plus a full SimEvent world with no quota (DB-growth DoS)
    const bpCount = await db.scenarioBlueprint.count({ where: { scenarioKey } })
    if (bpCount >= 500) {
      return { error: 'too many scenarios materialized for this key — reopen an existing case seed', status: 429 }
    }
    bpRow = await db.scenarioBlueprint.create({
      data: { scenarioKey, seed, payload: JSON.stringify(bp) },
    })
    // materialize the SimEvent world once per blueprint
    const t0 = Date.now()
    await db.simEvent.createMany({
      data: world.map((e) => ({
        scenarioKey, seed, blueprintId: bpRow!.id,
        ts: new Date(t0 + e.tsOffsetSec * 1000),
        source: e.source,
        host: e.host ?? null,
        user: e.user ?? null,
        ip: e.ip ?? null,
        fields: JSON.stringify({ ...e.fields, __isDecoy: e.isDecoy, __stage: e.stage ?? null, __key: e.key }),
        isDecoy: e.isDecoy,
      })),
    })
  }
  const row = await db.case.create({
    data: { scenarioKey, blueprintId: bpRow.id, analyst, tier },
  })
  // v63.2: the ownership token — the caller presents it on every
  // subsequent case action; it cannot be minted for someone else's case
  const analystToken = issueAnalystToken(analyst, row.id)
  // v70: the open response carries stage keys (hint ladder) so a page
  // refresh keeps the full workspace — caseMeta no longer depends on
  // client-only state that a reload wipes
  return { caseId: row.id, analystToken, scenario: { key: sc.key, label: sc.label, difficulty: sc.difficulty, stageCount: sc.stages.length, stageKeys: sc.stages.map((st) => st.key) } }
}

// ---------------- query the world ----------------

async function runQuery(caseId: string, opts: Record<string, unknown>) {
  const row = await db.case.findUnique({ where: { id: caseId } })
  if (!row) return { error: 'case not found', status: 404 }
  const bpRow = await db.scenarioBlueprint.findUnique({ where: { id: row.blueprintId } })
  if (!bpRow) return { error: 'blueprint missing', status: 500 }
  const bp = JSON.parse(bpRow.payload)
  const events = await db.simEvent.findMany({
    where: { blueprintId: bpRow.id, ...(typeof opts.source === 'string' ? { source: opts.source } : {}) },
    orderBy: { ts: 'asc' },
    take: 2000,
  })
  // map DB rows back to the pure-world shape the query layer expects
  const world = events.map((e) => {
    const f = JSON.parse(e.fields)
    return {
      key: f.__key, tsOffsetSec: Math.round((e.ts.getTime() - Date.now()) / 1000),
      source: e.source, host: e.host ?? undefined, user: e.user ?? undefined, ip: e.ip ?? undefined,
      fields: f, isDecoy: e.isDecoy, stage: f.__stage ?? undefined,
    }
  })
  const q = queryWorld(world, opts as never, bp.coverage)
  if (!q.ok) return { error: q.error, status: 400 }
  // never leak decoy flags or stage keys to the client
  const rows = q.rows.map((r) => ({
    id: r.id, ts: r.tsOffsetSec, source: r.source, host: r.host, user: r.user, ip: r.ip,
    fields: Object.fromEntries(Object.entries(r.fields).filter(([k]) => !k.startsWith('__'))),
  }))
  return { result: { ...q, rows } }
}

// ---------------- evidence collect ----------------

async function collect(caseId: string, tier: Tier, body: Record<string, unknown>) {
  const row = await db.case.findUnique({ where: { id: caseId } })
  if (!row) return { error: 'case not found', status: 404 }
  if (!tierCan(tier, 'evidence-collect')) return { error: `tier ${tier} may not collect evidence`, status: 403 }
  const q = await runQuery(caseId, (body.query as Record<string, unknown>) ?? {})
  if ('error' in q) return q
  const rows = (q.result?.rows ?? []).slice(0, 50)
  const evidence = collectEvidence({
    caseId, label: String(body.label ?? 'evidence'), source: String((body.query as Record<string, unknown>)?.source ?? 'all'),
    query: JSON.stringify(body.query ?? {}), rows, tier,
    classification: String(body.classification ?? 'internal'),
    confidence: String(body.confidence ?? 'medium'),
  })
  await db.evidenceItem.create({
    data: {
      id: evidence.id, caseId, label: evidence.label, source: evidence.source,
      query: evidence.query, eventIds: JSON.stringify(evidence.eventIds),
      collectedBy: tier, integrityHash: evidence.integrityHash,
      classification: evidence.classification, confidence: evidence.confidence,
      custody: JSON.stringify(evidence.custody),
    },
  })
  return { evidenceId: evidence.id, events: rows.length }
}

// ---------------- actions ----------------

const ACTION_TOOLS: Record<string, Parameters<typeof tierCan>[1]> = {
  'isolate-host': 'isolate-host', 'block-ip': 'block-ip', 'reset-account': 'reset-account',
}

async function recordAction(caseId: string, tier: Tier, body: Record<string, unknown>) {
  const kind = String(body.kind ?? '')
  const tool = ACTION_TOOLS[kind]
  if (!tool) return { error: 'unknown action kind', status: 400 }
  if (!tierCan(tier, tool)) return { error: `tier ${tier} may not run ${kind}`, status: 403 }
  const row = await db.actionRecord.create({
    data: { caseId, kind, target: String(body.target ?? ''), status: 'proposed', note: String(body.note ?? '') },
  })
  return { actionId: row.id, status: row.status }
}

// ---------------- containment lifecycle (v63.2, Phase 3 API) ----------------

const CONTAINMENT_TOOLS: Record<string, Parameters<typeof tierCan>[1]> = {
  'isolate-host': 'isolate-host', 'block-ip': 'block-ip', 'reset-account': 'reset-account', 'disable-account': 'reset-account',
}

async function containmentAction(caseId: string, tier: Tier, body: Record<string, unknown>) {
  const kind = String(body.kind ?? '') as 'isolate-host' | 'block-ip' | 'reset-account' | 'disable-account'
  const tool = CONTAINMENT_TOOLS[kind]
  if (!tool) return { error: 'unknown containment kind', status: 400 }
  if (!tierCan(tier, tool)) return { error: `tier ${tier} may not run ${kind}`, status: 403 }
  const assetClass = String(body.assetClass ?? 'workstation') as 'workstation' | 'server' | 'domain-controller' | 'cloud-account' | 'network-edge'

  // resolve the target against the case world BEFORE writing: an
  // analyst may only contain entities that exist in their own case
  const q = await runQuery(caseId, {})
  if ('error' in q) return q
  const known = (q.result?.rows ?? []).some((r) => r.host === body.target || r.ip === body.target)
  if (!known) return { error: 'target not present in this case', status: 400 }

  let action: ContainmentAction = {
    id: `cont-${caseId.slice(-8)}-${Date.now().toString(36)}`,
    kind, target: String(body.target ?? ''), status: 'proposed',
    assetClass,
  }
  await db.actionRecord.create({
    data: { id: action.id, caseId, kind, target: action.target, status: 'proposed', note: `containment lifecycle; assetClass=${assetClass}` },
  })

  // a single call may carry a command list: ['authorize','execute','verify']
  // each transition goes through the PURE lifecycle with its approver
  // gates (DC/edge need L3 authorization; verification needs L2+).
  // friendly command names -> lifecycle statuses (advanceContainment's
  // order: proposed → authorized → executed-simulated → verified)
  const CMD: Record<string, string> = { authorize: 'authorized', 'execute-simulated': 'executed-simulated', execute: 'executed-simulated', verify: 'verified' }
  const commands = (Array.isArray(body.commands) ? body.commands : ['authorize', 'execute-simulated', 'verify']).map((c) => CMD[String(c)] ?? String(c))
  const user = String(body.user ?? 'analyst')
  for (const cmd of commands) {
    const r = advanceContainment(action, cmd as never, { tier, user })
    if (!r.ok) return { error: `transition ${action.status} → ${cmd} rejected`, errors: r.errors, status: 422 }
    action = r.action
    if (cmd !== 'proposed') {
      await db.actionRecord.update({
        where: { id: action.id },
        data: { status: action.status },
      })
    }
  }

  // VERIFIED containment with a live-engine effect: emit the closed-loop
  // event so the running engine cancels pending chain steps. The engine
  // enforces its own RBAC (instructor/admin ticket) — the platform
  // forwards with its engine secret; a learner without that authority
  // gets the lifecycle recorded but the engine refuses (and that is
  // the correct behavior: unverified or unauthorized containment must
  // never stop the adversary simulation).
  let engineResult: { forwarded: boolean; cancelled?: number; adversaryAdapted?: boolean; error?: string } = { forwarded: false }
  if (action.status === 'verified' && (kind === 'isolate-host' || kind === 'block-ip')) {
    engineResult = await forwardContainmentToEngine(kind, action.target)
  }
  return { action, engineResult }
}

/** Forward a VERIFIED containment to the live engine's closed loop.
 *  Uses the platform->engine client if configured; degrades to a no-op
 *  with forwarded:false when the engine is not reachable (the lifecycle
 *  record stands; the engine cancellation is a live-training effect). */
async function forwardContainmentToEngine(kind: 'isolate-host' | 'block-ip', target: string): Promise<{ forwarded: boolean; cancelled?: number; adversaryAdapted?: boolean; error?: string }> {
  try {
    const { forwardContainment } = await import('@/lib/soc/engine-emit')
    return await forwardContainment(kind, target)
  } catch (e) {
    return { forwarded: false, error: e instanceof Error ? e.message : 'engine not reachable' }
  }
}

// ---------------- recovery validation (v64-D) ----------------

/** After a VERIFIED containment, the analyst verifies restoration and
 *  submits the recovery record; it is graded against the per-asset-class
 *  checklist (evidence-cited checks earn credit — blanket closes don't). */
async function recoveryAction(caseId: string, tier: Tier, body: Record<string, unknown>) {
  const actions = await db.actionRecord.findMany({ where: { caseId }, orderBy: { createdAt: 'asc' } })
  const verified = actions.filter((a) => a.status === 'verified' && ['isolate-host', 'block-ip', 'reset-account', 'disable-account'].includes(a.kind))
  if (!verified.length) return { error: 'no verified containment on this case — recovery applies after containment', status: 422 }
  const submissions = (Array.isArray(body.checks) ? body.checks : []).map((c) => c as { key: string; evidence: string })
  const graded = verified.map((v) => {
    // every verified containment gets its own checklist grade
    const assetClass = (v.note?.match(/assetClass=(\w[-\w]*)/)?.[1] ?? 'workstation') as 'workstation' | 'server' | 'domain-controller' | 'cloud-account' | 'network-edge'
    const checklist = recoveryChecklist(assetClass)
    return {
      actionId: v.id, kind: v.kind, target: v.target, assetClass,
      ...gradeRecovery({ checks: submissions, closureNote: String(body.closureNote ?? '') }, checklist),
      checklist: checklist.map((c) => ({ key: c.key, label: c.label, expects: c.expects })),
    }
  })
  const earned = graded.reduce((x, g) => x + g.earned, 0)
  const max = graded.reduce((x, g) => x + g.max, 0)
  // persist the recovery score as its own kind
  if (max > 0) {
    await db.scoreRecord.create({ data: { caseId, kind: 'recovery', earned, max, detail: `${verified.length} verified containment(s) — restoration checks ${earned}/${max}` } })
  }
  return { recovery: { earned, max, perAction: graded } }
}

// ---------------- handoff ----------------

async function handoff(caseId: string, tier: Tier, body: Record<string, unknown>) {
  const toTier = String(body.toTier ?? '') as Tier
  const evidence = await db.evidenceItem.findMany({ where: { caseId }, select: { id: true } })
  // v70: the L3 gate checks what the caller CITED, not merely that the
  // case contains evidence — "escalations cite collected ids only" is
  // now enforced: citations must name real evidence on this case
  const cited = (Array.isArray(body.citedEvidenceIds) ? body.citedEvidenceIds : []).map(String)
  const validCited = cited.filter((id) => evidence.some((e) => e.id === id))
  const v = validateHandoff(
    { fromTier: tier, toTier, ticket: body.ticket ? String(body.ticket) : undefined, brief: body.brief ? String(body.brief) : undefined },
    toTier === 'L3' ? validCited : evidence.map((e) => e.id),
  )
  if (!v.ok) {
    // persist the attempt with its gate errors so the UI can show them
    await db.handoff.create({
      data: { caseId, fromTier: tier, toTier, ticket: body.ticket ? String(body.ticket) : null, brief: body.brief ? String(body.brief) : null, gateErrors: JSON.stringify(v.errors) },
    })
    return { error: 'handoff gate failed', gateErrors: v.errors, status: 422 }
  }
  await db.handoff.create({
    data: { caseId, fromTier: tier, toTier, ticket: String(body.ticket ?? ''), brief: String(body.brief ?? '') },
  })
  // v61.1: tier advancement happens ONLY here, through the gate
  await db.case.update({ where: { id: caseId }, data: { status: 'escalated', tier: tierAfterHandoff(tier, toTier) } })
  return { ok: true, toTier }
}

// ---------------- verdict + grading (ONE-SHOT, v63.2) ----------------

async function submitVerdict(caseId: string, tier: Tier, body: Record<string, unknown>) {
  const row = await db.case.findUnique({ where: { id: caseId } })
  if (!row) return { error: 'case not found', status: 404 }
  if (!tierCan(tier, 'close-case')) return { error: `tier ${tier} may not close a case`, status: 403 }
  // v63.2 review item 1: the verdict is written exactly ONCE. A second
  // submission after seeing the scored result would be an oracle.
  if (!verdictWritable(row.status, row.verdict != null)) {
    return { error: 'verdict already submitted — the reveal is one-shot; open a new case to try again', status: 409 }
  }
  const bpRow = await db.scenarioBlueprint.findUnique({ where: { id: row.blueprintId } })
  if (!bpRow) return { error: 'blueprint missing', status: 500 }
  const bp = JSON.parse(bpRow.payload)
  const evidenceRows = await db.evidenceItem.findMany({ where: { caseId } })
  const evidence = evidenceRows.map((e) => ({
    id: e.id, caseId, label: e.label, source: e.source, query: e.query,
    eventIds: JSON.parse(e.eventIds), collectedBy: e.collectedBy as Tier,
    integrityHash: e.integrityHash, classification: e.classification,
    confidence: e.confidence, custody: JSON.parse(e.custody),
  }))
  const graded = gradeVerdict({
    verdict: String(body.verdict ?? ''), confidence: Number(body.confidence ?? 50),
    citedEvidenceIds: (body.citedEvidenceIds as string[]) ?? [], rationale: String(body.rationale ?? ''),
  }, bp, evidence)
  // v67: claim the one-shot slot ATOMICALLY (updateMany guarded on verdict
  // null) — the previous read-then-write let two concurrent first-submits
  // both pass the writable check and double their scored results.
  const verdictValue = String(body.verdict ?? '')
  const claim = await db.case.updateMany({
    where: { id: caseId, verdict: null },
    data: {
      status: 'closed', closedAt: new Date(),
      verdict: verdictValue, verdictRationale: String(body.rationale ?? ''),
      confidence: Number(body.confidence ?? 50),
    },
  })
  if (claim.count === 0) {
    return { error: 'verdict already submitted — the reveal is one-shot; open a new case to try again', status: 409 }
  }
  for (const g of graded) {
    await db.scoreRecord.create({ data: { caseId, kind: g.kind, earned: g.earned, max: g.max, detail: g.detail } })
  }
  // result projection: earned/max/kind + detail — NO blueprint payload,
  // and the recorded verdict travels only in this one-shot response
  return { scores: graded, verdict: verdictValue, closed: true }
}

// ---------------- investigation report (v85 — XLSX integration) ----------------

/** The analyst-input phase-3 fields, capped to sane lengths. Everything
 *  else in the report is derived server-side and never accepted from
 *  the client. */
const REPORT_FIELDS: Array<keyof ReportAnalystInput> = [
  'dataClassification', 'behaviorAnalysis', 'destinationReputation',
  'logCorrelation', 'endpointAnalysis', 'businessImpact', 'iocs', 'finalNotes',
]

/** Upsert the analyst's deep-dive report fields. Allowed while the case
 *  is open/escalated; a CLOSED case is frozen (the report is part of the
 *  debrief — post-verdict edits would rewrite history). */
async function reportSave(caseId: string, body: Record<string, unknown>) {
  const row = await db.case.findUnique({ where: { id: caseId } })
  if (!row) return { error: 'case not found', status: 404 }
  if (row.status === 'closed') return { error: 'case closed — the filed report is frozen with the debrief', status: 409 }
  const clean: Record<string, string> = {}
  for (const f of REPORT_FIELDS) {
    const v = body[f]
    clean[f] = typeof v === 'string' ? v.slice(0, 2000) : ''
  }
  await db.caseReport.upsert({
    where: { caseId },
    create: { caseId, ...clean },
    update: clean,
  })
  return { ok: true }
}

/** Read the full structured report: server state + persisted analyst
 *  fields + principal/destination derived by re-running the analyst's
 *  own stored evidence queries against the case world. The Markdown
 *  body ships alongside the data so the client download needs no
 *  re-derivation. */
async function reportView(caseId: string) {
  const row = await db.case.findUnique({ where: { id: caseId } })
  if (!row) return { error: 'case not found', status: 404 }
  const bpRow = await db.scenarioBlueprint.findUnique({ where: { id: row.blueprintId } })
  if (!bpRow) return { error: 'blueprint missing', status: 500 }
  const evidenceRows = await db.evidenceItem.findMany({ where: { caseId }, orderBy: { collectedAt: 'asc' } })
  const actionRows = await db.actionRecord.findMany({ where: { caseId }, orderBy: { createdAt: 'asc' } })
  const handoffRows = await db.handoff.findMany({ where: { caseId }, orderBy: { createdAt: 'asc' } })
  const reportRow = await db.caseReport.findUnique({ where: { caseId } })

  // derive the triage principal/destination from the evidence rows the
  // analyst actually collected: re-run each stored query, then take the
  // most frequent user@host among rows and the most common external IP
  // or domain field. Honors query coverage — a collected query on a
  // not-configured source yields nothing, and the report says so.
  const bp = JSON.parse(bpRow.payload) as { coverage: Record<string, string>; seed?: number }
  const seed = bp.seed ?? bpRow.seed
  const world = deriveWorld(row.scenarioKey, seed) ?? []
  const principalTally = new Map<string, number>()
  const destTally = new Map<string, number>()
  for (const e of evidenceRows) {
    const opts = JSON.parse(e.query) as Record<string, unknown>
    const q = queryWorld(world, opts as never, bp.coverage as never)
    if (!q.ok) continue
    for (const r of q.rows) {
      if (r.user && r.host) principalTally.set(`${r.user}@${r.host}`, (principalTally.get(`${r.user}@${r.host}`) ?? 0) + 1)
      else if (r.user) principalTally.set(r.user, (principalTally.get(r.user) ?? 0) + 1)
      else if (r.host) principalTally.set(r.host, (principalTally.get(r.host) ?? 0) + 1)
      const ip = r.ip ?? r.fields.ip
      const dom = r.fields.domain ?? r.fields.qname ?? r.fields.url
      const dest = dom ? String(dom) : ip ? String(ip) : null
      if (dest) destTally.set(dest, (destTally.get(dest) ?? 0) + 1)
    }
  }
  const top = (m: Map<string, number>): string => {
    let best = ''
    let bestN = 0
    for (const [k, n] of m) if (n > bestN) { best = k; bestN = n }
    return best
  }
  const derived = { principal: top(principalTally), destination: top(destTally) }

  const { scenarioFor } = await import('@/lib/soc/investigation')
  const state: ReportCaseState = {
    caseId: row.id,
    scenarioKey: row.scenarioKey,
    status: row.status,
    tier: row.tier,
    analyst: row.analyst,
    openedAt: row.openedAt,
    closedAt: row.closedAt,
    verdict: row.verdict,
    confidence: row.confidence,
    verdictRationale: row.verdictRationale,
    scenario: scenarioFor(row.scenarioKey),
    evidence: evidenceRows.map((e) => ({
      label: e.label, source: e.source,
      events: (JSON.parse(e.eventIds) as string[]).length,
      tier: e.collectedBy, collectedAt: e.collectedAt, integrityHash: e.integrityHash,
    })),
    actions: actionRows.map((a) => ({ kind: a.kind, target: a.target, status: a.status, createdAt: a.createdAt })),
    handoffs: handoffRows.map((h) => ({ fromTier: h.fromTier, toTier: h.toTier, ticket: h.ticket, brief: h.brief, gateErrors: h.gateErrors })),
    report: reportRow
      ? {
          dataClassification: reportRow.dataClassification,
          behaviorAnalysis: reportRow.behaviorAnalysis,
          destinationReputation: reportRow.destinationReputation,
          logCorrelation: reportRow.logCorrelation,
          endpointAnalysis: reportRow.endpointAnalysis,
          businessImpact: reportRow.businessImpact,
          iocs: reportRow.iocs,
          finalNotes: reportRow.finalNotes,
        }
      : null,
    derived,
  }
  const data = buildCaseReport(state)
  const { caseReportMd } = await import('@/lib/soc/investigation-report')
  return { report: data, markdown: caseReportMd(data) }
}

// ---------------- result (debrief) ----------------

async function caseResult(caseId: string) {
  const row = await db.case.findUnique({ where: { id: caseId } })
  if (!row) return { error: 'case not found', status: 404 }
  const scores = await db.scoreRecord.findMany({ where: { caseId } })
  const evidence = await db.evidenceItem.findMany({ where: { caseId } })
  const actions = await db.actionRecord.findMany({ where: { caseId } })
  const handoffs = await db.handoff.findMany({ where: { caseId } })
  // v70: failed gate attempts are persisted rows too — count only the
  // SUCCEEDED handoffs (no gateErrors) or the tier badge lies after a
  // refused escalation
  const okHandoffs = handoffs.filter((h) => !h.gateErrors)
  return {
    case: {
      id: row.id, scenarioKey: row.scenarioKey, status: row.status,
      // v63.2: the recorded verdict is part of the DEBRIEF — withheld
      // until the case is closed (open/escalated cases show null)
      verdict: row.status === 'closed' ? row.verdict : null,
      // v70: the authoritative case tier — the badge reads state, not a
      // client-side reconstruction from handoff counts
      tier: row.tier,
      analyst: row.analyst,
    },
    scores: row.status === 'closed'
      ? scores.map((s) => ({ kind: s.kind, earned: s.earned, max: s.max, detail: s.detail }))
      : [],
    evidenceCount: evidence.length,
    actionCount: actions.length,
    handoffCount: okHandoffs.length,
  }
}

// ---------------- coverage + hints ----------------

async function coverage(caseId: string) {
  const row = await db.case.findUnique({ where: { id: caseId } })
  if (!row) return { error: 'case not found', status: 404 }
  const bpRow = await db.scenarioBlueprint.findUnique({ where: { id: row.blueprintId } })
  if (!bpRow) return { error: 'blueprint missing', status: 500 }
  const bp = JSON.parse(bpRow.payload)
  const sources = ['edr', 'proxy', 'iam', 'email', 'dns', 'ndr', 'siem', 'badge', 'dlp']
  return { coverage: Object.fromEntries(sources.map((s) => [s, coverageOf(bp.coverage, s)])) }
}

async function hint(caseId: string, stage: string, level: 1 | 2 | 3) {
  const row = await db.case.findUnique({ where: { id: caseId } })
  if (!row) return { error: 'case not found', status: 404 }
  const h = hintLadder(row.scenarioKey, stage, level)
  if (!h) return { error: 'unknown stage', status: 404 }
  return { hint: h.hint, level: h.level }
}

// ---------------- route dispatch ----------------

type Body = Record<string, unknown>

export async function POST(req: NextRequest, ctx: { params: Promise<{ action: string[] }> }) {
  const { action } = await ctx.params
  const path = action.join('/')
  const gate = await guard(req, { route: 'investigation', limit: 60, windowMs: 60_000, maxBodyBytes: 262_144 })
  if (!gate.ok) return gate.response!
  const { role, requestedTier: tier, analystToken } = callerRole(req)
  const body: Body = (gate.body ?? {}) as Body
  try {
    switch (path) {
      case 'open': {
        const openTier = canOpenAt(role, tier === 'case' ? 'L1' : tier) // analyst => L1 regardless of header
        return respond(await openCase(String(body.scenarioKey), Number(body.seed ?? Date.now() % 100000), openTier, role === 'admin' ? 'admin' : String(body.analyst ?? 'anonymous')))
      }
      case 'query': {
        // v63.2: reading the case world is a case-scoped read — ownership enforced
        const auth = await authorizeCaseAction(String(body.caseId), role, tier, analystToken)
        if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
        return respond(await runQuery(String(body.caseId), (body.opts as Record<string, unknown>) ?? {}))
      }
      case 'collect':
      case 'action':
      case 'handoff':
      case 'verdict':
      case 'containment':
      case 'recovery': {
        const auth = await authorizeCaseAction(String(body.caseId), role, tier, analystToken)
        if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
        if (path === 'collect') return respond(await collect(String(body.caseId), auth.tier, body))
        if (path === 'action') return respond(await recordAction(String(body.caseId), auth.tier, body))
        if (path === 'containment') return respond(await containmentAction(String(body.caseId), auth.tier, body))
        if (path === 'recovery') return respond(await recoveryAction(String(body.caseId), auth.tier, body))
        if (path === 'handoff') return respond(await handoff(String(body.caseId), auth.tier, body))
        return respond(await submitVerdict(String(body.caseId), auth.tier, body))
      }
      case 'kql': {
        // v64-A: KQL/SPL-subset query over the case world — same
        // ownership as every case-scoped read
        const auth = await authorizeCaseAction(String(body.caseId), role, tier, analystToken)
        if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
        const row = await db.case.findUnique({ where: { id: String(body.caseId) } })
        if (!row) return NextResponse.json({ error: 'case not found' }, { status: 404 })
        // v67: query THE case's world — the seed lives on the stored blueprint,
        // never a hardcoded or caller-supplied value
        const kqlBpRow = await db.scenarioBlueprint.findUnique({ where: { id: row.blueprintId } })
        if (!kqlBpRow) return NextResponse.json({ error: 'blueprint missing' }, { status: 500 })
        const kqlSeed = (JSON.parse(kqlBpRow.payload) as { seed?: number }).seed ?? kqlBpRow.seed
        const world = deriveWorld(row.scenarioKey, kqlSeed) ?? []
        const r = runKql(String(body.q ?? ''), world)
        if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 })
        return NextResponse.json(r)
      }
      case 'report-save': {
        // v85: persist the analyst's phase-3 deep-dive fields. Ownership
        // enforced like every case-scoped action; closed cases refuse.
        const auth = await authorizeCaseAction(String(body.caseId), role, tier, analystToken)
        if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
        return respond(await reportSave(String(body.caseId), body))
      }
      case 'report': {
        // v85: the structured investigation report — read-only view for
        // the workspace panel and the debrief download.
        const auth = await authorizeCaseAction(String(body.caseId), role, tier, analystToken)
        if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
        return respond(await reportView(String(body.caseId)))
      }
      case 'result':
      case 'coverage':
      case 'hint': {
        // read-only case views: ownership enforced (v63.2); hints also
        // resolve through the case (the v61.1 tier hole is closed here)
        const auth = await authorizeCaseAction(String(body.caseId), role, tier, analystToken)
        if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
        if (path === 'result') return respond(await caseResult(String(body.caseId)))
        if (path === 'coverage') return respond(await coverage(String(body.caseId)))
        return respond(await hint(String(body.caseId), String(body.stage), Number(body.level ?? 1) as 1 | 2 | 3))
      }
      case 'evidence': {
        // v70: the client rebuilds its evidence list from the server after
        // a refresh — previously the L3 citation gate looked permanently
        // empty because evidence lived only in client state
        const auth = await authorizeCaseAction(String(body.caseId), role, tier, analystToken)
        if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
        const rows = await db.evidenceItem.findMany({
          where: { caseId: String(body.caseId) },
          orderBy: { collectedAt: 'asc' },
        })
        return NextResponse.json({ evidence: rows.map((e) => ({
          evidenceId: e.id, label: e.label, source: e.source,
          events: JSON.parse(e.eventIds).length, tier: e.collectedBy,
          collectedAt: e.collectedAt.toISOString(),
        })) })
      }
      case 'replay': {
        // v61.1: closed-case debrief only — never mid-case; v63.2: ownership
        const auth = await authorizeCaseAction(String(body.caseId), role, tier, analystToken)
        if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
        if (role !== 'admin' && !replayAllowed(auth.row.status)) {
          return NextResponse.json({ error: 'replay is a closed-case debrief — finish the investigation first' }, { status: 403 })
        }
        // v67: the debrief replays the world THAT WAS INVESTIGATED — the
        // stored blueprint's seed, not a caller-supplied one
        const rpCase = await db.case.findUnique({ where: { id: String(body.caseId) }, select: { blueprintId: true } })
        if (!rpCase) return NextResponse.json({ error: 'case not found' }, { status: 404 })
        const rpBpRow = await db.scenarioBlueprint.findUnique({ where: { id: rpCase.blueprintId } })
        if (!rpBpRow) return NextResponse.json({ error: 'blueprint missing' }, { status: 500 })
        const rpSeed = (JSON.parse(rpBpRow.payload) as { seed?: number }).seed ?? rpBpRow.seed
        const world = deriveWorld(auth.row.scenarioKey, rpSeed) ?? []
        // debrief view: ids + payload WITHOUT decoy flags / stage keys
        return NextResponse.json({ events: world.map((e, i) => ({ id: `ev-${i}`, ts: e.tsOffsetSec, source: e.source, fields: Object.fromEntries(Object.entries(e.fields).filter(([k]) => !k.startsWith('__'))) })) })
      }
      case 'scenarios': {
        // v70: stage keys travel with the scenario so the Case Room can
        // drive the hint ladder per stage; difficulty drives Interview
        // mode (hints off) in the UI.
        // v61 core-subset (shipped v84): per-learner seen-counts — the
        // catalog reports how many cases THIS analyst has already opened
        // per scenario (grouped by scenarioKey), so the picker can rank
        // fresh scenarios first. No grading data crosses; a blank/unknown
        // analyst just gets all-zero counts.
        const seenAnalyst = typeof body.analyst === 'string' && body.analyst.trim() ? body.analyst.trim() : null
        const seenRows = await db.case.groupBy({
          by: ['scenarioKey'],
          where: seenAnalyst ? { analyst: seenAnalyst } : { id: { in: [] } },
          _count: { _all: true },
        })
        const seenBy = new Map(seenRows.map((r) => [r.scenarioKey, r._count._all]))
        return NextResponse.json({ scenarios: (await import('@/lib/soc/investigation')).SCENARIOS.map((s) => ({ key: s.key, label: s.label, difficulty: s.difficulty, stages: s.stages.length, stageKeys: s.stages.map((st) => st.key), finalVerdictCount: s.stages.length, seenCount: seenBy.get(s.key) ?? 0 })) })
      }
      default:
        return NextResponse.json({ error: 'unknown action' }, { status: 404 })
    }
  } catch (e) {
    console.error('[api/soc/investigation]', e)
    return NextResponse.json({ error: 'investigation route failed' }, { status: 500 })
  }
}

/** v63.2 bug fix: handlers return { error, status } for failures — the
 *  dispatcher must honor that as the HTTP status (previously everything
 *  shipped as 200 with an error body, which masked 403/409/422 gates
 *  from API clients and tests). */
function respond(payload: Record<string, unknown>): NextResponse {
  const status = typeof payload.status === 'number' ? payload.status : 200
  const body = { ...payload }
  delete body.status
  return NextResponse.json(body, { status })
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ action: string[] }> }) {
  // v67: GET must never execute case mutations — prefetchers/health probes
  // hitting GET /investigation/open used to mint blueprints + SimEvent worlds
  // as a side effect. The catalog is the only GET-served view.
  const { action } = await ctx.params
  if (action?.[0] === 'scenarios') return POST(req, ctx)
  return NextResponse.json(
    { error: 'use POST for case actions — GET serves the scenarios catalog only' },
    { status: 405 },
  )
}
