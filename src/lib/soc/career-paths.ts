// ============================================================
// CyberRange SOC — Career Roadmaps (v22)
// The forward-looking half of the Career view: where an analyst
// GOES next, not just what they have done. Nine role tracks —
// the Tier 1→2→3 core ladder plus six specialist/leadership
// destinations — each with requirements measured from REAL
// platform activity (triage accuracy, graded scenarios, hunts,
// incidents, exams). No invented salaries, no fake titles:
// every requirement maps to an action this platform can grade.
// ============================================================

export interface CareerReq {
  id: string
  label: string
  /** key into the CareerMetricBag computed by the Career view */
  metric: keyof CareerMetricBag
  target: number
  unit?: string
  /** how the platform gets you there — names the actual feature */
  how: string
}

export interface CareerTrack {
  id: string
  name: string
  family: 'core' | 'specialist' | 'leadership'
  order: number
  /** one-line role pitch shown on the card */
  pitch: string
  /** what the job actually is, day to day */
  reality: string
  /** what this track leads to */
  leadsTo: string[]
  /** platform tracks/paths that train for this role */
  trainWith: string[]
  reqs: CareerReq[]
}

/** every number the req evaluator needs — all real, all platform-observed */
export interface CareerMetricBag {
  xp: number
  triages: number
  correctTriages: number
  accuracy: number            // 0..100
  bestStreak: number
  escalations: number
  incidentsClosed: number
  playbooksUsed: number
  shifts: number
  lessons: number
  certs: number
  achievements: number
  scenarios: number           // graded scenarios completed
  scenariosL1: number
  scenariosL2: number
  scenariosL3: number
  irAttempts: number          // incident-response mode attempts
  huntAttempts: number        // hunt-mode scenario attempts
  detectionAttempts: number   // detection-engineering mode attempts
  avgPct: number              // graded scenario average
  huntsClosed: number         // threat hunts with a filed report
  huntTp: number              // hunts closed as TRUE POSITIVE
  huntGap: number             // hunts closed as DETECTION GAP
  chainsSeen: number          // distinct campaign chains worked
  ctiCert: number             // 0/1 CTI-401 certification passed
  cloudCert: number           // 0/1 CLOUD-401 certification passed
  l2Ready: boolean
  l3Ready: boolean
}

