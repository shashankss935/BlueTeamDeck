// ============================================================
// v215 BATCH 2 (B2/B3) — GUIDE MODES + THE UNIVERSAL 8-STAGE LOOP.
//
// The one teaching contract every module consumes (Batch 2 ships the
// Triage implementation; Batches 5-10 reuse exactly this — no per-module
// reinvention):
//
// FOUR MODES (persisted globally + per module: Zustand + localStorage +
// profile; sent on every request as x-btd-guide-mode):
//   learn   — full guidance, loop always visible, free ladder, Reveal on
//             demand (surrender), expert path in Review, LOWER XP.
//   guided  — DEFAULT for new content: hints on demand with a VISIBLE
//             XP cost (H1 −2, H2 −5, H3 −10; Reveal = surrender: 0
//             verdict XP, debrief XP only).
//   solo    — zero hints, zero prompts, debrief after submit only.
//             MANDATORY for certification exams + graded panels.
//   review  — replay a completed attempt: learner path vs expert path,
//             evidence highlighted in order, traps annotated, retry
//             the same pattern in a new estate/seat.
//
// THE 8-STAGE LOOP (unifies the v165 7-step coach and the v161
// 10-stage mentor tracker — the display contract "displayed in every
// module"):
//   1 Intake · 2 Baseline & business · 3 Evidence pivots ·
//   4 Enrichment · 5 Scope / blast radius · 6 Verdict + confidence ·
//   7 Containment / escalation · 8 Closure notes
//
// Backwards compatible (rule 10): the legacy 'cr-soc-learning-mode'
// keys map onto the new modes (fresher→learn, checklist→guided,
// exam→solo) — no learner loses a setting. Dependency-free shared
// module: server, client and tests all import it.
// ============================================================

export type GuideMode = 'learn' | 'guided' | 'solo' | 'review'

export const GUIDE_MODES: GuideMode[] = ['learn', 'guided', 'solo', 'review']

/** Request wire keys (rule 8: stateless requests carry the mode). */
export const GUIDE_MODE_HEADER = 'x-btd-guide-mode'
export const GUIDE_MODE_PARAM = 'guideMode'
export const GUIDE_MODE_STORAGE = 'btd-guide-mode'

/** Legacy → new migration (localStorage keys preserved, never reused). */
const LEGACY_STORAGE = 'cr-soc-learning-mode'
const LEGACY_MAP: Record<string, GuideMode> = {
  fresher: 'learn', checklist: 'guided', exam: 'solo',
}

export function resolveGuideMode(raw: string | undefined | null, fallback: GuideMode = 'guided'): GuideMode {
  const k = (raw ?? '').trim().toLowerCase()
  return (GUIDE_MODES as string[]).includes(k) ? (k as GuideMode) : fallback
}

/** Fail-closed guide signal for AI surfaces: explicit OFF values
 *  (global OFF / certification / exam) must never default to guided.
 *  Returns the normalised signal, or undefined when the client sent
 *  nothing recognisable (callers then use their guided default). */
export function guideSignal(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const k = raw.trim().toLowerCase()
  if (!k) return undefined
  if (['off', 'guide-off', 'global-off', 'disabled', 'none'].includes(k)) return 'off'
  if (['certification', 'cert', 'exam'].includes(k)) return 'certification'
  if ((GUIDE_MODES as string[]).includes(k)) return k
  if (LEGACY_MAP[k]) return LEGACY_MAP[k]
  return undefined
}

/** True when the signal means zero AI help before verdict submission. */
export function guideIsOff(raw: unknown, postVerdict?: boolean): boolean {
  if (postVerdict) return false
  const k = guideSignal(raw)
  return k === 'solo' || k === 'off' || k === 'certification' || k === 'review'
}

/** Read the stored mode (client only; SSR-safe). Learns from the legacy
 *  key when the new one was never written. */
export function storedGuideMode(): GuideMode {
  if (typeof localStorage === 'undefined') return 'guided'
  const next = localStorage.getItem(GUIDE_MODE_STORAGE)
  if (next) return resolveGuideMode(next)
  const legacy = localStorage.getItem(LEGACY_STORAGE)
  if (legacy && LEGACY_MAP[legacy]) return LEGACY_MAP[legacy]
  return 'guided'
}

export function storeGuideMode(mode: GuideMode): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(GUIDE_MODE_STORAGE, mode)
}

export interface GuideModeSpec {
  key: GuideMode
  label: string
  blurb: string
  /** hints available at all (solo = none) */
  hints: boolean
  /** ladder is free (learn) or XP-priced (guided) */
  pricedLadder: boolean
  /** pre-submit Reveal allowed (learn = surrender) */
  revealAllowed: boolean
  /** the loop bar renders */
  loopVisible: boolean
  /** verdict XP multiplier — learn pays less for the same verdict */
  xpMultiplier: number
  /** expert path + full debrief available after completion */
  fullDebrief: boolean
}

