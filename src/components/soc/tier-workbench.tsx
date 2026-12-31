'use client'

// ============================================================
// CyberRange SOC — v65: TIER WORKBENCH.
// The operational tier layer for Alert Triage: pick the seat you
// work (L1 first response / L2 investigate & contain / L3 hunt &
// engineer) and the queue, stats, method and boundaries change to
// match what that seat does in a real company's SOC.
// ============================================================

import { useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { TIER_DEFS, tierStats, tierBadgeClass, tierForAlert, type SocTier } from '@/lib/soc/tiers'
import { cn } from '@/lib/utils'
import { CheckCircle2, Circle, ShieldAlert, Terminal, ArrowUpCircle, Lock, ChevronDown, ChevronRight } from 'lucide-react'
import type { AlertView } from '@/lib/soc/store'

export type TierSeat = SocTier | 'off'
const TIER_KEY = 'soc-triage-seat'

export function loadTierSeat(): TierSeat {
  try {
    const v = window.localStorage.getItem(TIER_KEY)
    if (v === 'L1' || v === 'L2' || v === 'L3' || v === 'off') return v
  } catch { /* private mode / SSR */ }
  return 'off'
}

export function saveTierSeat(v: TierSeat): void {
  try { window.localStorage.setItem(TIER_KEY, v) } catch { /* private mode */ }
}

/** Seat switcher + live per-tier queue stats. */
export function TierSwitcher({ seat, onChange }: { seat: TierSeat; onChange: (v: TierSeat) => void }) {
  const { alerts, setView } = useSoc()
  const stats = useMemo(() => {
    const st = tierStats(alerts.map((a) => ({ ...a, escalationTier: undefined })))
    const allOpen = (['L1', 'L2', 'L3'] as const).reduce((sum, t) => sum + st[t].open, 0)
    return { ...st, L3: { total: st.L3.total, open: allOpen } }
  }, [alerts])
  const seats: Array<{ v: TierSeat; label: string }> = [
    { v: 'off', label: 'All' },
    { v: 'L1', label: 'L1' },
    { v: 'L2', label: 'L2' },
    { v: 'L3', label: 'L3' },
  ]
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="flex items-center gap-1 text-[10.5px] font-medium text-sd-sec-dim">
        <ShieldAlert className="h-3 w-3" />
        <span className="uppercase tracking-wider">Seat</span>
      </div>
      <div className="flex items-center gap-0.5 rounded-md border border-sd-line bg-sd-surface2/80 p-0.5" role="group" aria-label="Operational tier seat">
        {seats.map((s) => (
          <button
            key={s.v}
            onClick={() => onChange(s.v)}
            className={cn(
              'rounded px-2 min-h-[22px] text-[10.5px] font-semibold tracking-wide transition-colors whitespace-nowrap',
              seat === s.v ? 'bg-sd-orange-btn text-sd-on-orange' : 'text-sd-sec-mid hover:text-sd-ink',
            )}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="hidden items-center gap-1 font-mono text-[10px] text-sd-sec-dim xl:flex">
        {(['L1', 'L2', 'L3'] as const).map((t) => (
          <button
            key={t}
            onClick={() => onChange(t)}
            title={`${TIER_DEFS[t].seat} — ${stats[t].open} open of ${stats[t].total}`}
            className={cn('rounded px-1.5 py-0.5 transition-colors hover:bg-sd-surface2 hover:text-sd-ink', seat === t && 'bg-sd-surface2 font-semibold text-sd-ink')}
          >
            {t} {stats[t].open}/{stats[t].total}
          </button>
        ))}
      </div>
      {seat === 'L3' ? (
        <button onClick={() => setView('terminal')} className="ml-auto inline-flex items-center gap-1 rounded-md border border-sd-line bg-sd-surface px-2 py-0.5 font-mono text-[10px] font-medium text-sd-cobalt-text hover:border-sd-soft">
          <Terminal className="h-2.5 w-2.5" /> Terminal
        </button>
      ) : null}
    </div>
  )
}

/** Compact seat brief — defaults collapsed so raw logs & evidence sit above the fold. */
export function TierWorkbench({ seat, alert }: { seat: TierSeat; alert: AlertView | null }) {
  const [expanded, setExpanded] = useState(false)
  if (seat === 'off') return null
  const def = TIER_DEFS[seat]
  const routing = alert ? tierForAlert({ ...alert, escalationTier: undefined }) : null
  const done = new Set(alert?.checklistDone ?? [])
  const stepState = (i: number): boolean => {
    if (!alert) return false
    const map = ['validate', 'enrich', 'classify', 'document', 'escalate']
    return done.has(map[i] ?? '') || done.has(`step-${i + 1}`)
  }
  return (
    <div className="rounded-lg border border-sd-line bg-sd-surface2/45">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full flex-wrap items-center gap-2 px-3 py-2 text-left text-[11.5px] transition-colors hover:bg-sd-surface2/80"
        aria-expanded={expanded}
      >
        {expanded ? <ChevronDown className="h-3.5 w-3.5 shrink-0 text-sd-sec-mid" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0 text-sd-sec-mid" />}
        <span className={cn('rounded border px-1.5 py-px font-mono text-[10px] font-semibold', tierBadgeClass(seat))}>{seat}</span>
        <span className="font-semibold text-sd-ink">{def.seat}</span>
        {routing && alert ? (
          <span className="truncate font-mono text-[10px] text-sd-sec-dim" title={routing.reason}>
            · queue: {routing.tier}
          </span>
        ) : null}
        <span className="ml-auto text-[10.5px] font-medium text-sd-sec-mid">{expanded ? 'Hide brief' : 'Seat method & boundaries'}</span>
      </button>
      {expanded ? (
        <div className="space-y-2.5 border-t border-sd-line px-3 py-2.5">
          <p className="text-[11.5px] leading-relaxed text-sd-sec">{def.mission}</p>
          <ol className="space-y-1">
            {def.workflow.map((w, i) => (
              <li key={i} className="flex items-start gap-2 text-[11px] leading-snug text-sd-sec-strong">
                {alert
                  ? (stepState(i) ? <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-sd-mint" /> : <Circle className="mt-0.5 h-3 w-3 shrink-0 text-sd-sec-dim" />)
                  : <span className="mt-0.5 font-mono text-[10px] text-sd-sec-dim">{i + 1}.</span>}
                <span>{w}</span>
              </li>
            ))}
          </ol>
          <div className="border-t border-sd-line pt-2">
            <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-sd-sec-dim">
              <Lock className="h-2.5 w-2.5" /> Boundaries
            </div>
            <ul className="space-y-0.5">
              {def.boundaries.map((b, i) => (
                <li key={i} className="text-[10.5px] leading-snug text-sd-sec-mid">· {b}</li>
              ))}
            </ul>
          </div>
          {seat === 'L1' && alert?.severity === 'Critical' ? (
            <div className="rounded border border-sd-sevcrit-btn-soft/35 bg-sd-sevcrit-btn-soft/10 px-2.5 py-1.5 text-[10.5px] font-medium text-sd-sevcrit">
              P1 critical in L1 seat: escalate for L2 second opinion before closing.
            </div>
          ) : null}
          {seat === 'L2' && routing?.tier === 'L2' && alert && !alert.containment.length ? (
            <div className="flex items-center gap-1.5 rounded border border-sd-line bg-sd-surface px-2.5 py-1.5 text-[10.5px] font-medium text-sd-sevhigh-text">
              <ArrowUpCircle className="h-3 w-3" /> No containment executed yet on this incident.
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
