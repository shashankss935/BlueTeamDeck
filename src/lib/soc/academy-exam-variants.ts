// ============================================================
// BlueTeamDeck SOC Simulator — v156 SERVER-SIDE exam variant assembly
//
// Builds the level-based certification papers for the multi-level
// specialist courses from the REAL banks (never invents content):
// for a specialist exam at level X, take the knowledge questions
// whose topic pitches at level X or below (seniors prove the junior
// material too), plus the level-pitched case set — L1 10 cases,
// L2/L3 15 cases (the heavier hands-on part).
//
// The tier gates (easy/medium/hard) never build variants — their
// single-tier paper IS the certification; the v156 case upgrade for
// them lives directly in their bank files.
//
// Answer-key balance: variant papers are NOT re-balanced (see the
// note in examVariant) — every source ships already balanced.
//
// Practice/cert pools (2027-01-02 counts audit §4): variant pools
// hold 36–115 questions, below the pbq/serve.ts split contract
// (half >= 110), so practice and certification draw from the SAME
// shuffled pool. These papers are honest level checks, not
// unseen-paper certifications; disjoint pools apply to the 7 core
// exams only. Passing a variant records a level-check completion
// only — the exam route never issues a certificate for it and it
// does not satisfy course completion. academy-exam-split.ts audits
// this per variant, and the blurb below discloses it to the learner.
// ============================================================
import type { SocExam, ExamQuestion } from './academy-types'
import type { ExamLevel } from './academy-exam-level'
import { SOC_EXAMS } from './academy-exams'
import {
  EXAM_LEVEL_CHOICES, EXAM_LEVEL_CASES, EXAM_LEVEL_XP, TOPIC_LEVELS,
} from './academy-exam-level'
import {
  INV_WIRE_L1, INV_WIRE_L2X, INV_WIRE_L3X,
  INV_CLOUD_L2X, INV_CLOUD_L3X,
  INV_DET_L2X, INV_DET_L3X,
  INV_CTI_L2X, INV_CTI_L3X,
} from './academy-exam-investigations-v156'

const BASE_EXAMS: Record<string, SocExam> = Object.fromEntries(
  SOC_EXAMS.map((exam) => [exam.id, exam]),
)

const LEVEL_RANK: Record<ExamLevel, number> = { L1: 0, L2: 1, L3: 2 }

/** level of a knowledge question's topic for a specialist bank. */
function topicLevel(bankId: string, topic: string): ExamLevel {
  const map = TOPIC_LEVELS[bankId] ?? {}
  return map[topic] ?? (bankId === 'wire' ? 'L2' : 'L3')
}

/**
 * The level-pitched case set for a specialist exam variant:
 *   L1 — 10 L1 recognition/escalation cases (wire only — the only
 *        specialist course whose curriculum starts at L1)
 *   L2 — the bank's own cases + 5 new L2 depth cases → 15
 *   L3 — the bank's own cases + 5 new L3 depth cases → 15
 */
function variantCases(bankId: string, level: ExamLevel): ExamQuestion[] {
  const base = BASE_EXAMS[bankId].questions.filter((q) => q.caseFile)
  const plus = ({
    wire: level === 'L1' ? INV_WIRE_L1 : level === 'L2' ? INV_WIRE_L2X : INV_WIRE_L3X,
    cloud: level === 'L2' ? INV_CLOUD_L2X : INV_CLOUD_L3X,
    det: level === 'L2' ? INV_DET_L2X : INV_DET_L3X,
    cti: level === 'L2' ? INV_CTI_L2X : INV_CTI_L3X,
  } as Record<string, ExamQuestion[] | undefined>)[bankId]
  if (level === 'L1') return plus ?? base.slice(0, EXAM_LEVEL_CASES.L1)
  return [...base, ...(plus ?? [])].slice(0, EXAM_LEVEL_CASES[level])
}

/**
 * Assemble the knowledge part for a specialist exam at a level:
 * questions whose topic pitches at that level or one below (a
 * senior certifies the junior material too), capped at the
 * level's knowledge budget. Order: deterministic — own-level
 * topics first, then junior, preserving bank order within each.
 */
