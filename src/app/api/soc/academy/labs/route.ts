// ============================================================
// Academy Labs & Capstones API.
//   POST { action: 'hint', labId, hintIndex }
//   POST { action: 'grade-lab', labId, input, findings, aiFeedback? }
//   POST { action: 'grade-capstone', capstoneId, report, aiFeedback? }
//
// Guide contract, enforced server-side via serverGuideGate:
// Guide OFF / Solo / a live certification attempt = zero hints
// and zero AI coaching (403 for hint requests; grading still
// returns the deterministic score + check debrief after submit,
// which is assessment, not coaching). AI feedback rides the
// existing NVIDIA → GLM → Kimi → MiniMax ladder with a
// deterministic fallback, and consumes the shared AI budget.
// ============================================================

import { NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import { GUIDE_MODE_HEADER } from '@/lib/soc/shared/guide-modes'
import { serverGuideGate, guideOffResponse } from '@/lib/soc/server-guide-gate'
import { checkAndConsumeAiBudget, aiBudgetExceededPayload } from '@/lib/soc/ai-budget'
import { nvidiaStatus } from '@/lib/soc/nvidia'
import { aiFeedback, gradeCapstone, gradeLab, labHints } from '@/lib/soc/academy-labs/server'
import { gradeArtifactPack } from '@/lib/soc/academy-artifact-packs-server'

export const dynamic = 'force-dynamic'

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

  if (action === 'grade-pack') {
    const packId = typeof body.packId === 'string' ? body.packId.trim() : ''
    const rawAnswers = body.answers && typeof body.answers === 'object' && !Array.isArray(body.answers)
      ? body.answers as Record<string, unknown>
      : {}
    const answers: Record<string, string> = {}
    for (const [k, v] of Object.entries(rawAnswers)) {
      if (typeof v === 'string') answers[k] = v.slice(0, 500)
      else if (typeof v === 'number' && Number.isFinite(v)) answers[k] = String(v).slice(0, 120)
    }
    try {
      const graded = gradeArtifactPack(packId, answers)
      return NextResponse.json({
        ok: true,
        packId: graded.packId,
        score: graded.score,
        maxScore: graded.maxScore,
        pct: graded.pct,
        passed: graded.passed,
        perTask: graded.perTask,
        guideOff: true,
        feedbackSource: 'artifact-pack-grader',
      })
    } catch {
      return NextResponse.json({ ok: false, error: 'Unknown artifact pack.' }, { status: 404 })
    }
  }

  if (action === 'grade-lab' || action === 'grade-capstone') {
    const wantAi = body.aiFeedback === true && !gate.off
    let outcome
    let title = ''
    let excerpt = ''
    if (action === 'grade-lab') {
      const input = typeof body.input === 'string' ? body.input.slice(0, 8000) : ''
      const findings = typeof body.findings === 'string' ? body.findings.slice(0, 8000) : ''
      outcome = gradeLab(typeof body.labId === 'string' ? body.labId : '', input, findings)
      title = typeof body.labId === 'string' ? body.labId : 'lab'
      excerpt = `${input}\n\nFindings: ${findings}`
    } else {
      const report = typeof body.report === 'string' ? body.report.slice(0, 30000) : ''
      outcome = gradeCapstone(typeof body.capstoneId === 'string' ? body.capstoneId : '', report)
      title = typeof body.capstoneId === 'string' ? body.capstoneId : 'capstone'
      excerpt = report
    }
    if (!outcome.ok) return NextResponse.json({ ok: false, error: outcome.error }, { status: 404 })

    if (wantAi) {
      const hasUpstream = nvidiaStatus().configured || Boolean(
        process.env.ZAI_API_KEY?.trim() || process.env.GLM_API_KEY?.trim() ||
        process.env.KIMI_API_KEY?.trim() || process.env.MINIMAX_API_KEY?.trim(),
      )
      let budgetChecked = false
      if (hasUpstream && process.env.AI_DISABLED !== '1') {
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
    return NextResponse.json({ ...outcome, guideOff: gate.off })
  }

  return NextResponse.json({ ok: false, error: 'Unknown action. Use hint, grade-pack, grade-lab or grade-capstone.' }, { status: 400 })
}
