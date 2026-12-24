// ============================================================
// v200 — Guide Mode curriculum (platform-wide teaching layer).
// ------------------------------------------------------------
// One GuideCurriculum per SocView (all 20 modules — the Record is
// exhaustive, so adding a view without teaching it is a compile
// error, same contract as the v88 GUIDED_HINTS map).
//
// Each curriculum has three parts:
//   • works      — "How this module works": what the engine feeds
//     it, what your actions do, how you are scored. Concrete,
//     anchored in the REAL feature surface (verified against the
//     views' own data-soc-guide anchors + tabs).
//   • steps      — "How to investigate here": a numbered, teach-
//     one-thing-at-a-time walkthrough of the module's method.
//     Each step: where (exact tab/field/anchor), why, normal vs
//     suspicious cue, micro-check. Mirrors the v165 7-step
//     methodology shape (INVESTIGATION_STEPS) so the fresher
//     experience is uniform across modules.
//   • hint       — the one-line strip copy (replaces the v88
//     static GUIDED_HINTS string with curriculum-sourced text).
//
// Ground-truth safety: steps teach PROCESS, never the current
// item's verdict. Verdicts/whys stay in the post-debrief cards.
// ============================================================

import type { SocView } from '@/store/soc-client'

export interface GuideStep {
  /** Short step title, numbered by the renderer. */
  title: string
  /** Where to look — exact tab / field / control. */
  where: string
  /** The data-soc-guide anchor to spotlight ("Take me there"). */
  anchor?: string
  /** Why analysts check this — 1-2 plain-English sentences. */
  why: string
  /** Pattern cues: how NORMAL reads vs. how SUSPICIOUS reads. */
  normalVs: { normal: string; suspicious: string }
  /** The micro-check that locks the step in (displayed, self-ticked). */
  microCheck: string
}

export interface GuideCurriculum {
  /** Module title as the overlay heading shows it. */
  title: string
  /** "How this works" — 2-4 sentences, concrete, scored-surface honest. */
  works: string
  /** Extra how-it-works facts (bulleted) — mechanics the learner should know. */
  mechanics?: string[]
  /** The investigation walkthrough for this module. */
  steps: GuideStep[]
  /** One-line guided hint strip copy. */
  hint: string
}

