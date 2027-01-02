// ============================================================
// CyberRange SOC — Training Lab domain model (v13)
// Analyst levels, learning modes, scenario selection, decision
// points, skill-based assessment and readiness. Shared by the
// server (compiler / grader / engine) and the Learning Center UI.
// ============================================================

import type { AlertCategory, GroundTruth, Severity } from '@/lib/soc/shared/ids'

/* ---------------- analyst levels ---------------- */

export type AnalystLevel = 'L1' | 'L2' | 'L3'

export interface LevelSpec {
  id: AnalystLevel
  title: string
  role: string
  target: string
  does: string[]            // what the learner actually does at this level
  gradedSkills: SkillId[]   // skills emphasized in assessment
}

/* ---------------- learning modes ---------------- */

export type LearningMode =
  | 'guided'        // step-by-step tasks, hints, explanations
  | 'independent'   // no step guidance — free investigation, graded submission
  | 'shift'         // SOC shift: prioritized queue of mixed TP/FP/benign alerts
  | 'ir'            // incident response exercise on a multi-stage campaign
  | 'hunt'          // threat hunting lab: hypothesis → queries → findings
  | 'detection'     // detection engineering lab: rule review + tuning

export interface ModeSpec {
  id: LearningMode
  name: string
  blurb: string
  levels: AnalystLevel[]        // compatible levels
  recommended: AnalystLevel     // recommended level badge
  icon: string                  // lucide icon hint for the UI
}

/* ---------------- difficulty & length ---------------- */

export type Difficulty = 'foundation' | 'standard' | 'intermediate' | 'advanced' | 'expert'

export interface DifficultySpec {
  id: Difficulty
  name: string
  blurb: string
  noiseAlerts: [number, number]  // extra distractor alerts added to the queue
  hintPenalty: number            // score multiplier per hint used (0 = free)
  decoyRate: number              // 0-1 — probability each decision carries extra decoy options
  summaryMinLen: number          // minimum written-summary length
}

export type ScenarioLength = 'quick' | 'standard' | 'full' | 'extended'

export interface LengthSpec {
  id: ScenarioLength
  name: string
  minutes: string
  decisionCap: number   // max decisions compiled into the scenario
  extraDecisions: number // decisions added beyond the level baseline
}

/* ---------------- skills ---------------- */

export type SkillId =
  | 'classification' | 'evidence' | 'process-tree' | 'logs' | 'pivoting'
  | 'queries' | 'scoping' | 'timeline' | 'intel' | 'containment'
  | 'fp-analysis' | 'detection-tuning' | 'reporting'

export interface SkillSpec {
  id: SkillId
  name: string
  desc: string
}

export const SKILLS: SkillSpec[] = [
  { id: 'classification', name: 'Alert classification', desc: 'TP / FP / Benign-TP disposition with the right reasoning' },
  { id: 'evidence', name: 'Evidence interpretation', desc: 'Picking the artifacts that actually decide the verdict' },
  { id: 'process-tree', name: 'Process-tree analysis', desc: 'Reading lineage, parents and odd children on the endpoint' },
  { id: 'logs', name: 'Log investigation', desc: 'Working raw logs, event IDs and filters' },
  { id: 'pivoting', name: 'Entity pivoting', desc: 'Following accounts, hosts, IPs, hashes across sources' },
  { id: 'queries', name: 'Query writing', desc: 'Choosing and adapting SPL/KQL logic to test a hypothesis' },
  { id: 'scoping', name: 'Incident scoping', desc: 'Enumerating affected assets, accounts and data' },
  { id: 'timeline', name: 'Timeline reconstruction', desc: 'Ordering events into a defensible attack story' },
  { id: 'intel', name: 'Threat-intel evaluation', desc: 'Weighting IOC reputation and campaign context correctly' },
  { id: 'containment', name: 'Containment decisions', desc: 'Proportionate action — no overreach, no paralysis' },
  { id: 'fp-analysis', name: 'False-positive analysis', desc: 'Separating tuning gaps, authorized activity and attacks' },
  { id: 'detection-tuning', name: 'Detection tuning', desc: 'Improving precision without losing coverage' },
  { id: 'reporting', name: 'Incident reporting', desc: 'Evidence-based written conclusions an auditor can follow' },
]

/* ---------------- selection ---------------- */

