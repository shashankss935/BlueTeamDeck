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
  const outcome = await runAiTask(task as never, body.payload, {
    actorId: g.actor?.id,
    guideMode: req.headers.get(GUIDE_MODE_HEADER) ?? undefined,
  })
  const status = outcome.source === 'error' ? 400 : 200
  return NextResponse.json(outcome, { status })
}
