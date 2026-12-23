// v119 — Level-specific investigation tracks for the Practice walker.
//
// WHY: v114/v118 walked EVERY alert through the same 7 steps, but a
// real SOC runs three different games: an L1 triager has minutes per
// alert and decides "close or escalate"; an L2 analyst owns the full
// investigation loop; an L3 responder hunts the whole estate and
// eradicates. Same spine, different depth — now explicit:
//   L1 TRIAGE   — 5 steps: read → enrich → spot-check scope → escalate-or-close → triage note
//   L2 INVESTIGATE — 7 steps: the universal loop incl. timeline + hypotheses
//   L3 IR / HUNT — 9 steps: adds full-estate retro-hunt and eradication
//
// Pure data + one pure builder (practiceStepsForLevel). v120: the track
// is the alert's own level suitability (`levels`), not the lens level.

import type { PracticeAlertLike, PracticeStep } from './methodology'
import { INVESTIGATION_PLAYBOOK, lensForAlert, trackLevelFor } from './methodology'

export type TrackLevel = 'L1' | 'L2' | 'L3'

export interface LevelStepSpec {
  id: string
  name: string
  /** what this step is FOR at this level — the teaching frame */
  frame: string
  /** how — the actions, level-appropriate */
  how: string
  /** the level’s pitfall at this step */
  pitfall: string
}

export interface TrackMeta {
  level: TrackLevel
  name: string
  blurb: string
  /** what "done" means at this level */
  mission: string
}

// ---------------------------------------------------------------
// The three tracks — steps in working order per level.
// ---------------------------------------------------------------
export const LEVEL_PLAYBOOKS: Record<TrackLevel, LevelStepSpec[]> = {
  L1: [
    { id: 'read', name: 'Read & Triage-Rate', frame: 'What is claimed, who is it about, and how urgent is it?', how: 'One sentence for the claim; list the named entities; note the source product and severity. Time-box: 2–3 minutes.', pitfall: 'Reading the title and jumping to close-or-escalate — the entities and description decide, not the headline.' },
    { id: 'enrich', name: 'Quick Enrich', frame: 'One or two lookups that change the close/escalate call — no more.', how: 'Intel verdict on the one external entity; is the account a normal user, a service account, a VIP? Stop after that.', pitfall: 'Drowning in enrichment — an L1 call needs the entity verdict and the account role, not the whole toolkit.' },
    { id: 'correlate', name: 'Spot-Check Scope', frame: 'Is this alert alone, or the visible piece of more?', how: 'Pivot the primary entity once: how many other alerts carry it? Many means campaign — that changes the escalation.', pitfall: 'Trusting the queue because it looks quiet — the pivot drawer, not the queue, says whether this is one alert or ten.' },
    { id: 'decide', name: 'Escalate or Close', frame: 'L1 does not own containment — L1 owns the routing call.', how: 'Close: benign with a one-line why. Escalate: to L2 with the evidence attached (pivot findings, intel verdict), not just the alert id.', pitfall: 'Escalating on fear and queue pressure instead of evidence — an escalation without findings just moves the work.' },
    { id: 'document', name: 'Triage Note', frame: 'The next analyst reads 3 lines and knows the call and why.', how: 'Claim, entity verdict, scope result, disposition — four short lines. Name what you did NOT have time to check.', pitfall: 'A note that says "checked, looks fine" — unlearnable for the next shift and unauditable for QA.' },
  ],
  L2: INVESTIGATION_PLAYBOOK.map((s) => ({
    id: s.id,
    name: s.name,
    frame: s.question,
    how: s.how.join(' '),
    pitfall: s.pitfall,
  })),
  L3: [
    { id: 'read', name: 'Read & Assume Breach', frame: 'What is claimed — and what does it imply about the WHOLE estate?', how: 'Parse the claim; list entities; then ask what an adversary at this stage would already control. L3 starts from scope, not from one host.', pitfall: 'Treating the alert as the incident — at this stage the alert is one sighting of a campaign, or you would not be here.' },
    { id: 'enrich', name: 'Deep Enrich', frame: 'Sourced facts on every named entity — plus what is missing.', how: 'Intel verdicts with confidence and campaign attribution where available; asset criticality; account privilege map. Write down the evidence you do NOT have.', pitfall: 'Enriching only the alert\'s own entities — at L3 the adjacent infrastructure matters as much as the sighting.' },
    { id: 'correlate', name: 'Campaign Scoping', frame: 'Draw the full blast radius: hosts, accounts, infrastructure.', how: 'Pivot every entity across alerts, incidents and wire frames; enumerate what else talked to the same infrastructure; produce the affected-asset list.', pitfall: 'Stopping at the first correlated cluster — the campaign boundary is a finding, not a guess.' },
    { id: 'timeline', name: 'Full Timeline', frame: 'The attack story in order: first foothold to last action.', how: 'Order by time then causality across ALL scoped assets; mark patient zero, lateral movement, and anti-forensics events.', pitfall: 'A per-host timeline that never connects the movement between hosts — causality IS the story.' },
    { id: 'hypotheses', name: 'Adversary Model', frame: 'Which adversary behavior explains everything — and what would falsify it?', how: 'Write the attack story AND the benign-twin story; map behavior to TTPs; name the artifact that separates them and go get it.', pitfall: 'A story that fits the sightings but explains no patient zero — the model must cover entry, not just impact.' },
    { id: 'hunt', name: 'Retro-Hunt the Estate', frame: 'Assume the sighting is not the first — hunt history for the same behavior.', how: 'Sweep historic logs/NDR/EDR for the same IOCs and TTP patterns across all assets; check dormant accounts and persistence paths; every hit joins the scope.', pitfall: 'Hunting only forward from the alert time — retro-hunting is how you find the dwell time you did not know about.' },
    { id: 'decide', name: 'Disposition & Strategy', frame: 'The call, the eradication plan, and who must know.', how: 'Classify with reasoning; size containment to the campaign boundary; define the eradication sequence and the recovery/validation gates.', pitfall: 'Declaring victory at containment — the adversary re-enters through the same hole you did not close.' },
    { id: 'eradicate', name: 'Eradicate & Recover', frame: 'Remove the adversary’s foothold — and prove they are gone.', how: 'Pull persistence (run keys, tasks, services), rotate touched credentials, close the entry vector, patch; then verify by re-scan and watch. Forensic image BEFORE wiping anything.', pitfall: 'Wiping before imaging — eradication that destroys the evidence is a do-over with less to learn from.' },
    { id: 'document', name: 'Incident Report', frame: 'The report the org learns from — timeline, root cause, lessons.', how: 'Full timeline, adversary model, scope, actions with timestamps, residual risk, and concrete detection/engineering lessons for the next round.', pitfall: 'A report that narrates effort instead of findings — root cause and lessons are the deliverable, not the activity log.' },
  ],
}

