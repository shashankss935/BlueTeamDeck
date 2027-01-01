// ============================================================
// src/lib/soc/ai-budget.ts — Durable per-user daily AI budget
//
// Prevents open-signup cost exhaustion across LLM, vision, and
// TTS routes. Backed by the AiUsageDay Prisma table so limits
// survive serverless cold starts and concurrent isolates.
//
// Policy:
//   • Fail-closed: if the actor identity is missing OR the
//     AiUsageDay ledger cannot be read/written, deny the call
//     (never grant uncapped paid upstream spend).
//   • Role-tiered caps (env var overrides — names only, no secrets):
//       - ADMIN   : exempt by default, OR bounded by
//                   AI_DAILY_ADMIN_CAP if set to a positive integer.
//                   Still tracked in AiUsageDay for observability.
//       - LEARNER : AI_DAILY_USER_CAP (default 40 calls/UTC day)
//       - GUEST   : AI_DAILY_GUEST_CAP (default 10 calls/UTC day)
//   • Atomic conditional increment on (userId, day) so concurrent
//     requests cannot race past the cap on SQLite or PostgreSQL.
// ============================================================
import { randomUUID } from 'node:crypto'
import { db } from '@/lib/db'

export const DEFAULT_AI_DAILY_USER_CAP = 40
export const DEFAULT_AI_DAILY_GUEST_CAP = 10

export interface AiBudgetActor {
  id: string
  role?: 'ADMIN' | 'LEARNER' | string | null
  isGuest?: boolean
}

export interface AiBudgetDecision {
  allowed: boolean
  code?: 'budget-exceeded' | 'budget-unavailable'
  day: string
  used: number
  /** null when role is exempt (e.g. ADMIN with no AI_DAILY_ADMIN_CAP) */
  limit: number | null
  /** null when role is exempt */
  remaining: number | null
  exempt: boolean
  reason?: string
}

export interface AiBudgetOptions {
  /** Number of call units to charge (default 1). */
  cost?: number
  /** Estimated token count to accumulate for observability (default 0). */
  tokens?: number
  /** Clock override for deterministic tests. */
  now?: Date
}

