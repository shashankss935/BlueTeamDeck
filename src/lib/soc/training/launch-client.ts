'use client'

import { useSoc } from '@/store/soc-client'
import type { TrainingSelection } from './types'

interface LaunchDeps {
  setView: (v: 'training') => void
  setTrainingPreset: (p: TrainingSelection | null) => void
  pushNotif: (sev: 'crit' | 'ok' | 'info' | 'warn', title: string, msg?: string) => void
  label?: string
}

/**
 * Start a specific Training Lab scenario (preserving templateKey / seed / mode),
 * stash the hydrated { active, alerts } response in memory for a 0ms handoff,
 * and navigate directly into the live scenario workspace.
 */
export async function launchTrainingScenario(
  selection: TrainingSelection,
  deps: LaunchDeps,
): Promise<boolean> {
  const { autoStart: _ignored, ...payload } = selection
  void _ignored
  const name = deps.label ?? payload.templateKey ?? 'training scenario'
  try {
    const r = await fetch('/api/soc/training', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'start', selection: payload }),
    })
    if (r.ok) {
      try {
        const j = (await r.json()) as {
          instance?: Record<string, unknown>
          decisions?: unknown[]
          alerts?: Record<string, unknown>
        }
        if (j?.instance) {
          useSoc.getState().setTrainingLaunchCache({
            active: { ...j.instance, decisions: j.decisions ?? j.instance.decisions ?? [] },
            alerts: j.alerts ?? {},
          })
        }
      } catch { /* fall back to normal TrainingView load */ }
      deps.setTrainingPreset(null)
      deps.setView('training')
      return true
    }
    let detail = `HTTP ${r.status}`
    try {
      const j = (await r.json()) as { error?: string; message?: string }
      if (j?.error || j?.message) detail = `${detail} — ${j.error ?? j.message}`
    } catch { /* response body was not JSON */ }
    deps.pushNotif('crit', `Could not launch ${name}`, detail)
    return false
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'network error'
    deps.pushNotif('crit', `Could not launch ${name}`, msg)
    return false
  }
}
