// ============================================================
// Academy Exam Bank Split & Overlap Audit helper.
// Provides honest, deterministic accounting of practice vs
// certification MCQ pools across all 7 exams. Since the
// separation wave every bank holds 220+ MCQs, so each mode half
// clears the serving contract (half >= 110: the 60-question paper
// plus the C4 no-repeat margin) and the pools are truly disjoint.
// ============================================================
import { SOC_EXAMS } from './academy-exams'

export interface ExamBankSplitReport {
  examId: string
  totalMcqs: number
  targetPaperSize: number
  /** Disjoint half capacity if split cleanly into two non-overlapping pools. */
  disjointCapacityPerMode: number
  practicePoolIds: number[]
  certPoolIds: number[]
  /** True only when practice & cert can each draw `targetPaperSize` with 0% overlap. */
  fullyDisjointAtTarget: boolean
  /** Exact minimum overlap count if both modes draw `targetPaperSize` from this bank. */
  minOverlapCountAtTarget: number
  minOverlapPctAtTarget: number
  /** Additional unique MCQs needed to reach 0% overlap at `targetPaperSize`. */
  mcqsNeededForZeroOverlap: number
  /** Slots in the smaller mode half (even = practice, odd = certification). */
  halfSize: number
  /** True when each half can serve the paper plus the C4 no-repeat margin
   *  (half >= 110, mirroring MCQ_MODE_SPLIT_MIN in pbq/serve.ts) — the
   *  condition under which serving actually splits the pools. */
  servingContractMet: boolean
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
  const minOverlapCountAtTarget = Math.max(0, targetPaperSize * 2 - totalMcqs)
  const minOverlapPctAtTarget = targetPaperSize > 0
    ? Number(((minOverlapCountAtTarget / targetPaperSize) * 100).toFixed(1))
    : 0

  return {
    examId,
    totalMcqs,
    targetPaperSize,
    disjointCapacityPerMode,
    practicePoolIds,
    certPoolIds,
    fullyDisjointAtTarget: mcqsNeededForZeroOverlap === 0,
    minOverlapCountAtTarget,
    minOverlapPctAtTarget,
    mcqsNeededForZeroOverlap,
    halfSize: disjointCapacityPerMode,
    servingContractMet: disjointCapacityPerMode >= 110,
  }
}

export function auditAllExamBankSplits(targetPaperSize = DEFAULT_PAPER_SIZE): ExamBankSplitReport[] {
  return SOC_EXAMS.map((e) => computeExamBankSplit(e.id, e.questions.length, targetPaperSize))
}
