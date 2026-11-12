import { NextRequest, NextResponse } from 'next/server'
import { SOC_EXAMS, passMark } from '@/lib/soc/academy-exams'
import type { QuizGradeResult } from '@/lib/soc/academy-quiz-types'
import { completeQuiz } from '@/lib/soc/store'

export const dynamic = 'force-dynamic'

/**
 * Certification-exam delivery + grading (SERVER-SIDE ONLY).
 *
 * GET  ?id=easy|medium|hard|wire → exam metadata + questions with
 *      `answer` and `explain` stripped. Correct answers never
 *      leave the server before submission.
 * POST { id, answers }           → server-side grading. Per-question
 *      results (correct / answerIndex / explain) are returned only
 *      AFTER submission; the score is persisted server-side and
 *      only the improvement over the best pays XP.
 */
function findExam(id: string) {
  return SOC_EXAMS.find((e) => e.id === id)
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id') ?? ''
  const exam = findExam(id)
  if (!exam) return NextResponse.json({ ok: false, message: 'exam not found' }, { status: 404 })
  // v53: investigation case files ship WITH the question — they contain
  // only the scenario + synthetic evidence artifacts, never answer data.
  // `answer` and `explain` remain server-only until POST grading.
  const questions = exam.questions.map((q) => ({
    q: q.q,
    options: q.options,
    topic: q.topic,
    ...(q.caseFile ? { caseFile: q.caseFile } : {}),
  }))
  return NextResponse.json({
    ok: true,
    id: exam.id,
    name: exam.name,
    difficulty: exam.difficulty,
    tier: exam.tier,
    blurb: exam.blurb,
    passPct: exam.passPct,
    passMark: passMark(exam),
    xpPerCorrect: exam.xpPerCorrect,
    total: exam.questions.length,
    topics: Array.from(new Set(exam.questions.map((q) => q.topic))),
    questions,
  })
}

export async function POST(req: NextRequest) {
  let body: { id?: string; answers?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ ok: false, message: 'invalid JSON' }, { status: 400 })
  }
  const exam = findExam(body.id ?? '')
  if (!exam) return NextResponse.json({ ok: false, message: 'exam not found' }, { status: 404 })
  const total = exam.questions.length
  const optionCount = exam.questions[0]?.options.length ?? 0
  // -1 = unanswered (counts as wrong); valid picks are 0..optionCount-1
  if (!Array.isArray(body.answers) || body.answers.length !== total
    || body.answers.some((a) => !Number.isInteger(a) || (a as number) < -1 || (a as number) >= optionCount)) {
    return NextResponse.json({ ok: false, message: 'invalid answers array' }, { status: 400 })
  }

  const answers = body.answers as number[]
  const results: QuizGradeResult[] = exam.questions.map((q, i) => ({
    correct: answers[i] === q.answer,
    answerIndex: q.answer,
    explain: q.explain,
  }))
  const score = results.filter((r) => r.correct).length
  const need = passMark(exam)

  // server-authoritative scoring + persistence (best score kept,
  // only the improvement over the previous best pays XP)
  const r = await completeQuiz(`exam:${exam.id}`, score, total, exam.xpPerCorrect)

  // per-topic breakdown for the result screen
  const topics = new Map<string, { got: number; total: number }>()
  exam.questions.forEach((q, i) => {
    const t = topics.get(q.topic) ?? { got: 0, total: 0 }
    t.total++
    if (results[i].correct) t.got++
    topics.set(q.topic, t)
  })

  return NextResponse.json({
    ok: true,
    id: exam.id,
    score,
    total,
    passMark: need,
    passed: score >= need,
    results,
    topics: [...topics.entries()].map(([topic, v]) => ({ topic, ...v })).sort((a, b) => a.got / a.total - b.got / b.total),
    xpDelta: r.xpDelta ?? 0,
    message: r.message,
  })
}
