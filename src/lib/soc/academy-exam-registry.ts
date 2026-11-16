// ============================================================
// CyberRange SOC — Academy 3.0 CLIENT-SAFE exam registry
//
// The browser-facing exam catalog: names, sizes, pass marks,
// topics, blurbs — built from ACADEMY_EXAM_META and NOTHING
// else. This module must NEVER import the server-side banks
// (academy-exam-{easy,medium,hard,wire,cloud,det,cti}.ts):
// importing it is safe in any client component, and ESLint's
// no-internal imports aside, the answer keys physically cannot
// reach the client bundle through it.
//
// Exam questions are delivered stripped (answers/explanations
// removed) by GET /api/soc/academy/exam and graded exclusively
// by its POST — see the ExamRunner.
// ============================================================

import { ACADEMY_EXAM_META, examMetaById, type AcademyExamMeta } from './academy-exam-meta'

export type ExamId = AcademyExamMeta['id']
export type { AcademyExamMeta }
export { examMetaById }

/** The browser-facing exam catalog (metadata only — zero questions). */
export const EXAM_CATALOG: AcademyExamMeta[] = ACADEMY_EXAM_META

/** storage key used in progress.quizScores, e.g. 'exam:easy' */
export function examKeyById(id: ExamId): string {
  return `exam:${id}`
}

/** number of correct answers required to pass (from metadata counts) */
export function passMarkById(id: ExamId): number {
  const meta = examMetaById(id)
  if (!meta) return 0
  return Math.ceil(meta.count * meta.passPct)
}

/** did the best stored score pass this exam? */
export function isExamPassedById(id: ExamId, bestScore: number | undefined | null): boolean {
  if (bestScore == null) return false
  return bestScore >= passMarkById(id)
}

/** XP per correct answer for an exam id (drives the "improvement pays" math) */
export function xpPerCorrectById(id: ExamId): number {
  return examMetaById(id)?.xpPerCorrect ?? 8
}

export const DIFFICULTY_STYLES: Record<string, string> = {
  Easy: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  Medium: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  Hard: 'border-red-500/40 bg-red-500/10 text-red-300',
}

/**
 * v71: all seven certifications are one equal program — the old
 * "career gates vs specialist assessments" split is gone. The catalog
 * is ordered by tier (L1 → L2 → L3), and every exam certifies its
 * course the same way.
 */
export const TIER_ORDER: Record<string, number> = { L1: 0, L2: 1, L3: 2 }
export const EXAMS_BY_TIER: AcademyExamMeta[] = [...EXAM_CATALOG].sort(
  (a, b) => (TIER_ORDER[a.tier] ?? 9) - (TIER_ORDER[b.tier] ?? 9),
)
