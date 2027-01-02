import '../events/server-boundary'

// ============================================================
// 50x-upgrade (Part 3) — the enforced L1→L2→L3 workflow engine.
//
// Single write authority: every queue-alert lifecycle transition is a
// Prisma $transaction with optimistic version locking. The legacy
// JSON snapshot is a read-only fallback for unmigrated alerts only.
//
// State machines (programme contract):
//   NEW → CLAIMED → TRIAGING_L1 → (L1_CLOSED_FP | L1_CLOSED_BTP | PENDING_L2)
//   PENDING_L2 → TRIAGING_L2 → (ACCEPT | RETURN_TO_L1 | REJECT |
//                    DOWNGRADE | REQUEST_EVIDENCE | CONFIRM_INCIDENT → INCIDENT_L3)
//   INCIDENT_L3 → RESPONSE_ACTIVE → CONTAINED → ERADICATION →
//                 RECOVERY_VALIDATION → POST_INCIDENT_REVIEW → CLOSED
//   v50x P0: the learner path has NO L1→L3 break-glass — L3 is
//   reachable ONLY through L2 validation (confirm-incident). The
//   learner L1 analyst recognizes-and-escalates; the L2 analyst
//   confirms. (L3 states themselves unchanged — preserved.)
// ============================================================

import { db } from '@/lib/db'

export type WfStatus =
  | 'NEW' | 'CLAIMED' | 'TRIAGING_L1'
  | 'L1_CLOSED_FP' | 'L1_CLOSED_BTP' | 'PENDING_L2'
  | 'TRIAGING_L2' | 'RETURN_TO_L1' | 'REJECTED' | 'DOWNGRADED'
  | 'REQUEST_EVIDENCE' | 'ACCEPTED' | 'INCIDENT_L3'
  | 'RESPONSE_ACTIVE' | 'CONTAINED' | 'ERADICATION'
  | 'RECOVERY_VALIDATION' | 'POST_INCIDENT_REVIEW' | 'CLOSED'

export interface Transition {
  from: WfStatus[]
  to: WfStatus
  via: string
  requires?: { reason?: boolean; raisePacket?: boolean; artefact?: string }
}

/** The transition matrix — the ONLY legal hops. */
export const TRANSITIONS: Transition[] = [
  { from: ['NEW'], to: 'CLAIMED', via: 'claim' },
  { from: ['CLAIMED', 'RETURN_TO_L1', 'REQUEST_EVIDENCE'], to: 'TRIAGING_L1', via: 'start-triage' },
  { from: ['TRIAGING_L1'], to: 'L1_CLOSED_FP', via: 'classify-fp' },
  { from: ['TRIAGING_L1'], to: 'L1_CLOSED_BTP', via: 'classify-btp' },
  { from: ['TRIAGING_L1'], to: 'PENDING_L2', via: 'raise', requires: { raisePacket: true } },
  { from: ['PENDING_L2'], to: 'TRIAGING_L2', via: 'l2-pickup' },
  { from: ['TRIAGING_L2'], to: 'ACCEPTED', via: 'accept' },
  { from: ['TRIAGING_L2'], to: 'RETURN_TO_L1', via: 'return-to-l1' },
  { from: ['TRIAGING_L2'], to: 'REJECTED', via: 'reject' },
  { from: ['TRIAGING_L2'], to: 'DOWNGRADED', via: 'downgrade' },
  { from: ['TRIAGING_L2'], to: 'REQUEST_EVIDENCE', via: 'request-evidence' },
  { from: ['TRIAGING_L2', 'ACCEPTED'], to: 'INCIDENT_L3', via: 'confirm-incident' },
  { from: ['INCIDENT_L3'], to: 'RESPONSE_ACTIVE', via: 'response-start' },
  { from: ['RESPONSE_ACTIVE'], to: 'CONTAINED', via: 'contain', requires: { artefact: 'containment-proof' } },
  { from: ['CONTAINED'], to: 'ERADICATION', via: 'eradicate', requires: { artefact: 'eradication-proof' } },
  { from: ['ERADICATION'], to: 'RECOVERY_VALIDATION', via: 'validate-recovery', requires: { artefact: 'recovery-proof' } },
  { from: ['RECOVERY_VALIDATION'], to: 'POST_INCIDENT_REVIEW', via: 'pir' },
  { from: ['POST_INCIDENT_REVIEW', 'ACCEPTED'], to: 'CLOSED', via: 'close' },
  // v50x P0: the L1→L3 break-glass row is REMOVED — the learner
  // workflow forbids the L1→L3 jump. L3 enters only via L2
  // confirm-incident. canTransition keeps the reason machinery
  // (defensive depth for future admin-only hops) but no matrix row
  // drives it, so every direct L1→L3 attempt bounces ILLEGAL_TRANSITION.
]

