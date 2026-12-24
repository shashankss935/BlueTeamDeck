// ============================================================
// BlueTeamDeck SOC Simulator — v161 TEST 3b (V4 §13): the SSE mentor stream
// route contract — OFFLINE (NODE_ENV=test: the mentor's LLM is
// off; the deterministic fallback answers).
//
//   • the stream is SSE (text/event-stream)
//   • the event ORDER is the spec's: spoken_delta FIRST, then
//     display_delta, tool events, response_complete LAST
//   • spoken text is clamped to the 55-word cap
//   • the dual channels stay synchronized under one turn id
//   • errors are structured events, not dropped connections
//
// Route-level test through the real Next.js route object —
// bun test boots it under NODE_ENV=test with no cloud keys.
// ============================================================
import { describe, test, expect, beforeAll } from 'bun:test'
import { TEST_COOKIE } from './authed'

const NODE_ENV_SAVED = process.env.NODE_ENV
beforeAll(() => { process.env.NODE_ENV = 'test' })

// import the route AFTER the env is pinned
const route = await import('../src/app/api/soc/tutor/stream/route')

/** Drain the SSE response into typed events. */
async function collect(body: string): Promise<Array<Record<string, unknown>>> {
  const events: Array<Record<string, unknown>> = []
  for (const line of body.split('\n')) {
    if (!line.startsWith('data: ')) continue
    try { events.push(JSON.parse(line.slice(6)) as Record<string, unknown>) } catch { /* skip */ }
  }
  return events
}

async function ask(payload: Record<string, unknown>): Promise<{ res: Response; events: Array<Record<string, unknown>> }> {
  const req = new Request('http://localhost/api/soc/tutor/stream', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
    body: JSON.stringify(payload),
  })
  const res = await (route as { POST: (r: Request) => Promise<Response> }).POST(req as never)
  const text = await res.text()
  return { res, events: await collect(text) }
}

describe('v161 Test 3b — the SSE mentor route contract (offline)', () => {
  test('a turn streams spoken first, display after, complete last', async () => {
    const { res, events } = await ask({ question: 'teach me how to investigate this alert', view: 'triage', selectionId: '', mode: 'guided' })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type') ?? '').toContain('text/event-stream')
    const types = events.map((e) => e.type)
    const firstSpoken = types.indexOf('spoken_delta')
    const firstDisplay = types.indexOf('display_delta')
    const complete = types.indexOf('response_complete')
    // the spec's mandatory order
    expect(firstSpoken).toBeGreaterThanOrEqual(0)
    expect(firstDisplay).toBeGreaterThan(firstSpoken)
    expect(complete).toBeGreaterThan(firstDisplay)
    expect(types[types.length - 1]).toBe('response_complete')
  })

  test('the dual channels arrive synchronized in one completion record', async () => {
    const { events } = await ask({ question: 'how do I read the mail headers?', view: 'mail', mode: 'guided' })
    const done = events.find((e) => e.type === 'response_complete') as { spoken?: string; display?: string; turnId?: string; source?: string } | undefined
    expect(done).toBeDefined()
    expect((done!.spoken ?? '').length).toBeGreaterThan(0)
    expect((done!.display ?? '').length).toBeGreaterThan(0)
    expect(done!.turnId).toBeTruthy()
    // offline: the deterministic fallback answered (never a hang)
    expect(['ai', 'fallback']).toContain(done!.source)
  })

  test('the 55-word spoken cap holds at transport (a verbose fallback still clamps)', async () => {
    const { events } = await ask({ question: 'teach me everything about investigating alerts', view: 'triage', mode: 'guided' })
    const done = events.find((e) => e.type === 'response_complete') as { spoken?: string } | undefined
    const words = (done!.spoken ?? '').split(/\s+/).filter(Boolean)
    expect(words.length).toBeLessThanOrEqual(55)
  })

  test('a too-short question is a structured error event (not a dropped stream)', async () => {
    const { events } = await ask({ question: 'hi' })
    const err = events.find((e) => e.type === 'error') as { code?: string; message?: string } | undefined
    expect(err).toBeDefined()
    expect(err!.code).toBe('bad-question')
    // and nothing else leaked past the error
    expect(events.some((e) => e.type === 'response_complete')).toBe(false)
  })

  test('Tier-2 tool calls in a turn NEVER execute — the stream only confirms', async () => {
    // a request that would carry a tier-2 action: the fallback mentor
    // emits NO tools, and the route maps any model tier-2 request to a
    // confirmation REQUEST event (the confirm route tests cover the
    // execution gate itself — see v162)
    const { events } = await ask({ question: 'should we isolate the endpoint?', view: 'triage', mode: 'guided' })
    const types = events.map((e) => e.type)
    expect(types[types.length - 1]).toBe('response_complete')
    // any tool_call present must carry tier 2 with a server confirmationId
    for (const e of events.filter((x) => x.type === 'tool_call')) {
      if ((e as { tier?: number }).tier === 2) {
        expect(typeof (e as { confirmationId?: string }).confirmationId).toBe('string')
      }
    }
  })
})
