// ============================================================
// v173 (P5) — export route tests: md attachment + json study shape
// straight through the real route handler.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { POST } from '../src/app/api/soc/learner-session/[...action]/route'
import { TEST_COOKIE } from './authed'

const mk = (b: Record<string, unknown>) => new Request('http://l/api/soc/learner-session/x', {
  method: 'POST', headers: { 'content-type': 'application/json', cookie: TEST_COOKIE }, body: JSON.stringify(b),
}) as unknown as Parameters<typeof POST>[0]

const suffix = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`
const scope = { sessionId: `sess-exp-${suffix}`, scenarioId: 'scn-export', attemptId: `att-${suffix}` }

describe('v173 export route', () => {
  test('export-md returns a markdown attachment for a recorded attempt', async () => {
    expect((await POST(mk({ action: 'open', ...scope }))).status).toBe(200)
    await POST(mk({ action: 'pin', ...scope, pin: { kind: 'log', label: 'auth line', detail: 'geo mismatch', relevance: 'core' } }))
    await POST(mk({ action: 'ticket', ...scope, ticket: { who: 'a', what: 'b', when: 'c', where: 'd', why: 'e', iocs: [], nextAction: 'f' } }))
    const r = await POST(mk({ action: 'export-md', ...scope }))
    expect(r.status).toBe(200)
    expect(r.headers.get('content-type')).toContain('text/markdown')
    expect(r.headers.get('content-disposition')).toContain(`case-study-${scope.attemptId}.md`)
    const md = await r.text()
    expect(md).toContain('# Case study — scn-export')
    expect(md).toContain('auth line')
  })

  test('export-json returns the versioned study object', async () => {
    const r = await POST(mk({ action: 'export-json', ...scope }))
    expect(r.status).toBe(200)
    const j = await r.json()
    expect(j.ok).toBe(true)
    expect(j.study.kind).toBe('soc-case-study')
    expect(j.study.v).toBe(1)
    expect((j.study.pins as unknown[]).length).toBe(1)
  })

  test('exporting an unknown attempt → 404', async () => {
    const r = await POST(mk({ action: 'export-md', sessionId: 'sess-none', scenarioId: 'scn', attemptId: 'att-none' }))
    expect(r.status).toBe(404)
  })
})
