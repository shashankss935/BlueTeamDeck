// ============================================================
// v65 — OPERATIONAL TIERS: what a real company's SOC L1/L2/L3 does.
//
// The existing "Train at level" filter is about LEARNING difficulty
// (the alert's levels metadata). This module is the OPERATIONAL layer:
// which tier OWNS an alert in a real SOC, what that tier's method is,
// and what the queue looks like when you sit in that seat.
//
//   L1 Alert Triage Analyst — the first-response queue. High-volume,
//     well-understood detections: validate, enrich, classify
//     (TP / benign-TP / FP), document, escalate what you cannot close.
//     No containment authority. SLA is minutes.
//   L2 Incident Responder — escalated + correlated work: multi-alert
//     campaigns, alert storms, P1 criticals. Scope, timeline, contain
//     (isolate / block / disable), impact assessment, written handoff.
//   L3 Threat Hunter / Senior — proactive by design: hunt hypotheses
//     across the estate, returning-adversary continuity, forensics on
//     the worst hosts, detection engineering for the gaps.
//
// Routing uses ONLY fields the browser already has (no grading leak):
// eventKind, chainId, severity, campaignNote, detectionRule.
// ============================================================

export type SocTier = 'L1' | 'L2' | 'L3'

export interface TierDef {
  tier: SocTier
  seat: string // the job title as a real SOC names it
  mission: string // one line — what this seat exists for
  /** the method this tier works through (the workbench checklist) */
  workflow: string[]
  /** what this tier is NOT allowed to do (teaches the escalation boundary) */
  boundaries: string[]
  /** queue SLA framing, as a real SOC's runbook states it */
  sla: string
}

export const TIER_DEFS: Record<SocTier, TierDef> = {
  L1: {
    tier: 'L1',
    seat: 'Alert Triage Analyst (first response)',
    mission: 'Clear the queue honestly: every alert validated, classified and documented — escalate what you cannot close.',
    workflow: [
      'Validate: severity, entities and product — is this really what it claims?',
      'Enrich: reputation/geo/whois on the IPs and domains in the alert',
      'Classify: True Positive / Benign True Positive / False Positive',
      'Document the reasoning in a note — the next shift reads it',
      'Escalate what you cannot close — never sit on a live indicator',
    ],
    boundaries: [
      'No containment authority — propose it, L2 executes',
      'No hunting — work the queue, not hypotheses',
      'Never close Critical without an L2 second opinion',
    ],
    sla: 'Minutes: P4/P3 in shift, P2 within the hour, P1 escalates immediately',
  },
  L2: {
    tier: 'L2',
    seat: 'Incident Responder (investigate & contain)',
    mission: 'Take L1 escalations and correlated events, scope the incident, contain it, and hand a clean brief upward.',
    workflow: [
      'Scope: pull every related alert (chain linkage, entity pivots)',
      'Reconstruct the timeline: first access → persistence → impact',
      'Contain: isolate the host / block the IP / disable the account',
      'Assess impact: data touched? credentials compromised? blast radius?',
      'Hand off: written brief + cited evidence to L3 / IR',
    ],
    boundaries: [
      'No proactive hunting — you work assigned incidents',
      'Eradication and recovery decisions need L3/IR sign-off',
    ],
    sla: 'Contained within the hour; brief before shift end',
  },
  L3: {
    tier: 'L3',
    seat: 'Threat Hunter / Senior Analyst (hunt & engineer)',
    mission: 'Find what the detections missed: hypothesis-driven hunts, adversary continuity, forensics, detection engineering.',
    workflow: [
      'Form a hypothesis from weak signals (anomalies, returning infra)',
      'Hunt: query the estate — SIEM terminal / KQL over the world',
      'Forensics: deep-dive the worst host (timeline, persistence, artifacts)',
      'Detection engineering: close the gap that let it hide',
      'Feed intel: IOCs, adversary profile, emulation notes',
    ],
    boundaries: [
      'You own the hardest calls — eradication/recovery sign-off is yours',
      'Every hunt ends in a written artifact, not just a hunch',
    ],
    sla: 'Hunt cadence: daily sweeps, deep-dives on demand',
  },
}

