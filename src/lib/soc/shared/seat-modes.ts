// ============================================================
// 50x-upgrade (Part 2.4 leak fix) — client-safe seat modes.
//
// The app shell needs ONLY the seat spec table (labels/descriptions/
// quotas). Importing it from seats.ts dragged the whole server-side
// alert bank (ALERT_TEMPLATES -> catalogue-v601-* with groundTruth +
// triageGuide verdict fields) into the SocApp client chunk — a real
// spoiler leak caught by scripts/spoiler-lint.mjs. This shard is
// bank-free; the sampler stays in seats.ts (server).
// ============================================================
import type { TierBand } from './tier-band'

export type SeatMode = 'L1_60_40' | 'L2_50_50' | 'L3_20_80' | 'MIXED'

export const SEAT_MODES: SeatMode[] = ['L1_60_40', 'L2_50_50', 'L3_20_80', 'MIXED']

export function resolveSeatMode(raw: string | undefined | null): SeatMode {
  const k = (raw ?? '').trim().toUpperCase()
  return (SEAT_MODES as string[]).includes(k) ? (k as SeatMode) : 'MIXED'
}

export type TruthClass = 'TP' | 'BTP' | 'FP'

export interface SeatSpec {
  key: SeatMode
  label: string
  desc: string
  quota: Record<TierBand, number>
  /** Wave-10 generator contract: exact TP/BTP/FP counts per
   * 20-draw cycle (sums to 20). One contract for serverless
   * feed, local engine and MIXED — the sampler enforces band
   * AND truth quotas together; intensity noiseShare no longer
   * steers truth mix (tempo/campaign/burst only). */
  truthQuota: Record<TruthClass, number>
}

export const SEATS: Record<SeatMode, SeatSpec> = {
  L1_60_40: {
    key: 'L1_60_40', label: 'L1 seat · 60/40', desc: 'Mostly L1 fundamentals, deliberate stretch to L2, one obvious L3 tell per ten',
    quota: { L1: 12, L2: 6, L3_BASIC: 2, L3_DEEP: 0 }, truthQuota: { TP: 9, BTP: 7, FP: 4 },
  },
  L2_50_50: {
    key: 'L2_50_50', label: 'L2 seat · 50/50', desc: 'At-level L2 correlation work, 25% complex L1 look-backs, 25% L3-basic + L2/L3 bridges',
    quota: { L1: 5, L2: 13, L3_BASIC: 2, L3_DEEP: 0 }, truthQuota: { TP: 11, BTP: 5, FP: 4 },
  },
  L3_20_80: {
    key: 'L3_20_80', label: 'L3 seat · 20/80', desc: 'Ambiguous L1/L2 escalations + deep stealth chains, detection gaps, hunt findings',
    quota: { L1: 2, L2: 2, L3_BASIC: 2, L3_DEEP: 14 }, truthQuota: { TP: 16, BTP: 3, FP: 1 },
  },
  MIXED: {
    key: 'MIXED', label: 'Mixed · balanced', desc: 'The legacy balanced queue — every band, catalogue weights only',
    quota: { L1: 6, L2: 7, L3_BASIC: 3, L3_DEEP: 4 }, truthQuota: { TP: 10, BTP: 6, FP: 4 },
  },
}
