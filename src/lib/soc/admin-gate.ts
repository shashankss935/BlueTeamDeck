// ============================================================
// v199 — admin-token gate for destructive platform actions.
//
// The debug 'reset' action (`POST /api/soc/action {type:'reset'}`)
// wipes the whole learner profile with no authentication — flagged
// in FEATURE_STATUS as a debug risk. This module extracts the same
// pattern the platform already uses on /intel/keys and the
// investigation routes, so it can be unit-tested:
//
//   * SOC_ADMIN_TOKEN configured → reset REQUIRES the
//     x-soc-admin-token header (timing-safe compare).
//   * No token configured → local-only training default stays open
//     (single-user training box), logged loudly on first use.
// ============================================================
import { timingSafeEqual } from 'crypto'

export interface AdminGateResult {
  ok: boolean
  /** 'admin-token-required' | null (ok) */
  reason: string | null
}

export function adminTokenConfigured(): string | undefined {
  const t = process.env.SOC_ADMIN_TOKEN
  return t && t.length >= 8 ? t : undefined
}

/** Timing-safe compare of the presented header against the configured
 *  token. Empty presentation only "matches" an unset token, which the
 *  caller handles before reaching here. */
export function adminGateOk(req: { headers: { get(name: string): string | null } }): AdminGateResult {
  const want = adminTokenConfigured()
  if (!want) return { ok: true, reason: null }
  const got = req.headers.get('x-soc-admin-token') ?? ''
  const a = Buffer.from(got)
  const b = Buffer.from(want)
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, reason: 'admin-token-required' }
  }
  return { ok: true, reason: null }
}
