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
    <header className={cn('mod-head mod-head-v10 mb-5 border-b border-sd-line pb-4', className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-3">
          {icon ? (
            <span aria-hidden className="mod-icon-chip flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-sd-line bg-sd-surface text-sd-sec">
              {icon}
            </span>
          ) : null}
          <div className="min-w-0">
            <div className="font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-sd-sec-dim">{kicker}</div>
            <h1 className="mt-0.5 flex flex-wrap items-center gap-2 text-balance text-[20px] font-semibold leading-tight tracking-[-0.02em] text-sd-ink">
              {title}
              {badge ? <span className="align-middle">{badge}</span> : null}
            </h1>
          </div>
        </div>
        {actions ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">{actions}</div> : null}
      </div>
      {sub ? <p className="mt-2 max-w-[74ch] text-[13px] leading-relaxed text-sd-sec-mid">{sub}</p> : null}
    </header>
  )
}

export function ModuleStats({ items, className, cellClassName }: {
  items: Array<{ label: string; value: ReactNode; tone?: string; hint?: string }>
  className?: string
  cellClassName?: string
}) {
  return (
    <div className={cn('stagger-children grid grid-cols-2 divide-y divide-sd-line overflow-hidden rounded-lg border border-sd-line bg-sd-surface sm:grid-cols-4 lg:flex lg:divide-x lg:divide-y-0', className)}>
      {items.map((s) => (
        <div key={s.label} className={cn('flex flex-1 flex-col justify-between gap-1 px-4 py-3 transition-colors duration-150 hover:bg-sd-surface2/60', cellClassName)} title={s.hint}>
          <div className="line-clamp-2 font-mono text-[10.5px] font-medium uppercase leading-tight tracking-[0.06em] text-sd-sec-dim">{s.label}</div>
          <div className={cn('font-mono text-[20px] font-semibold leading-tight tabular-nums text-sd-ink', s.tone)}>
            {s.value}
          </div>
        </div>
      ))}
    </div>
  )
}
