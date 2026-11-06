'use client'

// ============================================================
// CyberRange SOC — BootSplash (v27)
// Branded power-on sequence: RangeMark with soft cyan pings,
// a staged boot log that ticks through subsystem checks, and
// a cyan→blue progress bar. Shown while the platform handshake
// completes (typically <1.5s — kept snappy on purpose).
// ============================================================

import { useEffect, useState } from 'react'
import { RangeMark } from './logo'

const STAGES: Array<{ v: string; ok: string }> = [
  { v: 'CyberRange core initialized', ok: 'OK' },
  { v: 'Detection ruleset loaded', ok: '267 ACTIVE' },
  { v: 'Threat intel feeds synchronized', ok: 'LIVE' },
  { v: 'SIEM event pipeline spooling', ok: 'READY' },
  { v: 'Telemetry pipeline calibrated', ok: 'LOCKED' },
]

export function BootSplash({ headline }: { headline: string }) {
  const [step, setStep] = useState(0)

  useEffect(() => {
    const t = setInterval(() => {
      setStep((s) => {
        if (s >= STAGES.length) {
          clearInterval(t)
          return s
        }
        return s + 1
      })
    }, 210)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="flex flex-col items-center gap-5">
      {/* logo with soft cyan pings */}
      <div className="relative flex h-20 w-20 items-center justify-center">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400/15" />
        <span className="absolute inline-flex h-12 w-12 animate-ping rounded-full bg-cyan-400/20 [animation-delay:0.4s]" />
        <RangeMark className="relative h-14 w-14" />
      </div>

      <div className="animate-pulse-soft text-sm text-zinc-400">Connecting to the SOC platform…</div>

      {/* staged boot log */}
      <div className="w-80 space-y-1 font-mono text-[10px]">
        {STAGES.slice(0, step).map((s) => (
          <div key={s.v} className="animate-fade-up flex items-center justify-between gap-3">
            <span className="truncate text-zinc-500">
              <span className="text-cyan-300">▸</span> {s.v}
            </span>
            <span className="shrink-0 font-bold text-emerald-400">{s.ok}</span>
          </div>
        ))}
      </div>

      {/* progress bar */}
      <div className="h-1 w-80 overflow-hidden rounded-full bg-zinc-800/80">
        <div
          className="xp-shimmer h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-300"
          style={{ width: `${(step / STAGES.length) * 100}%` }}
        />
      </div>

      <div className="type-caret font-mono text-[10px] uppercase tracking-[0.25em] text-cyan-300/80">{headline}</div>
    </div>
  )
}
