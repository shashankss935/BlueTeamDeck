// ============================================================
// v60 P1.3/P1.4 — seeded RNG (explicit, pure) + company timezone
// Tests written FIRST (failing), then the implementation lands.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { mulberry32, setSeed, clearSeed, rand, rr, pick, type Rng } from '../src/lib/soc/shared/ids'
import { decideNextAlert, pickBurstFamily, pickNoiseTemplate, advanceChainPick, companyClock, activityFactor, INTENSITIES, BURST_FAMILIES } from '../src/lib/soc/shared/intensity'
import { CHAINS } from '../src/lib/soc/shared/templates'

const ADV = INTENSITIES.advance
const st = (over: Partial<Parameters<typeof decideNextAlert>[1]> = {}) => ({
  now: 1_000_000, hour: 10, weekend: false, lastCampaignAt: 0, lastBurstAt: 0, ...over,
})

describe('v60 P1.3: Rng is an explicit, pure parameter', () => {
  test('mulberry32 is deterministic: same seed → same stream', () => {
    const a = mulberry32(42), b = mulberry32(42)
    const seqA = Array.from({ length: 8 }, () => a.next())
    const seqB = Array.from({ length: 8 }, () => b.next())
    expect(seqA).toEqual(seqB)
    expect(new Set(seqA.map((v) => Math.floor(v * 1e9))).size).toBe(8)
  })

  test('same seed + same state → identical decision sequence', () => {
    const run = (seed: number) => {
      const rng = mulberry32(seed)
      let now = 0
      return Array.from({ length: 120 }, (_, i) => {
        now += 3900
        const d = decideNextAlert(ADV, st({ now }), rng)
        return `${d.kind}:${d.repeats}`
      })
    }
    expect(run(20261113)).toEqual(run(20261113))
    expect(run(20261113).join(',')).not.toBe(run(99).join(','))
  })

  test('decideNextAlert with the same rng object still yields a sequence (rng is stateful and explicit)', () => {
    const rng = mulberry32(7)
    const kinds = Array.from({ length: 50 }, () => decideNextAlert(ADV, st({ now: 1_000_000, lastCampaignAt: 1_000_000, lastBurstAt: 1_000_000 }), rng).kind)
    expect(kinds.length).toBe(50)
    // noise dominates the advance singles even in a fixed-state run
    const noise = kinds.filter((k) => k === 'noise-single').length
    const attack = kinds.filter((k) => k === 'attack-single').length
    expect(noise).toBeGreaterThan(attack)
  })

  test('pickBurstFamily / pickNoiseTemplate / advanceChainPick accept rng and stay in range', () => {
    const rng = mulberry32(5)
    for (let i = 0; i < 60; i++) {
      expect(BURST_FAMILIES).toContain(pickBurstFamily(rng))
      const t = pickNoiseTemplate('automation', rng)
      expect(['batch-logins', 'backup-exfil-lookalike', 'scheduled-egress-lookalike', 'patch-wave-fleet', 'legacy-scanner-bug']).toContain(t.key)
      expect(['False Positive', 'Benign True Positive']).toContain(t.gen().groundTruth)
    }
    const chain = advanceChainPick(CHAINS, rng)
    expect(CHAINS).toContain(chain)
    expect(chain.steps.length).toBeGreaterThanOrEqual(3) // advance prefers multi-step
  })

  test('the seeded content stream (setSeed) still drives rr/pick/hex — v48 mechanism intact', () => {
    setSeed(1234)
    const seq = Array.from({ length: 20 }, () => rr(0, 9999))
    setSeed(1234)
    expect(Array.from({ length: 20 }, () => rr(0, 9999))).toEqual(seq)
    clearSeed()
    expect(rand()).toBeGreaterThanOrEqual(0)
  })
})

describe('v60 P1.4: company timezone clock', () => {
  // 2026-01-13 is a Tuesday; 2026-01-17 is a Saturday; 2026-01-18 Sunday
  test('UTC default: 23:30Z is night hour 23, not weekend', () => {
    const c = companyClock(Date.UTC(2026, 0, 13, 23, 30), undefined)
    expect(c.hour).toBe(23)
    expect(c.weekend).toBe(false)
  })
  test('Asia/Shanghai (UTC+8): the same instant is 07:30 office time', () => {
    const c = companyClock(Date.UTC(2026, 0, 13, 23, 30), 'Asia/Shanghai')
    expect(c.hour).toBe(7)
    expect(c.weekend).toBe(false)
  })
  test('America/New_York (UTC-5, winter): the same instant is 18:30, weekday', () => {
    const c = companyClock(Date.UTC(2026, 0, 13, 23, 30), 'America/New_York')
    expect(c.hour).toBe(18)
    expect(c.weekend).toBe(false)
  })
  test('Saturday in the company tz: Saturday 00:15 in Shanghai is Friday 16:15 UTC — and reads as weekend', () => {
    // Sat 2026-01-17 00:15 +08:00 == Fri 2026-01-16 16:15Z
    const c = companyClock(Date.UTC(2026, 0, 16, 16, 15), 'Asia/Shanghai')
    expect(c.hour).toBe(0)
    expect(c.weekend).toBe(true)
  })
  test('invalid tz degrades to local time without throwing', () => {
    const c = companyClock(Date.UTC(2026, 0, 13, 23, 30), 'Not/AZone')
    expect(c.hour).toBeGreaterThanOrEqual(0)
    expect(c.hour).toBeLessThanOrEqual(23)
  })
  test('activityFactor stays pure and hour-based (contract; rhythm now opt-in per P1.4 revised)', () => {
    // rhythm ON: the v59 curve (kept for SOC_ACTIVITY_RHYTHM=on)
    expect(activityFactor(10, false, 0.8, true)).toBeGreaterThan(1)
    expect(activityFactor(3, false, 0.8, true)).toBeLessThan(1)
    expect(activityFactor(3, true, 0.8, true)).toBeLessThan(activityFactor(3, false, 0.8, true))
    // rhythm OFF (the default): flat 1.0 — tier intervals apply as written
    expect(activityFactor(10, false, 0.8)).toBe(1)
    expect(activityFactor(3, true, 0.8)).toBe(1)
  })
})