export const TRACK_META: Record<TrackLevel, TrackMeta> = {
  L1: {
    level: 'L1', name: 'Triage Track', blurb: 'Minutes per alert: read, quick-enrich, spot-check scope, then close or escalate — with the evidence attached.',
    mission: 'Done = a routing call the next tier can act on: close-benign with a why, or escalate with findings.',
  },
  L2: {
    level: 'L2', name: 'Investigation Track', blurb: 'The universal loop: enrichment, correlation, timeline, both hypotheses, then decide and contain proportionately.',
    mission: 'Done = a defensible disposition with a timeline, both stories tested, and containment sized to the blast radius.',
  },
  L3: {
    level: 'L3', name: 'IR / Hunt Track', blurb: 'Assume breach: campaign scoping, full timeline, adversary model, retro-hunt across the estate, eradicate and prove it.',
    mission: 'Done = the adversary is OUT, the entry vector is closed, and the org keeps the detection lessons.',
  },
}

export function trackStepsFor(level: TrackLevel): LevelStepSpec[] {
  return LEVEL_PLAYBOOKS[level]
}

// ---------------------------------------------------------------
// v120 — the two program types. A detection-engineering finding or a
// hunt finding is not an investigation of a host or an account, so the
// steps whose OBJECT differs name the right object: the rule's record
// instead of an intel lookup, the population that trips the rule
// instead of a blast radius, the datasets searched instead of a scope.
// ---------------------------------------------------------------
type StepLines = { what: string; how: string }
const PROGRAM_STEPS: Record<string, Partial<Record<string, StepLines>>> = {
  'detection-engineering': {
    enrich: { what: 'Verify the rule, not an address: its id, its logic, when it last changed, and the log source that feeds it.', how: 'Open the rule’s record: its logic, its last edit and author, the log source and parser that feed it, and the telemetry health for the window.' },
    correlate: { what: 'Who trips the rule? Name the population — one benign class (a fleet, a service account, a schedule) or many unrelated hosts.', how: 'Pull every fire in the window and group them: which hosts, accounts and parents trip it? One shared population means tuning; many unrelated ones mean the logic is wrong.' },
    timeline: { what: 'Order the rule’s history: last edit, first fire of the anomaly, and any telemetry or schema change just before it.', how: 'Put the rule’s changes next to the data: last edit, agent or schema rollouts, feed interruptions — and the first fire of the anomaly.' },
    hypotheses: { what: 'Write the “the detection is defective and hiding real activity” story AND the “metrics artefact” story; name the artifact that separates them.', how: 'Write both: “the detection is defective and is hiding real activity” and “the metric is an artefact”. Name the artifact that separates them — usually the parent process or the population.' },
    hunt: { what: 'Retro-hunt what the defect hid: the true positives buried in an FP storm, or the behaviour a blind spot never reported.', how: 'Retro-hunt what the defect buried: re-read the true positives inside an FP storm, or search the blind window for the technique the rule should have caught.' },
    decide: { what: 'The call: tune, fix the logic, restore the feed, or accept the gap with a risk note — never silence.', how: 'Choose the smallest change that restores precision without losing coverage: tune with an exclusion keyed on a stable trait, fix the logic, or restore the feed. Never disable without an owner and a date.' },
    eradicate: { what: 'Fix the process, not only the rule: an exclusion keyed on the stable trait, a canary test, an owner and a review date.', how: 'Exclusion keyed on a signed parent or command-line hash, a canary test that proves benign stops firing and malicious keeps firing, and a review trigger.' },
    document: { what: 'The DE note: rule id, population, root cause, change made, and how it will be verified.', how: 'Rule id, population, root cause, the change made and how it will be verified — plus every true positive pulled out of the noise as its own case.' },
  },
  'hunt-finding': {
    enrich: { what: 'Check the hunt’s own evidence: which datasets were searched, over what window, and how complete they are.', how: 'Check the hunt’s evidence quality: dataset coverage for the window, retention limits, and whether the matching records are complete.' },
    correlate: { what: 'How much of the estate was searched, and what else shares the pattern? Scope is what was NOT searched.', how: 'Scope is what was NOT searched: hosts, accounts and datasets outside the hunt. List them before trusting a negative.' },
    timeline: { what: 'Order the hunt’s findings in time: first matching event, the window searched, and where the telemetry ends.', how: 'Order the matches in time: first matching event (dwell anchor), the window searched, and where the telemetry ends.' },
    hypotheses: { what: 'Write the adversary-behaviour story AND the sanctioned-activity story (red team, scanner, approved tooling); name the artifact that separates them.', how: 'Write the adversary story AND the sanctioned-activity story (red team, scanner, approved tooling). Name the artifact that separates them.' },
    hunt: { what: 'Extend the hunt: the datasets and assets it did not cover, and the attribution risk — is this sanctioned activity?', how: 'Extend to the uncovered assets and datasets; check attribution risk against the red-team and change calendars.' },
    decide: { what: 'Confirm and open an incident, close as a negative finding with its limits stated, or file the telemetry gap.', how: 'Confirmed → open the incident with the evidence attached. Refuted → close as a negative finding WITH its limits. Blocked → file the telemetry gap.' },
    eradicate: { what: 'Act on the finding: the incident path if confirmed; if refuted or blocked, fix the telemetry gap that bounded the conclusion.', how: 'Confirmed: contain and eradicate as an incident. Refuted or blocked: fix the telemetry gap that bounded the conclusion.' },
    document: { what: 'The hunt report: hypothesis, datasets, window, result, gaps, and the next hunt it suggests.', how: 'Hunt report: hypothesis, datasets and window, result, gaps, and the next hunt this one suggests.' },
  },
}

