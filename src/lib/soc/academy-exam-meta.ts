// ============================================================
// CyberRange SOC — Exam program METADATA (client-safe)
//
// Ships to the browser: names, sizes, pass marks, blurbs.
// NEVER ships: exam questions, options, answers or
// explanations — those live only in the server-side banks
// (academy-exam-{easy,medium,hard,wire}.ts) and are served,
// stripped and graded exclusively by
// /api/soc/academy/exam.
//
// Keep this table in sync with the bank files. Enforced by
// scripts/audit-academy.ts (meta counts vs real banks).
// ============================================================

export interface AcademyExamMeta {
  id: 'easy' | 'medium' | 'hard' | 'wire' | 'cloud' | 'det' | 'cti'
  name: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  tier: string
  blurb: string
  passPct: number
  xpPerCorrect: number
  /** number of questions in the server-side bank */
  count: number
  /** the course this exam certifies, e.g. 'SOC-101' */
  certifies: string
  /** exact certificate name awarded on course completion */
  certificate: string
  /** knowledge areas graded by this exam (powers the Exam Center cards) */
  topics: string[]
}

export const ACADEMY_EXAM_META: AcademyExamMeta[] = [
  {
    id: 'easy',
    name: 'SOC Foundations Certification',
    difficulty: 'Easy',
    tier: 'L1',
    blurb: 'The L1 gate, in two parts: 100 knowledge questions across SOC operations, networking and OS fundamentals, logs and telemetry, the triage workflow, phishing and common attacks, incident response basics and the Cyber Kill Chain — plus 10 hands-on investigation cases (real-looking logs, email headers and alert timelines) that test what an L1 actually does on shift. 70% overall to pass.',
    passPct: 0.7,
    xpPerCorrect: 3,
    count: 110,
    certifies: 'SOC-101',
    certificate: 'SOC Foundations Certificate',
    topics: [
      'SOC Operations',
      'Networking',
      'OS & Logs',
      'Triage Workflow',
      'Phishing & Attacks',
      'Incident Response',
      'Kill Chain',
      'Investigation — Phishing Analysis',
      'Investigation — Authentication Logs',
      'Investigation — Endpoint Triage',
      'Investigation — Network Beaconing',
      'Investigation — Triage Decisions & Escalation',
    ],
  },
  {
    id: 'medium',
    name: 'SOC Investigator Certification',
    difficulty: 'Medium',
    tier: 'L2',
    blurb: 'The L2 gate, in two parts: 100 knowledge questions across investigation methodology, advanced Windows/Linux analysis, persistence, identity attacks, endpoint-network correlation, malware triage, cloud investigations and incident response at scope — plus 10 hands-on investigation cases (process trees, auth event timelines, sandbox verdicts) that test how an L2 actually scopes and works a case. 70% overall to pass.',
    passPct: 0.7,
    xpPerCorrect: 5,
    count: 110,
    certifies: 'SOC-201',
    certificate: 'SOC Investigation Certificate',
    topics: [
      'Windows & Linux Forensics',
      'Persistence',
      'Identity Attacks',
      'Endpoint-Network Correlation',
      'Malware Triage',
      'Cloud Investigations',
      'Investigation — Lateral Movement',
      'Investigation — Identity Attacks',
      'Investigation — Persistence & Malware',
      'Investigation — Timeline & Scoping',
      'Investigation — Response Decisions',
    ],
  },
  {
    id: 'hard',
    name: 'SOC Specialist Certification',
    difficulty: 'Hard',
    tier: 'L3',
    blurb: 'The L3 gate, in two parts: 100 knowledge questions across advanced incident analysis, threat intelligence and hypotheses, hunting methodology, endpoint/identity/network hunting, SPL and KQL, detection engineering, tuning and coverage — plus 10 hands-on investigation cases (detection reviews, hunt telemetry, query debugging) that test senior-level judgment. 70% overall to pass.',
    passPct: 0.7,
    xpPerCorrect: 8,
    count: 110,
    certifies: 'SOC-301',
    certificate: 'Threat Hunting and Detection Engineering Certificate',
    topics: [
      'Hunting Methodology',
      'Endpoint & Identity Hunting',
      'Network Hunting',
      'SPL & KQL',
      'Detection Engineering',
      'Tuning & Coverage',
      'Investigation — Detection Tuning',
      'Investigation — Rule Review',
      'Investigation — Hunt Analysis',
      'Investigation — Query Craft',
      'Investigation — Coverage Gaps',
    ],
  },
  {
    id: 'wire',
    name: 'NET-401 Network Security Certification',
    difficulty: 'Medium',
    tier: 'L2',
    blurb: 'The NET-401 certification exam, in two parts: 100 knowledge questions covering the actual curriculum — packets and layers, addressing and routing, protocol analysis, Wireshark craft, IPv6 and dual-stack, wireless and VPN, DNS, C2 and beaconing, IDS/IPS rule craft, encrypted-traffic analysis, QUIC, deception, flow analytics, architecture and cloud networking — plus 10 hands-on wire-investigation cases (packet and flow evidence, beacon and incident reconstruction). 70% overall to pass. Grading is server-side; answers are never sent to the browser before you submit.',
    passPct: 0.7,
    xpPerCorrect: 5,
    count: 110,
    certifies: 'NET-401',
    certificate: 'Network Security Monitoring Certificate',
    topics: [
      'Packet Analysis',
      'Protocol Behavior',
      'DNS & C2 Traffic',
      'Lateral Movement',
      'Detection & Visibility',
      'Incident Reconstruction',
      'Investigation — C2 Reconstruction',
      'Investigation — Packet Evidence',
      'Investigation — Lateral Movement on the Wire',
      'Investigation — Network Telemetry Gaps',
      'Investigation — Exfiltration Reconstruction',
    ],
  },
  {
    id: 'cloud',
    name: 'CLOUD-401 Cloud & Identity Certification',
    difficulty: 'Medium',
    tier: 'L3',
    blurb: 'The CLOUD-401 certification exam, in two parts: 100 knowledge questions covering the actual curriculum — the cloud SOC model, Entra ID sign-in evidence, Conditional Access and PIM, Defender XDR, OAuth and consent abuse, AiTM and stolen sessions, M365 audit and BEC, AWS CloudTrail and GuardDuty, Azure control plane, Kubernetes and containers, CI/CD supply chain, secrets, device-code and token attacks, AI agents and SaaS supply chain, storage exposure and hybrid attack paths — plus 10 hands-on tenant-investigation cases (sign-in logs, audit trails, consent grants). 70% overall to pass. Grading is server-side; answers are never sent to the browser before you submit.',
    passPct: 0.7,
    xpPerCorrect: 8,
    count: 110,
    certifies: 'CLOUD-401',
    certificate: 'Cloud and Identity Security Operations Certificate',
    topics: [
      'Cloud SOC Model',
      'Entra ID Sign-in Evidence',
      'OAuth & Consent Abuse',
      'AiTM & Session Theft',
      'M365 Audit & BEC',
      'AWS CloudTrail',
      'Hybrid Attack Paths',
      'Investigation — Cloud Sign-in Evidence',
      'Investigation — Tenant Compromise',
      'Investigation — Hybrid Attack Paths',
    ],
  },
  {
    id: 'det',
    name: 'DET-401 Detection Engineering Certification',
    difficulty: 'Hard',
    tier: 'L3',
    blurb: 'The DET-401 certification exam, in two parts: 100 knowledge questions covering the actual curriculum — the detection lifecycle, telemetry and coverage, SPL/KQL authoring, ETW and eBPF internals, Sigma, detection-as-code, design patterns, normalization, performance and cost, YARA, purple-team efficacy testing, tuning and exclusions, intel-driven content, ATT&CK v18, lifecycle governance and AI-era detections — plus 10 hands-on detection-review cases (rule logic, FP tuning calls, efficacy results). 70% overall to pass. Grading is server-side; answers are never sent to the browser before you submit.',
    passPct: 0.7,
    xpPerCorrect: 8,
    count: 110,
    certifies: 'DET-401',
    certificate: 'Detection Engineering Certificate',
    topics: [
      'Detection Lifecycle',
      'Telemetry & Coverage',
      'Sigma Authoring',
      'Detection-as-Code',
      'YARA',
      'Purple Teaming',
      'Tuning & Exclusions',
      'Investigation — Sigma Review',
      'Investigation — Tuning Decisions',
      'Investigation — Coverage Gaps',
      'Investigation — Rule Review',
      'Investigation — Efficacy Testing',
    ],
  },
  {
    id: 'cti',
    name: 'CTI-401 Cyber Threat Intelligence Certification',
    difficulty: 'Medium',
    tier: 'L3',
    blurb: 'The CTI-401 certification exam, in two parts: 100 knowledge questions covering the actual curriculum — PIRs and the intelligence lifecycle, collection and source evaluation, F3EAD and structured analytic techniques, actor profiling and clusters, attribution, malware and infrastructure intelligence, ransomware ecosystems and the fraud economy, statecraft, OSINT and dark-web tradecraft, STIX/TAXII/MISP/OpenCTI, operationalization, products and stakeholders, sharing, disruption and takedowns, and AI in the cycle — plus 10 hands-on intel-investigation cases (IOC pivoting, campaign clustering, feed grading). 70% overall to pass. Grading is server-side; answers are never sent to the browser before you submit.',
    passPct: 0.7,
    xpPerCorrect: 8,
    count: 110,
    certifies: 'CTI-401',
    certificate: 'Cyber Threat Intelligence Analyst Certificate',
    topics: [
      'PIRs & Intelligence Cycle',
      'Collection & Sources',
      'F3EAD & Analysis',
      'Actors & Attribution',
      'STIX/TAXII/MISP',
      'Operationalization',
      'Investigation — Intel Pivoting',
      'Investigation — Campaign Analysis',
      'Investigation — Feed Grading',
      'Investigation — Attribution Support',
      'Investigation — Operationalization',
    ],
  },
]

export function examMetaById(id: string): AcademyExamMeta | undefined {
  return ACADEMY_EXAM_META.find((e) => e.id === id)
}
