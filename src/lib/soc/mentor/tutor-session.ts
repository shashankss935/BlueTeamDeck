// ============================================================
// BlueTeamDeck SOC Simulator — v161 TUTOR SESSION PERSISTENCE (V4 §11).
//
// Progress tracking for the voice mentor: each streamed mentor turn
// appends to the session's record in the NEW TutorSession table
// (additive schema — see prisma/schema.prisma v161 block). Tracking:
//   • investigations started / completed (stepsDone through 10)
//   • guided vs hands-on performance (mode)
//   • hints used (hands-on hint requests)
//   • time spent (rolling turn timestamps)
//   • the bounded turn log (capped, one JSON column)
//
// Server-only (the stream route imports it). All writes are
// best-effort: a failed DB write never breaks a mentor turn — the
// learner's conversation continues; the record just lags.
// ============================================================

import { db } from '@/lib/db'

export interface TurnRecord {
  q: string
  spoken: string
  stage: number
  at: string
}

const MAX_TURNS = 40

interface UpsertInput {
  sessionId: string
  view: string
  selectionId: string | null
  mode: 'guided' | 'hands-on'
  level: 'beginner' | 'intermediate' | 'advanced'
}

/** Find-or-create the session row; append the turn. Called at the END
 *  of a streamed mentor turn (after response_complete, fire-and-forget
 *  style — the route never awaits this on the learner's path). */
export async function recordMentorTurn(
  input: UpsertInput,
  turn: TurnRecord,
  opts?: { hintsUsed?: number; tier2Executed?: boolean },
): Promise<void> {
  try {
    const existing = await db.tutorSession.findFirst({
      where: { sessionId: input.sessionId, closedAt: null },
      orderBy: { startedAt: 'desc' },
    })
    if (existing) {
      const turns = appendTurn(existing.turns, turn)
      await db.tutorSession.update({
        where: { id: existing.id },
        data: {
          mode: input.mode,
          level: input.level,
          view: input.view,
          selectionId: input.selectionId,
          stepsDone: Math.max(existing.stepsDone, turn.stage),
          hintsUsed: existing.hintsUsed + (opts?.hintsUsed ?? 0),
          tier2Actions: existing.tier2Actions + (opts?.tier2Executed ? 1 : 0),
          turns,
        },
      })
    } else {
      await db.tutorSession.create({
        data: {
          sessionId: input.sessionId,
          view: input.view,
          selectionId: input.selectionId,
          mode: input.mode,
          level: input.level,
          stepsDone: turn.stage,
          hintsUsed: opts?.hintsUsed ?? 0,
          tier2Actions: opts?.tier2Executed ? 1 : 0,
          turns: JSON.stringify([turn]),
        },
      })
    }
  } catch {
    // best-effort: the mentor turn already succeeded client-side
  }
}

/** Close the session (debrief landed or the hub closed the panel).
 *  Stores the debrief JSON + the final time budget. */
export async function closeMentorSession(sessionId: string, debrief?: unknown): Promise<void> {
  try {
    const existing = await db.tutorSession.findFirst({
      where: { sessionId, closedAt: null },
      orderBy: { startedAt: 'desc' },
    })
    if (!existing) return
    const started = existing.startedAt?.getTime?.() ?? Date.now()
    await db.tutorSession.update({
      where: { id: existing.id },
      data: {
        closedAt: new Date(),
        timeSpentSec: Math.max(0, Math.round((Date.now() - started) / 1000)),
        debriefJson: debrief === undefined ? existing.debriefJson : JSON.stringify(debrief),
      },
    })
  } catch {
    // best-effort
  }
}

function appendTurn(rawTurns: string, turn: TurnRecord): string {
  try {
    const list = JSON.parse(rawTurns || '[]') as TurnRecord[]
    list.push(turn)
    return JSON.stringify(list.slice(-MAX_TURNS))
  } catch {
    return JSON.stringify([turn])
  }
}

/** The recommendation engine input: a learner's recent sessions as a
 *  compact digest (the "targeted recommendations for the next exercise"
 *  contract — server-side, cheap, no PII). */
export async function mentorDigest(sessionId: string): Promise<{
  sessions: number
  completed: number
  hintsUsed: number
  weakestStage: number | null
  lastView: string | null
} | null> {
  try {
    const rows = await db.tutorSession.findMany({
      where: { sessionId },
      orderBy: { startedAt: 'desc' },
      take: 20,
    })
    if (!rows.length) return null
    const hints = rows.reduce((a, r) => a + (r.hintsUsed ?? 0), 0)
    // the stage the learner stalls at most often = where turns stopped
    const stageCount = new Map<number, number>()
    for (const r of rows) {
      try {
        const turns = JSON.parse(r.turns || '[]') as TurnRecord[]
        for (const t of turns) stageCount.set(t.stage, (stageCount.get(t.stage) ?? 0) + 1)
      } catch { /* skip malformed */ }
    }
    let weakestStage: number | null = null
    let maxCount = 0
    for (const [stage, count] of stageCount) {
      if (count > maxCount && stage < 10) { maxCount = count; weakestStage = stage }
    }
    return {
      sessions: rows.length,
      completed: rows.filter((r) => r.closedAt !== null).length,
      hintsUsed: hints,
      weakestStage,
      lastView: rows[0]?.view ?? null,
    }
  } catch {
    return null
  }
}
