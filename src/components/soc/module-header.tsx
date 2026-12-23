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
    <header className={cn('mod-head frame-rule mb-4 pl-3', className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon ? <span aria-hidden className="icon-chip bevel bevel-sm flex h-8 w-8 shrink-0 items-center justify-center">{icon}</span> : null}
          <div className="min-w-0">
            <div className="plate reader-kicker text-sd-sec-mid">{kicker}</div>
            <h1 className="mt-0.5 flex flex-wrap items-center text-balance text-[17px] font-bold leading-tight tracking-[-0.01em] text-sd-ink">
              {title}
              {badge ? <span className="ml-2 align-middle">{badge}</span> : null}
            </h1>
          </div>
        </div>
        {/* v132: on phones the actions drop BELOW the title and wrap —
            shrink-0 forced the row wider than 375px and clipped the
            export buttons off-screen (now unreachable = broken). Below
            sm the actions are full-width so each control keeps its tap
            target; desktop keeps the single right-aligned row. */}
        {actions ? <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:shrink-0">{actions}</div> : null}
      </div>
      {sub ? <p className="mt-2 max-w-[80ch] text-[12px] leading-relaxed text-sd-sec-mid max-lg:text-[13px] max-lg:leading-[1.65]">{sub}</p> : null}
      {/* v190: the frame closes with a teal rule + amber tick (the
          SENTINEL bracket) instead of a plain hairline */}
      <div aria-hidden className="mt-3 flex h-px w-full items-center">
        <span className="h-px w-[calc(100%-14px)] bg-sd-line/70" />
        <span className="ml-auto h-[3px] w-[9px] bg-sd-sevhigh-btn/80" />
      </div>
    </header>
  )
}

/* v100 stat band — one row of hairline-divided stat blocks.
   Wrap in a .pane / .g-card and slot real values from the view.
   items: { label, value, tone?, hint? }
   v103: label truncation fix — the forced one-row `grid-flow-col`
   squeezed 8 cells until labels clipped ("INCIDENTS CLOS…").
   `wrap` lets the grid break rows naturally (2×4 on career,
   one row when few cells), and labels clamp to 2 lines. */
export function ModuleStats({ items, className, cellClassName }: {
  items: Array<{ label: string; value: ReactNode; tone?: string; hint?: string }>
  className?: string
  cellClassName?: string
}) {
  return (
    <div className={cn('grid grid-cols-2 sm:grid-cols-4 lg:grid-flow-col lg:grid-cols-none lg:grid-rows-[repeat(auto-fill,minmax(0,64px))] lg:auto-cols-fr', className)}>
      {items.map((s) => (
        <div key={s.label} className={cn('statcell', cellClassName)} title={s.hint}>
          <div className={cn('font-mono text-[19px] font-bold leading-none tabular-nums text-sd-ink', s.tone)}>
            {s.value}
          </div>
          <div className="line-clamp-2 text-[9px] font-semibold uppercase leading-tight tracking-[0.1em] text-sd-sec-mid">{s.label}</div>
        </div>
      ))}
    </div>
  )
}
