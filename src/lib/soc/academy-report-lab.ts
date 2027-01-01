// ============================================================
// Academy Incident Report Writing Lab (SAL2 / BTL2 / CDSA style)
// Pure, deterministic rubric grader + 3 fictional practice briefs.
// Teaches structured evidence-backed SOC reporting without
// relying on paid LLM grading or copying external exam labs.
// ============================================================

export type ReportTier = 'L1' | 'L2' | 'L3'

export interface ReportScenario {
  id: string
  tier: ReportTier
  title: string
  alignment: string
  audience: string
  brief: string
  evidenceFacts: string[]
  requiredTerms: {
    bluf: string[]
    timeline: string[]
    scope: string[]
    evidence: string[]
    containment: string[]
    lessons: string[]
  }
  modelOutline: string
}

export interface RubricCriterionResult {
  id: keyof ReportScenario['requiredTerms']
  label: string
  weight: number
  score: number
  passed: boolean
  matched: string[]
  feedback: string
}

export interface ReportGrade {
  scenarioId: string
  totalScore: number
  maxScore: number
  passed: boolean
  band: 'strong' | 'developing' | 'needs-work'
  wordCount: number
  criteria: RubricCriterionResult[]
  suggestions: string[]
}

export const REPORT_SCENARIOS: readonly ReportScenario[] = [
  {
    id: 'rep-l1-mfa-aitm',
    tier: 'L1',
    title: 'L1 Escalation Handoff — Suspected AiTM Session Replay',
    alignment: 'SAL1 / BTL1 / SC-200 handoff discipline',
    audience: 'On-call L2 Analyst & Shift Lead',
    brief:
      'User n.alvarez clicked a lookalike freight-invoice link at 09:14Z, completed MFA on proxy host 198.51.100.44, and 4 minutes later an Entra ID sign-in reused the session token from 203.0.113.71 (different ASN) creating an Inbox forwarding rule to external-drop.example.',
    evidenceFacts: [
      '09:14Z — Email Gateway delivered lookalike message (SPF softfail, DMARC fail)',
      '09:16Z — Reverse-proxy login observed at 198.51.100.44 (ASN mismatch vs corporate)',
      '09:20Z — Entra ID SigninLogs replayed session cookie from 203.0.113.71',
      '09:22Z — Exchange audit logged New-InboxRule forwarding to external-drop.example',
    ],
    requiredTerms: {
      bluf: ['aitm', 'session', 'compromise', 'escalat', 'confirmed', 'suspect', 'true positive'],
      timeline: ['09:14', '09:16', '09:20', '09:22', 'utc', 'z'],
      scope: ['n.alvarez', '203.0.113.71', '198.51.100.44', 'external-drop.example', 'inbox'],
      evidence: ['spf', 'dmarc', 'signinlogs', 'inboxrule', 'session', 'asn', 'entra'],
      containment: ['revoke', 'reset', 'disable', 'remove', 'block', 'quarantine'],
      lessons: ['fido', 'conditional access', 'token', 'monitor', 'hunt', 'dmarc'],
    },
    modelOutline:
      'BLUF: Confirmed True Positive AiTM session hijack affecting n.alvarez; escalated to L2 for mailbox impact sweep.\nTimeline (UTC): 09:14Z phishing delivery → 09:16Z proxy capture (198.51.100.44) → 09:20Z replayed Entra ID sign-in (203.0.113.71) → 09:22Z New-InboxRule created.\nScope: Single confirmed account (n.alvarez); external drop domain external-drop.example.\nEvidence: DMARC fail / SPF softfail, ASN mismatch in SigninLogs, Exchange audit New-InboxRule.\nContainment: Revoke refresh tokens, reset password, remove forwarding rule, block indicators.\nFollow-up: Check other recipients of sender domain, tighten Conditional Access / FIDO2 phishing-resistant MFA.',
  },
  {
    id: 'rep-l2-ransom-staging',
    tier: 'L2',
    title: 'L2 Incident Report — Credential Access & Ransomware Staging',
    alignment: 'SAL2 / BTL2 / CDSA incident-reporting standard',
    audience: 'SOC Manager & Incident Commander',
    brief:
      'On host FIN-WS-042, an unsigned installer spawned powershell.exe running an encoded download cradle, read LSASS memory (Sysmon EID 10), then moved laterally via SMB to FILE-SRV-02 where vssadmin delete shadows fired before EDR contained both hosts.',
    evidenceFacts: [
      '14:02Z — FIN-WS-042 executed unsigned installer from %LOCALAPPDATA%\\Temp',
      '14:03Z — powershell.exe contacted 198.51.100.88 over HTTPS',
      '14:07Z — Sysmon EID 10 logged LSASS handle access (0x1010)',
      '14:15Z — SMB lateral logon (EID 4624 Type 3) to FILE-SRV-02 followed by vssadmin shadow deletion',
    ],
    requiredTerms: {
      bluf: ['ransom', 'staging', 'lateral', 'contained', 'high', 'critical', 'true positive'],
      timeline: ['14:02', '14:03', '14:07', '14:15', 'utc', 'z'],
      scope: ['fin-ws-042', 'file-srv-02', '198.51.100.88', 'lsass', 'smb'],
      evidence: ['sysmon', 'eid 10', '4624', 'vssadmin', 'powershell', 'encoded', '0x1010'],
      containment: ['isolate', 'contain', 'rotate', 'krbtgt', 'block', 'password', 'memory'],
      lessons: ['credential guard', 'ppl', 't1003', 't1490', 'detection', 'asr', 'backup'],
    },
    modelOutline:
      'BLUF: Critical True Positive ransomware-staging intrusion across FIN-WS-042 and FILE-SRV-02; both hosts EDR-isolated prior to encryption.\nTimeline (UTC): 14:02Z unsigned execution → 14:03Z encoded PowerShell egress (198.51.100.88) → 14:07Z LSASS access (Sysmon EID 10) → 14:15Z SMB lateral move (EID 4624 Type 3) + vssadmin shadow delete.\nScope: 2 hosts, privileged credentials exposed in LSASS; verify backup immutability.\nEvidence: Process lineage, Sysmon EID 10 0x1010, Windows 4624 Type 3, vssadmin command line.\nContainment: Network-isolate hosts, capture memory, block C2 IP, reset exposed credentials (evaluate krbtgt double reset if DA exposed).\nHardening & Detection: Enforce Credential Guard / LSASS PPL, ASR rules, and alert on T1003.001 + T1490 sequences.',
  },
  {
    id: 'rep-l3-cloud-role-chain',
    tier: 'L3',
    title: 'L3 Executive Brief — Cross-Account Cloud Role Chaining',
    alignment: 'CDSA / BTL2 / Cloud IR executive communication',
    audience: 'CISO, Platform Engineering & Legal',
    brief:
      'An exposed CI runner token allowed sts:AssumeRole into a staging role whose overly broad iam:PassRole let the actor pivot into prod-data-reader, list sensitive S3 buckets, and disable CloudTrail logging before detection triggered via GuardDuty.',
    evidenceFacts: [
      '21:40Z — Foreign IP 203.0.113.19 invoked sts:AssumeRole using CI token from repo ci-tools',
      '21:44Z — iam:PassRole attached staging-to-prod trust policy (escalation pivot)',
      '21:49Z — CloudTrail StopLogging invoked (T1685) from prod-data-reader',
      '21:52Z — 4.2 GB GetObject burst across bucket corp-settlement-archive',
    ],
    requiredTerms: {
      bluf: ['executive', 'bluf', 'cloud', 'exfil', 'breach', 'impact', 'confidence', 'role'],
      timeline: ['21:40', '21:44', '21:49', '21:52', 'utc', 'z'],
      scope: ['ci-tools', 'prod-data-reader', 'corp-settlement-archive', '203.0.113.19', '4.2 gb'],
      evidence: ['assumerole', 'passrole', 'cloudtrail', 'stoplogging', 'getobject', 'guardduty'],
      containment: ['revoke', 'rotate', 're-enable', 'restore', 'deny', 'legal', 'preserve'],
      lessons: ['least privilege', 'scp', 'oidc', 't1685', 'immutable', 'org trail', 'trust policy'],
    },
    modelOutline:
      'BLUF (High Confidence): Cross-account IAM role chaining resulted in 4.2 GB exfiltration from corp-settlement-archive and a 3-minute CloudTrail blind spot. Legal/privacy review recommended.\nTimeline (UTC): 21:40Z AssumeRole (203.0.113.19) → 21:44Z iam:PassRole escalation → 21:49Z StopLogging (T1685) → 21:52Z S3 GetObject burst.\nScope & Impact: CI token, prod-data-reader role, settlement archive bucket; confirm whether PII triggered notification obligations.\nEvidence: CloudTrail IAM + data events, GuardDuty finding, S3 access logs.\nContainment: Revoke role sessions, rotate CI secrets, re-enable CloudTrail, apply explicit Deny SCP, preserve forensic logs.\nPreventive Controls: Replace long-lived CI keys with short-lived OIDC, enforce Organization Trail with SCP denying StopLogging, tighten iam:PassRole resource scoping.',
  },
] as const

