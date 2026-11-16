// ============================================================
// CyberRange SOC — v38 Interview Room: question bank index
// Three tiered knowledge banks (L1 / L2 / L3), each entry
// sourced from the analyst's own study guides ('guide' |
// 'playbook') or field-tested real-world panel questions
// ('field'), PLUS the v32 hands-on investigation banks. The
// bank is deterministic and server-side only: prompts cross
// the API, goodAnswer/rubric NEVER do.
//
// v38 MERGED INTERVIEW PROCESS: each level runs its OWN
// multi-round process — knowledge and hands-on are no longer
// two separate formats. buildProcess() assembles one
// continuous interview per level: a knowledge screen, a
// hands-on lab, then a capstone deep-dive that mixes advanced
// knowledge with a final hands-on case.
//
// v39 QUESTION SYSTEM — the ramp, like a real company interview:
// the process starts from the BASICS and climbs. Round 1 asks the
// basics of EVERY topic area (one warm-up per topic, walked in a
// fixed curriculum order — fundamentals first, judgment last);
// Round 2 climbs through live cases (basic → intermediate →
// advanced); Round 3 is the advanced capstone. Topics are never
// shuffled randomly and difficulty never zig-zags — one band at
// a time, curriculum order inside the band.
// ============================================================

import { L1_BANK } from './interview-bank-l1'
import { L2_BANK } from './interview-bank-l2'
import { L3_BANK } from './interview-bank-l3'
import { HANDS_ON_PROBES, L1_HANDS_ON, L2_HANDS_ON, L3_HANDS_ON } from './interview-bank-hands-on'
import { rubricCoverage } from './interview-match'
import {
  PERSONA_COPY, PROCESS_LENGTHS, ROUND_SPECS,
  processLength, processTotal, roundMix,
  type InterviewLevelId, type PersonaCopy, type ProcessLength, type RoundKind, type RoundSpec,
} from './interview-persona'

export type InterviewLevel = InterviewLevelId
export type InterviewDifficulty = 'basic' | 'intermediate' | 'advanced'
/** v78: 'resume' — questions derived from the candidate's uploaded
 *  resume, merged into the process rounds by the room route. */
export type BankSource = 'guide' | 'playbook' | 'field' | 'resume'
export type { RoundKind, RoundSpec, ProcessLength }
export { PROCESS_LENGTHS, processLength, processTotal, roundMix }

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

/** The hands-on investigation banks — drawn by the LAB round (and the
 *  capstone's hands-on half) of the merged process. Re-exported for tests
 *  and the room route. */
export const HANDS_ON_BANKS: Record<InterviewLevel, BankQuestion[]> = {
  L1: L1_HANDS_ON,
  L2: L2_HANDS_ON,
  L3: L3_HANDS_ON,
}

export { HANDS_ON_PROBES }

