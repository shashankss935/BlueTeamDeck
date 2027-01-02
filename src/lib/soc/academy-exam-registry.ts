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
import { passPctForLevel, paperLevel } from './pbq/exam-shape'

export type ExamId = AcademyExamMeta['id']
export type { AcademyExamMeta }
export { examMetaById }

/** The browser-facing exam catalog (metadata only — zero questions). */
export const EXAM_CATALOG: AcademyExamMeta[] = ACADEMY_EXAM_META

/** storage key used in progress.quizScores, e.g. 'exam:easy' */
export function examKeyById(id: ExamId): string {
  return `exam:${id}`
}

/** v213 (C1–C4): the v2 key banks the best score as a PERCENTAGE (0–100)
 *  from the PBQ-first papers — pass line 70. */
export function examKeyV2ById(id: string): string {
  return `exam:${id}:v2`
}

/** number of correct answers required to pass (from metadata counts) */
export function passMarkById(id: ExamId): number {
  const meta = examMetaById(id)
  if (!meta) return 0
  return Math.ceil(meta.count * meta.passPct)
}

/** did the best stored score pass this exam? Accepts the legacy raw count
 *  OR the v213 percentage (the v2 key banks 0–100 with 70 = pass). */
export function isExamPassedById(id: ExamId, bestScore: number | undefined | null): boolean {
  if (bestScore == null) return false
  return bestScore >= passMarkById(id)
}

/** Legacy raw-count pass marks, frozen at the pre-depth bank sizes
 *  (110 MCQs, 115 for medium/hard). Legacy scores were earned
 *  against those banks; deepening the pool (now 220/225) must not
 *  retroactively revoke an earned pass. New attempts bank a v2
 *  percentage, so this only guards historical records. */
const LEGACY_BANK_COUNTS: Record<string, number> = {
  easy: 110, medium: 115, hard: 115, wire: 110, cloud: 110, det: 110, cti: 110,
}

export function legacyPassMarkById(id: ExamId): number {
  const meta = examMetaById(id)
  if (!meta) return 0
  return Math.ceil((LEGACY_BANK_COUNTS[id] ?? meta.count) * meta.passPct)
}

/** v213: exam passed per the stored progress — the v2 percentage wins when
 *  present (G1: the pass line is LEVEL-relative — L1 70 / L2 60 / L3 50 of
 *  the raw percentage; the exam's tier fixes the level for the gates and
 *  the base specialist papers), else the legacy count. */
export function examPassedFromProgress(id: ExamId, scores: Record<string, number>): boolean {
  const meta = examMetaById(id)
  const lvl = meta ? paperLevel(meta.tier, null) : 'L1'
  const v2 = scores[examKeyV2ById(id)]
  if (v2 != null) return v2 >= Math.round(100 * passPctForLevel(lvl))
  // legacy raw counts were earned against the pre-depth banks, so
  // they are judged by the frozen legacy mark (never revoked)
  const legacy = scores[examKeyById(id)]
  return legacy != null && legacy >= legacyPassMarkById(id)
}

/** XP per correct answer for an exam id (drives the "improvement pays" math) */
export function xpPerCorrectById(id: ExamId): number {
  return examMetaById(id)?.xpPerCorrect ?? 8
}

export const DIFFICULTY_STYLES: Record<string, string> = {
  Easy: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
  Medium: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
  Hard: 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit',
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

// ============================================================
// v156/v197 — LEVEL-AWARE exam helpers: the specialist exams offer
// their own-level papers (exam:wire@L1, exam:wire@L2 …) with their
// own question counts and pass marks. These helpers answer over the
// variant keys directly, so callers never juggle the @ suffix.
// Client-safe: exam-level imports no banks, and neither do we.
// ============================================================

import { EXAM_LEVEL_CHOICES, EXAM_VARIANT_COUNTS, examVariantKey } from './academy-exam-level'

/** Question count for a variant paper (id@level); falls back to the base
 *  exam's metadata count when the variant is not offered. */
export function examCountAt(id: ExamId, level: string | null | undefined): number {
  if (level && EXAM_VARIANT_COUNTS[`${id}@${level}`] != null) return EXAM_VARIANT_COUNTS[`${id}@${level}`]!
  const meta = examMetaById(id)
  return meta?.count ?? 0
}

/** Pass mark for a variant paper (70% rounded up, matching the base rule). */
export function passMarkAt(id: ExamId, level: string | null | undefined): number {
  return Math.ceil(examCountAt(id, level) * 0.7)
}

/** Every storage key an exam's scores may live under (base + variants). */
export function examScoreKeys(id: ExamId): string[] {
  const keys = [examKeyById(id)]
  for (const lvl of EXAM_LEVEL_CHOICES[id] ?? []) keys.push(examVariantKey(id, lvl))
  return keys
}

/** Best score across the base paper and every offered level paper. */
export function examBestAcross(scores: Record<string, number>, id: ExamId): number {
  let best = 0
  for (const k of examScoreKeys(id)) best = Math.max(best, scores[k] ?? 0)
  return best
}

/** Did the id@level paper pass? (level=null → the base paper.)
 *  v197 call shape: (id, level, score) — the score may also be a scores
 *  map (the earlier v156 shape); both are accepted. */
export function isLevelPaperPassed(
  a: Record<string, number> | string,
  b?: string | null | number,
  c?: number | string | null,
): boolean {
  let id: ExamId
  let level: string | null | undefined
  let score: number | undefined
  if (typeof a === 'string') {
    id = a as ExamId
    level = (typeof b === 'string' ? b : null)
    score = typeof c === 'number' ? c : undefined
  } else {
    // (scores, id, level) — the v156 map shape
    id = b as ExamId
    level = (typeof c === 'string' ? c : null)
    const key = level ? examVariantKey(id, level as 'L1' | 'L2' | 'L3') : examKeyById(id)
    score = (a as Record<string, number>)[key]
  }
  if (score == null) return false
  return score >= passMarkAt(id, level)
}

/** The HIGHEST specialist level-check paper passed for this exam
 *  (nothing passed → null). Level variants are shared-pool level
 *  checks: this is a completion record, NOT a certified level, and
 *  it never issues a certificate — only the core (bare-id) exam does. */
export function examLevelCheckLevel(scores: Record<string, number>, id: ExamId): 'L1' | 'L2' | 'L3' | null {
  let highest: 'L1' | 'L2' | 'L3' | null = null
  const rank = { L1: 1, L2: 2, L3: 3 } as const
  for (const lvl of EXAM_LEVEL_CHOICES[id] ?? []) {
    if (isLevelPaperPassed(scores, id, lvl) && (!highest || rank[lvl] > rank[highest])) highest = lvl
  }
  return highest
}