export interface TrainingSelection {
  level: AnalystLevel
  mode: LearningMode
  categories: string[]   // TrainingCategoryId[], 1+ — scenario seeded from one of them
  difficulty: Difficulty
  length: ScenarioLength
  skills: SkillId[]      // practice objectives (recommendation weighting)
  pathId?: string        // optional training path context
  /* v30 — pin the EXACT scenario (ATT&CK drills / Daily Challenge). Bypasses
   * category picking; must exist in the catalog. Level/mode still shape the
   * compiled script. */
  templateKey?: string
  /* v30 — set by the Daily Challenge launcher: the local date (YYYY-MM-DD)
   * this run counts for. completeScenario() records the DailyRun row. */
  daily?: string
  /* v48 R12 — optional generation seed: the same seed reproduces the same
   * scenario values (hosts, IPs, hashes, noise mix) for replays and bug
   * reports. Timestamps still anchor on the wall clock. */
  seed?: number
  /* v48 R11 — cross-level replay: the analyst deliberately re-runs a scenario
   * from another tier ("remap this scenario to my level"). templateKey pins
   * the exact scenario; the new level reshapes hints, noise and difficulty. */
  crossLevel?: boolean
  /* client-only: launch immediately when navigating into Training Lab rather
   * than landing on the setup form with pre-filled dropdowns. */
  autoStart?: boolean
}

/* ---------------- scenario catalog ---------------- */

export interface ScenarioSpecDTO {
  key: string                 // template key or chain key
  kind: 'single' | 'chain'
  title: string
  brief: string               // analyst-visible brief (no verdict meta)
  categories: string[]
  severity: Severity
  levels: AnalystLevel[]
  modes: LearningMode[]
  lengths: ScenarioLength[]
  objectives: string[]
  skills: SkillId[]
}

/* ---------------- decisions ---------------- */

export type DecisionKind =
  | 'prioritize' | 'classify' | 'evidence-select' | 'entity-pivot'
  | 'related-select' | 'timeline-order' | 'scope-select' | 'query-select'
  | 'containment-select' | 'escalate' | 'summary' | 'hypothesis'
  | 'findings' | 'tune' | 'rule-review' | 'detection-gap'

export interface DecisionOption {
  id: string
  label: string
  detail?: string
}

export interface DecisionFeedback {
  verdict: 'correct' | 'partial' | 'incorrect'
  headline: string
  explanation: string          // the reasoning — wrong answers teach
  evidenceRefs: string[]       // concrete evidence references
  missed: string[]             // what a complete answer would have included
  skillNotes: Array<{ skill: SkillId; note: string }>
  /** v76 — classify decisions graded with a confidence band: how the stated
   *  confidence sat against the outcome (correct verdict + honest confidence
   *  is the goal — not maximum confidence). */
  calibrationNote?: string
}

export interface DecisionDTO {
  id: string
  kind: DecisionKind
  step: number                 // 1-based position in the scenario script
  prompt: string
  context?: string             // method guidance shown under the prompt
  alertId?: string             // the alert this decision concerns
  options?: DecisionOption[]   // pre-shuffled; correct answers NEVER in the DTO
  minSelections?: number
  maxSelections?: number
  minLength?: number           // for written answers
  placeholder?: string
  /** v76 — classify decisions may ask for a confidence band alongside the
   *  verdict. The numbers are the band MIDPOINTS the UI renders (50–95);
   *  grading converts a midpoint to a band via the same edges as the triage
   *  queue. Absent on decisions where confidence adds nothing. */
  confidenceScale?: number[]
  skills: SkillId[]
  points: number
  hints: string[]              // progressive hints (revealed one at a time server-side)
  hintsRevealed?: number
  answered?: boolean
  /** v76 — answeredAt ISO stamp (set server-side on decide()) drives the
   *  per-decision pace stats in the completion report. */
  answeredAt?: string
  verdict?: 'correct' | 'partial' | 'incorrect'   // only set after grading
  earned?: number
  feedback?: DecisionFeedback  // only set after grading
  /** v76 — calibration readout for classify decisions answered with a
   *  confidence band: how the stated confidence compared to the outcome. */
  calibration?: 'well-calibrated' | 'overconfident' | 'underconfident'
}

export interface DecisionDef extends DecisionDTO {
  // server-only grading material — never serialized to the client
  correct?: unknown            // shape depends on kind
  grading?: 'exact' | 'set' | 'order' | 'text' | 'classify' | 'escalate'
  alertGroundTruth?: GroundTruth
  hintPenalty?: number
  /** v76 — server-only: the last submitted answer (for calibration readout
   *  aggregation in completeScenario). Never leaves the server. */
  lastAnswer?: unknown
}

