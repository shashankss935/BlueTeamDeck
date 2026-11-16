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
  L1: 'border-teal-500/40 bg-teal-500/10 text-teal-300',
  L2: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  L3: 'border-red-500/40 bg-red-500/10 text-red-300',
}

// ---------- path accent styles ----------
export const PATH_ACCENTS: Record<PathAccent, { text: string; chip: string; bar: string; border: string; glow: string }> = {
  cyan: { text: 'text-cyan-300', chip: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300', bar: 'bg-cyan-500', border: 'hover:border-cyan-500/40', glow: 'from-cyan-400/60 via-cyan-400/20 to-transparent' },
  teal: { text: 'text-teal-300', chip: 'border-teal-500/40 bg-teal-500/10 text-teal-300', bar: 'bg-teal-500', border: 'hover:border-teal-500/40', glow: 'from-teal-400/60 via-teal-400/20 to-transparent' },
  amber: { text: 'text-amber-300', chip: 'border-amber-500/40 bg-amber-500/10 text-amber-300', bar: 'bg-amber-500', border: 'hover:border-amber-500/40', glow: 'from-amber-400/60 via-amber-400/20 to-transparent' },
  violet: { text: 'text-violet-300', chip: 'border-violet-500/40 bg-violet-500/10 text-violet-300', bar: 'bg-violet-500', border: 'hover:border-violet-500/40', glow: 'from-violet-400/60 via-violet-400/20 to-transparent' },
  fuchsia: { text: 'text-fuchsia-300', chip: 'border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-300', bar: 'bg-fuchsia-500', border: 'hover:border-fuchsia-500/40', glow: 'from-fuchsia-400/60 via-fuchsia-400/20 to-transparent' },
  emerald: { text: 'text-emerald-300', chip: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300', bar: 'bg-emerald-500', border: 'hover:border-emerald-500/40', glow: 'from-emerald-400/60 via-emerald-400/20 to-transparent' },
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
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-zinc-800" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          className={cn('transition-all duration-700', tone ?? 'stroke-cyan-400')}
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-[13px] font-bold tabular-nums text-zinc-100">{Math.round(pct)}%</span>
        {label ? <span className="text-[7.5px] font-bold uppercase tracking-[0.14em] text-zinc-500">{label}</span> : null}
      </div>
    </div>
  )
}