export const GUIDE_MODE_SPECS: Record<GuideMode, GuideModeSpec> = {
  learn: {
    key: 'learn', label: 'Learn',
    blurb: 'Full guidance: the 8-stage loop always shown, hints free, Reveal on demand (surrender), expert path in Review. Lower XP — the teaching is the reward.',
    hints: true, pricedLadder: false, revealAllowed: true, loopVisible: true, xpMultiplier: 0.6, fullDebrief: true,
  },
  guided: {
    key: 'guided', label: 'Guided',
    blurb: 'Hints on demand with a visible XP cost — H1 −2, H2 −5, H3 −10. Reveal = surrender: no verdict XP, debrief XP only. The default for new content.',
    hints: true, pricedLadder: true, revealAllowed: true, loopVisible: true, xpMultiplier: 1, fullDebrief: true,
  },
  solo: {
    key: 'solo', label: 'Solo',
    blurb: 'Clean console: no hints, no prompts, no loop bar. The full debrief lands after submission. Certification exams and graded panels always run Solo.',
    hints: false, pricedLadder: false, revealAllowed: false, loopVisible: false, xpMultiplier: 1, fullDebrief: true,
  },
  review: {
    key: 'review', label: 'Review',
    blurb: 'Replay a completed attempt: your path beside the expert path, evidence in the order that decided it, traps annotated. Retry the same pattern in a new estate or seat.',
    hints: false, pricedLadder: false, revealAllowed: false, loopVisible: true, xpMultiplier: 0, fullDebrief: true,
  },
}

/** The hint ladder pricing (B3): H1 direction −2, H2 evidence −5,
 *  H3 interpretation −10. Learn mode: free. Reveal = surrender. */
export const HINT_PRICE: Record<1 | 2 | 3, number> = { 1: 2, 2: 5, 3: 10 }

// ---------------- the universal 8-stage loop ----------------

export interface LoopStage {
  n: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
  id: string
  title: string
  /** one-line what this stage IS (the loop bar chip tooltip) */
  essence: string
  /** the Socratic opening question every module's stage 1..8 shares */
  question: string
}

export const GUIDE_LOOP: LoopStage[] = [
  { n: 1, id: 'intake', title: 'Intake', essence: 'What fired, on what, where — severity is queue priority, not a verdict.', question: 'What exactly does this detection claim, and which asset, account and zone did it touch?' },
  { n: 2, id: 'baseline', title: 'Baseline & business', essence: 'The 30-day normal, the change ticket, the business reason.', question: 'Is this activity NORMAL for this estate — and is there a change ticket or window that covers it?' },
  { n: 3, id: 'pivots', title: 'Evidence pivots', essence: '2–3 correlated records from adjacent sensors.', question: 'Which adjacent-sensor records agree or disagree with this story — and which one decides it?' },
  { n: 4, id: 'enrichment', title: 'Enrichment', essence: 'Geo, ASN, domain age, intel, scopes — inform, never decide alone.', question: 'What does external context say about the indicators — and how much should it move you?' },
  { n: 5, id: 'scope', title: 'Scope / blast radius', essence: 'Same user, host, token, indicator or campaign anywhere else?', question: 'If this is real, what else is affected — and where would the same pattern appear?' },
  { n: 6, id: 'verdict', title: 'Verdict + confidence', essence: 'Disposition with the discriminating evidence and a falsification condition.', question: 'What is your disposition, which SINGLE record decided it, and what would prove you wrong?' },
  { n: 7, id: 'containment', title: 'Containment / escalation', essence: 'Reversible-first, seat-proportional — or a clean handoff.', question: 'What is the proportionate action for YOUR seat — and what escalates cleanly to the next tier?' },
  { n: 8, id: 'closure', title: 'Closure notes', essence: 'Evidence, reasoning, action, residual risk, tuning feedback.', question: 'What does the next analyst need to read to inherit this case without asking you anything?' },
]

export function loopStage(n: number): LoopStage {
  return GUIDE_LOOP[Math.max(0, Math.min(7, n - 1))]
}

/* ---- the v161 → v165 unification map: the old surfaces resolve onto
 * the 8-stage loop so no existing anchor or telemetry breaks. The 10-stage
 * mentor collapses into it (stage 10's "test understanding" is the
 * debrief; stage 4's navigation is the module hop inside pivots). */
export const MENTOR_STAGE_TO_LOOP: Record<number, number> = {
  1: 1, 2: 1, 3: 3, 4: 3, 5: 3, 6: 6, 7: 6, 8: 7, 9: 8, 10: 8,
}
/** v165 7-step ids → loop stage numbers (display compatibility). */
export const SEVEN_STEP_TO_LOOP: Record<string, number> = {
  'read-detection': 1, 'entity-activity': 5, 'business-context': 2,
  'raw-logs': 3, 'enrich': 4, 'classify': 6, 'document': 8,
}

// ---------------- debrief record ----------------

export interface GuideUsage {
  mode: GuideMode
  /** stage numbers the learner VISITED (a tab/packet section opened) */
  stagesVisited: number[]
  /** stages skipped on the way to the verdict */
  stagesSkipped: number[]
  /** hint rungs requested, in order */
  hints: Array<{ stage: number; rung: 1 | 2 | 3; at: string }>
  /** Learn/Guided surrender (pre-submit reveal) */
  surrendered: boolean
  /** submit-gate answers (stage 6): the discriminating evidence line */
  discriminatingEvidence: string
  /** stated confidence at submit */
  confidence: number | null
}

export interface GuideDebrief {
  usage: GuideUsage
  /** ground truth was correct? (filled at classify time, server-side) */
  correct: boolean
  /** calibration verdict: calibrated / over / under */
  calibration: 'calibrated' | 'over' | 'under'
  /** learner's stage order vs the expert 1..8 path */
  learnerPath: number[]
  /** the expert path with per-stage evidence refs */
  expertPath: Array<{ stage: number; note: string }>
  /** evidence the learner did NOT touch before the verdict */
  missedEvidence: string[]
  /** the discriminating record, named for the takeaway */
  discriminator: string
  /** 2-4 named traps for this alert family */
  commonMistakes: string[]
  /** the one-line takeaway pattern */
  takeaway: string
  /** the next rep: same pattern, new estate/seat suggestion */
  nextRep: string
  /** epoch ms spent from intake to verdict (loop health metric) */
  durationMs: number | null
}