function variantKnowledge(bankId: string, level: ExamLevel): ExamQuestion[] {
  const knowledge = BASE_EXAMS[bankId].questions.filter((q) => !q.caseFile)
  const pitched = knowledge
    .map((q, i) => ({ q, i, lvl: LEVEL_RANK[topicLevel(bankId, q.topic)] }))
    .filter((x) => x.lvl === LEVEL_RANK[level] || x.lvl === LEVEL_RANK[level] - 1)
    .sort((a, b) => (a.lvl === b.lvl ? a.i - b.i : b.lvl - a.lvl))
    .map((x) => x.q)
  const core = pitched.slice(0, 100)
  // v197: mid-to-high at every level — an L1 paper otherwise ships 0%
  // above-pitch material (level-1 of L1 is nothing), so the paper is all
  // easy-tier. Pull one above-pitch slice (the bank's next-level topics,
  // first-authored order, capped at 25% of the knowledge part) so every
  // paper carries mid-tier weight. L2/L3 papers already mix (level + level-1);
  // the slice only fires when it would change the mix — and it cannot exceed
  // the bank's stock.
  const target = LEVEL_RANK[level]
  const above = knowledge
    .filter((q) => LEVEL_RANK[topicLevel(bankId, q.topic)] === target + 1)
    .slice(0, Math.max(0, Math.floor(core.length * 0.25)))
  if (!above.length) return core
  // keep the paper at ≤100 knowledge questions: drop the same count from the tail
  return [...core.slice(0, 100 - above.length), ...above]
}

/**
 * Build one variant paper (server-side; the browser only ever sees
 * the stripped questions via the exam API).
 */
export function examVariant(examId: string, level: ExamLevel): SocExam | undefined {
  const base = BASE_EXAMS[examId]
  if (!base) return undefined
  if (!(EXAM_LEVEL_CHOICES[examId] ?? []).includes(level)) return undefined
  const knowledge = variantKnowledge(examId, level)
  const cases = variantCases(examId, level)
  const questions = [...knowledge, ...cases]
  // NOTE: no balanceExam here — every source is ALREADY balanced (the base
  // banks ship through balanceExam; the v156 case sets ship pre-balanced
  // through balanceCaseSet). balanceExam is NOT idempotent (a second pass
  // composes the permutation a second time), so re-balancing already-
  // balanced material would skew the key — exactly what the audit caught.
  return {
    ...base,
    id: `${examId}@${level}` as SocExam['id'],
    tier: level,
    difficulty: 'Hard',
    xpPerCorrect: EXAM_LEVEL_XP[level],
    blurb: `${base.blurb.split(' 70% overall')[0]} — v156: the paper is built at ${level} pitch (hard for ${level}): ${knowledge.length} knowledge questions plus ${cases.length} hands-on investigation cases. Practice and the timed attempt for this level paper draw from the same shuffled pool (disjoint practice/cert pools apply to the 7 core exams), so treat it as a level check rather than an unseen-paper certification: passing records a level-check completion only and does not issue a certificate (certificates come only from the core exam). Pass line: ${level === 'L1' ? 70 : level === 'L2' ? 60 : 50}% overall plus at least 60% of the hands-on PBQ points.`,
    questions,
  }
}

/** All variant papers offered by the program (for audits and tests). */
export function examVariants(): Array<{ examId: string; level: ExamLevel; exam: SocExam }> {
  const out: Array<{ examId: string; level: ExamLevel; exam: SocExam }> = []
  for (const [examId, levels] of Object.entries(EXAM_LEVEL_CHOICES)) {
    for (const level of levels) {
      const exam = examVariant(examId, level)
      if (exam) out.push({ examId, level, exam })
    }
  }
  return out
}

/**
 * Resolve a request's exam reference to a paper: an id@level
 * variant (wire@L1) resolves to the variant paper; a bare id
 * resolves to the base bank (unchanged behavior — the tier gates
 * and the default entry into the specialist exams).
 */
export function resolveExam(ref: string): { exam: SocExam; level: ExamLevel | null } | undefined {
  const at = ref.indexOf('@')
  if (at === -1) {
    const base = BASE_EXAMS[ref]
    return base ? { exam: base, level: null } : undefined
  }
  const examId = ref.slice(0, at)
  const level = ref.slice(at + 1) as ExamLevel
  const exam = examVariant(examId, level)
  return exam ? { exam, level } : undefined
}