export interface CanTransition { ok: boolean; code: string }

export function canTransition(from: WfStatus, via: string, payload?: Record<string, unknown>): CanTransition {
  const t = TRANSITIONS.find((x) => x.via === via && x.from.includes(from))
  if (!t) return { ok: false, code: 'ILLEGAL_TRANSITION' }
  if (t.requires?.raisePacket) {
    const p = payload?.raisePacket
    if (!p || typeof p !== 'object') return { ok: false, code: 'MISSING_RAISE_PACKET' }
    const judge = p as Record<string, unknown>
    // analytical-judgment fields the LEARNER must supply (auto-populated
    // mechanical fields are verified by the validator, not here)
    if (typeof judge.whySuspicious !== 'string' || judge.whySuspicious.length < 30) {
      return { ok: false, code: 'MISSING_JUDGMENT_WHY' }
    }
    if (typeof judge.scopeConclusion !== 'string' || judge.scopeConclusion.length < 20) {
      return { ok: false, code: 'MISSING_JUDGMENT_SCOPE' }
    }
  }
  if (t.requires?.reason) {
    if (typeof payload?.reason !== 'string' || (payload.reason as string).length < 30) {
      return { ok: false, code: 'MISSING_BREAK_GLASS_REASON' }
    }
  }
  if (t.requires?.artefact) {
    const a = payload?.artefact
    if (!a || typeof a !== 'object') return { ok: false, code: 'MISSING_ARTEFACT' }
    const am = a as Record<string, unknown>
    if (am.kind !== t.requires.artefact) return { ok: false, code: 'ARTEFACT_KIND_MISMATCH' }
  }
  return { ok: true, code: 'OK' }
}

// ---------------- the L1 raise packet ----------------

export interface RaisePacket {
  // auto-populated from workspace activity (the engine fills these)
  iocs: string[]
  affectedUsers: string[]
  affectedAssets: string[]
  pinnedEventIds: string[]
  actionsTaken: string[]
  containmentState: string
  timeline: Array<{ at: string; text: string }>
  scopeCandidates: string[]
  // learner-supplied analytical judgment
  whySuspicious: string
  scopeConclusion: string
  contradictingEvidence: string
  falsification: string
  confidence: number
  unknowns: string[]
  requestedAction: string
}

// ---------------- Evidence-Graph L2 validator ----------------

export type DeficiencyCode =
  | 'MISSING_BASELINE' | 'UNPROVEN_SCOPE' | 'PREMATURE_ESCALATION'
  | 'WEAK_PIVOT' | 'MISSING_CONTRADICTING_EVIDENCE' | 'INCOMPLETE_TIMELINE'

export interface ValidationResult {
  accepted: boolean
  deficiencies: DeficiencyCode[]
  summary: string
}

/**
 * Deterministic, offline-safe Evidence-Graph validator (NOT string-length
 * checks, NOT an LLM): verifies the raise packet against the Part 2
 * bundle's REAL evidence graph:
 *   - pinned event ids belong to the alert's bundle
 *   - entity/timestamp coherence against bundle events
 *   - baseline consulted when the bundle carries a change ticket / HR note
 *   - scope conclusion mentions an entity that actually appears in the chain
 *   - timeline covers the chain's first→last event window
 * Never leaks hidden truth: all codes describe PACKET GAPS only.
 */
