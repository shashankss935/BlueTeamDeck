// ============================================================
// v216 BATCH 4 — CASE SEEDS: a demonstrable Incidents floor and a
// mixed-verdict Cold Case drawer.
//
// The audit's honest complaint: both modules were code-complete
// but EMPTY live — no alert ever aged out, so the archive stayed
// empty and undemonstrable; and no worked incident existed, so
// the NIST lifecycle was never visible end-to-end.
//
// TWO seed builders, both pure and deterministic:
//   • workedIncidentSeed() — ONE fully-worked incident (every
//     phase step done, timeline authored, lessons written,
//     CLOSED) so the lifecycle, the phase stepper and the
//     export are demonstrable in Review. Fixed id INC-WORKED,
//     merge-safe across snapshot hydration.
//   • coldCaseSeeds() — SIX mixed-verdict cold cases (2 TP,
//     2 BTP, 2 FP — the drawer must NOT imply a verdict).
//     Snapshots are REAL buildAlert() output from six real
//     templates, so reopening + grading work exactly like a
//     live-sealed case. The public `reason` lines are verdict-
//     FREE copy: the learner inherits an unfinished alert, not
//     a verdict. Snapshots carry tierBand + companyEstate so the
//     drawer + detail can show the lane chips without leaking.
// ============================================================

import { buildAlert, ALERT_TEMPLATES } from '@/lib/soc/shared/templates'
import type { EngineAlert } from '@/lib/soc/shared/ids'

// ---------------- the worked incident ----------------

import type { Incident } from '@/lib/soc/store'

export const WORKED_INCIDENT_ID = 'INC-WORKED'

/** One fully-worked incident — the demonstrable NIST 800-61 lifecycle:
 *  every phase step completed, a timeline a new analyst can read,
 *  lessons on record, closed. Severity High, L2 seat, mnc estate. */
export function workedIncidentSeed(phases: Incident['phases'], now = new Date()): Incident {
  const iso = now.toISOString()
  const ago = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString()
  const donePhases: Incident['phases'] = phases.map((p, pi) => ({
    name: p.name,
    steps: p.steps.map((s) => ({ ...s, done: true })),
    // keep the original structure; completion is carried by the steps
    ...(pi === -1 ? {} : {}),
  }))
  return {
    id: WORKED_INCIDENT_ID,
    title: 'Worked example — AiTM phishing to account takeover (MNC estate)',
    severity: 'High',
    status: 'Closed',
    phaseIdx: phases.length - 1,
    phases: donePhases,
    relatedAlerts: [],
    createdBy: 'system',
    createdAt: ago(30),
    closedAt: iso,
    tierBand: 'L2',
    estate: 'mnc',
    timeline: [
      { at: ago(30), by: 'system', text: 'Worked example opened — a completed MNC AiTM case kept in the archive for Review. Read the timeline top to bottom, then compare it against your own incident process.' },
      { at: ago(28), by: 'you', text: 'Detection: 6 colleagues reported the same "doc share" lure; proxy logs show the phishing kit domain (age 3 days) behind a legit-looking M365 login page.' },
      { at: ago(26), by: 'you', text: 'Triage: impossible travel alone was WEAK — the discriminating evidence was the OAuth consent grant to "DocuSign-Viewer-Pro" plus an inbox rule the user never created.' },
      { at: ago(24), by: 'you', text: 'Containment: sessions revoked (token revocation beats password reset — the session survives a reset), consent grant withdrawn, mailbox rule removed, EDR isolated the one host that opened the macro.' },
      { at: ago(20), by: 'you', text: 'Eradication & recovery: password + MFA re-registration for the 6 recipients, mail rule sweep across the estate, domain blocked at the proxy, detection tuned to alert on OAuth grants within 1h of impossible travel.' },
      { at: iso, by: 'you', text: 'Lessons: identity-first triage found this in minutes — the inbox rule was the tell. Approved-lookalike lures (M365, doc-share) are the estate\'s dominant pattern; the OAuth grant log is now a standing pivot.' },
    ],
    lessons: 'Token revocation beats password reset — the AiTM session survives a password change. Discriminating evidence: OAuth consent grant + unfamiliar inbox rule. Trap avoided: treating impossible travel as sufficient on its own.',
    handoffNote: 'Worked example: the sequence is detection → identity pivot → discriminating evidence → containment in that order. Compare your next live case against this timeline.',
  }
}

// ---------------- the mixed-verdict cold case drawer ----------------

