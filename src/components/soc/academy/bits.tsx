'use client'

// ============================================================
// CyberRange SOC — Academy 6.0 · shared bits
// Small presentational + status helpers shared across the
// Academy surfaces (catalog, lesson studio, exam center):
//   • Ring — circular progress with center label
//   • TIER_STYLES / PATH_ACCENTS — level + path identity inks
//   • pathStatus / moduleOfLesson — client-side status mirror
//     of the server rule (lessons read · KCs · rewinds passed)
// Extracted from the old academy-view so every surface shares
// one source of truth for progress math.
// ============================================================

import type { AcademyTrack } from '@/lib/soc/academy-types'
import type { AcademyModule, TrackExtras } from '@/lib/soc/academy-modules'
import { LESSON_KC_QUESTIONS, REWIND_QUESTIONS, QUIZ_PASS_PCT, lessonKcKey, rewindKey } from '@/lib/soc/academy-quiz-types'
import type { PathAccent } from '@/lib/soc/academy-paths'
import { cn } from '@/lib/utils'

// ---------- pass thresholds (mirror of the server grading rule) ----------
export const KC_PASS = Math.ceil(LESSON_KC_QUESTIONS * QUIZ_PASS_PCT)   // 4 of 5 correct
export const REWIND_PASS = Math.ceil(REWIND_QUESTIONS * QUIZ_PASS_PCT)  // 4 of 5 correct

// ---------- tier badge styles ----------
export const TIER_STYLES: Record<string, string> = {
  // v71: the SPECIALIST bucket is gone — every course sits on the L1/L2/L3
  // ladder, so four chip styles cover all seven programs.
  L1: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
  L2: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
  L3: 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit',
}

// ---------- path accent styles ----------
export const PATH_ACCENTS: Record<PathAccent, { text: string; chip: string; bar: string; border: string; glow: string }> = {
  cyan: { text: 'text-sd-cobalt-text', chip: 'border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text', bar: 'bg-sd-cobalt', border: 'hover:border-sd-cobalt/40', glow: 'from-sd-cobalt-deep/60 via-sd-cobalt-deep/20 to-transparent' },
  teal: { text: 'text-sd-mint-text', chip: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text', bar: 'bg-sd-mint', border: 'hover:border-sd-mint/40', glow: 'from-sd-mint/60 via-sd-mint/20 to-transparent' },
  amber: { text: 'text-sd-sevhigh', chip: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh', bar: 'bg-sd-sevhigh-btn', border: 'hover:border-sd-sevhigh-btn/40', glow: 'from-sd-sevhigh/60 via-sd-sevhigh/20 to-transparent' },
  violet: { text: 'text-sd-cobalt-fixed-text', chip: 'border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-fixed-text', bar: 'bg-sd-cobalt', border: 'hover:border-sd-cobalt/40', glow: 'from-sd-cobalt-mid/60 via-sd-cobalt-mid/20 to-transparent' },
  fuchsia: { text: 'text-sd-cobalt-fixed-text', chip: 'border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-fixed-text', bar: 'bg-sd-cobalt', border: 'hover:border-sd-cobalt/40', glow: 'from-sd-cobalt-mid/60 via-sd-cobalt-mid/20 to-transparent' },
  emerald: { text: 'text-sd-mint-text', chip: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text', bar: 'bg-sd-mint', border: 'hover:border-sd-mint/40', glow: 'from-sd-mint/60 via-sd-mint/20 to-transparent' },
}

// ---------- learning-path status (client mirror of the server rule) ----------
export interface PathStatus {
  complete: boolean
  lessonsOk: boolean
  kcsOk: boolean
  rewindsOk: boolean
  kcsPassed: number
  rewindsPassed: number
}

export function pathStatus(track: AcademyTrack, extras: TrackExtras | undefined, done: string[], scores: Record<string, number>): PathStatus {
  const kcsPassed = track.lessons.filter((l) => (scores[lessonKcKey(l.id)] ?? 0) >= KC_PASS).length
  const rewindsPassed = extras ? extras.modules.filter((m) => (scores[rewindKey(m.id)] ?? 0) >= REWIND_PASS).length : 0
  const lessonsOk = track.lessons.every((l) => done.includes(l.id))
  const kcsOk = kcsPassed === track.lessons.length
  const rewindsOk = extras ? rewindsPassed === extras.modules.length : true
  return { complete: lessonsOk && kcsOk && rewindsOk, lessonsOk, kcsOk, rewindsOk, kcsPassed, rewindsPassed }
}

/** module (and position) a lesson belongs to */
export function moduleOfLesson(extras: TrackExtras | undefined, lessonId: string): { mod: AcademyModule; idx: number } | null {
  if (!extras) return null
  for (let idx = 0; idx < extras.modules.length; idx++) {
    if (extras.modules[idx].lessonIds.includes(lessonId)) return { mod: extras.modules[idx], idx }
  }
  return null
}

// ---------- circular progress ring ----------
export function Ring({ value, size = 72, stroke = 6.5, label, tone }: { value: number; size?: number; stroke?: number; label?: string; tone?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-sd-line" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          className={cn('transition-all duration-700', tone ?? 'stroke-sd-cobalt-deep')}
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-[13px] font-bold tabular-nums text-sd-ink">{Math.round(pct)}%</span>
        {label ? <span className="text-[7.5px] font-bold uppercase tracking-[0.14em] text-sd-sec-mid">{label}</span> : null}
      </div>
    </div>
  )
}