export const CAREER_TRACKS: CareerTrack[] = [
  // ---------------- core ladder ----------------
  {
    id: 'soc-l1',
    name: 'SOC Analyst — Tier 1',
    family: 'core',
    order: 1,
    pitch: 'First human eyes on every alert: judge, classify, escalate.',
    reality:
      'You work the queue. Each alert gets the five-question treatment — what fired, is it expected, what else touched this host, is it malicious, what next. Most days are false positives and benign true-positives; the skill is proving the negative fast and never sitting on a real one. Documentation discipline is what separates a promotion from a plateau.',
    leadsTo: ['soc-l2', 'cloud-soc'],
    trainWith: ['foundations', 'edr', 'network'],
    reqs: [
      { id: 'volume', label: 'Alerts triaged', metric: 'triages', target: 25, unit: 'alerts', how: 'Triage the live queue — the engine streams continuously at any intensity.' },
      { id: 'acc', label: 'Classification accuracy', metric: 'accuracy', target: 70, unit: '%', how: 'Verify every claim against raw evidence in the Triage workspace before deciding.' },
      { id: 'escal', label: 'Judgment escalations', metric: 'escalations', target: 3, unit: 'cases', how: 'Escalate true positives with context — the graded handoff rewards the why, not the alarm.' },
      { id: 'lessons', label: 'Academy lessons', metric: 'lessons', target: 6, unit: 'lessons', how: 'Investigation School + the Academy L1 module teach the method behind the queue.' },
      { id: 'scen', label: 'Graded scenarios', metric: 'scenariosL1', target: 3, unit: 'runs', how: 'Training Lab → L1 Guided Investigation on the Foundations path.' },
    ],
  },
  {
    id: 'soc-l2',
    name: 'Incident Investigator — Tier 2',
    family: 'core',
    order: 2,
    pitch: 'Answers "what actually happened and how far did it spread".',
    reality:
      'Escalations land on your desk with partial context. You rebuild the attack: process trees, timelines, related alerts across identity, endpoint and network telemetry. You scope the incident — every affected account, host and folder — and you own the containment recommendation. You are the analyst the L1 queue hopes is on shift.',
    leadsTo: ['soc-l3', 'dfir', 'cti'],
    trainWith: ['identity', 'siem', 'ransomware-path', 'ir-path'],
    reqs: [
      { id: 'inc', label: 'Incidents driven to closure', metric: 'incidentsClosed', target: 2, unit: 'incidents', how: 'Open an incident from a confirmed TP and command it through the NIST 800-61 lifecycle.' },
      { id: 'scenL2', label: 'L2 graded scenarios', metric: 'scenariosL2', target: 3, unit: 'runs', how: 'Training Lab → L2 Independent Investigation; IR Exercise mode for correlation practice.' },
      { id: 'scen', label: 'Total graded scenarios', metric: 'scenarios', target: 6, unit: 'runs', how: 'Breadth matters: cover phishing, identity, malware and network categories.' },
      { id: 'ir', label: 'IR exercise attempts', metric: 'irAttempts', target: 1, unit: 'run', how: 'IR Exercise mode = one multi-stage incident end to end.' },
      { id: 'acc', label: 'Sustained accuracy', metric: 'accuracy', target: 75, unit: '%', how: 'L2 grading gets stricter — correlation decisions punish guessing.' },
    ],
  },
  {
    id: 'soc-l3',
    name: 'Senior Analyst — Tier 3',
    family: 'core',
    order: 3,
    pitch: 'Hunts what no rule caught; fixes what every rule misses.',
    reality:
      'Two jobs in one. As a hunter you form hypotheses the alert rules never encoded and go prove or disprove them against historical telemetry. As a detection engineer you take every hunt outcome — especially the gaps — and turn it into tuned, tested logic. You write the reports leadership quotes and the rules the L1 queue lives on.',
    leadsTo: ['threat-hunter', 'detection-engineer', 'soc-mgr'],
    trainWith: ['hunting', 'detection-eng', 'advanced-ir'],
    reqs: [
      { id: 'scenL3', label: 'L3 graded scenarios', metric: 'scenariosL3', target: 3, unit: 'runs', how: 'Training Lab → L3 with Hunting Lab / Detection Engineering modes.' },
      { id: 'hunts', label: 'Threat hunts closed', metric: 'huntsClosed', target: 2, unit: 'reports', how: 'Threat Hunt view → pick a hypothesis, work the query plan, file the report.' },
      { id: 'avg', label: 'Graded average', metric: 'avgPct', target: 70, unit: '%', how: 'Quality bar: expert-difficulty scenarios reward precision over volume.' },
      { id: 'l2', label: 'L2 readiness', metric: 'l2Ready', target: 1, unit: 'check', how: 'Competency thresholds for L2 must be green — Tier 3 assumes Tier 2 craft.' },
    ],
  },

  // ---------------- specialist tracks ----------------
  {
    id: 'threat-hunter',
    name: 'Threat Hunter',
    family: 'specialist',
    order: 4,
    pitch: 'Lives in the hypothesis → query → triage loop; writes tomorrow\'s detections.',
    reality:
      'You are measured on what you find that no alert caught. Intel-driven, TTP-driven and anomaly-driven hunts rotate on a cadence; every hunt ends in a documented outcome — TP, benign-proven baseline, or a detection gap handed to engineering. TaHiTI and PEAK are your working methods, not slide-ware.',
    leadsTo: ['detection-engineer', 'cti'],
    trainWith: ['hunting', 'advanced-ir'],
    reqs: [
      { id: 'hunts', label: 'Hunt reports filed', metric: 'huntsClosed', target: 3, unit: 'reports', how: 'Different hypothesis kinds count separately — intel, TTP, anomaly, data-source driven.' },
      { id: 'htp', label: 'TRUE POSITIVE hunts', metric: 'huntTp', target: 1, unit: 'report', how: 'Escalate the strongest suspicious finding; a TP hunt proves the method found evil.' },
      { id: 'hscen', label: 'Hunt-mode scenarios', metric: 'huntAttempts', target: 2, unit: 'runs', how: 'Training Lab → Threat Hunting Lab mode, L2/L3 difficulty.' },
      { id: 'l3', label: 'L3 readiness', metric: 'l3Ready', target: 1, unit: 'check', how: 'Hunting assumes senior query craft — the readiness panel tracks the criteria.' },
    ],
  },
  {
    id: 'detection-engineer',
    name: 'Detection Engineer',
    family: 'specialist',
    order: 5,
    pitch: 'Turns hunt gaps and TTPs into precise, tuned detection logic.',
    reality:
      'Your products are rules. You review every new detection against benign lookalikes before it ships, tune thresholds without losing coverage, and map everything to ATT&CK so the coverage matrix is honest. The IOA rule pack and the hunt-gap loop are your daily bench.',
    leadsTo: ['soc-mgr'],
    trainWith: ['detection-eng', 'siem'],
    reqs: [
      { id: 'det', label: 'Detection-engineering scenarios', metric: 'detectionAttempts', target: 2, unit: 'runs', how: 'Detection Engineering Lab mode: rule review, benign lookalikes, threshold tuning.' },
      { id: 'gap', label: 'Detection gaps documented', metric: 'huntGap', target: 1, unit: 'gap', how: 'Close a hunt as GAP FOUND and hand it to the IOA pack — the loop detection engineering runs on.' },
      { id: 'avg', label: 'Graded average', metric: 'avgPct', target: 70, unit: '%', how: 'Tuning precision is graded — sloppy rules fail the benign-lookalike checks.' },
      { id: 'l2', label: 'L2 readiness', metric: 'l2Ready', target: 1, unit: 'check', how: 'You cannot tune what you cannot investigate — L2 criteria first.' },
    ],
  },
  {
    id: 'dfir',
    name: 'DFIR / Incident Responder',
    family: 'specialist',
    order: 6,
    pitch: 'Breaches are your onboarding: forensics, containment, recovery.',
    reality:
      'You get called when the incident is real and the clock is ugly. Root-cause analysis on compromised endpoints, timeline reconstruction across a week of telemetry, containment that balances damage against business harm, and the after-action report that makes the next incident smaller. Ransomware and business-email-compromise are your recurring villains.',
    leadsTo: ['soc-mgr'],
    trainWith: ['ir-path', 'ransomware-path', 'advanced-ir'],
    reqs: [
      { id: 'inc', label: 'Incidents closed', metric: 'incidentsClosed', target: 3, unit: 'incidents', how: 'Incidents view — full lifecycle: identify → contain → eradicate → recover → lessons.' },
      { id: 'ir', label: 'IR exercise attempts', metric: 'irAttempts', target: 2, unit: 'runs', how: 'IR Exercise mode at L2/L3 — full multi-stage campaigns under time pressure.' },
      { id: 'chains', label: 'Attack chains worked', metric: 'chainsSeen', target: 3, unit: 'chains', how: 'Campaign chains (phish→C2, ransomware kill-chain, cloud takeover) streamed by the engine.' },
      { id: 'acc', label: 'Accuracy under load', metric: 'accuracy', target: 75, unit: '%', how: 'STORM intensity triage keeps the pressure honest.' },
    ],
  },
  {
    id: 'cti',
    name: 'Cyber Threat Intelligence Analyst',
    family: 'specialist',
    order: 7,
    pitch: 'Knows the adversary: campaigns, TTPs, attribution and warning.',
    reality:
      'You read what others skim: malware reports, actor trackers, diamond-model decompositions. You turn intelligence into detections the SOC can run and briefs leadership can act on. F3EAD is your heartbeat — find the indicator, fix the detection, exploit the pivot, analyze the campaign, disseminate before it ages out.',
    leadsTo: ['soc-mgr'],
    trainWith: ['hunting', 'detection-eng'],
    reqs: [
      { id: 'cti', label: 'CTI-401 certification', metric: 'ctiCert', target: 1, unit: 'pass', how: 'Academy Exam Center → CTI track exam (threat-intel cycle, diamond model, F3EAD).' },
      { id: 'lessons', label: 'Academy lessons', metric: 'lessons', target: 12, unit: 'lessons', how: 'The CTI curriculum module plus the detection courses that consume your intel.' },
      { id: 'hunts', label: 'Hunt reports filed', metric: 'huntsClosed', target: 1, unit: 'report', how: 'Intel-driven hypotheses in the Threat Hunt view are CTI fieldwork.' },
      { id: 'scen', label: 'Graded scenarios', metric: 'scenarios', target: 5, unit: 'runs', how: 'Breadth across categories — intel analysts must speak every telemetry dialect.' },
    ],
  },
  {
    id: 'cloud-soc',
    name: 'Cloud Security Analyst',
    family: 'specialist',
    order: 8,
    pitch: 'Identity tokens, CI keys, buckets and containers — the new estate.',
    reality:
      'The perimeter moved into the control plane. You investigate impossible-travel sign-ins, OAuth consent abuse, leaked CI keys, public buckets and container escapes. Classic endpoint craft still matters, but the cloud incidents that end careers start with a token, not a Trojan.',
    leadsTo: ['soc-l2', 'detection-engineer'],
    trainWith: ['identity', 'siem'],
    reqs: [
      { id: 'cloud', label: 'CLOUD-401 certification', metric: 'cloudCert', target: 1, unit: 'pass', how: 'Academy Exam Center → Cloud Security exam (OAuth, CI keys, tenant admin scopes).' },
      { id: 'scen', label: 'Graded scenarios', metric: 'scenarios', target: 4, unit: 'runs', how: 'Select Cloud Security + Authentication Anomalies categories in the Training Lab.' },
      { id: 'triages', label: 'Alerts triaged', metric: 'triages', target: 20, unit: 'alerts', how: 'Cloud detections stream in the live queue — identity plane volume builds pattern recognition.' },
    ],
  },
  {
    id: 'soc-mgr',
    name: 'SOC Manager / Team Lead',
    family: 'leadership',
    order: 9,
    pitch: 'Owns the process: coverage, metrics, people and the escalations nobody wants.',
    reality:
      'You stop being the best investigator in the room and start making everyone else better. Shift rosters, metrics that matter (MTTD/MTTR/coverage), escalation policy, stakeholder briefings, and the after-action culture that turns incidents into improvements. Every technical track feeds this one — credibility is a prerequisite.',
    leadsTo: [],
    trainWith: ['ir-path', 'advanced-ir'],
    reqs: [
      { id: 'certs', label: 'Certifications earned', metric: 'certs', target: 3, unit: 'exams', how: 'SOC-101 + two advanced certifications — a manager who cannot pass the floor exams cannot defend the budget.' },
      { id: 'shifts', label: 'Shift simulations', metric: 'shifts', target: 3, unit: 'shifts', how: 'SOC Shift Simulation mode — queue prioritization is the job in miniature.' },
      { id: 'l3', label: 'L3 readiness', metric: 'l3Ready', target: 1, unit: 'check', how: 'Technical credibility: senior competency criteria green.' },
      { id: 'inc', label: 'Incidents closed', metric: 'incidentsClosed', target: 2, unit: 'incidents', how: 'You will be signing off on these decisions — make them first.' },
      { id: 'avg', label: 'Graded average', metric: 'avgPct', target: 70, unit: '%', how: 'Consistency across scenarios reads as operational maturity.' },
    ],
  },
  // ---------------- v26 — two specialist tracks the platform already grades ----
  {
    id: 'vuln-mgmt',
    name: 'Vulnerability Management Analyst',
    family: 'specialist',
    order: 10,
    pitch: 'Owns the risk ledger: scan, prioritize, chase remediation, prove the fix.',
    reality:
      'You live in the Vuln Management workspace: new findings from every scan, a backlog that never hits zero, and stakeholders who want their exception yesterday. The craft is prioritization — CVSS base scores, EPSS exploitation probability, KEV listings and asset criticality turned into an order of work — then verification scans that prove the fix instead of trusting the ticket.',
    leadsTo: ['detection-engineer', 'soc-mgr'],
    trainWith: ['siem', 'detection-eng'],
    reqs: [
      { id: 'scen', label: 'Graded scenarios', metric: 'scenarios', target: 5, unit: 'runs', how: 'Vulnerability Exploitation + Reconnaissance categories in the Training Lab — exploit telemetry context.' },
      { id: 'acc', label: 'Classification accuracy', metric: 'accuracy', target: 70, unit: '%', how: 'Evidence-first triage is the same muscle VM risk scoring runs on.' },
      { id: 'lessons', label: 'Academy lessons', metric: 'lessons', target: 8, unit: 'lessons', how: 'SOC-201 CVSS/EPSS/KEV lessons plus the DET-401 telemetry foundations.' },
      { id: 'certs', label: 'Certifications earned', metric: 'certs', target: 2, unit: 'exams', how: 'SOC-101 + one advanced certification — credibility with system owners.' },
    ],
  },
  {
    id: 'malware-analyst',
    name: 'Malware Analyst',
    family: 'specialist',
    order: 11,
    pitch: 'Detonates, dissects and fingerprints the samples the queue catches.',
    reality:
      'Every dropper the EDR catches lands on your bench: sandbox process trees, dropped-file hashes, registry persistence and C2 traffic turned into IOC packages the whole estate can block on. You feed detection engineering (YARA/Sigma signatures) and threat intel (campaign clustering) — the SOC never wonders what a sample did again.',
    leadsTo: ['detection-engineer', 'cti'],
    trainWith: ['edr', 'detection-eng'],
    reqs: [
      { id: 'scenL2', label: 'L2 graded scenarios', metric: 'scenariosL2', target: 3, unit: 'runs', how: 'Malware & Endpoint Detection category at L2 — process-tree and detonation evidence.' },
      { id: 'det', label: 'Detection-engineering scenarios', metric: 'detectionAttempts', target: 1, unit: 'run', how: 'Detection Engineering Lab — turn sample behavior into signature logic.' },
      { id: 'triages', label: 'Alerts triaged', metric: 'triages', target: 20, unit: 'alerts', how: 'Endpoint detections stream continuously — bench volume builds artifact fluency.' },
      { id: 'lessons', label: 'Academy lessons', metric: 'lessons', target: 10, unit: 'lessons', how: 'SOC-201 Malware Triage module plus DET-401 YARA and efficacy testing.' },
    ],
  },
]

