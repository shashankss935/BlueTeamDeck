'use client'

// ============================================================
// BlueTeamDeck SOC — RangeMark logo (v36, Slate Axiom reticle)
// A hexagon perimeter (the monitored estate) holding a TARGETING
// RETICLE: a range ring, four crosshair ticks and a gold contact
// dot at center. "Range" reads as a scope on a training range —
// precision tracking, not telemetry. The earlier v27 signal-trace
// zigzag looked like a heart-rate monitor and was retired.
// Ink comes from --mark-* CSS vars so one SVG serves both themes.
// Deliberately static: no sweep, no blinking — the mark reads
// cleanly from 16px favicon to hero size.
// ============================================================

import { cn } from '@/lib/utils'

export function RangeMark({ className }: {
  className?: string
  /** kept for API compatibility with older call sites (mark is static now) */
  animated?: boolean
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={cn('shrink-0', className)}
      role="img"
      aria-label="BlueTeamDeck SOC"
      fill="none"
    >
      {/* hexagon perimeter — the monitored estate */}
      <path
        d="M24 3.4 40.8 13.6v20.8L24 44.6 7.2 34.4V13.6L24 3.4Z"
        fill="var(--mark-fill)"
        stroke="var(--mark-line)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* range ring — the scope glass */}
      <circle cx="24" cy="24" r="11" stroke="var(--mark-line)" strokeWidth="1.8" strokeOpacity="0.95" />
      {/* crosshair ticks — precision targeting, crossing the ring */}
      <g stroke="var(--mark-line)" strokeWidth="2" strokeLinecap="round">
        <path d="M24 10.5V16" />
        <path d="M24 32v5.5" />
        <path d="M10.5 24H16" />
        <path d="M32 24h5.5" />
      </g>
      {/* locked contact — the gold dot the scope is on */}
      <circle cx="24" cy="24" r="2.7" fill="var(--mark-gold)" />
      <circle cx="24" cy="24" r="5.1" stroke="var(--mark-gold)" strokeOpacity="0.4" strokeWidth="1" />
    </svg>
  )
}
