// ============================================================
// CyberRange SOC — v40 Interview Room tests (bun:test)
// Coverage:
//   1. ASR quota manager — the fix for "transcription came
//      back empty": token capacity, refill pacing, 429
//      exponential cool-down, strike reset on success,
//      serialized acquisition (no thundering herd) — all via
//      an injected virtual clock, no real sleeping
//   2. semantic concept matching — the fix for "book word to
//      word" grading: stemming, the security-domain synonym
//      table, multi-word concepts, and rubricCoverage
//   3. rubricScore semantic upgrade — plain-words spoken
//      answers score like textbook answers
//   4. transcribe route v40 contract — one-request-per-answer
//      with parts {total, done, failed} reporting
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import {
  ASR_QUOTA, asrQuotaAcquire, asrQuotaReportOk, asrQuotaReportRateLimited, asrQuotaWaitMs, resetAsrQuotaForTest,
  type QuotaClock,
} from '../src/lib/soc/asr-quota'
import { conceptHit, normalizeText, rubricCoverage, stem } from '../src/lib/soc/interview-match'
import { rubricScore } from '../src/lib/soc/interview-bank'
import { POST as POST_TRANSCRIBE } from '../src/app/api/soc/interview/transcribe/route'
import { TEST_COOKIE } from './authed'

/* ---------------- helpers ---------------- */

/** Virtual clock — sleep() advances time instantly (no real waiting). */
function fakeClock(startMs = 1_000_000): QuotaClock & { advance: (ms: number) => void } {
  let now = startMs
  return {
    now: () => now,
    sleep: async (ms) => { now += ms },
    advance: (ms) => { now += ms },
  }
}

/** 16 kHz mono WAV of speech-ish noise for the route tests. */
function speechWav(sec: number, rate = 16000): Uint8Array {
  const n = Math.floor(sec * rate)
  const buf = new ArrayBuffer(44 + n * 2)
  const view = new DataView(buf)
  const ascii = (off: number, s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)) }
  ascii(0, 'RIFF'); view.setUint32(4, 36 + n * 2, true); ascii(8, 'WAVE'); ascii(12, 'fmt ')
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true)
  view.setUint16(34, 16, true); ascii(36, 'data'); view.setUint32(40, n * 2, true)
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const env = 0.5 * (1 + Math.sin(2 * Math.PI * 3 * t))
    const s = 0.5 * env * Math.sin(2 * Math.PI * 200 * t)
    view.setInt16(44 + i * 2, s * 0x7fff, true)
  }
  return new Uint8Array(buf)
}

/* ---------------- 1. ASR quota manager ---------------- */