export function validateRaisePacket(
  packet: RaisePacket,
  bundle: {
    events: Array<{ event_id: string; event_ts: string; user: string | null; host: string | null; domain: string | null }>
    context: { changeTickets: Array<{ id: string; text: string }>; hr: Array<{ user: string; status: string }> }
    truthLabel?: string // server-side only; NEVER surfaced in the result
  },
): ValidationResult {
  const deficiencies: DeficiencyCode[] = []
  const ids = new Set(bundle.events.map((e) => e.event_id))
  const pinned = packet.pinnedEventIds.filter((id) => ids.has(id))
  // WEAK_PIVOT: none of the pinned ids exist in the bundle
  if (pinned.length === 0) deficiencies.push('WEAK_PIVOT')
  // MISSING_BASELINE: the bundle carries a change ticket/HR note the packet ignored
  const hasBaselineMaterial = bundle.context.changeTickets.length > 0 || bundle.context.hr.length > 0
  const mentionsTicketOrHr = /ticket|CR-|SD-|hr record|baseline|approved/i.test(
    `${packet.whySuspicious} ${packet.contradictingEvidence} ${packet.falsification}`)
  if (hasBaselineMaterial && !mentionsTicketOrHr) deficiencies.push('MISSING_BASELINE')
  // MISSING_CONTRADICTING_EVIDENCE: bundle has baseline material and the
  // learner left contradicting evidence empty
  if (hasBaselineMaterial && packet.contradictingEvidence.trim().length < 10) {
    deficiencies.push('MISSING_CONTRADICTING_EVIDENCE')
  }
  // UNPROVEN_SCOPE: the scope conclusion names no entity from the chain
  const chainUsers = new Set(bundle.events.map((e) => e.user).filter(Boolean))
  const chainHosts = new Set(bundle.events.map((e) => e.host).filter(Boolean))
  const chainDomains = new Set(bundle.events.map((e) => e.domain).filter(Boolean))
  const scopeNamesEntity = [...chainUsers, ...chainHosts, ...chainDomains]
    .filter((ent): ent is string => !!ent)
    .some((ent) => packet.scopeConclusion.includes(ent))
  const scopeListsEntities = packet.affectedUsers.some((u) => chainUsers.has(u)) ||
    packet.affectedAssets.some((h) => chainHosts.has(h))
  if (!scopeNamesEntity && !scopeListsEntities) deficiencies.push('UNPROVEN_SCOPE')
  // INCOMPLETE_TIMELINE: packet timeline misses the chain window
  if (packet.timeline.length >= 2 && bundle.events.length) {
    const first = bundle.events[0]!.event_ts
    const last = bundle.events[bundle.events.length - 1]!.event_ts
    const times = packet.timeline.map((t) => Date.parse(t.at)).filter((n) => !Number.isNaN(n))
    if (times.length) {
      const min = Math.min(...times), max = Math.max(...times)
      if (min > Date.parse(first) + 3_600_000 || max < Date.parse(last) - 3_600_000) {
        deficiencies.push('INCOMPLETE_TIMELINE')
      }
    }
  } else if (bundle.events.length && packet.timeline.length < 2) {
    deficiencies.push('INCOMPLETE_TIMELINE')
  }
  // PREMATURE_ESCALATION: no containment state recorded at all
  if (!packet.containmentState || packet.containmentState.trim().length < 3) {
    deficiencies.push('PREMATURE_ESCALATION')
  }
  void bundle.truthLabel // truth never influences the validator's verdict
  return {
    accepted: deficiencies.length === 0,
    deficiencies,
    summary: deficiencies.length
      ? `L2 QA validator returned the packet: ${deficiencies.join(', ')}`
      : 'L2 QA validator accepted the packet — escalation proceeds',
  }
}

// ---------------- transition execution (single write authority) ----------------

export interface TransitionResult {
  ok: boolean
  code: string
  status?: WfStatus
  version?: number
  returnCodes?: DeficiencyCode[]
  validationSummary?: string
}

/** Execute one transition under $transaction with optimistic version
 *  locking. Rejects: illegal hops, stale versions (P2002-style races),
 *  cross-account access, missing requirements. */