/* ---------------- scenario instance ---------------- */

export interface ScenarioQueueItem {
  alertId: string
  role: 'primary' | 'chain' | 'noise'
}

export interface ScenarioInstance {
  id: string
  /** Account owner for per-user training isolation. */
  userId?: string
  scenarioKey: string
  /* v48 R7 — TEMPLATE_VERSION at generation time: template edits no longer
   * silently change what an old report refers to. */
  templateVersion: string
  selection: TrainingSelection
  startedAt: string
  queue: ScenarioQueueItem[]
  primaryAlertId: string
  decisions: DecisionDef[]
  hintsUsed: number
  status: 'active' | 'completed' | 'abandoned'
  completedAt?: string
}

/* ---------------- assessment ---------------- */

export interface SkillScore { got: number; max: number }

export interface ScenarioReport {
  scenarioKey: string
  title: string
  /* v48 R7 — carried from the instance so the report names the exact
   * template generation it was graded against. */
  templateVersion: string
  selection: TrainingSelection
  score: number
  maxScore: number
  pct: number
  durationSec: number
  skillScores: Partial<Record<SkillId, SkillScore>>
  correctEvidence: string[]
  missedEvidence: string[]
  unsupportedConclusions: string[]
  mistakes: string[]
  strengths: string[]
  nextUp: NextRecommendation[]
  verdictLine: string
  /* v48 R16 — detection-mode only: the benign/FP noise templates whose
   * technique the CURRENT IOA rule pack does not watch (the real gaps),
   * each with the covering rule name when one exists. */
  detectionGaps?: Array<{ title: string; mitreId: string; covered: boolean; ruleName?: string }>
  /* v76 — judgment calibration summary: every classify decision answered
   *  with a confidence band, with the over/under splits. Absent when the
   *  script carried no confidence-graded classifications. */
  calibration?: {
    answered: number            // classify decisions answered with a band
    correctVerdicts: number     // of those, verdicts that matched ground truth
    meanConfidence: number | null
    overconfident: number       // high confidence (≥75) + wrong or partial
    underconfident: number      // low confidence (<75) + correct
    wellCalibrated: number
  }
  /* v76 — decision pace: median seconds per answered decision + the written
   *  report's share of the run. Fast-but-wrong is the anti-pattern the
   *  report now names explicitly. */
  pace?: {
    medianSecPerDecision: number
    totalSec: number
    writtenMinLen: number       // the summary's minimum-length bar
    slowestKind?: string        // the decision kind that took the longest
    fastestWrong?: string       // the fastest incorrect decision kind, if any
  }
}

export interface NextRecommendation {
  label: string
  reason: string
  selection: TrainingSelection
}

/* ---------------- readiness ---------------- */

export interface ReadinessLine {
  label: string
  current: string
  threshold: string
  met: boolean
  detail: string
}

export interface LevelReadiness {
  level: AnalystLevel
  ready: boolean
  lines: ReadinessLine[]
  unlockedBy?: AnalystLevel   // prerequisite level readiness
}

/* ---------------- training paths ---------------- */

export interface TrainingPath {
  id: string
  name: string
  blurb: string
  levels: AnalystLevel[]
  prerequisites: string[]        // path ids
  objectives: string[]
  categories: string[]
  modes: LearningMode[]
  sequence: number               // suggested scenario count to complete the path
}

/* ---------------- history ---------------- */

export interface AttemptSummary {
  id: string
  scenarioKey: string
  title: string
  /* v48 R7 — the template generation this attempt was graded against
   * (absent on pre-v48 rows). */
  templateVersion?: string
  level: AnalystLevel
  mode: LearningMode
  difficulty: string
  score: number
  maxScore: number
  pct: number
  durationSec: number
  hintsUsed: number
  completedAt: string
  weakestSkills: SkillId[]
  strongestSkills: SkillId[]
  /** training path context the attempt was launched with (real path progress) */
  pathId?: string
}