export const CISO_NOTE =
  'Beyond SOC Manager the ladder branches to CISO, detection architect and incident-commander tracks — all of them are built on the same evidence-first discipline this platform grades. Master the tracks above and the interviews take care of themselves.'

/* ================= v23 — staged progression + track curriculum ============
 * Two upgrades driven by the "career paths need more" review:
 *
 * 1. STAGES — every track's requirements split into two readable stages:
 *    Stage 1 · Qualify (the craft the role is hired for) and
 *    Stage 2 · Prove (evidence under pressure — the promotion file).
 *    Keyed by `${trackId}:${reqId}`; unlisted reqs are Stage 1, so old
 *    persisted state and future tracks keep working untouched.
 *
 * 2. TRACK CURRICULUM — every track now names the REAL platform courses
 *    that train it: academy modules (soc101-m1 … cti401-m3), certification
 *    exams (easy/medium/hard/cloud/det/cti) and Training Lab paths
 *    (foundations … advanced-ir). All refs are verified ids — the Career
 *    view renders them as clickable chips that jump to the right view.
 * ------------------------------------------------------------------------ */

const REQ_STAGE: Record<string, 1 | 2> = {
  'soc-l1:escal': 2, 'soc-l1:scen': 2,
  'soc-l2:scen': 2, 'soc-l2:ir': 2, 'soc-l2:acc': 2,
  'soc-l3:hunts': 2, 'soc-l3:avg': 2,
  'threat-hunter:hunts': 2, 'threat-hunter:htp': 2,
  'detection-engineer:gap': 2, 'detection-engineer:avg': 2,
  'dfir:chains': 2, 'dfir:acc': 2,
  'cti:hunts': 2, 'cti:scen': 2,
  'cloud-soc:scen': 2,
  'soc-mgr:inc': 2, 'soc-mgr:avg': 2,
}