export interface ColdCaseSeed {
  templateKey: string
  title: string
  severity: string
  category: string
  /** public drawer copy — verdict-FREE by construction */
  reason: string
  /** full EngineAlert snapshot (server-only; carries the grading truth) */
  snapshot: EngineAlert
  sealedDaysAgo: number
}

interface SeedSpec {
  key: string
  title: string
  category: string
  reason: string
  tierBand: NonNullable<EngineAlert['tierBand']>
  estate: string
  days: number
}

const SPECS: SeedSpec[] = [
  {
    key: 'c2-beacon',
    title: 'Periodic beacon to an unregistered domain',
    category: 'C2 Communication',
    reason: 'Nobody finished this one: the shift rotated, the alert aged out of the pool, and the destination was still unclassified when the window closed. The snapshot is exactly what the analyst saw — inherit it with fresher intel.',
    tierBand: 'L3_BASIC', estate: 'mnc', days: 9,
  },
  {
    key: 'bec',
    title: 'Finance vendor bank-detail change request',
    category: 'BEC',
    reason: 'The mail looked routine, the payload domain was 5 days old, and the shift ran out of clock. The case went to the drawer mid-verification — pick it up and work the pivot the last analyst did not reach.',
    tierBand: 'L2', estate: 'bfsi', days: 6,
  },
  {
    key: 'pentest',
    title: 'Exploit bursts from an internal range against prod web',
    category: 'Authorized Test',
    reason: 'Real exploit traffic from inside the estate — the question this case never answered is WHOSE traffic. The change record, the range owner and the window were never checked before the alert aged out.',
    tierBand: 'L2', estate: 'mnc', days: 4,
  },
  {
    key: 'authorized-scan',
    title: 'Scanner traffic the IDS never got to adjudicate',
    category: 'Authorized Scanning',
    reason: 'A scan-pattern alert from the vulnerability-management subnet. The signature matched, the source looked scheduled — but nobody confirmed the job reference before the pool rolled over. Verify the authorization, then decide.',
    tierBand: 'L1', estate: 'mnc', days: 3,
  },
  {
    key: 'batch-logins',
    title: 'Service-account auth volume spike at 02:30',
    category: 'SIEM Noise',
    reason: 'AUTH-VOL-07 fired on LDAP bind volume from the batch server. The success rate was the anomaly nobody explained — 100% is either automation or something worse. The schedule correlation was never done.',
    tierBand: 'L1', estate: 'legacy_ot', days: 2,
  },
  {
    key: 'backup-exfil-lookalike',
    title: 'Nightly bulk transfer the exfil heuristic never cleared',
    category: 'Data Protection',
    reason: 'The DLP heuristic flagged a large overnight transfer to a storage endpoint. Volume alone never decides anything — the destination ownership and the backup schedule were left unchecked when the shift ended.',
    tierBand: 'L1', estate: 'bfsi', days: 1,
  },
]

/** Six mixed-verdict cold cases: 2 TP, 2 BTP, 2 FP — the verdict mix is
 *  real (the templates carry their ground truths), the drawer copy never
 *  says which is which. Deterministic: the same `now` replays the same
 *  snapshots (buildAlert honours the pinned module seed). */
export function coldCaseSeeds(now = new Date(), setSeed?: (n: number) => void): ColdCaseSeed[] {
  if (setSeed) setSeed(0xBADC0DE5)
  const out: ColdCaseSeed[] = []
  for (const spec of SPECS) {
    const tpl = ALERT_TEMPLATES.find((t) => t.key === spec.key)
    if (!tpl) continue
    const snap: EngineAlert = { ...buildAlert(tpl), companyEstate: spec.estate, tierBand: spec.tierBand }
    snap.createdAt = new Date(now.getTime() - (spec.days + 7) * 86_400_000).toISOString()
    out.push({
      templateKey: spec.key,
      title: spec.title,
      severity: snap.severity,
      category: spec.category,
      reason: spec.reason,
      snapshot: snap,
      sealedDaysAgo: spec.days,
    })
  }
  return out
}

/** The seed verdict distribution — the honest mixed-verdict table the
 *  batch report prints (verdicts come from the templates, verified
 *  server-side; the drawer itself never reveals them). */
export function coldCaseSeedVerdicts(setSeed?: (n: number) => void): Array<{ key: string; groundTruth: string }> {
  if (setSeed) setSeed(0xBADC0DE5)
  return SPECS.map((s) => {
    const tpl = ALERT_TEMPLATES.find((t) => t.key === s.key)!
    const a = buildAlert(tpl)
    return { key: s.key, groundTruth: a.groundTruth as string }
  })
}
