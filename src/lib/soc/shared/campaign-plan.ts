// ============================================================
// v64-D — MULTI-DAY CAMPAIGNS + RECOVERY VALIDATION (pure model).
//
// Multi-day: when a campaign is stopped (containment, or the engine
// restarts mid-chain), the UNFIRED remainder becomes a durable
// campaign plan in memory.json. On the next boot (the next "day"),
// the engine resumes the plan: same chain, same infra, a returning-
// adversary-style note, realistic day-scale gaps. Campaigns span
// days, not process lifetimes — that was always the memory.json
// promise; this makes the PLAN durable, not just the encounters.
//
// Recovery validation: a containment is not done when the host is
// isolated — the analyst must VERIFY restoration (host back online,
// clean telemetry, business function restored) before closing.
// recoveryChecklist builds the per-asset-class checklist;
// gradeRecovery grades the submitted verification record against
// it (evidence-cited checks earn credit; blanket "looks fine" does
// not).
//
// Pure + deterministic; the engine/platform hold the state.
// ============================================================

import type { AdversaryMemory } from './adversary-memory'

// ---------------- multi-day campaign plan ----------------

export interface CampaignPlanStep {
  template: string
  /** planned offset from plan RESUME time, seconds */
  delaySec: number
}

export interface CampaignPlan {
  id: string // the original CHAIN-xxxx
  chainKey: string
  label: string
  /** the surviving steps, in order */
  steps: CampaignPlanStep[]
  /** campaign context pinned at planning time — the SAME infra returns */
  ctx: { extIP: string; intIP: string; host: string; user: string; domain: string }
  /** why the plan exists (the interruption record) */
  interrupted: {
    at: string
    reason: 'containment' | 'engine-restart' | 'partial'
    containedBy?: string // 'isolate-host ws-1' | 'block-ip 1.2.3.4'
    firedSteps: number
    cancelledSteps: number
  }
  /** day counter — 1 = the original run, 2+ = resumptions */
  day: number
  createdAt: string
  /** hygiene: plans never resume after this many days (stale campaigns rot) */
  expiresAt: string
}

export const MAX_PLANS = 6
export const PLAN_TTL_DAYS = 7

/** Record an interruption: the unfired steps become a durable plan.
 *  Pure — returns the new plans array (bounded to MAX_PLANS, oldest
 *  interrupted-first plans drop when full). */
export function recordInterruption(
  plans: CampaignPlan[],
  plan: Omit<CampaignPlan, 'createdAt' | 'expiresAt' | 'day'> & { day?: number },
  now: Date,
): CampaignPlan[] {
  // TTL anchors on the INTERRUPTION (the rot clock starts when the chain
  // stopped), not on when the plan was recorded
  const interruptedAt = new Date(plan.interrupted.at).getTime()
  // v67: keep the FURTHEST day when a plan id is re-recorded — a second
  // interruption of an already-resumed campaign must never reset its
  // progress back to day 1 (the engine now passes the resumed day in;
  // this guard makes the pure model itself idempotent).
  const prev = plans.find((p) => p.id === plan.id)
  const full: CampaignPlan = {
    ...plan,
    day: Math.max(plan.day ?? 1, prev?.day ?? 0),
    createdAt: now.toISOString(),
    expiresAt: new Date(Math.min(now.getTime(), interruptedAt) + PLAN_TTL_DAYS * 86_400_000).toISOString(),
  }
  // one plan per chain id: a re-interruption REPLACES the older plan
  const next = plans.filter((p) => p.id !== full.id)
  next.push(full)
  // bounded: drop the oldest (by interruption time) when over cap
  while (next.length > MAX_PLANS) {
    let oldest = 0
    for (let i = 1; i < next.length; i++) {
      if (next[i]!.interrupted.at < next[oldest]!.interrupted.at) oldest = i
    }
    next.splice(oldest, 1)
  }
  return next
}

/** Which plans are due to resume at boot (not expired, at least one day
 *  since interruption — the "day boundary")? Deterministic order. */
export function duePlans(plans: CampaignPlan[], now: Date): CampaignPlan[] {
  const nowMs = now.getTime()
  return plans
    .filter((p) => new Date(p.expiresAt).getTime() > nowMs)
    .filter((p) => nowMs - new Date(p.interrupted.at).getTime() >= 86_400_000)
    .sort((a, b) => a.interrupted.at.localeCompare(b.interrupted.at))
}

