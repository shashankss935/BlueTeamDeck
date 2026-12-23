// ============================================================
// BlueTeamDeck SOC Simulator — v161 THE TEN-STAGE INVESTIGATION METHODOLOGY
// (V4 §6, Phase 2).
//
// The mentor's teaching spine — the 10-stage workflow the spec
// mandates:
//   1. Understand the alert
//   2. Identify why the detection triggered
//   3. Identify affected entities
//   4. Navigate to the relevant module
//   5. Investigate logs and evidence
//   6. Analyze and correlate findings
//   7. Validate the final verdict
//   8. Recommend response actions
//   9. Document and conclude the investigation
//  10. Test the user's understanding
//
// At each step the mentor explains (the spec's six per-step
// questions): what we are checking, why, where to find it, what
// evidence matters, what results indicate, what happens next.
//
// Guided vs Hands-On (§6A/§6B): guided leads with full narration +
// Tier-1 tool calls; hands-on gives the THREE-LEVEL HINT LADDER
// (nudge → pointer → walkthrough) and never leaks the verdict.
//
// Pure — the hub/route compose it; tests assert on it directly.
// ============================================================

import type { Difficulty } from './context-snapshot'

export interface MethodologyStage {
  /** 1-based stage number */
  n: number
  /** short stage name */
  name: string
  /** what we are checking — the teaching opener for this stage */
  what: string
  /** why this stage exists in the method */
  why: string
  /** where to find it (module + anchor hints) */
  where: string
  /** what evidence matters at this stage */
  evidence: string
  /** what the results indicate when they land */
  meaning: string
  /** what happens next (the bridge to the following stage) */
  next: string
}

export const METHODOLOGY_STAGES: MethodologyStage[] = [
  { n: 1, name: 'Understand the alert', what: 'what the alert claims at face value', why: 'a triage that skips what the detection actually measured produces confident nonsense', where: 'the alert row in Triage — title, severity, type', evidence: 'the alert description, detection rule, severity and priority', meaning: 'you now know what claim you are testing', next: 'find out WHY it fired' },
  { n: 2, name: 'Why the detection triggered', what: 'the rule or behavior that crossed a threshold', why: 'the trigger tells you which evidence will confirm or clear it', where: 'the alert detail — detection rule and thresholds', evidence: 'rule logic, event counts, the exact match condition', meaning: 'you know what a true positive would look like', next: 'identify the entities involved' },
  { n: 3, name: 'Identify affected entities', what: 'the users, hosts, IPs and files in play', why: 'entities are how you pivot — every later query keys on them', where: 'the alert fields — hostname, username, src/dst IP', evidence: 'entity values exactly as the alert states them', meaning: 'you have your pivot keys for the investigation', next: 'go to where the telemetry lives' },
  { n: 4, name: 'Navigate to the relevant module', what: 'the module that holds the evidence for this claim', why: 'evidence lives in different benches — wire, mail, endpoint, SIEM', where: 'Network Monitor, Mail & Malware, Telemetry or the SIEM Terminal', evidence: 'which module owns the log sources the alert cites', meaning: 'you are at the right bench with the right tools', next: 'pull the logs and evidence' },
  { n: 5, name: 'Investigate logs and evidence', what: 'the raw events around the entities', why: 'the alert is a summary; the events are the substance', where: 'SIEM Terminal queries, module panels, evidence tabs', evidence: 'log rows around the alert window for those entities', meaning: 'you have the factual record of what happened', next: 'correlate and analyze' },
  { n: 6, name: 'Analyze and correlate findings', what: 'how the pieces fit across sources', why: 'single-source conclusions collapse; correlation is the analyst edge', where: 'side-by-side in the modules, entity pivots, SIEM stats', evidence: 'cross-source agreement or disagreement on entities and times', meaning: 'you can tell which story the evidence supports', next: 'validate a verdict against it' },
  { n: 7, name: 'Validate the final verdict', what: 'malicious, benign, or inconclusive — with the evidence chain', why: 'the verdict is the deliverable; it must survive review', where: 'the verdict controls in Triage or the case room', evidence: 'the specific rows and findings that justify the call', meaning: 'a defensible disposition for the alert or case', next: 'recommend the response' },
  { n: 8, name: 'Recommend response actions', what: 'containment that matches the verdict', why: 'response follows evidence — never reflexive isolation', where: 'playbooks, the action controls on the alert', evidence: 'playbook steps matched to the confirmed technique', meaning: 'a proportionate action plan', next: 'document and conclude' },
  { n: 9, name: 'Document and conclude', what: 'the investigation record others can read', why: 'the next analyst inherits your case at shift end', where: 'case notes, handover, the incident record', evidence: 'timeline, findings, verdict rationale, actions taken', meaning: 'the investigation closes cleanly', next: 'check your own understanding' },
  { n: 10, name: 'Test your understanding', what: 'the check question that makes it stick', why: 'the method only transfers when the learner does the next bit of thinking', where: 'asked in the voice panel', evidence: 'whether the learner can name the next pivot', meaning: 'knowledge confirmed — or the gap found', next: 'the next investigation, with less scaffolding' },
]

export function stageAt(n: number): MethodologyStage | null {
  return METHODOLOGY_STAGES.find((s) => s.n === n) ?? null
}

export const FIRST_STAGE = 1
export const LAST_STAGE = METHODOLOGY_STAGES.length

