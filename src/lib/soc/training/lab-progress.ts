// ============================================================
// BlueTeamDeck SOC — v211: client-safe shard of the Training Lab
// progress store (localStorage — payload-free, like IOA verdicts).
//
// The app shell's use-lab-xp hook needs ONLY loadLabProgress (it reads
// the XP counter for the header rank chip). It used to import it from
// module-lessons.ts, whose top of file IS the 121 KB lesson bank —
// dragging the entire Training curriculum into the initial bundle for
// one localStorage reader. The definitions live ONCE, here;
// module-lessons.ts re-exports them so every existing importer
// (Training components included) is unchanged.
// ============================================================

import { accountScopedKey } from '../account-scope'
const LAB_BASE_KEY = 'soc-lab-lesson-progress-v1'
const LAB_KEY = () => accountScopedKey(LAB_BASE_KEY)

export interface LabProgress {
  /** Day-0 primer cards marked read, key = primer id */
  primer: Record<string, boolean>
  /** Day-0 primer checks passed once, key = primer id */
  primerQuiz: Record<string, boolean>
  /** mission completions, key `${lessonId}:${missionId}` */
  missions: Record<string, boolean>
  /** quiz questions answered correctly once, key `${lessonId}:${quizIndex}` */
  quiz: Record<string, boolean>
  /** one-time certification bonuses */
  certified: Record<string, boolean>
  /** investigation-method guided-case stages solved, key = stage id */
  methodStages: Record<string, boolean>
  /** level-track steps completed, key `${trackId}:${stepIdx}` */
  tracks: Record<string, boolean>
  /** level-track completion bonuses, key = track id */
  trackDone: Record<string, boolean>
  /** v116: hunting-lab completions, key = lab id */
  hunts: Record<string, boolean>
  /** v116: hunting path bonuses, key = track id */
  huntPathDone: Record<string, boolean>
  /** v119: playbook-lab completions, key = playbook id */
  playbooks: Record<string, boolean>
  xp: number
}

export function emptyLabProgress(): LabProgress {
  return { primer: {}, primerQuiz: {}, missions: {}, quiz: {}, certified: {}, methodStages: {}, tracks: {}, trackDone: {}, hunts: {}, huntPathDone: {}, playbooks: {}, xp: 0 }
}

export function loadLabProgress(): LabProgress {
  if (typeof window === 'undefined') return emptyLabProgress()
  try {
    return { ...emptyLabProgress(), ...(JSON.parse(window.localStorage.getItem(LAB_KEY()) ?? '{}') as Partial<LabProgress>) }
  } catch {
    return emptyLabProgress()
  }
}

export function saveLabProgress(p: LabProgress): void {
  try { window.localStorage.setItem(LAB_KEY(), JSON.stringify(p)) } catch { /* private mode */ }
}
