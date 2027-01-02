// ============================================================
// BlueTeamDeck SOC Simulator — v106 The 3 Core Skills framework
//
// The career guidance every SOC educator gives: a hiring-ready
// L1 analyst needs three skills, in order —
//   1. IT FUNDAMENTALS  — networking, Windows, Linux, Active
//      Directory basics. You cannot recognize "suspicious" if
//      you cannot recognize "normal".
//   2. LOG ANALYSIS     — how to read logs, how to investigate
//      them, how to detect what is happening in each log source.
//   3. ALERT INVESTIGATION — how attacks actually happen, how
//      detections fire, correlating evidence, and reaching a
//      true-positive / false-positive verdict.
// "Don't just learn security tools — learn to investigate like
//  a SOC analyst."
//
// This module maps the full Academy curriculum onto those
// pillars (no lesson content is added or moved — the catalogue
// already teaches all three; the framework makes it visible and
// measurable). Each module belongs to exactly ONE pillar; the
// mapping is total (every module covered — pinned by
// tests/academy-pillars-v106.test.ts, which also fails the build
// when a new module is added without a pillar decision).
// ============================================================
import { ACADEMY_MODULES } from './academy-modules'
import { lessonKcKey } from './academy-quiz-types'
import { LESSON_KC_QUESTIONS, QUIZ_PASS_PCT } from './academy-quiz-types'
import type { ProgressView } from './academy-progress'

/** lessons' knowledge-check pass mark — same contract as academy-progress */
const KC_PASS = Math.ceil(LESSON_KC_QUESTIONS * QUIZ_PASS_PCT)

export type PillarId = 'it-fundamentals' | 'log-analysis' | 'alert-investigation'

export interface Pillar {
  id: PillarId
  n: 1 | 2 | 3
  title: string
  /** the skill in one line, in the educator's own framing */
  essence: string
  /** why it cannot be skipped */
  why: string
  /** the concrete sub-skills inside this pillar */
  skills: string[]
  /** where the platform teaches it (courses/modules) */
  where: string
  icon: 'server' | 'logs' | 'crosshair'
}

export const PILLARS: Pillar[] = [
  {
    id: 'it-fundamentals',
    n: 1,
    title: 'IT Fundamentals',
    essence: 'Networking, Windows, Linux, and Active Directory basics — the "normal" you will judge everything against.',
    why: 'You cannot investigate suspicious things if you cannot recognize what a real, healthy system looks like. Every detection names a user, a host, a process, a port, or a directory object — pillar 1 is the vocabulary.',
    skills: ['Networking (IPs, ports, DNS, TCP/UDP)', 'Windows & processes', 'Linux basics & auth logs', 'Active Directory basics (users, groups, Kerberos vs NTLM)'],
    where: 'SOC-101 M0–M3/M10 · NET-401 architecture modules',
    icon: 'server',
  },
  {
    id: 'log-analysis',
    n: 2,
    title: 'Log Analysis',
    essence: 'How to read logs, investigate them, and detect what is happening inside each type of log source.',
    why: 'If you cannot read logs, you cannot investigate any type of attack — the log line is where every investigation starts and where every verdict is proven.',
    skills: ['Windows Event Logs & Sysmon', 'Linux auth/system logs', 'Firewall, proxy & DNS logs', 'SIEM query craft (SPL / KQL)', 'Packet & protocol analysis'],
    where: 'SOC-101 M3/M4/M11 · SOC-201 query craft · NET-401 · DET-401 telemetry',
    icon: 'logs',
  },
  {
    id: 'alert-investigation',
    n: 3,
    title: 'Alert Investigation',
    essence: 'Understand how attacks happen, correlate evidence, and decide: true positive or false positive.',
    why: 'If you cannot detect the attacks, you cannot investigate them. This pillar is the analyst\'s daily craft — from phishing triage to full intrusion analysis and hunting.',
    skills: ['How attacks happen (kill chain, ATT&CK)', 'Alert triage methodology', 'Evidence correlation across sources', 'TP/FP verdicts with justification', 'Response, escalation & handover'],
    where: 'SOC-101 M5–M9/M12–M15 · SOC-201 · SOC-301 · CLOUD-401 · CTI-401',
    icon: 'crosshair',
  },
]

