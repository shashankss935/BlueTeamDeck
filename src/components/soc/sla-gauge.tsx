'use client'

// ============================================================
// BlueTeamDeck — SLA PRESSURE GAUGE · Signal Desk v6.2 (v221
// Live-Ops). Rail widget under the alert-rate sparkline.
//
// WHAT: the single most at-risk open alert, as a live arc + a
// counting-down readout. One glance answers the desk's most
// important operational question: "how much runway is left on
// the worst signal in my queue?"
//
// HONEST BY CONSTRUCTION:
//   • real store alerts + the platform-wide SLA math (lib/soc/sla
//     — the SAME clock the Command Center and every triage row
//     render, never a parallel calculation);
//   • ranks by pct-used, shows severity + remaining minutes;
//   • renders NOTHING when no open alert carries an SLA target
//     (no fabricated pressure);
//   • the SLA-breach sound cue fires ONCE per alert id (opt-in
//     audio-cue flag, off by default — see audio-cue.ts).
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { slaState, slaTone, fmtSlaMin, type SlaState } from '@/lib/soc/sla'
import { cueSlaBreach } from '@/lib/soc/audio-cue'
import { SEV_GLYPH } from './bits'
import type { AlertView } from '@/lib/soc/store'
import { cn } from '@/lib/utils'

const R = 15
const C = 2 * Math.PI * R

export function SlaGauge() {
  const alerts = useSoc((s) => s.alerts)
  // tick every 10s (readout displays minutes) and pause in background tabs
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      setNow(Date.now())
    }, 10_000)
    return () => clearInterval(t)
  }, [])

  const ranked = useMemo(() => {
    const rows: Array<{ a: AlertView; s: SlaState }> = []
    for (const a of alerts) {
      const s = slaState(a, now)
      if (s) rows.push({ a, s })
    }
    rows.sort((x, y) => y.s.pct - x.s.pct)
    return rows
  }, [alerts, now])

  // breach cue — once per alert id, never per tick
  const cued = useRef<Set<string>>(new Set())
  useEffect(() => {
    for (const r of ranked) {
      if (r.s.breached && !cued.current.has(r.a.id)) {
        cued.current.add(r.a.id)
        cueSlaBreach()
      }
    }
  }, [ranked])

  if (!ranked.length) return null

  const top = ranked[0]
  const tone = slaTone(top.s)
  const remainMin = top.s.slaMin - top.s.ageMin
  const ringColor =
    tone === 'breached' ? 'var(--sev-critical)'
    : tone === 'warn' ? 'var(--orange)'
    : 'var(--cobalt)'
  const atRisk = ranked.filter((r) => slaTone(r.s) !== 'ok').length

  return (
    <div
      className="mx-3 mb-2 rounded-md border border-sd-line bg-sd-surface/60 px-2.5 py-2"
      data-testid="sla-gauge"
      data-tone={tone}
    >
      <div className="mb-1 flex items-center justify-between">
        <span className="eyebrow !text-[9px]">SLA pressure · worst open</span>
        {atRisk > 1 ? (
          <span className="font-mono text-[9px] font-bold text-sd-sec-mid">{atRisk} at risk</span>
        ) : null}
      </div>
      <div className="flex items-center gap-2.5">
        <div
          className={cn('relative shrink-0', tone === 'breached' && 'gauge-breach-pulse')}
          aria-hidden
        >
          <svg viewBox="0 0 40 40" width="38" height="38" className="-rotate-90">
            <circle cx="20" cy="20" r={R} fill="none" stroke="var(--soft)" strokeWidth="3" />
            <circle
              cx="20" cy="20" r={R} fill="none"
              stroke={ringColor}
              strokeWidth="3" strokeLinecap="round"
              className="gauge-arc"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - Math.min(1, top.s.pct / 100))}
            />
          </svg>
          <span className="absolute inset-0 grid place-items-center text-[11px] font-bold text-sd-ink-2">
            {SEV_GLYPH[top.a.severity] ?? '○'}
          </span>
        </div>
        <div className="min-w-0 leading-tight">
          <div
            className={cn(
              'font-mono text-[13px] font-black tabular-nums',
              tone === 'breached' ? 'text-sd-sevcrit' : tone === 'warn' ? 'text-sd-orange-btn' : 'text-sd-cobalt-text',
            )}
          >
            {top.s.breached ? `breached ${fmtSlaMin(top.s.ageMin)} ago` : `${fmtSlaMin(remainMin)} left`}
          </div>
          <div className="truncate text-[10px] text-sd-sec-mid" title={top.a.title}>
            {SEV_GLYPH[top.a.severity] ?? '○'} {top.a.title}
          </div>
        </div>
      </div>
    </div>
  )
}