/** Advance with bounds; null when the walkthrough already ended. */
export function nextStage(current: number): number | null {
  return current < LAST_STAGE ? current + 1 : null
}

/** One stage's full teaching script — the six questions the spec
 *  requires, as the mentor speaks it. Level-adapted: beginner gets
 *  the full script; advanced gets it lean (the spec's §6C). */
export function stageNarration(stage: MethodologyStage, level: Difficulty): string {
  const lead = `Stage ${stage.n} of 10, ${stage.name}. We are checking ${stage.what}.`
  if (level === 'beginner') {
    return `${lead} Why: ${stage.why}. Where to find it: ${stage.where}. The evidence that matters here: ${stage.evidence}. When the results land, they mean: ${stage.meaning}. Next: ${stage.next}.`
  }
  if (level === 'intermediate') {
    return `${lead} Check ${stage.where}, for ${stage.evidence}. ${stage.meaning}. Then ${stage.next}.`
  }
  return `${lead} ${stage.where}. ${stage.evidence}. ${stage.next}.`
}

/* ---------------- the hands-on hint ladder (§6B) ---------------- */
//
// Hint 1 — Nudge: conceptual clue. Hint 2 — Pointer: the panel or
// evidence to look at (may carry a Tier-1 highlight). Hint 3 —
// Walkthrough: the exact procedure, ONLY when requested. The ladder
// NEVER contains the verdict or ground-truth phrasing.

export type HintLevel = 1 | 2 | 3

export interface Hint {
  level: HintLevel
  kind: 'nudge' | 'pointer' | 'walkthrough'
  text: string
  /** hint 2 only: the data-soc-guide target the spotlight should hit */
  target?: string
}

export function hintForStage(stage: MethodologyStage, level: HintLevel, target?: string): Hint {
  if (level === 1) {
    return {
      level, kind: 'nudge',
      text: `Think about ${stage.what} first — ${stage.why}. What would you open to check it?`,
    }
  }
  if (level === 2) {
    return {
      level, kind: 'pointer', target: target ?? undefined,
      text: `Look in ${stage.where}. The evidence to weigh: ${stage.evidence}.`,
    }
  }
  return {
    level, kind: 'walkthrough',
    text: `Here is the procedure: open ${stage.where}; read ${stage.evidence}; judge what it indicates — ${stage.meaning}; then move to ${stage.next}.`,
  }
}

/** The hint budget per stage before the ladder auto-offers the
 *  walkthrough request (hands-on never auto-reveals level 3). */
export const HINTS_PER_STAGE = 2

/** Verdict-leak guard (Test 5): no hint text may contain the
 *  giveaway phrasing patterns of a final verdict. */
const LEAK_PATTERNS = /\b(this is|it is|the answer is)\s+(a\s+)?(true positive|false positive|malicious|benign)\b|\bground truth\b|\bisDecoy\b|\b__stage\b/i
export function hintLeaksVerdict(hintText: string): boolean {
  return LEAK_PATTERNS.test(hintText)
}

// ============================================================
// v215 BATCH 2 (B4) — THE GUIDE SCRIPT BRIDGE.
//
// "Voice Mentor consumes the same GuideScript (one source for text +
// voice)": the mentor's 10-stage tracker maps onto the universal
// 8-stage loop (MENTOR_STAGE_TO_LOOP), and when a GuideScript is in
// play the mentor's per-stage narration composes from THE SAME client
// half the Triage loop bar renders — mental model, socratic prompt,
// hint ladder, seat variants — so voice and UI never quote different
// teaching. The server half stays server-side (post-verdict only);
// the mentor never speaks the reveal pre-submission.
// ============================================================
import { MENTOR_STAGE_TO_LOOP, loopStage } from '../shared/guide-modes'
import type { GuideClientScript } from '../shared/guide-script'

/** Which loop stage a mentor stage teaches. */
export function loopStageForMentor(mentorStage: number): number {
  return MENTOR_STAGE_TO_LOOP[Math.max(1, Math.min(10, mentorStage))] ?? 1
}

/** Compose the mentor's stage narration from the SAME GuideScript the
 *  UI renders — one source for text + voice. Verdict-safe: reads only
 *  the client half. Returns null when no script is in play (the legacy
 *  METHODOLOGY_STAGES narration remains the fallback). */
export function narrationFromGuide(script: GuideClientScript, mentorStage: number): {
  spoken: string
  display: string
  loopStage: number
} | null {
  if (!script?.mentalModel) return null
  const loopN = loopStageForMentor(mentorStage)
  const stage = loopStage(loopN)
  const seat = script.seatVariants.L1 // the mentor teaches beginner L1s
  const spoken = `We are at stage ${loopN} of the loop — ${stage.title.toLowerCase()}. ${script.socraticPrompt}`
  const display = [
    `**${stage.n} · ${stage.title}** — ${stage.essence}`,
    '',
    `**Mental model:** ${script.mentalModel}`,
    script.estateNotes.lookalike ? `**Estate context:** ${script.estateNotes.lookalike}` : '',
    `**Your seat (L1):** ${seat}`,
    `**Where the record lives:** the Case File packet + the evidence tabs this stage's evidence map points at — read them on screen, don't transcribe.`,
  ].filter(Boolean).join('\n')
  return { spoken, display, loopStage: loopN }
}