/* ---------------- module → pillar mapping ----------------
 * Keyed by module id (stable ids; display order may change freely).
 * ACADEMY_MODULES is completed at module-init by the upgrade layer
 * (2026 currency modules), so this loop sees the FULL catalogue. */
const MODULE_PILLAR: Record<string, PillarId> = {
  // ---- Pillar 1 — IT Fundamentals: the "normal" baseline ----
  'soc101-m0': 'it-fundamentals',   // IT and Computing Foundations
  'soc101-m1': 'it-fundamentals',   // Introduction to Security Operations
  'soc101-m2': 'it-fundamentals',   // Networking Fundamentals
  'soc101-m10': 'it-fundamentals',  // Identity and Directory Basics
  'soc101-m3': 'it-fundamentals',   // Operating Systems and Security Logs
  'net401-m1': 'it-fundamentals',   // Network Architecture and Packet Fundamentals
  'net401-m2': 'it-fundamentals',   // IP Addressing and Routing
  'net401-m10': 'it-fundamentals',  // Wireless and Remote Edge Monitoring
  // ---- Pillar 2 — Log Analysis: reading the evidence ----
  'soc101-m4': 'log-analysis',      // SIEM, EDR, and Security Telemetry
  'soc101-m11': 'log-analysis',     // Practical SIEM Craft
  'soc201-m12': 'log-analysis',     // Investigation Query Craft
  'soc301-m7': 'log-analysis',      // SPL and KQL
  'net401-m3': 'log-analysis',      // Protocol Analysis
  'net401-m4': 'log-analysis',      // Wireshark and Packet Analysis
  'net401-m11': 'log-analysis',     // Active Validation and Packet Craft
  'net401-m5': 'log-analysis',      // DNS and Outbound Traffic Investigations
  'net401-m12': 'log-analysis',     // DNS Visibility and Network Deception
  'net401-m6': 'log-analysis',      // Beaconing and Command-and-Control Traffic
  'net401-m7': 'log-analysis',      // Lateral Movement and Enterprise Protocols
  'net401-m8': 'log-analysis',      // Network Detection and Visibility
  'net401-m13': 'log-analysis',     // IDS Rule Craft and Encrypted Traffic Analysis
  'net401-m14': 'log-analysis',     // Flow Analytics and NDR Operations
  'det401-m1': 'log-analysis',      // Lifecycle and Telemetry Foundations
  'det401-m5': 'log-analysis',      // Query Detections and Telemetry Internals
  // ---- Pillar 3 — Alert Investigation: the analyst's craft ----
  'soc101-m9': 'alert-investigation',  // Security Foundations: Risk, Controls and the Defender Mindset
  'soc101-m5': 'alert-investigation',  // Alert Triage and Investigation
  'soc101-m6': 'alert-investigation',  // Phishing and Common Attack Indicators
  'soc101-m12': 'alert-investigation', // Email Authentication and Web Threats
  'soc101-m7': 'alert-investigation',  // Incident Response and Shift Handover
  'soc101-m13': 'alert-investigation', // Malware, Vulnerabilities and Human Attacks
  'soc101-m8': 'alert-investigation',  // Cyber Kill Chain Fundamentals
  'soc101-m14': 'alert-investigation', // The Analyst Toolkit
  'soc101-m15': 'alert-investigation', // The 2026 Threat Landscape
  'soc201-m1': 'alert-investigation',  // Investigation Methodology
  'soc201-m2': 'alert-investigation',  // Advanced Windows Investigation
  'soc201-m11': 'alert-investigation', // Advanced Host Forensics
  'soc201-m3': 'alert-investigation',  // Persistence and Suspicious Execution
  'soc201-m4': 'alert-investigation',  // Linux Investigations
  'soc201-m5': 'alert-investigation',  // Identity and Authentication Attacks
  'soc201-m6': 'alert-investigation',  // Endpoint and Network Correlation
  'soc201-m7': 'alert-investigation',  // Malware Triage
  'soc201-m13': 'alert-investigation', // Attacker Tooling and Infrastructure
  'soc201-m8': 'alert-investigation',  // Cloud Security Investigations
  'soc201-m14': 'alert-investigation', // Fraud and BEC Investigations
  'soc201-m9': 'alert-investigation',  // Incident Scope and Response
  'soc201-m15': 'alert-investigation', // Ransomware and Extortion Response
  'soc201-m16': 'alert-investigation', // Insider Threat and Data Theft
  'soc201-m10': 'alert-investigation', // Analysis Frameworks: Diamond Model & Pyramid of Pain
  'soc201-m17': 'alert-investigation', // Investigating the 2026 Attack Wave
  'soc301-m1': 'alert-investigation',  // Advanced Incident Analysis
  'soc301-m2': 'alert-investigation',  // Threat Intelligence and Hypotheses
  'soc301-m3': 'alert-investigation',  // Threat Hunting Methodology
  'soc301-m10': 'alert-investigation', // Coverage Mapping and Hunt Mathematics
  'soc301-m4': 'alert-investigation',  // Advanced Endpoint Hunting and Forensics
  'soc301-m11': 'alert-investigation', // Deep Malware and Forensics Craft
  'soc301-m5': 'alert-investigation',  // Identity Abuse and Lateral Movement
  'soc301-m6': 'alert-investigation',  // Network and C2 Hunting
  'soc301-m12': 'alert-investigation', // Cloud and Container Hunting
  'soc301-m8': 'alert-investigation',  // Detection Engineering
  'soc301-m13': 'alert-investigation', // Detection Analytics Engineering
  'soc301-m9': 'alert-investigation',  // Detection Tuning and Coverage
  'soc301-m14': 'alert-investigation', // AI and the Modern Hunt Team
  'soc301-m15': 'alert-investigation', // Hunting the 2026 Threat Pipeline
  'net401-m9': 'alert-investigation',  // Network Incident Reconstruction
  'net401-m15': 'alert-investigation', // The 2026 Wire
  'cloud401-m1': 'alert-investigation', // The Cloud SOC Model and Identity Evidence
  'cloud401-m5': 'alert-investigation', // Identity Protection and the Defender Stack
  'cloud401-m2': 'alert-investigation', // OAuth Abuse and Stolen Sessions
  'cloud401-m3': 'alert-investigation', // M365 Forensics and AWS Control-Plane Intrusions
  'cloud401-m6': 'alert-investigation', // Azure Control Plane Defense
  'cloud401-m7': 'alert-investigation', // AWS Beyond CloudTrail
  'cloud401-m8': 'alert-investigation', // Kubernetes and Container Security
  'cloud401-m9': 'alert-investigation', // CI/CD and Secrets Compromise
  'cloud401-m4': 'alert-investigation', // Data Exposure and Hybrid Attack Paths
  'cloud401-m10': 'alert-investigation', // The 2026 Identity Wave
  'det401-m2': 'alert-investigation', // Sigma Authoring and Detection-as-Code
  'det401-m3': 'alert-investigation', // YARA and Efficacy Testing
  'det401-m4': 'alert-investigation', // Tuning Discipline and Intel-Driven Content
  'det401-m6': 'alert-investigation', // Network and Statistical Content
  'det401-m7': 'alert-investigation', // Data Engineering for Detections
  'det401-m8': 'alert-investigation', // Content Governance at Scale
  'det401-m9': 'alert-investigation', // Content for the 2026 Threats
  'cti401-m1': 'alert-investigation', // Requirements, Collection and Analysis
  'cti401-m2': 'alert-investigation', // Actors, Attribution and Platforms
  'cti401-m3': 'alert-investigation', // Operationalization and Products
  'cti401-m4': 'alert-investigation', // Technical Intelligence Craft
  'cti401-m5': 'alert-investigation', // Criminal Ecosystems and Markets
  'cti401-m6': 'alert-investigation', // Strategic and Statecraft Intelligence
  'cti401-m7': 'alert-investigation', // Collection Operations
  'cti401-m8': 'alert-investigation', // Sharing Communities and CTI Value
  'cti401-m9': 'alert-investigation', // The 2026 Intelligence Cycle
  // Batch B content-depth modules
  'soc101-m16': 'it-fundamentals', // Security+ Foundations: Crypto, Architecture and Governance
  'soc101-m17': 'alert-investigation', // Phishing Artifact Pack and Vulnerability Language
  'soc201-m18': 'alert-investigation', // Active Directory Attack Detection Sequence
  'soc201-m19': 'alert-investigation', // Vulnerability Management: Prioritisation and SBOM
  'soc301-m16': 'alert-investigation', // DFIR and Malware Analysis Depth
  'cloud401-m11': 'log-analysis', // SC-200 Track: Sentinel and Defender Operations
  'net401-m16': 'log-analysis', // PCAP Depth: Reconstruction, Tunnelling and Exfiltration
  'cti401-m10': 'alert-investigation', // CTI Product Labs: MISP and OpenCTI
  // Batch D depth-2 modules
  'soc301-m17': 'alert-investigation', // Hunt, Ransomware and Linux DFIR Depth
  'cloud401-m12': 'alert-investigation', // Identity, AWS and Container IR Depth
  'det401-m10': 'log-analysis', // Detection Engineering Depth: Code, Telemetry, Efficacy
  'cti401-m11': 'alert-investigation', // Analysis, Pivoting and Ecosystem Depth
}