/** Resume day N+1: advance the day counter and mark the plan consumed
 *  (the engine re-stages it as timers; the plan row is removed unless
 *  it is interrupted AGAIN, which re-records it). */
export function consumePlan(plans: CampaignPlan[], id: string): CampaignPlan[] {
  return plans.filter((p) => p.id !== id)
}

/** The analyst-visible note on a resumed campaign alert: continuity,
 *  never the internal plan mechanics. */
export function planNote(p: CampaignPlan): string {
  return `campaign day ${p.day}: activity resumed on infrastructure first seen in the day-1 campaign (${p.ctx.extIP})`
}

// ---------------- recovery validation ----------------

export interface RecoveryCheck {
  key: string
  label: string
  /** what evidence substantiates this check */
  expects: string
}

/** The per-asset-class restoration checklist an analyst must verify
 *  after containment before closing the incident. */
export function recoveryChecklist(assetClass: 'workstation' | 'server' | 'domain-controller' | 'cloud-account' | 'network-edge'): RecoveryCheck[] {
  const base: RecoveryCheck[] = [
    { key: 'host-restored', label: 'Host back in service', expects: 'asset returns to telemetry with normal heartbeat' },
    { key: 'clean-telemetry', label: 'Post-restoration telemetry clean', expects: 'no recurrence of the malicious indicator after restoration' },
    { key: 'timeline-documented', label: 'Recovery timeline documented', expects: 'the closure note carries containment + restoration timestamps' },
  ]
  switch (assetClass) {
    case 'domain-controller':
      return [...base,
        { key: 'replication', label: 'AD replication healthy', expects: 'replication partners report success post-restoration' },
        { key: 'credential-hygiene', label: 'Tier-0 credential rotation done', expects: 'KRBTGT / admin tier rotation recorded' }]
    case 'server':
      return [...base,
        { key: 'service-validated', label: 'Business service validated', expects: 'service check or user confirmation recorded' }]
    case 'cloud-account':
      return [...base,
        { key: 'keys-rotated', label: 'Access keys rotated', expects: 'new key issued, old key revoked in the cloud audit log' }]
    case 'network-edge':
      return [...base,
        { key: 'rule-verified', label: 'Edge change verified', expects: 'the block/allow change matches the approved change record' }]
    default:
      return base
  }
}

export interface RecoverySubmission {
  checks: Array<{ key: string; evidence: string }> // what the analyst cited
  closureNote: string
}

export interface RecoveryGrade {
  earned: number
  max: number
  missing: string[] // check keys not substantiated
  blanket: boolean // "looks fine" with no substance
}

/** Grade a recovery verification: each check earns credit only with
 *  cited evidence (a source reference, an id, a timestamp — heuristics:
 *  >= 8 chars and not a bare yes/ok/fine). A closure note without any
 *  substantive check is flagged blanket. */
export function gradeRecovery(sub: RecoverySubmission, checklist: RecoveryCheck[]): RecoveryGrade {
  const byKey = new Map(sub.checks.map((c) => [c.key, c.evidence.trim()]))
  const substantive = (e: string | undefined) => {
    if (!e) return false
    const l = e.toLowerCase()
    if (['yes', 'ok', 'fine', 'done', 'good', 'true', 'checked'].includes(l)) return false
    return e.length >= 8
  }
  let earned = 0
  const missing: string[] = []
  for (const c of checklist) {
    if (substantive(byKey.get(c.key))) earned++
    else missing.push(c.key)
  }
  const blanket = earned === 0 && (sub.closureNote.trim().length > 0 || sub.checks.length === 0)
  return { earned, max: checklist.length, missing, blanket }
}

// ---------------- memory integration ----------------

/** v64-D: the durable state extension carried in memory.json. */
export interface MemoryExtension {
  plans: CampaignPlan[]
}

export const EMPTY_EXTENSION: MemoryExtension = { plans: [] }

/** Read the extension from a loaded memory.json object (back-compat:
 *  files written before v64-D have no 'plans' key). */
export function readExtension(memory: AdversaryMemory & { plans?: CampaignPlan[] }): MemoryExtension {
  return { plans: Array.isArray(memory.plans) ? memory.plans : [] }
}

/** Merge the extension back for persistence. */
export function writeExtension(memory: AdversaryMemory, ext: MemoryExtension): AdversaryMemory & { plans: CampaignPlan[] } {
  return { ...memory, plans: ext.plans }
}
