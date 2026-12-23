// ============================================================
// CyberRange SOC — v41: the single AI gateway.
// POST /api/soc/ai { task, payload? } → TaskOutcome
//
// One route owns every AI feature dispatch so the shared quota
// manager, response cache and fallback contract live in exactly
// one place. Tasks + payloads are defined/validated in
// src/lib/soc/ai-tasks.ts (server-only — no grading material
// ever crosses this boundary).
// ============================================================

import { NextResponse } from 'next/server'
import { runAiTask, AI_TASKS, type AiTask } from '@/lib/soc/ai-tasks'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(req: Request) {
  // v199 U2: platform-wide guard — per-IP throttle (generous: every AI
  // surface is user-triggered, so 30/min shapes abuse without tripping a
  // learner) + 64 KiB body cap before the JSON parse.
  const g = await guard(req, { route: 'ai', limit: 30, windowMs: 60_000 })
  if (!g.ok) return NextResponse.json(await g.response!.json(), { status: g.response!.status })
  const body = (g.body ?? {}) as { task?: unknown; payload?: unknown }
  const task = body.task
  if (typeof task !== 'string' || !AI_TASKS.includes(task as AiTask)) {
    return NextResponse.json({ ok: false, error: `unknown task — expected one of: ${AI_TASKS.join(', ')}` }, { status: 400 })
  }
  const outcome = await runAiTask(task as AiTask, body.payload)
  const status = outcome.source === 'error' ? 400 : 200
  return NextResponse.json(outcome, { status })
}