function parsePositiveInt(raw: string | undefined): number | null {
  if (!raw?.trim()) return null
  const n = Number.parseInt(raw.trim(), 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

/** UTC calendar day key (YYYY-MM-DD). */
export function utcDayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/** Resolve the daily call cap for an actor from env overrides or defaults. */
export function resolveDailyCap(actor: AiBudgetActor): { limit: number | null; exempt: boolean } {
  if (actor.role === 'ADMIN') {
    const adminCap = parsePositiveInt(process.env.AI_DAILY_ADMIN_CAP)
    if (adminCap !== null) return { limit: adminCap, exempt: false }
    return { limit: null, exempt: true }
  }
  if (actor.isGuest) {
    return { limit: parsePositiveInt(process.env.AI_DAILY_GUEST_CAP) ?? DEFAULT_AI_DAILY_GUEST_CAP, exempt: false }
  }
  return { limit: parsePositiveInt(process.env.AI_DAILY_USER_CAP) ?? DEFAULT_AI_DAILY_USER_CAP, exempt: false }
}

/**
 * Atomically check and consume daily AI budget for an actor.
 * Fails closed on missing actor or database failure so open signups
 * can never trigger uncapped paid upstream calls.
 */
export async function checkAndConsumeAiBudget(
  actor: AiBudgetActor | null | undefined,
  opts: AiBudgetOptions = {},
): Promise<AiBudgetDecision> {
  const day = utcDayKey(opts.now)
  const cost = Math.max(1, Math.floor(opts.cost ?? 1))
  const estTokens = Math.max(0, Math.floor(opts.tokens ?? 0))

  if (!actor || typeof actor.id !== 'string' || !actor.id.trim()) {
    return {
      allowed: false,
      code: 'budget-unavailable',
      day,
      used: 0,
      limit: 0,
      remaining: 0,
      exempt: false,
      reason: 'AI budget check failed closed: missing authenticated user identity.',
    }
  }

  const userId = actor.id.trim()
  const { limit, exempt } = resolveDailyCap(actor)

  try {
    // Ensure today's ledger row exists (idempotent on unique [userId, day]).
    await db.aiUsageDay.upsert({
      where: { userId_day: { userId, day } },
      create: { id: randomUUID(), userId, day, calls: 0, tokens: 0 },
      update: {},
    })

    if (exempt || limit === null) {
      const updated = await db.aiUsageDay.update({
        where: { userId_day: { userId, day } },
        data: { calls: { increment: cost }, tokens: { increment: estTokens } },
        select: { calls: true },
      })
      return { allowed: true, day, used: updated.calls, limit: null, remaining: null, exempt: true }
    }

    // Atomic conditional increment: refuses to cross `limit` even under concurrency.
    const maxBefore = limit - cost
    if (maxBefore < 0) {
      const cur = await db.aiUsageDay.findUnique({
        where: { userId_day: { userId, day } },
        select: { calls: true },
      })
      return {
        allowed: false,
        code: 'budget-exceeded',
        day,
        used: cur?.calls ?? 0,
        limit,
        remaining: 0,
        exempt: false,
        reason: `Daily AI budget exceeded (${cur?.calls ?? 0}/${limit} calls on ${day} UTC).`,
      }
    }

    const res = await db.aiUsageDay.updateMany({
      where: { userId, day, calls: { lte: maxBefore } },
      data: { calls: { increment: cost }, tokens: { increment: estTokens } },
    })

    const cur = await db.aiUsageDay.findUnique({
      where: { userId_day: { userId, day } },
      select: { calls: true },
    })
    const used = cur?.calls ?? 0

    if (res.count === 0) {
      return {
        allowed: false,
        code: 'budget-exceeded',
        day,
        used,
        limit,
        remaining: 0,
        exempt: false,
        reason: `Daily AI budget exceeded (${used}/${limit} calls on ${day} UTC). Resets at 00:00 UTC.`,
      }
    }

    return {
      allowed: true,
      day,
      used,
      limit,
      remaining: Math.max(0, limit - used),
      exempt: false,
    }
  } catch (e) {
    // Fail-closed: if the budget ledger is unreachable, deny paid AI spend.
    console.error('[ai-budget] ledger unavailable (failing closed):', e instanceof Error ? e.message : 'unknown error')
    return {
      allowed: false,
      code: 'budget-unavailable',
      day,
      used: 0,
      limit: limit ?? 0,
      remaining: 0,
      exempt: false,
      reason: 'AI budget service is temporarily unavailable (fail-closed). Try again shortly.',
    }
  }
}

/** Read-only snapshot of a user's daily AI usage (for profile/admin/status). */
export async function getAiUsageForUser(
  userId: string,
  role?: 'ADMIN' | 'LEARNER' | string | null,
  isGuest = false,
  now: Date = new Date(),
): Promise<{ day: string; used: number; tokens: number; limit: number | null; remaining: number | null; exempt: boolean }> {
  const day = utcDayKey(now)
  const { limit, exempt } = resolveDailyCap({ id: userId, role, isGuest })
  const row = await db.aiUsageDay.findUnique({
    where: { userId_day: { userId, day } },
    select: { calls: true, tokens: true },
  }).catch(() => null)
  const used = row?.calls ?? 0
  const tokens = row?.tokens ?? 0
  return {
    day,
    used,
    tokens,
    limit,
    remaining: limit === null ? null : Math.max(0, limit - used),
    exempt,
  }
}

/** Standard 429 response body helper for API routes. */
export function aiBudgetExceededPayload(d: AiBudgetDecision) {
  return {
    ok: false,
    code: d.code ?? 'budget-exceeded',
    error: d.reason ?? 'Daily AI budget exceeded.',
    day: d.day,
    used: d.used,
    limit: d.limit,
    remaining: d.remaining ?? 0,
    fallback: 'Deterministic offline guidance (when Guide ON)',
  }
}
