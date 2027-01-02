import { NextRequest, NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import { userForRequest } from '@/lib/soc/auth'
import { saveExamDraft, examAttemptsFor, openExamAttemptFor, finishExamAttempt } from '@/lib/soc/academy-user'
import { CERT_TIME_LIMIT_SEC, CERT_DEADLINE_GRACE_SEC } from '@/lib/soc/pbq/exam-shape'

export const dynamic = 'force-dynamic'

/**
 * v213 (C1 autosave + C2/G4 history) — the per-user exam attempt
 * lifecycle surface. Every action is ownership-checked (the
 * attempt row must belong to the requesting learner).
 *
 * POST { action: 'save', attemptId, answers, flags, elapsedSec }
 *      → autosave the in-flight draft (answers/flags/elapsed),
 *        throttled to 12/min (the client saves every ~15s and on
 *        answer changes — human-pace writes only).
 * GET  ?exam=<id>   → the learner's attempt history for this exam
 *                    (mode, startedAt, submittedAt, score/passed,
 *                    scaledScore, duration — G4 attempt history),
 *                    newest first. `?exam=all` lists every exam.
 * GET  ?open=<attemptId> → the draft of an in-flight attempt (a
 *      refresh resumes exactly where the learner left: answers,
 *      flags, elapsed seconds).
 */
export async function GET(req: NextRequest) {
  const gate = await guard(req, { route: 'exam-attempt', limit: 60, windowMs: 60_000 })
  if (!gate.ok) return gate.response!
  const actor = gate.actor ?? await userForRequest(req)
  if (!actor) return NextResponse.json({ ok: false, message: 'sign in required' }, { status: 401 })
  const p = new URL(req.url).searchParams
  const openId = p.get('open')
  if (openId) {
    const row = await openExamAttemptFor(actor, openId)
    if (!row) return NextResponse.json({ ok: false, message: 'no open attempt' }, { status: 404 })
    const serverElapsedSec = Math.max(0, Math.round((Date.now() - row.startedAt.getTime()) / 1000))
    return NextResponse.json({
      ok: true,
      attempt: {
        id: row.id, examId: row.examId, mode: row.mode, seed: row.seed,
        elapsedSec: row.mode === 'cert' ? Math.max(row.elapsedSec, serverElapsedSec) : row.elapsedSec,
        startedAt: row.startedAt.toISOString(),
        remainingSec: row.mode === 'cert' ? Math.max(0, CERT_TIME_LIMIT_SEC - serverElapsedSec) : null,
        answers: row.answers ? JSON.parse(row.answers) : null,
        pbq: row.pbqDraft ? JSON.parse(row.pbqDraft) : null,
        flags: row.flags ? JSON.parse(row.flags) : null,
      },
    })
  }
  const examId = p.get('exam')
  const rows = (await examAttemptsFor(actor, examId && examId !== 'all' ? examId : undefined))
    .filter((r) => r.mode !== 'capstone')
  return NextResponse.json({
    ok: true,
    attempts: rows.map((r) => ({
      id: r.id, examId: r.examId, mode: r.mode, status: r.status,
      startedAt: r.startedAt.toISOString(), submittedAt: r.submittedAt?.toISOString() ?? null,
      score: r.score, total: r.total, passed: r.passed, scaledScore: r.scaledScore,
      pbqScore: r.pbqScore, pbqTotal: r.pbqTotal, durationSec: r.durationSec,
    })),
  })
}

export async function POST(req: NextRequest) {
  const gate = await guard(req, { route: 'exam-attempt', limit: 12, windowMs: 60_000, maxBodyBytes: 131_072 })
  if (!gate.ok) return gate.response!
  const actor = gate.actor ?? await userForRequest(req)
  if (!actor) return NextResponse.json({ ok: false, message: 'sign in required' }, { status: 401 })
  const b = (gate.body ?? {}) as Record<string, unknown>
  if ((b.action !== 'save' && b.action !== 'abandon') || typeof b.attemptId !== 'string') {
    return NextResponse.json({ ok: false, message: 'invalid save request' }, { status: 400 })
  }
  if (b.action === 'abandon') {
    // Explicit abandon clears a live cert lock (study plan / AI unlock).
    // Recorded as a submitted failed attempt so peek-abandon-repeat
    // cannot farm papers without cooldown consequences.
    const row = await openExamAttemptFor(actor, b.attemptId)
    if (!row) return NextResponse.json({ ok: false, message: 'attempt not found, closed or not yours' }, { status: 404 })
    const done = await finishExamAttempt(actor, b.attemptId, {
      score: 0, total: 0, pbqScore: 0, pbqTotal: 0, passed: false, scaledScore: 0,
      sections: { mcq: { got: 0, total: 0 }, pbq: { got: 0, total: 0 } },
      topicBreakdown: [], durationSec: Math.max(0, Math.round((Date.now() - row.startedAt.getTime()) / 1000)),
    })
    if (!done) return NextResponse.json({ ok: false, message: 'attempt not found, closed or not yours' }, { status: 404 })
    return NextResponse.json({ ok: true, abandoned: true })
  }
  const openRow = await openExamAttemptFor(actor, b.attemptId)
  if (!openRow) return NextResponse.json({ ok: false, message: 'attempt not found, closed or not yours' }, { status: 404 })
  if (openRow.mode === 'cert') {
    const serverElapsedSec = (Date.now() - openRow.startedAt.getTime()) / 1000
    if (serverElapsedSec > CERT_TIME_LIMIT_SEC + CERT_DEADLINE_GRACE_SEC) {
      return NextResponse.json({
        ok: false,
        code: 'cert-deadline',
        message: 'Certification time limit exceeded — draft can no longer be saved.',
      }, { status: 409 })
    }
  }
  const ok = await saveExamDraft(actor, b.attemptId, b.answers ?? null, b.flags ?? null,
    Number.isInteger(b.elapsedSec) ? (b.elapsedSec as number) : 0, b.pbq ?? undefined)
  if (!ok) return NextResponse.json({ ok: false, message: 'attempt not found, closed or not yours' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
