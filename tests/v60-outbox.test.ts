// ============================================================
// v60 P1.6 — durable ingest outbox.
// Uses a real Bun HTTP stub to prove: platform down -> backoff
// retries -> platform up -> delivery, dead-letter after N attempts,
// crash recovery from pending.jsonl, and platform-side idempotency.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { mkdirSync, readFileSync, existsSync, rmSync } from 'fs'
import { IngestOutbox, type OutboxItem } from '../mini-services/soc-engine/outbox'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { toGradingRecord } from '../src/lib/soc/shared/ids'
import { ingestAlert, resetStoreForTests } from '../src/lib/soc/store'

const DIR = '/tmp/v60-outbox-test'
rmSync(DIR, { recursive: true, force: true })
mkdirSync(DIR, { recursive: true })
// the store is a global singleton shared across test files; without the
// reset, the async snapshot hydration from db/custom.db races this test
resetStoreForTests()

function pair(key = 'port-scan', ordinal = 1) {
  const t = ALERT_TEMPLATES.find((x) => x.key === key)!
  const alert = buildAlert(t)
  const grading = toGradingRecord(alert, { seed: 42, ordinal, eventKind: 'attack-single' })
  return { alert, grading }
}

function makeOutbox(url: string, overrides: Partial<ConstructorParameters<typeof IngestOutbox>[0]> = {}) {
  return new IngestOutbox({
    url,
    token: 'test-token',
    dir: DIR,
    maxAttempts: 3,
    baseBackoffMs: 10,
    flushEveryMs: 20,
    ...overrides,
  })
}

describe('v60 P1.6: the outbox delivers through platform downtime', () => {
  test('platform down → pending grows with backoff; platform up → drains; file empties', async () => {
    // a URL with no listener = the platform is restarting
    // (maxAttempts high enough that this outage does NOT dead-letter the item)
    const outbox = makeOutbox('http://127.0.0.1:59999/api/soc/ingest', { maxAttempts: 50 })
    const { alert, grading } = pair()
    outbox.enqueue(alert, grading)
    expect(outbox.health().pending).toBe(1)
    outbox.start()
    await Bun.sleep(120) // a few failed flushes
    const h1 = outbox.health()
    expect(h1.pending).toBe(1)
    expect(h1.lastError).toBeString()
    outbox.stop()

    // bring the "platform" up
    let received = 0
    const server = Bun.serve({
      port: 59999,
      fetch: (req) => {
        if (req.headers.get('x-soc-ingest-token') !== 'test-token') return new Response('unauthorized', { status: 401 })
        received += 1
        return Response.json({ ok: true })
      },
    })
    const outbox2 = makeOutbox('http://127.0.0.1:59999/api/soc/ingest', { maxAttempts: 50 })
    outbox2.start() // constructor recovered the pending file
    expect(outbox2.health().pending).toBe(1)
    await Bun.sleep(150)
    const h2 = outbox2.health()
    expect(h2.delivered).toBe(1)
    expect(h2.pending).toBe(0)
    expect(h2.lastSuccessAt).toBeString()
    expect(received).toBeGreaterThanOrEqual(1)
    expect(existsSync(`${DIR}/pending.jsonl`) ? readFileSync(`${DIR}/pending.jsonl`, 'utf8').trim() : '').toBe('')
    server.stop(true)
    outbox2.stop()
  })

  test('a permanently failing platform dead-letters after max attempts', async () => {
    const dir = '/tmp/v60-outbox-dead'
    rmSync(dir, { recursive: true, force: true })
    mkdirSync(dir, { recursive: true })
    let hits = 0
    const server = Bun.serve({
      port: 59998,
      fetch: () => { hits += 1; return new Response('boom', { status: 500 }) },
    })
    const outbox = new IngestOutbox({
      url: 'http://127.0.0.1:59998/api/soc/ingest',
      dir,
      maxAttempts: 3,
      baseBackoffMs: 5,
      flushEveryMs: 15,
    })
    const { alert, grading } = pair('ssh-bruteforce', 2)
    outbox.enqueue(alert, grading)
    outbox.start()
    await Bun.sleep(250)
    server.stop(true)
    const h = outbox.health()
    expect(h.deadLettered).toBe(1)
    expect(h.pending).toBe(0)
    expect(hits).toBeGreaterThanOrEqual(3)
    const dead = JSON.parse(readFileSync(`${dir}/dead.jsonl`, 'utf8')) as OutboxItem
    expect(dead.alertId).toBe(alert.id)
    expect(dead.attempts).toBeGreaterThanOrEqual(3)
  })

  test('platform-side idempotency: the same alert id posted twice stores once', () => {
    resetStoreForTests() // never race the previous tests' state or hydration
    const { alert, grading } = pair('c2-beacon', 3)
    const first = ingestAlert(alert, grading)
    expect(first.stored).toBeTrue()
    const second = ingestAlert(alert, grading) // outbox retry replay
    expect(second.stored).toBeFalse()
  })
})
