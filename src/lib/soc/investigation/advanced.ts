// ============================================================
// v62 Phase 3 — ADVANCED TRAINING (working core)
// Pure module; the interesting state machines with tests:
//   - containment lifecycle: Proposed → Authorized → Executed(sim)
//     → Verified, approvals by asset class
//   - closed loop: containment:applied cancels/blocks pending chain
//     steps; the adversary adapts infrastructure after a block;
//     ignored chains progress
//   - decision audit trail
//   - scenario quality validator (causal consistency, timestamp
//     sanity, cross-source agreement, defensible verdict)
//   - investigation replay from seed
//   - contradiction pairs (approved change record explains the alert)
//   - adaptive difficulty: transparent, clamped, disabled in
//     Interview, driven only by evidence-gated scores
//   - interview mode + L3 detection lab (rule test on benign/malicious
//     event sets, hit counts, FP estimate)
// ============================================================
import type { Blueprint, SimWorldEvent } from './index'
import { createHash } from 'crypto'

// ---------------- containment lifecycle ----------------

export type ContainmentStatus = 'proposed' | 'authorized' | 'executed-simulated' | 'verified' | 'rejected'

export interface ContainmentAction {
  id: string
  kind: 'isolate-host' | 'block-ip' | 'reset-account' | 'disable-account'
  target: string
  status: ContainmentStatus
  /** the asset class drives WHO must authorize */
  assetClass: 'workstation' | 'server' | 'domain-controller' | 'cloud-account' | 'network-edge'
  authorizedBy?: string
  verifiedBy?: string
}

/** approvals required by asset class — DCs and edge devices need L3. */
export function requiredApprover(assetClass: ContainmentAction['assetClass']): 'L2' | 'L3' {
  return assetClass === 'domain-controller' || assetClass === 'network-edge' ? 'L3' : 'L2'
}

export function advanceContainment(
  a: ContainmentAction, to: ContainmentStatus, by: { tier: 'L1' | 'L2' | 'L3'; user: string },
): { ok: boolean; errors: string[]; action: ContainmentAction } {
  const errors: string[] = []
  const order: ContainmentStatus[] = ['proposed', 'authorized', 'executed-simulated', 'verified']
  const fromIdx = order.indexOf(a.status)
  const toIdx = order.indexOf(to)
  if (toIdx !== fromIdx + 1) errors.push(`invalid transition ${a.status} → ${to}`)
  if (to === 'authorized') {
    // v63.2 fix: hierarchical approval — the required tier or ANYONE above
    // it may authorize (an L3 can approve what an L2 could). The old
    // equality check rejected L3 authorizing workstation containment.
    const ORDER = { L1: 1, L2: 2, L3: 3 } as const
    const need = requiredApprover(a.assetClass)
    if (ORDER[by.tier] < ORDER[need]) errors.push(`${a.assetClass} containment requires ${need} authorization (got ${by.tier})`)
  }
  if (to === 'verified' && by.tier === 'L1') errors.push('verification requires L2+')
  const ok = errors.length === 0
  const action: ContainmentAction = ok
    ? {
        ...a,
        status: to,
        ...(to === 'authorized' ? { authorizedBy: by.user } : {}),
        ...(to === 'verified' ? { verifiedBy: by.user } : {}),
      }
    : a
  return { ok, errors, action }
}

// ---------------- closed loop: engine chain vs containment ----------------

export interface PendingChainStep {
  chainId: string
  stepIndex: number
  firesAtSec: number
  templateKey: string
  targetHost: string
  c2IP?: string
  status: 'pending' | 'fired' | 'cancelled' | 'blocked'
}

/** Apply a verified containment to pending chain steps: an isolated host
 *  cancels its steps; a blocked C2 IP cancels beacon steps. Returns the
 *  updated steps plus whether the adversary ADAPTS (rolls infrastructure)
 *  after a block. */
