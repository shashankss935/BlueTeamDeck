'use client'

// ============================================================
// CyberRange SOC — RangeMark logo (v27, Graphite & Electric Cyan)
// A hexagon perimeter (the monitored estate) with a signal
// trace running through it — one sharp spike is the detection.
// Ink comes from --mark-* CSS vars so one SVG serves both
// themes. Deliberately static: no sweep, no blinking — the
// mark reads cleanly from 16px favicon to hero size.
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
      aria-label="CyberRange SOC"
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
      {/* inner hairline — depth without decoration */}
      <path
        d="M24 7.1 37.7 15.2v17.6L24 40.9 10.3 32.8V15.2L24 7.1Z"
        stroke="var(--mark-line)"
        strokeOpacity="0.28"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* signal trace — the detection spike */}
      <path
        d="M11 28h6.5l3.3-8.5 5.6 15 3.2-6.5H37"
        stroke="var(--mark-gold)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* endpoint nodes — live telemetry anchors */}
      <circle cx="11" cy="28" r="1.6" fill="var(--mark-line)" />
      <circle cx="37" cy="28" r="1.6" fill="var(--mark-line)" />
    </svg>
  )
}