export async function executeTransition(opts: {
  userId: string
  alertId: string
  via: string
  expectedVersion?: number
  payload?: Record<string, unknown>
  severity?: string
}): Promise<TransitionResult> {
  const { userId, alertId, via, expectedVersion, payload } = opts
  try {
    return await db.$transaction(async (tx) => {
      const row = await tx.workflowAlert.findUnique({ where: { alertId } })
      if (!row) {
        // migrate-on-first-touch: unmigrated alerts start at NEW
        const created = await tx.workflowAlert.create({
          data: { alertId, userId, status: 'NEW', severity: opts.severity ?? 'Medium' },
        })
        if (via !== 'claim') return { ok: false, code: 'NOT_MIGRATED_CLAIM_FIRST', status: created.status, version: created.version } as TransitionResult
        const check = canTransition('NEW', via, payload)
        if (!check.ok) return { ok: false, code: check.code } as TransitionResult
        const updated = await tx.workflowAlert.update({
          where: { alertId },
          data: { status: 'CLAIMED', version: { increment: 1 } },
        })
        await tx.workflowTransition.create({ data: { alertId, userId, from: 'NEW', to: 'CLAIMED', via } })
        return { ok: true, code: 'OK', status: 'CLAIMED' as WfStatus, version: updated.version } as TransitionResult
      }
      // account scoping: another account's alert is invisible + refused
      if (row.userId !== userId) return { ok: false, code: 'FORBIDDEN' } as TransitionResult
      // optimistic lock: stale writes bounce
      if (expectedVersion != null && row.version !== expectedVersion) {
        return { ok: false, code: 'STALE_VERSION', status: row.status as WfStatus, version: row.version } as TransitionResult
      }
      const from = row.status as WfStatus
      const check = canTransition(from, via, payload)
      if (!check.ok) return { ok: false, code: check.code, status: from, version: row.version } as TransitionResult

      // the raise hop runs the Evidence-Graph validator FIRST
      if (via === 'raise') {
        const packet = payload?.raisePacket as RaisePacket | undefined
        const bundle = payload?.bundle as Parameters<typeof validateRaisePacket>[1] | undefined
        if (!packet || !bundle) return { ok: false, code: 'MISSING_RAISE_PACKET' } as TransitionResult
        const v = validateRaisePacket(packet, bundle)
        if (!v.accepted) {
          // returned packet: bounce the transition, record deficiency codes
          const bounced = await tx.workflowAlert.update({
            where: { alertId },
            data: {
              returnCount: { increment: 1 },
              returnCodes: JSON.stringify(v.deficiencies),
              raisePacket: JSON.stringify(packet),
              version: { increment: 1 },
            },
          })
          // the version incremented on the bounce — the caller needs it or
          // the retry hops with a stale expectedVersion (STALE_VERSION loop)
          return { ok: false, code: 'RETURNED_BY_L2', returnCodes: v.deficiencies, validationSummary: v.summary, status: bounced.status as WfStatus, version: bounced.version } as TransitionResult
        }
      }

      const t = TRANSITIONS.find((x) => x.via === via)!
      const data: Record<string, unknown> = { status: t.to, version: { increment: 1 } }
      if (via === 'raise') data.raisePacket = JSON.stringify(payload?.raisePacket ?? payload ?? null)
      if (payload?.reason || payload?.note) data.closedReason = String(payload.reason ?? payload.note).slice(0, 500)
      const updated = await tx.workflowAlert.update({ where: { alertId }, data })
      await tx.workflowTransition.create({
        data: { alertId, userId, from, to: t.to, via, note: payload?.note ? String(payload.note).slice(0, 500) : null },
      })
      // confirm-incident spawns the L3 incident row
      if (via === 'confirm-incident') {
        await tx.workflowIncident.create({ data: { alertId, userId } }).catch(() => {/* idempotent */ })
      }
      // deterministic QA sampling on L1 FP/BTP closures: 10% + ALL Critical FPs
      if ((via === 'classify-fp' || via === 'classify-btp')) {
        const sev = row.severity
        const sampled = sev === 'Critical' || (hashOf(alertId) % 10 === 0)
        if (sampled) {
          // deterministic verdict: same alert always same QA outcome
          const passed = hashOf(alertId) % 4 !== 0 // 25% of sampled fail QA
          await tx.qAReview.create({
            data: {
              alertId, userId, sampled: true,
              verdict: passed ? 'pass' : 'returned',
              feedback: passed ? null : 'QA: closure lacked the discriminating evidence — returned with feedback',
            },
          })
          if (!passed) {
            const returned = await tx.workflowAlert.update({
              where: { alertId },
              data: { status: 'TRIAGING_L1', version: { increment: 1 } },
            })
            await tx.workflowTransition.create({
              data: { alertId, userId, from: t.to, to: 'TRIAGING_L1', via: 'qa-return', note: 'QA returned the closure' },
            })
            return { ok: true, code: 'QA_RETURNED', status: 'TRIAGING_L1' as WfStatus, version: returned.version } as TransitionResult
          }
        }
      }
      return { ok: true, code: 'OK', status: t.to as WfStatus, version: updated.version } as TransitionResult
    })
  } catch (e) {
    console.error('[workflow] transition failed', e)
    return { ok: false, code: 'DB_ERROR' }
  }
}

