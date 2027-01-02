// ============================================================
// CyberRange SOC — Certification exam program
// One exam per career level: Easy (L1), Medium (L2), Hard (L3),
// plus the four advanced certifications (NET/CLOUD/DET/CTI-401) — all
// assessments (CLOUD-401, DET-401, CTI-401).
// ============================================================
import type { SocExam } from './academy-types'
import { EASY_EXAM } from './academy-exam-easy'
import { MEDIUM_EXAM } from './academy-exam-medium'
import { HARD_EXAM } from './academy-exam-hard'
import { WIRE_EXAM } from './academy-exam-wire'
import { CLOUD_EXAM } from './academy-exam-cloud'
import { DET_EXAM } from './academy-exam-det'
import { CTI_EXAM } from './academy-exam-cti'
import { applySc200ExamUpgrades } from './academy-exam-sc200-upgrades'
import { applyExamDepth } from './academy-exam-depth'
import { applyExamSeparation } from './exam-separation'

// Depth extension appends AFTER the SC-200 overlay (index patches
// stay put); the separation wave then adds +100 MCQs per bank:
// banks hold 220 MCQs (225 for medium/hard), so practice and
// certification draw from disjoint halves (see pbq/serve.ts).
export const SOC_EXAMS: SocExam[] = applyExamSeparation(applyExamDepth(applySc200ExamUpgrades([
  EASY_EXAM, MEDIUM_EXAM, HARD_EXAM, WIRE_EXAM, CLOUD_EXAM, DET_EXAM, CTI_EXAM,
])))

export const TOTAL_EXAM_QUESTIONS = SOC_EXAMS.reduce((s, e) => s + e.questions.length, 0)

export function examById(id: string): SocExam | undefined {
  return SOC_EXAMS.find((e) => e.id === id)
}

/** storage key used in progress.quizScores, e.g. 'exam:easy' */
export function examKey(exam: SocExam): string {
  return `exam:${exam.id}`
}

/** number of correct answers required to pass */
export function passMark(exam: SocExam): number {
  return Math.ceil(exam.questions.length * exam.passPct)
}

/** did the best stored score pass this exam? */
export function isExamPassed(exam: SocExam, bestScore: number | undefined | null): boolean {
  return bestScore != null && bestScore >= passMark(exam)
}

/** XP earned for a new attempt — only the improvement over the best pays */
export function examXpDelta(exam: SocExam, score: number, priorBest: number | null | undefined): number {
  const prev = priorBest ?? 0
  return score > prev ? (score - prev) * exam.xpPerCorrect : 0
}

export const DIFFICULTY_STYLES: Record<string, string> = {
  Easy: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
  Medium: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
  Hard: 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit',
}
