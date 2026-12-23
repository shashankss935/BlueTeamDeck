// ============================================================
// v213 G4 — retake advice: weak exam topics → the course
// modules that teach them.
//
// A CURATED map (not fuzzy matching): every knowledge area an
// exam grades resolves to the modules that teach it, so the
// result screen can say "review these modules" and be right.
// tests/exam-standards-g.test.ts pins:
//   • every meta topic has an entry (no dead advice)
//   • every referenced module id exists in its course
// Client-safe (metadata only — no question or rubric data).
// ============================================================
import { ACADEMY_EXAM_META } from './academy-exam-meta'
import { trackExtras } from './academy-modules'

/** topic → the module ids (in the exam's own course) that teach it */
export const REMEDIATION: Record<string, Record<string, string[]>> = {
  easy: {
    'SOC Operations': ['soc101-m1', 'soc101-m0'],
    'Networking': ['soc101-m2'],
    'OS & Logs': ['soc101-m3'],
    'Triage Workflow': ['soc101-m5'],
    'Phishing & Attacks': ['soc101-m6'],
    'Incident Response': ['soc101-m7'],
    'Kill Chain': ['soc101-m8'],
    'Investigation — Phishing Analysis': ['soc101-m6', 'soc101-m12'],
    'Investigation — Authentication Logs': ['soc101-m3', 'soc101-m10'],
    'Investigation — Endpoint Triage': ['soc101-m13', 'soc101-m14'],
    'Investigation — Network Beaconing': ['soc101-m2', 'soc101-m12'],
    'Investigation — Triage Decisions & Escalation': ['soc101-m7', 'soc101-m5'],
  },
  medium: {
    'Windows & Linux Forensics': ['soc201-m2', 'soc201-m4'],
    'Persistence': ['soc201-m3'],
    'Identity Attacks': ['soc201-m5'],
    'Endpoint-Network Correlation': ['soc201-m6'],
    'Malware Triage': ['soc201-m7', 'soc201-m13'],
    'Cloud Investigations': ['soc201-m8'],
    'Investigation — Lateral Movement': ['soc201-m2', 'soc201-m6'],
    'Investigation — Identity Attacks': ['soc201-m5'],
    'Investigation — Persistence & Malware': ['soc201-m3', 'soc201-m7'],
    'Investigation — Timeline & Scoping': ['soc201-m1', 'soc201-m9'],
    'Investigation — Response Decisions': ['soc201-m9', 'soc201-m15'],
  },
  hard: {
    'Hunting Methodology': ['soc301-m3'],
    'Endpoint & Identity Hunting': ['soc301-m4', 'soc301-m5'],
    'Network Hunting': ['soc301-m6'],
    'SPL & KQL': ['soc301-m7'],
    'Detection Engineering': ['soc301-m8'],
    'Tuning & Coverage': ['soc301-m9'],
    'Investigation — Detection Tuning': ['soc301-m9'],
    'Investigation — Rule Review': ['soc301-m8', 'soc301-m13'],
    'Investigation — Hunt Analysis': ['soc301-m3', 'soc301-m10'],
    'Investigation — Query Craft': ['soc301-m7'],
    'Investigation — Coverage Gaps': ['soc301-m10'],
  },
  wire: {
    'Packet Analysis': ['net401-m1', 'net401-m4'],
    'Protocol Behavior': ['net401-m3'],
    'DNS & C2 Traffic': ['net401-m5', 'net401-m6'],
    'Lateral Movement': ['net401-m7'],
    'Detection & Visibility': ['net401-m8', 'net401-m13'],
    'Incident Reconstruction': ['net401-m9'],
    'Investigation — C2 Reconstruction': ['net401-m6'],
    'Investigation — Packet Evidence': ['net401-m4', 'net401-m11'],
    'Investigation — Lateral Movement on the Wire': ['net401-m7'],
    'Investigation — Network Telemetry Gaps': ['net401-m8', 'net401-m14'],
    'Investigation — Exfiltration Reconstruction': ['net401-m9', 'net401-m14'],
  },
  cloud: {
    'Cloud SOC Model': ['cloud401-m1'],
    'Entra ID Sign-in Evidence': ['cloud401-m1', 'cloud401-m5'],
    'OAuth & Consent Abuse': ['cloud401-m2'],
    'AiTM & Session Theft': ['cloud401-m2'],
    'M365 Audit & BEC': ['cloud401-m3'],
    'AWS CloudTrail': ['cloud401-m3', 'cloud401-m7'],
    'Hybrid Attack Paths': ['cloud401-m4'],
    'Investigation — Cloud Sign-in Evidence': ['cloud401-m1'],
    'Investigation — Tenant Compromise': ['cloud401-m2', 'cloud401-m3'],
    'Investigation — Hybrid Attack Paths': ['cloud401-m4'],
    'Investigation — Hybrid Attack Paths ': ['cloud401-m4'],
    'Investigation — Identity Abuse': ['cloud401-m5'],
  },
  det: {
    'Detection Lifecycle': ['det401-m1'],
    'Telemetry & Coverage': ['det401-m1', 'det401-m5'],
    'Sigma Authoring': ['det401-m2'],
    'Detection-as-Code': ['det401-m2', 'det401-m7'],
    'YARA': ['det401-m3'],
    'Purple Teaming': ['det401-m3'],
    'Tuning & Exclusions': ['det401-m4'],
    'Investigation — Sigma Review': ['det401-m2'],
    'Investigation — Tuning Decisions': ['det401-m4'],
    'Investigation — Coverage Gaps': ['det401-m5', 'det401-m7'],
    'Investigation — Rule Review': ['det401-m5'],
    'Investigation — Efficacy Testing': ['det401-m3'],
  },
  cti: {
    'PIRs & Intelligence Cycle': ['cti401-m1'],
    'Collection & Sources': ['cti401-m1', 'cti401-m7'],
    'F3EAD & Analysis': ['cti401-m1', 'cti401-m4'],
    'Actors & Attribution': ['cti401-m2'],
    'STIX/TAXII/MISP': ['cti401-m4'],
    'Operationalization': ['cti401-m3'],
    'Investigation — Intel Pivoting': ['cti401-m4'],
    'Investigation — Campaign Analysis': ['cti401-m2', 'cti401-m4'],
    'Investigation — Feed Grading': ['cti401-m1', 'cti401-m7'],
    'Investigation — Attribution Support': ['cti401-m2'],
    'Investigation — Operationalization': ['cti401-m3'],
  },
}

