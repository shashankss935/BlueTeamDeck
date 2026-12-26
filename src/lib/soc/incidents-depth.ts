import './events/server-boundary'

// ============================================================
// 50x-upgrade (Part 4B) — Incidents depth: the L3 Forensic
// Preservation Gate + the Executive & Regulatory Comms Brief,
// plus the Home next-action ranker. Server-side deterministic
// mechanics layered on the Part 3 workflow engine.
// ============================================================

import { containmentCompleteness, outOfBandOutcome } from './workflow/engine'

// ---------------- L3 Forensic Preservation Gate ----------------

export interface ForensicStepLog { at: number; action: string; target?: string }

export interface ForensicGateResult {
  passed: boolean
  penalty: number
  findings: string[]
  criticalErrors: string[]
}

/** The preservation gate: volatile artefacts + legal hold BEFORE any
 *  wiping action. Re-imaging or wiping a host before collection is the
 *  classic evidence-destruction failure — on insider/ransomware cases
 *  it is a CRITICAL error (legal hold), elsewhere a heavy penalty. */
export function forensicGate(opts: {
  caseType: 'ransomware'' | 'insider' | 'malware' | 'phishing' | 'other'
  steps: ForensicStepLog[]
}): ForensicGateResult {
  const { caseType, steps } = opts
  const findings: string[] = []
  const criticalErrors: string[] = []
  const has = (re: RegExp) => steps.some((s) => re.test(s.action))

  const collected = has(/volatile|memory capture|triage collection|artefact collect|legal[- ]hold/i)
  const wiped = has(/re-?image|wipe|disk clean|reinstall|reset factory/i)
  const firstWipe = steps.find((s) => /re-?image|wipe|disk clean|reinstall/i.test(s.action))
  const firstCollect = steps.find((s) => /volatile|memory capture|triage collection|artefact collect|legal[- ]hold/i.test(s.action))

  if (wiped && !collected) {
    const msg = 'host wiped before ANY volatile artefact collection — evidence destroyed'
    if (caseType === 'ransomware' || caseType === 'insider') {
      criticalErrors.push(msg + (caseType === 'insider' ? ' (legal-hold case: potential spoliation)' : ''))
    } else {
      findings.push(msg)
    }
  } else if (wiped && collected && firstWipe && firstCollect && firstWipe.at < firstCollect.at) {
    findings.push('wipe started before collection completed — partial evidence loss')
  }
  if ((caseType === 'insider' || caseType === 'ransomware') && !has(/legal[- ]hold/i)) {
    findings.push(`${caseType} case opened without a legal-hold check — HR/legal notification may be legally required`)
  }
  if (!has(/chain of custody|custody log/i) && collected) {
    findings.push('collection done without a chain-of-custody record')
  }
  const penalty = criticalErrors.length * 25 + findings.length * 8
  return { passed: criticalErrors.length === 0 && findings.length === 0, penalty, findings, criticalErrors }
}

// ---------------- Executive & Regulatory Comms Brief ----------------

export interface CommsBriefInput {
  caseType: string
  severity: 'Critical' | 'High' | 'Medium' | 'Low'
  containedState: string
  businessImpact: string
  regulatoryClock?: 'GDPR' | 'SEC-8K' | 'HIPAA' | 'PCI' | null
  minutesElapsed: number
}

export interface CommsBriefScore { score: number; max: number; feedback: string[] }

/** Grade the comms brief SEPARATELY from technical handoffs: concise
 *  business-impact, containment status, regulatory-clock awareness. */
export function gradeCommsBrief(brief: string, input: CommsBriefInput): CommsBriefScore {
  const max = 10
  const feedback: string[] = []
  let score = 0
  const b = brief.trim()
  if (b.length >= 60) score += 2
  else feedback.push('too short for an executive brief — one tight paragraph minimum')
  if (/impact|affected|business|downtime|revenue|operation/i.test(b)) score += 2
  else feedback.push('state the business impact in plain words, not technical terms')
  if (/contain|isolated|blocked|patched|revoked/i.test(b)) score += 2
  else feedback.push('say what is contained and what is NOT yet')
  if (input.regulatoryClock) {
    if (new RegExp(input.regulatoryClock + '|72\\s*hour|regulator|breach notification|legal', 'i').test(b)) score += 2
    else feedback.push(`${input.regulatoryClock} clock applies — the brief must mention the notification timeline`)
  } else {
    score += 2 // no clock: nothing to miss
  }
  if (b.length <= 900) score += 2
  else feedback.push('executive brief must stay concise — details belong in the technical handoff')
  void input.caseType
  void input.severity
  void input.containedState
  void input.minutesElapsed
  return { score, max, feedback }
}

// ---------------- Home next-action ranker ----------------

export interface NextActionInput {
  seat: 'L1_60_40' | 'L2_50_50' | 'L3_20_80' | 'MIXED'
  openNewCount: number
  returnedByL2Count: number
  slaBreachedCount: number
  huntBacklogCount: number
  detectionGapsCount: number
  handoverIncomingCount: number
  calibrationTrendPct: number | null // accuracy trend (last 20), nullable early
}

export interface NextAction { rank: number; action: string; reason: string; weight: number }

/** Seat/skill/estate-aware next-action ranker — deterministic, with the
 *  REASON stated (never a bare suggestion). */
export function rankNextActions(input: NextActionInput): NextAction[] {
  const acts: NextAction[] = []
  let w = 100
  const push = (action: string, reason: string, weight: number) => {
    acts.push({ rank: 0, action, reason, weight })
  }
  if (input.slaBreachedCount > 0) push('Triage the SLA-breached alerts', `${input.slaBreachedCount} alert(s) past SLA — breach clock is the floor's loudest signal`, w--)
  if (input.returnedByL2Count > 0) push('Work the Returned-by-L2 queue', `${input.returnedByL2Count} packet(s) came back with deficiency codes — fix and re-raise before new work`, w--)
  if (input.handoverIncomingCount > 0) push('Resolve the incoming handover', `${input.handoverIncomingCount} item(s) await your accept/question/return — the previous shift ended mid-flow`, w--)
  if (input.openNewCount > 0) push('Claim and triage new alerts', `${input.openNewCount} unclaimed in the shared queue — claim first, classify fast`, w - 5)
  if (input.detectionGapsCount > 0 && (input.seat === 'L3_20_80' || input.seat === 'MIXED')) push('Review detection gaps on the health board', `${input.detectionGapsCount} coverage gap(s) visible at your seat — an L3 skill`, w - 10)
  if (input.huntBacklogCount > 0 && input.seat === 'L3_20_80') push('Work the hunt backlog', `${input.huntBacklogCount} hypothesis queue item(s) — L3 seat, hunt is core work`, w - 12)
  if (input.calibrationTrendPct != null && input.calibrationTrendPct < 60) {
    push('Run a calibration drill', `your last-20 accuracy is ${input.calibrationTrendPct}% — the Academy calibration path lifts it fastest`, w - 15)
  }
  if (!acts.length) push('Open a practice lab', 'queue is clear — lab time compounds at every seat', 10)
  return acts.sort((a, b) => b.weight - a.weight).map((a, i) => ({ ...a, rank: i + 1 }))
}

// ---------------- shared re-exports for the route ----------------
export { containmentCompleteness, outOfBandOutcome }
