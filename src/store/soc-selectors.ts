'use client'

// ============================================================
// v147a (audit P0-1) — single source of truth selectors.
//
// The audit's 12+ data bugs trace to three habits this module
// removes:
//   1. SIX sites each recomputed "XP" their own way — progress.xp
//      + labXp added independently (and two sites showed raw
//      progress.xp), so the same session displayed different XP
//      on different pages;
//   2. "total alerts" was rendered from alerts.length — but the
//      wire ships the newest 100 (wire diet), so that number
//      silently CAPPED, disagreeing with metrics.openAlerts;
//   3. accuracy recomputed per call with different zero-guards.
//
// Every metric now resolves through ONE selector here, reading the
// zustand useSoc store (fed by getFullState, the platform's single
// server producer). Components consume selectors, never raw fields.
//
// Client-only (uses useSoc). No new state — derivation only.
// ============================================================

import { useMemo } from 'react'
import { useSoc } from '@/store/soc-client'
import { useLabXp } from '@/components/soc/use-lab-xp'

/**
 * Classification accuracy: triaged_correct / triaged_total.
 * ZERO TRIAGES → null (render "—"), never 0%-or-100% fiction:
 * the audit's "100% after a single triage" came from callers
 * each inventing their own guard (or none) around this division.
 */
export function useAccuracy(): number | null {
  const correct = useSoc((s) => s.progress?.correctTriages ?? 0)
  const total = useSoc((s) => s.progress?.totalTriages ?? 0)
  return useMemo(() => (total === 0 ? null : Math.round((correct / total) * 100)), [correct, total])
}

/** Raw engine XP (progress.xp) — the persisted career number. */
export function useEngineXp(): number {
  return useSoc((s) => s.progress?.xp ?? 0)
}

/** TOTAL visible XP: engine career XP + Investigation School lab XP.
 *  ONE definition for every page — header, home, career, dashboard,
 *  terminal, lessons all render this and nothing else. */
export function useTotalXp(): number {
  const engineXp = useSoc((s) => s.progress?.xp ?? 0)
  const labXp = useLabXp()
  return engineXp + labXp
}

/** Alerts the analyst has classified (triaged_total). */
export function useTriagedCount(): number {
  return useSoc((s) => s.progress?.totalTriages ?? 0)
}

/** OPEN alerts (not Resolved) — the server's count, never a
 *  client-side recount over the 100-alert wire window. */
export function useOpenAlerts(): number {
  return useSoc((s) => s.metrics?.openAlerts ?? 0)
}

/** TRUE total alerts ingested (metrics.pool). alerts.length on the
 *  client is a capped window — this is the real estate size. */
export function useAlertsTotal(): number {
  return useSoc((s) => s.metrics?.pool ?? 0)
}

/** Active (non-Closed) incidents — server count. */
export function useActiveIncidents(): number {
  return useSoc((s) => s.metrics?.activeIncidents ?? 0)
}