export interface StudyRef {
  moduleId: string
  title: string
  trackCode: string
}

/** The study plan for a graded attempt: weakest-first topics with the
 *  modules that teach each. Topics without a curated entry fall back
 *  to the course's first module (never dead advice). */
export function studyPlanFor(
  examId: string,
  topicBreakdown: Array<{ topic: string; got: number; total: number }>,
): Array<{ topic: string; pct: number; refs: StudyRef[] }> {
  const meta = ACADEMY_EXAM_META.find((e) => e.id === examId)
  if (!meta) return []
  const extras = trackExtras(meta.certifies)
  const modules = extras?.modules ?? []
  const map = REMEDIATION[examId] ?? {}
  return topicBreakdown
    .filter((t) => t.total > 0)
    .sort((a, b) => a.got / a.total - b.got / b.total)
    .map((t) => {
      const ids = map[t.topic] ?? [modules[0]?.id].filter(Boolean) as string[]
      return {
        topic: t.topic,
        pct: Math.round((t.got / t.total) * 100),
        refs: ids
          .map((id) => modules.find((m) => m.id === id))
          .filter((m): m is NonNullable<typeof m> => !!m)
          .map((m) => ({ moduleId: m.id, title: m.title, trackCode: meta.certifies })),
      }
    })
}
