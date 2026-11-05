'use client'

// ============================================================
// CyberRange SOC — RangeMark logo (v26, Nightwatch identity)
// Hexagon shield + radar rings + rotating sweep + target blips.
// Ink comes from --mark-* CSS vars so one SVG serves both
// themes; gradient ids are uniquified per instance so several
// marks can live on the same page.
// ============================================================

import { useId } from 'react'
import { cn } from '@/lib/utils'

export function RangeMark({ className, animated = true }: {
  className?: string
  animated?: boolean
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const gradId = `sweep-${uid}`
  return (
    <svg
      viewBox="0 0 48 48"
      className={cn('shrink-0', className)}
      role="img"
      aria-label="CyberRange SOC"
      fill="none"
    >
      {/* hexagon shield */}
      <path
        d="M24 2.8 41.6 13v22L24 45.2 6.4 35V13L24 2.8Z"
        fill="var(--mark-fill)"
        stroke="var(--mark-line)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* radar rings */}
      <circle cx="24" cy="24" r="11.5" stroke="var(--mark-line2)" strokeOpacity="0.35" strokeWidth="1" />
      <circle cx="24" cy="24" r="7" stroke="var(--mark-line2)" strokeOpacity="0.25" strokeWidth="1" />
      {/* crosshair ticks */}
      <path
        d="M24 10.5v2.6M24 34.9v2.6M10.5 24h2.6M34.9 24h2.6"
        stroke="var(--mark-line2)"
        strokeOpacity="0.55"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* rotating sweep wedge */}
      <path
        className={animated ? 'radar-sweep' : undefined}
        d="M24 24 24 12.5A11.5 11.5 0 0 1 29.7 14Z"
        fill={`url(#${gradId})`}
      />
      {/* target blips */}
      <circle className={animated ? 'blip-gold' : undefined} cx="29.5" cy="18.5" r="1.7" fill="var(--mark-gold)" />
      <circle cx="17.5" cy="27.5" r="1.4" fill="var(--mark-line2)" fillOpacity="0.9" />
      {/* center dot */}
      <circle cx="24" cy="24" r="1.8" fill="var(--mark-line)" />
      <defs>
        <linearGradient id={gradId} x1="24" y1="24" x2="28" y2="13.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--mark-line)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--mark-line)" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  )
}
