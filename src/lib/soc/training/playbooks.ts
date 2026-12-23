// ============================================================
// BlueTeamDeck SOC Simulator — Training Lab / Investigation Playbooks (v107)
//
// THE PLAYBOOK LIBRARY — a deep, step-by-step walkthrough for
// EVERY major investigation type, at three selectable depths:
//
//   L1 — TRIAGE    · "first human eyes": validate, enrich,
//                    classify, disposition — the guided depth
//                    a fresh analyst runs on every alert.
//   L2 — INVESTIGATE · correlation, pivoting, timeline, scope,
//                    containment, handoff — the incident depth.
//   L3 — HUNT & TUNE · hypothesis, queries, lookalike testing,
//                    detection tuning, hunt report — the senior depth.
//
// The learner picks the level (the choice lives in the UI) and the
// SAME investigation type teaches at that depth — beginner to
// advanced. Every playbook maps to real Training Lab templates
// (templateKeys → the scenario engine), so each walkthrough ends
// in hands-on practice on the exact alert type it taught.
//
// Pure data — rendered by playbooks.tsx. Progress lives in the
// LabProgress blob (playbooks map), like the method case.
// ============================================================

import type { AnalystLevel } from './types'

/* ============================================================
   Types
   ============================================================ */

/** One step of one level's track for one investigation type. */
export interface PlaybookStep {
  id: string
  name: string
  /** The one question this step answers. */
  question: string
  /** How to do it at THIS level — 2-4 sentences of method. */
  detail: string
  /** The concrete moves — imperative, with realistic fields/commands. */
  actions: string[]
  /** Why this step matters at this level — what a real analyst adds. */
  teach: string
  /** The mistakes that break this step — wrong answers teach too. */
  pitfalls: string[]
}

/** A per-level track inside a playbook. */
export interface PlaybookLevelTrack {
  /** The depth angle of this track, shown as the level subtitle. */
  angle: string
  /** What you can do at this level when the track is done. */
  outcome: string
  steps: PlaybookStep[]
}

export interface Playbook {
  /** Matches the training category id — links the lab launcher. */
  id: string
  title: string
  blurb: string
  /** The alert that opens the walkthrough — realistic mono block. */
  alert: string[]
  /** The type-specific facts to extract on every case. */
  indicators: string[]
  /** TP / FP decision factors — what the verdict turns on. */
  verdicts: string[]
  /** Real Training Lab template keys to practice this type on. */
  templateKeys: string[]
  levels: Record<AnalystLevel, PlaybookLevelTrack>
}

/* ============================================================
   XP + progress helpers
   ============================================================ */

export const PB_STEP_XP = 8
export const PB_LEVEL_BONUS = 40

/** Progress key for one step of one level of one playbook. */
export function pbStepKey(playbookId: string, level: AnalystLevel, stepId: string): string {
  return `${playbookId}:${level}:${stepId}`
}

/** Completion key for one level track of one playbook. */
export function pbLevelKey(playbookId: string, level: AnalystLevel): string {
  return `${playbookId}:${level}`
}

/* ============================================================
   Registry (data lives in playbooks-data-*.ts)
   ============================================================ */

import { PLAYBOOKS_A } from './playbooks-data-a'
import { PLAYBOOKS_B } from './playbooks-data-b'
import { PLAYBOOKS_C } from './playbooks-data-c'
import { PLAYBOOKS_D } from './playbooks-data-d'

export const PLAYBOOKS: Playbook[] = [...PLAYBOOKS_A, ...PLAYBOOKS_B, ...PLAYBOOKS_C, ...PLAYBOOKS_D]

export function playbookById(id: string): Playbook | undefined {
  return PLAYBOOKS.find((p) => p.id === id)
}

/** Steps done for one playbook+level out of the track total. */
export function pbStepsDone(
  playbook: Playbook, level: AnalystLevel,
  done: Record<string, boolean>,
): number {
  return playbook.levels[level].steps.filter((s) => done[pbStepKey(playbook.id, level, s.id)]).length
}

/** True when every step of that level track is done. */
export function pbLevelComplete(playbook: Playbook, level: AnalystLevel, done: Record<string, boolean>): boolean {
  return pbStepsDone(playbook, level, done) === playbook.levels[level].steps.length
}

/** Index of the first undone step for one playbook+level (resume point). */
export function pbResumeIdx(playbook: Playbook, level: AnalystLevel, done: Record<string, boolean>): number {
  const i = playbook.levels[level].steps.findIndex((s) => !done[pbStepKey(playbook.id, level, s.id)])
  return i === -1 ? 0 : i
}

/** Total steps across the whole library for one level. */
export function pbLibraryTotal(level: AnalystLevel): number {
  return PLAYBOOKS.reduce((n, p) => n + p.levels[level].steps.length, 0)
}

/** Steps done across the whole library for one level. */
export function pbLibraryDone(level: AnalystLevel, done: Record<string, boolean>): number {
  return PLAYBOOKS.reduce((n, p) => n + pbStepsDone(p, level, done), 0)
}

/** v108 auto-teach pacing — how long one step stays on screen before
 *  advancing (ms). Scales with the step's reading load, bounded so a
 *  single step never stalls the run. Pure — UI-free, tested. */
export function pbStepDuration(step: PlaybookStep): number {
  const base = 7000
  const perAction = 1200
  const perPitfall = 900
  const perChar = 6 // ~ms per character of detail+teach (fast reading pace)
  const raw = base + step.actions.length * perAction + step.pitfalls.length * perPitfall
    + (step.detail.length + step.teach.length) * perChar
  return Math.min(16000, Math.max(base, Math.round(raw / 500) * 500))
}
