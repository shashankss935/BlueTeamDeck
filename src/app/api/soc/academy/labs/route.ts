// ============================================================
// Academy Labs, Artifact Packs & Capstones API.
//   POST { action: 'hint', labId, hintIndex }
//   POST { action: 'grade-lab', labId, input, findings, aiFeedback? }
//   POST { action: 'grade-artifact-pack', packId, answers }
//   POST { action: 'start-capstone', capstoneId }
//   POST { action: 'grade-capstone', capstoneId, report, aiFeedback?,
//          certGate?, attemptToken? }
//
// Guide contract, enforced server-side via serverGuideGate:
// Guide OFF / Solo / a live certification attempt = zero hints
// and zero AI coaching (403 for hint requests; grading still
// returns the deterministic score + check debrief after submit,
// which is assessment, not coaching). Artifact packs are Guide
// OFF by design: no hints, no AI feedback, per-task debrief only
// after submission. The timed capstone cert gate is Guide OFF
// too; the AI semantic judge there is post-submission grading
// (bounded adjustment, cannot rescue keyword stuffing), never
// coaching. AI rides the NVIDIA → GLM → Kimi → MiniMax ladder
// with deterministic fallback and consumes the shared AI budget.
// Passing the timed capstone records the course capstone gate
// score (capstoneKey) so certification completion can see it.
// ============================================================

import { NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import { GUIDE_MODE_HEADER } from '@/lib/soc/shared/guide-modes'
import { serverGuideGate, guideOffResponse } from '@/lib/soc/server-guide-gate'
import { checkAndConsumeAiBudget, aiBudgetExceededPayload } from '@/lib/soc/ai-budget'
import { nvidiaStatus } from '@/lib/soc/nvidia'
import {
  aiCapstoneJudge, aiFeedback, consumeCapstoneAttemptFor, finalizeCapstoneAttemptScore,
  gradeCapstone, gradeLab, hasLiveCapstoneFor, labHints, startCapstoneAttemptFor,
} from '@/lib/soc/academy-labs/server'
import { consumePackAttempt, gradeArtifactPack } from '@/lib/soc/academy-artifact-packs-server'
import { capstoneById } from '@/lib/soc/academy-labs/catalog'
import { capstoneKey } from '@/lib/soc/academy-progress'
import { recordQuizFor } from '@/lib/soc/academy-user'

export const dynamic = 'force-dynamic'

function hasAiUpstream(): boolean {
  return nvidiaStatus().configured || Boolean(
    process.env.ZAI_API_KEY?.trim() || process.env.GLM_API_KEY?.trim() ||
    process.env.KIMI_API_KEY?.trim() || process.env.MINIMAX_API_KEY?.trim(),
  )
}

/** Best-score recording must never fail grading. */
async function recordBest(actor: Parameters<typeof recordQuizFor>[0] | null, key: string, score: number) {
  if (!actor) return
  try { await recordQuizFor(actor, key, Math.round(score), 100, 0) } catch { /* grading stands */ }
}

export async function POST(req: Request) {
  const g = await guard(req, { route: 'academy-labs', limit: 60, windowMs: 60_000, maxBodyBytes: 128 * 1024 })
  if (!g.ok) return NextResponse.json(await g.response!.json(), { status: g.response!.status })
  const body = (g.body ?? {}) as Record<string, unknown>
  const action = body.action
  const gate = await serverGuideGate({
    clientMode: req.headers.get(GUIDE_MODE_HEADER),
    actor: g.actor ?? null,
  })

  if (action === 'hint') {
    if (gate.off) return NextResponse.json(guideOffResponse('Academy Labs hints'), { status: 403 })
    const hints = typeof body.labId === 'string' ? labHints(body.labId) : null
    if (!hints) return NextResponse.json({ ok: false, error: 'Unknown lab.' }, { status: 404 })
    const idx = Math.min(Math.max(0, Number(body.hintIndex) || 0), hints.length - 1)
    return NextResponse.json({ ok: true, hint: hints[idx], hintIndex: idx, totalHints: hints.length })
  }

  if (action === 'grade-artifact-pack' || action === 'grade-pack') {
    // Guide OFF by design, whatever the client claims: no hints and
    // no AI coaching/feedback on a graded pack — score + per-task
    // correct/incorrect debrief after submission only.
    const packId = typeof body.packId === 'string' ? body.packId : ''
    const rawAnswers = (body.answers ?? {}) as Record<string, unknown>
    const answers: Record<string, string> = {}
    for (const [k, v] of Object.entries(rawAnswers).slice(0, 20)) {
      if (typeof v === 'string') answers[k] = v.slice(0, 500)
      else if (typeof v === 'number' && Number.isFinite(v)) answers[k] = String(v).slice(0, 120)
    }
    // Attempt limit: graded packs are not an unlimited oracle.
    // Attempts 1-3 get per-task debrief, 4-6 score only, then a
    // rolling-hour refusal. Keyed by signed-in actor; anonymous
    // grading shares one bucket (sign in for your own allowance).
    const attempt = consumePackAttempt(g.actor?.id ?? 'anonymous', packId)
    if (!attempt.allowed) {
      return NextResponse.json({
        ok: false,
        error: `Graded-pack attempt limit reached for this hour. Re-examine the evidence and retry in about ${Math.ceil(attempt.retryAfterSec / 60)} minutes.`,
        retryAfterSec: attempt.retryAfterSec, attemptsRemaining: 0,
      }, { status: 429 })
    }
    try {
      const grade = gradeArtifactPack(packId, answers)
      await recordBest(g.actor ?? null, `artifact-pack:${packId}`, grade.pct)
      const perTask = attempt.debriefWithheld ? [] : grade.perTask
      return NextResponse.json({
        ok: true, guideOff: true, score: grade.pct, passed: grade.passed,
        pct: grade.pct, perTask, maxScore: grade.maxScore,
        packId: grade.packId, points: grade.score, maxPoints: grade.maxScore,
        attempt: attempt.attempt, attemptsRemaining: attempt.attemptsRemaining,
        debriefWithheld: attempt.debriefWithheld,
        checks: perTask.map((t) => ({
          id: t.taskId, label: `Task ${t.taskId.replace(/^t/, '')}`, weight: t.points, passed: t.correct,
        })),
        feedback: attempt.debriefWithheld
          ? `Score only on attempt ${attempt.attempt}: per-task debrief is withheld after 3 attempts so the pack cannot be brute-forced field by field. ${attempt.attemptsRemaining} attempt(s) left this hour.`
          : grade.passed
            ? 'Artifact pack passed. Debrief: revisit any incorrect task against the VM files while it is fresh.'
            : `Not yet — re-examine the VM files for the incorrect tasks and resubmit. No hints are available on graded packs. ${attempt.attemptsRemaining} attempt(s) left this hour.`,
        feedbackSource: 'artifact-pack-grader',
      })
    } catch {
      return NextResponse.json({ ok: false, error: 'Unknown artifact pack.' }, { status: 404 })
    }
  }

  if (action === 'start-capstone') {
    const capstoneId = typeof body.capstoneId === 'string' ? body.capstoneId : ''
    if (!g.actor) return NextResponse.json({ ok: false, error: 'Sign in to start a timed capstone attempt.' }, { status: 401 })
    const started = await startCapstoneAttemptFor(g.actor, capstoneId)
    if (!started.ok) {
      return NextResponse.json({
        ok: false,
        error: started.error,
        ...(started.cooldownUntil ? { cooldownUntil: started.cooldownUntil } : {}),
      }, { status: started.status })
    }
    const attempt = started.attempt
    return NextResponse.json({
      ok: true, guideOff: true, certGate: true, reused: !!attempt.reused,
      attemptToken: attempt.token, capstoneId: attempt.capstoneId, trackCode: attempt.trackCode,
      startedAt: attempt.startedAt, deadlineAt: attempt.deadlineAt, timedMinutes: attempt.timedMinutes,
      message: attempt.reused
        ? `Resumed active timed ${attempt.trackCode} capstone window (Guide OFF).`
        : `Timed certification capstone started: ${attempt.timedMinutes} minutes, Guide OFF, minimum 300 words. Submit inside the window to satisfy the ${attempt.trackCode} capstone gate.`,
    })
  }

  if (action === 'grade-lab' || action === 'grade-capstone') {
    const capstoneId = action === 'grade-capstone' && typeof body.capstoneId === 'string' ? body.capstoneId : ''
    const hasToken = typeof body.attemptToken === 'string' && body.attemptToken.trim().length > 0
    const liveCap = action === 'grade-capstone' && g.actor && capstoneId
      ? await hasLiveCapstoneFor(g.actor.id, capstoneId).catch(() => false)
      : false
    // Server-derived certGate: client cannot bypass by omitting certGate=true
    // when submitting a timed token or while a live capstone attempt is open.
    const certGate = action === 'grade-capstone' && (body.certGate === true || hasToken || liveCap)
    // Cert gate is Guide OFF by law: AI coaching feedback never runs;
    // only the post-submission semantic judge may adjust the grade.
    const wantAi = body.aiFeedback === true && !gate.off && !certGate
    let outcome
    let title = ''
    let excerpt = ''
    if (action === 'grade-lab') {
      const input = typeof body.input === 'string' ? body.input.slice(0, 8000) : ''
      const findings = typeof body.findings === 'string' ? body.findings.slice(0, 8000) : ''
      outcome = gradeLab(typeof body.labId === 'string' ? body.labId : '', input, findings)
      title = typeof body.labId === 'string' ? body.labId : 'lab'
      excerpt = `${input}\n\nFindings: ${findings}`
      if (outcome.ok) await recordBest(g.actor ?? null, `academy-lab:${title}`, outcome.score)
    } else {
      const report = typeof body.report === 'string' ? body.report.slice(0, 30000) : ''
      title = capstoneId || 'capstone'
      excerpt = report
      if (certGate) {
        if (!g.actor) return NextResponse.json({ ok: false, error: 'Sign in for a timed capstone attempt.' }, { status: 401 })
        const token = typeof body.attemptToken === 'string' ? body.attemptToken : ''
        const verified = await consumeCapstoneAttemptFor(g.actor, capstoneId, token)
        if (!verified.ok) return NextResponse.json({ ok: false, error: verified.error }, { status: 403 })
        outcome = gradeCapstone(capstoneId, report, {
          certGate: true, elapsedSec: verified.elapsedSec, withinWindow: verified.withinWindow,
        })
        if (outcome.ok && outcome.integrity && hasAiUpstream() && process.env.AI_DISABLED !== '1') {
          const budget = await checkAndConsumeAiBudget(g.actor)
          if (budget.allowed) {
            const judge = await aiCapstoneJudge({
              title, report, deterministicScore: outcome.score, checks: outcome.checks,
              integrity: outcome.integrity, userId: g.actor.id, userRole: g.actor.role,
              isGuest: g.actor.isGuest, budgetChecked: true,
            })
            if (judge) {
              const capstone = capstoneById(capstoneId)
              // AI judge can never rescue a gated attempt (stuffing
              // or too-fast paste): caps stay applied after adjustment.
              const gated = outcome.integrity.stuffing || outcome.integrity.tooFast
              const adjusted = gated
                ? Math.min(49, Math.max(0, outcome.score + judge.adjustment))
                : Math.max(0, Math.min(100, outcome.score + judge.adjustment))
              outcome = {
                ...outcome,
                score: adjusted,
                passed: adjusted >= (capstone?.passMark ?? 70) && !gated && verified.withinWindow,
                aiJudge: judge,
                feedback: `${outcome.feedback}\nAI semantic judge (${judge.source}): ${judge.verdict} (adjustment ${judge.adjustment >= 0 ? '+' : ''}${judge.adjustment}).`,
                feedbackSource: judge.source,
              }
            }
          }
        }
        if (verified.attemptId && outcome.ok) {
          await finalizeCapstoneAttemptScore(g.actor.id, verified.attemptId, outcome.score, outcome.passed)
        }
        if (outcome.ok && outcome.passed) {
          const capstone = capstoneById(capstoneId)
          if (capstone) await recordBest(g.actor, capstoneKey(capstone.trackCode), outcome.score)
        }
      } else {
        outcome = gradeCapstone(capstoneId, report)
      }
    }
    if (!outcome.ok) return NextResponse.json({ ok: false, error: outcome.error }, { status: 404 })

    if (wantAi) {
      let budgetChecked = false
      if (hasAiUpstream() && process.env.AI_DISABLED !== '1') {
        const budget = await checkAndConsumeAiBudget(g.actor)
        if (!budget.allowed) return NextResponse.json(aiBudgetExceededPayload(budget), { status: 429 })
        budgetChecked = true
      }
      const ai = await aiFeedback({
        title, score: outcome.score, checks: outcome.checks, submissionExcerpt: excerpt,
        userId: g.actor?.id, userRole: g.actor?.role, isGuest: g.actor?.isGuest, budgetChecked,
      })
      outcome = { ...outcome, feedback: ai.feedback, feedbackSource: ai.source }
    }
    return NextResponse.json({ ...outcome, guideOff: gate.off || certGate })
  }

  return NextResponse.json({ ok: false, error: 'Unknown action. Use hint, grade-lab, grade-pack, grade-artifact-pack, start-capstone or grade-capstone.' }, { status: 400 })
}
