// ============================================================
// CyberRange SOC — v31 Interview Room: question bank index
// Three tiered banks (L1 screening / L2 panel / L3 deep-dive),
// each entry sourced from the analyst's own study guides
// ('guide' | 'playbook') or field-tested real-world panel
// questions ('field'). The bank is deterministic and server-
// side only: prompts cross the API, goodAnswer/rubric NEVER do.
// Sessions are ordered basic → intermediate → advanced, like a
// real face-to-face panel that warms up before it digs in.
// ============================================================

import { L1_BANK } from './interview-bank-l1'
import { L2_BANK } from './interview-bank-l2'
import { L3_BANK } from './interview-bank-l3'
import { HANDS_ON_PROBES, L1_HANDS_ON, L2_HANDS_ON, L3_HANDS_ON } from './interview-bank-hands-on'

export type InterviewLevel = 'L1' | 'L2' | 'L3'
export type InterviewDifficulty = 'basic' | 'intermediate' | 'advanced'
export type BankSource = 'guide' | 'playbook' | 'field'

/** v32: interview FORMAT — the knowledge panel (rapid-fire technical
 *  questions) or the hands-on lab (the interviewer hands the candidate a
 *  live case and grades the walk-through of the actual investigation). */
export type PanelMode = 'knowledge' | 'hands-on'

export function panelMode(v: unknown): PanelMode {
  return v === 'hands-on' ? 'hands-on' : 'knowledge'
}

export interface BankQuestion {
  id: string
  level: InterviewLevel
  /** Topic bucket shown as a chip (label from TRACK_META). */
  track: string
  difficulty: InterviewDifficulty
  source: BankSource
  /** Spoken interviewer voice, second person, natural speech. */
  prompt: string
  /** What a strong answer contains — grading basis, shown AFTER answering. */
  goodAnswer: string
  /** Keyword stems for the deterministic offline scorer. */
  rubric: string[]
  /** Optional canned follow-up probe (used when the AI is unavailable). */
  probe?: string
}

export const BANKS: Record<InterviewLevel, BankQuestion[]> = {
  L1: L1_BANK,
  L2: L2_BANK,
  L3: L3_BANK,
}

/** v32 hands-on investigation banks — one per level, drawn only by the
 *  hands-on lab format. Re-exported for tests and the room route. */
export const HANDS_ON_BANKS: Record<InterviewLevel, BankQuestion[]> = {
  L1: L1_HANDS_ON,
  L2: L2_HANDS_ON,
  L3: L3_HANDS_ON,
}

export { HANDS_ON_PROBES }

export const TRACK_META: Record<string, string> = {
  foundations: 'Foundations',
  networking: 'Networking',
  'windows-ad': 'Windows & AD',
  siem: 'SIEM & Tooling',
  triage: 'Triage Judgment',
  phishing: 'Phishing',
  malware: 'Malware',
  ir: 'Incident Response',
  behavioral: 'Behavioral',
  investigation: 'Investigation Depth',
  lateral: 'Lateral Movement',
  ransomware: 'Ransomware & Containment',
  cloud: 'Cloud & Identity',
  forensics: 'Forensics & Artifacts',
  queries: 'Detection Queries',
  comms: 'Reporting & Comms',
  hunting: 'Threat Hunting',
  'detection-eng': 'Detection Engineering',
  intel: 'Threat Intel',
  'malware-analysis': 'Malware Analysis',
  c2: 'C2 & Evasion',
  program: 'Program Leadership',
  // v32 hands-on lab tracks
  'ho-phishing': 'Hands-on: Phishing',
  'ho-triage': 'Hands-on: Alert Triage',
  'ho-siem': 'Hands-on: SIEM Work',
  'ho-edr': 'Hands-on: EDR Console',
  'ho-escalation': 'Hands-on: Escalation',
  'ho-scope': 'Hands-on: Scoping',
  'ho-lateral': 'Hands-on: Lateral Movement',
  'ho-contain': 'Hands-on: Containment',
  'ho-forensics': 'Hands-on: Forensics',
  'ho-cloud': 'Hands-on: Cloud Identity',
  'ho-ransomware': 'Hands-on: Ransomware',
  'ho-hunt-design': 'Hands-on: Hunt Design',
  'ho-detection-build': 'Hands-on: Detection Build',
  'ho-telemetry': 'Hands-on: Telemetry Coverage',
  'ho-c2': 'Hands-on: C2 Analysis',
  'ho-malware': 'Hands-on: Malware Triage',
}