describe('v40 ASR quota manager (measured upstream: ~2 rapid calls, then 429 for minutes)', () => {
  test('starts with capacity tokens; refills one per refill window', async () => {
    const clock = fakeClock()
    resetAsrQuotaForTest(clock)
    // two rapid acquires succeed (measured burst capacity)
    expect(await asrQuotaAcquire(0, clock)).toBe(true)
    expect(await asrQuotaAcquire(0, clock)).toBe(true)
    // third is refused while the bucket is empty
    expect(await asrQuotaAcquire(0, clock)).toBe(false)
    // after one refill window exactly one token is back
    clock.advance(ASR_QUOTA.refillMs)
    expect(await asrQuotaAcquire(0, clock)).toBe(true)
    expect(await asrQuotaAcquire(0, clock)).toBe(false)
  })

  test('wait time reports the refill distance, capped by deadline inside acquire', async () => {
    const clock = fakeClock()
    resetAsrQuotaForTest(clock)
    expect(asrQuotaWaitMs(clock)).toBe(0)
    await asrQuotaAcquire(0, clock)
    await asrQuotaAcquire(0, clock)
    const wait = asrQuotaWaitMs(clock)
    expect(wait).toBeGreaterThan(0)
    expect(wait).toBeLessThanOrEqual(ASR_QUOTA.refillMs)
    // a patient caller gets through inside the wait
    expect(await asrQuotaAcquire(ASR_QUOTA.refillMs + 5_000, clock)).toBe(true)
  })

  test('a 429 cools the bucket down exponentially; success resets the strikes', async () => {
    const clock = fakeClock()
    resetAsrQuotaForTest(clock)
    asrQuotaReportRateLimited(clock)
    // first backoff = cooldownBaseMs
    expect(asrQuotaWaitMs(clock)).toBe(ASR_QUOTA.cooldownBaseMs)
    clock.advance(ASR_QUOTA.cooldownBaseMs - 1_000)
    expect(asrQuotaWaitMs(clock)).toBe(1_000)
    clock.advance(1_000)
    expect(asrQuotaWaitMs(clock)).toBe(0)
    // the retry succeeded → strikes reset → the next single 429 is base again
    asrQuotaReportOk(clock)
    asrQuotaReportRateLimited(clock)
    expect(asrQuotaWaitMs(clock)).toBe(ASR_QUOTA.cooldownBaseMs)
    // WITHOUT a success in between, strikes accumulate: 2 more → ×4 backoff
    asrQuotaReportRateLimited(clock)
    asrQuotaReportRateLimited(clock)
    expect(asrQuotaWaitMs(clock)).toBe(ASR_QUOTA.cooldownBaseMs * 4)
    // success clears the cooldown + strikes — but the bucket still refills
    // on its own clock (the successful call itself consumed a token)
    asrQuotaReportOk(clock)
    expect(asrQuotaWaitMs(clock)).toBeLessThanOrEqual(ASR_QUOTA.refillMs)
    expect(await asrQuotaAcquire(ASR_QUOTA.refillMs + 5_000, clock)).toBe(true)
    // ...and the cooldown never exceeds the cap no matter how many strikes
    for (let i = 0; i < 6; i++) asrQuotaReportRateLimited(clock)
    expect(asrQuotaWaitMs(clock)).toBeLessThanOrEqual(ASR_QUOTA.cooldownMaxMs)
  })

  test('concurrent acquires SERIALIZE — waiters queue instead of racing for one token', async () => {
    const clock = fakeClock()
    resetAsrQuotaForTest(clock)
    // burn the burst capacity
    await asrQuotaAcquire(0, clock)
    await asrQuotaAcquire(0, clock)
    // three waiters with a generous shared deadline; the bucket refills
    // one token per window, so they must resolve in order across windows
    const t0 = clock.now()
    const results = await Promise.all([
      asrQuotaAcquire(10 * ASR_QUOTA.refillMs, clock),
      asrQuotaAcquire(10 * ASR_QUOTA.refillMs, clock),
      asrQuotaAcquire(10 * ASR_QUOTA.refillMs, clock),
    ])
    const virtualElapsed = clock.now() - t0
    expect(results).toEqual([true, true, true])
    // 3 tokens need 3 refill windows — the herd was paced, not let through
    expect(virtualElapsed).toBeGreaterThanOrEqual(3 * ASR_QUOTA.refillMs - 1_000)
  })
})

/* ---------------- 2. semantic concept matching ---------------- */

