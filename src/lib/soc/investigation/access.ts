// ============================================================
// v61.1 — TIER AUTHORITY (server-side case state)
//
// Post-review security fix: the working tier is CASE STATE, never a
// client claim. Rules:
//   - an ANALYST case always OPENS at L1 (no client-supplied tier)
//   - the request header may only DOWNGRADE the effective tier
//     (acting below your case tier is allowed — practicing L1 work
//     from an L2 case); it can never ELEVATE
//   - the case tier advances ONLY through a validated handoff gate
//     (L1→L2 ticket; L2→L3 brief + evidence citations)
//   - admin/instructor (server token) may open and act at any tier —
//     documented instructional bypass, not a learner path
// ============================================================
import type { Tier } from './index'
import { createHmac } from 'crypto'

export type SessionRole = 'analyst' | 'admin'

const ORDER: Tier[] = ['L1', 'L2', 'L3']

/** What tier may a case be OPENED at? Analysts: always L1. */
export function canOpenAt(role: SessionRole, requestedTier: Tier): Tier {
  if (role === 'admin') return requestedTier
  return 'L1'
}

/** Effective tier for an action on a case.
 *  - admin: the case tier (full authority)
 *  - analyst: min(case tier, requested) — header can only go DOWN
 *    A forged `x-soc-tier: L3` on an L1 case yields L1. */
export function effectiveTier(caseTier: Tier, requestedTier: Tier, role: SessionRole): Tier {
  if (role === 'admin') return caseTier
  const c = ORDER.indexOf(caseTier)
  const r = ORDER.indexOf(requestedTier)
  return ORDER[Math.min(c, r)]!
}

/** A handoff is the ONLY tier-advancement path; it must clear the
 *  validateHandoff() gates first. Callers apply this AFTER validation. */
export function tierAfterHandoff(caseTier: Tier, toTier: Tier): Tier {
  return ORDER.indexOf(toTier) > ORDER.indexOf(caseTier) ? toTier : caseTier
}

/** v61.1: blueprint/world REPLAY is a closed-case debrief. Replaying an
 *  open case would hand the analyst the truth mid-investigation — the
 *  route must refuse (403) until status === 'closed'. Admin/instructor
 *  bypass is handled by the caller (instructional review). */
export function replayAllowed(caseStatus: string): boolean {
  return caseStatus === 'closed'
}

// ============================================================
// v63.2 — ANALYST IDENTITY + CASE OWNERSHIP (review item 4)
// The platform has no login; identity is a signed ANALYST TOKEN the
// server issues when a case is opened (HMAC-SHA256 over analyst id +
// case id, keyed by SOC_ANALYST_SECRET / SOC_ENGINE_SECRET). The
// browser holds the token, but CANNOT mint one for another learner's
// case (it cannot sign), and every case-scoped action re-checks the
// token against the Case.analyst row. Admin token bypasses (review).
// ============================================================

/** Issue the ownership token for a case. Server-side only. */
export function issueAnalystToken(analyst: string, caseId: string): string {
  // v67 fail-closed: an ingest token means production posture — minting
  // with the insecure dev fallback would hand out forgeable tokens.
  const secret = process.env.SOC_ANALYST_SECRET || process.env.SOC_ENGINE_SECRET
  if (!secret) {
    if (process.env.SOC_INGEST_TOKEN) {
      throw new Error('SOC_INGEST_TOKEN set but no signing secret (SOC_ANALYST_SECRET / SOC_ENGINE_SECRET) — analyst-token minting FAILS CLOSED')
    }
    return `${analyst}.${createHmac('sha256', 'dev-insecure-analyst-secret').update(`${analyst}:${caseId}`).digest('hex').slice(0, 32)}`
  }
  const mac = createHmac('sha256', secret).update(`${analyst}:${caseId}`).digest('hex').slice(0, 32)
  return `${analyst}.${mac}`
}

/** Verify a caller's analyst token against a case row.
 *  Admin tokens never reach here (role checked before). */
export function ownsCase(analystToken: string | null, caseAnalyst: string, caseId: string): boolean {
  if (!analystToken) return false
  return analystToken === issueAnalystToken(caseAnalyst, caseId)
}

/** v63.2 — VERDICT REVEAL GATE (review item 1).
 *  The final verdict on a case may be written exactly once; a second
 *  submission after seeing the scored result would be an oracle. */
export function verdictWritable(caseStatus: string, hasVerdict: boolean): boolean {
  return caseStatus !== 'closed' && !hasVerdict
}
