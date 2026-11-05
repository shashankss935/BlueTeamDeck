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
}

export const ACADEMY_EXAM_META: AcademyExamMeta[] = [
  {
    id: 'easy',
    name: 'SOC Foundations Certification',
    difficulty: 'Easy',
    tier: 'L1',
    blurb: 'The L1 gate: SOC operations, networking and OS fundamentals, logs and telemetry, the triage workflow, phishing and common attacks, incident response basics and the Cyber Kill Chain.',
    passPct: 0.7,
    xpPerCorrect: 8,
    count: 100,
    certifies: 'SOC-101',
    certificate: 'SOC Foundations Certificate',
  },
  {
    id: 'medium',
    name: 'SOC Investigator Certification',
    difficulty: 'Medium',
    tier: 'L2',
    blurb: 'The L2 gate: investigation methodology, advanced Windows/Linux analysis, persistence, identity attacks, endpoint-network correlation, malware triage, cloud investigations and incident response at scope.',
    passPct: 0.7,
    xpPerCorrect: 10,
    count: 100,
    certifies: 'SOC-201',
    certificate: 'SOC Investigation Certificate',
  },
  {
    id: 'hard',
    name: 'SOC Specialist Certification',
    difficulty: 'Hard',
    tier: 'L3',
    blurb: 'The L3 gate: advanced incident analysis, threat intelligence and hypotheses, hunting methodology, endpoint/identity/network hunting, SPL and KQL, detection engineering, tuning and coverage.',
    passPct: 0.7,
    xpPerCorrect: 12,
    count: 100,
    certifies: 'SOC-301',
    certificate: 'Threat Hunting and Detection Engineering Certificate',
  },
  {
    id: 'wire',
    name: 'NET-401 Wire Assessment',
    difficulty: 'Medium',
    tier: 'SPECIALIST',
    blurb: 'The NET-401 final: 40 questions covering the actual curriculum — packet analysis, protocol behavior, DNS and C2 traffic, lateral movement, detection and visibility, and incident reconstruction. 70% to pass. Grading is server-side; answers are never sent to the browser before you submit.',
    passPct: 0.7,
    xpPerCorrect: 12,
    count: 40,
    certifies: 'NET-401',
    certificate: 'NET-401 Wire Assessment Certificate',
  },
  {
    id: 'cloud',
    name: 'CLOUD-401 Cloud & Identity Assessment',
    difficulty: 'Medium',
    tier: 'SPECIALIST',
    blurb: 'The CLOUD-401 final: 40 questions covering the actual curriculum — the cloud SOC model, Entra ID sign-in evidence, OAuth and consent abuse, AiTM and stolen sessions, M365 audit and BEC, AWS CloudTrail, storage exposure and hybrid attack paths. 70% to pass. Grading is server-side; answers are never sent to the browser before you submit.',
    passPct: 0.7,
    xpPerCorrect: 12,
    count: 40,
    certifies: 'CLOUD-401',
    certificate: 'Cloud and Identity Security Operations Certificate',
  },
  {
    id: 'det',
    name: 'DET-401 Detection Engineering Assessment',
    difficulty: 'Hard',
    tier: 'SPECIALIST',
    blurb: 'The DET-401 final: 40 questions covering the actual curriculum — the detection lifecycle, telemetry and coverage, Sigma authoring, detection-as-code, YARA, purple-team efficacy testing, tuning and exclusions, and intelligence-driven content. 70% to pass. Grading is server-side; answers are never sent to the browser before you submit.',
    passPct: 0.7,
    xpPerCorrect: 12,
    count: 40,
    certifies: 'DET-401',
    certificate: 'Detection Engineering Certificate',
  },
  {
    id: 'cti',
    name: 'CTI-401 Cyber Threat Intelligence Assessment',
    difficulty: 'Medium',
    tier: 'SPECIALIST',
    blurb: 'The CTI-401 final: 40 questions covering the actual curriculum — PIRs and the intelligence lifecycle, collection and source evaluation, F3EAD and analytic techniques, actor tracking and attribution, STIX/TAXII/MISP/OpenCTI, operationalization and stakeholder products. 70% to pass. Grading is server-side; answers are never sent to the browser before you submit.',
    passPct: 0.7,
    xpPerCorrect: 12,
    count: 40,
    certifies: 'CTI-401',
    certificate: 'Cyber Threat Intelligence Analyst Certificate',
  },
]

export function examMetaById(id: string): AcademyExamMeta | undefined {
  return ACADEMY_EXAM_META.find((e) => e.id === id)
}
