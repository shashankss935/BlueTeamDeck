// ============================================================
// BlueTeamDeck SOC Simulator — v161 TIER-2 CONFIRMATION GATE (V4 §8).
//
// The mandatory two-step confirmation boundary:
//   1. the AI requests a Tier-2 action through a typed tool call
//   2. the backend validates the action and target
//   3. the server creates a short-lived, single-use PENDING record
//      bound to sessionId + action + targetId
//   4. the confirmation request goes to the frontend
//   5. the UI shows action, target, consequences
//   6. a SEPARATE human interaction confirms (button or matched
//      voice phrase)
//   7. the backend validates the pending record
//   8. only then does the action execute
//   9. the token is invalidated on use or expiry
//
// Hard restrictions enforced HERE (pure + test-facing):
//   • the LLM can never mint a token — ids are server-generated
//     crypto randomness, and a confirmation submitted with an id
//     the server did not create simply does not resolve
//   • a confirmation authorizes exactly ONE (action, target) pair —
//     cross-use of a token is rejected (bind check)
//   • replay (already-consumed), expired, and unknown ids rejected
//   • confirm-and-execute can never happen in the same model tool
//     loop: executeConfirmation is a separate HTTP interaction
// ============================================================

import { createHash, randomUUID } from 'crypto'
import { toolSpec, type ToolTier } from './tools'

export interface PendingConfirmation {
  /** opaque server-minted id (never LLM-generated) */
  id: string
  sessionId: string
  action: string
  targetId: string
  /** the bound validated args (execute uses exactly these) */
  args: Record<string, string | number | boolean>
  consequence: string
  createdAt: number
  expiresAt: number
  consumedAt?: number
}

/** Confirmation lifetime (ms) — short-lived by spec. */
export const CONFIRM_TTL_MS = 120_000

export interface ConfirmOutcome {
  ok: boolean
  reason?: string
  /** the pending record when confirmed (single-use) */
  record?: PendingConfirmation
}

/* The store. The route process holds it (Map on globalThis — the
 * same pattern the tutor TTS cache uses). Pure functions below. */

function store(): Map<string, PendingConfirmation> {
  const g = globalThis as unknown as { __socMentorConfirms?: Map<string, PendingConfirmation> }
  g.__socMentorConfirms ??= new Map()
  return g.__socMentorConfirms
}

export function clearConfirmationsForTest(): void {
  store().clear()
}

/** Step 3: create the pending record. Validates the tool is real,
 *  is Tier-2, and the target is present — a Tier-1 tool can never
 *  create a pending confirmation (it doesn't need one). */
export function createPending(input: {
  sessionId: string
  action: string
  targetId: string
  args?: Record<string, string | number | boolean>
  now?: number
}): { ok: boolean; record?: PendingConfirmation; reason?: string } {
  const spec = toolSpec(input.action)
  if (!spec) return { ok: false, reason: `unknown action "${input.action}"` }
  if (spec.tier !== 2) return { ok: false, reason: `action "${input.action}" is Tier-1 and never requires confirmation` }
  const target = String(input.targetId ?? '').trim()
  if (!target) return { ok: false, reason: 'a Tier-2 action requires a target id' }
  const sessionId = String(input.sessionId ?? '').trim()
  if (!sessionId) return { ok: false, reason: 'a Tier-2 action requires a session id' }
  const now = input.now ?? Date.now()
  // single pending record per (session, action, target): a re-request
  // REPLACES the old one (its token dies immediately — no token pile)
  for (const [id, rec] of store()) {
    if (rec.sessionId === sessionId && rec.action === input.action && rec.targetId === target && !rec.consumedAt) {
      store().delete(id)
    }
  }
  const record: PendingConfirmation = {
    // crypto randomness — the LLM has no way to predict or mint this
    id: randomUUID(),
    sessionId, action: input.action, targetId: target,
    args: input.args ?? {},
    consequence: spec.consequence ?? spec.what,
    createdAt: now,
    expiresAt: now + CONFIRM_TTL_MS,
  }
  store().set(record.id, record)
  return { ok: true, record }
}

/** Bind check: does this confirmation id match the (session, action,
 *  target) it is being presented against? A token minted for one
 *  action can never authorize another. */
export function bindMatches(rec: PendingConfirmation, sessionId: string, action: string, targetId: string): boolean {
  return rec.sessionId === sessionId && rec.action === action && rec.targetId === targetId
}

/** Steps 7–9: validate + consume. Every rejection path returns the
 *  REASON (test-facing) — the route maps reasons to HTTP outcomes. */
export function executeConfirmation(input: {
  confirmationId: string
  sessionId: string
  action: string
  targetId: string
  now?: number
}): ConfirmOutcome {
  const id = String(input.confirmationId ?? '').trim()
  if (!id) return { ok: false, reason: 'a confirmation id is required' }
  const rec = store().get(id)
  if (!rec) return { ok: false, reason: 'unknown confirmation id — the server did not create it (LLM-minted ids never resolve)' }
  if (rec.consumedAt !== undefined) return { ok: false, reason: 'replayed: this confirmation was already used (single-use)' }
  const now = input.now ?? Date.now()
  if (now > rec.expiresAt) return { ok: false, reason: 'expired: the confirmation window closed' }
  if (!bindMatches(rec, input.sessionId, input.action, input.targetId)) {
    return { ok: false, reason: 'mismatched: this confirmation authorizes a different action or target' }
  }
  rec.consumedAt = now
  store().delete(id) // consumed = gone; a second presentation is an unknown id
  return { ok: true, record: rec }
}

/** The human confirmation phrase matcher (§8 step 6, voice path):
 *  confirm must be an explicit, unambiguous YES to THIS action —
 *  "confirm", "yes do it", "yes isolate it" — not a new request. */
const YES_RE = /^(?:yes|yeah|yep|confirm|confirmed|do it|go ahead|approve|approved|okay do it|ok do it|yes please|proceed)\b/i
const NO_RE = /^(?:no|cancel|stop|don'?t|abort|nevermind|never mind|wait)\b/i
const ACTION_HINT_RE = /\b(?:isolat|disable|block|submit|close|verdict|contain|quarantine)\b/i

export function isConfirmPhrase(utterance: string, action?: string): boolean {
  const u = String(utterance ?? '').trim().toLowerCase()
  if (!u || NO_RE.test(u)) return false
  if (!YES_RE.test(u)) return false
  // a yes plus words — those words must not introduce ANOTHER action
  const rest = u.replace(YES_RE, '').trim()
  if (rest && ACTION_HINT_RE.test(rest)) {
    // "yes isolate it" confirms isolation; "yes block instead" does NOT
    // confirm the pending action unless it names the same verb family
    const spec = action ? toolSpec(action) : null
    const verb = spec?.name.replace('_', ' ') ?? ''
    if (verb && !rest.includes(verb.split(' ')[0] ?? '')) return false
  }
  return true
}

export function isRejectPhrase(utterance: string): boolean {
  return NO_RE.test(String(utterance ?? '').trim().toLowerCase())
}

/** SHA of the binding — stable test probe for the bind triple. */
export function bindKey(sessionId: string, action: string, targetId: string): string {
  return createHash('sha256').update(`${sessionId}|${action}|${targetId}`).digest('hex').slice(0, 16)
}

export type { ToolTier }
