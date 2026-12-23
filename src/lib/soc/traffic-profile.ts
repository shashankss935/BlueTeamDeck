// ============================================================
// SOC Simulator — scenario traffic profiles (v164)
// ------------------------------------------------------------
// Replaces the engine's unbounded random walk (netIn could ratchet
// upward for hours → "71 Gbps / 12M pps on a ~36-asset lab") and its
// fabricated pps formula ((in+out)*1024/8 encodes a fixed 1 KB packet).
//
// The new contract:
//   • A profile is DERIVED from the lab (asset count, segment capacity,
//     average packet size) and the current state (normal vs. attack).
//   • Bandwidth and packet rate are mathematically consistent:
//       bps ≈ pps × avgPacketBytes × 8   (both sides of the identity)
//   • The walk mean-reverts to the profile's baseline so hours of
//     uptime cannot ratchet the numbers into the absurd.
//   • A configured volumetric DDoS override CAN legitimately push the
//     lab to multi-Gbps spikes — that's a scenario choice, not a bug.
// Pure module: engine imports it; tests exercise it directly.
// ============================================================

export interface TrafficProfile {
  /** Total endpoints behind the lab's gateways (~36-asset lab). */
  assetCount: number
  /** Aggregate uplink capacity in Mbps the lab segment can carry. */
  segmentCapacityMbps: number
  /** Average packet size on the wire (bytes) — drives the bps/pps identity. */
  avgPacketBytes: number
  /** Baseline ingress utilization fraction (0..1) during business hours. */
  baselineUtilIn: number
  /** Baseline egress utilization fraction (0..1). */
  baselineUtilOut: number
  /** Inbound peak as a fraction of capacity a NORMAL busy hour touches. */
  normalJitter: number
  /** Volumetric attack override — multiplier applied to in/out during a
   *  configured DDoS story (e.g. 60× a 120 Mbps baseline ≈ 7.2 Gbps spike). */
  attackMultiplier?: number
}

/** The default lab profile: ~36 assets, 1 Gbps segment, realistic baseline. */
export const LAB_TRAFFIC_PROFILE: TrafficProfile = {
  assetCount: 36,
  segmentCapacityMbps: 1000,
  avgPacketBytes: 900,
  baselineUtilIn: 0.32,
  baselineUtilOut: 0.18,
  normalJitter: 0.08,
}

export interface TrafficSample {
  inMbps: number
  outMbps: number
  pps: number
}

/** Baseline sample the walk reverts to (Mbps in/out + consistent pps). */
export function baselineSample(p: TrafficProfile): TrafficSample {
  const inMbps = Math.round(p.segmentCapacityMbps * p.baselineUtilIn)
  const outMbps = Math.round(p.segmentCapacityMbps * p.baselineUtilOut)
  return {
    inMbps,
    outMbps,
    // pps = total bytes/sec ÷ avg packet bytes: (in+out are megabits → ×125 bytes per Mb)
    pps: Math.round(((inMbps + outMbps) * 1e6 / 8) / p.avgPacketBytes),
  }
}

/**
 * One mean-reverting walk step. The caller keeps the previous sample and
 * passes the random deltas (engine telemetry RNG); the math here stays
 * pure and deterministic for tests.
 *   cur      previous sample
 *   p        active profile (with attackMultiplier when a story runs)
 *   underAttack  whether the attack override applies this tick
 *   drift    random walk deltas, e.g. { in: +12, out: -3 } (Mbps)
 */
export function stepTraffic(cur: TrafficSample, p: TrafficProfile, underAttack: boolean, drift: { in: number; out: number }): TrafficSample {
  const base = baselineSample(p)
  // effective baseline during an attack: multiplier × capacity-capped target
  const target = underAttack && p.attackMultiplier
    ? {
      inMbps: Math.min(p.segmentCapacityMbps * p.attackMultiplier, p.segmentCapacityMbps * 8),
      outMbps: Math.min(base.outMbps * (1 + (p.attackMultiplier - 1) * 0.2), p.segmentCapacityMbps),
    }
    : { inMbps: base.inMbps, outMbps: base.outMbps }

  // mean reversion: pull ~6% toward target per tick + bounded drift
  const maxDrift = p.segmentCapacityMbps * p.normalJitter
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
  const inMbps = Math.round(
    clamp(cur.inMbps + (target.inMbps - cur.inMbps) * 0.06 + clamp(drift.in, -maxDrift, maxDrift),
      p.segmentCapacityMbps * 0.02, target.inMbps * 1.35 + p.segmentCapacityMbps * 0.05),
  )
  const outMbps = Math.round(
    clamp(cur.outMbps + (target.outMbps - cur.outMbps) * 0.06 + clamp(drift.out, -maxDrift, maxDrift),
      p.segmentCapacityMbps * 0.01, target.outMbps * 1.3 + p.segmentCapacityMbps * 0.03),
  )
  // THE identity: pps from actual bytes on the wire (never an independent lie)
  const pps = Math.round(((inMbps + outMbps) * 1e6 / 8) / p.avgPacketBytes)
  return { inMbps, outMbps, pps }
}

/** Verify mathematical consistency of any sample against a profile (test helper). */
export function isConsistent(s: TrafficSample, p: TrafficProfile): boolean {
  const expectedPps = ((s.inMbps + s.outMbps) * 1e6 / 8) / p.avgPacketBytes
  return Math.abs(s.pps - expectedPps) <= 1 // rounding tolerance
}

/** Sanity ceiling: a sample must never exceed ~8× segment capacity (line-rate physics). */
export function withinPhysicalBounds(s: TrafficSample, p: TrafficProfile): boolean {
  return s.inMbps + s.outMbps <= p.segmentCapacityMbps * 8.05
}