const RUBRIC_META: Array<{ id: keyof ReportScenario['requiredTerms']; label: string; weight: number; minHits: number; tip: string }> = [
  { id: 'bluf', label: 'BLUF & Classification', weight: 20, minHits: 2, tip: 'Lead with Bottom Line Up Front: verdict/classification, severity, and requested action.' },
  { id: 'timeline', label: 'UTC Timeline Precision', weight: 20, minHits: 3, tip: 'Anchor key events with exact UTC timestamps (e.g., 09:14Z) in chronological order.' },
  { id: 'scope', label: 'Scope & Blast Radius', weight: 15, minHits: 3, tip: 'Name every confirmed host, account, IP, domain, and bucket touched.' },
  { id: 'evidence', label: 'Evidence & Log Proof', weight: 20, minHits: 3, tip: 'Cite concrete telemetry sources (Sysmon EID, SigninLogs, CloudTrail, SPF/DMARC).' },
  { id: 'containment', label: 'Containment & Escalation', weight: 15, minHits: 2, tip: 'Specify concrete containment actions (isolate, revoke tokens, block, reset, preserve).' },
  { id: 'lessons', label: 'Hardening & Detection Follow-Up', weight: 10, minHits: 2, tip: 'Document preventive controls, ATT&CK techniques, or detection-gap tuning.' },
]

