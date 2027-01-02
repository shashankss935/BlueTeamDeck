// ============================================================
// Academy exam bank separation wave (server-side only).
//
// +100 original scenario MCQs per certification bank (700 total),
// appended AFTER the SC-200 overlay and the depth wave so every
// index-based patch stays put. Banks reach 220 MCQs (225 for
// medium/hard): each mode half holds >=110 slots, so the serving
// contract in pbq/serve.ts engages and practice (even slots) and
// certification (odd slots) draw from fully disjoint pools —
// 0% overlap on the 60-question papers, with the C4 no-repeat
// margin intact inside each half.
// ============================================================
import type { ExamQuestion, SocExam } from '../academy-types'
import { EASY_SEPARATION_QUESTIONS } from './easy'
import { MEDIUM_SEPARATION_QUESTIONS } from './medium'
import { HARD_SEPARATION_QUESTIONS } from './hard'
import { WIRE_SEPARATION_QUESTIONS } from './wire'
import { CLOUD_SEPARATION_QUESTIONS } from './cloud'
import { DET_SEPARATION_QUESTIONS } from './det'
import { CTI_SEPARATION_QUESTIONS } from './cti'

export const EXAM_SEPARATION_QUESTIONS: Record<SocExam['id'], ExamQuestion[]> = {
  easy: EASY_SEPARATION_QUESTIONS,
  medium: MEDIUM_SEPARATION_QUESTIONS,
  hard: HARD_SEPARATION_QUESTIONS,
  wire: WIRE_SEPARATION_QUESTIONS,
  cloud: CLOUD_SEPARATION_QUESTIONS,
  det: DET_SEPARATION_QUESTIONS,
  cti: CTI_SEPARATION_QUESTIONS,
}

export function applyExamSeparation(exams: SocExam[]): SocExam[] {
  return exams.map((exam) => ({
    ...exam,
    questions: [...exam.questions, ...EXAM_SEPARATION_QUESTIONS[exam.id]],
  }))
}