export interface TierRouting {
  tier: SocTier
  /** why this alert landed in this tier's queue (shown as a badge tooltip) */
  reason: string
  /** true when the alert is a HANDOFF (L1 escalated it / L3 took it over) */
  handedOff: boolean
}

/** Route an alert to the tier that owns it, the way a real SOC's
 *  routing rules (or a SIEM notifier) would. Deterministic, public
 *  fields only. */
export function tierForAlert(a: {
  severity: string
  eventKind?: string
  chainId?: string
  campaignNote?: string
  status?: string
  escalationTier?: number
}): TierRouting {
  // explicit escalation wins: the workflow moved it, the queue follows.
  // v67 scale fix: escalationTier follows the STORE's documented scale
  // (store.ts: "1=Tier2, 2=Tier3/IR, 3=CSIRT") — previously read as an
  // escalation COUNT here, so an alert escalated to the Tier-2 senior
  // analyst landed back in the L1 first-response queue.
  if (a.escalationTier === 3) return { tier: 'L3', reason: 'escalated to CSIRT/IR — hunt-grade', handedOff: true }
  if (a.escalationTier === 2) return { tier: 'L3', reason: 'escalated to Tier 3/IR', handedOff: true }
  if (a.escalationTier === 1) return { tier: 'L2', reason: 'escalated to Tier 2 (senior analyst)', handedOff: true }

  // returning adversary (multi-day campaign memory): hunt-grade continuity
  if (a.campaignNote) return { tier: 'L3', reason: 'returning adversary — hunt-grade continuity', handedOff: false }

  // campaigns and storms are correlated work: L2
  if (a.chainId || a.eventKind === 'campaign') return { tier: 'L2', reason: 'campaign step — correlation + containment', handedOff: false }
  if (a.eventKind === 'burst') return { tier: 'L2', reason: 'alert storm — scoping work', handedOff: false }

  // P1 criticals bypass L1 queue time (mature-SOC on-call routing)
  if (a.severity === 'Critical') return { tier: 'L2', reason: 'P1 critical — L2 on-call', handedOff: false }

  // everything else is first-response volume: L1
  return { tier: 'L1', reason: 'first-response queue', handedOff: false }
}

/** The queue as the chosen tier sees it. L1/L2 see their OWNED alerts;
 *  L3 is proactive — they see the hunt backlog: everything, ranked by
 *  hunt value (returning adversaries first, then chains, then risk). */
export function tierQueue<T extends Parameters<typeof tierForAlert>[0] & { riskScore?: number; createdAt: string; id: string }>(
  alerts: T[],
  tier: SocTier,
): Array<T & { routing: TierRouting }> {
  const withRouting = alerts.map((a) => ({ ...a, routing: tierForAlert(a) }))
  if (tier === 'L3') {
    return withRouting.sort((x, y) => rankOf(y) - rankOf(x) || y.createdAt.localeCompare(x.createdAt))
  }
  return withRouting.filter((a) => a.routing.tier === tier)
}

function rankOf(a: { campaignNote?: string; chainId?: string; severity: string; eventKind?: string }): number {
  if (a.campaignNote) return 4
  if (a.chainId || a.eventKind === 'campaign') return 3
  if (a.severity === 'Critical') return 2
  if (a.severity === 'High') return 1
  return 0
}

/** Per-tier queue stats for the workbench header. */
export function tierStats<T extends Parameters<typeof tierForAlert>[0] & { status?: string }>(
  alerts: T[],
): Record<SocTier, { total: number; open: number }> {
  const out: Record<SocTier, { total: number; open: number }> = {
    L1: { total: 0, open: 0 },
    L2: { total: 0, open: 0 },
    L3: { total: 0, open: 0 },
  }
  for (const a of alerts) {
    const t = tierForAlert(a).tier
    out[t].total++
    const open = !a.status || !['Resolved', 'Escalated'].includes(a.status)
    if (open) out[t].open++
  }
  return out
}

/** Tier badge tone (tailwind classes) for the alerts display. */
export function tierBadgeClass(tier: SocTier): string {
  switch (tier) {
    case 'L1': return 'border-sd-cobalt-deep/40 bg-sd-cobalt-deep/10 text-sd-cobalt-fixed-text'
    case 'L2': return 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh'
    case 'L3': return 'border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-fixed-text'
  }
}