/* ---------------- panel lengths ---------------- */

export interface PanelLength {
  key: 'quick' | 'standard' | 'deep'
  label: string
  minutes: string
  mix: { basic: number; intermediate: number; advanced: number }
}

export const PANEL_LENGTHS: PanelLength[] = [
  { key: 'quick', label: 'Quick', minutes: '~10 min', mix: { basic: 2, intermediate: 1, advanced: 1 } },
  { key: 'standard', label: 'Standard', minutes: '~15 min', mix: { basic: 2, intermediate: 2, advanced: 2 } },
  { key: 'deep', label: 'Deep', minutes: '~25 min', mix: { basic: 2, intermediate: 3, advanced: 3 } },
]

export function panelLength(key: string): PanelLength {
  return PANEL_LENGTHS.find((p) => p.key === key) ?? PANEL_LENGTHS[1]!
}

/* ---------------- panel personas ---------------- */

export interface PanelPersona {
  name: string
  role: string
  /** TTS voice id (z-ai-web-dev-sdk). */
  voice: string
  speed: number
  intro: string
  /** v32: role line + spoken intro for the HANDS-ON lab format. */
  handsOnRole: string
  handsOnIntro: string
  /** Rotating post-answer acknowledgements — the interviewer never repeats
   *  the same line twice in a row. Picked by the room route per answer. */
  ackVariants: string[]
  gradeStyle: string
}

/** Voice picks are measured, not guessed: the TTS voices differ hugely in
 *  loudness (RMS 0.05..0.12) and pace (9.7s..17.4s for the same English
 *  line). chuichui is the crispest/loudest (fits an energetic floor lead),
 *  xiaochen is the only lower-pitched voice (F0 ≈ 117 Hz — fits Marcus) and
 *  its low RMS is corrected server-side by loudness normalization, kazi is
 *  measured and deliberate (fits a principal). All render English at 1.00
 *  ASR round-trip similarity. */
export const LEVEL_PERSONA: Record<InterviewLevel, PanelPersona> = {
  L1: {
    name: 'Priya Sharma',
    role: 'SOC Team Lead — Round 1 · Basic Screening',
    voice: 'chuichui',
    speed: 1.05,
    intro:
      'Good morning, thanks for coming in. I am Priya, the team lead on the SOC floor. Think of this as round one of our technical interview — the basics first: fundamentals, alert triage, and how you think. Speak your answers out loud like we are sitting across the desk; pause when you need to, and think out loud. I care more about how you reason than how fast you answer. Let us begin.',
    handsOnRole: 'SOC Team Lead — Hands-on Triage Lab',
    handsOnIntro:
      'Good morning, thanks for coming in. I am Priya, the team lead on the SOC floor. This is the hands-on part of the interview for the Tier 1 analyst job: I will put real alerts in front of you — a phishing report, a failed-logon burst, a live PowerShell hit — and you walk me through exactly what you do: your searches, your artifacts, your calls, in order. Speak out loud and think step by step; I am grading how you work the console, not what you memorized. Let us start with a real one.',
    ackVariants: [
      'Good — that is exactly how I would want it handled on my floor.',
      'Right. Clear priorities, and you kept the business in mind.',
      'Nicely put. That is a confident Tier 1 answer.',
      'Okay, that works. You will go far with that instinct.',
    ],
    gradeStyle:
      'You are a SOC team lead screening an entry-level Tier 1 analyst candidate in round one of a technical interview. Grade STRICTLY like a real panel: vague or evasive answers score under 40; concrete, structured, honest answers score over 80. Reward correct fundamentals, named tools and event IDs, and a calm triage mindset.',
  },
  L2: {
    name: 'Marcus Webb',
    role: 'Senior Incident Responder — Round 2 · Mid-Level Panel',
    voice: 'xiaochen',
    speed: 1.0,
    intro:
      'Thanks for making time. I am Marcus, I run incident response here. You cleared the basics; this is round two, the mid-level panel — real investigations: scoping, lateral movement, containment calls, and talking to stakeholders while everything is on fire. Expect follow-ups; that is how the real job works. Answer out loud, take your time. Let us begin.',
    handsOnRole: 'Senior Incident Responder — Hands-on Investigation Lab',
    handsOnIntro:
      'Thanks for making time. I am Marcus, I run incident response here. This is the hands-on round for the Tier 2 investigator job: real cases, live consoles. I will seat you on a beaconing host, a suspected pass-the-hash, a compromised mailbox — and you walk me through the investigation exactly as you would run it: scope, pivots, artifacts, containment, in order, with the why at every step. Precision beats speed; take your time. Let us open the first case.',
    ackVariants: [
      'Solid. You have clearly worked incidents, not just read about them.',
      'Good. That is the level of detail I expect from a Tier 2.',
      'Mm-hm. You scoped it right and said why in the same breath.',
      'That tracks. I would sign off on that call.',
    ],
    gradeStyle:
      'You are a senior incident responder on the panel for a Tier 2 role, round two of a technical interview. Grade STRICTLY like a real panel: vague or evasive answers score under 40; answers that show scoping discipline, artifact-level detail, containment trade-offs and stakeholder communication score over 80.',
  },
  L3: {
    name: 'Dr. Elena Vasquez',
    role: 'Principal Hunter & Detection Lead — Round 3 · Advanced Deep Dive',
    voice: 'kazi',
    speed: 0.98,
    intro:
      'Appreciate you sitting down. I am Elena — I lead hunting and detection engineering. Welcome to round three, the advanced round. I care less about tool names and more about how you think: hypotheses, telemetry, failure modes, and what you would measure. Answer in your own words, out loud — and if you disagree with me, say so. That is a hire signal, not a risk. We will start steady and get harder. Begin when ready.',
    handsOnRole: 'Principal Hunter & Detection Lead — Hands-on Hunt Lab',
    handsOnIntro:
      'Appreciate you sitting down. I am Elena — I lead hunting and detection engineering. This is the hands-on deep dive for the senior job: I will ask you to design hunts, build detections end to end, and work C2 and malware triage with me live — hypotheses, telemetry, validation, measurement. Answer out loud, whiteboard thinking allowed, and push back where you disagree; I want to see how you actually work, not how you rehearsed. We will start steady and get harder. Begin when ready.',
    ackVariants: [
      'Good. That is the level of thinking this team runs on.',
      'Exactly — you attacked the assumption instead of the symptom.',
      'Right. Measurable, falsifiable, honest about the gaps.',
      'Yes. That is a principal-level instinct.',
    ],
    gradeStyle:
      'You are a principal threat hunter and detection lead interviewing a Tier 3 candidate in round three, the advanced round of a technical interview. Grade STRICTLY like a real panel: buzzword answers score under 40; answers that show methodology, telemetry awareness, statistical thinking, honest failure modes and measurable outcomes score over 80.',
  },
}

