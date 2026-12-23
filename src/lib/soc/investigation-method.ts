import { GUIDE_LOOP } from './shared/guide-modes'
// ============================================================
// SOC Simulator — BlueTeamDeck investigation methodology — unified onto the v215 8-STAGE LOOP
// ------------------------------------------------------------
// A fresher-facing, NON-SPOILER investigation stepper informed by
// NIST SP 800-61r3 incident-handling phases and real SOC practice.
// The platform does NOT claim NIST mandates these exact seven steps.
//
// Design contract (P2 requirements):
//   • Each step teaches WHERE to look (exact tab + field), WHY analysts
//     check it, and what NORMAL vs. SUSPICIOUS looks like — process
//     coaching, never the current alert's verdict.
//   • "Take me there →" targets the existing data-soc-guide anchors
//     (38 registered across the triage module), so the voice mentor
//     reuses the exact same UI hooks.
//   • Each step carries a micro-check the learner performs to advance.
//   • Worked root-cause answers and full Response-Plan references stay
//     OUT of this stepper — they render in the post-verdict Debrief.
// ============================================================

export interface MethodStep {
  id: string
  title: string
  /** Where to look — exact tab/field name + the anchor to spotlight. */
  where: string
  /** The data-soc-guide anchor "Take me there" spotlights. */
  anchor: string
  /** Why SOC analysts check this — 1-2 plain-English sentences. */
  why: string
  /** Pattern cues: how NORMAL reads vs. how SUSPICIOUS reads. */
  normalVs: { normal: string; suspicious: string }
  /** The micro-check that unlocks the next step (displayed, self-ticked). */
  microCheck: string
}

export const INVESTIGATION_STEPS: MethodStep[] = (() => {
  // v215 BATCH 2 (B2): THE UNIVERSAL 8-STAGE LOOP — the v165 7-step coach
  // and the v161 10-stage mentor tracker both resolve onto this loop
  // (SEVEN_STEP_TO_LOOP / MENTOR_STAGE_TO_LOOP in guide-modes.ts). The
  // steps keep the v165 MethodStep contract so the coach UI, anchors and
  // tests carry over unchanged; the CONTENT is the loop's stage
  // teaching (Socratic, non-spoiler, on-screen-anchored).
  const whereByStage: Record<number, string> = {
    1: 'Alert header + Case File intake block — rule, source, product, estate, criticality, zone.',
    2: 'Case File baseline block + Context (HR/CMDB) tab — 30-day normal, change ticket, HR status.',
    3: 'Case File pivots + Logs tab — 2–3 adjacent-sensor records and the raw detection log.',
    4: 'Case File enrichment + Threat Intel view — geo/ASN, domain age, feed verdicts, scopes.',
    5: 'Entities tab + campaign peers — same user/host/token/indicator across the queue.',
    6: 'Verdict controls — disposition + confidence + the discriminating-evidence answer.',
    7: 'Packet tier actions + containment controls — reversible-first, seat-proportional.',
    8: 'Notes tab + escalation brief — evidence, reasoning, action, residual risk.',
  }
  const anchorByStage: Record<number, string> = {
    1: 'alerts.severity', 2: 'alerts.evidence', 3: 'alerts.evidence', 4: 'intel.lookup',
    5: 'alerts.entities', 6: 'alerts.verdict-controls', 7: 'alerts.verdict-controls', 8: 'alerts.verdict-controls',
  }
  const microByStage: Record<number, string> = {
    1: 'Say the rule, the asset and the estate out loud before opening any other tab.',
    2: 'Check the 30-day normal, the change ticket window and HR status — note which one rules the activity in or out.',
    3: 'Read pivots P1–P3 and the raw log; name the one record that disagrees with the summary, if any.',
    4: 'Enrich the strongest external indicator and record what came back — reputation, age, campaign.',
    5: 'List every peer alert on these entities (or explicitly note "no peers — isolated event").',
    6: 'State the disposition + the SINGLE record that decided it + what would prove you wrong.',
    7: 'Name one action your tier is authorized to take — reversible first, destructive only when it must be.',
    8: 'Write the note before moving on: who, what, when, verdict, deciding record, action, residual risk.',
  }
  return GUIDE_LOOP.map((stage) => ({
    id: stage.id,
    title: `${stage.n} · ${stage.title}`,
    where: whereByStage[stage.n],
    anchor: anchorByStage[stage.n],
    why: stage.essence,
    normalVs: {
      normal: stage.n === 2
        ? 'A covering ticket or documented window matches the activity; the 30-day normal already contains it.'
        : stage.n === 3
          ? 'Adjacent records AGREE with the alert summary — same story, same window, same entities.'
          : stage.n === 5
            ? 'The entity appears once, or peers are low-severity and days apart — routine business.'
            : 'The records are internally consistent: expected location, cadence, volume and authorization.',
      suspicious: stage.n === 2
        ? 'No ticket, a lookalike ticket, or HR/CMDB contradicts the activity — missing authorization IS the answer.'
        : stage.n === 3
          ? 'A pivot DISAGREES with the summary: different window, different host, or an instruction-shaped payload.'
          : stage.n === 5
            ? 'The same entity recurs across different rule types within hours — correlation, not coincidence.'
            : 'Fields that do not add up: impossible timing, off-hours bursts, unexpected geo or authority.',
    },
    microCheck: microByStage[stage.n],
  }))
})()

/** Anchors the "Take me there" buttons resolve against (registered v161 UI hooks). */
export const STEP_ANCHORS: Record<string, string> = {
  'alerts.severity': 'alerts.severity',
  'alerts.entities': 'alerts.entities',
  'alerts.evidence': 'alerts.evidence',
  'alerts.queue': 'alerts.queue',
  'alerts.verdict-controls': 'alerts.verdict-controls',
  'intel.lookup': 'intel.lookup',
  'intel.reputation': 'intel.reputation',
  'intel.enrichment': 'intel.enrichment',
}

/** The 3 learning levels (unified mode switcher). */
export type LearningMode = 'fresher' | 'checklist' | 'exam'

export const MODE_META: Record<LearningMode, { label: string; blurb: string }> = {
  fresher: { label: 'Fresher Walkthrough', blurb: 'Interactive step-by-step coach — the 7-step methodology, one step at a time, no verdict spoilers.' },
  checklist: { label: 'Checklist Practice', blurb: 'A live triage checklist that auto-ticks as you verify tabs and evidence; hints on demand.' },
  exam: { label: 'Shift Exam', blurb: 'Clean enterprise console — zero hints, SLA timer on. The senior walkthrough unlocks only in the Debrief.' },
}