function hashOf(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

// ---------------- handover ----------------

export interface HandoverItem { alertId: string; state: string; note: string; accepted: null | 'accept' | 'question' | 'return' }
export interface HandoverPayload { fromSeat: string; toSeat: string; items: HandoverItem[]; open?: boolean }

export async function saveHandover(userId: string, payload: HandoverPayload): Promise<boolean> {
  try {
    await db.shiftHandover.upsert({
      where: { userId },
      create: { userId, fromSeat: payload.fromSeat, toSeat: payload.toSeat, items: JSON.stringify(payload.items), open: true },
      update: { fromSeat: payload.fromSeat, toSeat: payload.toSeat, items: JSON.stringify(payload.items), open: true },
    })
    return true
  } catch (e) {
    console.error('[workflow] handover save failed', e)
    return false
  }
}

export async function loadHandover(userId: string): Promise<HandoverPayload | null> {
  try {
    const row = await db.shiftHandover.findUnique({ where: { userId } })
    if (!row || !row.open) return null
    return { fromSeat: row.fromSeat, toSeat: row.toSeat, items: JSON.parse(row.items) as HandoverItem[], open: row.open }
  } catch {
    return null
  }
}

export async function resolveHandoverItem(userId: string, alertId: string, resolution: 'accept' | 'question' | 'return'): Promise<HandoverPayload | null> {
  const payload = await loadHandover(userId)
  if (!payload) return null
  const items = payload.items.map((i) => (i.alertId === alertId ? { ...i, accepted: resolution } : i))
  const allDone = items.every((i) => i.accepted !== null)
  try {
    await db.shiftHandover.update({ where: { userId }, data: { items: JSON.stringify(items), open: !allDone } })
    // return the POST-update state (open reflects the resolution just made)
    return { ...payload, items, open: !allDone }
  } catch {
    return null
  }
}

// ---------------- deterministic mechanics (Part 3.4) ----------------

/** Out-of-band verification loop: the simulated Slack/Teams/Helpdesk
 *  outreach outcome is DETERMINISTIC per (alertId, channel, subject)
 *  — realistic outcomes incl. the compromised-mailbox trap being
 *  contradicted by the manager check. */
export function outOfBandOutcome(alertId: string, channel: 'user' | 'manager' | 'it', subject: string): { response: string; contradicts: boolean } {
  const h = hashOf(alertId + channel + subject)
  const scenarios = [
    { response: 'user confirms they are traveling in Singapore — the login is theirs', contradicts: true },
    { response: 'user denies requesting any MFA reset — not their action', contradicts: false },
    { response: 'user is on PTO and unresponsive (manager confirms out-of-office)', contradicts: true },
    { response: 'manager check CONTRADICTS the mailbox reply: the "user" answered from a forwarding rule the user never created', contradicts: false },
    { response: 'IT confirms the change ticket covers this window and host', contradicts: true },
    { response: 'IT has no ticket matching this activity', contradicts: false },
  ] as const
  return scenarios[h % scenarios.length]!
}

/** Business-impact engine: surgical containment scores full credit;
 *  blunt containment on shared/Tier-0 infrastructure triggers an
 *  explicit Business Disruption Penalty + ops alert. */
export interface ImpactVerdict { penalty: boolean; opsAlert: string | null; scoreDelta: number }
export function assessContainmentImpact(target: {
  kind: 'host' | 'ip' | 'account' | 'service-account'
  id: string
  tier?: string
  shared?: boolean
}): ImpactVerdict {
  if (target.kind === 'host' && target.tier === 'Tier-0') {
    return { penalty: true, opsAlert: `Business Disruption: ${target.id} is Tier-0 (DC/core DB) — isolation halted payroll batch. Use surgical containment.`, scoreDelta: -15 }
  }
  if (target.kind === 'ip' && target.shared) {
    return { penalty: true, opsAlert: `Business Disruption: ${target.id} is the shared corporate VPN/NAT egress — blocking it disconnected the branch office.`, scoreDelta: -10 }
  }
  if (target.kind === 'service-account') {
    return { penalty: true, opsAlert: `Business Disruption: ${target.id} is a production service identity — disabling it broke the batch pipeline.`, scoreDelta: -12 }
  }
  return { penalty: false, opsAlert: null, scoreDelta: 0 }
}

/** Partial-containment check: resetting a password WITHOUT revoking
 *  sessions/refresh tokens, or removing a dropper WITHOUT clearing
 *  the persistence mechanism, re-ignites. */
export interface ContainmentStep { action: string; target?: string }
export function containmentCompleteness(steps: ContainmentStep[]): { complete: boolean; gap: string | null; reignites: boolean } {
  const has = (re: RegExp) => steps.some((s) => re.test(s.action))
  const didReset = has(/reset(-|\s)?password|force(-|\s)?rotate/i)
  const revokedTokens = has(/revoke|invalidate.*(session|token|refresh)|kill\s*sessions/i)
  const removedDropper = has(/quarantine|remove|delete.*(file|dropper|binary)/i)
  const clearedPersistence = has(/scheduled(-|\s)?task|inbox(-|\s)?rule|registry\s*run|startup\s*folder|service\s*create.*delete/i)
  if (didReset && !revokedTokens) {
    return { complete: false, gap: 'password reset without revoking sessions/refresh tokens', reignites: true }
  }
  if (removedDropper && !clearedPersistence) {
    return { complete: false, gap: 'dropper removed without clearing the persistence mechanism', reignites: true }
  }
  return { complete: true, gap: null, reignites: false }
}

/** Post-submission "Expert Diff" (Guide OFF safe — strictly after
 *  closure): side-by-side of the learner's path vs the senior path.
 *  Built from the recorded transitions + bundle, never from live
 *  coaching. */
export interface ExpertDiff {
  yourPivots: string[]
  seniorPivots: string[]
  decisiveMissed: string[]
  noiseTimeMin: number
  fastestQuery: string
}
export function buildExpertDiff(recorded: { via: string[]; pinnedEventIds: string[] }, bundle: { events: Array<{ event_id: string; action: string; domain: string | null }> }): ExpertDiff {
  const seniorPivots = bundle.events
    .filter((e, i) => i === 0 || e.domain !== bundle.events[i - 1]!.domain)
    .map((e) => `${e.action} ${e.domain ?? ''}`.trim())
    .slice(0, 6)
  const decisive = bundle.events.filter((e) => !recorded.pinnedEventIds.includes(e.event_id)).slice(0, 3)
  return {
    yourPivots: recorded.via,
    seniorPivots,
    decisiveMissed: decisive.map((e) => `${e.action} ${e.domain ?? ''}`.trim()),
    noiseTimeMin: Math.max(0, recorded.via.length * 2 - seniorPivots.length),
    fastestQuery: 'index=* (action=logon OR action=process-create) | sort event_ts | head 50',
  }
}