export function reqStage(trackId: string, reqId: string): 1 | 2 {
  return REQ_STAGE[`${trackId}:${reqId}`] ?? 1
}

export const STAGE_META: Record<1 | 2, { label: string; blurb: string }> = {
  1: { label: 'Stage 1 · Qualify', blurb: 'The craft this role is hired for — build it here first.' },
  2: { label: 'Stage 2 · Prove', blurb: 'Evidence under pressure — the line on the promotion file.' },
}

export interface CareerCourseRef {
  /** academy module id · exam id · training path id — all verified real */
  ref: string
  kind: 'module' | 'exam' | 'lab'
  label: string
  note: string
}

const COURSES: Record<string, CareerCourseRef[]> = {
  'soc-l1': [
    { ref: 'soc101-m5', kind: 'module', label: 'SOC-101 · Alert Triage and Investigation', note: 'The five-question triage workflow this queue runs on.' },
    { ref: 'soc101-m4', kind: 'module', label: 'SOC-101 · SIEM, EDR, and Security Telemetry', note: 'Know the sensors that generate every alert you judge.' },
    { ref: 'soc101-m6', kind: 'module', label: 'SOC-101 · Phishing and Common Attack Indicators', note: 'Pattern library for the phishing you will see daily.' },
    { ref: 'soc101-m8', kind: 'module', label: 'SOC-101 · Cyber Kill Chain Fundamentals', note: 'Place every alert on the chain before you classify it.' },
    { ref: 'easy', kind: 'exam', label: 'SOC-101 · SOC Foundations Certification', note: 'The L1 gate exam — 220 questions incl. investigation cases, 154 to pass.' },
    { ref: 'foundations', kind: 'lab', label: 'Lab · SOC Analyst Foundations', note: 'Guided L1 scenarios on the Foundations path.' },
  ],
  'soc-l2': [
    { ref: 'soc201-m1', kind: 'module', label: 'SOC-201 · Investigation Methodology', note: 'Structured investigation: scope, timeline, correlation.' },
    { ref: 'soc201-m6', kind: 'module', label: 'SOC-201 · Endpoint and Network Correlation', note: 'Stitch process trees to flow records — the L2 core skill.' },
    { ref: 'soc201-m7', kind: 'module', label: 'SOC-201 · Malware Triage', note: 'Detonation artifacts, process trees, IOC extraction.' },
    { ref: 'soc201-m9', kind: 'module', label: 'SOC-201 · Incident Scope and Response', note: 'Declare, scope and command an incident end to end.' },
    { ref: 'medium', kind: 'exam', label: 'SOC-201 · SOC Investigator Certification', note: 'The L2 certification — 225 questions incl. investigation cases.' },
    { ref: 'ir-path', kind: 'lab', label: 'Lab · Incident Response Path', note: 'Multi-stage IR exercises at L2 difficulty.' },
  ],
  'soc-l3': [
    { ref: 'soc301-m1', kind: 'module', label: 'SOC-301 · Advanced Incident Analysis', note: 'Senior-level analysis: competing hypotheses, deep evidence.' },
    { ref: 'soc301-m2', kind: 'module', label: 'SOC-301 · Threat Intelligence and Hypotheses', note: 'Turn intel into testable hunting hypotheses.' },
    { ref: 'soc301-m3', kind: 'module', label: 'SOC-301 · Threat Hunting Methodology', note: 'TaHiTI/PEAK structure behind the Threat Hunt view.' },
    { ref: 'soc301-m7', kind: 'module', label: 'SOC-301 · SPL and KQL', note: 'Query craft — the workbench language of the hunt.' },
    { ref: 'hard', kind: 'exam', label: 'SOC-301 · SOC Specialist Certification', note: 'The L3 capstone — lab-grade examination.' },
    { ref: 'hunting', kind: 'lab', label: 'Lab · Threat Hunting Path', note: 'Hunt-mode scenarios at expert difficulty.' },
  ],
  'threat-hunter': [
    { ref: 'soc301-m2', kind: 'module', label: 'SOC-301 · Threat Intelligence and Hypotheses', note: 'Intel-driven entry points — the TaHiTI Target step.' },
    { ref: 'soc301-m3', kind: 'module', label: 'SOC-301 · Threat Hunting Methodology', note: 'The full hunting loop this role runs daily.' },
    { ref: 'soc301-m4', kind: 'module', label: 'SOC-301 · Advanced Endpoint Hunting and Forensics', note: 'Endpoint telemetry deep-reads for host-based hunts.' },
    { ref: 'soc301-m6', kind: 'module', label: 'SOC-301 · Network and C2 Hunting', note: 'Beaconing, periodicity and rare-destination analytics.' },
    { ref: 'hard', kind: 'exam', label: 'SOC-301 · SOC Specialist Certification', note: 'Senior credential backing the hunter title.' },
    { ref: 'hunting', kind: 'lab', label: 'Lab · Threat Hunting Path', note: 'Scored hunt-mode scenario reps.' },
  ],
  'detection-engineer': [
    { ref: 'det401-m1', kind: 'module', label: 'DET-401 · Lifecycle and Telemetry Foundations', note: 'Detection-as-code lifecycle and data source mapping.' },
    { ref: 'det401-m2', kind: 'module', label: 'DET-401 · Sigma Authoring and Detection-as-Code', note: 'Write portable Sigma rules — the gap-handoff format.' },
    { ref: 'det401-m3', kind: 'module', label: 'DET-401 · YARA and Efficacy Testing', note: 'Test rules against benign lookalikes before they ship.' },
    { ref: 'det401-m4', kind: 'module', label: 'DET-401 · Tuning Discipline and Intel-Driven Content', note: 'Tune without losing coverage — the FP/TP tradeoff.' },
    { ref: 'soc301-m9', kind: 'module', label: 'SOC-301 · Detection Tuning and Coverage', note: 'ATT&CK coverage mapping for the honest matrix.' },
    { ref: 'det', kind: 'exam', label: 'DET-401 · Detection Engineering Certification', note: 'The DET-401 certification for this bench.' },
    { ref: 'detection-eng', kind: 'lab', label: 'Lab · Detection Engineering Path', note: 'Rule review, lookalikes and threshold tuning drills.' },
  ],
  'dfir': [
    { ref: 'soc201-m2', kind: 'module', label: 'SOC-201 · Advanced Windows Investigation', note: 'Windows forensics: event logs, prefetch, autoruns.' },
    { ref: 'soc201-m9', kind: 'module', label: 'SOC-201 · Incident Scope and Response', note: 'Scoping discipline — every affected asset, accounted.' },
    { ref: 'soc301-m1', kind: 'module', label: 'SOC-301 · Advanced Incident Analysis', note: 'Root-cause analysis on live compromises.' },
    { ref: 'soc301-m4', kind: 'module', label: 'SOC-301 · Advanced Endpoint Hunting and Forensics', note: 'Forensic timeline reconstruction across a week of telemetry.' },
    { ref: 'ir-path', kind: 'lab', label: 'Lab · Incident Response Path', note: 'Full incident campaigns under time pressure.' },
    { ref: 'ransomware-path', kind: 'lab', label: 'Lab · Ransomware Kill-Chain Path', note: 'The recurring villain: pre-encryption interception.' },
  ],
  'cti': [
    { ref: 'cti401-m1', kind: 'module', label: 'CTI-401 · Requirements, Collection and Analysis', note: 'The intelligence cycle: PIRs, collection planning, analysis.' },
    { ref: 'cti401-m2', kind: 'module', label: 'CTI-401 · Actors, Attribution and Platforms', note: 'Actor tracking, diamond-model decomposition, attribution.' },
    { ref: 'cti401-m3', kind: 'module', label: 'CTI-401 · Operationalization and Products', note: 'Turn intelligence into detections and leadership briefs.' },
    { ref: 'soc201-m10', kind: 'module', label: 'SOC-201 · Analysis Frameworks: Diamond Model & Pyramid of Pain', note: 'The two frameworks every intel product speaks.' },
    { ref: 'cti', kind: 'exam', label: 'CTI-401 · Cyber Threat Intelligence Certification', note: 'The certification exam for this track.' },
  ],
  'cloud-soc': [
    { ref: 'cloud401-m1', kind: 'module', label: 'CLOUD-401 · The Cloud SOC Model and Identity Evidence', note: 'Identity-plane telemetry — the new estate\'s ground truth.' },
    { ref: 'cloud401-m2', kind: 'module', label: 'CLOUD-401 · OAuth Abuse and Stolen Sessions', note: 'Consent phishing, token theft, impossible travel.' },
    { ref: 'cloud401-m3', kind: 'module', label: 'CLOUD-401 · M365 Forensics and AWS Control-Plane Intrusions', note: 'Cloud audit forensics on both major planes.' },
    { ref: 'cloud401-m4', kind: 'module', label: 'CLOUD-401 · Data Exposure and Hybrid Attack Paths', note: 'Buckets, hybrid joins and the paths between.' },
    { ref: 'cloud', kind: 'exam', label: 'CLOUD-401 · Cloud & Identity Certification', note: 'The certification exam for this track.' },
    { ref: 'identity', kind: 'lab', label: 'Lab · Identity Attacks Path', note: 'Identity-plane scenarios at cloud difficulty.' },
  ],
  'soc-mgr': [
    { ref: 'soc101-m1', kind: 'module', label: 'SOC-101 · Introduction to Security Operations', note: 'The workflows, shifts and metrics a manager owns.' },
    { ref: 'easy', kind: 'exam', label: 'SOC-101 · SOC Foundations Certification', note: 'Credibility gate — pass the floor exam first.' },
    { ref: 'det', kind: 'exam', label: 'DET-401 · Detection Engineering Certification', note: 'Advanced cert #1 — coverage is a manager metric.' },
    { ref: 'cloud', kind: 'exam', label: 'CLOUD-401 · Cloud & Identity Certification', note: 'Advanced cert #2 — the estate is moving.' },
    { ref: 'ir-path', kind: 'lab', label: 'Lab · Incident Response Path', note: 'You will sign off on these decisions — make them first.' },
    { ref: 'advanced-ir', kind: 'lab', label: 'Lab · Advanced IR Path', note: 'Command-level exercises for after-action culture.' },
  ],
  'vuln-mgmt': [
    { ref: 'det401-m1', kind: 'module', label: 'DET-401 · Lifecycle and Telemetry Foundations', note: 'Where vulnerability and exploit telemetry comes from.' },
    { ref: 'soc201-m13', kind: 'module', label: 'SOC-201 · Attacker Tooling and Infrastructure', note: 'Exploit and tooling behavior — context for VPR-style scoring.' },
    { ref: 'easy', kind: 'exam', label: 'SOC-101 · SOC Foundations Certification', note: 'The credibility baseline the VM reqs ask for.' },
    { ref: 'det', kind: 'exam', label: 'DET-401 · Detection Engineering Certification', note: 'The certification closest to the VM bench.' },
    { ref: 'siem', kind: 'lab', label: 'Lab · SIEM Query Craft Path', note: 'Query fluency over the scan and exploit data VM runs on.' },
  ],
  'malware-analyst': [
    { ref: 'soc201-m7', kind: 'module', label: 'SOC-201 · Malware Triage', note: 'Detonation artifacts, process trees, IOC extraction.' },
    { ref: 'soc201-m3', kind: 'module', label: 'SOC-201 · Persistence and Suspicious Execution', note: 'The persistence mechanisms every sample hunt checks.' },
    { ref: 'soc201-m13', kind: 'module', label: 'SOC-201 · Attacker Tooling and Infrastructure', note: 'C2 and loader infrastructure — campaign clustering input.' },
    { ref: 'det401-m3', kind: 'module', label: 'DET-401 · YARA and Efficacy Testing', note: 'Turn sample behavior into tested signature logic.' },
    { ref: 'det', kind: 'exam', label: 'DET-401 · Detection Engineering Certification', note: 'The certification for the signature bench.' },
    { ref: 'detection-eng', kind: 'lab', label: 'Lab · Detection Engineering Path', note: 'Signature-logic drills on real scenario behavior.' },
  ],
}

