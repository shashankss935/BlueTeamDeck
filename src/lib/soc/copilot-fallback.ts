// ============================================================
// BlueTeamDeck SOC Simulator — v153: offline-rules fallbacks for the two AI
// surfaces the live-operations audit found hard-failing with no
// fallback (P0-A: alert AI Analyst /ai/soc/ai-assist, P0-B: the
// global Copilot chat).
//
// Every other AI surface on the platform (briefing, mail
// analyst, lesson professor, home guide, …) already degrades to
// a deterministic rule-based answer when the LLM is unavailable;
// these two were the only ones returning an error string to the
// learner. The design rule from the audit: "the AI never reveals
// a graded verdict, it teaches the path" — these fallbacks honor
// exactly that contract, grounded in the same server-side state
// the LLM prompts use (copilotContext / aiAssistContext).
// ============================================================

import { buildOpsDigest } from './ai-tasks'
import type { CopilotPayload } from './ai-tasks'
import { VIEW_LABELS } from './ai-tasks'
import { getFullState } from './store'

/** Question-shape detection: verbs that map to a canned teaching answer. */
const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w))

/** The offline copilot answer: view-grounded, verdict-safe, honest about
 *  being the offline rules (the audit asked for exactly this parity). */
export async function copilotFallback(p: CopilotPayload): Promise<string> {
  const state = await getFullState()
  const ops = buildOpsDigest(state)
  const view = VIEW_LABELS[p.view] ?? p.view
  const q = p.question.toLowerCase()

  const head = `(offline rules — the AI model is unreachable right now, so this is the deterministic mentor answering)`

  // ---- triage view: teach the alert-investigation path ----
  if (p.view === 'triage') {
    if (has(q, 'true positive', 'false positive', 'malicious', 'verdict', 'is it real'))
      return `${head}

I never hand out verdicts — that decision is yours and it is graded. What I can teach is the path:

- Read what the detection claims: the alert's technique, the entity it fired on, and the source product's confidence.
- Open the Logs tab and pull the raw events around the fire time — does the activity actually match the claim?
- Check the Entities tab pivot counts: an entity implicated in many other alerts changes your prior.
- Timeline: what happened immediately before and after? Delivery then execution then C2 is a story; a single event is a data point.
- Threat Intel tab: has this indicator been seen anywhere else?
- Only then classify — and state your confidence BEFORE you look at the scorecard, so your calibration is measured, not hindsight.

Live queue right now: ${ops.openCount} open (${ops.breachedCount} past SLA). The worst is ${ops.worst ?? 'none past SLA'}.`

    if (has(q, 'escalate', 'tier 2', 'tier 3', 'csirt'))
      return `${head}

Escalation discipline on this platform:

- Escalating to Tier 2 earns escalation credit but does NOT open an incident — incidents come from a Tier-3/CSIRT escalation or a deliberate manual case.
- Escalate when your scope exceeds L1 containment: multiple hosts, an identity compromise you cannot revoke cleanly, or evidence you cannot preserve.
- Never escalate a question you can answer with one more evidence tab: read the scorecard's itemised deductions after each resolution and you will learn which tabs you skip.
- Containment on a false positive costs XP — verify first, then act.

Open incidents right now: ${ops.openIncidents} (${ops.incidents.join(' | ') || 'none'}).`

    return `${head}

You are on the Alert Triage floor. The method this view teaches:

- Work top of the queue by SLA, not by interest: ${ops.openCount} alerts are open and ${ops.breachedCount} have breached.
- Open an alert and work the ten evidence tabs; the scorecard at resolution tells you exactly which areas you failed to examine.
- Declare confidence before the verdict, and let containment decisions wait for evidence.

Ask me about: how to read a detection's claim, when to escalate, or what the entity pivots mean. (I am offline-rules right now — concrete but canned; the model will bring the free-form answers back when it returns.)`
  }

  // ---- hunt / detections / vulns / playbooks views ----
  if (p.view === 'hunt')
    return `${head}

Threat Hunt view, the hunting loop the Academy's L3 material teaches:

- Start from a hypothesis on the board, not from raw logs: "if this adversary is in, WHAT would they have done?"
- Inspect candidates with the raw-log expansion and pivot entities — look for the sequence (cred-store read, then outbound session) rather than single events.
- Mark candidates SUSPICIOUS / BENIGN with a reason; 2 of 11 triaged is how the board measures you.
- The "OPEN IN ALERT TRIAGE" hand-off promotes a candidate into the queue you already know how to work.

Ask me about: hypothesis structure, candidate triage, or the ATT&CK technique behind a hypothesis.`

  if (p.view === 'detections')
    return `${head}

IOA Detections view: the rule pack is live — this is the tuning loop:

- Open a fired rule and read its match feed: what fired, on which entities, in what window.
- Sensitivity (QUIET/BALANCED) changes the active-detection window — watch the match count change as you toggle; tuning is measurable, not vibes.
- "Hunt this technique" cross-links you to the hunt board: a noisy rule and a hunt hypothesis are the same question in two dialects.

Ask me about: reading a rule's match feed, sensitivity trade-offs, or the Sigma Lab exercises.`

  if (p.view === 'vulns')
    return `${head}

Vulnerabilities view teaches the remediation lifecycle, not just scores:

- The lifecycle is enforced: Assign → Start → Submit fix → verification re-scan gates "Fixed". No skipping the re-scan.
- Read KEV and VPR together with the asset's exposure: a KEV on an internet-facing host outranks a higher CVSS on a lab box.
- Drive one finding end to end and read the activity log — the discipline is the deliverable.

Ask me about: KEV vs VPR, the verification gate, or assignment hygiene.`

  if (p.view === 'playbooks')
    return `${head}

Playbooks (SOAR) view: run the runbook against its live-queue match, and note the versioning discipline:

- A full run (all steps against the matched alerts) is the measure; the queue match is real, not demo data.
- The Amend dialog adds persistent steps with an AMENDED badge — amendments are versioned, not lost.
- Wide-blast-radius actions elsewhere are approval-gated; the runbook console is where you practice that judgment safely.

Ask me about: runbook steps, amendments, or which playbook matches which queue pattern.`

  // ---- academy / career views ----
  if (p.view === 'academy' || p.view === 'interview')
    return `${head}

Academy ground: the coursework is the theory side of everything on this floor. The fastest loop between the two:

- Work alerts here, miss scorecard points, then read the lesson that teaches exactly that evidence area.
- The Interview Room converts the habits into articulation: foundations screen, then the hands-on triage lab, then judgment panels — graded with a concept-coverage rubric and a model answer.
- 181 lessons across 7 paths; every one ends in the same discipline: state what you know, mark what you do not.

Ask me about: what to study next for the evidence area you keep missing, or how the interview rounds are graded.`

  if (p.view === 'career')
    return `${head}

Career Progress is your calibration report:

- Accuracy vs stated confidence is the honest metric — the platform scores the gap.
- Rank bands recalculate from real actions, and the weakest-skill readout tells you which evidence area to drill.
- Certifications gate on the seven paths' exams; the Training Lab checkrides are the hands-on half of that record.

Ask me about: reading the calibration report, or which rank band you are closest to.`

  // ---- default / dashboard / home ----
  if (has(q, 'what should i do', 'where do i start', 'first', 'begin', 'tour'))
    return `${head}

Session plan, grounded in your live state:

- Queue: ${ops.openCount} open alerts, ${ops.breachedCount} past SLA — start with the worst breached one (${ops.worst ?? 'none yet'}).
- Work one alert end to end with the evidence tabs and read the scorecard's itemised deductions: that is the whole teaching loop in one rep.
- Then one lesson in the Academy that matches the evidence area the scorecard says you skipped.
- ${ops.openIncidents > 0 ? `Incidents are live (${ops.incidents.join(' | ')}) — the NIST lifecycle console is worth one full walk.` : 'No open incidents — the manual case flow is worth practising once.'}

(I am the offline rules right now — this plan is deterministic; the free-form mentor returns with the model.)`

  return `${head}

You are on the ${view} screen. Live picture: ${ops.openCount} open alerts, ${ops.breachedCount} past SLA, ${ops.openIncidents} open incidents, accuracy ${ops.accuracy}%.

The honest scope of the offline rules: I can ground you in the live numbers and the method for each view — evidence-first triage, hypothesis-driven hunting, lifecycle-driven vulnerability work — but free-form answers need the model, which is down right now. Point me at a concrete question (verdict logic, escalation rules, a view's method) and I will answer from the rules; or try the copilot again later for the full mentor.`
}
