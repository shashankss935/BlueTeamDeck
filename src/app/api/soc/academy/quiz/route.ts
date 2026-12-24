import { NextRequest, NextResponse } from 'next/server'
import { lessonQuiz, rewindQuiz, KC_XP_PER_CORRECT, REWIND_XP_PER_CORRECT } from '@/lib/soc/academy-quiz-bank'
import {
  lessonKcKey, rewindKey, QUIZ_PASS_PCT,
  type QuizQuestionView, type QuizGradeResult,
} from '@/lib/soc/academy-quiz-types'
import { completeQuiz } from '@/lib/soc/store'
import { newAttemptSeed, parseAttemptSeed, attemptQuestionOrder, attemptOptionOrder, canonicalizeAttemptAnswers } from '@/lib/soc/attempt-order'
import { userForRequest } from '@/lib/soc/auth'
import { gateLesson, gateModuleAssessment } from '@/lib/soc/academy-prereq-gate'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

/**
 * Academy knowledge-check / rewind-quiz grading.
 *
 * GET  ?kind=lesson|rewind&id=…  → questions with answers stripped.
 *      U2 (v211.2): every GET mints a fresh attempt `seed` and returns
 *      the questions in a seed-permuted ORDER with seed-permuted
 *      OPTIONS — consecutive attempts visibly differ (on top of the
 *      stable balanced layout from the quiz bank).
 * POST { kind, id, answers, seed } → server-side grading; correct
 *      answers and explanations are returned only AFTER submission,
 *      and the canonical answers never leave the server before that.
 *      With `seed` the submitted answers are mapped back through the
 *      same permutations before grading (server-authoritative,
 *      stateless); without `seed` the answers are graded against the
 *      canonical bank layout (programmatic contract — voice tutor,
 *      tests). Results align to the submitted attempt positions.
 */
export async function GET(req: NextRequest) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'quiz', auth: 'user' })
  if (!g.ok) return g.response!

  const { searchParams } = new URL(req.url)
  const kind = searchParams.get('kind')
  const id = searchParams.get('id') ?? ''
  const entry = kind === 'rewind' ? rewindQuiz(id) : lessonQuiz(id)
  if (!entry) return NextResponse.json({ ok: false, message: 'quiz not found' }, { status: 404 })
  const seed = newAttemptSeed()
  const order = attemptQuestionOrder(entry.questions.length, seed)
  const questions: QuizQuestionView[] = order.map((qi) => {
    const q = entry.questions[qi]
    const opts = attemptOptionOrder(q.options.length, seed, qi)
    return {
      q: q.q,
      options: opts.map((oi) => q.options[oi]),
      ...(q.hint ? { hint: q.hint } : {}),
    }
  })
  return NextResponse.json({ ok: true, id: entry.id, kind, seed, questions })
}

export async function POST(req: NextRequest) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'quiz-post' })
  if (!g.ok) return g.response!
  let body: { kind?: string; id?: string; answers?: unknown; seed?: unknown }
  try {
    body = g.body as { kind?: string; id?: string; answers?: unknown; seed?: unknown }
  } catch {
    return NextResponse.json({ ok: false, message: 'invalid JSON' }, { status: 400 })
  }
  const kind = body.kind === 'rewind' ? 'rewind' : 'lesson'
  const id = body.id ?? ''
  const entry = kind === 'rewind' ? rewindQuiz(id) : lessonQuiz(id)
  if (!entry) return NextResponse.json({ ok: false, message: 'quiz not found' }, { status: 404 })
  // v213 (G6): prerequisites are enforced server-side — the lesson KC and
  // the module assessment both sit behind the module unlock chain. The
  // rewind pass IS the test-out that unlocks the next module.
  const actor = await userForRequest(req)
  const gate = kind === 'rewind' ? await gateModuleAssessment(id, actor) : await gateLesson(id, actor)
  if (!gate.ok) return NextResponse.json({ ok: false, locked: true, message: gate.message }, { status: 403 })
  const optionCount = entry.questions[0]?.options.length ?? 0
  if (!Array.isArray(body.answers) || body.answers.length !== entry.questions.length
    || body.answers.some((a) => !Number.isInteger(a) || (a as number) < 0 || (a as number) >= optionCount)) {
    return NextResponse.json({ ok: false, message: 'invalid answers array' }, { status: 400 })
  }

  const answers = body.answers as number[]
  // U2: with a seed the answers arrive permuted (attempt order + displayed
  // option picks) — map back to canonical indices before grading. Without
  // a seed: canonical bank layout (programmatic contract).
  const seed = parseAttemptSeed(body.seed)
  const total = entry.questions.length
  const canonical = seed
    ? canonicalizeAttemptAnswers(answers, total, entry.questions.map((q) => q.options.length), seed)
    : answers
  // results align to the ATTEMPT positions the client submitted against;
  // with a seed, answerIndex is the DISPLAYED index of the correct option
  const results: QuizGradeResult[] = seed
    ? attemptQuestionOrder(total, seed).map((qi) => {
        const q = entry.questions[qi]
        const optOrder = attemptOptionOrder(q.options.length, seed, qi)
        return {
          correct: canonical[qi] === q.answer,
          answerIndex: optOrder.indexOf(q.answer),
          explain: q.explain,
          // v134: per-option explanations unlock with the grade (never client-side)
          optionNotes: q.optionNotes,
        }
      })
    : entry.questions.map((q, i) => ({
        correct: canonical[i] === q.answer,
        answerIndex: q.answer,
        explain: q.explain,
        // v134: per-option explanations unlock with the grade (never client-side)
        optionNotes: q.optionNotes,
      }))
  const score = results.filter((r) => r.correct).length
  const passMark = Math.ceil(total * QUIZ_PASS_PCT)

  // server-authoritative scoring + XP (best score kept, improvement-only XP).
  // v213 (MULTIUSER): signed-in learners bank the score to their own
  // namespace; anonymous attempts keep the shared singleton behavior.
  const r = await completeQuiz(kind === 'rewind' ? rewindKey(id) : lessonKcKey(id), score, total, kind === 'rewind' ? REWIND_XP_PER_CORRECT : KC_XP_PER_CORRECT, actor)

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

// v134: optionNotes (per-option explanations) ride every question payload — the
// quiz UI renders the why-other-options list from them.
