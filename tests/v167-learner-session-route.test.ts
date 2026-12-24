// ============================================================
// v167 (P3) — route-level tests: the /api/soc/learner-session
// HTTP surface over real Next Request objects (validation, grading
// closure, authority matrix, unknown-action 400s).
// ============================================================
import { describe, expect, test } from 'bun:test'
import { GET, POST } from '../src/app/api/soc/learner-session/[...action]/route'
import { TEST_COOKIE } from './authed'

function req(body?: Record<string, unknown>, url = 'http://localhost/api/soc/learner-session/x') {
  return new Request(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }) as unknown as Parameters<typeof POST>[0]
}

describe('learner-session route', () => {
  test('GET authority returns the 3-class matrix', async () => {
    const r = await GET(req(undefined, 'http://localhost/api/soc/learner-session/x?action=authority') as unknown as Parameters<typeof GET>[0])
    const j = await r.json()
    expect(r.status).toBe(200)
    const classes = new Set(j.matrix.map((m: { cls: string }) => m.cls))
    expect(classes.has('approved-l1')).toBe(true)
    expect(classes.has('requires-approval')).toBe(true)
    expect(classes.has('escalate-only')).toBe(true)
  })

  test('GET questions lists the seeded verification questions without reply spoiling', async () => {
    const r = await GET(req(undefined, 'http://localhost/api/soc/learner-session/x?action=questions') as unknown as Parameters<typeof GET>[0])
    const j = await r.json()
    expect(j.questions.length).toBeGreaterThanOrEqual(5)
    for (const q of j.questions) expect(q.reply).toBeUndefined()
  })

  test('POST requires the full scope triple', async () => {
    const r = await POST(req({ action: 'open', sessionId: 'x' }))
    expect(r.status).toBe(400)
  })

  test('full flow: open → pin → ticket → action → chat → grade closes with rubric result', async () => {
    // unique ids per run: the persisted db spans test runs, and a reused
    // sessionId would double-record actions into the same row
    const scope = { sessionId: `sess-rt-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, scenarioId: 'scn-impossible-travel', attemptId: 'att-rt1' }
    expect((await POST(req({ action: 'open', ...scope, mode: 'checklist' }))).status).toBe(200)
    const pin = await POST(req({ action: 'pin', ...scope, pin: { kind: 'log', label: 'auth line', detail: 'geo mismatch', relevance: 'core' } }))
    expect((await pin.json()).ok).toBe(true)
    const t = await POST(req({ action: 'ticket', ...scope, ticket: { who: 'j.doe', what: 'impossible travel', when: '2026-12-04T02:14Z', where: 'VPN', why: 'geo', iocs: ['198.51.100.23'], nextAction: 'escalate' } }))
    expect((await t.json()).ok).toBe(true)
    const a = await POST(req({ action: 'action', ...scope, do: 'disable-account' }))
    expect((await a.json()).authority.cls).toBe('requires-approval')
    const over = await POST(req({ action: 'action', ...scope, do: 'isolate-tier0' }))
    expect((await over.json()).warning).toContain('over-containment')
    const c = await POST(req({ action: 'chat', ...scope, questionId: 'vq-active' }))
    expect((await c.json()).reply).toContain('migration ticket')
    const g = await POST(req({
      action: 'grade', ...scope, verdict: 'TP',
      blueprint: { expectedVerdict: 'TP', coreEvidenceKinds: ['log', 'hr-cmdb'], supportingEvidenceKinds: ['intel'], expectedActions: ['disable-account'], overContainmentActions: ['isolate-tier0'] },
    }))
    const gj = await g.json()
    expect(gj.ok).toBe(true)
    expect(gj.grade.overContainmentPenalty).toBe(15)
    expect(gj.grade.total).toBeLessThan(100)
    // closed: the snapshot retains the grade
    const snap = await POST(req({ action: 'snapshot', ...scope }))
    const sj = await snap.json()
    expect(sj.snapshot.grade.total).toBe(gj.grade.total)
  })

  test('unknown action → 400', async () => {
    const r = await POST(req({ action: 'nope', sessionId: 'sess-x', scenarioId: 'scn', attemptId: 'att-x' }))
    expect(r.status).toBe(400)
  })
})
