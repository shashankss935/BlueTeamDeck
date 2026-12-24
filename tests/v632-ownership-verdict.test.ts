// ============================================================
// v63.2 — REVIEW ROUND 2, ITEMS 1 + 4: one-shot verdict reveal and
// per-learner case ownership. Exercises the REAL route handlers
// (imported directly — NextRequest-shaped calls against the actual
// dispatch) with the real Prisma DB, then cleans up its rows.
// ============================================================
import { describe, expect, test, afterAll } from 'bun:test'
import { db } from '../src/lib/db'
import { issueAnalystToken, ownsCase, verdictWritable } from '../src/lib/soc/investigation/access'
import { visibilityPolicy, toPublicAlert } from '../src/lib/soc/shared/ids'
import { classifyAlert } from '../src/lib/soc/store'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { TEST_COOKIE } from './authed'

// ---- route dispatch harness -------------------------------------------
// The route exports POST(req, ctx); we call it with minimal NextRequest
// stand-ins. NextRequest extends Request — a plain Request with headers
// is enough for the code paths under test.
type Ctx = { params: Promise<{ action: string[] }> }
const route = () => import('../src/app/api/soc/investigation/[...action]/route')

async function call(action: string, body: Record<string, unknown>, headers: Record<string, string> = {}) {
  const { POST } = await route()
  const req = new Request('http://local/api/soc/investigation', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: TEST_COOKIE, ...headers },
    body: JSON.stringify(body),
  }) as never
  const ctx: Ctx = { params: Promise.resolve({ action: action.split('/') }) }
  const res = await POST(req, ctx)
  return { status: res.status, body: (await res.json()) as Record<string, unknown> }
}

const createdCases: string[] = []
afterAll(async () => {
  for (const id of createdCases) {
    await db.scoreRecord.deleteMany({ where: { caseId: id } })
    await db.evidenceItem.deleteMany({ where: { caseId: id } })
    await db.actionRecord.deleteMany({ where: { caseId: id } })
    await db.handoff.deleteMany({ where: { caseId: id } })
    await db.case.deleteMany({ where: { id } })
  }
})

async function openCaseAs(analyst: string) {
  const r = await call('open', { scenarioKey: 'phish-to-c2', seed: 424242, analyst })
  expect(r.status).toBe(200)
  createdCases.push(String(r.body.caseId))
  return { caseId: String(r.body.caseId), token: String(r.body.analystToken) }
}

describe('v63.2 ITEM 4: case ownership (identity = HMAC analyst token)', () => {
  test('open issues a signed token bound to (analyst, caseId)', async () => {
    const { caseId, token } = await openCaseAs('learner-a')
    expect(token).toMatch(/^learner-a\.[0-9a-f]{32}$/)
    // the token verifies, and a FORGED token (wrong mac / other analyst) does not
    expect(ownsCase(token, 'learner-a', caseId)).toBe(true)
    expect(ownsCase('learner-a.deadbeefdeadbeefdeadbeefdeadbeef', 'learner-a', caseId)).toBe(false)
    expect(ownsCase(issueAnalystToken('learner-b', caseId), 'learner-a', caseId)).toBe(false)
  })

  test('another learner gets 403 on READ (query/result/coverage/hint/replay)', async () => {
    const { caseId } = await openCaseAs('learner-a')
    const bToken = issueAnalystToken('learner-b', caseId) // validly signed for the WRONG analyst
    const as = { 'x-soc-analyst-token': bToken }
    for (const action of ['query', 'result', 'coverage', 'hint', 'replay']) {
      const body = action === 'hint' ? { caseId, stage: 'phish', level: 1 } : { caseId, opts: {} }
      const r = await call(action, body, as)
      expect(r.status, `${action} must 403 for another learner`).toBe(403)
    }
    // and with NO token at all
    const r2 = await call('query', { caseId, opts: {} })
    expect(r2.status).toBe(403)
  })

  test('another learner gets 403 on WRITE (collect/action/handoff/verdict/containment)', async () => {
    const { caseId } = await openCaseAs('learner-a')
    const as = { 'x-soc-analyst-token': issueAnalystToken('learner-b', caseId) }
    const writes: Array<[string, Record<string, unknown>]> = [
      ['collect', { caseId, query: { source: 'edr' } }],
      ['action', { caseId, kind: 'isolate-host', target: 'x' }],
      ['handoff', { caseId, toTier: 'L2', ticket: 'T-1' }],
      ['verdict', { caseId, verdict: 'close-benign' }],
      ['containment', { caseId, kind: 'isolate-host', target: 'x', assetClass: 'workstation' }],
    ]
    for (const [action, body] of writes) {
      const r = await call(action, body, as)
      expect(r.status, `${action} must 403 for another learner`).toBe(403)
    }
  })

  test('the OWNER proceeds (regression: ownership did not lock out the right learner)', async () => {
    const { caseId, token } = await openCaseAs('learner-a')
    const as = { 'x-soc-analyst-token': token }
    const q = await call('query', { caseId, opts: {} }, as)
    expect(q.status).toBe(200)
    const h = await call('hint', { caseId, stage: 'phish', level: 1 }, as)
    expect(h.status).toBe(200)
  })
})