/** pillar of a module. Unknown ids default to pillar 3 (investigation is
 *  the default craft of unmapped SOC content) — the v106 test keeps the
 *  mapping total so the default is a safety net, not a hiding place. */
export function pillarOfModule(moduleId: string): PillarId {
  return MODULE_PILLAR[moduleId] ?? 'alert-investigation'
}

/** every lesson id grouped under its pillar — computed from the FULL
 *  catalogue (base + upgrade modules). */
export function lessonsByPillar(): Record<PillarId, string[]> {
  const out: Record<PillarId, string[]> = {
    'it-fundamentals': [], 'log-analysis': [], 'alert-investigation': [],
  }
  for (const course of Object.values(ACADEMY_MODULES)) {
    for (const m of course.modules) {
      out[pillarOfModule(m.id)].push(...m.lessonIds)
    }
  }
  return out
}

export interface PillarProgress {
  pillar: Pillar
  total: number
  read: number
  complete: number
  /** 0–100, share of pillar lessons fully complete (read + KC passed) */
  pct: number
}

/** per-pillar progress — "complete" follows the platform's own lesson
 *  contract: read AND knowledge-check passed. */
export function pillarProgress(p: ProgressView): PillarProgress[] {
  const groups = lessonsByPillar()
  return PILLARS.map((pillar) => {
    const ids = groups[pillar.id] ?? []
    let read = 0, complete = 0
    for (const id of ids) {
      const isRead = p.lessonsDone.includes(id)
      const kcPassed = (p.quizScores[lessonKcKey(id)] ?? 0) >= KC_PASS
      if (isRead) read += 1
      if (isRead && kcPassed) complete += 1
    }
    const pct = ids.length ? Math.round((complete / ids.length) * 100) : 0
    return { pillar, total: ids.length, read, complete, pct }
  })
}

/** the recommended first lesson for a learner who has not started —
 *  pillar 1, module 0, lesson 1 (the absolute-beginner on-ramp) */
export const START_HERE_LESSON = 'm0-01'

/** ordering advice shown in the UI */
export const PILLAR_ADVICE = 'Learn them in order. Each pillar assumes the one before it: you read logs (2) using systems knowledge (1), and you investigate alerts (3) using log evidence (2).'
