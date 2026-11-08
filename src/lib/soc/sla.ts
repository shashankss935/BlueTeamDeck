// ============================================================
// CyberRange SOC — v33: shared SLA math
// The response-time targets were born on the Command Center and
// are now a platform-wide contract: the same countdown chips live
// in the dashboard priority queue AND in every triage queue row,
// so the analyst sees the same clock wherever they look.
// Pure functions — usable from server, client and tests.
// ============================================================

import type { PlatformAlert } from '@/lib/soc/store'

/** Response-time targets in minutes — industry-grade queue SLAs. */
export const SLA_MIN: Record<string, number> = { Critical: 30, High: 240, Medium: 1440 }

/** Alerts that still carry an SLA clock (open + severity has a target). */
export function slaEligible(a: PlatformAlert): boolean {
  return !['Resolved'].includes(a.status) && !!SLA_MIN[a.severity]
}

export interface SlaState {
  slaMin: number
  ageMin: number
  pct: number
  breached: boolean
}

export function ageMinutes(a: Pick<PlatformAlert, 'createdAt'>, now = Date.now()): number {
  return (now - new Date(a.createdAt).getTime()) / 60000
}

/** SLA readout for one alert, or null when no target applies. */
export function slaState(a: PlatformAlert, now = Date.now()): SlaState | null {
  const slaMin = SLA_MIN[a.severity]
  if (!slaMin || ['Resolved'].includes(a.status)) return null
  const ageMin = ageMinutes(a, now)
  const pct = Math.min(100, (ageMin / slaMin) * 100)
  return { slaMin, ageMin, pct, breached: ageMin >= slaMin }
}

/** compact duration — “1h 40m” / “42m” — used for ages and countdowns */
export function fmtSlaMin(m: number): string {
  if (m < 0) return '0m'
  return m < 60 ? `${Math.round(m)}m` : `${Math.floor(m / 60)}h ${Math.round(m % 60)}m`
}

/** tone bucket for the countdown chip — shared by dashboard + triage rows */
export function slaTone(s: SlaState): 'breached' | 'warn' | 'ok' {
  if (s.breached) return 'breached'
  return s.pct > 60 ? 'warn' : 'ok'
}