describe('v63.2 ITEM 1: verdict reveal is one-shot and server-side', () => {
  test('the verdict may be submitted exactly once; re-submission gets 409, not a re-grade', async () => {
    const { caseId, token } = await openCaseAs('learner-a')
    const as = { 'x-soc-analyst-token': token }
    // reach L3 so close-case is allowed (L1→L2 ticket, L2→L3 brief+evidence)
    const h2 = await call('handoff', { caseId, toTier: 'L2', ticket: 'T-1' }, as)
    expect(h2.status).toBe(200)
    const collect = await call('collect', { caseId, query: { source: 'edr' }, label: 'edr events' }, as)
    expect(collect.status).toBe(200)
    const evId = String((collect.body as { evidenceId?: string }).evidenceId)
    const h3 = await call('handoff', { caseId, toTier: 'L3', brief: 'Phishing led to C2 beacon egress; needs forensics and containment authority.', citedEvidenceIds: [evId] }, as)
    expect(h3.status).toBe(200)

    // FIRST submission: graded + closed + verdict echoed once
    const first = await call('verdict', { caseId, verdict: 'escalate-incident', confidence: 80, rationale: 'beacon egress', citedEvidenceIds: [evId] }, as)
    expect(first.status).toBe(200)
    expect((first.body as { closed?: boolean }).closed).toBe(true)

    // SECOND submission: 409 — the reveal is one-shot, no oracle
    const second = await call('verdict', { caseId, verdict: 'close-benign', confidence: 90, rationale: 'trying again after seeing the score' }, as)
    expect(second.status).toBe(409)
    // and the case verdict did NOT change to the second attempt
    const row = await db.case.findUnique({ where: { id: caseId } })
    expect(row!.verdict).toBe('escalate-incident')
  })

  test('result projection withholds the recorded verdict until CLOSED', async () => {
    const { caseId, token } = await openCaseAs('learner-a')
    const as = { 'x-soc-analyst-token': token }
    // open case: no verdict, no scores
    const open = await call('result', { caseId }, as)
    expect((open.body.case as { verdict: string | null }).verdict).toBeNull()
    expect((open.body.scores as unknown[]).length).toBe(0)
    // escalate (not closed): still withheld
    await call('handoff', { caseId, toTier: 'L2', ticket: 'T-9' }, as)
    const esc = await call('result', { caseId }, as)
    expect((esc.body.case as { verdict: string | null }).verdict).toBeNull()
  })

  test('verdictWritable pins the gate (pure contract)', () => {
    expect(verdictWritable('open', false)).toBe(true)
    expect(verdictWritable('escalated', false)).toBe(true)
    expect(verdictWritable('closed', true)).toBe(false)   // already graded+revealed
    expect(verdictWritable('open', true)).toBe(false)     // verdict present but not closed — still locked
  })

  test('classifyAlert (triage queue): reveal only after final submission, one-shot', async () => {
    // an alert as the engine ships it to the platform — ingested into the
    // in-memory store first (classifyAlert grades the STORED record)
    const t = ALERT_TEMPLATES.find((x) => x.key === 'ssh-bruteforce')!
    const a = buildAlert(t)
    const { ingestAlert } = await import('../src/lib/soc/store')
    ingestAlert(a)
    // BEFORE classification: public payload has no verdict fields
    const pub = toPublicAlert(a, visibilityPolicy('training'))
    expect('groundTruth' in pub).toBe(false)
    // WRONG first submission: graded, one-shot — the reveal comes WITH the
    // grade of that submission (never before), and a second try is refused
    const first = await classifyAlert(a.id, 'False Positive', 70)
    expect(first.ok).toBe(true)
    expect(first.kind).toBe('bad') // it was a true positive — wrong guess revealed AT grading
    expect(String(first.message)).toContain('this was a True Positive')
    const second = await classifyAlert(a.id, 'True Positive', 90)
    expect(second.ok).toBe(false) // no re-submit after seeing the answer
  })

  test('interview policy withholds guidance + response + linkage (debrief-only truth)', () => {
    const t = ALERT_TEMPLATES.find((x) => x.key === 'ssh-bruteforce')!
    const a = buildAlert(t)
    const pub = toPublicAlert(a, visibilityPolicy('interview'))
    const json = JSON.stringify(pub)
    for (const k of ['groundTruth', 'triageGuide', '"why"', 'attackTimeline', 'response', 'chainId', 'campaignNote', 'variantKey', 'variantTell']) {
      expect(json.includes(k), `interview policy must withhold ${k}`).toBe(false)
    }
  })
})