export const LEVELS: LevelSpec[] = [
  {
    id: 'L1',
    title: 'SOC Analyst — Operational Triage',
    role: 'Tier 1 · first human eyes on every alert',
    target: 'Entry-level analysts handling real SOC alert queues',
    does: [
      'Judge severity, confidence and risk on live detections',
      'Read raw event logs, process trees, DNS and network evidence',
      'Pivot on accounts, hosts, IPs and file hashes',
      'Run guided SPL/KQL-inspired queries from templates',
      'Classify true positive / false positive / inconclusive',
      'Scope, escalate with context and write evidence-based triage notes',
    ],
    gradedSkills: ['classification', 'evidence', 'fp-analysis', 'containment', 'reporting'],
  },
  {
    id: 'L2',
    title: 'Incident Investigator — Correlation & Scoping',
    role: 'Tier 2 · answers "what actually happened, how far did it spread"',
    target: 'Analysts moving from triage to investigation',
    does: [
      'Correlate related alerts across multiple telemetry sources',
      'Reconstruct process trees and full attack timelines',
      'Pivot across users, hosts, processes, IPs and hashes unaided',
      'Investigate persistence, privilege escalation, lateral movement, impact',
      'Determine incident scope and recommend containment',
      'Produce evidence-supported incident assessments',
    ],
    gradedSkills: ['pivoting', 'timeline', 'scoping', 'containment', 'reporting'],
  },
  {
    id: 'L3',
    title: 'Senior Analyst — Threat Hunting & Detection Engineering',
    role: 'Tier 3 · hunts what no rule caught, fixes what every rule misses',
    target: 'Senior analysts, threat hunters and detection engineers',
    does: [
      'Develop and test hunting hypotheses independently',
      'Search large historical telemetry with self-written queries',
      'Reconstruct multi-stage attacks across hosts and identities',
      'Validate detection rules against malicious and benign activity',
      'Identify false positives, blind spots and tune correlation logic',
      'Produce senior-level hunt reports and detection recommendations',
    ],
    gradedSkills: ['queries', 'detection-tuning', 'intel', 'timeline', 'reporting'],
  },
]

export const MODES: ModeSpec[] = [
  {
    id: 'guided', name: 'Guided Investigation',
    blurb: 'Step-by-step tasks with contextual hints and explanations — learn the method while doing the work.',
    levels: ['L1', 'L2', 'L3'], recommended: 'L1', icon: 'route',
  },
  {
    id: 'independent', name: 'Independent Investigation',
    blurb: 'No step instructions. You choose which evidence to inspect, document findings and submit a conclusion.',
    levels: ['L1', 'L2', 'L3'], recommended: 'L2', icon: 'compass',
  },
  {
    id: 'shift', name: 'SOC Shift Simulation',
    blurb: 'A live queue of competing alerts — true positives, false positives and noise. Prioritize, triage, escalate, debrief.',
    levels: ['L1', 'L2', 'L3'], recommended: 'L1', icon: 'shift',
  },
  {
    id: 'ir', name: 'Incident Response Exercise',
    blurb: 'One multi-stage incident: correlate the campaign, scope it, contain it and run the response decisions.',
    levels: ['L2', 'L3'], recommended: 'L2', icon: 'siren',
  },
  {
    id: 'hunt', name: 'Threat Hunting Lab',
    blurb: 'Start from a hypothesis or indicator, hunt the telemetry, build the evidence trail — find what no alert caught.',
    levels: ['L2', 'L3'], recommended: 'L3', icon: 'crosshair',
  },
  {
    id: 'detection', name: 'Detection Engineering Lab',
    blurb: 'Inspect a detection rule, test it against benign lookalikes, then tune thresholds and windows for precision.',
    levels: ['L2', 'L3'], recommended: 'L3', icon: 'sliders',
  },
]

export const DIFFICULTIES: DifficultySpec[] = [
  // v134: foundation — the first, guided entry (Academy bridge labs)
  { id: 'foundation', name: 'Foundation', blurb: 'Guided first contact: the bridge lessons and their labs walk every step.', noiseAlerts: [0, 0], hintPenalty: 0, decoyRate: 0, summaryMinLen: 60 },
  { id: 'standard', name: 'Standard', blurb: 'Clear evidence, manageable volume. Learn the method.', noiseAlerts: [0, 1], hintPenalty: 0, decoyRate: 0.15, summaryMinLen: 80 },
  { id: 'intermediate', name: 'Intermediate', blurb: 'Multiple related events, limited ambiguity.', noiseAlerts: [1, 2], hintPenalty: 0.05, decoyRate: 0.35, summaryMinLen: 120 },
  { id: 'advanced', name: 'Advanced', blurb: 'Incomplete evidence, competing hypotheses, cross-source correlation.', noiseAlerts: [2, 3], hintPenalty: 0.1, decoyRate: 0.55, summaryMinLen: 160 },
  { id: 'expert', name: 'Expert', blurb: 'Complex chains, noisy telemetry, benign lookalikes, detection gaps.', noiseAlerts: [3, 5], hintPenalty: 0.15, decoyRate: 0.75, summaryMinLen: 200 },
]

