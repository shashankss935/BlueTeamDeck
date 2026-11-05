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
  ctiCert: number             // 0/1 CTI specialist exam passed
  cloudCert: number           // 0/1 cloud specialist exam passed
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
      { id: 'cti', label: 'CTI specialist exam', metric: 'ctiCert', target: 1, unit: 'pass', how: 'Academy Exam Center → CTI track exam (threat-intel cycle, diamond model, F3EAD).' },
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
      { id: 'cloud', label: 'Cloud specialist exam', metric: 'cloudCert', target: 1, unit: 'pass', how: 'Academy Exam Center → Cloud Security exam (OAuth, CI keys, tenant admin scopes).' },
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
    leadsTo: ['ciso'],
    trainWith: ['ir-path', 'advanced-ir'],
    reqs: [
      { id: 'certs', label: 'Certifications earned', metric: 'certs', target: 3, unit: 'exams', how: 'SOC-101 + two specialist exams — a manager who cannot pass the floor exams cannot defend the budget.' },
      { id: 'shifts', label: 'Shift simulations', metric: 'shifts', target: 3, unit: 'shifts', how: 'SOC Shift Simulation mode — queue prioritization is the job in miniature.' },
      { id: 'l3', label: 'L3 readiness', metric: 'l3Ready', target: 1, unit: 'check', how: 'Technical credibility: senior competency criteria green.' },
      { id: 'inc', label: 'Incidents closed', metric: 'incidentsClosed', target: 2, unit: 'incidents', how: 'You will be signing off on these decisions — make them first.' },
      { id: 'avg', label: 'Graded average', metric: 'avgPct', target: 70, unit: '%', how: 'Consistency across scenarios reads as operational maturity.' },
    ],
  },
]

export const CISO_NOTE =
  'Beyond SOC Manager the ladder branches to CISO, detection architect and incident-commander tracks — all of them are built on the same evidence-first discipline this platform grades. Master the tracks above and the interviews take care of themselves.'

/** Next-action engine: given the bag and the tracks, produce the 3 highest-
 *  leverage concrete actions. Deterministic, data-driven, no filler. */
export function nextActions(bag: CareerMetricBag, limit = 3): Array<{ title: string; why: string; track: string }> {
  const out: Array<{ title: string; why: string; track: string }> = []
  const ratio = (r: CareerReq, t: CareerTrack) => {
    const v = (r.metric === 'l2Ready' || r.metric === 'l3Ready' || r.metric === 'ctiCert' || r.metric === 'cloudCert')
      ? (bag[r.metric] ? 1 : 0)
      : bag[r.metric]
    return Math.min(1, v / r.target)
  }
  // order tracks by completion — promote the track closest to done that is not done
  const ranked = [...CAREER_TRACKS]
    .map((t) => ({ t, p: t.reqs.reduce((s, r) => s + ratio(r, t), 0) / t.reqs.length }))
    .sort((a, b) => b.p - a.p)
  for (const { t } of ranked) {
    if (out.length >= limit) break
    const open = t.reqs
      .map((r) => ({ r, p: ratio(r, t) }))
      .filter((x) => x.p < 1)
      .sort((a, b) => b.p - a.p)[0]
    if (!open) continue
    const v = (open.r.metric === 'l2Ready' || open.r.metric === 'l3Ready' || open.r.metric === 'ctiCert' || open.r.metric === 'cloudCert')
      ? (bag[open.r.metric] ? 1 : 0)
      : bag[open.r.metric]
    out.push({
      title: `${open.r.label}: ${v}/${open.r.target}${open.r.unit ? ` ${open.r.unit}` : ''} → ${t.name}`,
      why: open.r.how,
      track: t.name,
    })
  }
  return out
}
