import { NextRequest, NextResponse } from 'next/server'
import { lessonQuiz, rewindQuiz, KC_XP_PER_CORRECT, REWIND_XP_PER_CORRECT } from '@/lib/soc/academy-quiz-bank'
import {
  lessonKcKey, rewindKey, QUIZ_PASS_PCT,
  type QuizQuestionView, type QuizGradeResult,
} from '@/lib/soc/academy-quiz-types'
import { completeQuiz } from '@/lib/soc/store'

export const dynamic = 'force-dynamic'

/**
 * Academy knowledge-check / rewind-quiz grading.
 *
 * GET  ?kind=lesson|rewind&id=…  → questions with answers stripped.
 * POST { kind, id, answers }     → server-side grading; correct
 * answers and explanations are returned only AFTER submission,
 * and the canonical answers never leave the server before that.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const kind = searchParams.get('kind')
  const id = searchParams.get('id') ?? ''
  const entry = kind === 'rewind' ? rewindQuiz(id) : lessonQuiz(id)
  if (!entry) return NextResponse.json({ ok: false, message: 'quiz not found' }, { status: 404 })
  const questions: QuizQuestionView[] = entry.questions.map((q) => ({
    q: q.q,
    options: q.options,
    ...(q.hint ? { hint: q.hint } : {}),
  }))
  return NextResponse.json({ ok: true, id: entry.id, kind, questions })
}

export async function POST(req: NextRequest) {
  let body: { kind?: string; id?: string; answers?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ ok: false, message: 'invalid JSON' }, { status: 400 })
  }
  const kind = body.kind === 'rewind' ? 'rewind' : 'lesson'
  const id = body.id ?? ''
  const entry = kind === 'rewind' ? rewindQuiz(id) : lessonQuiz(id)
  if (!entry) return NextResponse.json({ ok: false, message: 'quiz not found' }, { status: 404 })
  const optionCount = entry.questions[0]?.options.length ?? 0
  if (!Array.isArray(body.answers) || body.answers.length !== entry.questions.length
    || body.answers.some((a) => !Number.isInteger(a) || (a as number) < 0 || (a as number) >= optionCount)) {
    return NextResponse.json({ ok: false, message: 'invalid answers array' }, { status: 400 })
  }

  const answers = body.answers as number[]
  const results: QuizGradeResult[] = entry.questions.map((q, i) => ({
    correct: answers[i] === q.answer,
    answerIndex: q.answer,
    explain: q.explain,
  }))
  const score = results.filter((r) => r.correct).length
  const total = entry.questions.length
  const passMark = Math.ceil(total * QUIZ_PASS_PCT)

  // server-authoritative scoring + XP (best score kept, improvement-only XP)
  const r = await completeQuiz(kind === 'rewind' ? rewindKey(id) : lessonKcKey(id), score, total, kind === 'rewind' ? REWIND_XP_PER_CORRECT : KC_XP_PER_CORRECT)

  return NextResponse.json({
    ok: true,
    kind,
    id,
    score,
    total,
    passMark,
    passed: score >= passMark,
    results,
    xpDelta: r.xpDelta ?? 0,
    message: r.message,
  })
}
