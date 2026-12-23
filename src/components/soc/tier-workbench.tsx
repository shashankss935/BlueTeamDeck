'use client'

// ============================================================
// CyberRange SOC — v65: TIER WORKBENCH.
// The operational tier layer for Alert Triage: pick the seat you
// work (L1 first response / L2 investigate & contain / L3 hunt &
// engineer) and the queue, stats, method and boundaries change to
// match what that seat does in a real company's SOC.
// ============================================================

import { useMemo } from 'react'
import { useSoc } from '@/store/soc-client'
import { TIER_DEFS, tierStats, tierBadgeClass, tierForAlert, type SocTier } from '@/lib/soc/tiers'
import { cn } from '@/lib/utils'
import { CheckCircle2, Circle, ShieldAlert, Terminal, ArrowUpCircle, Lock } from 'lucide-react'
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
    // L3 works the BACKLOG (everything, ranked by hunt value) — its chip
    // shows the whole open queue, not just strictly-owned alerts
    const allOpen = (['L1', 'L2', 'L3'] as const).reduce((sum, t) => sum + st[t].open, 0)
    return { ...st, L3: { total: st.L3.total, open: allOpen } }
  }, [alerts])
  const seats: Array<{ v: TierSeat; label: string }> = [
    { v: 'off', label: 'Full queue' },
    { v: 'L1', label: 'L1 Triage' },
    { v: 'L2', label: 'L2 Responder' },
    { v: 'L3', label: 'L3 Hunter' },
  ]
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sd-line bg-sd-surface/40 px-3 py-2">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sd-sec">
        <ShieldAlert className="h-3.5 w-3.5 text-sd-sevhigh" />
        <span className="uppercase tracking-wider">Operate as</span>
      </div>
      <div className="flex items-center gap-0.5 rounded-md border border-sd-line bg-sd-surface p-0.5" role="group" aria-label="Operational tier seat">
        {seats.map((s) => (
          <button
            key={s.v}
            onClick={() => onChange(s.v)}
            className={cn(
              'rounded px-2.5 min-h-[24px] text-[10px] font-bold uppercase tracking-wide transition-colors',
              seat === s.v ? 'bg-sd-sevhigh-btn text-sd-on-orange' : 'text-sd-sec-mid hover:text-sd-ink-2',
            )}
          >
            {s.label}
          </button>
        ))}
      </div>
      {/* live per-tier load — click a chip to sit in that seat */}
      <div className="flex items-center gap-1">
        {(['L1', 'L2', 'L3'] as const).map((t) => (
          <button
            key={t}
            onClick={() => onChange(t)}
            title={`${TIER_DEFS[t].seat} — ${stats[t].open} open of ${stats[t].total}`}
            className={cn('rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold transition-opacity', tierBadgeClass(t), seat !== t && 'opacity-50 hover:opacity-100')}
          >
            {t} {stats[t].open}/{stats[t].total}
          </button>
        ))}
      </div>
      <span className="ml-auto hidden font-mono text-[9px] text-sd-sec-dim lg:inline">
        {seat !== 'off' ? TIER_DEFS[seat].sla : 'no seat selected — the full live queue'}
        {seat === 'L3' ? (
          <button onClick={() => setView('terminal')} className="ml-2 rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] text-sd-cobalt-text hover:border-sd-cobalt-deep/60">
            <Terminal className="mr-0.5 inline h-2.5 w-2.5" />hunt in SIEM terminal
          </button>
        ) : null}
      </span>
    </div>
  )
}

/** The seat's method card: mission, workflow checklist (tied to the
 *  selected alert's real checklist state where it maps), boundaries. */
export function TierWorkbench({ seat, alert }: { seat: TierSeat; alert: AlertView | null }) {
  if (seat === 'off') return null
  const def = TIER_DEFS[seat]
  const routing = alert ? tierForAlert({ ...alert, escalationTier: undefined }) : null
  // L1's workflow steps map onto the alert checklist the platform tracks
  const done = new Set(alert?.checklistDone ?? [])
  const stepState = (i: number): boolean => {
    if (!alert) return false
    // L1 steps 1-3 + 5 map to tracked checklist ids; step 4 is the note
    const map = ['validate', 'enrich', 'classify', 'document', 'escalate']
    return done.has(map[i] ?? '') || done.has(`step-${i + 1}`)
  }
  return (
    <div className="space-y-2 rounded-lg border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/[0.04] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold', tierBadgeClass(seat))}>{seat}</span>
        <span className="text-xs font-semibold text-sd-ink">{def.seat}</span>
        {routing && alert ? (
          <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px]', tierBadgeClass(routing.tier))} title={routing.reason}>
            this alert: {routing.tier} — {routing.reason}
          </span>
        ) : null}
      </div>
      <p className="text-[11px] leading-relaxed text-sd-sec">{def.mission}</p>
      <div>
        <div className="mb-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">Method — work it in order</div>
        <ol className="space-y-1">
          {def.workflow.map((w, i) => (
            <li key={i} className="flex items-start gap-1.5 text-[11px] leading-snug text-sd-sec-strong">
              {alert
                ? (stepState(i) ? <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-sd-mint" /> : <Circle className="mt-0.5 h-3 w-3 shrink-0 text-sd-line-soft" />)
                : <span className="mt-0.5 font-mono text-[9px] text-sd-sec-dim">{i + 1}.</span>}
              <span>{w}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="rounded border border-sd-line bg-sd-surface/60 p-2">
        <div className="mb-1 flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">
          <Lock className="h-2.5 w-2.5" /> Boundaries — what this seat does NOT do
        </div>
        <ul className="space-y-0.5">
          {def.boundaries.map((b, i) => (
            <li key={i} className="text-[10px] leading-snug text-sd-sec-mid">· {b}</li>
          ))}
        </ul>
      </div>
      {seat === 'L1' && alert?.severity === 'Critical' ? (
        <div className="rounded border border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 px-2 py-1.5 text-[10px] font-semibold text-sd-sevcrit">
          P1 critical in the L1 seat: escalate immediately — never close Critical without an L2 second opinion.
        </div>
      ) : null}
      {seat === 'L2' && routing?.tier === 'L2' && alert && !alert.containment.length ? (
        <div className="flex items-center gap-1.5 rounded border border-sd-orange-btn/40 bg-sd-orange-btn/10 px-2 py-1.5 text-[10px] font-semibold text-sd-orange-ink">
          <ArrowUpCircle className="h-3 w-3" /> No containment executed yet on this incident — work method step 3.
        </div>
      ) : null}
    </div>
  )
}
