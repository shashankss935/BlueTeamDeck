// ============================================================
// BlueTeamDeck SOC Simulator — shared module header (v190 SENTINEL frame)
// The v97 masthead (kicker + display-gradient title + gradient
// rule) was the old identity's biggest tell: every module opened
// with the same tall decorative block. The v190 SENTINEL frame is
// console-grade with the bracket signature (teal left rule +
// amber tick closing the header):
//   [icon chip] GROUP ⟶ TITLE [badge]        [actions…]
//   ────────────────────────────────────────────────────────────
// Left column: micro kicker over a tight bold title. Right: the
// view's actions at h-8 density. A solid hairline closes the
// frame. Same prop API as v97 — all 16 call sites keep working.
//   <ModuleHeader kicker icon title sub actions badge />
// Also exports ModuleStats: the hairline-divided KPI strip views
// slot real numbers into (one row, tabular mono values, micro
// labels — the v100 stat-band primitive).
// ============================================================

import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function ModuleHeader({ kicker, icon, title, sub, actions, badge, className }: {
  kicker: string
  icon?: ReactNode
  title: string
  sub?: ReactNode
  /** right-aligned controls (filters, buttons) — stays on the title row */
  actions?: ReactNode
  /** small inline chip after the title (e.g. TaHiTI on Threat Hunt) */
  badge?: ReactNode
  className?: string
}) {
  return (
    <header className={cn('mod-head mb-4 pl-3 border-l-2 border-sd-cobalt/60', className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon ? <span aria-hidden className="icon-chip bevel bevel-sm flex h-9 w-9 shrink-0 items-center justify-center">{icon}</span> : null}
          <div className="min-w-0">
            <div className="plate reader-kicker text-sd-sec-mid">{kicker}</div>
            <h1 className="mt-0.5 flex flex-wrap items-center text-balance text-[19px] font-bold leading-tight tracking-[-0.02em] text-sd-ink">
              {title}
              {badge ? <span className="ml-2 align-middle">{badge}</span> : null}
            </h1>
          </div>
        </div>
        {actions ? <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:shrink-0">{actions}</div> : null}
      </div>
      {sub ? <p className="mt-2 max-w-[76ch] text-[13px] leading-relaxed text-sd-sec-mid">{sub}</p> : null}
      <div aria-hidden className="mt-3 flex h-px w-full items-center">
        <span className="h-px w-[calc(100%-14px)] bg-sd-line/80" />
        <span className="ml-auto h-[3px] w-[10px] rounded-[1px] bg-sd-orange-btn" />
      </div>
    </header>
  )
}

export function ModuleStats({ items, className, cellClassName }: {
  items: Array<{ label: string; value: ReactNode; tone?: string; hint?: string }>
  className?: string
  cellClassName?: string
}) {
  return (
    <div className={cn('grid grid-cols-2 sm:grid-cols-4 lg:grid-flow-col lg:grid-cols-none lg:auto-cols-fr', className)}>
      {items.map((s) => (
        <div key={s.label} className={cn('statcell flex flex-col justify-between gap-1', cellClassName)} title={s.hint}>
          <div className={cn('font-mono text-[20px] font-bold leading-none tabular-nums text-sd-ink', s.tone)}>
            {s.value}
          </div>
          <div className="line-clamp-2 font-mono text-[10.5px] font-semibold uppercase leading-tight tracking-[0.08em] text-sd-sec-mid">{s.label}</div>
        </div>
      ))}
    </div>
  )
}