describe('v40 semantic concept matching (the "nobody speaks book language" fix)', () => {
  test('normalizeText strips punctuation and casing but keeps event ids', () => {
    expect(normalizeText('Lateral Movement — via SMB (admin$ share)!')).toBe('lateral movement via smb admin$ share')
    expect(normalizeText('Event ID 4625, 4720.')).toBe('event id 4625 4720')
  })

  test('stem collapses the usual English inflections', () => {
    expect(stem('escalated')).toBe(stem('escalate'))
    expect(stem('escalating')).toBe(stem('escalate'))
    expect(stem('logs')).toBe(stem('log'))
    expect(stem('moving')).toBe(stem('moved'))
  })

  test('conceptHit: synonyms + stemming hit rubric keywords the raw string never contained', () => {
    const answer = normalizeText('the bad guy moved sideways to other machines using stolen credentials')
    // raw substring misses ALL of these…
    expect(answer.includes('lateral movement')).toBe(false)
    expect(answer.includes('threat actor')).toBe(false)
    // …but the concept is there
    expect(conceptHit('lateral movement', answer)).toBe(true)
    expect(conceptHit('threat actor', answer)).toBe(true)
    expect(conceptHit('attacker', answer)).toBe(true)
    // and a concept that is genuinely absent stays absent
    expect(conceptHit('ransomware', answer)).toBe(false)
    expect(conceptHit('forensics', answer)).toBe(false)
  })

  test('conceptHit: inflected answers hit uninflected keywords and vice versa', () => {
    const answer = normalizeText('i would escalate it immediately and notify the senior responder')
    expect(conceptHit('escalate', answer)).toBe(true)
    expect(conceptHit('senior', answer)).toBe(true)
  })

  test('rubricCoverage counts concept hits across a spoken-style answer', () => {
    const rubric = ['lateral movement', 'escalate', 'evidence', 'containment']
    const spoken = 'so the bad guy moved sideways to a few boxes, we cut them off the network right away, i handed it to tier two with the logs i pulled as proof'
    const { hits, total } = rubricCoverage(rubric, spoken)
    expect(total).toBe(4)
    expect(hits).toBeGreaterThanOrEqual(3) // lateral + escalate + containment (+ evidence via 'logs')
  })
})

/* ---------------- 3. rubricScore semantic upgrade ---------------- */

describe('v40 rubricScore — plain-words spoken answers score like textbook answers', () => {
  const rubric = ['lateral movement', 'escalate', 'evidence', 'containment', 'notify']

  test('a plain-spoken paraphrase scores in the same band as the textbook wording', () => {
    const textbook =
      'I would investigate lateral movement, collect evidence from the endpoints, escalate to Tier 2, ' +
      'apply containment by isolating the hosts and notify the incident commander with my findings.'
    const spoken =
      'so um the bad guy moved sideways to a couple of machines, i cut them off the network right away, ' +
      'handed the whole thing to the senior team with the logs as proof, and told the boss what happened'
    const t = rubricScore(rubric, textbook)
    const s = rubricScore(rubric, spoken)
    expect(t.score).toBeGreaterThanOrEqual(80)
    expect(s.score).toBeGreaterThanOrEqual(70) // paraphrase within one band of the textbook version
    expect(s.feedback).toContain('concepts covered')
  })

  test('a genuinely empty answer still scores low — the fix is not grade inflation', () => {
    const vague = 'i would just look into it and handle it based on my experience honestly'
    const r = rubricScore(rubric, vague)
    expect(r.score).toBeLessThan(55)
  })
})

/* ---------------- 4. transcribe route v40 contract ---------------- */

describe('v40 transcribe route — one request per answer, parts reporting', () => {
  test('a 66 s WAV returns joined text plus parts {total, done, failed} (stub ASR)', async () => {
    const b64 = Buffer.from(speechWav(66)).toString('base64')
    const r = await POST_TRANSCRIBE(
      new NextRequest('http://localhost:3000/api/soc/interview/transcribe', {
        method: 'POST',
        body: JSON.stringify({ audio_base64: b64 }),
        headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
      }) as NextRequest,
    )
    expect(r.status).toBe(200)
    const j = (await r.json()) as { ok: boolean; text: string; parts: { total: number; done: number; failed: number }; segments: number }
    expect(j.ok).toBe(true)
    expect(j.segments).toBeGreaterThanOrEqual(3)
    expect(j.parts.total).toBe(j.segments)
    expect(j.parts.done).toBe(j.segments)
    expect(j.parts.failed).toBe(0)
    for (let i = 1; i <= j.segments; i++) expect(j.text).toContain(`stub part ${i} of ${j.segments}`)
  })

  test('rejects missing audio and non-WAV payloads with typed error codes', async () => {
    const mk = (body: unknown) =>
      new NextRequest('http://localhost:3000/api/soc/interview/transcribe', {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
      }) as NextRequest
    const noAudio = await POST_TRANSCRIBE(mk({}))
    expect(noAudio.status).toBe(400)
    const notWav = await POST_TRANSCRIBE(mk({ audio_base64: Buffer.from('definitely not a wav file at all').toString('base64') }))
    expect(notWav.status).toBe(400)
  })
})