/* ---------------- fallback probes (offline follow-ups) ---------------- */

export const TRACK_PROBES: Record<InterviewLevel, Record<string, string[]>> = {
  L1: {
    foundations: ['Give me one concrete example of where that control fails in practice.'],
    networking: ['Name the port or protocol you would see that traffic on, and how you would confirm it.'],
    'windows-ad': ['Which Windows event ID or log would you check first for that, and why that one?'],
    siem: ['If your SIEM had no rule for that today, how would you hunt for it manually?'],
    triage: ['Walk me through your very first click in the console when that alert lands.'],
    phishing: ['How would you find out whether anyone else in the company received the same email?'],
    malware: ['How do you tell whether the malware actually executed, or was just blocked?'],
    ir: ['Who do you notify, in what order, and what do you say to them?'],
    behavioral: ['Give me the specific thing you changed after that experience.'],
  },
  L2: {
    investigation: ['What artifact would prove you wrong here — and where exactly does it live?'],
    lateral: ['Which event IDs and log sources would you pivot on to confirm that?'],
    ransomware: ['What do you do in the first five minutes, before anyone senior responds?'],
    cloud: ['Which log would you query first — name the actual table or log source.'],
    forensics: ['What is the order of volatility argument for your first collection step?'],
    queries: ['What would your query miss — a legit pattern that looks identical to this?'],
    comms: ['Draft the one-line status update you would send leadership mid-incident.'],
  },
  L3: {
    hunting: ['State your hunt hypothesis in one sentence, including the data set you would stack.'],
    'detection-eng': ['How do you measure whether that detection is actually working in production?'],
    intel: ['Where does that intelligence indicator sit on the Pyramid of Pain, and why does that matter?'],
    'malware-analysis': ['What would the sandbox NOT show you, and how would you get it?'],
    c2: ['How would a sophisticated actor defeat exactly that detection?'],
    cloud: ['Which telemetry gap would blind this detection, and how would you close it?'],
    program: ['What number would you put in front of leadership to justify that investment?'],
  },
}

/* ---------------- session builder ---------------- */

