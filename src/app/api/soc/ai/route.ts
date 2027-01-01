// ============================================================
// CyberRange SOC — v41: the single AI gateway.
// POST /api/soc/ai { task, payload? } → TaskOutcome
//
// One route owns every AI feature dispatch so the shared quota
// manager, response cache and fallback contract live in exactly
// one place. Tasks + payloads are defined/validated in
// src/lib/soc/ai-tasks.ts (server-only — no grading material
// ever crosses this boundary).
//
// Fast-401 discipline: the guard (session wall) runs BEFORE the
// heavy ai-tasks module is imported, so an unauthenticated call
// never loads the store/DB/provider graph. No session cookie →
// 401 with no DB lookup at all (userForRequest short-circuits).
// ============================================================

import { NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import { GUIDE_MODE_HEADER } from '@/lib/soc/shared/guide-modes'
import { serverGuideGate } from '@/lib/soc/server-guide-gate'
import { getAlertById } from '@/lib/soc/store'
import { checkAndConsumeAiBudget, aiBudgetExceededPayload } from '@/lib/soc/ai-budget'
import { nvidiaStatus } from '@/lib/soc/nvidia'

export const dynamic = 'force-dynamic'

/** Lightweight task list for validation before the dynamic import.
 *  Keep in sync with AI_TASKS in ai-tasks.ts (test-pinned). */
export const AI_ROUTE_TASKS = [
  'briefing', 'quiz-coach', 'study-plan', 'hunt-hypotheses',
  'incident-narrative', 'vuln-brief', 'career-roadmap', 'nl-query',
  'copilot', 'sigma-review', 'mail-analyst', 'ioa-tuning',
  'network-analyst', 'playbook-advisor', 'coldcase-review',
  'framework-tutor', 'home-guide', 'graph-correlator',
  'handover-writer', 'hunt-report', 'interview-coach',
  'ask-question', 'voice-command', 'professor', 'malware-analyst',
] as const

export async function POST(req: Request) {
  const g = await guard(req, { route: 'ai', limit: 30, windowMs: 60_000 })
  if (!g.ok) return NextResponse.json(await g.response!.json(), { status: g.response!.status })
  const body = (g.body ?? {}) as { task?: unknown; payload?: unknown }
  const task = body.task
  if (typeof task !== 'string' || !(AI_ROUTE_TASKS as readonly string[]).includes(task)) {
    return NextResponse.json({ ok: false, error: `unknown task — expected one of: ${AI_ROUTE_TASKS.join(', ')}` }, { status: 400 })
  }
  const { runAiTask } = await import('@/lib/soc/ai-tasks')
  // AUDIT 2026-12-31 (MUST 4): the guide gate is computed SERVER-side —
  // an OFF signal or an open certification attempt forces 'off'. The
  // payload's client-asserted postVerdict / verdictSubmitted flags are
  // STRIPPED before dispatch, and the server-derived postVerdict (the
  // alert row carries a classification) is the only value the task
  // engine sees — a client cannot assert its own way past the gate.
  const rawPayload = (body.payload ?? {}) as Record<string, unknown>
  const payload: Record<string, unknown> = { ...rawPayload }
  delete payload.postVerdict
  delete payload.verdictSubmitted
  const guideGate = await serverGuideGate({
    clientMode: req.headers.get(GUIDE_MODE_HEADER),
    actor: g.actor ?? null,
    alertId: typeof payload.alertId === 'string' ? payload.alertId : null,
    alertClassified: async (id) => {
      const row = await getAlertById(id).catch(() => null)
      return !!(row && (row as { classification?: unknown }).classification)
    },
  })
  if (guideGate.off && guideGate.reason === 'certification') {
    return NextResponse.json({
      ok: false,
      source: 'error',
      code: 'guide-off',
      error: 'AI assistant is locked while a certification exam attempt is open. Resume the exam, or abandon it to unlock AI help.',
      certAttempt: guideGate.certAttempt ?? null,
    }, { status: 403 })
  }
  const hasUpstream = nvidiaStatus().configured || Boolean(
    process.env.ZAI_API_KEY?.trim() ||
    process.env.GLM_API_KEY?.trim() ||
    process.env.KIMI_API_KEY?.trim() ||
    process.env.MINIMAX_API_KEY?.trim(),
  )
  const budgetChecked = hasUpstream && !guideGate.off && process.env.AI_DISABLED !== '1'
  if (budgetChecked) {
    const budget = await checkAndConsumeAiBudget(g.actor)
    if (!budget.allowed) {
      return NextResponse.json(aiBudgetExceededPayload(budget), { status: 429 })
    }
  }
  const outcome = await runAiTask(task as never, payload, {
    actorId: g.actor?.id,
    actorRole: g.actor?.role,
    actorIsGuest: g.actor?.isGuest,
    budgetChecked,
    guideMode: guideGate.off ? 'off' : (req.headers.get(GUIDE_MODE_HEADER) ?? undefined),
    postVerdict: guideGate.postVerdict,
  })
  const status = outcome.source === 'error' ? 400 : 200
  return NextResponse.json(outcome, { status })
}
