// ============================================================
// CyberRange SOC — v38 Interview Room: CLIENT-SAFE persona &
// process copy. This module carries NO grading material (no
// goodAnswer, no rubric, no gradeStyle) so it may be imported
// by both the server bank and the client bundle: the room
// prefetches the persona's intro audio the moment a level is
// selected, so the interview begins speaking instantly.
// ============================================================

export type InterviewLevelId = 'L1' | 'L2' | 'L3'
export type RoundKind = 'knowledge' | 'hands-on' | 'capstone'

/* ---------------- interviewer personas (one per level) ---------------- */

export interface PersonaCopy {
  name: string
  role: string
  /** TTS voice id (z-ai-web-dev-sdk) — measured, not guessed. */
  voice: string
  speed: number
  /** Spoken welcome: describes the full 3-round process. */
  intro: string
  /** Rotating post-answer acknowledgements. */
  ackVariants: string[]
}

export const PERSONA_COPY: Record<InterviewLevelId, PersonaCopy> = {
  L1: {
    name: 'Priya Sharma',
    role: 'SOC Team Lead — L1 interview · 3-round process',
    voice: 'chuichui',
    speed: 1.02,
    intro:
      'Good morning, thanks for coming in. I am Priya, the team lead on the SOC floor, and this is the complete interview for the Tier 1 analyst job — three rounds, back to back. Round one is the technical screen: fundamentals, networking, and how you triage. Round two is the hands-on lab: I put real alerts in front of you and you walk me through exactly what you do at the console. Round three is the judgment panel: escalations, close calls, and how you finish the job. Speak your answers out loud like we are sitting across the desk; think aloud and pause when you need to. I care more about how you reason than how fast you answer. Let us begin.',
    ackVariants: [
      'Good — that is exactly how I would want it handled on my floor.',
      'Right. Clear priorities, and you kept the business in mind.',
      'Nicely put. That is a confident Tier 1 answer.',
      'Okay, that works. You will go far with that instinct.',
    ],
  },
  L2: {
    name: 'Marcus Webb',
    role: 'Senior Incident Responder — L2 interview · 3-round process',
    voice: 'xiaochen',
    speed: 1.0,
    intro:
      'Thanks for making time. I am Marcus, I run incident response here. This is the complete interview for the Tier 2 investigator job — three rounds. Round one, the investigation screen: scoping, lateral movement, detection queries. Round two, the hands-on case lab: real cases on live consoles, and you walk me through your pivots, artifacts and containment in order. Round three, the senior judgment panel: ransomware calls, cloud identity, and talking to stakeholders while everything is on fire. Expect follow-ups in every round — that is how the real job works. Answer out loud, take your time, and show your work. Let us begin.',
    ackVariants: [
      'Solid. You have clearly worked incidents, not just read about them.',
      'Good. That is the level of detail I expect from a Tier 2.',
      'Mm-hm. You scoped it right and said why in the same breath.',
      'That tracks. I would sign off on that call.',
    ],
  },
  L3: {
    name: 'Dr. Elena Vasquez',
    role: 'Principal Hunter & Detection Lead — L3 interview · 3-round process',
    voice: 'kazi',
    speed: 0.98,
    intro:
      'Appreciate you sitting down. I am Elena — I lead hunting and detection engineering. This is the complete interview for the senior job, and it runs in three rounds. Round one, the methodology screen: hunt design, detection engineering, and how you apply intelligence. Round two, the hunt and detection lab: we build hunts and detections together, live — hypotheses, telemetry, validation, measurement. Round three is the principal deep-dive: evasion tradecraft, program leadership, and the decisions that decide the hire. I care less about tool names and more about how you think. Answer out loud, and if you disagree with me, say so — that is a hire signal, not a risk. We will start steady and get harder. Begin when ready.',
    ackVariants: [
      'Good. That is the level of thinking this team runs on.',
      'Exactly — you attacked the assumption instead of the symptom.',
      'Right. Measurable, falsifiable, honest about the gaps.',
      'Yes. That is a principal-level instinct.',
    ],
  },
}

/* ---------------- the 3-round process (per level) ---------------- */

export interface RoundSpec {
  key: string
  label: string
  kind: RoundKind
  brief: string
}

export const ROUND_SPECS: Record<InterviewLevelId, RoundSpec[]> = {
  L1: [
    {
      key: 'screen',
      label: 'Technical Screening',
      kind: 'knowledge',
      brief: 'Fundamentals, networking, SIEM and triage judgment — the classic rapid-fire screen.',
    },
    {
      key: 'lab',
      label: 'Hands-on Triage Lab',
      kind: 'hands-on',
      brief: 'Live alerts at your console: phishing, failed-logon bursts, SIEM and EDR work — walked out loud, step by step.',
    },
    {
      key: 'capstone',
      label: 'Judgment & Escalation Panel',
      kind: 'capstone',
      brief: 'Advanced scenarios plus a capstone case — how you call it, escalate it and close it out.',
    },
  ],
  L2: [
    {
      key: 'screen',
      label: 'Investigation Screening',
      kind: 'knowledge',
      brief: 'Investigation depth, lateral movement and detection queries — under a reviewer’s eye.',
    },
    {
      key: 'lab',
      label: 'Hands-on Case Lab',
      kind: 'hands-on',
      brief: 'Real cases on the bench: scope, pivots, artifacts, containment — in order, with the why at every step.',
    },
    {
      key: 'capstone',
      label: 'Senior Judgment Panel',
      kind: 'capstone',
      brief: 'Ransomware calls, cloud identity and stakeholders — closed with a capstone case.',
    },
  ],
  L3: [
    {
      key: 'screen',
      label: 'Methodology Screen',
      kind: 'knowledge',
      brief: 'Hunt design, detection engineering and intel application — how you think on the whiteboard.',
    },
    {
      key: 'lab',
      label: 'Hunt & Detection Lab',
      kind: 'hands-on',
      brief: 'Build hunts and detections live; work C2 and malware triage with the panel.',
    },
    {
      key: 'capstone',
      label: 'Principal Deep-Dive',
      kind: 'capstone',
      brief: 'Evasion tradecraft, program leadership and a capstone hunt — the round that decides the hire.',
    },
  ],
}

/* ---------------- process lengths (question mix per round) ---------------- */

export interface ProcessLength {
  key: 'quick' | 'standard' | 'deep'
  label: string
  minutes: string
  /** r1 = screening Qs · r2 = lab cases · r3k = capstone Qs · r3h = capstone cases */
  mix: { r1: number; r2: number; r3k: number; r3h: number }
}

/** 'deep' is the FULL PROCESS — the designed interview: 4 screening
 *  questions, 3 live cases, then 2 questions + 2 capstone cases. It is the
 *  default; quick/standard are shorter rehearsals of the same rounds. */
export const PROCESS_LENGTHS: ProcessLength[] = [
  { key: 'quick', label: 'Quick', minutes: '~15 min', mix: { r1: 2, r2: 2, r3k: 1, r3h: 1 } },
  { key: 'standard', label: 'Standard', minutes: '~25 min', mix: { r1: 3, r2: 2, r3k: 2, r3h: 1 } },
  { key: 'deep', label: 'Full process', minutes: '~40 min', mix: { r1: 4, r2: 3, r3k: 2, r3h: 2 } },
]

export function processLength(key: string): ProcessLength {
  return PROCESS_LENGTHS.find((p) => p.key === key) ?? PROCESS_LENGTHS[2]!
}

export function processTotal(mix: ProcessLength['mix']): number {
  return mix.r1 + mix.r2 + mix.r3k + mix.r3h
}
