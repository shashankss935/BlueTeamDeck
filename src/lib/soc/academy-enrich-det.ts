// ============================================================
// CyberRange SOC — Academy 5.0 lesson enrichment · DET-401
// Detection Engineering & Threat Content: lifecycle,
// telemetry, SPL/KQL, ETW/eBPF, Sigma, detection-as-code,
// network content, design patterns, normalization,
// performance, YARA, testing, FP tuning, intel-to-content,
// metadata, lifecycle governance.
// All samples are SYNTHETIC TRAINING DATA.
// ============================================================

import type { TrackEnrichment } from './academy-enrich'

export const DET_ENRICH: TrackEnrichment = {

  'det-01': {
    intro: 'Detection engineering is a lifecycle discipline, not rule-writing: hypothesis → authoring → testing → deployment → monitoring → tuning/deprecation, with every transition owned and evidenced. This lesson establishes the lifecycle as the frame every subsequent skill plugs into — the difference between content that compounds and content that decays.',
    prereqs: ['m0-06', 'l3-06'],
    baseline: [
      { context: 'Lifecycle state tracking', normal: 'Every rule carries its state, owner, validation date and next review; transitions are logged events', suspicious: 'Rules without states (everything implicitly "production" forever); ownership lost at author-departure; validations that predate major telemetry changes', note: 'The state IS the governance: a rule whose state nobody knows is a rule nobody owns' },
      { context: 'Hypothesis provenance', normal: 'Every rule cites its origin: a case, a hunt, intel, a purple finding — the "why does this exist" trail', suspicious: 'Rules that exist because "we found it in a blog once"; content whose original rationale is folklore', note: 'Provenance drives evolution: when the originating case-class disappears, the rule\'s next review knows to ask whether it should too' },
      { context: 'State hygiene across rules', normal: 'Every rule registry state current; validation dates inside the 90-day window', suspicious: 'States stale after team churn; validations predating telemetry changes; temporary states permanent', note: 'The state IS governance: unowned content is the graveyard inventory' },
    ],
    evidence: [
      {
        label: 'The lifecycle board, one rule\'s full journey', source: 'Detection registry (synthetic training data)',
        kind: 'rule',
        content: `RULE DET-104 — lifecycle record [SYNTHETIC DATA]

origin: hunt H-2026-14 (OAuth-consent-after-anomaly)
  → the hypothesis that earned the rule, cited forever
states (each with date, owner, evidence):
  DRAFT       2026-03-10  [L3]  logic from the hunt query
  TESTED      2026-03-12  [L3]  fixtures: 3 TP (case-derived)
    + 41 benign (onboarding census); CI green
  DEPLOYED    2026-03-12  [DE]  SPL+KQL via converters;
    noise contract: 0-2/wk expected
  MONITORED   2026-03-19  first week: 1 alert (the campaign
    catch — the origin case class, validating the provenance
    model); rate within contract
  TUNED       2026-05-02  benign rate 6/wk for 2 wks (over
    contract) → the IT-initiated onboarding shape excluded
    (vendor-verified-apps lookup); rate → 0-1/wk
  REVIEWED    2026-06-12  quarterly: contract holds; ATT&CK
    mapping re-checked against version changes (tag intact)
  NEXT REVIEW 2026-09-12  or on: ATT&CK version change /
    telemetry schema change / noise-contract breach

THE LIFECYCLE LESSON: the record IS the discipline — every
  state has evidence, every transition an owner, and the
  review calendar has named triggers beyond time. A rule
  without this record is content at risk of silent decay.`,
        fields: [
          { name: 'the states-with-evidence list', meaning: 'each transition carries its proof: fixtures, contracts, catch-records, tuning events' },
          { name: 'the named review triggers', meaning: 'time AND events (ATT&CK changes, schema drift, contract breach): reviews fire when reality moves' },
        ],
        proves: 'The full lifecycle as an auditable record for one rule',
        doesNotProve: 'That tracked rules never decay — tracking makes decay VISIBLE and actionable; that is the achievable standard',
        correlateWith: ['the fixtures in CI', 'the noise-contract monitoring', 'the ATT&CK-version watch'],
      },
    ],
    interview: [
      'Walk a rule\'s lifecycle states — what evidence does each transition require?',
      'Why does provenance (the originating case/hunt) matter to a rule\'s eventual retirement?',
      'What evidence does each lifecycle transition require, and why does provenance drive retirement?',
    ],
    refs: [
      { label: 'Palantir — Detection Engineering blog series (public)', note: 'the lifecycle discipline this lesson implements' },
      { label: 'Sigma + CI practice documentation (sigmahq.io)', note: 'the tooling that enforces the lifecycle' },
    ],
    summary: {
      keyPoints: [
        'Lifecycle states with evidence and owners; transitions are logged events.',
        'Provenance (originating case/hunt/intel) drives evolution and retirement questions.',
        'Review triggers: time AND reality (ATT&CK versions, schema changes, contract breaches).',
      ],
      next: 'Next: telemetry first — coverage, logging levels and the data you actually have.',
    },
  },

  'det-02': {
    intro: 'Every detection is bounded by the telemetry it queries — and most detection failures are coverage failures wearing logic costumes. This lesson covers the telemetry-first discipline: inventorying what exists, at what level, with what fields, and designing detections against verified data rather than imagined data.',
    prereqs: ['l3-22', 'det-01'],
    baseline: [
      { context: 'Coverage inventory accuracy', normal: 'A living inventory: source, level (audit/verbose), fields, retention, population — verified against actual events', suspicious: 'Inventories from procurement documents (what was bought, not what streams); Sysmon configs assumed complete without verifying event coverage; fields documented but empty in practice', note: 'Verify against events, not docs: query each claimed field for a week of real data — empty claimed-fields are the inventory\'s silent lies' },
      { context: 'Logging-level awareness', normal: 'Audit levels set deliberately per source (PowerShell verbose/scriptblock, Sysmon config granularity); level changes change-controlled', suspicious: 'Detections querying events that require verbose logging where verbose is off; script-block logging disabled by default assumed present; level changes breaking detections silently', note: 'The level precedes the logic: every detection\'s data-source requirements are checked against the LEVEL the estate actually runs' },
      { context: 'Field-population reality', normal: 'Documented fields verified populated in weekly samples; levels audited per source', suspicious: 'Fields documented but empty; detections querying verbose-only events on standard-level hosts', note: 'Verify against events, not docs — the empty claimed-field is the inventory silent lie' },
    ],
    evidence: [
      {
        label: 'The coverage matrix, verified against reality', source: 'Telemetry program (synthetic training data)',
        kind: 'other',
        content: `TELEMETRY COVERAGE MATRIX (excerpt, verified) [SYNTHETIC]

SOURCE          LEVEL         KEY FIELDS        VERIFIED
process create  Sysmon EID1   Image/CL/Parent   30d sample:
                (all hosts)   /Hashes/GUID       100% populated
dns query       Sysmon EID22  Query/Results      85% hosts
                (config A+)                     (config A lacks
                                                 it — 312 hosts!)
powershell      Script-block  ScriptBlockText   90% coverage;
                logging ON                      10% servers miss
                (GPO set)                       the GPO target
registry        Sysmon 12/13  TargetObject/     config-dependent:
                              Details           41 configs in
                                                 the wild
winevent 4688   ON (fallback) NewProcessName    CL absent on
                                                 4688! (native
                                                 limitation)

THE VERIFICATION COLUMN — the whole lesson:
 each row verified by querying the fields against a week
 of real events. Findings from THIS verification:
 - the 312 hosts on config A have NO DNS telemetry: the
   tunneling detections silently miss them → migration
   ticket + detection-scope annotation (the rule's
   coverage note now names its real population)
 - 4688-as-fallback lacks CommandLine: detections written
   for Sysmon-level detail silently degrade on 4688-only
   hosts → the fallback population gets logic variants

THE DESIGN RULE: detections declare their data-source
requirements; the matrix declares what satisfies them;
the JOIN of the two is the rule's honest coverage. Rules
ship with their population — "works where the data is",
stated.`,
        fields: [
          { name: 'the verified column', meaning: 'inventories verified against real events — the empty-field discovery mechanism' },
          { name: 'the design rule', meaning: 'rules + matrix = honest coverage: detections ship with their real population, not their theoretical one' },
        ],
        proves: 'Telemetry-first as verified inventory feeding rule-scoped coverage claims',
        doesNotProve: 'That verification is one-time — configs drift (41 Sysmon configs!); the matrix re-verifies on cadence',
        correlateWith: ['the Sysmon config management (the 41-config problem)', 'GPO targeting reports', 'detection-population annotations'],
      },
    ],
    interview: [
      'How do you verify a coverage inventory — and what two silent failures did verification catch in the example?',
      'Why do detections need declared populations ("works where the data is")?',
      'How do you verify a coverage inventory, and which two silent failures did the example catch?',
    ],
    refs: [
      { label: 'Sysmon configuration documentation; Windows audit-policy/verbose-logging references (Microsoft Learn)', note: 'the level semantics' },
      { label: 'MITRE ATT&CK data-sources per technique (the requirements vocabulary)', note: 'the requirement-declaration standard' },
    ],
    summary: {
      keyPoints: [
        'Inventories verify against events, not documents: empty claimed-fields are silent lies.',
        'Logging levels precede logic: every rule\'s requirements checked against actual levels.',
        'Rules ship with real populations — the rule+matrix join is the honest coverage claim.',
      ],
      next: 'Next: SIEM query detections — SPL and KQL as authored content.',
    },
  },

  'det-09': {
    intro: 'The SIEM query is authored content: hypothesis-bearing, performance-conscious, reviewable logic that runs thousands of times against millions of events. This lesson covers query-detection authoring as engineering — the structure, the style, the cost discipline — beyond the analyst-level search craft of earlier lessons.',
    prereqs: ['l2-24', 'det-02'],
    baseline: [
      { context: 'Query structure', normal: 'Hypothesis comment header, staged logic (scope → filter → correlate → project), named steps a reviewer can follow', suspicious: 'Clever one-liners with no structure; nested subqueries five deep; magic values with no provenance ("why >40?")', note: 'The reviewer test: another engineer should understand the rule\'s logic AND its thresholds\' origins in one read' },
      { context: 'Cost consciousness', normal: 'Every rule carries its estimated per-run cost; scheduled rules time-bounded and field-projected; the cost ledger reviewed quarterly', suspicious: 'Rules running all-time searches; regex over raw events on hot paths; cost surprises at license-renewal because nobody measured', note: 'Query cost is a design input, not a discovery: measure at authoring, review at cadence, and the estate\'s detection capacity is a budget you manage' },
      { context: 'Rule readability review', normal: 'Staged logic a reviewer follows in one read; thresholds citing provenance', suspicious: 'Nested-subquery cleverness; magic values with no distribution behind them', note: 'The reviewer test: logic AND threshold origins understandable in one pass' },
    ],
    evidence: [
      {
        label: 'A query detection, authored to standard', source: 'Detection repository (synthetic training data)',
        kind: 'query',
        content: `RULE: kerberos-burst-from-single-host [SYNTHETIC]
hypothesis: Kerberoasting presents as many distinct-SPN
  ticket requests from one source in a short window
  (the l2-07 signature, as executable logic)
data requirements: DC 4769 forwarding (verified: matrix
  row DC-4769, 100%, 180d retention)
population: all DCs (annotation: full estate)

index=auth EventCode=4769 earliest=-1h
| stats dc(ServiceName) as spn_breadth,
        count as requests,
        values(encryption_type) as encs by src_host
| where spn_breadth >= 5
  AND requests >= 15
  AND match("0x17", encs)            <- RC4 requested
| lookup known_scanner src_host OUTPUT tag
| where isnull(tag)                   <- exclude the
                                        authorized pen-test
                                        range (time-boxed
                                        lookup, maintained)

THRESHOLD PROVENANCE (the magic values, explained):
  spn_breadth>=5: 30d benign distribution p99.9 = 3
    (a few multi-SPN service logons exist legitimately)
  requests>=15: attack corpus (public tooling samples +
    our 2 cases): 11-40+ per window
  rc4 required: modern domains default AES (0x12); RC4
    requested = the cracking-friendly choice, near-zero
    benign for fresh requests
  both-conditions AND: breadth OR volume alone over-matches;
  the compound earns the precision

COST: 1h window, ~180k events scanned, ~0.8s per run,
  hourly schedule → ~20s/day total. CHEAP; no optimization
  needed (the ledger records the "no action needed"
  decision).

OUTPUT CONTRACT: 0-2 alerts/day expected; >5/day for 2
  days = auto-ticket (the tuning path).`,
        fields: [
          { name: 'the hypothesis/requirements header', meaning: 'the rule\'s meaning and data dependencies declared before the logic — reviewable context' },
          { name: 'the threshold provenance', meaning: 'every magic value cites its distribution or corpus: the anti-folklore discipline' },
          { name: 'the cost block', meaning: 'measured at authoring, including the recorded decision to NOT optimize — the ledger\'s honesty' },
        ],
        proves: 'Query authoring to engineering standard: structure, provenance, cost, output contract',
        doesNotProve: 'That the thresholds stay optimal — the contract\'s breach-trigger handles drift; authoring is the starting point, not the end',
        correlateWith: ['the coverage matrix (requirements row)', 'the known-scanner lookup maintenance', 'the cost ledger'],
      },
    ],
    interview: [
      'What belongs in a query rule\'s header and threshold-provenance blocks?',
      'Why record a "no optimization needed" decision in the cost ledger?',
      'Why does the cost ledger record no-action-needed decisions?',
    ],
    refs: [
      { label: 'Splunk Search / Microsoft KQL references (performance sections)', note: 'the cost mechanics' },
      { label: 'Sigma-to-backend patterns (the portability discipline that follows)', note: 'the bridge to the next lessons' },
    ],
    summary: {
      keyPoints: [
        'Authored queries carry hypothesis headers, declared data requirements, staged logic.',
        'Thresholds cite provenance (benign distributions, attack corpora) — no unexplained magic values.',
        'Cost measured at authoring; the ledger records even "no action needed".',
      ],
      next: 'Next: ETW, eBPF and EDR telemetry internals — what the sensors actually emit.',
    },
  },

  'det-10': {
    intro: 'Detections are bounded by what sensors emit: ETW providers on Windows, eBPF probes on Linux, the EDR vendors\' normalized feeds. This lesson goes inside the telemetry: which providers carry which events, what eBPF can see, and how EDR feeds normalize — the sensor-side knowledge that separates detections that work from detections that wish.',
    prereqs: ['det-02'],
    baseline: [
      { context: 'ETW provider fluency', normal: 'The high-value providers known (kernel-process, PowerShell, DNS-client, .NET); events mapped to detections; provider enablement verified', suspicious: 'Detections assuming provider events that are not enabled; missing the provider entirely (kernel ETW for image loads — a whole detection class invisible without it)', note: 'ETW is the Windows telemetry buffet: providers are dishes you must explicitly order — the config is the menu' },
      { context: 'eBPF capability awareness', normal: 'Linux detections built on what eBPF probes actually expose (exec, open, connect, bind...) with overhead budgets respected', suspicious: 'Assuming kernel-level visibility that the probe set lacks; ignoring eBPF\'s overhead profile in production deployments; conflating auditd and eBPF events', note: 'eBPF and auditd are complementary Linux sensors with different events and costs — detections name their source the way they name their population' },
      { context: 'Sensor-source enablement', normal: 'Required providers and probes enabled per the map; source-layer choice recorded per rule', suspicious: 'Detections assuming unenabled providers; rules silent about their source layer', note: 'The config is the menu — providers are ordered explicitly or the class is invisible' },
    ],
    evidence: [
      {
        label: 'The sensor-source map — what emits what', source: 'Telemetry program (synthetic training data)',
        kind: 'other',
        content: `SENSOR-SOURCE MAP (Windows/Linux, excerpt) [SYNTHETIC]

CAPABILITY          ETW PROVIDER                 NOTES
process create      Microsoft-Windows-           the EID1 source;
                    Kernel-Process              also ETW gives
                                                it richer fields
                                                 than 4688
image/DLL load      Microsoft-Windows-          the LOLBin-
                    Kernel-Image                detection class
                                                (load events
                                                most SOCs lack)
powershell script   Microsoft-Windows-          script-block
                    PowerShell                  logging (needs
                                                GPO/levels —
                                                det-02 lesson)
dns client          Microsoft-Windows-          per-process DNS
                    DNS-Client                  attribution
network (kernel)    Microsoft-Windows-          connect/accept
                    Kernel-Network              with process

CAPABILITY          eBPF PROBE (Linux)          NOTES
exec                tracepoint/sys_enter_execve full argv
open/openat         tracepoint/sys_enter_*_openat file paths
connect             kprobes/tracepoints         socket-level
net events          cgroup/connect4 etc         per-cgroup
                    (containers!)

EDR NORMALIZATION LAYER (the vendor feed):
 the EDR maps ITS sensor events to normalized schemas:
 process/network/file/registry — with vendor-specific
 field richness and delays. THE RULE: detections target
 EITHER the raw source (richer, more work) OR the EDR
 feed (normalized, vendor-bounded) — explicitly, with
 the choice recorded. The map above is what "richer"
 means, per field.`,
        fields: [
          { name: 'the capability-provider mapping', meaning: 'detections written against capabilities, mapped to concrete providers/probes — the abstraction that survives vendor changes' },
          { name: 'the EDR-or-raw decision', meaning: 'each detection names its source layer: raw richness vs normalized portability, recorded per rule' },
        ],
        proves: 'The sensor-side map: capabilities to providers/probes, with the EDR-normalization decision explicit',
        doesNotProve: 'That the map is complete — providers evolve per Windows release; the map maintains on cadence like the coverage matrix',
        correlateWith: ['the coverage matrix (verification)', 'ETW enablement configs', 'eBPF deployment overhead budgets'],
      },
    ],
    interview: [
      'Which ETW provider carries image-load events, and what detection class depends on it?',
      'eBPF vs auditd on Linux: what does each give a detection author?',
      'Which ETW provider powers image-load detections, and why do most estates lack it?',
    ],
    refs: [
      { label: 'Microsoft — ETW providers documentation and PowerShell event tracing (about_Windows_Event_Tracing)', note: 'the provider catalog' },
      { label: 'eBPF.io documentation and tracee (Aqua) references', note: 'the Linux sensor mechanics' },
    ],
    summary: {
      keyPoints: [
        'Detections target capabilities mapped to concrete providers/probes — enablement verified per the matrix.',
        'Kernel-image ETW powers the LOLBin-load class most estates lack; DNS-Client gives per-process DNS.',
        'eBPF and auditd are complementary sources; rules name their source layer (raw vs EDR-normalized).',
      ],
      next: 'Next: Sigma — writing portable detection logic.',
    },
  },

  'det-03': {
    intro: 'Sigma is the portability layer for detection logic: one YAML rule, many backends — Splunk, Sentinel, Elastic — through maintained converters. This lesson covers authoring Sigma well: the schema, the selection/condition semantics, the field-mapping discipline, and the practice that keeps rules convertible as estates and backends evolve.',
    prereqs: ['det-09'],
    baseline: [
      { context: 'Sigma authoring quality', normal: 'Rules using the canonical schema cleanly: selections with field:value pairs, conditions composing them, modifiers where needed; field names from the Sigma taxonomies', suspicious: 'Backend-specific syntax smuggled into Sigma (defeating the portability); over-used wildcards degrading to "match anything"; field names from one vendor\'s schema hardcoded', note: 'Sigma is a contract: the rule expresses logic in neutral fields, the converter maps to backend schemas — smuggling breaks the contract for everyone downstream' },
      { context: 'Conversion maintenance', normal: 'Converters run in CI with the rule pipeline; backend field-mappings maintained as data; conversion failures block merges', suspicious: 'Hand-converted backends drifting from the Sigma source (the hand-edited SPL that diverges); conversion failures ignored because "the original works"', note: 'The drift problem: one Sigma source → N generated backends, and any hand-edit to a backend is a fork — the pipeline forbids forks' },
      { context: 'Converter health', normal: 'CI regenerates all backends on merge; field-mapping tables versioned and current', suspicious: 'Hand-edited backends drifting from source; conversion failures ignored as noise', note: 'One source, N artifacts, zero forks — CI enforcement is the portability contract' },
    ],
    evidence: [
      {
        label: 'A Sigma rule, authored and converted', source: 'Detection repository (synthetic training data)',
        kind: 'rule',
        content: `SIGMA SOURCE (the single source of truth) [SYNTHETIC]:
title: OAuth Consent Grant Following Anomalous Sign-in
id: 6b1f8c2a-...  status: stable  level: medium
description: >
  User-consent grants to applications within 24h after a
  sign-in from a new ASN for the same user (the DET-104
  pattern, Sigma-authored)
references:
  - internal hunt H-2026-14
detection:
  selection_consent:
    event.action: 'Consent grant'
    event.category: iam
  filter_benign:
    app.publisher|endswith: '.verified-vendor.example'
  condition: selection_consent and not filter_benign
    | correlation (same user) with selection_signin within 24h
  # (correlation syntax per current Sigma spec; simplified
  #  for the lesson — the repo carries the full form)
tags:
  - attack.persistence
  - attack.t1098
falsepositives:
  - IT-initiated onboarding (excluded by filter where
    publisher verification exists)

GENERATED BACKENDS (CI, on merge):
  splunk: index=iam action="Consent grant" NOT
    publisher="*verified-vendor.example" | correlation ...
  azure_ai: AuditLogs | where OperationName == "Consent
    grant" and not(...) | join SigninLogs ...
  (the converters map event.action/action/OperationName
   via the maintained field-translation tables)

THE PORTABILITY CONTRACT, demonstrated:
 1. the logic lives once (the YAML); backends are BUILD
    ARTIFACTS — regenerated, never hand-edited (CI rejects
    backend edits: "modify the source")
 2. field mappings live in converter config (data, not
    code): when the Splunk schema renames a field, the
    MAPPING changes, the rule does not
 3. the falsepositives block documents the known-benign
    shape — the filter and the documentation agree`,
        fields: [
          { name: 'the condition + correlation', meaning: 'Sigma\'s composition semantics expressing the compound logic neutrally' },
          { name: 'the backend-as-artifact rule', meaning: 'generated code is never hand-edited: CI enforcement of the single-source contract' },
        ],
        proves: 'Sigma authoring and conversion as a maintained pipeline: one source, N artifacts, no forks',
        doesNotProve: 'That every rule converts cleanly — complex correlations stress converters; failures block merge and drive either simplification or converter fixes (recorded either way)',
        correlateWith: ['the converter CI', 'the field-translation tables', 'the detection registry (Sigma as the logic record)'],
      },
    ],
    interview: [
      'Why are generated backends never hand-edited, and how is that enforced?',
      'Where do field mappings live, and what happens when a backend schema changes?',
      'Where do field mappings live, and what changes when a backend schema evolves?',
    ],
    refs: [
      { label: 'Sigma specification (sigmahq.io) — schema, modifiers, correlations', note: 'the contract\'s text' },
      { label: 'pySigma backend documentation (the converter ecosystem)', note: 'the conversion machinery' },
    ],
    summary: {
      keyPoints: [
        'Sigma expresses logic in neutral fields; converters produce backends as artifacts.',
        'Hand-edited backends are forbidden forks; CI enforces the single source.',
        'Field mappings are data (converter config), not rule content.',
      ],
      next: 'Next: detection-as-code — pipelines, tests and drift control.',
    },
  },

  'det-04': {
    intro: 'Detection-as-code applies software engineering to detection content: repositories, pull-request review, CI testing, staged rollouts and drift control. This lesson covers the pipeline that turns the lifecycle from paperwork into machinery — the same engineering that gave software its reliability, applied to detections.',
    prereqs: ['det-03', 'det-01'],
    baseline: [
      { context: 'Review discipline', normal: 'PRs with hypothesis context, reviewer requirements, linked fixtures; merges gate CI (tests + converters + cost lint)', suspicious: 'Rules pushed directly to production; "urgent" bypasses accumulating into norms; reviews that only check syntax (the logic unexamined)', note: 'The PR is the lifecycle\'s checkpoint: hypothesis, evidence, tests and cost visible to a reviewer BEFORE the estate runs it' },
      { context: 'Drift control', normal: 'Generated artifacts (backend rules, dashboards) rebuilt from source; drift detectors flag out-of-band changes; the registry reconciles with the SIEM weekly', suspicious: 'Rules hand-edited in the SIEM directly (the classic drift source); the registry and reality diverging silently; "temporary" hotfixes in production never ported to source', note: 'The reconciliation question: does the SIEM match the repo? Weekly automated comparison catches the drift that hand-hygiene always produces' },
      { context: 'Reconciliation cleanliness', normal: 'Weekly repo-versus-SIEM comparison clean; production writes pipeline-only', suspicious: 'Drift between registry and SIEM; urgent direct-to-production changes accumulating', note: 'Structural enforcement beats policy: RBAC the write path, reconcile weekly' },
    ],
    evidence: [
      {
        label: 'The pipeline, one PR\'s journey', source: 'Detection engineering records (synthetic training data)',
        kind: 'other',
        content: `PR #482: tune kerberos-burst (the det-09 rule) [SYNTHETIC]

AUTHORING (the PR):
  change: add the pen-test-range time-boxed exclusion
    (the authorized test window this week)
  + fixture: pen-test scanner traffic MUST NOT fire
  + the provenance block updated (thresholds unchanged)

CI GATES (all must pass):
  1. unit: fixtures run — 3 TP fire, 41+1 benign silent ✓
  2. converters: SPL + KQL regenerate, diff-only-the-
     change ✓
  3. cost-lint: re-measured 0.8s — no regression ✓
  4. docs: the registry record auto-updated (tuning
     event appended) ✓

REVIEW (the human gate):
  reviewer notes: "the exclusion is time-boxed — confirm
  the expiry" → author confirms: the lookup entry expires
  Friday (time-boxed BY DESIGN; the lesson from the
  net-07 temp-rule graveyard) ✓ approved

DEPLOYMENT (staged):
  stage: dev tenant (shadow mode — alerts logged not
    sent) for 48h: 0 anomalies
  prod: merged; SIEM rule updated via API (the ONLY
    write-path — human SIEM edits are read-only by RBAC,
  the drift enforcement)

WEEKLY RECONCILIATION (the drift detector):
  repo-vs-SIEM rule diff: clean (it always is now — the
  RBAC made it structural); dashboards rebuilt from
  source: clean

THE PIPELINE LESSON: every lifecycle state from det-01
  has a machine enforcing it — states tracked, gates
  passed, drift structurally prevented. The discipline
  became infrastructure.`,
        fields: [
          { name: 'the CI gates', meaning: 'fixtures, converters, cost, docs: the four automated gates every change passes' },
          { name: 'the RBAC line', meaning: 'the drift enforcement made structural: humans cannot hand-edit production; the API-write path is the pipeline\'s exclusive door' },
        ],
        proves: 'Detection-as-code as enforced machinery: gates, staging, structural drift prevention',
        doesNotProve: 'That machinery replaces judgment — the reviewer question (the time-box) is exactly the human value the machinery amplifies',
        correlateWith: ['the repo and its RBAC', 'the shadow-mode staging tenant', 'the weekly reconciliation job'],
      },
    ],
    interview: [
      'Walk a detection PR through the pipeline: the gates, the human review, the staged deployment.',
      'How is drift prevented structurally rather than by policy?',
      'How is drift prevented structurally rather than by policy?',
    ],
    refs: [
      { label: 'GitHub/GitLab CI practice; pySigma-based pipeline examples (public)', note: 'the machinery patterns' },
      { label: 'Palantir — Detection Engineering (the drift-control arguments)', note: 'the discipline\'s canon' },
    ],
    summary: {
      keyPoints: [
        'PRs carry hypothesis+evidence+tests+cost; CI gates are machine-enforced lifecycle checkpoints.',
        'Production SIEM writes are pipeline-only (RBAC): drift prevented structurally.',
        'Weekly repo-vs-SIEM reconciliation; staging in shadow mode before production.',
      ],
      next: 'Next: network detection content — Suricata and Zeek rules for the detection engineer.',
    },
  },

  'det-11': {
    intro: 'Network detections have their own authoring surfaces: Suricata/Snort signatures for packet-level matching and Zeek scripts for protocol-aware analytics. This lesson covers both as authored content in the pipeline — the craft particular to wire-side logic, from protocol anchoring to the streaming-cost discipline.',
    prereqs: ['NET-401 · IDS rule craft (net-21)', 'det-04'],
    baseline: [
      { context: 'Signature craft', normal: 'Rules anchored to protocol fields (http_uri, dns_query, tls.sni — not raw content), with the L2-05+ narrowing discipline; stream-establishment conditions', suspicious: 'Content matches without protocol anchors (matching bytes anywhere in any packet); rules without flow conditions firing on fragments and retransmissions', note: 'The net-21 craft, pipeline-integrated: every option justified, noise-audited, cost-measured' },
      { context: 'Zeek analytics authoring', normal: 'Scripts consuming the typed logs with state where needed (tables aging deliberately); events raised via Notice with policy wiring', suspicious: 'State-growing scripts (tables that never age — the slow leak); notice-spam without policy; logic duplicating what Zeek notices already provide', note: 'Zeek scripting is a state machine discipline: every table has an aging policy, every notice a consumer — the streaming costs differ from batch analytics' },
      { context: 'Script state budgets', normal: 'Zeek tables aging deliberately; notices consumed by policy; signatures protocol-anchored', suspicious: 'State-growing scripts (the slow leak); notice spam without consumers; raw-content matches', note: 'Streaming costs differ from batch — every table ages or it leaks' },
    ],
    evidence: [
      {
         
        label: 'The paired approach — signature and script for one threat', source: 'Detection repository (synthetic training data)',
        kind: 'rule',
        content: `THREAT: the campaign's DNS-tunneling fallback channel
(the net-05 six-part shape) [SYNTHETIC DATA]

LAYER 1 — SURICATA SIGNATURE (the packet-visible slice):
alert dns $HOME_NET any -> any any
  (msg:"DNS TXT burst pattern - possible tunnel";
   dns.query; content:"target-domain-example";
   dns.query; pcre:"/[a-f0-9]{30,}\./";
   threshold:type both, track by_src, count 20, seconds 60;
   sid:9000042; rev:3;)
  -> what it sees: the label shape + destination domain +
     rate threshold, per-packet cheap
  -> what it misses: everything needing cross-query state
     (response-size patterns, session aggregation)

LAYER 2 — ZEEK SCRIPT (the protocol-aware slice):
event dns_request(c: connection, msg: dns_msg)
  {
  if ( msg?$query && |msg$query| > 0 )
    {
    local q = msg$query[0];
    if ( q in tunnel_watch_domains )
      {
      # per-host state table, aged 1h
      tunnel_counts[c$id$orig_h] += 1;
      if ( tunnel_counts[c$id$orig_h] >= 40 )
        NOTICE([$note=DNS_Tunneling_Suspected,
                $conn=c, $msg=fmt("%d queries/hr to %s",
                tunnel_counts[c$id$orig_h], q)]);
      }
    }
  }
  # the aging: the table expires entries hourly (the
  # state-budget discipline; the leak-prevention rule)

THE PAIRING LOGIC (why both):
  the signature catches the shape fast and cheap; the
  script aggregates the pattern with protocol context.
  The pipeline ships them together, with the fixtures:
  the six-part assessment corpus from net-05 replayed
  against BOTH (each catches the corpus; the benign
  corpus silences both).`,
        fields: [
          { name: 'the signature\'s sees/misses block', meaning: 'the honest split: packet-visible slices versus state-needing analytics — why one threat needs both layers' },
          { name: 'the aging comment', meaning: 'the state-budget discipline: every table ages or it leaks — written into the script as a first-class element' },
        ],
        proves: 'The paired network-detection approach with craft discipline and pipeline fixtures',
        doesNotProve: 'That signatures and scripts cover all tunneling — DoH moves DNS beyond both (the net-24 lesson\'s coverage boundary, restated per-layer)',
        correlateWith: ['the net-05 fixture corpus', 'Zeek notice policy', 'sensor capacity budgets (net-28)'],
       
      },
    ],
    interview: [
      'Why does one network threat need both a signature and a script? What does each see?',
      'What is the state-aging discipline in Zeek scripting, and what failure does it prevent?',
      'Why does one network threat need both a signature and a script? What does each see?',
    ],
    refs: [
      { label: 'Suricata/Snort rule documentation; Zeek scripting guide (typed logs, notices)', note: 'the two authoring surfaces' },
    ],
    summary: {
      keyPoints: [
        'Signatures see packet-visible slices; scripts aggregate protocol state — pairs, not alternatives.',
        'Protocol anchors over raw content; flow conditions prevent fragment/retransmission noise.',
        'Every script table ages deliberately; every notice has a consumer.',
      ],
      next: 'Next: detection design patterns — stacking, bursts, ratios and rarity.',
    },
  },

  'det-12': {
    intro: 'The design patterns are the detection engineer\'s standard library: stacking (peer-relative rarity), bursts (windowed counts), ratios (direction/composition), rarity (first-seen and low-frequency), sequencing (A-then-B). This lesson formalizes them as reusable, testable units — the vocabulary of detection architecture.',
    prereqs: ['l3-02', 'det-09'],
    baseline: [
      { context: 'Pattern selection', normal: 'The pattern chosen from the hypothesis\'s shape: rarity for "unusual X", stacking for "unusual for THIS peer group", bursts for rate events, ratios for composition anomalies', suspicious: 'Pattern mismatches: absolute thresholds where ratios fit; per-entity patterns applied globally (the build-server collapse); sequencing without time windows', note: 'Patterns are hypothesis-shaped: choosing them is design, and the wrong pattern produces the wrong precision profile from day one' },
      { context: 'Pattern parameterization', normal: 'Each pattern has its parameters (window, cohort, threshold, decay) with provenance and sensitivity notes; parameters shared as team vocabulary', suspicious: 'Parameters reinvented per rule with different values for the same concept; sensitivity undocumented (what does the rule NOT see?); decay never chosen, only defaulted', note: 'The parameters are where patterns live or die: same concept, same parameters unless justified — the shared-vocabulary discipline' },
      { context: 'Pattern-parameter reuse', normal: 'Same concept, same parameters across rules; sensitivity notes on every card', suspicious: 'Parameters reinvented per rule with unexplained variance; blind spots undocumented', note: 'Shared vocabulary: the library parameters are the team calibration' },
    ],
    evidence: [
      {
        label: 'The pattern library card — one pattern, fully specified', source: 'Detection pattern library (synthetic training data)',
        kind: 'other',
        content: `PATTERN CARD: peer-relative stacking [SYNTHETIC]

INTENT: find entities whose behavior is rare WITHIN their
  comparison cohort (the anti-build-server pattern: rarity
  means "rare for entities like you")

PARAMETERS (the concept's knobs, with defaults+why):
  cohort key: the grouping that defines "like you"
    (asset role, user department) — the CMDB-quality
    dependency; garbage cohorts, garbage pattern
  window: 30d (monthly rhythms covered; shorter inflates
    rarity, documented sensitivity)
  rarity threshold: seen-by <= K entities of the cohort
    (K=2 default: pairs survive, singles alert)
  persistence: count >= N (N=20 default: pattern needs
    repetition, not one-offs)

SENSITIVITY (what it does not see):
  - behavior common within the cohort (stacking is
    blind to the majority's anomalies — ratio patterns
    cover that)
  - cohort-wide novelty (ALL hosts doing something new
    reads as normal — the "everyone's first Tuesday of a
    new software rollout" blindness)
  - sub-threshold persistence: 19 events = invisible

IMPLEMENTATIONS: SPL/KQL/Sigma-correlation skeletons in
  the library (parameterized, fixture-tested)

USES IN THE WILD (the card's examples): destination
  stacking (C2 channels), app-consent stacking (campaign
  spreads), scheduled-task-name stacking (persistence
  naming conventions)

RELATED PATTERNS: absolute-rarity (no cohort), ratio
  (composition), burst (rate) — the selection table on
  the library index maps hypothesis shapes to cards.`,
        fields: [
          { name: 'the parameters-with-why block', meaning: 'every knob carries its default AND its reasoning — the shared-vocabulary discipline' },
          { name: 'the sensitivity section', meaning: 'the pattern\'s blind spots documented as first-class content: what it does NOT see shapes what pairs with it' },
        ],
        proves: 'Pattern cards as the engineer\'s library: intent, parameters, sensitivity, implementations, examples',
        doesNotProve: 'That the library covers all shapes — new patterns enter as cards with the same discipline; the library grows deliberately',
        correlateWith: ['the pattern index (selection table)', 'the CMDB quality (cohort dependency)', 'the fixture corpus'],
      },
    ],
    interview: [
      'Choose patterns: "beaconing to a new destination", "upload-heavy host", "consent spreading across users" — which card, which parameters?',
      'What is stacking blind to, and which pattern covers that blindness?',
      'Choose patterns for beaconing, upload-heavy hosts and consent spreads — card and parameters each.',
    ],
    refs: [
      { label: 'The course\'s own pattern threads (l3-02, l3-16, l3-18) — the library formalizes them', note: 'the internal lineage' },
      { label: 'Splunk/Elastic analytics-pattern documentation (peer and statistical functions)', note: 'the implementation mechanics' },
    ],
    summary: {
      keyPoints: [
        'Pattern selection is hypothesis-shaped: rarity/stacking/burst/ratio/sequencing per the behavior\'s form.',
        'Parameters carry defaults AND reasons; shared vocabulary across rules.',
        'Sensitivity sections document blind spots — the card\'s honesty and its pairing guide.',
      ],
      next: 'Next: data normalization — CIM, ECS and the schema tax.',
    },
  },

  'det-13': {
    intro: 'Detections over many sources need a common field vocabulary — hence CIM and ECS, the normalization schemas, and the "schema tax": the cost of mapping every source to the common model versus the cost of every rule knowing every source\'s dialect. This lesson covers the trade-off honestly and the hybrid practice that most estates actually need.',
    prereqs: ['l3-22', 'det-09'],
    baseline: [
      { context: 'Schema strategy', normal: 'A common core (who/what/where/when + action vocabulary) normalized at ingestion or search-time; source-specific depth preserved alongside', suspicious: 'Total normalization losing source-specific fields (the detection value destroyed at transform); zero normalization (every rule a dialect expert); schemas adopted without field-mapping maintenance', note: 'The tax cuts both ways: normalize too much and lose depth, too little and pay per-rule forever — the core-field middle is an explicit, documented decision' },
      { context: 'Mapping maintenance', normal: 'Source-to-schema mappings maintained as versioned data; new sources onboarded through the mapping review; mapping gaps surfaced to rule authors', suspicious: 'Mappings written once and rotting (the source changed fields; the mapping lies); rules written against normalized fields that silently no-longer-populate', note: 'A mapping is a living interface: the pipeline tests it (field-population checks per the det-02 verification) or it becomes the inventory-lie problem in schema form' },
      { context: 'Mapping freshness', normal: 'Field-population verification running weekly on core fields; mappings versioned', suspicious: 'Mappings rotting after source changes; rules querying normalized fields that no longer populate', note: 'A mapping is a living interface — or the inventory-lie problem, schema-shaped' },
    ],
    evidence: [
      {
        label: 'The schema decision, made explicit', source: 'Architecture decision record (synthetic training data)',
        kind: 'other',
        content: `DECISION RECORD: normalization posture [SYNTHETIC]

THE TWO TAXES, MEASURED (the honest numbers):
  tax-A (normalize more): per-source mapping maintenance +
    transform compute + LOST source-specific fields (the
    Sysmon GUID — joined detections depend on it! — does
    not exist in any common schema)
  tax-B (normalize less): per-rule dialect knowledge —
    measured: 62% of our multi-source rules contain
    per-source variants; maintenance cost ~3x the
    single-dialect rules

THE DECISION (the core-field middle):
  normalize: the interaction core — src/dst (host, ip,
    user, port), action vocabulary (process-create,
    network-connect, auth-success...), time, result
  preserve: source-specific depth in namespaced fields
    (sysmon.process_guid, cloud.user_identity_type)
  rules: use core fields for scope/joins; use namespaced
    depth for the logic that needs it — the rule HEADER
    declares which (the reviewer sees the dependency)

THE MAPPING DISCIPLINE (the maintenance side):
  mappings live as versioned data (per source, per
  schema-version); the pipeline runs field-population
  verification weekly (det-02 discipline, schema-side):
  a core field empty for a source that should populate it
  = the mapping-lie alarm

WORKED EXAMPLE (the decision, applied):
  the OAuth rule joins identity + audit via core user/
  action; the Sysmon-chain rules use namespaced GUIDs.
  Neither pattern apologizes: both cite the decision
  record, and both are portable where their declared
  dependencies exist.`,
        fields: [
          { name: 'the two taxes, measured', meaning: 'the trade-off with numbers instead of ideology — the decision record\'s spine' },
          { name: 'the namespaced-depth pattern', meaning: 'core for joins, namespaced for depth: the hybrid that pays neither tax in full' },
          { name: 'the mapping-lie alarm', meaning: 'weekly field-population verification extended to schemas: empty core fields = the mapping rotting' },
        ],
        proves: 'The schema decision made explicit, measured, and maintained',
        doesNotProve: 'That the middle is permanent — schema ecosystems evolve (ECS/CIM versions); the decision re-opens on cadence',
        correlateWith: ['the field-population verification job', 'the rule-header dependency declarations', 'the source-onboarding review'],
      },
    ],
    interview: [
      'What are the two schema taxes, and what does the core-field middle buy?',
      'How do mappings rot, and what detects the rot?',
      'What are the two schema taxes, and what does the core-field middle buy?',
    ],
    refs: [
      { label: 'Splunk CIM and Elastic ECS documentation (the schemas and their philosophies)', note: 'the normalization standards' },
    ],
    summary: {
      keyPoints: [
        'Two taxes, measured: transform cost + lost depth versus per-rule dialect cost.',
        'The middle: core fields for joins, namespaced depth for logic; rule headers declare dependencies.',
        'Mappings are living data with field-population verification — or they lie silently.',
      ],
      next: 'Next: rule performance and cost — efficient queries, indexing and the license meter.',
    },
  },

  'det-14': {
    intro: 'Detection logic has a price, and in licensed SIEMs the meter runs on ingestion and search: inefficient rules are a budget problem as real as any vendor invoice. This lesson covers performance engineering for detections — indexing, projection, scheduling and the cost ledger — without sacrificing precision to the meter.',
    prereqs: ['det-09', 'det-13'],
    baseline: [
      { context: 'Query efficiency', normal: 'Time-bounded scopes, indexed-field filters first, projections before aggregations, regex only on post-filtered sets', suspicious: 'All-time searches with wildcard-leading terms; regex on raw events at hot paths; subqueries materializing millions of rows; "it timed out — must be finding something"', note: 'The timeout fallacy: slow means SLOW, not significant — and the fix is engineering, not congratulation' },
      { context: 'Cost accounting', normal: 'Per-rule estimated cost recorded and summed; the quarterly capacity review trades coverage ambitions against the meter; expensive-but-earned rules justified in writing', suspicious: 'Cost invisible until the renewal shock; rules optimized by deleting precision ("we removed the join to make it fast"); no record of what the detection estate costs to run', note: 'The ledger makes cost a design input: coverage arguments happen WITH the price tag, not after it' },
      { context: 'Ledger discipline', normal: 'Per-rule costs recorded at authoring; quarterly capacity trades made with numbers', suspicious: 'Cost invisible until renewal; optimizations that delete precision to win speed', note: 'The ledger prices coverage ambitions — decisions carry the tag' },
    ],
    evidence: [
      {
        label: 'The cost ledger and one optimization, done right', source: 'Detection engineering records (synthetic training data)',
        kind: 'other',
        content: `COST LEDGER (quarterly excerpt) [SYNTHETIC DATA]
total daily search load: 4.2h compute (the budget: 6h)
top consumers:
  1. lineage-stacking hunt-rule: 71 min/day — the 30d
     window across all endpoints
  2. periodicity analytics: 54 min (weekly batch amortized)
  3. kerberos-burst: 20s/day (the det-09 example — cheap
     by design; recorded as "no action")

OPTIMIZATION CASE (the lineage rule, done right):
  BEFORE: 30d full scan per run, 71 min/day
  THE WRONG FIX (rejected): shrink the window to 7d —
    the L3-16 coverage note: rarity claims NEED 30d;
    "optimization" that deletes the statistic
  THE RIGHT FIX (applied): incremental state — a daily
    summary (per-edge counts) persisted; the rule scans
    ONLY yesterday and updates the state (the l3-23
    pattern): 71 min -> 6 min/day, the 30d semantics
    preserved by the rolling state
  THE RECORD: before/after cost, the rejected alternative
    WITH ITS REASON, the equivalence test (fixtures:
    same alerts on the same 30d corpus)

THE QUARTERLY TRADE (the ledger's use):
  new capacity requested: the DNS-analytics family
    (+40 min/day projected) — approved against the 1.8h
    headroom, with the ledger attached to the decision.`,
        fields: [
          { name: 'the rejected-fix record', meaning: 'optimization that deletes precision documented as rejected WITH its reason — the anti-degradation guard' },
          { name: 'the incremental-state fix', meaning: 'the pattern that preserves semantics while cutting cost: persist summaries, scan deltas' },
        ],
        proves: 'Cost engineering with precision preserved: ledger, right-fix discipline, equivalence testing',
        doesNotProve: 'That all rules can be cheap — some earned costs stand (the ledger shows which and why)',
        correlateWith: ['the license/ingestion model', 'the equivalence fixture corpus', 'the capacity-review calendar'],
      },
    ],
    interview: [
      'Why is "shrink the window" often the WRONG optimization, and what is the right one for rarity rules?',
      'What does the cost ledger contain, and how does it change coverage decisions?',
      'Why is window-shrinking the wrong fix for rarity rules, and what is the right one?',
    ],
    refs: [
      { label: 'Splunk/Microsoft performance documentation (indexing, projection, scheduling)', note: 'the mechanics' },
    ],
    summary: {
      keyPoints: [
        'Timeouts mean slow, not significant; efficiency is time-bounds, indexed filters, projections, late regex.',
        'Optimizations preserve semantics: incremental state over window-shrinking; rejected fixes recorded with reasons.',
        'The cost ledger prices coverage ambitions; capacity decisions carry the tag.',
      ],
      next: 'Next: YARA — signatures that survive.',
    },
  },

  'det-05': {
    intro: 'YARA is the file-content detection language: patterns over bytes and strings that identify malware families, documents, and tooling across disk, memory and network captures. This lesson covers writing YARA that survives contact with real corpora — high precision, tested, and maintained as the family landscape evolves.',
    prereqs: ['l3-04', 'det-04'],
    baseline: [
      { context: 'Rule quality', normal: 'Rules anchored to stable family traits (config formats, code patterns, unique strings) with multi-condition logic; validated against clean corpora', suspicious: 'Single common-string rules matching everything (a rule on "http" — yes, people write these); untested rules shipped; matching on packer-layer strings (the packer\'s, not the payload\'s — the l3-04 lesson)', note: 'YARA precision comes from trait selection: stable, family-specific, post-unpack where relevant — and the clean-corpus test is the only truth' },
      { context: 'Scan-target fit', normal: 'Rules scanned where their target class lives (disk sweeps, memory, mail attachments) with the fit documented', suspicious: 'Family rules scanned against the whole disk estate hourly (the cost blindness); memory rules run on disk corpora; the target-fit never considered', note: 'Where a rule runs is part of its design: target class, scan cadence, and cost belong in the rule record' },
      { context: 'Scan-target fit', normal: 'Rules scanned where their target class lives; cadence matched to value', suspicious: 'Family rules sweeping the whole estate hourly (cost blindness); memory rules on disk-only corpora', note: 'Where and how often a rule runs is rule design, recorded in meta' },
    ],
    evidence: [
      {
        label: 'A YARA rule, authored to survival standard', source: 'Detection repository (synthetic training data)',
        kind: 'rule',
        content: `RULE (from the l3-04 unpacking case, industrialized)
[SYNTHETIC DATA]:

rule Stage2_Loader_Payload {
  meta:
    family = "ExampleLoader v2"
    source = "INC-2299 unpacked sample (sha256 cd34...)"
    author = "malware-analysis"
    date = "2026-03-14"
    target = "disk-sweep + mail-attachments, weekly"
  strings:
    $cfg = "203.0.113" wide ascii     // config C2 format
    $fmt = "gate.php?id=" wide ascii  // fallback grammar
    $api = { 6A 00 68 ?? ?? ?? ?? E8 } // import-thunk
                                       // pattern at OEP
  condition:
    uint16(0) == 0x5A4D               // PE
    and filesize < 600KB              // loader-class size
    and 2 of ($cfg, $fmt)
    and $api
}

THE SURVIVAL DISCIPLINE (what each choice buys):
 - traits from the UNPACKED payload (the l3-04 lesson:
   packer-layer strings match every packed anything)
 - 2-of-3 string logic + structural conditions: single
   common strings cannot fire alone
 - filesize bound: loader-class scope, cutting false-
   positive surface
 - target documented: weekly sweeps, not hourly-everything
   (the cost fit)

VALIDATION RECORD (CI):
  clean corpus (1.2M files): 0 matches
  family corpus (14 samples incl. 3 related builds): 14/14
  adversarial corpus (packed variants): 11/14 — the
  documented limit: 3 packed samples need unpacking first
  (the record says so; the pipeline chains the unpack-then-
  scan for archive-carried payloads)`,
        fields: [
          { name: 'the meta block', meaning: 'provenance and target-fit as first-class rule content — the lifecycle hooks' },
          { name: 'the validation record', meaning: 'three corpora: clean (0 FP), family (all), adversarial (the honest limit) — the survival numbers' },
        ],
        proves: 'YARA authored to survive: trait selection, compound conditions, target fit, three-corpus validation',
        doesNotProve: 'That rules stay valid as families evolve — the family corpus grows (the l3-19 pipeline feeds it); rules re-validate on corpus changes',
        correlateWith: ['the unpacking pipeline (the 3-sample limit)', 'the family corpus maintenance', 'the scan-schedule design'],
      },
    ],
    interview: [
      'Why do packer-layer strings make bad YARA traits, and what replaces them?',
      'What three corpora validate a rule, and what does each prove?',
      'What do the three validation corpora each prove, and what is the packed-sample limit?',
    ],
    refs: [
      { label: 'YARA documentation (syntax, modules); YARA performance guidance', note: 'the language ground truth' },
      { label: 'Public YARA corpora (Reversing Labs/YARA Rules community)', note: 'survival-standard examples' },
    ],
    summary: {
      keyPoints: [
        'Traits from unpacked payloads, compound conditions, structural bounds — precision by construction.',
        'Three-corpus validation: clean (0 FP), family (all), adversarial (documented limits).',
        'Target fit (what, where, how often) is rule design, recorded in meta.',
      ],
      next: 'Next: testing detections — purple drills, canaries and efficacy metrics.',
    },
  },

  'det-06': {
    intro: 'A detection that has never fired might be broken — and one that fires might be tuning debt. Testing answers the only question that matters: does this rule detect what it claims, at the speed it claims, with the noise it promised? This lesson covers the testing stack: fixtures, atomic tests, purple validation and the efficacy metrics that make coverage claims honest.',
    prereqs: ['det-04', 'l3-07'],
    baseline: [
      { context: 'Test layers', normal: 'Fixtures (recorded events) in CI per change; atomic tests (safe technique execution) on cadence; purple engagements for chains', suspicious: 'Untested rules accumulating; fixtures never refreshed as benign evolves; "testing" that only checks syntax (the l3-06 anti-pattern)', note: 'The layers test different things: fixtures verify logic, atomics verify telemetry+logic against reality, purple verifies chains and response — all three or the claim is partial' },
      { context: 'Efficacy metrics', normal: 'Per-rule precision, detection latency and validation dates tracked; rules without recent validation marked "claimed" not "covered"', suspicious: 'Coverage dashboards counting deployed rules (existence as coverage); precision measured never; latency unknown until an incident measures it embarrassingly', note: 'The l3-17 lesson, industrialized: coverage = validated, and validation expires — the metrics make expiry visible' },
      { context: 'Validation currency', normal: 'All three test layers current; validation dates inside the expiry window', suspicious: 'Fixtures never refreshed as benign evolves; coverage claimed on unvalidated rules', note: 'Coverage expires without re-validation — the metric that makes expiry visible' },
    ],
    evidence: [
      {
        label: 'The testing stack, exercised on one rule', source: 'Detection testing records (synthetic training data)',
        kind: 'other',
        content: `RULE UNDER TEST: kerberos-burst (det-09) [SYNTHETIC]

LAYER 1 — FIXTURES (CI, every change):
  replayed event sets: 3 true-positive bursts (2 cases + 1
  synthetic) → all fire, latencies 4-7 min (scheduled-
  search bound, recorded)
  41 benign corpora → silent
  verdict: LOGIC VERIFIED (against recorded reality)

LAYER 2 — ATOMIC TEST (monthly cadence):
  controlled: run the public kerberoast tooling in the
  authorized lab (safe accounts, throwaway SPNs)
  observed: rule fires at 6 min; the alert carries the lab
  host, the SPN breadth (22), RC4 flags
  verdict: TELEMETRY+LOGIC VERIFIED against live execution
  — including the DC forwarding path (the det-02 dependency,
  proven end-to-end)

LAYER 3 — PURPLE VALIDATION (quarterly, in-scenario):
  the engagement's S-step includes a slower variant
  (1 SPN per 20 min — sub-threshold BY DESIGN)
  observed: does NOT fire — the sensitivity floor is real,
  measured, and the hunt-analytics family (the l3-15
  periodicity work) owns that band
  verdict: the rule's BOUNDARY is now evidence, not
  assumption — the coverage map gains "burst-rate
  kerberoasting: covered; slow-rate: hunt-band only"

THE EFFICACY RECORD (what the metrics track):
  precision (30d): 100% (2 alerts, 2 TPs — small n, honest)
  latency: 4-7 min (scheduled; documented)
  last validated: 2026-06-03 (all three layers)
  coverage status: VALIDATED → expires 2026-09 (the 90-day
  rule from l3-17, now the team standard)`,
        fields: [
          { name: 'the three verdicts', meaning: 'logic-verified, telemetry-verified, boundary-evidenced: what each layer adds to the claim' },
          { name: 'the sensitivity-floor result', meaning: 'the purple layer\'s unique gift: measured NON-coverage, documented as the hunt-band handoff' },
        ],
        proves: 'The three-layer testing stack producing evidence-grade coverage claims with expiry',
        doesNotProve: 'That testing eliminates surprise — novel variants exist; testing bounds the claim honestly instead of inflating it',
        correlateWith: ['the fixture corpus growth', 'the lab atomic schedule', 'the purple engagement calendar'],
      },
    ],
    interview: [
      'Name the three test layers and what each verifies. Which layer measures non-coverage?',
      'Why do coverage claims expire, and what metric makes expiry visible?',
      'Which test layer measures non-coverage, and what does it hand off?',
    ],
    refs: [
      { label: 'Atomic Red Team / MITRE CALdera documentation (the atomic layer)', note: 'the technique-execution tooling' },
      { label: 'MITRE ATT&CK Evaluations (the public precedent for validation methodology)', note: 'the industry standard this mirrors' },
    ],
    summary: {
      keyPoints: [
        'Three layers: fixtures (logic), atomics (telemetry+logic live), purple (chains + measured boundaries).',
        'Efficacy metrics: precision, latency, validation date — coverage expires without re-validation.',
        'Measured non-coverage (sensitivity floors) hands off to the hunt band explicitly.',
      ],
      next: 'Next: false positives, tuning and the exclusion budget.',
    },
  },

  'det-07': {
    intro: 'False positives are the tax detection pays for sensitivity — and the budget metaphor is exact: every exclusion spends precision, every suppression spends visibility, and the account must balance. This lesson covers FP triage and tuning as resource management: the exclusion budget, the benign-census discipline, and the retirement path when tuning fails.',
    prereqs: ['det-06'],
    baseline: [
      { context: 'FP triage discipline', normal: 'Every triaged FP classified (benign-explained / logic-flaw / source-noise) and routed: exclusion, rule-fix, or source-owner', suspicious: 'FPs closed without classification; exclusions accumulating without review; "tuning" that suppresses the alert class rather than fixing the match logic', note: 'Classification routes the fix: benign-shape → documented exclusion; logic flaw → rule change; source noise → the source\'s owner (not the detection\'s problem to hide)' },
      { context: 'The exclusion budget', normal: 'Exclusions treated as spend: each documented, scoped (narrowest possible), reviewed quarterly for reclamation', suspicious: 'Broad exclusions ("exclude that whole server"); exclusions outliving the condition that justified them (the temp-rule pattern, detection-side); the exclusion list as an unaudited shadow rulebase', note: 'An exclusion is a rule with inverse polarity and the same lifecycle: scoped, provenanced, reviewed, deprecated — or it becomes the blind spot inventory' },
      { context: 'Exclusion list hygiene', normal: 'Every exclusion narrow, justified and priced; quarterly reclamation happening', suspicious: 'Broad exclusions aging past their cause; the list growing without audit', note: 'Exclusions are inverse rules: same lifecycle, or the blind-spot inventory grows' },
    ],
    evidence: [
      {
        label: 'The exclusion budget, audited', source: 'Detection tuning records (synthetic training data)',
        kind: 'other',
        content: `EXCLUSION BUDGET AUDIT — rule DET-104 [SYNTHETIC DATA]

CURRENT EXCLUSIONS (the spend list):
  E-1: publisher="verified-vendor.example" apps
      justification: onboarding census (41 benign events)
      scope: ONE verified publisher — narrow ✓
      spent precision: ~0 (the verified list is itself
      curated) — GOOD SPEND
  E-2: app="legacy-internal-sync"
      justification: 2024-11 noise complaint
      scope: one app, ALL users — BROADER than needed:
      the noise was TWO service accounts; a user-scope
      exclusion would have sufficed
      action: NARROWED in this audit (user-scoped)
  E-3: user-group="IT-onboarding-automation"
      justification: the automation walks the same shape
      (consent after new-ASN — from the automation's
      rotating egress!)
      scope: group-scoped, TIME-BOUND: expires at the
      automation's egress-stabilization fix (chg-4477)
      note: THE EXCEPTION WITH AN EXPIRY — the pattern the
      audit enforces: exclusions tied to the change that
      will obsolete them

THE QUARTERLY AUDIT OUTPUT (the budget reconciled):
  3 exclusions reviewed: 1 good, 1 narrowed, 1 expiring
  on-schedule. Precision reclaimed: E-2's narrowing
  restores detection for the app OUTSIDE the two service
  accounts (the previously-blind population: ~40 users).

THE ANTI-PATTERN THIS PREVENTS: the exclusion graveyard —
  the list that only grows, where each entry was locally
  reasonable and the total is a rulebase of blind spots
  nobody audits. Budgets balance or they are not budgets.`,
        fields: [
          { name: 'the three exclusion audits', meaning: 'the spectrum: good-spend, narrowed, time-bound — every entry carries justification, scope and precision-price' },
          { name: 'the reclaimed population', meaning: 'the audit\'s yield measured: 40 users back inside detection coverage' },
        ],
        proves: 'The exclusion budget as living resource management: scoped spend, quarterly reclamation, expiry-bound exceptions',
        doesNotProve: 'That audits catch every over-broad exclusion — they bound the accumulation; discipline does the rest',
        correlateWith: ['the benign census (E-1\'s provenance)', 'the change calendar (E-3\'s expiry anchor)', 'the FP classification routes'],
      },
    ],
    interview: [
      'What are the three FP classifications and their routes?',
      'Explain the exclusion budget: what does an exclusion spend, and what does the quarterly audit reclaim?',
      'What does an exclusion spend, and what does the quarterly audit reclaim?',
    ],
    refs: [
      { label: 'The course\'s tuning threads (det-01 lifecycle TUNED states; l3-06 budgets)', note: 'the internal lineage' },
    ],
    summary: {
      keyPoints: [
        'FPs classify and route: benign-exclusion, logic-fix, source-owner — never silent suppression.',
        'Exclusions are inverse rules: narrowest scope, justification, precision-price, quarterly review, expiry where possible.',
        'The audit reclaims coverage: narrowed exclusions return populations to detection.',
      ],
      next: 'Next: from intelligence to content — detections born from reporting.',
    },
  },

  'det-08': {
    intro: 'Threat intelligence becomes defense at the detection layer: reports describe TTPs, and the intel-to-content workflow converts those descriptions into tested rules. This lesson covers the conversion discipline — extracting testable observables, authoring against them, validating with the report\'s evidence — and the feedback loop that tells the intelligence team what their reporting produced.',
    prereqs: ['l3-12', 'det-03'],
    baseline: [
      { context: 'Observable extraction', normal: 'Reports mined for TTP-level observables (behavior chains, not just IOCs); each extracted observable paired with its telemetry source', suspicious: 'IOC-only conversion (the pyramid-base trap); TTP claims converted without checking the report\'s evidence basis; observables extracted that no local telemetry can see (unbuildable rules)', note: 'The l3-12 rubric feeds this: testable TTPs from graded reports, each mapped to a data source before authoring begins — or the workflow says "not buildable here" honestly' },
      { context: 'The feedback loop', normal: 'Every intel-derived rule reports back: which report, what it caught, what proved unbuildable — closing the loop with the intelligence team', suspicious: 'One-way conversion: reports consumed, rules shipped, no record of value; the same unbuildable TTPs re-attempted quarterly; intelligence never learning which reporting produces detections', note: 'The loop is the workflow\'s value: intelligence learns which report formats convert to detections (evidence-rich, telemetry-mappable), and the SOC learns which reporting to prioritize' },
      { context: 'Buildability gate function', normal: 'TTPs paired with telemetry before authoring; unbuildable outcomes recorded', suspicious: 'Authoring attempts on telemetry-less observables; the same dead ends re-attempted quarterly', note: 'The honest gate: not-buildable-here is a recorded result, not a failure' },
    ],
    evidence: [
      {
        label: 'The conversion worksheet, one report end-to-end', source: 'Intel-to-content records (synthetic training data)',
        kind: 'other',
        content: `CONVERSION WORKSHEET — vendor report VR-2026-11
("cloud key-theft campaign") [SYNTHETIC DATA]

STEP 1 — TTP EXTRACTION (from the graded report, rubric 7/10):
  T-1: consent-grant → key-regeneration within 24h
      telemetry: audit logs ✓ (matrix row verified)
      testable: YES — the l3-12 H1 hypothesis, now a rule
  T-2: "anomalous role assumptions before key access"
      telemetry: partial (CloudTrail ✓, Azure ✗ — the
      Azure role-assumption granularity is insufficient)
      testable: AWS-only — the rule ships with its
      platform annotation (the honest population)
  T-3: "custom tooling with distinctive user-agent"
      telemetry: proxy logs ✓
      testable: yes but FRAGILE (UA trivially changed —
      the pyramid-base problem; deprioritized with reason)

STEP 2 — AUTHORING (the buildable set):
  T-1 → the correlation rule (Sigma-authored, both
    backends); fixtures from the report's evidence
    screenshots (their log excerpts become our test data)
  T-2 → the AWS-only variant; platform annotation recorded

STEP 3 — VALIDATION:
  fixtures fire (report-derived + our l3-12 hunt retro
    data); benign corpora silent (the pipeline standard)

STEP 4 — THE FEEDBACK LOOP (back to intelligence):
  "VR-2026-11 yielded 2 production rules (T-1, T-2).
   T-3 was deprioritized: pyramid-base fragility. The
   Azure gap (T-2) is a telemetry request — the Azure
   role-assumption granularity. Report format feedback:
   the evidence excerpts made fixture-conversion direct;
   more of that, please."
  → the intelligence team adjusts collection emphasis;
    the loop closes.`,
        fields: [
          { name: 'the testable column', meaning: 'every TTP paired with its telemetry source BEFORE authoring — unbuildable TTPs named, not attempted' },
          { name: 'the platform annotation', meaning: 'partial-telemetry rules ship with their honest population (AWS-only), the det-02 discipline' },
          { name: 'the step-4 feedback', meaning: 'the loop\'s product: what the report yielded, what it could not, and what would make the next one yield more' },
        ],
        proves: 'Intel-to-content as a four-step workflow with honest buildability gates and a closing loop',
        doesNotProve: 'That every graded report yields rules — some yield only IOCs (pyramid-base); the worksheet records that outcome as its own result',
        correlateWith: ['the l3-12 rubric scores', 'the telemetry matrix (buildability)', 'the intelligence team\'s collection planning'],
      },
    ],
    interview: [
      'Walk the four steps of intel-to-content. Where does the workflow say "not buildable"?',
      'What does the feedback loop tell the intelligence team, and why does it matter?',
      'What does the feedback loop tell the intelligence team, and why does the loop matter?',
    ],
    refs: [
      { label: 'Pyramid of Pain (Bianco) — the TTP-over-IOC rationale', note: 'the conversion\'s theoretical spine' },
      { label: 'The course\'s l3-12/l2-05 intelligence threads', note: 'the upstream workflow this consumes' },
    ],
    summary: {
      keyPoints: [
        'Extraction pairs TTPs with telemetry before authoring; unbuildable is a recorded outcome.',
        'Report evidence becomes fixtures; partial telemetry ships annotated populations.',
        'The loop reports back: yields, gaps, and format feedback — intelligence learns what converts.',
      ],
      next: 'Next: detection naming, metadata and ATT&CK tagging that scales.',
    },
  },

  'det-15': {
    intro: 'Names, metadata and tags are how detection estates stay navigable at scale: the rule you can find, understand and trust six months later. This lesson covers the naming and metadata discipline — ATT&CK tagging done accurately, the metadata that makes rules queryable, and the conventions that let a thousand-rule estate behave like a library instead of a junk drawer.',
    prereqs: ['det-04', 'l2-04'],
    baseline: [
      { context: 'Naming conventions', normal: 'Descriptive, behavior-first names (technique + object + qualifier); consistent grammar across the estate', suspicious: 'Cute names ("bad_stuff_v2"), vendor-rule imports with original names (ten thousand rules named "ET SCAN..."-style); names that describe the ALERT not the BEHAVIOR', note: 'The name is the rule\'s primary key in human memory: behavior-first naming means the name survives the analyst who wrote it' },
      { context: 'ATT&CK tagging accuracy', normal: 'Tags verified against technique definitions at authoring AND on ATT&CK version changes; sub-technique precision where evidence supports it', suspicious: 'Tag decoration (tags sprinkled for searchability, not evidence); mappings never revisited on version changes (retired techniques haunting the registry); parent-technique laziness where sub-techniques are earned', note: 'The l2-04 discipline, industrialized: tags are evidence claims with the same review cadence as logic — because downstream coverage analytics believe them' },
      { context: 'Tag-claim accuracy', normal: 'ATT&CK tags verified at authoring and on version changes; sub-techniques earned', suspicious: 'Tag decoration for searchability; mappings haunting after technique retirement', note: 'Tags are evidence claims — coverage analytics believe them downstream' },
    ],
    evidence: [
      {
        label: 'The metadata schema, one rule fully annotated', source: 'Detection registry (synthetic training data)',
        kind: 'other',
        content: `REGISTRY RECORD — metadata view [SYNTHETIC DATA]

name: oauth-consent-after-anomalous-signin
  (grammar: <behavior-object>-after-<trigger-condition> —
   the estate convention, documented in the style guide)
family: identity-persistence
technique: T1098 (attack.persistence)
  sub-technique: none claimed — the behavior spans account-
  manipulation forms; the report notes WHY no sub-technique
  is claimed (the honesty that prevents tag-decoration)
data sources: [signin-logs, audit-logs] (matrix-verified)
population: full estate
precision class: high (validated 0-2/wk, contract-held)
author/owner: [L3] / detection-engineering
origin: hunt H-2026-14 (provenance)
last validated: 2026-06-03 (three layers, det-06)
related: campaign cluster C-118; the BEC playbook family

THE SCHEMA'S QUERY POWER (why this exists):
  "all identity-persistence detections" → 7 rules, the
  coverage question answerable in one query
  "rules unvalidated > 90 days" → the expiry queue, one
  query
  " detections for campaign C-118" → the campaign-coverage
  view (what this actor class faces from us)
  None of these queries work on a junk drawer.`,
        fields: [
          { name: 'the name-grammar note', meaning: 'conventions documented in a style guide: naming becomes parseable, not personal' },
          { name: 'the sub-technique honesty', meaning: 'declining a sub-technique WITH a reason — the anti-decoration discipline at field level' },
          { name: 'the query-power block', meaning: 'the schema\'s purpose: coverage, expiry and campaign questions answered by query — the estate as a library' },
        ],
        proves: 'Metadata as the estate\'s navigability: conventions, honest tags, and query power demonstrated',
        doesNotProve: 'That schemas stay populated without enforcement — the pipeline validates required metadata at merge (the machinery again)',
        correlateWith: ['the style guide', 'the ATT&CK-version watch (tag re-review)', 'the campaign registry linkage'],
      },
    ],
    interview: [
      'Why behavior-first naming, and what happens to estates that skip it?',
      'What does declining a sub-technique tag with a reason prevent?',
      'Why does declining a sub-technique tag with a reason prevent a class of error?',
    ],
    refs: [
      { label: 'MITRE ATT&CK — technique/sub-technique definitions and versioning practice', note: 'the tagging ground truth' },
    ],
    summary: {
      keyPoints: [
        'Behavior-first names with documented grammar; the name survives its author.',
        'Tags are evidence claims: verified at authoring, re-reviewed on version changes, sub-techniques earned not decorated.',
        'The schema exists for query power: coverage, expiry, campaign views — one query each.',
      ],
      next: 'Next: rule lifecycle governance — versioning, deprecation and the content registry.',
    },
  },

  'det-16': {
    intro: 'The registry closes the course: the content registry as the detection estate\'s system of record — every rule\'s state, history, relationships and retirement, governing the thousand-rule library that this discipline has been building toward. This lesson covers the registry\'s design, the governance workflows it enables, and the metrics that prove the estate\'s health.',
    prereqs: ['det-15', 'det-01'],
    baseline: [
      { context: 'Registry completeness', normal: 'Every deployed rule exists in the registry with full metadata; the registry reconciles with the SIEM (the det-04 weekly check)', suspicious: 'Shadow rules in the SIEM unregistered (the drift problem, governance-scale); registry entries for retired rules cluttering active views; metadata fields empty where the pipeline does not enforce', note: 'The registry is the estate\'s truth: if it is not in the registry it is not content, it is an accident — and the reconciliation makes accidents visible weekly' },
      { context: 'Governance metrics', normal: 'Estate health measured: validated-fraction, median age, precision distribution, retirement rate — tracked as trends', suspicious: 'Content counted (rule total) as the health metric; governance as ceremony (reviews that change nothing); retirement never happening (the graveyard metric: median rule age climbing forever)', note: 'The healthy estate MEASURES itself: a rising retirement rate with stable totals means the content is alive — being replaced, not just accumulating' },
      { context: 'Registry-SIEM truth', normal: 'Weekly reconciliation clean; lifecycle states driving the review queue', suspicious: 'Shadow rules in the SIEM; retired entries cluttering active views', note: 'If it is not registered, it is an accident — and reconciliation finds accidents' },
    ],
    evidence: [
      {
        label: 'The governance review, one quarter\'s evidence', source: 'Content registry (synthetic training data)',
        kind: 'other',
        content: `CONTENT REGISTRY — QUARTERLY GOVERNANCE REVIEW [SYNTHETIC]

ESTATE STATE (the numbers that matter):
  total active rules: 412 (prior quarter: 398)
  composition: 61% hunt-derived, 22% intel-derived, 17%
    platform-default (imported, being replaced)
  validated within 90 days: 84% (target 85% — the expiry
    queue holds the remaining 16%, each with a date)
  median precision: 87% | rules under noise-contract
    breach: 4 (each with a tuning or retirement ticket)

LIFECYCLE MOTION (the health signal):
  new: 31 (19 hunt-derived — the hunting program feeding
    content, exactly as designed)
  retired: 17 — including DET-041 (the l3-06 deprecation
    record: 340 alerts/wk for 2 adware catches) and 11
    platform-default rules superseded by hunt-derived
    equivalents
  retirement rate: 4.1% — content is being REPLACED, the
    anti-graveyard signal (prior year: 0.6%)

THE GOVERNANCE ACTIONS (what the review decided):
  1. the 4 contract-breach rules: 2 tuning PRs opened, 2
     entered retirement review (the numbers will decide)
  2. platform-default remaining 17%: replacement roadmap
     drafted (hunt-derived equivalents where the matrix
     supports them)
  3. registry-vs-SIEM reconciliation: clean (the structural
     enforcement from det-04 held all quarter)

THE QUARTER'S HEADLINE: the estate grew 3.5%, validated
  coverage held, and content TURNOVER is 7x last year —
  the library is alive: rules are born from hunts, earn
  their noise contracts, and die when the numbers say so.
  That is what governance looks like when it works.`,
        fields: [
          { name: 'the lifecycle-motion block', meaning: 'new/retired/turnover-rate: the health signal that rule-count can never be' },
          { name: 'the headline framing', meaning: 'born from hunts, earning contracts, dying by numbers — the estate as a living library, the course\'s thesis stated as governance' },
        ],
        proves: 'Registry governance with health metrics, lifecycle motion and quarterly decisions',
        doesNotProve: 'That governance is ever finished — the metrics trend; the review recurs; the discipline is the product',
        correlateWith: ['the det-04 reconciliation job', 'the hunting program (the content source)', 'the retirement-review records'],
      },
    ],
    interview: [
      'What are the estate-health metrics, and why is rule-count not one of them?',
      'What does a rising retirement rate indicate about content health?',
      'Why is retirement rate a health metric while rule-count is not?',
    ],
    refs: [
      { label: 'The course\'s own lifecycle lessons (det-01 through det-15) — the registry governs them all', note: 'the capstone\'s internal lineage' },
    ],
    summary: {
      keyPoints: [
        'The registry is the system of record: if it is not registered, it is an accident; weekly reconciliation enforces it.',
        'Health = validated fraction, precision distribution, and lifecycle MOTION (turnover), not rule count.',
        'Governance decides with numbers: contract breaches get tuning-or-retirement tickets; the review recurs.',
      ],
      next: 'You have completed DET-401. CTI-401 completes the specialist set.',
    },
  },
}
