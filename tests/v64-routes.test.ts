// ============================================================
// v64-A/C — route-level tests: the kql investigation action and the
// four API routes that were library-only (lab, export, authoring,
// roles). Exercises the real route handlers against the real DB.
// ============================================================
import { describe, expect, test, afterAll } from 'bun:test'
import { db } from '../src/lib/db'
import { TEST_COOKIE, ADMIN_COOKIE } from './authed'

type Ctx = { params: Promise<{ action: string[] }> }
const invRoute = () => import('../src/app/api/soc/investigation/[...action]/route.ts')

async function inv(action: string, body: Record<string, unknown>, headers: Record<string, string> = {}) {
  const { POST } = await invRoute()
  const req = new Request('http://local/api/soc/investigation', {
    method: 'POST', headers: { 'content-type': 'application/json', cookie: TEST_COOKIE, ...headers }, body: JSON.stringify(body),
  })
  const res = await POST(req as never, { params: Promise.resolve({ action: action.split('/') }) })
  return { status: res.status, body: (await res.json()) as Record<string, unknown> }
}

async function route(mod: string, body?: Record<string, unknown>, headers: Record<string, string> = {}, method = 'POST') {
  const { POST, GET } = await import(mod)
  const h = method === 'GET' ? GET! : POST!
  const req = new Request('http://local/api/soc', {
    method, headers: { 'content-type': 'application/json', cookie: TEST_COOKIE, ...headers },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const res = await h(req as never)
  return { status: res.status, body: (await res.json()) as Record<string, unknown> }
}

const createdCases: string[] = []
afterAll(async () => {
  for (const id of createdCases) {
    await db.scoreRecord.deleteMany({ where: { caseId: id } }).catch(() => {})
    await db.evidenceItem.deleteMany({ where: { caseId: id } }).catch(() => {})
    await db.actionRecord.deleteMany({ where: { caseId: id } }).catch(() => {})
    await db.handoff.deleteMany({ where: { caseId: id } }).catch(() => {})
    await db.case.deleteMany({ where: { id } }).catch(() => {})
  }
})

describe('v64-A: kql investigation action (ownership + semantics)', () => {
  test('owner can run KQL over their case world; grading fields unmatchable', async () => {
    const open = await inv('open', { scenarioKey: 'phish-to-c2', seed: 909090, analyst: 'kql-tester' })
    expect(open.status).toBe(200)
    createdCases.push(String(open.body.caseId))
    const as = { 'x-soc-analyst-token': String(open.body.analystToken) }
    const r = await inv('kql', { caseId: open.body.caseId, q: '| stats count by source' }, as)
    expect(r.status).toBe(200)
    const groups = r.body.statsGroups as Array<Record<string, string | number>>
    expect(groups!.length).toBeGreaterThan(0)
    expect((groups as Array<{ count: number }>).reduce((s, g) => s + g.count, 0)).toBeGreaterThan(10)
    // grading markers never match
    const bad = await inv('kql', { caseId: open.body.caseId, q: '__stage=phish' }, as)
    expect(bad.status).toBe(200)
    expect((bad.body as { total: number }).total).toBe(0)
    // parse error -> 400 with the message
    const err = await inv('kql', { caseId: open.body.caseId, q: '| frobnicate' }, as)
    expect(err.status).toBe(400)
  })

  test('another learner cannot run KQL on the case', async () => {
    const open = await inv('open', { scenarioKey: 'phish-to-c2', seed: 909091, analyst: 'kql-owner' })
    createdCases.push(String(open.body.caseId))
    const r = await inv('kql', { caseId: open.body.caseId, q: '| stats count' }, { 'x-soc-analyst-token': 'someone.else.deadbeefdeadbeefdeadbeefdeadbeef' })
    expect(r.status).toBe(403)
  })
})

describe('v64-C: detection lab route', () => {
  test('caller-supplied sets only; exact math; validation errors', async () => {
    const ok = await route('../src/app/api/soc/lab/run/route.ts', {
      rule: { id: 'r1', when: { field: 'proc', equals: 'powershell.exe' } },
      benign: [{ proc: 'chrome.exe' }, { proc: 'explorer.exe' }],
      malicious: [{ proc: 'powershell.exe' }, { proc: 'powershell.exe' }],
    })
    expect(ok.status).toBe(200)
    const r = ok.body.result as Record<string, number>
    expect(r.benignHits).toBe(0)
    expect(r.maliciousHits).toBe(2)
    expect(r.tpRecall).toBe(1)
    // bad rule -> 400
    const bad = await route('../src/app/api/soc/lab/run/route.ts', { rule: { when: {} }, benign: [{}], malicious: [{}] })
    expect(bad.status).toBe(400)
    // empty sets -> 400
    const empty = await route('../src/app/api/soc/lab/run/route.ts', { rule: { when: { field: 'a', equals: 'b' } }, benign: [], malicious: [] })
    expect(empty.status).toBe(400)
  })
})

describe('v64-C: export route (closed-case debrief + ownership)', () => {
  test('open case refuses export; closed case exports ndjson + cef', async () => {
    const open = await inv('open', { scenarioKey: 'phish-to-c2', seed: 909092, analyst: 'export-tester' })
    createdCases.push(String(open.body.caseId))
    const as = { 'x-soc-analyst-token': String(open.body.analystToken) }
    // open -> 403 (debrief only)
    const early = await route('../src/app/api/soc/export/route.ts', { caseId: open.body.caseId, format: 'ndjson' }, as)
    expect(early.status).toBe(403)
    // close it through the gates
    await inv('handoff', { caseId: open.body.caseId, toTier: 'L2', ticket: 'T-1' }, as)
    const col = await inv('collect', { caseId: open.body.caseId, query: { source: 'edr' }, label: 'e' }, as)
    await inv('handoff', { caseId: open.body.caseId, toTier: 'L3', brief: 'C2 beacon egress needs containment authority.', citedEvidenceIds: [String(col.body.evidenceId)] }, as)
    await inv('verdict', { caseId: open.body.caseId, verdict: 'escalate-incident', confidence: 80 }, as)
    const nd = await route('../src/app/api/soc/export/route.ts', { caseId: open.body.caseId, format: 'ndjson' }, { ...as, cookie: ADMIN_COOKIE })
    expect(nd.status).toBe(200)
    expect(Number(nd.body.count)).toBeGreaterThan(5)
    const lines = String(nd.body.payload).split('\n')
    for (const l of lines) expect(() => JSON.parse(l)).not.toThrow()
    expect(JSON.stringify(nd.body.payload)).not.toContain('__stage')
    const cef = await route('../src/app/api/soc/export/route.ts', { caseId: open.body.caseId, format: 'cef' }, { ...as, cookie: ADMIN_COOKIE })
    expect(cef.status).toBe(200)
    expect(String(cef.body.payload).startsWith('CEF:0')).toBe(true)
    // another learner -> 403
    const other = await route('../src/app/api/soc/export/route.ts', { caseId: open.body.caseId, format: 'ndjson' }, { cookie: TEST_COOKIE })
    expect(other.status).toBe(403)
  })
})

describe('v64-C: scenario authoring route', () => {
  test('valid JSON doc passes; broken docs report errors by stage', async () => {
    const good = await route('../src/app/api/soc/scenario-authoring/route.ts', {
      doc: JSON.stringify({
        key: 'custom-1', label: 'Custom scenario',
        stages: [
          { key: 's1', sources: ['edr'], expectedFinding: 'persistence run key', verdict: 'attack' },
          { key: 's2', sources: ['proxy'], expectedFinding: 'c2 beacon', verdict: 'attack' },
        ],
      }),
    }, { cookie: ADMIN_COOKIE })
    expect(good.status).toBe(200)
    expect(good.body.stage).toBe('validate')
    const bad = await route('../src/app/api/soc/scenario-authoring/route.ts', { doc: '{ not json' }, { cookie: ADMIN_COOKIE })
    expect(bad.status).toBe(400)
    expect(bad.body.stage).toBe('parse')
    const empty = await route('../src/app/api/soc/scenario-authoring/route.ts', { doc: '' }, { cookie: ADMIN_COOKIE })
    expect(empty.status).toBe(400)
  })
})

describe('v64-C: roles route', () => {
  test('matrix, per-permission check, unknown role -> 400', async () => {
    const m = await route('../src/app/api/soc/roles/route.ts', undefined, {}, 'GET')
    expect(m.status).toBe(200)
    const matrix = m.body.matrix as Record<string, string[]>
    expect(matrix.instructor).toContain('inject-events')
    // per-permission check through the real handler with query params
    const { GET } = await import('../src/app/api/soc/roles/route.ts')
    const mk = (u: string) => GET(new Request(u, { headers: { cookie: TEST_COOKIE } }) as never)
    const yes = await (await mk('http://local/api/soc/roles?role=instructor&can=inject-events')).json()
    expect(yes.allowed).toBe(true)
    const no = await mk('http://local/api/soc/roles?role=bogus&can=x')
    expect(no.status).toBe(400)
    const denied = await (await mk('http://local/api/soc/roles?role=analyst&can=inject-events')).json()
    expect(denied.allowed).toBe(false)
  })
})
