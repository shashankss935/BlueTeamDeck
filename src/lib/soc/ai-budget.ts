// ============================================================
// AUDIT 2026-12-31 (MUST 11) — the per-account DAILY AI BUDGET.
//
// The audit finding: open signup + per-IP in-memory throttles meant any
// account could drive unbounded provider spend (the limits reset per
// isolate and said nothing about the account). This module adds the
// missing budget dimension: a durable per-account daily counter in the
// database (AiUsageDay rows), enforced on every LLM surface alongside
// the existing per-IP throttle.
//
// CONTRACT:
//   • Signed-in learners: DAILY_AI_BUDGET LLM-backed requests per UTC
//     day, counted across ai-assist / tutor stream / reason / the ai
//     gateway / interview grading. Anonymous callers stay bounded by the
//     per-IP throttle (they have no durable identity to budget against).
//   • The counter is database-backed, so it holds across serverless
//     isolates (the audit's per-isolate gap).
//   • A counter failure never blocks learning — the request proceeds
//     under the per-IP throttle alone (availability over strictness on
//     a cost-shaping counter; the throttle still bounds abuse).
//   • The budget NEVER grants help: callers check the Guide OFF gate
//     FIRST; a budget pass only means "may call the provider", never
//     "may coach in Solo/Certification".
// ============================================================

import { db } from '@/lib/db'

/** Default daily cap. Server-only override via the AI_DAILY_BUDGET env
 *  variable name (the value is read at call time, never logged). */
export const DEFAULT_DAILY_AI_BUDGET = 200

export function dailyAiBudget(): number {
  const raw = Number(process.env.AI_DAILY_BUDGET)
  return Number.isInteger(raw) && raw > 0 ? raw : DEFAULT_DAILY_AI_BUDGET
}

export interface AiBudgetVerdict { ok: boolean; used: number; limit: number }

/** Take one unit of budget for the account. Returns ok=false when the
 *  day's cap is already reached (the caller must refuse the provider
 *  call with the honest message from aiBudgetResponse). */
export async function aiBudgetTake(userId: string | null | undefined): Promise<AiBudgetVerdict> {
  const limit = dailyAiBudget()
  if (!userId) return { ok: true, used: 0, limit }
  const day = new Date().toISOString().slice(0, 10)
  const id = `${userId}:${day}`
  try {
    await db.aiUsageDay.upsert({
      where: { id },
      create: { id, userId, day, count: 1 },
      update: { count: { increment: 1 } },
    })
    const row = await db.aiUsageDay.findUnique({ where: { id } })
    const used = row?.count ?? 1
    return { ok: used <= limit, used, limit }
  } catch {
    return { ok: true, used: 0, limit }
  }
}

/** Uniform refusal body for budget-exhausted AI surfaces. */
export function aiBudgetResponse(v: AiBudgetVerdict) {
  return {
    ok: false,
    code: 'ai-budget',
    error: `Daily AI budget reached (${v.used - 1} of ${v.limit} AI requests used today). The budget resets at midnight UTC — your per-alert throttle still applies.`,
  }
}
