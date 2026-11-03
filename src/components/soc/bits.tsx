'use client'

// ============================================================
// SOC Simulator — shared presentational bits
// ============================================================

import { cn } from '@/lib/utils'
import type { Severity, AlertStatus, GroundTruth } from '@/lib/soc/shared/ids'
import { useEffect, useRef, useState, type ReactNode } from 'react'

// ============================================================
// v20 interaction primitives — count-up numbers, hover lift,
// panel glow. Pure client JS, no dependencies.
// ============================================================

/** Animates a number from its previous value to the new one (eased, rAF). */
export function useCountUp(target: number, duration = 550): number {
  const [value, setValue] = useState(target)
  const prevRef = useRef(target)
  useEffect(() => {
    const from = prevRef.current
    prevRef.current = target
    if (from === target) return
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

export function sevColor(s: string): string {
  switch (s) {
    case 'Critical': return 'text-red-400'
    case 'High': return 'text-orange-400'
    case 'Medium': return 'text-yellow-400'
    case 'Low': return 'text-emerald-400'
    default: return 'teal-400'
  }
}

export function sevBg(s: string): string {
  switch (s) {
    case 'Critical': return 'bg-red-500/15 text-red-400 border-red-500/30'
    case 'High': return 'bg-orange-500/15 text-orange-400 border-orange-500/30'
    case 'Medium': return 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30'
    case 'Low': return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
    default: return 'bg-teal-500/15 text-teal-400 border-teal-500/30'
  }
}

export function SeverityBadge({ s, className }: { s: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider', sevBg(s), className)}>
      {s}
    </span>
  )
}

export function StatusBadge({ s }: { s: AlertStatus }) {
  const map: Record<AlertStatus, string> = {
    New: 'bg-red-500/15 text-red-400 border-red-500/30',
    Investigating: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
    Classified: 'bg-teal-500/15 text-teal-400 border-teal-500/30',
    Escalated: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
    Resolved: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  }
  return (
    <span className={cn('inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider', map[s])}>
      {s}
    </span>
  )
}

export function GroundTruthBadge({ g }: { g: GroundTruth }) {
  const map: Record<GroundTruth, string> = {
    'True Positive': 'bg-red-500/15 text-red-400 border-red-500/30',
    'False Positive': 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
    'Benign True Positive': 'bg-teal-500/15 text-teal-400 border-teal-500/30',
  }
  return (
    <span className={cn('inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold', map[g])}>
      {g}
    </span>
  )
}

export function KpiCard({ label, value, sub, tone, icon }: {
  label: string; value: ReactNode; sub?: string; tone?: string; icon?: ReactNode
}) {
  // numeric values tick up/down instead of hard-swapping
  const numeric = typeof value === 'number' ? value : null
  const counted = useCountUp(numeric ?? 0)
  return (
    <div className="card-hover card-spotlight rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
      <div className="flex items-start justify-between">
        <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">{label}</div>
        {icon ? (
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-white/[0.04]">{icon}</div>
        ) : null}
      </div>
      <div className={cn('mt-1 font-mono text-2xl font-bold tabular-nums', tone ?? 'text-zinc-100')}>
        {numeric != null ? counted : value}
      </div>
      {sub ? <div className="mt-0.5 text-[11px] text-zinc-500">{sub}</div> : null}
    </div>
  )
}

export function Panel({ title, right, children, className }: {
  title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string
}) {
  return (
    <div className={cn('panel-hover card-spotlight overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900/40', className)}>
      {title ? (
        <div className="relative flex items-center justify-between border-b border-zinc-800 px-4 py-2.5">
          {/* neon hairline accent along the header */}
          <span aria-hidden className="absolute inset-x-0 bottom-[-1px] h-px bg-gradient-to-r from-cyan-400/50 via-violet-400/25 to-transparent" />
          <h3 className="text-sm font-semibold text-zinc-200">{title}</h3>
          {right}
        </div>
      ) : null}
      <div className="p-4">{children}</div>
    </div>
  )
}

export function EmptyState({ icon, title, hint }: { icon?: ReactNode; title: string; hint?: string }) {
  return (
    <div className="animate-fade-up flex flex-col items-center justify-center gap-2 p-8 text-center">
      {icon ? <div className="text-zinc-700">{icon}</div> : null}
      <div className="text-sm font-medium text-zinc-400">{title}</div>
      {hint ? <div className="max-w-sm text-xs text-zinc-600">{hint}</div> : null}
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

export function sourceColor(source: string): string {
  if (source.includes('EDR')) return 'text-rose-300'
  if (source.includes('NDR') || source.includes('Network')) return 'text-amber-300'
  if (source.includes('Email')) return 'text-lime-300'
  if (source.includes('Cloud') || source.includes('K8s')) return 'text-fuchsia-300'
  if (source.includes('IAM')) return 'text-orange-300'
  if (source.includes('WAF')) return 'text-red-300'
  return 'text-zinc-400'
}
