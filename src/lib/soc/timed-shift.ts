// ============================================================
// SOC Simulator — Configurable Timed Shift (v171, P5)
// ------------------------------------------------------------
// The existing auto shift window (v75) keeps running untouched for
// live ops. This module adds the TRAINING shift: an explicitly started,
// TIME-BOXED session with
//   • a configurable duration (15/30/60/90 min or custom minutes)
//   • a scenario POOL focus (which alert categories the shift draws
//     from — 'all' = the live queue)
//   • an SLA clock per picked-up alert (challenge mode: a pick-up
//     window + a resolution window, derived from severity)
// SLA budgets per severity: the classic SOC L1 escalation ladder.
// Pure module: the store + route wire it to the UI shell.
// ============================================================

export interface ShiftConfig {
  /** planned duration in minutes. */
  minutes: number
  /** the alert categories this shift draws from ('all' = live queue). */
  poolFocus: string[] // 'all' | category names
  /** SLA clock on: alerts picked up during the shift have resolution SLAs. */
  slaEnabled: boolean
  /** startedAt ISO — set by the store when the shift opens. */
  startedAt?: string
}

export const SHIFT_PRESETS: Array<{ id: string; label: string; minutes: number; slaEnabled: boolean; blurb: string }> = [
  { id: 'sprint', label: 'Sprint · 15 min', minutes: 15, slaEnabled: true, blurb: 'A quick burn-down drill: fast SLA ladder, no slack.' },
  { id: 'standard', label: 'Standard · 30 min', minutes: 30, slaEnabled: true, blurb: 'The default training block — balanced queue pressure.' },
  { id: 'full', label: 'Full shift · 60 min', minutes: 60, slaEnabled: true, blurb: 'An hour at the desk: queue + campaign chains + handoff notes.' },
  { id: 'extended', label: 'Extended · 90 min', minutes: 90, slaEnabled: false, blurb: 'Long-haul mode with SLA clock off — depth over speed.' },
]

/** SLA budgets (seconds) from pick-up to resolution, per severity. */
export const SLA_SECONDS: Record<string, { pickup: number; resolve: number }> = {
  Critical: { pickup: 60, resolve: 1800 },
  High: { pickup: 300, resolve: 3600 },
  Medium: { pickup: 900, resolve: 7200 },
  Low: { pickup: 1800, resolve: 14400 },
  Info: { pickup: 3600, resolve: 28800 },
}

export function slaFor(sev: string): { pickup: number; resolve: number } {
  return SLA_SECONDS[sev] ?? SLA_SECONDS.Info!
}

/** A timed shift's live state (kept in the store; persisted at end). */
export interface TimedShiftState {
  config: ShiftConfig
  startedAt: string
  /** pick-ups this shift: alertId → epoch-ms at pick-up. */
  pickups: Record<string, number>
  /** resolutions this shift: alertId → { epoch-ms, withinSla }. */
  resolved: Record<string, { at: number; withinSla: boolean }>
}

/** Remaining ms in the shift (clamped at 0). */
export function remainingMs(st: TimedShiftState, now: number): number {
  return Math.max(0, (new Date(st.startedAt).getTime() + st.config.minutes * 60_000) - now)
}

/** true when the clock has run out. */
export function expired(st: TimedShiftState, now: number): boolean {
  return remainingMs(st, now) === 0
}

/** Record a pick-up (startInvestigation) — returns the SLA budget or null
 *  when the shift has SLA off or the pool focus excludes the alert. */
export function recordPickup(st: TimedShiftState, alertId: string, severity: string, now: number, category?: string): { pickup: number; resolve: number } | null {
  st.pickups[alertId] = now
  if (!st.config.slaEnabled) return null
  if (st.config.poolFocus.length && !st.config.poolFocus.includes('all') && category && !st.config.poolFocus.includes(category)) return null
  return slaFor(severity)
}

/** Record a resolution (classify/close) — returns whether it landed within
 *  the severity's resolution SLA. */
export function recordResolve(st: TimedShiftState, alertId: string, severity: string, now: number): boolean {
  const picked = st.pickups[alertId]
  const budget = slaFor(severity).resolve
  const withinSla = picked != null && now - picked <= budget * 1000
  st.resolved[alertId] = { at: now, withinSla }
  return withinSla
}

/** Shift summary at close — the KPI block the debrief renders. */
export interface ShiftSummary {
  minutes: number
  pickups: number
  resolved: number
  withinSla: number
  slaCompliancePct: number | null // null when slaEnabled=false or no resolutions
  expiredPickups: number // picked up but never resolved before the box ended
}

export function summarize(st: TimedShiftState): ShiftSummary {
  const pickups = Object.keys(st.pickups).length
  const resolvedEntries = Object.values(st.resolved)
  const withinSla = resolvedEntries.filter((r) => r.withinSla).length
  return {
    minutes: st.config.minutes,
    pickups,
    resolved: resolvedEntries.length,
    withinSla,
    slaCompliancePct: st.config.slaEnabled && resolvedEntries.length ? Math.round((withinSla / resolvedEntries.length) * 100) : null,
    expiredPickups: pickups - resolvedEntries.length,
  }
}

/** Validate + normalize a shift start payload. */
export function normalizeShiftConfig(input: { minutes?: unknown; poolFocus?: unknown; slaEnabled?: unknown }): { ok: true; config: ShiftConfig } | { ok: false; error: string } {
  const minutes = Number(input.minutes)
  if (!Number.isFinite(minutes) || minutes < 5 || minutes > 240) return { ok: false, error: 'shift length must be 5–240 minutes' }
  const poolRaw = Array.isArray(input.poolFocus) ? (input.poolFocus as unknown[]).map(String) : []
  const poolFocus = poolRaw.length ? poolRaw.map((p) => p.trim()).filter(Boolean).slice(0, 8) : ['all']
  return { ok: true, config: { minutes: Math.round(minutes), poolFocus, slaEnabled: input.slaEnabled !== false } }
}
