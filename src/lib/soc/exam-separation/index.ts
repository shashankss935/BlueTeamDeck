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
//
// QUALITY FIX (2027-01-02 counts audit, §4): as authored, the 700
// separation items cycle their answer index 0-1-2-3 deterministically
// (693/693 adjacent transitions are +1 mod 4), so anyone who sees the
// bank order — or a canonical-layout surface — can predict the next
// key. The per-attempt option shuffle in attempt-order.ts hides this
// on served papers, but the bank itself must not carry the pattern.
// Assembly therefore applies a deterministic seeded shuffle of each
// item's options (seeded by exam id + stem, the same stableShuffle
// the rest of the exam program uses), remapping the answer index so
// the correct OPTION TEXT is preserved, then rebalances to exactly
// 25 answers per letter by swapping the correct option into a
// deficit slot. Content, stems, explanations and option sets are
// untouched; only option order changes. Deterministic across
// restarts and identical on every import — no Math.random.
// ============================================================
import type { ExamQuestion, SocExam } from '../academy-types'
import { stableShuffle } from '../exam-balance'
import { EASY_SEPARATION_QUESTIONS } from './easy'
import { MEDIUM_SEPARATION_QUESTIONS } from './medium'
import { HARD_SEPARATION_QUESTIONS } from './hard'
import { WIRE_SEPARATION_QUESTIONS } from './wire'
import { CLOUD_SEPARATION_QUESTIONS } from './cloud'
import { DET_SEPARATION_QUESTIONS } from './det'
import { CTI_SEPARATION_QUESTIONS } from './cti'

/**
 * Deterministically shuffle one separation bank's options and
 * rebalance the answer letters to exactly 25/25/25/25.
 *
 * Pure: the authored arrays are never mutated. The correct option
 * text of every item is preserved (only its position moves), so
 * grading keys stay correct by construction.
 */
export function shuffleSeparationQuestions(
  examId: string,
  items: readonly ExamQuestion[],
): ExamQuestion[] {
  const shuffled = items.map((q) => {
    const order = stableShuffle(
      q.options.map((_, i) => i),
      `separation:${examId}:${q.q}`,
    )
    return {
      ...q,
      options: order.map((i) => q.options[i]!),
      answer: order.indexOf(q.answer),
    }
  })

  // Exact rebalance: while a letter holds more than its quarter
  // share, move the FIRST such item's correct option into the most
  // under-represented slot (swapping with the distractor there).
  // Deterministic; touches only the few items the shuffle left
  // over-represented, and preserves each item's option set.
  const target = shuffled.length / 4
  if (Number.isInteger(target)) {
    const counts = [0, 0, 0, 0]
    for (const q of shuffled) counts[q.answer]!++
    let guard = 0
    while (counts.some((c) => c !== target) && guard++ < 4 * shuffled.length) {
      let from = -1
      let to = -1
      for (let i = 0; i < 4; i++) {
        if (from < 0 || counts[i]! > counts[from]!) from = i
        if (to < 0 || counts[i]! < counts[to]!) to = i
      }
      if (counts[from]! <= target || counts[to]! >= target) break
      const idx = shuffled.findIndex((q) => q.answer === from)
      if (idx < 0) break
      const q = shuffled[idx]!
      const options = [...q.options]
      const tmp = options[to]!
      options[to] = options[from]!
      options[from] = tmp
      shuffled[idx] = { ...q, options, answer: to }
      counts[from]!--
      counts[to]!++
    }
  }
  return shuffled
}

export const EXAM_SEPARATION_QUESTIONS: Record<SocExam['id'], ExamQuestion[]> = {
  easy: shuffleSeparationQuestions('easy', EASY_SEPARATION_QUESTIONS),
  medium: shuffleSeparationQuestions('medium', MEDIUM_SEPARATION_QUESTIONS),
  hard: shuffleSeparationQuestions('hard', HARD_SEPARATION_QUESTIONS),
  wire: shuffleSeparationQuestions('wire', WIRE_SEPARATION_QUESTIONS),
  cloud: shuffleSeparationQuestions('cloud', CLOUD_SEPARATION_QUESTIONS),
  det: shuffleSeparationQuestions('det', DET_SEPARATION_QUESTIONS),
  cti: shuffleSeparationQuestions('cti', CTI_SEPARATION_QUESTIONS),
}

export function applyExamSeparation(exams: SocExam[]): SocExam[] {
  return exams.map((exam) => ({
    ...exam,
    questions: [...exam.questions, ...EXAM_SEPARATION_QUESTIONS[exam.id]],
  }))
}
