// ============================================================
// CyberRange SOC — v33: shared SLA math
// The response-time targets were born on the Command Center and
// are now a platform-wide contract: the same countdown chips live
// in the dashboard priority queue AND in every triage queue row,
// so the analyst sees the same clock wherever they look.
// Pure functions — usable from server, client and tests.
// ============================================================

import type { AlertView, Incident } from '@/lib/soc/store'

/** Response-time targets in minutes — industry-grade queue SLAs. */
export const SLA_MIN: Record<string, number> = { Critical: 30, High: 240, Medium: 1440 }

/** Alerts that still carry an SLA clock (open + severity has a target). */
export function slaEligible(a: AlertView): boolean {
  return !['Resolved'].includes(a.status) && !!SLA_MIN[a.severity]
}

export interface SlaState {
  slaMin: number
  ageMin: number
  pct: number
  breached: boolean
}

/* v215 (A6): SLA timers start when the alert ENTERS THE ACTIVE SHIFT
 * VIEW, never backdated. The client sets the clock floor once per
 * browser session (sessionStorage-backed — a reload keeps the clock,
 * a fresh session starts it); until then the floor is unset and the
 * server/tests keep the historical createdAt behavior. */
let _clockFloor = 0
export function setSlaClockFloor(epochMs: number): void {
  _clockFloor = Number.isFinite(epochMs) ? epochMs : 0
}
export function slaClockFloor(): number {
  return _clockFloor
}
function slaOrigin(a: Pick<AlertView, 'createdAt'>): number {
  const created = new Date(a.createdAt).getTime()
  return _clockFloor > 0 ? Math.max(created, _clockFloor) : created
}

export function ageMinutes(a: Pick<AlertView, 'createdAt'>, now = Date.now()): number {
  return (now - slaOrigin(a)) / 60000
}

/** SLA readout for one alert, or null when no target applies. */
export function slaState(a: AlertView, now = Date.now()): SlaState | null {
  const slaMin = SLA_MIN[a.severity]
  if (!slaMin || ['Resolved'].includes(a.status)) return null
  const ageMin = ageMinutes(a, now)
  const pct = Math.min(100, (ageMin / slaMin) * 100)
  return { slaMin, ageMin, pct, breached: ageMin >= slaMin }
}

/** compact duration — “1h 40m” / “42m” — used for ages and countdowns */
export function fmtSlaMin(m: number): string {
  // v67: round FIRST, then decompose — Math.round(m % 60) could yield 60
  // and render "1h 60m" for 119.6-120 minute ages
  const t = Math.max(0, Math.round(m))
  if (t < 60) return `${t}m`
  return `${Math.floor(t / 60)}h ${t % 60}m`
}

/** tone bucket for the countdown chip — shared by dashboard + triage rows */
export function slaTone(s: SlaState): 'breached' | 'warn' | 'ok' {
  if (s.breached) return 'breached'
  return s.pct > 60 ? 'warn' : 'ok'
}

/* ---------------- v203: the incident's own SLA clock ----------------
 * Incidents inherit the platform's response-time contract by severity:
 * the Command Center counts queue SLAs per ALERT; the Incident Room now
 * shows the same countdown per INCIDENT — an open Critical incident is
 * a 30-minute clock that does not pause while the analyst thinks about
 * it. Pure — the room renders it from the live incident record. */

/** SLA readout for one incident, or null when closed / no target. */
export function incidentSlaState(inc: Incident, now = Date.now()): SlaState | null {
  if (inc.status === 'Closed') return null
  const slaMin = SLA_MIN[inc.severity]
  if (!slaMin) return null
  const ageMin = (now - new Date(inc.createdAt).getTime()) / 60000
  return { slaMin, ageMin, pct: Math.min(100, (ageMin / slaMin) * 100), breached: ageMin >= slaMin }
}

/** Time-to-respond inside an incident: creation → the first analyst
 * action on the record (timeline entry authored by 'you'). MTTA in the
 * classic sense — how fast the case got hands on keyboard. */
export function incidentMttaMin(inc: Incident): number | null {
  const first = inc.timeline.find((t) => t.by === 'you')
  if (!first) return null
  const mtta = (new Date(first.at).getTime() - new Date(inc.createdAt).getTime()) / 60000
  return mtta < 0 ? null : Math.round(mtta * 10) / 10
}

/** Time-to-resolve: creation → close. Null while the incident is open —
 * the room shows "open for <age>" instead and the SLA chip carries the
 * pressure. Closed incidents display it as the case's MTTR. */
export function incidentMttrMin(inc: Incident): number | null {
  if (inc.status !== 'Closed' || !inc.closedAt) return null
  const mttr = (new Date(inc.closedAt).getTime() - new Date(inc.createdAt).getTime()) / 60000
  return mttr < 0 ? null : Math.round(mttr * 10) / 10
}