export function trackCourses(trackId: string): CareerCourseRef[] {
  return COURSES[trackId] ?? []
}

/* ================= v26 — market bridge + skill-gap matrix =================
 * 1. INDUSTRY CERTS — the real-world certifications each role is hired with.
 *    The platform grades internal exams; this maps them to the vendor certs
 *    a hiring manager will ask about, so the roadmap reads like a job plan.
 * 2. SKILL TARGETS — the graded Training-Lab skills each role leans on, with
 *    a target proficiency. The Career view renders current vs target per
 *    skill: the gap IS the study plan.
 * -------------------------------------------------------------------------- */

export interface IndustryCert { name: string; vendor: string; note: string }

const INDUSTRY_CERTS: Record<string, IndustryCert[]> = {
  'soc-l1': [
    { name: 'Security+', vendor: 'CompTIA', note: 'The standard HR filter for Tier 1 — baseline breadth.' },
    { name: 'SC-200', vendor: 'Microsoft', note: 'Security operations analyst (Sentinel/Defender) — matches the SIEM+EDR stack here.' },
    { name: 'BTL1', vendor: 'Blue Team Level 1', note: 'Hands-on Tier 1 alternative with a practical exam.' },
  ],
  'soc-l2': [
    { name: 'CySA+', vendor: 'CompTIA', note: 'Threat-detection and response — the L2 promotion cert.' },
    { name: 'BTL2', vendor: 'Blue Team Level 2', note: 'Incident investigation depth, practical format.' },
    { name: 'GCIH', vendor: 'GIAC (SANS)', note: 'Incident handler — gold standard where budget allows.' },
  ],
  'soc-l3': [
    { name: 'GCFA', vendor: 'GIAC (SANS)', note: 'Advanced forensics + hunt-grade evidence craft.' },
    { name: 'GCIH', vendor: 'GIAC (SANS)', note: 'Incident handling at senior depth.' },
    { name: 'eCTHP', vendor: 'INE/eLearnSecurity', note: 'Certified threat-hunting professional — budget-friendly.' },
  ],
  'threat-hunter': [
    { name: 'eCTHP', vendor: 'INE/eLearnSecurity', note: 'Purpose-built for the hypothesis-driven hunt loop.' },
    { name: 'GCTI', vendor: 'GIAC (SANS)', note: 'Threat intelligence — intel-driven hunts.' },
    { name: 'GCIH', vendor: 'GIAC (SANS)', note: 'Incident handling — where a confirmed hunt hands off.' },
  ],
  'detection-engineer': [
    { name: 'GCDA', vendor: 'GIAC (SANS)', note: 'Certified Detection Analyst — the exact role bench.' },
    { name: 'eCIR', vendor: 'INE/eLearnSecurity', note: 'Incident response with detection focus.' },
    { name: 'SC-200', vendor: 'Microsoft', note: 'Analytics rules and detections in Sentinel.' },
  ],
  dfir: [
    { name: 'GCFE', vendor: 'GIAC (SANS)', note: 'Windows forensics — the entry DFIR cert.' },
    { name: 'GCFA', vendor: 'GIAC (SANS)', note: 'Advanced forensics — memory, timeline depth.' },
    { name: 'CHFI', vendor: 'EC-Council', note: 'Computer hacking forensic investigator — vendor-neutral alternative.' },
  ],
  cti: [
    { name: 'GCTI', vendor: 'GIAC (SANS)', note: 'The CTI credential — cycle, products, attribution.' },
    { name: 'CTIA', vendor: 'EC-Council', note: 'Threat-intel analyst — budget alternative.' },
    { name: 'eCTHP', vendor: 'INE/eLearnSecurity', note: 'Hunting + intel overlap.' },
  ],
  'cloud-soc': [
    { name: 'AZ-500', vendor: 'Microsoft', note: 'Azure security engineer — identity-plane depth.' },
    { name: 'SC-100', vendor: 'Microsoft', note: 'Security architecture — cloud SOC trajectory.' },
    { name: 'AWS Security Specialty', vendor: 'AWS', note: 'Control-plane forensics on AWS estates.' },
  ],
  'soc-mgr': [
    { name: 'ISO 27001 Lead Implementer', vendor: 'PECB/BSI', note: 'Program and compliance ownership.' },
    { name: 'PMP', vendor: 'PMI', note: 'Optional — process leadership signal.' },
    { name: 'CISM', vendor: 'ISACA', note: 'Security management — the manager cert.' },
  ],
  'vuln-mgmt': [
    { name: 'CySA+', vendor: 'CompTIA', note: 'Vulnerability management is its core domain — the natural VM cert.' },
    { name: 'Security+', vendor: 'CompTIA', note: 'Baseline for system-owner conversations.' },
    { name: 'GPEN', vendor: 'GIAC (SANS)', note: 'Penetration-testing literacy sharpens scanner judgment.' },
  ],
  'malware-analyst': [
    { name: 'GREM', vendor: 'GIAC (SANS)', note: 'Reverse-engineering malware — the bench standard.' },
    { name: 'Malware Analysis (MA)', vendor: 'eLearnSecurity/INE', note: 'Practical detonation + disassembly.' },
    { name: 'CySA+', vendor: 'CompTIA', note: 'Endpoint-detection context around the bench.' },
  ],
}

