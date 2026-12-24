'use client'

// BlueTeamDeck final logo (locked 2026-12-24): circular seal, 21 ticks
// (one signal-orange, rest cobalt = 21 modules), three offset deck cards,
// B from evidence bars, orange signal slash + blip. Geometry matches
// docs/design/logo/blueteamdeck-logo.svg. Theme-aware via --mark-* vars
// and currentColor (ink/paper swap). RangeMark name kept so every call
// site (login, landing, sidebar, header, boot) uses the final mark.
import { cn } from '@/lib/utils'

export function RangeMark({ className, animated }: {
  className?: string
  animated?: boolean
}) {
  return (
    <svg
      viewBox="0 0 1024 1024"
      className={cn('shrink-0', animated && 'btd-logo-intro', className)}
      role="img"
      aria-label="BlueTeamDeck logo"
      fill="none"
    >
      {animated ? (
        <style>{`
          .btd-logo-intro { animation: btd-logo-in 1.6s ease-out both; transform-origin: center; }
          @keyframes btd-logo-in { from { opacity: 0; transform: scale(.92) rotate(-4deg); } to { opacity: 1; transform: scale(1) rotate(0); } }
          @media (prefers-reduced-motion: reduce) { .btd-logo-intro { animation: none; } }
        `}</style>
      ) : null}
      <circle cx="512" cy="512" r="420" fill="none" stroke="currentColor" strokeWidth="20" />
      <circle cx="512" cy="512" r="362" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="10" />
        <line x1="512.0" y1="152.0" x2="512.0" y2="107.0" stroke="var(--mark-gold)" strokeWidth="16" />
        <line x1="618.1" y1="168.0" x2="631.4" y2="125.0" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="714.8" y1="214.6" x2="740.1" y2="177.4" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="793.5" y1="287.5" x2="828.6" y2="259.5" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="847.1" y1="380.5" x2="889.0" y2="364.0" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="871.0" y1="485.1" x2="915.9" y2="481.7" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="863.0" y1="592.1" x2="906.8" y2="602.1" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="823.8" y1="692.0" x2="862.7" y2="714.5" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="756.9" y1="775.9" x2="787.5" y2="808.9" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="668.2" y1="836.3" x2="687.7" y2="876.9" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="565.7" y1="868.0" x2="572.4" y2="912.5" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="458.3" y1="868.0" x2="451.6" y2="912.5" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="355.8" y1="836.3" x2="336.3" y2="876.9" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="267.1" y1="775.9" x2="236.5" y2="808.9" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="200.2" y1="692.0" x2="161.3" y2="714.5" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="161.0" y1="592.1" x2="117.2" y2="602.1" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="153.0" y1="485.1" x2="108.1" y2="481.7" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="176.9" y1="380.5" x2="135.0" y2="364.0" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="230.5" y1="287.5" x2="195.4" y2="259.5" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="309.2" y1="214.6" x2="283.9" y2="177.4" stroke="var(--mark-line)" strokeWidth="16" />
        <line x1="405.9" y1="168.0" x2="392.6" y2="125.0" stroke="var(--mark-line)" strokeWidth="16" />
      <rect x="300" y="380" width="360" height="360" rx="40" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="18" />
      <rect x="336" y="344" width="360" height="360" rx="40" fill="none" stroke="var(--mark-line)" strokeWidth="18" />
      <rect x="372" y="308" width="360" height="360" rx="40" fill="var(--mark-fill)" stroke="currentColor" strokeWidth="18" />
      <rect x="440" y="400" width="34" height="228" rx="15" fill="currentColor" />
      <rect x="440" y="400" width="124" height="34" rx="15" fill="var(--mark-line)" />
      <rect x="440" y="497" width="124" height="34" rx="15" fill="var(--mark-line)" />
      <rect x="440" y="594" width="124" height="34" rx="15" fill="var(--mark-line)" />
      <rect x="530" y="400" width="34" height="128" rx="15" fill="var(--mark-line)" />
      <rect x="530" y="528" width="40" height="100" rx="15" fill="var(--mark-line)" />
      <line x1="390" y1="680" x2="640" y2="430" stroke="var(--mark-gold)" strokeWidth="24" />
      <circle cx="650" cy="430" r="30" fill="var(--mark-gold)" />
    </svg>
  )
}

export const BlueTeamDeckLogo = RangeMark
