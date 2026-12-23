// ============================================================
// BlueTeamDeck SOC Simulator — v153: offline-rules fallback for /api/soc/
// ai-assist (P0-A, live-operations audit).
//
// The alert AI Analyst tab (triage mode) and the landscape
// analyst hard-failed with HTTP 500 and no fallback while every
// sibling AI surface degraded gracefully. This module is the
// deterministic answer both modes fall back to: verdict-safe
// (never reveals groundTruth), grounded in the same alert
// fields the LLM prompt uses, and honest about being offline.
// ============================================================

import { getAlertById } from './store'

interface AssistBody {
  alertId?: string
  question?: string
  level?: 'L1' | 'L2' | 'L3'
  mode?: 'triage' | 'landscape'
}

/** Section-based deterministic triage coaching, from the alert's own fields. */
export async function aiAssistFallback(body: AssistBody): Promise<{ reply: string; fallback: true } | null> {
  const OFFLINE = '(offline mentor — the AI model is unreachable right now, so this coaching is the deterministic rule set; the free-form mentor returns with the model)'

  // ---- landscape mode: teach from the radar's own shape ----
  if (body.mode === 'landscape') {
    const q = (body.question ?? '').toLowerCase()
    const angle = /ransom/.test(q)
      ? 'ransomware'
      : /phish|quish|deepfake|vish/.test(q)
        ? 'phishing and identity'
        : /infostealer|stealer|lumma/.test(q)
          ? 'infostealers and access brokers'
          : /cve|vulnerab|patch/.test(q)
            ? 'exploitation and patching'
            : 'the current landscape'
    return {
      reply: `${OFFLINE}

The live web search behind the threat radar is down with the model, so I cannot ground this in this week's reporting — treat what follows as the standing 2026 pattern, and re-ask when the model is back for the sourced version.

What the standing picture looks like (${angle}):

- Credential-first entry: infostealer logs, device-code phishing and replayed sessions carry more intrusions than malware payloads — "valid login, no malware" is the shape to hunt first.
- AI-assisted social engineering: lures at native-speaker quality, voice clones on callback paths, QR payloads that gateway filters cannot read. Freshness (domain and account age) is the surviving signal.
- Ransomware arrives through the broker pipeline: stealer log → access broker → hands-on-keyboard → pre-positioning (shadow-copy deletion, backup kills) → encryption. The middle stages are your catch window.
- Operational response for our SOC: hunt session geometry (device ID vs ASN), watch MFA-method changes on the helpdesk path, and page on the pre-encryption precursors — they are minutes-to-page, not hours.

Honest limits of the offline rules: no live sources, no campaign names with dates, no this-week numbers. The radar view's own campaigns list carries the current seeded picture; the sourced briefing returns with the model.`,
      fallback: true,
    }
  }

  // ---- triage mode: alert-scoped, level-aware ----
  if (!body.alertId) return null
  const a = await getAlertById(body.alertId)
  if (!a) return null

  const L = body.level ?? 'L1'
  const sev = a.severity
  const mitre = `${a.mitreId} ${a.mitreName} (${a.mitreTactic})`

  const L1 = `${OFFLINE}

What you are seeing:
A ${sev}-severity ${a.type} alert from ${a.source} on ${a.hostname ?? a.srcIP ?? 'the primary entity'}${a.username ? ` (user ${a.username})` : ''} — technique ${mitre}. The detection claims: ${(a.description ?? a.title).slice(0, 220)}

Key questions:
- What exactly did the detection SEE — which event fields, on which entity, at what time? Read the alert's raw log before trusting the label.
- Does the entity have history? Check the Entities tab pivot count: an entity implicated in many other alerts changes your prior.
- What happened just before and after? A delivery-then-execution-then-outbound sequence is a story; a lone event is a data point.

Where to look (the ten tabs, in working order):
- Logs and Events: raw telemetry around the fire time.
- Timeline: sequence shape — is the claimed stage part of a chain?
- Threat Intel: has the indicator been seen elsewhere?
- MITRE: what else does this technique usually travel with?

If suspicious — first moves (verify, then act):
- Containment on a false positive costs XP: verify first, then isolate/revoke.
- Declare your confidence BEFORE the verdict — the scorecard measures your calibration, not just your answer.

I never hand out verdicts — that graded decision is yours. Work the tabs and the answer will be obvious from the evidence.`

  const L2 = `${OFFLINE}

Alert ${a.id}: ${sev} ${a.type} — ${mitre}.

Where this alert connects:
- Correlation: which other alerts share the entity, the indicator or the time window? The Entities tab pivot counts are the fastest scope read.
- Timeline rebuild: observed vs inferred — which stages have direct evidence and which are you assuming?
- Scope: every host and account the entity touched in the window; the incident gate opens at Tier-3/CSIRT or a manual case, so your scope note is what the next tier inherits.

Next pivots to direct:
- Raw-log expansion on the matched events — hunt the same pattern one hop out (cred-store read → outbound session; spray → MFA-method change).
- If the pattern holds across entities, the "OPEN IN ALERT TRIAGE" hand-off or a manual case is the escalation vehicle.

My constraint stands: no verdicts. Your evidence, your call — with a scope statement the next analyst can continue from.`

  const L3 = `${OFFLINE}

Technique under investigation: ${mitre} at ${sev} severity. A hunter's read:

Hypothesis quality:
- What is the detection actually keyed on, and what does it MISS? Read the rule, not the alert: the alert is one instance; the rule is the coverage claim.
- Benign lookalikes: which legitimate process/user path produces the same shape? Your FP forecast is part of the hypothesis, not an afterthought.

Blind spots to probe:
- If this fired, what did NOT fire that should have? The coverage map ranks the none-cells; the hunt board's hypotheses are the query plan for them.
- Interval and volume shape on the entity's outbound traffic — machine-paced cadence survives every content control.

Senior reporting bar:
- State assumptions, limitations and residual risk explicitly; the case file names what is NOT established as loudly as what is.

The verdict stays yours — the discipline is the deliverable.`

  const reply = L === 'L1' ? L1 : L === 'L2' ? L2 : L3
  return { reply, fallback: true }
}
