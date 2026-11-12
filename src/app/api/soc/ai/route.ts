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

export const dynamic = 'force-dynamic'
export const maxDuration = 120

export async function POST(req: Request) {
  let body: { task?: unknown; payload?: unknown }
  try {
    body = (await req.json()) as { task?: unknown; payload?: unknown }
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid JSON body' }, { status: 400 })
  }
  const task = body.task
  if (typeof task !== 'string' || !AI_TASKS.includes(task as AiTask)) {
    return NextResponse.json({ ok: false, error: `unknown task — expected one of: ${AI_TASKS.join(', ')}` }, { status: 400 })
  }
  const outcome = await runAiTask(task as AiTask, body.payload)
  const status = outcome.source === 'error' ? 400 : 200
  return NextResponse.json(outcome, { status })
}