export function trackCerts(trackId: string): IndustryCert[] {
  return INDUSTRY_CERTS[trackId] ?? []
}

/** SkillId values come from the Training Lab's graded skill set. */
const SKILL_TARGETS: Record<string, Record<string, number>> = {
  'soc-l1': { classification: 75, evidence: 65, 'fp-analysis': 60, reporting: 55, logs: 55 },
  'soc-l2': { pivoting: 65, timeline: 65, scoping: 70, containment: 60, logs: 60, evidence: 65 },
  'soc-l3': { queries: 70, 'detection-tuning': 65, 'fp-analysis': 70, intel: 65, reporting: 70 },
  'threat-hunter': { queries: 75, intel: 70, pivoting: 65, 'fp-analysis': 70, timeline: 60 },
  'detection-engineer': { 'detection-tuning': 75, 'fp-analysis': 75, queries: 65, logs: 60 },
  dfir: { timeline: 75, scoping: 75, containment: 70, 'process-tree': 70, reporting: 70 },
  cti: { intel: 75, pivoting: 60, reporting: 70, queries: 55 },
  'cloud-soc': { logs: 65, pivoting: 65, scoping: 65, classification: 65 },
  'soc-mgr': { reporting: 70, scoping: 65, containment: 60, classification: 60 },
  'vuln-mgmt': { evidence: 65, intel: 65, scoping: 60, logs: 60, 'detection-tuning': 55 },
  'malware-analyst': { 'process-tree': 75, evidence: 70, 'detection-tuning': 60, logs: 65, intel: 60 },
}

