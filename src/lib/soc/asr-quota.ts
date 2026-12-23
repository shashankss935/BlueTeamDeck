// ============================================================
// CyberRange SOC — v40: global ASR quota manager.
//
// MEASURED UPSTREAM BEHAVIOR (scripts/probe-asr-limits.ts,
// probe-asr-recovery.ts, 2026-11): the ASR service accepts
// ~2 rapid calls, then answers 429 "Too many requests" for
// the next few minutes. A sustainable cadence is 1 call per
// ~45 s. TTS and LLM chat sit on SEPARATE buckets.
//
// The v38 failure ("transcription unavailable") was the 30 s
// file limit; the v39 failure ("transcription came back
// empty") was THIS quota: in-flight segmentation fired one
// ASR call per 12–26 s part WHILE the candidate was still
// speaking — a 60 s answer burned 3+ calls in a minute, the
// bucket tripped mid-answer, every part after it 429ed, and
// the joined text came back empty.
//
// This module is the fix: every ASR call in the whole server
// process funnels through ONE serializer that paces calls to
// the measured quota:
//   • token bucket — capacity 2, refill 1 per 45 s
//   • a 429 cools the bucket down exponentially (60 → 120 →
//     240 s, reset on the first success) so dogpiling
//     requests wait their turn instead of re-tripping it
//   • callers may give up after a deadline (the client shows
//     "still working…" and can retry) — but a patient caller
//     always eventually gets through
// Pure, dependency-free, and unit-testable via an injected
// clock. Global state lives on globalThis so hot reloads and
// concurrent route modules share one bucket.
// ============================================================

export interface QuotaClock {
  now: () => number
  sleep: (ms: number) => Promise<void>
}

const DEFAULT_CLOCK: QuotaClock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}

/** Bucket tuning. Refill 45 s / capacity 2 matches the measured
 * sustainable cadence (1/45 s) while letting a short two-part
 * answer still transcribe back-to-back. */
export const ASR_QUOTA = {
  capacity: 2,
  refillMs: 45_000,
  /** first 429 cool-down */
  cooldownBaseMs: 60_000,
  cooldownMaxMs: 240_000,
  /** never wait longer than this INSIDE one acquire — caller decides */
  maxWaitMs: 180_000,
} as const

interface BucketState {
  tokens: number
  lastRefill: number
  /** timestamp until which calls must not be attempted (429 backoff) */
  cooldownUntil: number
  /** consecutive 429s — drives the exponential cool-down */
  strikes: number
}

const g = globalThis as unknown as { __socAsrQuota?: { state: BucketState; chain: Promise<unknown> } }

function bucket(): { state: BucketState; chain: Promise<unknown> } {
  if (!g.__socAsrQuota) {
    g.__socAsrQuota = { state: { tokens: ASR_QUOTA.capacity, lastRefill: Date.now(), cooldownUntil: 0, strikes: 0 }, chain: Promise.resolve() }
  }
  return g.__socAsrQuota
}

/** Refill tokens for elapsed time (never above capacity). */
function refill(state: BucketState, now: number): void {
  const elapsed = now - state.lastRefill
  if (elapsed >= ASR_QUOTA.refillMs) {
    const add = Math.floor(elapsed / ASR_QUOTA.refillMs)
    state.tokens = Math.min(ASR_QUOTA.capacity, state.tokens + add)
    state.lastRefill += add * ASR_QUOTA.refillMs
  }
}

/** Reset the test/simulated bucket. */
export function resetAsrQuotaForTest(clock: QuotaClock = DEFAULT_CLOCK): void {
  g.__socAsrQuota = { state: { tokens: ASR_QUOTA.capacity, lastRefill: clock.now(), cooldownUntil: 0, strikes: 0 }, chain: Promise.resolve() }
}

/** Milliseconds until the next token is available (0 = now). Test-visible. */
export function asrQuotaWaitMs(clock: QuotaClock = DEFAULT_CLOCK): number {
  const { state } = bucket()
  const now = clock.now()
  refill(state, now)
  const cooldown = state.cooldownUntil - now
  if (cooldown > 0) return cooldown
  if (state.tokens >= 1) return 0
  return state.lastRefill + ASR_QUOTA.refillMs - now
}

/** v203: one-shot health readout for the voice-check route — the same
 * numbers the bucket uses, no acquisition. Pure + injectable clock. */
export interface AsrQuotaSnapshot {
  /** tokens available right now (0..capacity) */
  tokens: number
  /** ms until the next call can go (0 = ready) */
  waitMs: number
  /** true while a 429 cool-down is running */
  cooling: boolean
  /** consecutive 429 strikes currently counted */
  strikes: number
  capacity: number
  refillMs: number
}

export function asrQuotaSnapshot(clock: QuotaClock = DEFAULT_CLOCK): AsrQuotaSnapshot {
  const { state } = bucket()
  const now = clock.now()
  refill(state, now)
  return {
    tokens: state.tokens,
    waitMs: asrQuotaWaitMs(clock),
    cooling: state.cooldownUntil > now,
    strikes: state.strikes,
    capacity: ASR_QUOTA.capacity,
    refillMs: ASR_QUOTA.refillMs,
  }
}

/** Report a success — clears the 429 strike counter. */
export function asrQuotaReportOk(clock: QuotaClock = DEFAULT_CLOCK): void {
  const { state } = bucket()
  state.strikes = 0
  state.cooldownUntil = 0
  state.lastRefill = clock.now()
}

/** Report a 429 — extends the cool-down exponentially so callers that
 *  keep hammering do not keep the bucket hot forever. */
export function asrQuotaReportRateLimited(clock: QuotaClock = DEFAULT_CLOCK): void {
  const { state } = bucket()
  state.strikes += 1
  const backoff = Math.min(ASR_QUOTA.cooldownMaxMs, ASR_QUOTA.cooldownBaseMs * 2 ** (state.strikes - 1))
  state.cooldownUntil = Math.max(state.cooldownUntil, clock.now() + backoff)
  state.tokens = 0
}

/**
 * Acquire one ASR call slot. Resolves true when a slot was acquired within
 * `deadlineMs`, false when the caller should give up (the client will offer
 * retry / typed input). All acquires are serialized through one promise
 * chain so concurrent requests queue in order instead of racing.
 */
export async function asrQuotaAcquire(deadlineMs: number = ASR_QUOTA.maxWaitMs, clock: QuotaClock = DEFAULT_CLOCK): Promise<boolean> {
  const b = bucket()
  // serialize: the previous acquire's sleep must finish before the next one
  // measures the bucket (otherwise N waiters all see "1 token" at once)
  const run = b.chain.then(async () => {
    const deadline = clock.now() + deadlineMs
    for (;;) {
      const wait = asrQuotaWaitMs(clock)
      if (wait <= 0) {
        b.state.tokens -= 1
        return true
      }
      if (clock.now() + wait > deadline) return false
      await clock.sleep(Math.min(wait, 5_000)) // re-check every 5 s (test clock can jump)
    }
  })
  b.chain = run.catch(() => {}) // never break the chain on caller errors
  return run
}
