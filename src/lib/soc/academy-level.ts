// ============================================================
// BlueTeamDeck SOC Simulator — Academy learning-level preference (v93)
// ONE canonical lesson, THREE UI experiences: beginner / mid /
// high. The level lives client-side (localStorage, same pattern
// as soc.academy.focus) — it is presentation state, not progress
// state, so it must never create or fetch a second lesson
// record. Default: MID (the standard experience) per spec.
// ============================================================

import { useCallback, useState } from 'react'
import type { LearningLevel } from './academy-types'

export const LEVEL_KEY = 'soc.academy.level'

export const LEVELS: Array<{ id: LearningLevel; label: string; blurb: string }> = [
  { id: 'beginner', label: 'Beginner', blurb: 'From zero — a plain-words orientation heads the lesson and the vocabulary strip opens by default so every term is pre-defined.' },
  { id: 'mid', label: 'Mid-Level', blurb: 'The full lesson as authored — vocabulary collapsed to clicks, intro and objectives inline. The standard experience.' },
  { id: 'high', label: 'High-Level', blurb: 'Fast track — intro and objectives collapse into one expandable block, and Test Out banks a lesson straight from a passed checkpoint.' },
]

/** Read the stored level (client-only; safe after mount). Default 'mid'. */
export function readLevel(): LearningLevel {
  if (typeof window === 'undefined') return 'mid'
  try {
    const v = window.localStorage.getItem(LEVEL_KEY)
    return v === 'beginner' || v === 'high' ? v : 'mid'
  } catch {
    return 'mid'
  }
}

export function writeLevel(l: LearningLevel): void {
  try {
    window.localStorage.setItem(LEVEL_KEY, l)
  } catch { /* ignore */ }
}

/** Hydration-safe hook: the level and a setter that persists.
 *  Components using this mount client-side only (they appear after a
 *  click inside the app shell — never during SSR), so reading localStorage
 *  in the lazy initializer is hydration-safe, same as the focus-mode
 *  toggle in lesson-studio. */
export function useLearningLevel(): [LearningLevel, (l: LearningLevel) => void] {
  const [level, setLevel] = useState<LearningLevel>(() => readLevel())
  const set = useCallback((l: LearningLevel) => {
    setLevel(l)
    writeLevel(l)
  }, [])
  return [level, set]
}
