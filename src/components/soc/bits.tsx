'use client'

// ============================================================
// SOC Simulator — shared presentational bits
// ============================================================

import { cn } from '@/lib/utils'
import type { Severity, AlertStatus, GroundTruth } from '@/lib/soc/shared/ids'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Target } from 'lucide-react'

// ============================================================
// v20 interaction primitives — count-up numbers, hover lift,
// panel glow. Pure client JS, no dependencies.
// ============================================================

export function useCountUp(target: number, duration = 500): number {
  const [value, setValue] = useState(target)
  const prevRef = useRef(target)
  useEffect(() => {
    const from = prevRef.current
    prevRef.current = target
    if (from === target) return
    const reduced =
      typeof window === 'undefined' ||
      document.documentElement.dataset.motion === 'off' ||
      document.documentElement.dataset.motion === 'reduced' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      const raf = requestAnimationFrame(() => setValue(target))
      return () => cancelAnimationFrame(raf)
    }
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setValue(Math.round(from + (target - from) * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])
  return value
}

export const SEV_ORDER: Severity[] = ['Critical', 'High', 'Medium', 'Low', 'Info']

/** Signal Desk v6.1 — the severity glyph language: ▲◆●■ */
export const SEV_GLYPH: Record<string, string> = {
  Critical: '▲', High: '◆', Medium: '●', Low: '■', Info: '○',
}

export function sevColor(s: string): string {
  switch (s) {
    case 'Critical': return 'text-sd-sevcrit'
    case 'High': return 'text-sd-orange-btn'
    case 'Medium': return 'text-sd-sevhigh'
    case 'Low': return 'text-sd-sevlow-deep'
    default: return 'text-sd-sec'
  }
}

export function sevBg(s: string): string {
  switch (s) {
    case 'Critical': return 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit border-sd-sevcrit-btn-soft/30'
    case 'High': return 'bg-sd-orange-btn/15 text-sd-orange-btn border-sd-orange-btn/30'
    case 'Medium': return 'bg-sd-sevhigh-btn-yellow/15 text-sd-sevhigh border-sd-sevhigh-btn-yellow/30'
    case 'Low': return 'bg-sd-sevlow/15 text-sd-sevlow-deep border-sd-sevlow/30'
    default: return 'bg-sd-sec-mid/15 text-sd-sec border-sd-sec-mid/30'
  }
}

/** Signal Desk severity chip — the design preview's .sev-chip idiom:
 * hairline pill, glyph, mono-numeric tracking, token-driven ink. */
export function SeverityBadge({ s, className }: { s: string; className?: string }) {
  const tone =
    s === 'Critical' ? 'sev-chip crit'
    : s === 'High' ? 'sev-chip high'
    : s === 'Medium' ? 'sev-chip med'
    : s === 'Low' ? 'sev-chip low'
    : 'sev-chip'
  return (
    <span className={cn(tone, className)}>
      {SEV_GLYPH[s] ?? '○'} {s}
    </span>
  )
}

export function StatusBadge({ s }: { s: AlertStatus }) {
  const map: Record<AlertStatus, string> = {
    New: 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit border-sd-sevcrit-btn-soft/30',
    Investigating: 'bg-sd-sevhigh-btn-yellow/15 text-sd-sevhigh border-sd-sevhigh-btn-yellow/30',
    Classified: 'bg-sd-mint/15 text-sd-mint border-sd-mint/30',
    Escalated: 'bg-sd-orange-btn/15 text-sd-orange-btn border-sd-orange-btn/30',
    Resolved: 'bg-sd-mint/15 text-sd-mint border-sd-mint/30',
  }
  return (
    <span className={cn('inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider', map[s])}>
      {s}
    </span>
  )
}

export function GroundTruthBadge({ g }: { g: GroundTruth }) {
  const map: Record<GroundTruth, string> = {
    'True Positive': 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit border-sd-sevcrit-btn-soft/30',
    'False Positive': 'bg-sd-sec-mid/15 text-sd-sec border-sd-sec-mid/30',
    'Benign True Positive': 'bg-sd-mint/15 text-sd-mint border-sd-mint/30',
  }
  return (
    <span className={cn('inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold', map[g])}>
      {g}
    </span>
  )
}

// v32: micro trend line for KPI cards — a tiny inline SVG sparkline
// (no chart lib: 20 points max, pure path, non-scaling stroke).
export function Spark({ points, stroke, className }: { points: number[]; stroke: string; className?: string }) {
  if (points.length < 2) return null
  const w = 100
  const h = 30
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1
  const step = w / (points.length - 1)
  const y = (p: number) => h - 4 - ((p - min) / span) * (h - 8)
  const coords = points.map((p, i) => `${(i * step).toFixed(1)},${y(p).toFixed(1)}`)
  const d = coords.join(' ')
  const areaPath = `M 0,${h} L ${coords.join(' L ')} L ${w},${h} Z`
  const lx = w
  const ly = y(points[points.length - 1])
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={cn('mt-2 h-7 w-full overflow-visible', className)} aria-hidden>
      <path d={areaPath} fill={stroke} fillOpacity={0.1} className="btd-spark-area" />
      <polyline
        points={d}
        pathLength={1}
        fill="none"
        stroke={stroke}
        strokeWidth={1.65}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        className="btd-spark-line"
      />
      <circle cx={lx} cy={ly} r={2.2} fill={stroke} fillOpacity={0.35} className="btd-spark-ping" />
      <circle cx={lx} cy={ly} r={2.1} fill={stroke} />
    </svg>
  )
}