export const LENGTHS: LengthSpec[] = [
  { id: 'quick', name: 'Quick Drill', minutes: '5–10 min', decisionCap: 4, extraDecisions: 0 },
  { id: 'standard', name: 'Standard Investigation', minutes: '15–30 min', decisionCap: 6, extraDecisions: 0 },
  { id: 'full', name: 'Full Incident', minutes: '30–60 min', decisionCap: 8, extraDecisions: 1 },
  { id: 'extended', name: 'Extended Hunt', minutes: '45–90 min', decisionCap: 10, extraDecisions: 2 },
]

export const TRAINING_CATEGORIES: Array<{
  id: string; name: string; blurb: string; systemCategories: AlertCategory[]
  templateKeys: string[]; chainKeys?: string[]; icon: string
}> = [
  {
    id: 'phishing', name: 'Phishing & Email Security', icon: 'mail',
    blurb: 'Malicious attachments, credential-harvesting links, BEC and bulk-mail lookalikes.',
    systemCategories: ['Email Security'],
    templateKeys: ['phishing-attachment', 'phishing-url-click', 'bec', 'email-spoofing', 'marketing-blast', 'phish-campaign'],
    chainKeys: ['phish-to-c2', 'identity-abuse'],
  },
  {
    id: 'malware', name: 'Malware & Endpoint Detection', icon: 'bug',
    blurb: 'Droppers, injected processes, canary-file ransomware — EDR behavioral detections.',
    systemCategories: ['Endpoint Security'],
    templateKeys: ['malware-dropper', 'ransomware', 'suspicious-powershell', 'malware-outbreak', 'file-download-execute', 'av-quarantine', 'smb-worm', 'av-disabled'],
    chainKeys: ['ransomware-kill-chain'],
  },
  {
    id: 'scripting', name: 'Suspicious PowerShell & Scripting', icon: 'terminal',
    blurb: 'Encoded scriptblocks, LOLBins, living-off-the-land execution chains.',
    systemCategories: ['Endpoint Security'],
    templateKeys: ['suspicious-powershell', 'priv-esc', 'lateral-wmi', 'software-update-powershell'],
  },
  {
    id: 'ransomware', name: 'Ransomware & Destructive Activity', icon: 'lock',
    blurb: 'Canary triggers, shadow-copy deletion, mass encryption — the highest-stakes endpoint cases.',
    systemCategories: ['Endpoint Security'],
    templateKeys: ['ransomware', 'impact-mass-encryption', 'impact-shadow-delete', 'log-cleared'],
    chainKeys: ['ransomware-kill-chain'],
  },
  {
    id: 'auth-anomalies', name: 'Authentication Anomalies', icon: 'key-round',
    blurb: 'Impossible travel, MFA fatigue, token abuse and first-time country sign-ins.',
    systemCategories: ['Identity Security'],
    templateKeys: ['impossible-travel', 'mfa-fatigue', 'oauth-abuse', 'cloud-suspicious-login', 'vpn-takeover', 'rd-compromised-account', 'new-hire-anomaly', 'vpn-geo-change', 'saas-oauth-approved'],
    chainKeys: ['cloud-takeover'],
  },
  {
    id: 'bruteforce', name: 'Password Spraying & Brute Force', icon: 'hammer',
    blurb: 'SSH guessing, spray campaigns — and the batch-job lookalikes that waste analyst time.',
    systemCategories: ['Identity Security', 'Network Security'],
    templateKeys: ['ssh-bruteforce', 'password-spray', 'batch-logins', 'recon-tenant-enum', 'impact-account-lockout-wave'],
    chainKeys: ['recon-to-breach'],
  },
  {
    id: 'priv-esc', name: 'Privilege Escalation', icon: 'arrow-up-circle',
    blurb: 'SeDebugPrivilege token manipulation, Kerberoasting, out-of-role privilege use.',
    systemCategories: ['Endpoint Security', 'Identity Security'],
    templateKeys: ['priv-esc', 'kerberoasting', 'insider-privilege', 'privesc-uac-bypass', 'privesc-kernel-exploit', 'privesc-token-theft', 'privesc-sudoers-tamper'],
  },
  {
    id: 'persistence', name: 'Persistence Mechanisms', icon: 'anchor',
    blurb: 'Scheduled tasks, Run keys, rogue admin accounts — hands-on-keyboard fingerprints.',
    systemCategories: ['Persistence'],
    templateKeys: ['persistence-sched-task', 'registry-autorun', 'rogue-account', 'service-install', 'coll-mailbox-rule'],
  },
  {
    id: 'lateral', name: 'Lateral Movement', icon: 'move-horizontal',
    blurb: 'PsExec services, remote WMI, admin-plane hops between servers.',
    systemCategories: ['Endpoint Security'],
    templateKeys: ['lateral-psexec', 'lateral-wmi', 'rdp-unusual-source', 'admin-psexec-legit'],
    chainKeys: ['ransomware-kill-chain', 'recon-to-breach'],
  },
  {
    id: 'dns-network', name: 'Suspicious DNS & Network', icon: 'network',
    blurb: 'DNS tunneling, port sweeps, volumetric floods — and the authorized scanners among them.',
    systemCategories: ['Network Security'],
    templateKeys: ['dns-tunneling', 'port-scan', 'ddos', 'authorized-scan', 'dga-callback', 'nonstd-port', 'disc-lan-port-sweep', 'disc-share-discovery', 'fw-block-flood'],
    chainKeys: ['recon-to-breach'],
  },
  {
    id: 'c2', name: 'Command & Control', icon: 'radio',
    blurb: 'Beaconing with jitter, JA3 fingerprints, malleable C2 profiles.',
    systemCategories: ['Network Security'],
    templateKeys: ['c2-beacon', 'dns-tunneling', 'ti-domain-hit', 'ti-ip-match', 'rd-vps-staging', 'scheduled-egress-lookalike'],
    chainKeys: ['phish-to-c2', 'recon-to-breach', 'ransomware-kill-chain'],
  },
  {
    id: 'exfil', name: 'Data Staging & Exfiltration', icon: 'upload-cloud',
    blurb: 'Bulk egress, cloud uploads, USB staging — and the backup-job lookalikes.',
    systemCategories: ['Data Security'],
    templateKeys: ['data-exfil', 'mass-download', 'insider-usb', 'backup-exfil-lookalike', 'fw-exfil-volume', 'coll-staging-archive'],
    chainKeys: ['insider-departure', 'cloud-key-chain'],
  },
  {
    id: 'cloud', name: 'Cloud Security & Identity', icon: 'cloud',
    blurb: 'Leaked CI keys, public buckets, container escapes, console takeovers.',
    systemCategories: ['Cloud Security'],
    templateKeys: ['cloud-key', 'container-escape', 'public-storage', 'cloud-suspicious-login'],
    chainKeys: ['cloud-key-chain', 'cloud-takeover'],
  },
  {
    id: 'admin', name: 'Suspicious Administrative Activity', icon: 'shield-alert',
    blurb: 'Out-of-band admin accounts, off-hours changes, admin-plane anomalies.',
    systemCategories: ['Identity Security', 'Insider Threat'],
    templateKeys: ['rogue-account', 'insider-privilege', 'batch-logins', 'offhours-admin-session', 'log-gap', 'cryptojacking'],
  },
  {
    id: 'insider', name: 'Insider Threat', icon: 'user-x',
    blurb: 'USB staging, privilege out of role, departing-employee exfiltration.',
    systemCategories: ['Insider Threat', 'Data Security'],
    templateKeys: ['insider-usb', 'insider-privilege', 'data-exfil'],
    chainKeys: ['insider-departure'],
  },
  {
    id: 'vuln-exploit', name: 'Vulnerability Exploitation', icon: 'shield-off',
    blurb: 'SQLi and XSS against public apps, malicious dependencies in the build.',
    systemCategories: ['Web Security', 'Vulnerability'],
    templateKeys: ['sqli', 'xss', 'api-abuse', 'supply-chain', 'pentest', 'devtools-api-testing'],
  },
  {
    id: 'recon', name: 'Reconnaissance & Threat Intel', icon: 'search',
    blurb: 'Pre-attack signals: scanners, range sweeps, brand look-alikes, CT-log namespace mirroring.',
    systemCategories: ['Network Security', 'Web Security', 'Identity Security'],
    templateKeys: ['recon-web-scanning', 'recon-ip-sweep', 'recon-tenant-enum', 'recon-cert-transparency', 'rd-lookalike-domain', 'rd-vps-staging', 'rd-compromised-account', 'rd-loader-tooling'],
    chainKeys: ['recon-to-breach'],
  },
  {
    id: 'discovery', name: 'Discovery & Collection', icon: 'compass',
    blurb: 'Post-access mapping: LAN sweeps, account/LDAP enumeration, share walks, mailbox rules, keylogger artifacts.',
    systemCategories: ['Network Security', 'Endpoint Security', 'Identity Security', 'Email Security'],
    templateKeys: ['disc-lan-port-sweep', 'disc-account-enum', 'disc-ldap-group-enum', 'disc-share-discovery', 'coll-mailbox-rule', 'coll-staging-archive', 'coll-keylogger-artifacts'],
  },
  {
    id: 'impact', name: 'Impact & Sabotage', icon: 'flame',
    blurb: 'Destructive endgame: tool tampering, shadow-copy deletion, lockout waves, database manipulation.',
    systemCategories: ['Endpoint Security', 'Identity Security', 'Data Security'],
    templateKeys: ['impact-shadow-delete', 'impact-security-tools-killed', 'impact-mass-encryption', 'impact-account-lockout-wave', 'impact-db-manipulation', 'log-cleared'],
    chainKeys: ['ransomware-kill-chain'],
  },
  {
    id: 'lotl', name: 'Living-off-the-Land', icon: 'land-plot',
    blurb: 'Native admin tooling abused: PowerShell, WMI, PsExec, rundll32.',
    systemCategories: ['Endpoint Security'],
    templateKeys: ['suspicious-powershell', 'lateral-wmi', 'lateral-psexec', 'priv-esc'],
  },
  {
    id: 'multi-stage', name: 'Multi-Stage Attack Campaigns', icon: 'git-branch',
    blurb: 'Full intrusion chains: recon → access → execution → C2 → impact.',
    systemCategories: ['Network Security', 'Endpoint Security', 'Email Security'],
    templateKeys: ['phishing-url-click', 'malware-dropper', 'c2-beacon'],
    chainKeys: ['recon-to-breach', 'phish-to-c2', 'ransomware-kill-chain', 'cloud-takeover', 'identity-abuse', 'cloud-key-chain', 'insider-departure'],
  },
  {
    // v120: the taxonomy grew to 23 — detection engineering and hunt
    // findings got their own investigation types so tiered-pattern keys
    // like the hunt-unicorn compound resolve instead of falling back.
    id: 'detection-engineering', name: 'Detection Engineering', icon: 'radar',
    blurb: 'Rule tuning, telemetry gaps, coverage and false-positive reduction.',
    systemCategories: ['Vulnerability'],
    templateKeys: [],
  },
  {
    id: 'hunt-finding', name: 'Hunt Findings', icon: 'search-code',
    blurb: 'Proactive threat-hunt discoveries: compounds, artifacts and anomalies.',
    systemCategories: ['Vulnerability'],
    templateKeys: ['p3-hunt-unicorn-compound', 'p3-apt-timezone-artifact'],
  },
]