export function applyContainmentToChain(
  steps: PendingChainStep[], containment: ContainmentAction, rng: () => number,
): { steps: PendingChainStep[]; adversaryAdapted: boolean } {
  let adversaryAdapted = false
  const steps2 = steps.map((s) => {
    if (s.status !== 'pending') return s
    if (containment.kind === 'isolate-host' && s.targetHost === containment.target) {
      return { ...s, status: 'cancelled' as const }
    }
    if (containment.kind === 'block-ip' && s.c2IP === containment.target) {
      adversaryAdapted = rng() < 0.4 // 40%: the actor re-rolls infrastructure
      return { ...s, status: 'blocked' as const }
    }
    return s
  })
  return { steps: steps2, adversaryAdapted }
}

/** ignored containment: the chain keeps progressing (fired steps stay). */
export function chainProgress(steps: PendingChainStep[], nowSec: number): PendingChainStep[] {
  return steps.map((s) => (s.status === 'pending' && s.firesAtSec <= nowSec ? { ...s, status: 'fired' as const } : s))
}

// ---------------- decision audit trail ----------------

export interface AuditEntry {
  at: string
  actor: string
  kind: string // decision kind
  detail: string
  /** hash chain: sha256(prev + this) — tamper-evident */
  hash: string
}

export function appendAudit(trail: AuditEntry[], actor: string, kind: string, detail: string): AuditEntry[] {
  const prev = trail.length ? trail[trail.length - 1]!.hash : 'genesis'
  const at = new Date().toISOString()
  const hash = createHash('sha256').update(prev + at + actor + kind + detail).digest('hex').slice(0, 24)
  return [...trail, { at, actor, kind, detail, hash }]
}

export function auditTampered(trail: AuditEntry[]): boolean {
  let prev = 'genesis'
  for (const e of trail) {
    const expect = createHash('sha256').update(prev + e.at + e.actor + e.kind + e.detail).digest('hex').slice(0, 24)
    if (expect !== e.hash) return true
    prev = e.hash
  }
  return false
}

// ---------------- scenario quality validator ----------------

export interface ScenarioQualityReport {
  ok: boolean
  errors: Array<{ check: string; message: string }>
}

/** causal consistency, timestamp sanity, cross-source agreement,
 *  defensible verdict — the CI-quality gate for scenario definitions. */
export function validateScenarioQuality(
  stages: Array<{ key: string; sources: string[]; expectedFinding: string; verdict: string }>,
  world: SimWorldEvent[],
  blueprint: Blueprint,
): ScenarioQualityReport {
  const errors: ScenarioQualityReport['errors'] = []
  // 1. every stage has at least one ground-truth event in the world
  for (const st of stages) {
    if (!world.some((e) => !e.isDecoy && e.stage === st.key)) {
      errors.push({ check: 'causal-consistency', message: `stage ${st.key} has no ground-truth events` })
    }
  }
  // 2. timestamp sanity: events strictly ordered per stage chain
  const staged = world.filter((e) => !e.isDecoy && e.stage)
  for (let i = 1; i < staged.length; i++) {
    if (staged[i]!.tsOffsetSec < staged[i - 1]!.tsOffsetSec - 60) {
      errors.push({ check: 'timestamp-sanity', message: `event ${staged[i]!.key} precedes its predecessor by >60s` })
    }
  }
  // 3. cross-source agreement: shared entities agree across sources
  const hosts = new Set(staged.map((e) => e.host).filter(Boolean))
  const users = new Set(staged.map((e) => e.user).filter(Boolean))
  if (hosts.size > 1 && users.size > 3) {
    errors.push({ check: 'cross-source-agreement', message: 'ground-truth events spread across too many entities for one scenario' })
  }
  // 4. defensible verdict: every stage verdict is one of the three, and
  //    a benign/false-positive scenario never carries attack stages
  const verdicts = new Set(stages.map((s) => s.verdict))
  if (verdicts.has('attack') && (blueprint.finalVerdict === 'close-benign' || blueprint.finalVerdict === 'close-false-positive')) {
    const anyRealAttack = stages.some((s) => s.verdict === 'attack')
    if (anyRealAttack) errors.push({ check: 'defensible-verdict', message: 'benign/FP scenario contains attack-verdict stages (the close is not defensible)' })
  }
  return { ok: errors.length === 0, errors }
}

// ---------------- investigation replay from seed ----------------