/** v35 → v7: the cobalt evidence ink — sparklines/streams default (theme-adaptive) */
export const ACCENT_INK = 'var(--cobalt)'

export interface KpiDelta {
  text: string
  dir: 'up' | 'down' | 'flat'
  /** good = the movement is operationally desirable (criticals down, accuracy up…) */
  good?: boolean
}

export function KpiCard({ label, value, sub, tone, icon, spark, sparkColor, delta, target }: {
  label: string; value: ReactNode; sub?: string; tone?: string; icon?: ReactNode
  spark?: number[]; sparkColor?: string; delta?: KpiDelta; target?: string
}) {
  const numeric = typeof value === 'number' ? value : null
  const counted = useCountUp(numeric ?? 0)
  return (
    <div data-rim className="kpi-v10 flex h-full min-h-[128px] flex-col rounded-lg border border-sd-line bg-sd-surface p-3.5 sm:min-h-[164px] sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-sd-sec-mid">{label}</div>
        {icon ? (
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-sd-sec-mid transition-transform duration-200 group-hover:scale-105">{icon}</div>
        ) : null}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <div className={cn('font-mono text-2xl font-semibold tracking-tight tabular-nums', tone ?? 'text-sd-ink')}>
          {numeric != null ? counted : value}
        </div>
        {delta ? (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded px-1.5 py-px align-middle font-mono text-[10px] font-medium tabular-nums transition-colors',
              delta.dir === 'flat'
                ? 'bg-sd-surface2 text-sd-sec'
                : delta.good
                  ? 'bg-sd-mint/10 text-sd-mint'
                  : 'bg-sd-sevcrit-btn/10 text-sd-sevcrit',
            )}
          >
            {delta.dir === 'up' ? '▲' : delta.dir === 'down' ? '▼' : '–'} {delta.text}
          </span>
        ) : null}
      </div>
      <div className="mt-1.5 flex h-7 items-end">{spark && spark.length > 1 ? <Spark points={spark} stroke={sparkColor ?? ACCENT_INK} /> : <span className="mb-1 h-px w-full bg-sd-line-soft" aria-hidden />}</div>
      {sub ? <div className="mt-1.5 min-h-7 text-[11.5px] leading-snug text-sd-sec-mid">{sub}</div> : <div className="mt-1.5 min-h-7" />}
      {target ? (
        <div className="mt-auto flex items-center gap-1 border-t border-sd-line-soft pt-2 text-[10px] uppercase tracking-wider text-sd-sec-dim">
          <Target className="h-3 w-3" aria-hidden /> {target}
        </div>
      ) : null}
    </div>
  )
}

/** v122: compact number format for motion readouts (1.2k / 3.4M). */
export function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '—'
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(Math.round(n))
}

export function Panel({ title, right, children, className }: {
  title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string
}) {
  return (
    <div className={cn('overflow-hidden rounded-lg border border-sd-line bg-sd-surface', className)}>
      {title ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-sd-line px-4 py-2.5">
          <h3 className="min-w-0 flex-1 text-[13px] font-semibold tracking-tight text-sd-ink">{title}</h3>
          {right}
        </div>
      ) : null}
      <div className="p-4">{children}</div>
    </div>
  )
}

export function EmptyState({ icon, title, hint }: { icon?: ReactNode; title: string; hint?: string }) {
  return (
    <div className="animate-fade-up flex flex-col items-center justify-center gap-2 p-6 text-center sm:p-8">
      {icon ? <div className="text-sd-sec-mid">{icon}</div> : null}
      <div className="text-sm font-medium text-sd-sec">{title}</div>
      {hint ? <div className="max-w-sm text-xs text-sd-sec-mid">{hint}</div> : null}
    </div>
  )
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const s = Math.max(0, Math.floor(diff / 1000))
  if (s < 60) return `${s}s ago`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

export function fmtDur(sec: number | null): string {
  if (sec == null) return '—'
  if (sec < 60) return `${sec}s`
  if (sec < 3600) return `${Math.floor(sec / 60)}m ${sec % 60}s`
  return `${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}m`
}

export function fmtClock(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour12: false })
}

// v183: null-safe — a malformed/missing source renders neutral, never throws
export function sourceColor(source: string): string {
  if (typeof source !== 'string') return 'text-sd-sec'
  if (source.includes('EDR')) return 'text-sd-sevcrit-soft'
  if (source.includes('NDR') || source.includes('Network')) return 'text-sd-sevhigh'
  if (source.includes('Email')) return 'text-sd-mint'
  if (source.includes('Cloud') || source.includes('K8s')) return 'text-sd-cobalt-fixed-text'
  if (source.includes('IAM')) return 'text-sd-orange-ink'
  if (source.includes('WAF')) return 'text-sd-sevcrit'
  return 'text-sd-sec'
}