/** Simple seeded RNG so a panel can be reproducible (tests) while
 *  production sessions pass Math.random for fresh panels each run. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fisher–Yates with an injectable RNG. */
function shuffle<T>(arr: T[], rand: () => number): T[] {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/** Build an ordered panel for a level+length+mode: difficulty ramps basic →
 *  intermediate → advanced; no duplicate ids; same-track repeats are
 *  spread out where the band allows. mode='hands-on' draws ONLY from the
 *  hands-on investigation banks. */
export function buildPanel(level: InterviewLevel, length: string, rand: () => number = Math.random, mode: PanelMode = 'knowledge'): BankQuestion[] {
  const bank = mode === 'hands-on' ? HANDS_ON_BANKS[level] : BANKS[level]
  const mix = panelLength(length).mix
  const bands: Array<[InterviewDifficulty, number]> = [
    ['basic', mix.basic],
    ['intermediate', mix.intermediate],
    ['advanced', mix.advanced],
  ]
  const picked: BankQuestion[] = []
  const usedIds = new Set<string>()
  for (const [diff, want] of bands) {
    const pool = shuffle(
      bank.filter((q) => q.difficulty === diff && !usedIds.has(q.id)),
      rand,
    )
    let taken = 0
    let lastTrack: string | null = null
    // first pass: prefer alternating tracks within the band
    for (let round = 0; round < 3 && taken < want; round++) {
      for (const q of pool) {
        if (taken >= want) break
        if (usedIds.has(q.id)) continue
        if (round < 2 && q.track === lastTrack) continue
        picked.push(q)
        usedIds.add(q.id)
        lastTrack = q.track
        taken++
      }
    }
  }
  return picked
}

/* ---------------- deterministic offline scorer ---------------- */

/** Keyword-rubric scoring for when the AI panel is unavailable:
 *  substance = rubric hits, floor for length, penalty for one-liners. */
export function rubricScore(rubric: string[], answer: string): { score: number; feedback: string } {
  const text = (answer ?? '').toLowerCase()
  const words = text.split(/\s+/).filter(Boolean).length
  if (words < 8) {
    return {
      score: 15,
      feedback:
        'Too thin for a spoken answer — the panel needs your reasoning, not a headline. Name the evidence, the decision, the trade-off, and speak for at least twenty seconds.',
    }
  }
  const hits = rubric.filter((k) => text.includes(k)).length
  const coverage = hits / Math.max(1, rubric.length)
  const lengthFactor = Math.min(1, words / 80)
  const score = Math.round(Math.min(100, 25 + coverage * 55 + lengthFactor * 20))
  const verdict =
    score >= 80
      ? 'Strong answer — structured and evidence-based.'
      : score >= 55
        ? 'Decent, but it stays surface-level. Push one layer deeper into the why.'
        : 'Weak — the panel would probe this. What evidence drives the call?'
  return {
    score,
    feedback: `${verdict} (rubric hits: ${hits}/${rubric.length}${score < 80 ? ` — look for: ${rubric.slice(0, 3).join(', ')}` : ''})`,
  }
}

/* ---------------- bank stats (landing page, no prompts) ---------------- */

export interface BankStats {
  total: number
  byLevel: Record<InterviewLevel, number>
  bySource: Record<BankSource, number>
  tracksByLevel: Record<InterviewLevel, string[]>
  /** v32: the hands-on investigation banks, counted separately. */
  handsOn: { total: number; byLevel: Record<InterviewLevel, number> }
}

export function bankStats(): BankStats {
  const all = [...L1_BANK, ...L2_BANK, ...L3_BANK]
  const bySource: Record<BankSource, number> = { guide: 0, playbook: 0, field: 0 }
  const tracksByLevel: Record<InterviewLevel, string[]> = { L1: [], L2: [], L3: [] }
  for (const q of all) bySource[q.source] += 1
  for (const lvl of Object.keys(BANKS) as InterviewLevel[]) {
    tracksByLevel[lvl] = [...new Set(BANKS[lvl].map((q) => q.track))]
  }
  return {
    total: all.length,
    byLevel: { L1: L1_BANK.length, L2: L2_BANK.length, L3: L3_BANK.length },
    bySource,
    tracksByLevel,
    handsOn: {
      total: L1_HANDS_ON.length + L2_HANDS_ON.length + L3_HANDS_ON.length,
      byLevel: { L1: L1_HANDS_ON.length, L2: L2_HANDS_ON.length, L3: L3_HANDS_ON.length },
    },
  }
}