export const TRACK_META: Record<string, string> = {
  /** v78: the resume track — questions built from the candidate's own
   *  uploaded resume (claims, tools, record reconciliation). */
  resume: 'Your Resume',
  foundations: 'Foundations',
  networking: 'Networking',
  'windows-ad': 'Windows & AD',
  siem: 'SIEM & Tooling',
  triage: 'Triage Judgment',
  phishing: 'Phishing',
  malware: 'Malware',
  ir: 'Incident Response',
  behavioral: 'Behavioral',
  webapp: 'Web App Security',
  crypto: 'Cryptography',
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

/* ---------------- panel personas (copy in interview-persona.ts) ---------------- */

export interface PanelPersona extends PersonaCopy {
  /** Server-only grading directive — NEVER crosses to the client. */
  gradeStyle: string
}

/** Voice picks are measured, not guessed (scripts/measure-tts.ts +
 *  measure-pitch.ts): xiaochen is the only male-range voice (F0 ≈ 127 Hz
 *  — Marcus); chuichui is the crispest/loudest female voice (RMS 0.111,
 *  155 wpm — Priya's energy); kazi is measured and deliberate (214 Hz,
 *  133 wpm — Elena's precision). Quiet voices are loudness-normalized
 *  server-side by the voice route. */
export const LEVEL_PERSONA: Record<InterviewLevel, PanelPersona> = {
  L1: {
    ...PERSONA_COPY.L1,
    gradeStyle:
      'You are a SOC team lead screening an entry-level Tier 1 analyst candidate in round one of a technical interview. Grade STRICTLY like a real panel: vague or evasive answers score under 40; concrete, structured, honest answers score over 80. Reward correct fundamentals, named tools and event IDs, and a calm triage mindset.',
  },
  L2: {
    ...PERSONA_COPY.L2,
    gradeStyle:
      'You are a senior incident responder on the panel for a Tier 2 role, round two of a technical interview. Grade STRICTLY like a real panel: vague or evasive answers score under 40; answers that show scoping discipline, artifact-level detail, containment trade-offs and stakeholder communication score over 80.',
  },
  L3: {
    ...PERSONA_COPY.L3,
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
    webapp: ['How would that attack show up in the web or proxy logs — name the pattern you would search for.'],
    crypto: ['Where does that show up in YOUR daily work — name one artifact you would handle differently because of it.'],
    intel: ['How would you turn that into something actionable on your shift — name the exact next step.'],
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

/* ---------------- process builder ---------------- */

export interface ProcessRound extends RoundSpec {
  /** Server-only: includes goodAnswer + rubric. */
  questions: BankQuestion[]
}

export interface BuiltProcess {
  rounds: ProcessRound[]
  /** Flat ordered question list (round 1 → 2 → 3). */
  questions: BankQuestion[]
}

function orderOf(d: InterviewDifficulty): number {
  return d === 'basic' ? 0 : d === 'intermediate' ? 1 : 2
}

/** Take `want` questions from one difficulty band of a bank, alternating
 *  tracks where the band allows. Deterministic given `rand`. */
function takeBand(bank: BankQuestion[], diff: InterviewDifficulty, want: number, usedIds: Set<string>, rand: () => number): BankQuestion[] {
  if (want <= 0) return []
  const pool = shuffle(
    bank.filter((q) => q.difficulty === diff && !usedIds.has(q.id)),
    rand,
  )
  const picked: BankQuestion[] = []
  let lastTrack: string | null = null
  for (let pass = 0; pass < 4 && picked.length < want; pass++) {
    for (const q of pool) {
      if (picked.length >= want) break
      if (usedIds.has(q.id) || picked.includes(q)) continue
      if (pass < 2 && q.track === lastTrack) continue
      picked.push(q)
      usedIds.add(q.id)
      lastTrack = q.track
    }
  }
  return picked
}

/** v39 CURRICULUM ORDER — the sequence a real company interview walks the
 *  topics: definitions before estate, estate before attack classes, attack
 *  classes before judgment. Round 1 follows THIS order — never a random
 *  topic shuffle — and the hands-on lab tracks are appended in their
 *  natural bench order (scope → investigate → contain, hunt → build).
 *  A track not listed sorts after the listed ones, stably. */
export const CURRICULUM: Record<InterviewLevel, string[]> = {
  L1: [
    'foundations', 'networking', 'windows-ad', 'crypto', 'webapp', 'malware',
    'siem', 'triage', 'phishing', 'ir', 'intel', 'behavioral',
    'ho-phishing', 'ho-triage', 'ho-siem', 'ho-edr', 'ho-escalation',
  ],
  L2: [
    'investigation', 'lateral', 'ransomware', 'cloud', 'forensics', 'queries', 'comms',
    'ho-scope', 'ho-lateral', 'ho-contain', 'ho-forensics', 'ho-cloud', 'ho-ransomware',
  ],
  L3: [
    'hunting', 'detection-eng', 'intel', 'malware-analysis', 'c2', 'cloud', 'program',
    'ho-hunt-design', 'ho-detection-build', 'ho-telemetry', 'ho-c2', 'ho-malware',
  ],
}

function curriculumPos(level: InterviewLevel, track: string): number {
  const i = CURRICULUM[level].indexOf(track)
  return i === -1 ? CURRICULUM[level].length : i
}

/** Build the v39 MERGED interview process for a level+length: THREE
 *  separate rounds that ramp like a real company interview —
 *  Round 1: the basics of EVERY topic area (one warm-up per topic, walked
 *  in curriculum order; any spare slots step up to intermediate),
 *  Round 2: the hands-on lab, cases climbing basic → intermediate → advanced,
 *  Round 3: the capstone — advanced knowledge interleaved with advanced cases.
 *  Difficulty never zig-zags inside a round and topics are never shuffled
 *  across bands: one band at a time, curriculum order inside the band. */
export function buildProcess(level: InterviewLevel, length: string, rand: () => number = Math.random): BuiltProcess {
  const mix = roundMix(level, length)
  const usedIds = new Set<string>()
  const rounds: ProcessRound[] = []

  /**
   * Order a round's questions by difficulty ONLY (stable sort): basic →
   * intermediate → advanced. The build already constructs every band in
   * curriculum order (Round 1's walk, the lab's band climb, the capstone's
   * knowledge↔case interleave), so a difficulty-only sort keeps those
   * orders intact while guaranteeing difficulty never zig-zags.
   */
  const rampSort = (qs: BankQuestion[]) =>
    qs.sort((a, b) => orderOf(a.difficulty) - orderOf(b.difficulty))

  for (const spec of ROUND_SPECS[level]) {
    const qs: BankQuestion[] = []
    if (spec.kind === 'knowledge') {
      // Round 1 — the basics of EVERYTHING, like a real company screen:
      // walk the curriculum topic by topic, one warm-up basic per area in
      // interview order; only when every area has had its basic do spare
      // slots step up to intermediate. The whole round stays one band.
      const bank = BANKS[level]
      const tracks = [...new Set(bank.map((q) => q.track))].sort(
        (a, b) => curriculumPos(level, a) - curriculumPos(level, b),
      )
      for (const diff of ['basic', 'intermediate'] as InterviewDifficulty[]) {
        for (const t of tracks) {
          if (qs.length >= mix.r1) break
          const pick = shuffle(
            bank.filter((q) => q.track === t && q.difficulty === diff && !usedIds.has(q.id)),
            rand,
          )[0]
          if (pick) {
            qs.push(pick)
            usedIds.add(pick.id)
          }
        }
        if (qs.length >= mix.r1) break
      }
    } else if (spec.kind === 'hands-on') {
      // Round 2 — the lab: cases climb basic → intermediate → advanced in
      // order (the round IS the ramp: b…b i…i a…a).
      const counts: Array<[InterviewDifficulty, number]> = [
        ['basic', Math.ceil(mix.r2 / 3)],
        ['intermediate', mix.r2 - Math.ceil(mix.r2 / 3) - Math.floor(mix.r2 / 3)],
        ['advanced', Math.floor(mix.r2 / 3)],
      ]
      for (const [diff, n] of counts) {
        qs.push(
          ...takeBand(HANDS_ON_BANKS[level], diff, n, usedIds, rand).sort(
            (a, b) => curriculumPos(level, a.track) - curriculumPos(level, b.track),
          ),
        )
      }
    } else {
      // Round 3 — capstone: advanced knowledge interleaved with advanced
      // cases; both halves walk the curriculum (the round stays advanced).
      const ki = takeBand(BANKS[level], 'advanced', mix.r3k, usedIds, rand).sort(
        (a, b) => curriculumPos(level, a.track) - curriculumPos(level, b.track),
      )
      const hi = takeBand(HANDS_ON_BANKS[level], 'advanced', mix.r3h, usedIds, rand).sort(
        (a, b) => curriculumPos(level, a.track) - curriculumPos(level, b.track),
      )
      while (ki.length || hi.length) {
        if (ki.length) qs.push(ki.shift()!)
        if (hi.length) qs.push(hi.shift()!)
      }
    }
    rampSort(qs)
    rounds.push({ ...spec, questions: qs })
  }

  const questions = rounds.flatMap((r) => r.questions)
  return { rounds, questions }
}

/* ---------------- v78: resume merge ---------------- */

/** Merge resume-derived questions into a built process — NOT a separate
 *  round or mode: each resume question slots into the round where its kind
 *  naturally belongs, positioned like a real panel reads a resume (after
 *  the warm-ups, before the hardest material — the panel has been reading
 *  your resume while you answered the basics):
 *    rs-claim-*  (the "you wrote this, defend it" deep-dive) → Round 1,
 *                AFTER the curriculum walk so the screen still opens with
 *                the basics of everything
 *    rs-tool-*   (tool-grounded operational)                  → Round 2 lab,
 *                inserted mid-lab (warm-up case → resume tool → ramp)
 *    rs-record-* (resume-vs-simulation-record, L2/L3)         → Round 3
 *                capstone, as the final question — the classic
 *                "last consistency check" real panels end on
 *  Bank questions are never displaced — resume questions ADD to the
 *  process, so the deterministic backbone stays intact offline. */
export function mergeResumeQuestions(process: BuiltProcess, resumeQs: BankQuestion[]): BuiltProcess {
  if (!resumeQs.length) return process
  const rounds = process.rounds.map((r) => ({ ...r, questions: [...r.questions] }))
  const find = (idPrefix: string) => resumeQs.find((q) => q.id.startsWith(idPrefix))

  // Round 1 — claim deep-dive lands after the basics walk (position 2+,
  // or last if the screen is short)
  const claim = find('rs-claim-')
  if (claim && rounds[0]) {
    const pos = Math.min(Math.max(1, rounds[0].questions.length - 1), Math.max(1, 2))
    rounds[0].questions.splice(pos, 0, claim)
  }

  // Round 2 — the tool question slots mid-lab, after the warm-up band
  const tool = find('rs-tool-')
  if (tool && rounds[1]) {
    const pos = Math.max(1, Math.ceil(rounds[1].questions.length / 2))
    rounds[1].questions.splice(pos, 0, tool)
  }

  // Round 3 — the record reconciliation closes the capstone (last question)
  const rec = find('rs-record-')
  if (rec && rounds[2]) {
    rounds[2].questions.push(rec)
  }

  // any resume question that did not match a slot (shouldn't happen, but
  // the merge must never silently DROP a question) → append to round 1
  const placedIds = new Set([claim?.id, tool?.id, rec?.id].filter((x): x is string => typeof x === 'string'))
  for (const q of resumeQs) {
    if (!placedIds.has(q.id) && rounds[0]) rounds[0].questions.push(q)
  }

  return { rounds, questions: rounds.flatMap((r) => r.questions) }
}

/* ---------------- deterministic offline scorer ---------------- */

/** Concept-rubric scoring for when the AI panel is unavailable.
 *  v40: grades CONCEPTS, not keywords — the same semantic contract the
 *  AI panel is instructed with. "the attacker moved sideways to other
 *  machines" hits the "lateral movement" rubric entry via stemming and
 *  the security-domain synonym table (see interview-match.ts). Nobody
 *  recites the book in a spoken interview; the offline scorer must not
 *  punish them for it. */
export function rubricScore(rubric: string[], answer: string): { score: number; feedback: string } {
  const words = (answer ?? '').trim().split(/\s+/).filter(Boolean).length
  if (words < 8) {
    return {
      score: 15,
      feedback:
        'Too thin for a spoken answer — the panel needs your reasoning, not a headline. Name the evidence, the decision, the trade-off, and speak for at least twenty seconds.',
    }
  }
  const { hits, total } = rubricCoverage(rubric, answer)
  const coverage = hits / Math.max(1, total)
  const lengthFactor = Math.min(1, words / 80)
  const score = Math.round(Math.min(100, 25 + coverage * 55 + lengthFactor * 20))
  const verdict =
    score >= 80
      ? 'Strong answer — the concepts came through in your own words.'
      : score >= 55
        ? 'Decent, but it stays surface-level. Push one layer deeper into the why.'
        : 'Weak — the panel would probe this. What evidence drives the call?'
  return {
    score,
    feedback: `${verdict} (concepts covered: ${hits}/${total}${score < 80 ? ` — the panel was listening for: ${rubric.slice(0, 3).join(', ')}` : ''})`,
  }
}

/* ---------------- bank stats (landing page, no prompts) ---------------- */

export interface BankStats {
  total: number
  byLevel: Record<InterviewLevel, number>
  bySource: Record<BankSource, number>
  tracksByLevel: Record<InterviewLevel, string[]>
  /** v39: knowledge-bank size per difficulty band, per level — the room's
   *  round-plan cards show these as the pool each round samples from. */
  bandsByLevel: Record<InterviewLevel, Record<InterviewDifficulty, number>>
  /** v32: the hands-on investigation banks, counted separately. */
  handsOn: { total: number; byLevel: Record<InterviewLevel, number>; bandsByLevel: Record<InterviewLevel, Record<InterviewDifficulty, number>> }
}

export function bankStats(): BankStats {
  const all = [...L1_BANK, ...L2_BANK, ...L3_BANK]
  const bySource: Record<BankSource, number> = { guide: 0, playbook: 0, field: 0, resume: 0 }
  const tracksByLevel: Record<InterviewLevel, string[]> = { L1: [], L2: [], L3: [] }
  for (const q of all) bySource[q.source] += 1
  for (const lvl of Object.keys(BANKS) as InterviewLevel[]) {
    tracksByLevel[lvl] = [...new Set(BANKS[lvl].map((q) => q.track))]
  }
  const bandsFor = (bank: BankQuestion[]): Record<InterviewDifficulty, number> => ({
    basic: bank.filter((q) => q.difficulty === 'basic').length,
    intermediate: bank.filter((q) => q.difficulty === 'intermediate').length,
    advanced: bank.filter((q) => q.difficulty === 'advanced').length,
  })
  return {
    total: all.length,
    byLevel: { L1: L1_BANK.length, L2: L2_BANK.length, L3: L3_BANK.length },
    bySource,
    tracksByLevel,
    bandsByLevel: { L1: bandsFor(L1_BANK), L2: bandsFor(L2_BANK), L3: bandsFor(L3_BANK) },
    handsOn: {
      total: L1_HANDS_ON.length + L2_HANDS_ON.length + L3_HANDS_ON.length,
      byLevel: { L1: L1_HANDS_ON.length, L2: L2_HANDS_ON.length, L3: L3_HANDS_ON.length },
      bandsByLevel: { L1: bandsFor(L1_HANDS_ON), L2: bandsFor(L2_HANDS_ON), L3: bandsFor(L3_HANDS_ON) },
    },
  }
}