export function gradeIncidentReport(scenarioId: string, draft: string): ReportGrade {
  const scenario = REPORT_SCENARIOS.find((s) => s.id === scenarioId) ?? REPORT_SCENARIOS[0]
  const text = draft.trim()
  const lower = text.toLowerCase()
  const words = text ? text.split(/\s+/).length : 0

  const criteria: RubricCriterionResult[] = RUBRIC_META.map((meta) => {
    const terms = scenario.requiredTerms[meta.id]
    const matched = terms.filter((t) => lower.includes(t.toLowerCase()))
    const ratio = Math.min(1, matched.length / meta.minHits)
    const score = Math.round(meta.weight * ratio)
    const passed = matched.length >= meta.minHits
    return {
      id: meta.id,
      label: meta.label,
      weight: meta.weight,
      score,
      passed,
      matched,
      feedback: passed
        ? `Covered (${matched.length}/${meta.minHits}+ key references cited).`
        : `${meta.tip} Missing references like: ${terms.filter((t) => !matched.includes(t)).slice(0, 3).join(', ')}.`,
    }
  })

  // Penalize trivially short submissions (<40 words) so keyword stuffing can't pass.
  const rawTotal = criteria.reduce((sum, c) => sum + c.score, 0)
  const totalScore = words < 40 ? Math.min(rawTotal, Math.round((words / 40) * 55)) : rawTotal
  const passed = totalScore >= 75 && words >= 40 && criteria.filter((c) => c.passed).length >= 4
  const band: ReportGrade['band'] = totalScore >= 85 && words >= 60 ? 'strong' : totalScore >= 60 ? 'developing' : 'needs-work'

  const suggestions: string[] = []
  if (words < 40) suggestions.push('Expand your report to at least 60–120 words with concise bulleted evidence so a shift lead can act immediately.')
  for (const c of criteria) {
    if (!c.passed) suggestions.push(`${c.label}: ${c.feedback}`)
  }

  return { scenarioId: scenario.id, totalScore, maxScore: 100, passed, band, wordCount: words, criteria, suggestions }
}