/** Per-role skill targets (0..100) — the Career view diffs these against the
 *  live Training-Lab skill profile to render the gap matrix. */
export function trackSkillTargets(trackId: string): Record<string, number> {
  return SKILL_TARGETS[trackId] ?? {}
}

/** Goal-aware next actions: when the analyst picked a goal role, its open
 *  requirements come first (top 2), then the best of the rest. */
export function nextActions(bag: CareerMetricBag, limit = 3, targetTrack?: string | null): Array<{ title: string; why: string; track: string }> {
  const out: Array<{ title: string; why: string; track: string }> = []
  const ratio = (r: CareerReq, t: CareerTrack) => {
    const v = (r.metric === 'l2Ready' || r.metric === 'l3Ready' || r.metric === 'ctiCert' || r.metric === 'cloudCert')
      ? (bag[r.metric] ? 1 : 0)
      : bag[r.metric]
    return Math.min(1, v / r.target)
  }
  const firstOpen = (t: CareerTrack) =>
    t.reqs
      .map((r) => ({ r, p: ratio(r, t) }))
      .filter((x) => x.p < 1)
      .sort((a, b) => b.p - a.p)[0]
  const action = (t: CareerTrack, open: { r: CareerReq; p: number } | undefined): void => {
    if (!open || out.length >= limit) return
    const v = (open.r.metric === 'l2Ready' || open.r.metric === 'l3Ready' || open.r.metric === 'ctiCert' || open.r.metric === 'cloudCert')
      ? (bag[open.r.metric] ? 1 : 0)
      : bag[open.r.metric]
    out.push({
      title: `${open.r.label}: ${v}/${open.r.target}${open.r.unit ? ` ${open.r.unit}` : ''} → ${t.name}`,
      why: open.r.how,
      track: t.name,
    })
  }
  // goal track first — the roadmap serves the chosen destination
  const goal = targetTrack ? CAREER_TRACKS.find((t) => t.id === targetTrack) : undefined
  if (goal) action(goal, firstOpen(goal))
  // then the rest, ranked by completion (closest-to-done first)
  const ranked = [...CAREER_TRACKS]
    .filter((t) => t.id !== goal?.id)
    .map((t) => ({ t, p: t.reqs.reduce((s, r) => s + ratio(r, t), 0) / t.reqs.length }))
    .sort((a, b) => b.p - a.p)
  for (const { t } of ranked) {
    if (out.length >= limit) break
    action(t, firstOpen(t))
  }
  return out
}