// ---------------------------------------------------------------
// The level-aware per-alert plan — same contract as
// practiceStepsFor, but the step list and the coaching depth
// match the track the alert is walked on.
//
// v120: the track is the level the learner picked when the alert suits
// it, otherwise the lowest level the alert suits (`levels`, stamped by
// the server); the lens is the alert's real investigation type.
// ---------------------------------------------------------------
export function practiceStepsForLevel(alert: PracticeAlertLike, level?: TrackLevel | 'all'): PracticeStep[] {
  const lens = lensForAlert(alert)
  const track: TrackLevel = level && level !== 'all' ? level : trackLevelFor(alert, level)
  const spec = LEVEL_PLAYBOOKS[track]
  const user = alert.username ?? alert.entities?.find((e) => e.type === 'account')?.value
  const host = alert.hostname ?? alert.entities?.find((e) => e.type === 'host')?.value
  const ip = alert.srcIP ?? alert.dstIP ?? alert.entities?.find((e) => e.type === 'ip')?.value
  const who = [user && `user ${user}`, host, ip].filter(Boolean).join(' · ') || 'the named entities'
  const product = alert.source ?? 'the source product'
  const keyIdx = new Set(lens.keySteps)
  const emphasis = (id: string) => keyIdx.has(id) ? ' KEY for this type' : ''
  const UNIV = new Map(INVESTIGATION_PLAYBOOK.map((s) => [s.id, s]))
  const program = PROGRAM_STEPS[lens.id]
  const isDE = lens.id === 'detection-engineering'
  const TYPE = lens.id.toUpperCase()

  return spec.map((s, i) => {
    const n = i + 1
    const univ = UNIV.get(s.id)
    const base = {
      stepId: s.id, n,
      title: `${s.name}${emphasis(s.id)}`,
      how: s.how,
      where: univ?.lookAt?.[0] ?? 'Training Lab — this card',
      pitfall: s.pitfall,
    }
    const special = program?.[s.id]
    switch (s.id) {
      case 'read':
        if (isDE) return { ...base, what: `“${alert.title}” — say what the finding claims about the detection: which rule, and whether it fires too much, too little, or not at all. Entities: ${who}.`, why: `${product} raised a finding about a RULE — the claim is only as good as the metric behind it: ${lens.signals[2]}.` }
        if (program) return { ...base, what: `“${alert.title}” — say what the hunt concluded: the hypothesis, and whether it was confirmed, refuted, or blocked. Entities: ${who}.`, why: `${product} reported a hunt RESULT — no detection fired here; the conclusion is only as strong as the data the hunt searched.` }
        return { ...base, what: `"${alert.title}" — ${track === 'L1' ? 'claim, entities, urgency' : track === 'L2' ? 'claim and who it is about' : 'claim, entities, and what it implies for the estate'}: ${who}.`, why: `${product} saw something specific — the claim is only as good as that sighting${track === 'L3' ? ', and at L3 the sighting is a campaign sample, not the incident' : ''}.` }
      case 'enrich':
        return { ...base, what: special?.what ?? `Verify the entities: ${who}.${track === 'L1' ? ' Two lookups maximum — the call needs the entity verdict and the account role.' : ''}`, how: special?.how ?? base.how, why: `${TYPE} cases turn on ${program ? 'the record behind the finding' : 'entity evidence'}: ${lens.signals[0]}.` }
      case 'correlate':
        return { ...base, what: special?.what ?? `Is this one alert or a campaign? Scope by ${who}.`, how: special?.how ?? base.how, why: track === 'L1' ? 'One pivot answers the L1 question: does more carry this entity?' : `Scope drives severity and containment: ${track === 'L3' ? (program ? 'what was NOT covered is the L3 deliverable' : 'the campaign boundary is the L3 deliverable') : 'single-host vs department-wide get different responses'}.` }
      case 'timeline':
        return { ...base, what: special?.what ?? 'Order the events by time, then by causality — first suspicious event first.', how: special?.how ?? base.how, why: `${TYPE} verdicts live in the sequence: ${lens.signals[Math.min(1, lens.signals.length - 1)]}.` }
      case 'hypotheses':
        if (special) return { ...base, what: special.what, how: special.how, why: `One-sided cases are the classic ${lens.id} failure: ${lens.pitfall}` }
        return { ...base, what: track === 'L3' ? 'Write the adversary model: the behavior that explains everything, and what would falsify it.' : 'Write the malicious story AND the benign story; name the artifact that separates them.', why: `One-sided cases are the classic ${lens.id} failure: ${lens.pitfall}` }
      case 'hunt':
        return { ...base, what: special?.what ?? `Assume the sighting is not the first: sweep history for the same behavior across the estate — ${who} was where else?`, how: special?.how ?? base.how, why: program ? 'A finding is only as complete as the history around it — the uncovered window is where the next finding lives.' : 'Dwell time is invisible until you hunt backwards: the retro sweep, not the queue, reveals how long this has been running.' }
      case 'decide':
        if (special) return { ...base, what: special.what, how: special.how, why: lens.pitfall }
        return { ...base, what: track === 'L1' ? 'Close as benign with a one-line why, or escalate to L2 with the evidence attached.' : 'The disposition, with reasoning — and containment sized to the scoped blast radius.', why: track === 'L1' ? 'L1 owns the routing call: an escalation carries your pivot findings, not your worry.' : 'Acting before deciding muddies the record; deciding without scope over- or under-reacts.' }
      case 'eradicate':
        return { ...base, what: special?.what ?? 'Remove the foothold and prove it is gone: persistence, credentials, entry vector, then verify.', how: special?.how ?? base.how, why: program ? 'Closing the finding means closing the CAUSE — a tune without a canary test, or a gap without an owner, reopens.' : 'Containment stops the bleeding; eradication closes the hole. Image before wiping — the evidence is the lesson.' }
      case 'document':
        return { ...base, what: special?.what ?? (track === 'L1' ? 'The triage note: claim, verdict, scope result, disposition — and what you did not check.' : track === 'L3' ? 'The incident report: timeline, adversary model, root cause, lessons for detection engineering.' : 'The handover: timeline first, conclusion second, artifacts named, residual risk stated.'), how: special?.how ?? base.how, why: 'The record is for the analyst who takes this next — facts before interpretation, always.' }
      default:
        return { ...base, what: s.frame, why: s.pitfall }
    }
  })
}