export const TRAINING_PATHS: TrainingPath[] = [
  {
    id: 'foundations', name: 'SOC Analyst Foundations',
    blurb: 'The L1 core: triage method, classification judgment, escalation discipline and documentation.',
    levels: ['L1'], prerequisites: [],
    objectives: ['Run the five-question triage method on any alert', 'Classify TP/FP/BTP with evidence', 'Escalate with context'],
    categories: ['phishing', 'bruteforce', 'auth-anomalies', 'dns-network'], modes: ['guided', 'independent', 'shift'], sequence: 6,
  },
  {
    id: 'edr', name: 'Endpoint Detection & Response',
    blurb: 'Process trees, droppers, persistence and EDR containment — read an endpoint like an incident responder.',
    levels: ['L1', 'L2'], prerequisites: ['foundations'],
    objectives: ['Read process lineage', 'Identify persistence', 'Choose proportionate containment'],
    categories: ['malware', 'persistence', 'scripting', 'lotl'], modes: ['guided', 'independent'], sequence: 5,
  },
  {
    id: 'siem', name: 'SIEM Investigation & Querying',
    blurb: 'Think in SPL/KQL: pivot queries, field extraction and hunting workflows inside the SIEM.',
    levels: ['L1', 'L2', 'L3'], prerequisites: ['foundations'],
    objectives: ['Write pivot queries', 'Choose the right query per hypothesis', 'Interpret result patterns'],
    categories: ['dns-network', 'bruteforce', 'c2'], modes: ['guided', 'hunt'], sequence: 5,
  },
  {
    id: 'identity', name: 'Identity & Authentication Security',
    blurb: 'Spray, fatigue, token abuse and OAuth grants — defend the identity plane.',
    levels: ['L1', 'L2'], prerequisites: ['foundations'],
    objectives: ['Detect spray vs brute force patterns', 'Judge MFA fatigue sequences', 'Scope identity compromise'],
    categories: ['auth-anomalies', 'bruteforce', 'priv-esc', 'admin'], modes: ['guided', 'independent', 'ir'], sequence: 5,
  },
  {
    id: 'network', name: 'Network Threat Detection',
    blurb: 'Beaconing, tunneling, floods and scans — separate adversary traffic from authorized scanners.',
    levels: ['L1', 'L2'], prerequisites: ['foundations'],
    objectives: ['Recognize C2 timing patterns', 'Analyze DNS anomalies', 'Disposition scanner traffic correctly'],
    categories: ['dns-network', 'c2'], modes: ['guided', 'independent', 'detection'], sequence: 5,
  },
  {
    id: 'ransomware-path', name: 'Malware & Ransomware Investigation',
    blurb: 'From dropper to encryption: kill-chain investigation, impact scoping and recovery decisions.',
    levels: ['L2', 'L3'], prerequisites: ['edr'],
    objectives: ['Trace the full kill chain', 'Scope encrypted assets', 'Sequence containment and recovery'],
    categories: ['ransomware', 'malware', 'lateral'], modes: ['ir', 'independent'], sequence: 4,
  },
  {
    id: 'ir-path', name: 'Incident Response & Recovery',
    blurb: 'NIST lifecycle under pressure: correlate campaigns, scope, contain, eradicate, recover, review.',
    levels: ['L2', 'L3'], prerequisites: ['foundations', 'edr'],
    objectives: ['Correlate multi-alert campaigns', 'Scope incidents completely', 'Justify containment sequencing'],
    categories: ['multi-stage', 'ransomware', 'exfil', 'cloud'], modes: ['ir'], sequence: 4,
  },
  {
    id: 'hunting', name: 'Threat Hunting',
    blurb: 'Hypothesis-driven hunting: query the past for what no alert caught, and document the trail.',
    levels: ['L2', 'L3'], prerequisites: ['siem'],
    objectives: ['Form testable hypotheses', 'Select discriminating queries', 'Build an evidence trail from raw telemetry'],
    categories: ['c2', 'persistence', 'lotl', 'exfil'], modes: ['hunt'], sequence: 4,
  },
  {
    id: 'detection-eng', name: 'Detection Engineering',
    blurb: 'Rule review, benign lookalikes, threshold tuning and coverage mapping — make detections precise.',
    levels: ['L3'], prerequisites: ['hunting'],
    objectives: ['Test rules against benign activity', 'Tune without coverage loss', 'Document detection gaps'],
    categories: ['bruteforce', 'dns-network', 'phishing', 'scripting'], modes: ['detection'], sequence: 4,
  },
  {
    id: 'advanced-ir', name: 'Advanced Multi-Stage Incident Investigation',
    blurb: 'Capstone: full intrusion chains across identities, endpoints and cloud at expert difficulty.',
    levels: ['L3'], prerequisites: ['ir-path', 'hunting'],
    objectives: ['Reconstruct end-to-end attacks', 'Separate observed from inferred stages', 'Produce senior-level assessments'],
    categories: ['multi-stage'], modes: ['ir', 'hunt'], sequence: 4,
  },
]

/* ---------------- helpers shared by UI + server ---------------- */

export function modeSpec(id: LearningMode): ModeSpec {
  return MODES.find((m) => m.id === id) ?? MODES[0]
}
export function difficultySpec(id: Difficulty): DifficultySpec {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[0]
}
export function lengthSpec(id: ScenarioLength): LengthSpec {
  return LENGTHS.find((l) => l.id === id) ?? LENGTHS[1]
}
export function categorySpec(id: string) {
  return TRAINING_CATEGORIES.find((c) => c.id === id) ?? TRAINING_CATEGORIES[0]
}
export function pathSpec(id: string): TrainingPath | undefined {
  return TRAINING_PATHS.find((p) => p.id === id)
}
export function skillName(id: SkillId): string {
  return SKILLS.find((s) => s.id === id)?.name ?? id
}

export const DECISION_POINTS_MAX: Record<DecisionKind, number> = {
  classify: 20, 'evidence-select': 15, 'entity-pivot': 10, 'related-select': 15,
  'timeline-order': 10, 'scope-select': 15, 'query-select': 10,
  'containment-select': 15, escalate: 10, summary: 20, prioritize: 10,
  hypothesis: 10, findings: 15, tune: 15, 'rule-review': 10, 'detection-gap': 10,
}