export const GUIDES: Record<SocView, GuideCurriculum> = {
  triage: {
    title: 'Alert Triage',
    works: 'The detection engine streams alerts continuously into this queue (noise, single attacks and campaign steps mixed). Each alert carries raw evidence across tabs (Overview, Entities, Logs, Email/Identity/Endpoint/Network/Cloud, Context, Timeline), enrichment, MITRE mapping and a graded five-question investigation. You are scored on METHODOLOGY, not clicks: read → enrich → correlate → classify → contain → resolve.',
    mechanics: [
      'The risk score is Splunk RBA-style: severity + intel verdict + asset criticality + detection confidence.',
      'Your seat (L1/L2/L3) owns a different slice of the queue — switch seats to see tier ownership in action.',
      'Wrong calls are explained after the debrief: your verdict vs. ground truth plus the why.',
    ],
    steps: [
      {
        title: 'Own & read the detection',
        where: 'Alert header — rule name, severity, entities and MITRE technique (Overview tab).',
        anchor: 'alerts.severity',
        why: 'You cannot triage what you have not read: the rule tells you what the machine THINKS happened, and the ATT&CK technique tells you which stage of an attack that would be.',
        normalVs: { normal: 'Rule fires on a known-benign pattern (backup jobs, scanners, marketing mail) with moderate confidence.', suspicious: 'High/critical severity, high confidence, and a technique from Credential Access / Execution / Exfiltration on a real user or asset.' },
        microCheck: 'Say the rule, the asset and the technique out loud before opening any other tab.',
      },
      {
        title: 'Check related entity activity',
        where: 'Entities tab + campaign peers — the same user, host, IP or domain across the recent window.',
        anchor: 'alerts.entities',
        why: 'One alert is a data point; the same entity appearing in several alerts is a pattern. Correlation turns noise into a story.',
        normalVs: { normal: 'The entity appears in one or two low-severity alerts days apart — routine business.', suspicious: 'The same user/host/IP recurs across different rule types within hours (failed logins → success → new rule → data egress).' },
        microCheck: 'List every peer alert on this entity (or explicitly note "no peers — isolated event").',
      },
      {
        title: 'Verify business context',
        where: 'Context (HR/CMDB) tab — employment status, asset criticality, change tickets.',
        anchor: 'alerts.evidence',
        why: 'The kill chain for a false positive is usually context: an admin who left last week, a change ticket that authorizes tonight\'s spike, a Tier-0 asset nobody should ever reboot.',
        normalVs: { normal: 'Active employee, change ticket matches the activity window, asset role explains the traffic.', suspicious: 'Terminated user, no change ticket for privileged activity, or a Tier-0 asset suddenly talking to a new external IP.' },
        microCheck: 'Check HR status, CMDB tier and any change ticket — note which one rules the alert in or out.',
      },
      {
        title: 'Inspect raw logs & UTC timeline',
        where: 'Logs / evidence tabs — the raw detection record plus the event timeline (UTC).',
        anchor: 'alerts.evidence',
        why: 'The summary can lie; the log cannot. Timestamps order the story, and fields that do not add up (geography vs. timing) are the tell.',
        normalVs: { normal: 'Log fields are internally consistent: one location, business-hours cadence, expected volume.', suspicious: 'Impossible travel, events out of order, log gaps, or an after-hours burst on an account that never works nights.' },
        microCheck: 'Read the raw log line and the first/last event times — note any field that contradicts the summary.',
      },
      {
        title: 'Enrich indicators',
        where: 'Threat Intel view — IPs, domains and hashes from the alert, plus campaign tracking.',
        anchor: 'intel.lookup',
        why: 'A verdict on an external indicator without enrichment is a guess: reputation, geolocation and campaign membership are cheap, fast signal.',
        normalVs: { normal: 'Indicators come back clean or map to known business partners (CDN, SaaS, contracted scanners).', suspicious: 'Indicator is a known malicious host, a newly-registered lookalike domain, or part of an active tracked campaign.' },
        microCheck: 'Enrich the strongest external indicator (one IP/domain/hash) and record what came back.',
      },
      {
        title: 'Classify & decide authority-scoped action',
        where: 'Verdict controls — TP / BTP / FP / Insufficient Data, then an action inside your tier\'s authority.',
        anchor: 'alerts.verdict-controls',
        why: 'The disposition must match the evidence you gathered, and the ACTION must match your tier\'s authority — over-containment is a real, measurable mistake.',
        normalVs: { normal: 'Evidence supports the verdict cleanly; the action is proportionate (note, close, or escalate with the brief attached).', suspicious: 'Guessing under pressure: a TP verdict with no supporting evidence, or isolating a Tier-0 asset without confirmation.' },
        microCheck: 'State the verdict + the single strongest piece of evidence + one action your tier is authorized to take.',
      },
      {
        title: 'Document & hand off',
        where: 'Note field + escalate path — the structured SOC note (Who/What/When/Where/Why + IOCs + next action).',
        anchor: 'alerts.verdict-controls',
        why: 'The next analyst inherits your reasoning, not your memory. An undocumented escalation is lost work at shift change.',
        normalVs: { normal: 'A closed alert with a two-line rationale; an escalation with the evidence linked.', suspicious: '"Closed as FP" with an empty note — the classic audit finding.' },
        microCheck: 'Write the note (or the escalation brief) before you move on — minimum: who, what, when, verdict, evidence, action.',
      },
    ],
    hint: 'Guided mode is ON: the Investigation Coach below the queue teaches the 7-step method one step at a time, and the Triage guide panel expands every phase with why-explanations. Flip the header Guide switch off for exam conditions.',
  },

  coldcase: {
    title: 'Cold Cases',
    works: 'Cold Cases are previously closed alerts with new evidence arriving later — the file re-opens on YOUR initiative, not a rule\'s. Each shelf item carries the original evidence chain, the timeline that closed it, and the newly surfaced facts (a fresh IOC sighting, a related campaign, a peer case reopened). You earn credit for disciplined re-investigation, not for churning the shelf.',
    mechanics: [
      'The shelf ranks by severity and staleness — old Critical beats new Low.',
      'Re-reading the original closure rationale BEFORE opening new queries is the whole game: old conclusions may not survive new context.',
    ],
    steps: [
      {
        title: 'Read the original closure',
        where: 'The case header + original verdict — what was concluded, by which tier, on what evidence.',
        anchor: 'coldcase.shelf',
        why: 'Re-opening without knowing why it closed produces either rubber-stamping or re-inventing the same investigation. The original note is your baseline.',
        normalVs: { normal: 'Original closure cites specific evidence that was verified at the time.', suspicious: 'Original closure is thin ("closed as FP") — the case was never really investigated.' },
        microCheck: 'Summarize the original verdict and its evidence in one line before touching anything else.',
      },
      {
        title: 'Walk the original timeline',
        where: 'Timeline — the ordered event chain the first analyst used.',
        anchor: 'coldcase.timeline',
        why: 'The timeline is the spine of the story; new evidence only matters relative to where it slots in.',
        normalVs: { normal: 'Timeline is a tight, consistent sequence with business-hours cadence.', suspicious: 'Gaps, out-of-order events, or an unexplained gap between detection and closure.' },
        microCheck: 'Note the first and last events and any gap an attacker could have operated inside.',
      },
      {
        title: 'Examine the new evidence',
        where: 'Evidence panel — the newly surfaced facts that justified re-opening.',
        anchor: 'coldcase.evidence',
        why: 'New evidence must be evaluated against the OLD conclusion: does it confirm, extend or overturn it? Cold-case errors usually come from weighting one side only.',
        normalVs: { normal: 'New evidence is consistent with the original conclusion (e.g. the IOC turned out benign).', suspicious: 'The new IOC ties the old entity to an active campaign — the original FP call is now in doubt.' },
        microCheck: 'State explicitly: does the new evidence confirm, extend or overturn the original verdict — and why.',
      },
      {
        title: 'Re-close with a rationale',
        where: 'The closure controls — your new verdict, note, and any handoff.',
        why: 'A cold case closes the second time the same way it should have the first: with the reasoning written down. The audit trail now shows TWO verdicts and the evidence delta between them.',
        normalVs: { normal: 'Re-closure cites the new evidence and the original note both.', suspicious: 'Re-closure copy-pastes the original note with no mention of the new evidence.' },
        microCheck: 'Write the delta note: what changed since the original closure and what you did about it.',
      },
    ],
    hint: 'Guided mode is ON: each shelf item teaches the re-investigation method — original closure → timeline → new evidence → re-close with the delta documented.',
  },

  mail: {
    title: 'Mail & Malware',
    works: 'The Mail view is a full mailbox queue with header authentication (SPF/DKIM/DMARC), raw RFC 5322 headers, attachment detonation verdicts, URL reputation and campaign peers; the Malware bench next to it carries sandboxed process trees, registry writes, network callbacks and file metadata. Classify phish, detonate attachments, act through the mail gateway, and trace malware behavior to its attack chain.',
    mechanics: [
      'Header authentication is computed for you (SPF pass/fail, DKIM signature validity, DMARC policy result) — but the INTERPRETATION is yours: a DMARC fail alone is not automatically phish.',
      'Attachments carry sandbox detonation verdicts; URLs carry reputation lookups. Both feed the Threat Intel view when you tag them.',
      'Mail-gateway actions (release, quarantine, purge) are tiered — the same authority model as triage containment.',
    ],
    steps: [
      {
        title: 'Authenticate the sender',
        where: 'Authentication panel — SPF, DKIM, DMARC results on the selected message.',
        anchor: 'mail.spf-dkim-dmarc',
        why: 'Spoofing is the phish killer-move: SPF/DKIM/DMARC are the three checks that expose it. But interpretation matters — forwarded mail legitimately breaks SPF.',
        normalVs: { normal: 'SPF/DKIM pass, DMARC aligned — or a fail with a clear legitimate-forwarding explanation.', suspicious: 'Softfail/none on a lookalike domain, or DMARC fail with the From domain not matching return-path.' },
        microCheck: 'Read all three results and say which one (if any) would survive a forwarding hop.',
      },
      {
        title: 'Read the full raw headers',
        where: 'Raw headers — RFC 5322 source, Received chain, return-path vs. From.',
        anchor: 'mail.headers',
        why: 'The rendered From display is decoration; the return-path and Received chain are the truth. Display-name spoofing hides exactly here.',
        normalVs: { normal: 'Received chain is coherent (internal relay → gateway), return-path domain matches From.', suspicious: 'Return-path is a throwaway domain while the display name shows an internal executive.' },
        microCheck: 'Trace the message: origin hop → gateway → mailbox, and note where return-path and From diverge (if anywhere).',
      },
      {
        title: 'Inspect recipients & luring',
        where: 'Recipients + subject/body — targeting pattern, urgency language, reply-to.',
        anchor: 'mail.recipients',
        why: 'Targeting tells you the attack class: one finance user = BEC/scoping, a blast to all-hands = commodity campaign. Reply-to differing from From is the BEC tell.',
        normalVs: { normal: 'Distribution-list recipients, routine subject, reply-to absent or matching From.', suspicious: 'A single high-value recipient (CFO, payroll), urgency language, reply-to pointing at an external lookalike.' },
        microCheck: 'Classify the targeting pattern (scoped vs. blast) and check the reply-to before moving on.',
      },
      {
        title: 'Check attachments & detonation',
        where: 'Attachments — file names, types, SHA-256 hashes, sandbox verdicts.',
        anchor: 'mail.attachments',
        why: 'The hash is the identity, the type is the capability (macro, script, archive), and the sandbox verdict is behavior — three independent signals that should agree before you conclude anything.',
        normalVs: { normal: 'Expected file type from a known partner, hash clean on lookup, sandbox says benign.', suspicious: 'Double extension, macro-laden Office doc or archived executable, sandbox verdict malicious with C2 callbacks.' },
        microCheck: 'For the strongest attachment: hash, type and sandbox verdict — do all three agree with the story the headers told?',
      },
      {
        title: 'Check URLs & reputation',
        where: 'URLs panel — every link in the body with its reputation lookup.',
        anchor: 'mail.urls',
        why: 'Credential phishing lives in the link, not the attachment: the domain age, categorization and known-phish listing are the verdict inputs.',
        normalVs: { normal: 'Links go to the company\'s real SaaS domains, aged and well-categorized.', suspicious: 'A freshly-registered domain mimicking the SSO portal, or an open-redirect hop hiding the final target.' },
        microCheck: 'Pick the most suspicious link and say what the reputation lookup returned and what it means.',
      },
      {
        title: 'Correlate the campaign & act',
        where: 'Campaign peers + verdict controls — related messages, then classify and act via the mail gateway.',
        anchor: 'mail.queue',
        why: 'One phish is an event; a campaign is an incident. Peer correlation decides whether you quarantine one message or hunt the batch — and the gateway action must match your tier authority.',
        normalVs: { normal: 'No peers, or peers already quarantined by the gateway.', suspicious: 'Same sender/thread hitting multiple mailboxes within minutes — a coordinated campaign needing a batch action.' },
        microCheck: 'Check the campaign peers, classify the message, and take the one gateway action your authority allows.',
      },
    ],
    hint: 'Guided mode is ON: the Mail guide walks the full method — authenticate → raw headers → targeting → attachments → URLs → campaign action. Malware bench steps are below.',
  },

  hunt: {
    title: 'Threat Hunt',
    works: 'Threat Hunt runs the TaHiTI loop: pick a hypothesis (or receive one seeded from an IOA rule gap), execute its query plan against the live entity pool, pivot on the entities that surface, triage every lead, and close with a documented outcome — confirmed threat, benign, or a detection gap that feeds the IOA rule pack. L3 craft: you hunt what the rules can\'t fully cover yet.',
    mechanics: [
      'A hypothesis records what would CONFIRM and what would REFUTE it — hunting is hypothesis testing, not browsing.',
      'Query plans run against the live pool the engine generates; entity pivots chain you from one indicator to the next hop.',
      'Gap outcomes feed IOA Detections ("which rules already cover this technique?") — the platform closes its own loop.',
    ],
    steps: [
      {
        title: 'Frame the hypothesis',
        where: 'Hypothesis panel — the technique, the target scope, confirm/refute criteria.',
        anchor: 'hunt.hypothesis',
        why: 'A hunt without a written hypothesis drifts into alert review. The confirm/refute pair is what makes it falsifiable — and what lets you close it honestly as "not found" instead of "unclear".',
        normalVs: { normal: 'A scoped, technique-anchored hypothesis with concrete evidence criteria.', suspicious: 'A vague "look for weird stuff" framing that cannot be refuted.' },
        microCheck: 'Say your hypothesis as: "Technique X is present in scope Y — confirmed by evidence A, refuted by evidence B."',
      },
      {
        title: 'Run the query plan',
        where: 'Query panel — the seeded queries for this hypothesis (or your own), run against the pool.',
        anchor: 'hunt.query',
        why: 'The seeded plan encodes where this technique leaves traces; running it is the mechanical part. Reading WHAT matched and why is the analyst part.',
        normalVs: { normal: 'Query returns few/zero hits, or hits that the hypothesis explicitly predicts as benign.', suspicious: 'Clusters of hits on the same entity/host/pattern — the technique\'s footprint.' },
        microCheck: 'Run the seeded query and note the hit count and which entities dominate.',
      },
      {
        title: 'Pivot on entities',
        where: 'Findings + entity pivots — chain from each hit to its related hosts, users, IPs, processes.',
        anchor: 'hunt.findings',
        why: 'The first hit is the start of the trail, not the end. Pivoting answers "what else touched this" — the lateral-movement signature hunters live for.',
        normalVs: { normal: 'Pivots land on expected, unrelated business traffic.', suspicious: 'Pivots keep landing on the same secondary entity — one account/host bridging everything.' },
        microCheck: 'Complete one pivot chain and note the entity that repeated across hops.',
      },
      {
        title: 'Triage every lead',
        where: 'Lead queue — classify each surfaced lead (threat / benign / inconclusive) with evidence.',
        why: 'Hunt leads are ungraded until you close them: over-triaging wastes the hunt, under-triaging misses the APT. Each lead gets a decision and the evidence for it.',
        normalVs: { normal: 'Leads close with one-line evidence-backed benign explanations.', suspicious: 'Leads closed as "probably fine" with no evidence — or left open forever.' },
        microCheck: 'Close every open lead with a one-line evidence note.',
      },
      {
        title: 'Close with an outcome',
        where: 'Close panel — confirmed threat / benign / detection gap, with the documented summary.',
        why: 'The hunt\'s value is the written outcome: a confirmed threat opens an incident; a GAP becomes a new IOA rule proposal. Undocumented hunts are lost intelligence.',
        normalVs: { normal: 'A closure that names the evidence, the scope and what the next hunter should know.', suspicious: '"No findings" with no scope or evidence recorded — the hunt never happened.' },
        microCheck: 'Write the closure: outcome, evidence, scope — and if it\'s a gap, send it to IOA Detections.',
      },
    ],
    hint: 'Guided mode is ON: the Hunt guide teaches the TaHiTI loop one phase at a time — hypothesis → query → pivot → triage → documented closure.',
  },

  detections: {
    title: 'IOA Detections',
    works: 'IOA Detections is the rule engineering bench: a library of indicator-of-attack rules (Sigma-style) that fire behaviors into the live pool, each with hit statistics, precision signals and a fire log. Tune noisy rules, review findings against benign lookalikes, and author proposals for techniques no rule covers — including the gaps your hunts surface.',
    mechanics: [
      'Rules fire against the same engine pool the triage queue sees — a tuned rule changes what the queue looks like within minutes.',
      'The fire log shows each hit\'s entity and context — your precision read comes from THERE, not from the hit count alone.',
      'Hunt gap outcomes arrive here as pre-seeded proposals ("which rules already cover this technique?").',
    ],
    steps: [
      {
        title: 'Read the rule library posture',
        where: 'Rules library — coverage per technique, hit counts, precision flags.',
        anchor: 'ioa.rules',
        why: 'The library is your detection coverage map: which ATT&CK techniques have rules, how noisy each is, and where the blind spots are. You tune the top of the noise list first.',
        normalVs: { normal: 'Most rules sit at single-digit daily hits with stable precision.', suspicious: 'One rule generating hundreds of hits/day — either a real technique is everywhere or (usually) the rule is too broad.' },
        microCheck: 'Name the noisiest rule and the technique with NO rule covering it.',
      },
      {
        title: 'Review recent fires',
        where: 'Fire log — the recent hits with entity and context.',
        anchor: 'ioa.fires',
        why: 'Hit volume says nothing without reading the hits: five fires on five unrelated hosts at 2 a.m. is a different story than five fires on one host.',
        normalVs: { normal: 'Fires spread across routine business processes (backup agents, vulnerability scanners).', suspicious: 'Fires concentrated on one user/host chain, off-hours, on privileged processes.' },
        microCheck: 'Read the last page of fires and say whether the concentration pattern is host-based or spread.',
      },
      {
        title: 'Compare behavior vs. lookalike',
        where: 'Behavior panel — the IOA signature (what the rule keys on) next to the benign lookalikes it must NOT catch.',
        anchor: 'ioa.behavior',
        why: 'Precision tuning is drawing the boundary: the benign lookalike list IS the boundary. A rule that catches its own lookalikes will train analysts to ignore it.',
        normalVs: { normal: 'The rule\'s key fields exclude every lookalike (path allowlists, parent-process constraints).', suspicious: 'Lookalike processes match the rule verbatim — the rule needs tightening, not more coverage.' },
        microCheck: 'Check one lookalike against the rule\'s key fields: which field COULD exclude it?',
      },
      {
        title: 'Tune or propose',
        where: 'Tune controls — adjust the rule, or author a new proposal for an uncovered technique.',
        why: 'The final craft: tuning beats authoring (precision before coverage), and every change is versioned. A gap proposal should name the technique, the evidence pattern and the intended key fields — not just "alert on suspicious".',
        normalVs: { normal: 'A tune that drops the noise and keeps the real fires (checked against the fire log).', suspicious: 'A broadened rule that doubles hits to "be safe" — the noise tax lands on every analyst.' },
        microCheck: 'Either tune the noisiest rule (and say what you excluded) or note the technique you\'d propose a rule for.',
      },
    ],
    hint: 'Guided mode is ON: the Detections guide walks the engineering loop — posture → fire log → lookalike boundary → tune/propose.',
  },

  sigma: {
    title: 'Sigma Console',
    works: 'The Sigma Console is the LIVE detection bench: write Sigma YAML rules, parse them into structured selections, and run them against the real alert pool (not canned events). Each run reports matches, non-matches and per-field coverage, so you see exactly what your logic catches and what it misses before it ever fires in anger. The Sigma Lab inside IOA Detections remains the teaching wing — this console is where rules meet live traffic.',
    mechanics: [
      'Rules run against the persisted alert pool — the same rows the triage queue, mail view and hunt see.',
      'A match report shows the per-field decisions (which selection arm fired, which condition branch) — debugging a rule is reading the report, not guessing.',
      'Coverage links each rule\'s tags to ATT&CK techniques and shows which pool alerts the rule would have caught (retro-match).',
    ],
    steps: [
      {
        title: 'Write the rule against a real pattern',
        where: 'Rule editor — YAML with at least one selection and a condition.',
        anchor: 'ioa.sigma-editor',
        why: 'A Sigma rule is only as good as its field choices: title + a selection on concrete fields (Image, CommandLine, EventID) beats a keyword soup. Write against a pattern you actually saw in the pool.',
        normalVs: { normal: 'A selection on two or three concrete fields with a pipe or wildcard where the value legitimately varies.', suspicious: 'A single selection with a lone wildcard keyword — it matches everything and teaches nothing.' },
        microCheck: 'Name the pool alert your rule targets and the two fields your selection keys on.',
      },
      {
        title: 'Run against the pool and read the report',
        where: 'Run panel — matches, non-matches, per-field decisions.',
        anchor: 'ioa.sigma-run',
        why: 'The run report is the feedback loop: matches confirm the logic fires, non-matches show the near-misses (alerts your rule SHOULD catch but a field disagrees). Read both before tuning.',
        normalVs: { normal: 'Matches on the targeted pattern, clean non-matches elsewhere.', suspicious: 'Hundreds of matches on unrelated alerts — the rule is an "alert on everything" costume.' },
        microCheck: 'After a run, say how many matches were the intended pattern vs. collateral.',
      },
      {
        title: 'Check ATT&CK coverage',
        where: 'Coverage panel — techniques the rule addresses, pool alerts it would catch.',
        anchor: 'ioa.sigma-coverage',
        why: 'A rule that works is not yet a rule that matters: coverage ties the rule to a technique and shows the historical pool it would have caught. That retro-match is your evidence when proposing the rule into the detection library.',
        normalVs: { normal: 'The rule covers its named technique with a measurable retro-match count.', suspicious: 'A technique tag that has nothing to do with the selection logic — cosmetic coverage.' },
        microCheck: 'State the technique your rule covers and its retro-match count from the current pool.',
      },
    ],
    hint: 'Guided mode is ON: the Sigma Console guide walks the live loop — write against a real pattern → run and read the report → check ATT&CK coverage.',
  },

  intel: {
    title: 'Threat Intel',
    works: 'Threat Intel is the enrichment workbench: look up IPs, domains and hashes against reputation, geolocation and campaign membership; tag IOCs into the watchlist (which future alerts then match automatically); and track active campaigns across the estate. Every indicator you enrich here is a verdict input for triage, mail and hunt.',
    mechanics: [
      'Lookup results carry source confidence — two sources agreeing beats one source shouting.',
      'Tagging an IOC feeds the watchlist AND the alert-matching pipeline: your tag work compounds.',
      'IOC chips elsewhere (triage, mail, hunt) deep-link straight into a live lookup here.',
    ],
    steps: [
      {
        title: 'Start from the strongest indicator',
        where: 'Lookup bar — paste the alert\'s/hunt\'s strongest external indicator.',
        anchor: 'intel.lookup',
        why: 'Not every indicator deserves a lookup: the one with the highest base-rate of meaning (a hash, a domain from the headers) buys the most signal per query.',
        normalVs: { normal: 'A lookup on a routine CDN/SaaS infrastructure domain.', suspicious: 'Skipping enrichment and classifying on gut — or burning time on throwaway subdomains.' },
        microCheck: 'Pick the single strongest indicator from your current case and run the lookup.',
      },
      {
        title: 'Read the reputation',
        where: 'Reputation panel — verdict, source confidence, geolocation, first/last seen.',
        anchor: 'intel.reputation',
        why: 'Reputation is probabilistic, not binary: source confidence, how long the indicator has existed and whether multiple sources agree turn a "malicious" stamp into evidence you can actually cite.',
        normalVs: { normal: 'Aged infrastructure, clean or business-partner categorization, multiple agreeing sources.', suspicious: 'A domain registered days ago, flagged independently by two-plus sources, or tied to an active campaign.' },
        microCheck: 'Cite the reputation in evidence form: verdict, confidence, source count, age.',
      },
      {
        title: 'Check campaign membership',
        where: 'Enrichment panel — campaign attribution and related indicators.',
        anchor: 'intel.enrichment',
        why: 'Campaign membership upgrades your case: a random bad IP is a nuisance, a known-campaign infrastructure node is an adversary you can pivot on (and brief leadership about).',
        normalVs: { normal: 'No campaign attribution — an isolated, possibly scan noise indicator.', suspicious: 'The indicator is part of a tracked campaign with a TTP profile and other observed indicators.' },
        microCheck: 'Note the campaign (if any) and one related indicator worth watching.',
      },
      {
        title: 'Tag the IOC & watchlist it',
        where: 'Tag controls — mark the indicator as malicious/suspicious/benign for the watchlist.',
        why: 'Tagging is how you leave the estate smarter than you found it: the watchlist feeds future alert matching automatically, and the next analyst inherits your enriched indicator instead of re-querying it.',
        normalVs: { normal: 'A tag consistent with the evidence and confidence level.', suspicious: 'Tagging "malicious" on a single low-confidence source — poisoning future alerts with your guess.' },
        microCheck: 'Tag the indicator at the confidence level your evidence supports.',
      },
    ],
    hint: 'Guided mode is ON: the Intel guide teaches the enrichment method — strongest indicator → reputation → campaign → tag with calibrated confidence.',
  },

  incidents: {
    title: 'Incidents',
    works: 'Incidents is the case room for confirmed problems: a Kanban-style board of open incidents, each with an evidence-timeline, scoped blast radius, containment state, analyst notes and a guided response plan (NIST-aligned phases). Actions you take in other views (escalations, campaign incidents, containments) land here as case activity — the record is built from what you actually did, not what you remember.',
    mechanics: [
      'Work by blast radius: contain before eradicate — and the phase order is scored.',
      'Every action you take anywhere lands in the incident\'s activity log in real time.',
      'Closing requires a lessons-learned note — the AAR reads these.',
    ],
    steps: [
      {
        title: 'Read the incident card & blast radius',
        where: 'Board — severity, affected entities, current phase, SLA state.',
        anchor: 'incidents.board',
        why: 'Blast radius decides the next move: one contained host is a precision problem, a credential-exfil chain across five hosts is an all-hands one. Board triage is incident triage.',
        normalVs: { normal: 'A scoped incident with contained entities and a clear phase.', suspicious: 'Growing affected-entity list while the incident sits in "investigate" — it is outpacing you.' },
        microCheck: 'Say the blast radius: how many entities, which tiers, what phase.',
      },
      {
        title: 'Walk the evidence timeline',
        where: 'Timeline — the ordered event chain with what triggered each step.',
        anchor: 'incidents.timeline',
        why: 'The timeline is the incident\'s spine: it shows the attack\'s progression AND your response\'s progression. Mismatched pacing (attack fast, response slow) is your earliest warning.',
        normalVs: { normal: 'Response steps landing within minutes of each attack step.', suspicious: 'Long gaps between attack progression and your response actions.' },
        microCheck: 'Note the attack\'s key step and your response\'s — how far apart are they?',
      },
      {
        title: 'Verify containment state',
        where: 'Evidence & containment panel — what is contained, isolated, blocked; what is NOT.',
        anchor: 'incidents.evidence',
        why: 'Incidents die in the gap between "we isolated it" and "we isolated all of it": the containment list must cover every entity in the blast radius, or the attacker still has a foothold.',
        normalVs: { normal: 'Every affected entity shows a containment action.', suspicious: 'Entities in the blast radius with no containment action — the classic re-infection vector.' },
        microCheck: 'Cross-check every affected entity against the containment list.',
      },
      {
        title: 'Log the case note',
        where: 'Notes — the running case record.',
        anchor: 'incidents.notes',
        why: 'Incidents are shift-spanning: the note is the ONLY continuity mechanism when you hand off at 06:00. Notes are also what the AAR and your methodology score read later.',
        normalVs: { normal: 'Notes timestamped, decision-anchored, updated per phase.', suspicious: 'One note from four phases ago, or none.' },
        microCheck: 'Write one decision-anchored note for the current phase before proceeding.',
      },
      {
        title: 'Close with lessons',
        where: 'Close controls — resolution summary + lessons learned.',
        why: 'A closed incident without lessons is a closed file, not closed intelligence: the lessons feed the AAR and (when real SOC) the detection backlog. On the platform, the closure summary is graded.',
        normalVs: { normal: 'A closure that names the root cause, the recovery and one concrete lesson.', suspicious: '"Resolved" with no cause, no recovery note, no lesson.' },
        microCheck: 'Draft the closure: cause, action, recovery, one lesson — then close it.',
      },
    ],
    hint: 'Guided mode is ON: the Incidents guide walks the case method — blast radius → timeline → containment gaps → notes → lessons-earned closure.',
  },

  dashboard: {
    title: 'Command Center',
    works: 'The Command Center is the shift overview: live queue pressure, SLA risk, analyst streak, the KPI stat band, and the handover card that drafts itself from what actually happened this shift (with an AI-assisted draft button). It is a READ-mostly view — the craft it teaches is reading a SOC at a glance and handing it over properly.',
    steps: [
      {
        title: 'Read left to right',
        where: 'Stat band + queue panels — pressure, SLA, streak, mix.',
        anchor: 'dash.metrics',
        why: 'The band is ordered by escalation logic: volume → backlog risk → performance. Reading it in order answers "is the floor OK" in ten seconds.',
        normalVs: { normal: 'Balanced mix, green SLA, steady streak.', suspicious: 'SLA risk concentrated on one severity — or a backlog that grows across refreshes.' },
        microCheck: 'Say the one number that would trigger you to escalate floor capacity, and its value now.',
      },
      {
        title: 'Check the queue composition',
        where: 'Queue panel — noise vs attack vs campaign mix.',
        anchor: 'dash.queue',
        why: 'Volume without mix misleads: 50 noise alerts is a Tuesday; 3 campaign steps chained is an intrusion. The mix is the early-warning signal.',
        normalVs: { normal: 'Mostly noise/single attacks, campaigns sparse.', suspicious: 'Campaign count climbing — or attack singles sharing entities.' },
        microCheck: 'Note the mix and whether any campaign is actively chaining.',
      },
      {
        title: 'Hand the shift over',
        where: 'Handover card — the auto-drafted summary + AI polish.',
        why: 'The handover is the shift\'s last deliverable: it must carry state (open items, risks, watch-fors), not narrative. The card drafts from real activity — your job is to verify it lies nowhere.',
        normalVs: { normal: 'A handover naming open escalations, SLA risks and watch-fors.', suspicious: 'A handover that says "all clear" while the board holds open incidents.' },
        microCheck: 'Read the handover draft and flag one fact it should add or correct.',
      },
    ],
    hint: 'Guided mode is ON: the Command Center guide teaches the shift read — stat band → mix → honest handover.',
  },

  network: {
    title: 'Network Monitor',
    works: 'Network Monitor is the traffic workbench: live flow records, top talkers, DNS analytics, beacon-interval anomaly detection and IOC sightings crossing the wire. The craft: separate routine business traffic from low-and-slow C2 by PATTERN (regularity, destination fixation, size profile), not by volume.',
    mechanics: [
      'The anomaly flag marks flows whose interval regularity suggests beaconing — the single highest-value signal on this view.',
      'DNS analytics surface DGA lookups and tunneling (high entropy, odd query lengths).',
      'IOC sightings cross-reference the wire against the watchlist you build in Threat Intel.',
    ],
    steps: [
      {
        title: 'Scan top talkers',
        where: 'Top talkers — volume leaders, src→dst pairs.',
        anchor: 'net.top-talkers',
        why: 'Volume finds backups and scanner noise, which you must recognize to EXCLUDE. Top talkers are the denominator: what normal looks like today.',
        normalVs: { normal: 'Backup servers, proxies, update services — expected pairs at expected volumes.', suspicious: 'A workstation out-talking servers, or one dst IP consuming a host\'s traffic.' },
        microCheck: 'Name the top pair and whether it is expected business traffic.',
      },
      {
        title: 'Hunt beacons, not volume',
        where: 'Flows — interval regularity, destination fixation, size profile.',
        anchor: 'net.flows',
        why: 'C2 beacons are LOW volume and HIGH regularity — the opposite of what volume sorting surfaces. The interval column is where sleep-timers leave their signature.',
        normalVs: { normal: 'Irregular intervals (human-driven browsing, polling jitter).', suspicious: 'Near-constant intervals (60s ± 2s) to a single external destination, small fixed-size payloads.' },
        microCheck: 'Find the flow with the most regular interval and say whether its destination is expected.',
      },
      {
        title: 'Read the anomaly flags',
        where: 'Anomaly panel — the beacon-candidate set the detector marked.',
        anchor: 'net.anomaly',
        why: 'The flag is the detector\'s opinion, not a verdict: it fires on regularity that can also be monitoring agents. Your read of WHAT is beaconing decides everything downstream.',
        normalVs: { normal: 'Flagged flows belong to monitoring/heartbeat agents on expected destinations.', suspicious: 'A flagged flow on a workstation to a fresh domain with a heartbeat cadence.' },
        microCheck: 'Take one flagged flow and classify it: heartbeat/monitoring vs. suspicious.',
      },
      {
        title: 'Correlate DNS & IOC sightings',
        where: 'DNS panel + IOC sightings — query patterns crossing the watchlist.',
        anchor: 'net.dns',
        why: 'Beacons need names: DGA domains (high-entropy, many NXDOMAIN) and DNS tunnels (odd query lengths) show up HERE even when the flow looks boring. Watchlist crossings tie the wire to your intel work.',
        normalVs: { normal: 'Clean corporate DNS, expected SaaS domains, no watchlist crossings.', suspicious: 'A run of high-entropy NXDOMAINs from one host, or a watchlist IP/domain crossing the wire.' },
        microCheck: 'Check DNS for entropy/NXDOMAIN patterns and note any watchlist crossing.',
      },
    ],
    hint: 'Guided mode is ON: the Network guide teaches pattern-over-volume — top talkers → beacon intervals → anomaly reads → DNS/IOC crossings.',
  },

  vulns: {
    title: 'Vulnerabilities',
    works: 'Vulnerabilities is the risk-ranked estate scanner: findings carry CVSS, exploitability signals, KEV (Known Exploited Vulnerabilities) listing, exposure context, and a lifecycle you drive (assign, track, risk-accept with justification, false-positive mark, rescan). The craft: prioritize by exploitability in YOUR context, not raw CVSS.',
    mechanics: [
      'KEV-listed and internet-exposed items outrank higher-CVSS internal ones — exploitability beats severity.',
      'Risk-acceptance is a real decision with an approver, a justification and an expiry — not a "later" pile.',
      'Rescans refresh scores; closing happens in remediation, not here.',
    ],
    steps: [
      {
        title: 'Rank by exploitability',
        where: 'Critical queue — KEV, exposure, EPSS-style signals, CVSS as tiebreak.',
        anchor: 'vulns.kev',
        why: 'CVSS measures theoretical impact; exploitability measures whether anyone will actually bother. A 7.1 with a public exploit on an exposed host beats a 9.8 on an internal, segmented box.',
        normalVs: { normal: 'High-CVSS internal findings with no KEV listing and no public exploit.', suspicious: 'KEV-listed, internet-exposed, authentication-bypass class — patch tonight regardless of CVSS.' },
        microCheck: 'Re-order the top of the queue by exploitability and say what moved to #1.',
      },
      {
        title: 'Check exposure context',
        where: 'Finding detail — zone, exposure, compensating controls.',
        anchor: 'vulns.critical',
        why: 'The same CVE on a DMZ host and a lab host are different risks. Exposure + compensating controls are how you calibrate — and how you defend a risk-acceptance later.',
        normalVs: { normal: 'Internal zone, MFA in front, WAF compensating.', suspicious: 'Internet-facing, no compensating control, admin-plane service.' },
        microCheck: 'For the top finding: exposure zone + any compensating control — say which one lowers the risk and why.',
      },
      {
        title: 'Verify the finding is real',
        where: 'Detail — banner/version evidence vs. scanner fingerprints.',
        anchor: 'vulns.cvss',
        why: 'Scanners fingerprint by banner: a backported patch looks like the vulnerable version. Marking a true false positive is worth as much as fixing a real one.',
        normalVs: { normal: 'Version evidence matches the vulnerable range.', suspicious: 'Banner says vulnerable but the distro backported the fix months ago — FP.' },
        microCheck: 'Check one finding\'s evidence chain: is the version actually vulnerable?',
      },
      {
        title: 'Drive the lifecycle',
        where: 'Lifecycle controls — assign, track, risk-accept with expiry, FP-mark, rescan.',
        why: 'Vulnerability management IS the workflow: an assigned owner, a tracked state, a justified acceptance or a verified fix. Unassigned findings age into risk debt.',
        normalVs: { normal: 'Every critical has an owner and a state; acceptances have approver + expiry.', suspicious: 'Criticals sitting "New" for weeks, or open acceptances with no expiry.' },
        microCheck: 'Assign or act on the top finding — no critical sits unowned after you pass through.',
      },
    ],
    hint: 'Guided mode is ON: the Vulns guide teaches context-first prioritization — exploitability → exposure → verify → lifecycle discipline.',
  },

  home: {
    title: 'Home',
    works: 'Home is the launch deck: the next-action card (why-explained recommendation engine), the continue-training rail, live estate vitals and the restartable 60-second tour. In Guided mode the next-action card explains WHY each recommendation is made — off, it just names the action.',
    steps: [
      {
        title: 'Read the next-action rationale',
        where: 'Next-action card — the recommended action plus its reasoning.',
        anchor: 'home.continue',
        why: 'The recommendation engine ranks by your profile (weak skills, goal role, queue state). Reading the WHY teaches you the ranking logic — after a while you predict it, which is the point.',
        normalVs: { normal: 'A recommendation matching your actual weak area.', suspicious: 'Ignoring the card and drilling your comfort topic — the training equivalent of junk food.' },
        microCheck: 'Read today\'s recommendation and say what weakness it targets.',
      },
      {
        title: 'Continue where you left off',
        where: 'Continue rail — the last training module and its state.',
        why: 'Spaced repetition beats novelty: finishing the interrupted drill consolidates more than starting a fresh topic. The rail exists so the cheap right answer is one click away.',
        normalVs: { normal: 'Resuming the interrupted case and finishing it.', suspicious: 'Abandoned half-finished modules stacking up on the rail.' },
        microCheck: 'Resume (or finish) the top rail item.',
      },
    ],
    hint: 'Guided mode is ON: the Home next-action card explains every recommendation\'s reasoning; off, it names the action and trusts you.',
  },

  playbooks: {
    title: 'Playbooks',
    works: 'Playbooks is the response library: versioned, graded runbooks (NIST-phased) you run end-to-end, amend by adding/removing steps (versioned into the library), and execute against real incidents. Steps are graded — running a playbook properly is measured work, and amendments that make the next run better are the craft.',
    steps: [
      {
        title: 'Run one end-to-end first',
        where: 'Library — pick the playbook matching your open incident/workflow.',
        anchor: 'playbooks.library',
        why: 'Adapting a playbook you have never run is editing blind: you cannot know which step is wrong until you have felt the run. Discipline: run the canonical version once, THEN amend.',
        normalVs: { normal: 'A first run executed as written, steps landing in order.', suspicious: 'Amending before the first run completes.' },
        microCheck: 'Run (or walk) one playbook as-written before touching any step.',
      },
      {
        title: 'Check each step\'s grading',
        where: 'Steps panel — the step, its evidence requirement, the grade state.',
        anchor: 'playbooks.steps',
        why: 'Each step names the evidence that marks it done — the grade is methodology, not a checkbox. Skipping the evidence is skipping the work the step exists for.',
        normalVs: { normal: 'Steps completing with their evidence attached.', suspicious: 'Steps checked-off with no evidence — the "we did the thing" audit failure.' },
        microCheck: 'Complete one step WITH its evidence, not just its checkbox.',
      },
      {
        title: 'Amend with a reason',
        where: 'Amend controls — add/remove steps, versioned.',
        why: 'An amendment without a rationale is churn: the version history should read as the playbook LEARNING — "added verify-backup-integrity because the October incident" is institutional memory.',
        normalVs: { normal: 'Amendments citing the incident/gap that motivated them.', suspicious: 'Steps removed for convenience mid-run.' },
        microCheck: 'Add one step you would want NEXT time, and name the reason.',
      },
    ],
    hint: 'Guided mode is ON: the Playbooks guide teaches runbook discipline — run canonical → graded steps → reasoned amendments.',
  },

  terminal: {
    title: 'SIEM Terminal',
    works: 'The SIEM Terminal is a read-only query console over the simulation: a schema-hinted query editor, result grid and command history. Query the same estate every other view renders — this is where the "learn the query language" craft lives, and every query you run lands in the case record.',
    steps: [
      {
        title: 'Learn the verbs with help',
        where: 'Command line — run `help` for the verb list.',
        anchor: 'siem.query-editor',
        why: 'The console is read-only against the simulation: no risk, total freedom. `help` (and `whoami` for your seat context) is the intended on-ramp — nobody memorizes a query language first.',
        normalVs: { normal: 'Probing verbs and schema before the real query.', suspicious: 'Guessing syntax blind and concluding "the terminal is broken".' },
        microCheck: 'Run `help` and name the verb you\'d use to search alert events.',
      },
      {
        title: 'Query with the schema hint',
        where: 'Schema hint panel — field names + types for the current dataset.',
        anchor: 'siem.schema-hint',
        why: 'The hint panel is the dictionary: field names, types, allowed values. Querying against it is the difference between precision and a wall of red text.',
        normalVs: { normal: 'Fields chosen from the hint, values matching their types.', suspicious: 'Querying field names that do not exist and reading the empty result as "no data".' },
        microCheck: 'Write one query using only schema-hinted fields.',
      },
      {
        title: 'Read results like evidence',
        where: 'Results grid + history — the returned rows, then recall via history.',
        anchor: 'siem.results',
        why: 'A result set is a claim about the estate — read it as evidence: how many rows, what time range, which entities. History lets you re-run and DIFF the same query, which is how anomaly queries are validated.',
        normalVs: { normal: 'Row counts and time ranges consistent with the asked question.', suspicious: 'An empty result taken as proof of absence — often a filter typo (check history).' },
        microCheck: 'Re-run your last query from history and confirm it returns the same shape.',
      },
    ],
    hint: 'Guided mode is ON: the Terminal guide teaches the console craft — verbs → schema → evidence-grade result reading.',
  },

  aar: {
    title: 'After-Action Report',
    works: 'The After-Action Report assembles from closed cases and shift activity: the timeline (facts) comes first, root-cause analysis second, then metrics and lessons — with export for the record. The discipline it teaches: facts before interpretation, in that order, every time.',
    steps: [
      {
        title: 'Write the timeline first',
        where: 'Timeline section — the ordered factual event chain.',
        why: 'Facts first is not a style preference: interpretation written before facts gets bent to fit the narrative. The timeline is assembled from real case records — verify it reads as what ACTUALLY happened.',
        normalVs: { normal: 'A timeline of verifiable events with timestamps and sources.', suspicious: 'A timeline with inferred causes embedded in the event lines.' },
        microCheck: 'Read the assembled timeline and flag any line that is an interpretation, not a fact.',
      },
      {
        title: 'Root-cause second',
        where: 'Root cause section — the causal chain behind the timeline.',
        why: 'Root cause earns its place by explaining the timeline: every causal claim must trace to an event line. The test is the "why" chain landing on a fixable node, not "user was careless".',
        normalVs: { normal: 'A cause chain terminating in a controllable control gap.', suspicious: '"Human error" as the root cause — the unfixable non-cause.' },
        microCheck: 'Trace your root-cause chain: does it end somewhere you can actually fix?',
      },
      {
        title: 'Metrics & lessons, then export',
        where: 'Metrics + lessons sections, then export.',
        why: 'The metrics section keeps the report honest (detection latency, response pacing); the lessons section is the only part anyone reads twice. Export produces the shareable record.',
        normalVs: { normal: 'Lessons that name a change ("tune rule X"), not a complaint.', suspicious: 'Lessons like "be more vigilant" — unfalsifiable and useless.' },
        microCheck: 'Write one lesson that names a concrete change, then export.',
      },
    ],
    hint: 'Guided mode is ON: the AAR guide enforces the order — facts → root cause → metrics/lessons → export.',
  },

  frameworks: {
    title: 'Frameworks',
    works: 'Frameworks is the technique gym: ATT&CK-style framework drills where training a technique pre-sets the matching triage context (L1 · Guided · Standard) and field drills grade your answer BEFORE showing the teaching why. The learning loop: try → get graded → see why — the why lands 10× harder after a wrong answer.',
    steps: [
      {
        title: 'Pick a technique, not a mood',
        where: 'Framework matrix — techniques by tactic/stage.',
        why: 'The matrix maps your coverage: picking by curiosity is fine, picking by WEAKNESS is training. Your triage accuracy stats tell you which techniques you misjudge.',
        normalVs: { normal: 'A drill on a technique you have mis-called before.', suspicious: 'Re-drilling your strongest technique for the comfortable pass.' },
        microCheck: 'Pick the technique you have most recently mis-called in triage.',
      },
      {
        title: 'Answer before the reveal',
        where: 'Field drill — answer, THEN the graded why appears.',
        why: 'The grade-then-reveal order is deliberate: the why sticks when it explains YOUR wrong answer, not a hypothetical one. Skipping to the reveal converts training into reading.',
        normalVs: { normal: 'A committed answer, then reading the why against it.', suspicious: 'Answer-peeking then "confirming" — the comfortable zero-learning loop.' },
        microCheck: 'Run one drill: commit an answer you would sign, then read the why.',
      },
    ],
    hint: 'Guided mode is ON: Frameworks drills grade-then-teach — answer committed, then the why. Training a technique pre-sets the matching triage drill.',
  },

  training: {
    title: 'Training Lab',
    works: 'The Training Lab is the scenario engine: pick level (L1 triage → L2 investigation → L3 hunt), mode and category, get a scored scenario with a real decision script and a Case Room wing for guided, server-graded cases. L1 is fully guided; L3 assumes senior craft and grades accordingly.',
    mechanics: [
      'The decision script is SERVER-graded — your choices converge the scenario; there is no client-side answer to peek at.',
      'Scenario authoring (Administration) feeds new docs straight into this lab after schema validation.',
    ],
    steps: [
      {
        title: 'Match the level to your gap',
        where: 'Level/mode/category picker — the pre-set or your own.',
        anchor: 'training.objectives',
        why: 'The pre-set (L1 · Guided · Phishing · Standard) exists because it is the right START, not the ceiling. The level choice sets both difficulty and grading strictness — sandbagging L1 caps your skill signal.',
        normalVs: { normal: 'A level matching your actual current tier.', suspicious: 'Parking at L1 forever because the grading is gentler.' },
        microCheck: 'Name your current tier honestly and set the picker to it.',
      },
      {
        title: 'Read the objectives before acting',
        where: 'Objectives panel — what this scenario scores.',
        anchor: 'training.scenario',
        why: 'The objectives are the scoring contract: acting before reading them is being graded on rules you have not seen. Every decision the script offers maps to one.',
        normalVs: { normal: 'Objectives read, decisions made against them.', suspicious: 'Clicking through the decision script on vibes.' },
        microCheck: 'Restate the top objective in your own words before the first decision.',
      },
      {
        title: 'Work the Case Room method',
        where: 'Case Room — the guided, server-graded cases.',
        why: 'Case Room cases are the bridge to real work: same evidence reading, same classification discipline, same authority model — but with a script that converges on your choices.',
        normalVs: { normal: 'A case worked evidence-first with notes.', suspicious: 'Decision-first, evidence-fitted-after.' },
        microCheck: 'Take one Case Room case to a classified, documented close.',
      },
    ],
    hint: 'Guided mode is ON: the Training Lab guide teaches scenario discipline — honest level → objectives first → Case Room method.',
  },

  academy: {
    title: 'Academy',
    works: 'The Academy is the curriculum: structured lessons (worked investigation timelines), guided practice, solo challenges and certification exams. Lessons keep guided hints even under the platform switch; certification exams ALWAYS run in exam conditions — that is the point of a certificate.',
    steps: [
      {
        title: 'Lesson → practice → solo',
        where: 'Lesson panel — worked timeline, guided practice, then solo challenge.',
        why: 'The three-stage ramp is spaced difficulty: watch the worked example, replicate with guidance, then perform alone. Skipping to solo is allowed; skipping the LESSON is just slower.',
        normalVs: { normal: 'The full ramp on a new topic.', suspicious: 'Solo challenges on unread topics for the XP.' },
        microCheck: 'Complete one lesson + its guided practice before any solo attempt.',
      },
      {
        title: 'Certification = exam conditions',
        where: 'Certification exams — stripped, timed, server-graded.',
        why: 'Certifications are proctored by design: no hints (whatever the platform switch says), questions stripped client-side, grading server-side. Your certificate is only worth what the exam conditions protected.',
        normalVs: { normal: 'An honest attempt under clean conditions.', suspicious: 'Looking for the answer key — the certificate that buys nothing.' },
        microCheck: 'Sit one exam honestly and read your weakest section\'s debrief after.',
      },
    ],
    hint: 'Guided mode is ON: Academy lessons/practice teach with hints; certification exams always run exam conditions regardless of this switch.',
  },

  interview: {
    title: 'Interview Room',
    works: 'The Interview Room is the oral-exam simulator: L1/L2/L3 panels of scenario questions you answer OUT LOUD before comparing to the model answer. Guided mode shows the rubric BEFORE you grade yourself; off, you meet the rubric only after committing.',
    steps: [
      {
        title: 'Answer aloud first',
        where: 'Panel stage — the question, your spoken answer, then reveal.',
        why: 'The point of the room is articulation: answering aloud exposes gaps silent reading hides — the exact skill panel interviews test. The reveal order enforces it.',
        normalVs: { normal: 'A committed spoken answer, then the model.', suspicious: 'Reading the model answer first and "agreeing" — the zero-signal pass.' },
        microCheck: 'Answer one question aloud (actually aloud) before revealing the model.',
      },
      {
        title: 'Grade against the rubric',
        where: 'Rubric panel — the scoring dimensions for the question.',
        why: 'The rubric is what interviewers actually score on: structure, prioritization, trade-off awareness. Self-grading against it calibrates your internal scoring to the real one.',
        normalVs: { normal: 'Self-grade matching the rubric dimensions, honestly.', suspicious: 'Self-grade of "nailed it" with no rubric reference.' },
        microCheck: 'Self-grade one answer against each rubric dimension and note the weakest.',
      },
    ],
    hint: 'Guided mode is ON: the Interview Room shows the rubric before you self-grade; answer aloud first — the room enforces the reveal order.',
  },

  career: {
    title: 'Career Progress',
    works: 'Career Progress is your roadmap: role tracks (eleven of them) measured on what you actually DID here — accuracy by category, escalation quality, hunt outcomes — a skill-gap matrix against your goal role, and the curriculum chips that close the gaps. Set a goal role and every "do this next" hint across the platform starts serving that roadmap.',
    steps: [
      {
        title: 'Set the goal role first',
        where: 'Goal role selector — the target track.',
        why: 'Every recommendation engine on the platform (Home, triage hints, curriculum chips) orients to the goal role. Without one, they optimize generically; with one, the whole platform becomes a curriculum for THAT job.',
        normalVs: { normal: 'A goal role matching your actual ambition.', suspicious: 'No goal set, or goal-shopping weekly (the engine never converges).' },
        microCheck: 'Set (or confirm) your goal role and say why it is the one.',
      },
      {
        title: 'Read the skill-gap matrix',
        where: 'Gap matrix — your measured skills vs. the goal role\'s bar.',
        why: 'The matrix is measured work, not vibes: every cell maps to activity you did or did not do. The two reddest cells are your next two drills — this view literally tells you what to practice.',
        normalVs: { normal: 'Drilling the reddest cells first.', suspicious: 'Polishing green cells for the perfect-looking matrix.' },
        microCheck: 'Name your two reddest cells and the drill that addresses each.',
      },
      {
        title: 'Follow the curriculum chips',
        where: 'Curriculum chips — the recommended next drills for the gap.',
        why: 'The chips are the engine\'s plan for your gap; following them in order is the shortest path to the goal role. They also carry the honest truth that some cells need REPETITION, not novelty.',
        normalVs: { normal: 'Working chips in order, re-doing the spaced ones.', suspicious: 'Cherry-picking the fun chips and leaving the boring red ones.' },
        microCheck: 'Complete one chip (or note the next one queued) before leaving the view.',
      },
    ],
    hint: 'Guided mode is ON: the Career guide teaches roadmap discipline — goal role → reddest cells → chips in order. The engine serves whatever goal you set.',
  },

  admin: {
    title: 'Administration',
    works: 'Administration is the operator surface: scenario authoring (validate YAML scenario docs against the authored-subset schema before they enter the Training Lab), the live intel key vault (masked tails, rotation ledger) and platform posture. It is an operator bench, not a drill — guided hints here explain the OPERATIONS, not investigation method.',
    steps: [
      {
        title: 'Validate before you author',
        where: 'Scenario authoring panel — paste/validate, then commit.',
        why: 'A malformed scenario doc breaks the Training Lab for every learner that loads it: the schema validation gate is the whole point of the panel. Validate-first is the operator discipline.',
        normalVs: { normal: 'Docs passing validation before commit.', suspicious: 'Committing YAML that "looks right" and letting the lab find the break.' },
        microCheck: 'Validate one scenario doc and read the validation report.',
      },
      {
        title: 'Rotate keys when tails drift',
        where: 'Intel key vault — masked tails, rotation ledger.',
        why: 'The masked tail is your only truthful view of which key the provider portal holds: when it stops matching, the key on disk is stale. The rotation ledger gives you the when/who of every rotation.',
        normalVs: { normal: 'Masked tails matching the provider portal, ledger current.', suspicious: 'A masked tail that no longer matches the portal — rotate, then verify the new tail lands.' },
        microCheck: 'Check one key\'s masked tail against the rotation ledger\'s last entry.',
      },
    ],
    hint: 'Guided mode is ON: the Administration guide explains the operator surfaces — validate-first authoring and key-tail rotation discipline.',
  },

  investigations: {
    title: 'Training Lab · Case Room',
    works: 'The legacy Investigations deep link now redirects here — the Training Lab\'s Case Room holds the guided, server-graded investigation cases this view used to carry.',
    steps: [],
    hint: 'Investigations now lives in the Training Lab (Case Room wing) — the guided, server-graded cases are there.',
  },

  profile: {
    title: 'My Profile',
    works: 'Your one complete record: identity, Academy progress from the same graders as the floor, certificates with public verify links, security (password + sessions), and the privacy controls for the opt-in public profile. Honest zeros everywhere — a number only appears when a graded row backs it.',
    steps: [],
    hint: 'The numbers here are the same ones the Academy shows — lessons count when the knowledge check passed; exam bests come from submitted attempts. The shared floor (triage, incidents, hunts) is simulation-wide, so it is labelled instead of faked per-user.',
  },
}

// v200: convenience — the per-view hint the shell strip renders.
export function guideHintFor(view: SocView): string {
  return GUIDES[view].hint
}
