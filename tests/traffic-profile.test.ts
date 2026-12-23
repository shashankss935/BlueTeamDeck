// ============================================================
// Traffic profile tests — v164 P1: bandwidth/pps mathematical
// consistency, mean reversion (no more hour-long ratchets), and
// configured DDoS overrides (legitimate multi-Gbps spikes).
// ============================================================
import { describe, expect, test } from 'bun:test'
import { LAB_TRAFFIC_PROFILE, baselineSample, stepTraffic, isConsistent, withinPhysicalBounds, type TrafficSample } from '../src/lib/soc/traffic-profile'

describe('traffic profile baseline', () => {
  test('baseline derives from segment capacity and is modest for a ~36-asset lab', () => {
    const b = baselineSample(LAB_TRAFFIC_PROFILE)
    expect(b.inMbps).toBe(320) // 0.32 × 1000 Mbps
    expect(b.outMbps).toBe(180)
    expect(b.inMbps).toBeLessThan(1000)
  })
  test('baseline pps is consistent with bytes identity (≈ 69K pps on 500 Mbps / 900B, not 12M)', () => {
    const b = baselineSample(LAB_TRAFFIC_PROFILE)
    expect(b.pps).toBeGreaterThan(60_000)
    expect(b.pps).toBeLessThan(80_000)
    expect(isConsistent(b, LAB_TRAFFIC_PROFILE)).toBe(true)
  })
})

describe('mean reversion kills the ratchet', () => {
  test('a drifted state walks back toward baseline over time', () => {
    // start absurdly high (the old bug's terminal state)
    let s: TrafficSample = { inMbps: 71000, outMbps: 25000, pps: 12_000_000 }
    const p = LAB_TRAFFIC_PROFILE
    for (let i = 0; i < 200; i++) s = stepTraffic(s, p, false, { in: 0, out: 0 })
    // 200 ticks of pure reversion must land near the baseline band
    expect(s.inMbps).toBeLessThan(baselineSample(p).inMbps * 1.4)
    expect(s.inMbps).toBeGreaterThan(baselineSample(p).inMbps * 0.6)
    expect(isConsistent(s, p)).toBe(true)
  })
  test('random drift cannot ratchet beyond the bounded band over a long run', () => {
    let s = baselineSample(LAB_TRAFFIC_PROFILE)
    // deterministic pseudo-random walk, ±40 Mbps per tick (bigger than the
    // engine's ±45 draw — still bounded by clamp)
    let seed = 42
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
    for (let i = 0; i < 5000; i++) {
      s = stepTraffic(s, LAB_TRAFFIC_PROFILE, false, { in: (rnd() - 0.5) * 80, out: (rnd() - 0.5) * 50 })
    }
    expect(s.inMbps).toBeLessThan(LAB_TRAFFIC_PROFILE.segmentCapacityMbps * 1.5) // never Gbps on this lab
    expect(isConsistent(s, LAB_TRAFFIC_PROFILE)).toBe(true)
    expect(withinPhysicalBounds(s, LAB_TRAFFIC_PROFILE)).toBe(true)
  })
})

describe('DDoS override: configured spikes are legitimate and still consistent', () => {
  test('a 60× volumetric story produces a multi-Gbps spike with consistent pps', () => {
    const p = { ...LAB_TRAFFIC_PROFILE, attackMultiplier: 60 }
    let s = baselineSample(LAB_TRAFFIC_PROFILE)
    for (let i = 0; i < 120; i++) s = stepTraffic(s, p, true, { in: 0, out: 0 })
    expect(s.inMbps).toBeGreaterThan(4000) // multi-Gbps spike, as configured
    expect(s.inMbps).toBeLessThanOrEqual(8000) // capped by 8× capacity physics
    expect(isConsistent(s, p)).toBe(true)
    // the spike REVERSES when the story ends
    for (let i = 0; i < 400; i++) s = stepTraffic(s, p, false, { in: 0, out: 0 })
    expect(s.inMbps).toBeLessThan(baselineSample(LAB_TRAFFIC_PROFILE).inMbps * 1.4)
  })
})

describe('bps ≈ pps × avgPacketBytes × 8 identity', () => {
  test('every stepped sample satisfies the identity exactly (rounding aside)', () => {
    let s = baselineSample(LAB_TRAFFIC_PROFILE)
    let seed = 7
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
    for (let i = 0; i < 1000; i++) {
      s = stepTraffic(s, LAB_TRAFFIC_PROFILE, i % 50 === 0, { in: (rnd() - 0.5) * 60, out: (rnd() - 0.5) * 40 })
      if (!isConsistent(s, LAB_TRAFFIC_PROFILE)) throw new Error(`tick ${i} inconsistent: ${JSON.stringify(s)}`)
    }
  })
})
