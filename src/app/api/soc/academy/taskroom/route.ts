import { NextRequest, NextResponse } from 'next/server'
import { lessonQuiz, KC_XP_PER_CORRECT } from '@/lib/soc/academy-quiz-bank'
import { LESSON_KC_QUESTIONS, type QuizQuestionView, type QuizGradeResult } from '@/lib/soc/academy-quiz-types'
import { kcqKey } from '@/lib/soc/academy-taskroom'
import { completeQuiz, taskRoomProgress } from '@/lib/soc/store'
import { userForRequest } from '@/lib/soc/auth'
import { gateLesson } from '@/lib/soc/academy-prereq-gate'
// v211.1: platform guard — per-IP throttle on both verbs (60/min: quiz
// answering is quick-fire but human) + 64 KiB body cap on the POST.
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

/**
 * v180 Task Room API — the training-platform room flow over the
 * lesson's OWN knowledge-check bank (no new question content:
 * the questions the lesson already grades server-side sit inline
 * under the topic task that teaches them).
 *
 * GET  ?lesson=<id>                     → questions with answers and
 *                                          hints stripped + credit state.
 * POST { lesson, qIndex, answer }       → grade ONE question server-side.
 *   • wrong  → { correct:false } — retryable, canonical answer withheld.
 *   • right  → credits `kcq:<lesson>:<qIndex>` (XP paid once on the first
 *     credit) and, when the LAST question lands, banks the classic
 *     `lesson:<id>` checkpoint score at full marks so the existing
 *     completeLesson gate opens through the same earned rule as always.
 */

function bank(lessonId: string) {
  const entry = lessonQuiz(lessonId)
  if (!entry || entry.questions.length < LESSON_KC_QUESTIONS) return undefined
  return entry
}

export async function GET(req: NextRequest) {
  const gate = await guard(req, { route: 'taskroom', limit: 60, windowMs: 60_000 })
  if (!gate.ok) return gate.response!
  const lessonId = new URL(req.url).searchParams.get('lesson') ?? ''
  const entry = bank(lessonId)
  if (!entry) return NextResponse.json({ ok: false, message: 'lesson room not found' }, { status: 404 })
  const questions: QuizQuestionView[] = entry.questions.map((q) => ({
    q: q.q,
    options: q.options,
    ...(q.hint ? { hint: q.hint } : {}),
  }))
  const { credited, kcScore } = await taskRoomProgress(lessonId, await userForRequest(req))
  return NextResponse.json({ ok: true, lesson: lessonId, questions, credited, kcScore })
}

export async function POST(req: NextRequest) {
  const gate = await guard(req, { route: 'taskroom', limit: 60, windowMs: 60_000 })
  if (!gate.ok) return gate.response!
  const body = (gate.body ?? {}) as { lesson?: string; qIndex?: number; answer?: number }
  const lessonId = body.lesson ?? ''
  const entry = bank(lessonId)
  if (!entry) return NextResponse.json({ ok: false, message: 'lesson room not found' }, { status: 404 })
  const { qIndex, answer } = body
  if (qIndex === undefined || answer === undefined
    || !Number.isInteger(qIndex) || qIndex < 0 || qIndex >= entry.questions.length
    || !Number.isInteger(answer) || answer < 0 || answer >= (entry.questions[qIndex]?.options.length ?? 0)) {
    return NextResponse.json({ ok: false, message: 'invalid question/answer' }, { status: 400 })
  }

  const q = entry.questions[qIndex]!
  if (answer !== q.answer) {
    // wrong answers stay retryable; the canonical answer only ships
    // with a correct attempt's graded result
    return NextResponse.json({ ok: true, credited: false, result: { correct: false } })
  }

  // v213 (G6): the module unlock chain is enforced server-side BEFORE any
  // credit banks. Wrong answers stay free to submit (retryable) — only the
  // EARNING path is gated.
  const actor = await userForRequest(req)
  const prereq = await gateLesson(lessonId, actor)
  if (!prereq.ok) return NextResponse.json({ ok: false, locked: true, message: prereq.message }, { status: 403 })

  const result: QuizGradeResult = {
    correct: true,
    answerIndex: q.answer,
    explain: q.explain,
    ...(q.optionNotes ? { optionNotes: q.optionNotes } : {}),
  }

  // first correct credit pays XP once (completeQuiz keeps the best
  // score — a re-graded right answer on a retry pays nothing new)
  // v213 (MULTIUSER): credits bank to the signed-in learner's namespace.
  const r = await completeQuiz(kcqKey(lessonId, qIndex), 1, 1, KC_XP_PER_CORRECT, actor)

  // the room's questions ARE the lesson knowledge check: when the last
  // one is credited, bank the classic `lesson:<id>` score at full marks
  // so completeLesson()'s existing gate (≥ pass mark) opens with nothing
  // re-authored. XP for the checkpoint itself stays with the per-question
  // credits (xpPerCorrect 0 here — no double payment).
  const { credited } = await taskRoomProgress(lessonId, actor)
  let banked = false
  if (credited.every(Boolean)) {
    const res = await completeQuiz(`lesson:${lessonId}`, LESSON_KC_QUESTIONS, LESSON_KC_QUESTIONS, 0, actor)
    banked = res.ok
  }
  return NextResponse.json({
    ok: true,
    credited: true,
    result,
    banked,
    xpDelta: r.xpDelta ?? 0,
  })
}
