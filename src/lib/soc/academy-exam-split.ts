// ============================================================
// Academy Exam Bank Split & Overlap Audit helper.
// Provides honest, deterministic accounting of practice vs
// certification MCQ pools across all 7 core exams AND the 9
// specialist level-variant papers (wire@L1 … cti@L3).
//
// Core exams: since the separation wave every bank holds 220+
// MCQs, so each mode half clears the serving contract (half >=
// 110: the 60-question paper plus the C4 no-repeat margin) and
// the pools are truly disjoint.
//
// Specialist variants (QUALITY FIX, 2027-01-02 counts audit §4):
// the level papers hold only 36–115 questions, so no half can
// clear the serving contract and pbq/serve.ts serves BOTH modes
// from the full variant pool. That is a shared pool, not a
// disjoint split — wire@L1 serves its entire 36-question pool in
// both modes (100% overlap), and the 115-question L3 variants
// overlap ~31 of 60 questions in expectation. A real disjoint
// split at the current paper size is arithmetically impossible
// without new authored content (a 60-question disjoint pair needs
// >=120 level-pitched questions per variant; wire@L1 has 36 in
// total), so the honest state is: variants are level checks on a
// shared shuffled pool, and every surface that claims separate
// banks must scope that claim to the 7 core exams. This audit now
// reports the variants too, so the separation test coverage can
// never again silently cover only the base banks.
// ============================================================
import { SOC_EXAMS } from './academy-exams'
import { examVariants } from './academy-exam-variants'

export interface ExamBankSplitReport {
  examId: string
  totalMcqs: number
  targetPaperSize: number
  /** Questions actually served per paper: min(target, pool size). */
  servedPaperSize: number
  /** Disjoint half capacity if split cleanly into two non-overlapping pools. */
  disjointCapacityPerMode: number
  practicePoolIds: number[]
  certPoolIds: number[]
  /** True only when practice & cert can each draw `targetPaperSize` with 0% overlap. */
  fullyDisjointAtTarget: boolean
  /** Exact minimum overlap count if both modes draw a served paper from this bank. */
  minOverlapCountAtTarget: number
  minOverlapPctAtTarget: number
  /**
   * Expected overlap between one practice and one certification
   * paper as ACTUALLY served: 0 when the serving contract splits
   * the pools, otherwise served^2 / pool for two independent draws
   * from the shared pool (36 for wire@L1 — the whole paper).
   */
  expectedOverlapAtTarget: number
  /** Additional unique MCQs needed to reach 0% overlap at `targetPaperSize`. */
  mcqsNeededForZeroOverlap: number
  /** Slots in the smaller mode half (even = practice, odd = certification). */
  halfSize: number
  /** True when each half can serve the paper plus the C4 no-repeat margin
   *  (half >= 110, mirroring MCQ_MODE_SPLIT_MIN in pbq/serve.ts) — the
   *  condition under which serving actually splits the pools. */
  servingContractMet: boolean
  /** True only when serving ACTUALLY draws the modes from disjoint
   *  halves today (same condition as servingContractMet, named for
   *  the claim it licenses: "separate question banks"). */
  modeSeparated: boolean
}

const DEFAULT_PAPER_SIZE = 60

/** Deterministic alternating split (keeps domain balance intact across order). */
export function computeExamBankSplit(examId: string, totalMcqs: number, targetPaperSize = DEFAULT_PAPER_SIZE): ExamBankSplitReport {
  const practicePoolIds: number[] = []
  const certPoolIds: number[] = []
  for (let i = 0; i < totalMcqs; i++) {
    if (i % 2 === 0) practicePoolIds.push(i)
    else certPoolIds.push(i)
  }
  const disjointCapacityPerMode = Math.min(practicePoolIds.length, certPoolIds.length)
  const required = targetPaperSize * 2
  const mcqsNeededForZeroOverlap = Math.max(0, required - totalMcqs)
  // A pool smaller than the target serves the whole pool (wire@L1:
  // 36), so overlap math must use the SERVED size, not the target —
  // the old formula reported a meaningless 84-question minimum
  // overlap for a 36-question paper.
  const servedPaperSize = Math.min(targetPaperSize, totalMcqs)
  const minOverlapCountAtTarget = Math.max(0, servedPaperSize * 2 - totalMcqs)
  const minOverlapPctAtTarget = servedPaperSize > 0
    ? Number(((minOverlapCountAtTarget / servedPaperSize) * 100).toFixed(1))
    : 0
  const servingContractMet = disjointCapacityPerMode >= 110
  const expectedOverlapAtTarget = servingContractMet || totalMcqs === 0
    ? 0
    : Number(((servedPaperSize * servedPaperSize) / totalMcqs).toFixed(1))

  return {
    examId,
    totalMcqs,
    targetPaperSize,
    servedPaperSize,
    disjointCapacityPerMode,
    practicePoolIds,
    certPoolIds,
    fullyDisjointAtTarget: mcqsNeededForZeroOverlap === 0,
    minOverlapCountAtTarget,
    minOverlapPctAtTarget,
    expectedOverlapAtTarget,
    mcqsNeededForZeroOverlap,
    halfSize: disjointCapacityPerMode,
    servingContractMet,
    modeSeparated: servingContractMet,
  }
}

export function auditAllExamBankSplits(targetPaperSize = DEFAULT_PAPER_SIZE): ExamBankSplitReport[] {
  return SOC_EXAMS.map((e) => computeExamBankSplit(e.id, e.questions.length, targetPaperSize))
}

/**
 * The 9 specialist level-variant papers, audited on the same terms.
 * Every one currently reports modeSeparated: false (shared pool) —
 * see the header. If authored content ever deepens a variant past
 * the serving contract, this report flips honestly on its own.
 */
export function auditVariantBankSplits(targetPaperSize = DEFAULT_PAPER_SIZE): ExamBankSplitReport[] {
  return examVariants().map(({ examId, level, exam }) =>
    computeExamBankSplit(`${examId}@${level}`, exam.questions.length, targetPaperSize))
}