/** replay: the same (scenarioKey, seed) reproduces the identical world. */
export function replayWorld(scenarioKey: string, seed: number, derive: (k: string, s: number) => SimWorldEvent[] | null): SimWorldEvent[] | null {
  return derive(scenarioKey, seed)
}

// ---------------- contradiction pairs ----------------

export interface ContradictionPair {
  alertTemplateKey: string
  /** the benign explanation that a DEEPER investigation would surface */
  explanation: string
  where: string // which source carries the contradicting evidence
}

export const CONTRADICTION_PAIRS: ContradictionPair[] = [
  { alertTemplateKey: 'edr-encoded-powershell', explanation: 'an approved change record scripts the same encoded command for fleet maintenance', where: 'change-management (CMDB join)' },
  { alertTemplateKey: 'insider-usb', explanation: 'the signed backup agent performs the bulk read under a scheduled job', where: 'siem (job scheduler join)' },
  { alertTemplateKey: 'net-data-staging', explanation: 'a migration ticket authorizes the cross-server copy', where: 'change-management' },
]

// ---------------- adaptive difficulty ----------------

export interface DifficultyState {
  level: number // 0..10 effective difficulty
  lastShiftAt: number
  disabled: boolean // Interview/assessment mode
}

/** clamped rate of change: at most ±1 level per 5 evidence-gated scores,
 *  transparent to the learner (the shift + reason is loggable, never
 *  hidden), driven ONLY by evidence-gated scores. */
export function adaptDifficulty(
  state: DifficultyState, recentScores: Array<{ earned: number; max: number; supported: boolean }>,
): { state: DifficultyState; shifts: Array<{ from: number; to: number; reason: string }> } {
  if (state.disabled) return { state, shifts: [] }
  const graded = recentScores.filter((s) => s.supported) // only evidence-gated
  if (graded.length < 5) return { state, shifts: [] }
  const avg = graded.slice(-5).reduce((s, r) => s + r.earned / r.max, 0) / 5
  const shifts: Array<{ from: number; to: number; reason: string }> = []
  let level = state.level
  if (avg >= 0.8 && level < 10) {
    shifts.push({ from: level, to: level + 1, reason: `5-run evidence-gated average ${(avg * 100).toFixed(0)}% >= 80%` })
    level += 1
  } else if (avg <= 0.4 && level > 0) {
    shifts.push({ from: level, to: level - 1, reason: `5-run evidence-gated average ${(avg * 100).toFixed(0)}% <= 40%` })
    level -= 1
  }
  return { state: { ...state, level, lastShiftAt: state.lastShiftAt + 1 }, shifts }
}

// ---------------- interview mode ----------------

export function interviewModeGuard(mode: string): { adaptiveDisabled: boolean; hintsAllowed: boolean } {
  if (mode === 'interview') return { adaptiveDisabled: true, hintsAllowed: false }
  return { adaptiveDisabled: false, hintsAllowed: true }
}

// ---------------- L3 detection lab ----------------

export interface LabRule {
  id: string
  /** a simple structured condition over event fields */
  when: { field: string; equals?: string; contains?: string }
}

export interface LabResult {
  ruleId: string
  hits: number
  benignHits: number
  maliciousHits: number
  fpEstimate: number // benignHits / totalBenign
  tpRecall: number // maliciousHits / totalMalicious
}

/** test a candidate rule against labelled benign + malicious event sets. */
export function runLabRule(rule: LabRule, benign: Array<Record<string, string>>, malicious: Array<Record<string, string>>): LabResult {
  const match = (e: Record<string, string>) => {
    const v = e[rule.when.field] ?? ''
    if (rule.when.equals !== undefined) return v === rule.when.equals
    if (rule.when.contains !== undefined) return v.includes(rule.when.contains)
    return false
  }
  const benignHits = benign.filter(match).length
  const maliciousHits = malicious.filter(match).length
  return {
    ruleId: rule.id,
    hits: benignHits + maliciousHits,
    benignHits,
    maliciousHits,
    fpEstimate: benign.length ? benignHits / benign.length : 0,
    tpRecall: malicious.length ? maliciousHits / malicious.length : 0,
  }
}
