// ============================================================
// CyberRange SOC — Academy 4.0 course expansion · DET-401
// 8 new lessons: SIEM query detections, sensor telemetry
// internals, network detection content, statistical design
// patterns, data normalization, rule performance, naming and
// metadata, and content lifecycle governance.
// ============================================================
import type { TrackLesson } from './academy-types'
import type { LessonInsertion } from './academy-lesson-insert'

// ----------------------------------------------------------
const DET_09: TrackLesson = {
  id: 'det-09', title: 'SIEM query detections: SPL and KQL as authored content', mins: 14,
  objectives: [
    'Treat a SIEM query detection as authored content: reviewed, versioned, tested and deployed from git rather than pasted from a console history.',
    'Dissect the anatomy of a strong query detection: early filtering, projected fields, threshold and grouping logic, and a deterministic output schema.',
    'Apply SPL authoring craft: indexed fields first, tstats and data-model acceleration, and the semantic difference between stats and eventstats.',
    'Apply KQL authoring craft: scheduled Sentinel-style rules, the aggregation pipe, and entity mapping so incidents carry asset and user context.',
    'Size scheduling and lookback windows with overlap, dedup keys and run-frequency cost math, and gate both corpora in CI before any query ships.',
  ],
  sections: [
    {
      h: 'A console query is not a detection',
      md: `The saved search you hammered out at 02:00 during an incident is a **lead**, not a detection. It becomes authored content when it lives in git beside the Sigma rules, carries an owner and a version, passes a peer review, and ships with a test report. The distinction is not ceremony: query detections are the most numerous and most perishable content type a SOC owns, because every SIEM ships a console and everyone who can query can save. Six months later nobody remembers which of the 300 saved searches still matter — unless every one of them arrived through the same pipeline as the Sigma content: proposal, review, tests, deployment record. A query is a **deployment artifact**; treat its config like code, because that is what it is.`,
    },
    {
      h: 'Anatomy: filter, project, threshold, schema',
      md: `Every strong query detection has the same four-part shape.

- **Filter early** — restrict to the narrowest indexed event set before any evaluation: index, sourcetype, time window, then the cheapest field comparisons. Every row that survives the first pipe costs money at every later stage.
- **Project the fields** — name exactly the columns the analyst needs and drop the rest, both for cost and for the readability of the alert payload.
- **Threshold and grouping logic** — the stats or summarize block that turns raw events into entities and counts. This is where the detection actually lives.
- **Deterministic output schema** — the same columns, the same names, the same order on every fire, so dashboards, SOAR playbooks and analyst muscle memory all survive. An alert that renders differently on every environment trains analysts to not read it.`,
    },
    {
      h: 'SPL craft: indexed fields first, stats vs eventstats',
      md: `In SPL the index is your budget: **index, sourcetype and host** restrictions come first, always, because they read metadata instead of scanning events. **tstats** counts and aggregates from index or data-model metadata without touching raw events — the difference between a four-second rollup and a four-minute scan, and the reason data-model acceleration exists. Know the row semantics cold: **stats** groups rows and collapses them into one result per group; **eventstats** computes the same aggregations and attaches them to every original row — lookup-style enrichment. The classic expensive rewrite is using a join where an eventstats or a stats-then-lookup would do; joins are per-row matching with memory bills to match.`,
    },
    {
      h: 'KQL craft: scheduled rules and entity mapping',
      md: `A Sentinel-style scheduled rule is query plus deployment: the **query**, the **frequency** and **lookback**, the alert logic, and crucially **entity mapping**. The aggregation pipe — summarize count by Account, TargetHost — is where grouping lives in KQL, exactly like stats in SPL. Entity mapping is the step analysts feel: map the Account and Host columns to incident entities so every incident opens anchored to a user and an asset, which is what powers incident merging, timelines and automation triggers. The query technically works without it; the workflow does not — an incident that carries no entities cannot be correlated with anything the SOC already knows.`,
    },
    {
      h: 'Scheduling, lookback windows and dedup',
      md: `The schedule is part of the rule logic, not an ops afterthought. A lookback exactly equal to the run frequency drops every event pair that straddles a window boundary — the classic silent gap — so **overlap the lookback by a few minutes** past the frequency. Overlap creates double-alert risk, which is what **dedup keys** are for: suppress on entity keys (user plus host plus a bounded window) so the overlap never pages twice. Then the cost math: a 5-minute rule runs **288 times a day, 12 times an hourly rule**, and each run pays startup, scan and output cost; a 20-minute lookback on a 5-minute frequency scans roughly four times the data per unit time. Latency requirements come from the spec — batch where latency allows.`,
    },
    {
      h: 'Test both corpora, then ship in git',
      md: `The testing discipline is the same two-direction contract as Sigma: a **known-bad corpus** — crafted events or redacted IR events the rule must fire on, with the right entities in the payload — and a **known-benign corpus** — the jump-host pairs, monitoring accounts and batch jobs the rule must stay silent on. Both live in CI and run on every change. A console result is an anecdote; a corpus result is a test. The query ships in the same repo, through the same PR review, as the Sigma content: query content is a deployment artifact with an owner, a version and a test report — which is also why it belongs in the registry beside every other rule.`,
    },
  ],
  tips: [
    'Name the output columns in the rule spec before writing the query — schema-first authoring keeps the alert payload stable across refactors.',
    'Overlap every scheduled lookback a few minutes past the frequency and dedup on entity keys; boundary misses are the classic silent gap of scheduled detections.',
    'If the query cannot pass both corpora in CI, it is not done — the console result is an anecdote, not a test.',
  ],
  worked: {
    scenario: 'A hunt finds that the last two intrusions used RDP from compromised workstations to servers those accounts had never touched before — logon type 10 events nobody was watching. The SIEM is a Sentinel-style workspace with KQL scheduled rules. You own turning the hunting finding into a shipped query detection: authored with entity mapping, tested against both corpora, and scheduled so it never double-alerts.',
    steps: [
      { action: 'Write the spec and build the prevalence table first', detail: 'Behavior: interactive RDP (logon type 10) where the account-to-destination pair is rare over the trailing 30 days. The prevalence study covers 30 days of 4624 events: 41,000 type-10 logons, 3,200 distinct pairs, of which 2,900 recur 10 or more times — the admin and jump-host population. The rare tail (one or two occurrences) holds 210 pairs, dominated by on-call engineers reaching incident servers. Expected fires when rare means fewer than 3 priors: about 4 per week. The spec records this forecast and the benign populations it comes from.' },
      { action: 'Author the KQL with the four-part anatomy', detail: 'Filter early: SecurityEvent restricted to EventID 4624, LogonType 10, TimeGenerated within the lookback. Project: Account, TargetHost, IpAddress, TimeGenerated — nothing else. The aggregation pipe summarizes the pair count and joins the 30-day prevalence lookup, treating a missing prior count as zero. Entity mapping carries Account to the account entity and TargetHost to host, so every incident opens with asset and user context and merges with prior incidents for the same pair. The output schema is fixed: five named columns in a stable order.' },
      { action: 'Test against the known-bad corpus', detail: 'The repo carries twelve crafted events: three genuine rare-pair logons modeled on the IR timelines (compromised account to a first-time server), plus boundary-straddle cases with timestamps placed across window edges. CI fires all three true cases with the correct entities attached. The join logic initially dropped accounts with zero prior history — a brand-new hire — because the prevalence lookup returned null instead of zero. The zero-default fix is caught by the corpus, not by analysts.' },
      { action: 'Test against the known-benign corpus', detail: 'Fourteen benign patterns from the prevalence study: jump-host pairs, the monitoring account that RDPs to 200 servers, the on-call engineer reaching a new incident server. The rule stays silent on eleven. Three fire — all the monitoring account, whose per-server history is too thin to clear the rarity bar. The fix excludes machine accounts explicitly and documents the decision in the false_positive field with a review date, rather than hardcoding a silent hack inside the query.' },
      { action: 'Schedule with overlap and dedup, then ship in git', detail: 'Frequency 15 minutes, lookback 20 minutes — five minutes of overlap to survive late-arriving events — with a dedup key of Account plus TargetHost over a 30-minute suppression window so the overlap never double-alerts. The cost math goes in the PR: 96 runs per day, each scanning a bounded 20-minute slice. The PR ships the rule, both corpus tests, the test report and the registry entry through the same review path as the Sigma content, because a KQL rule is a deployment artifact, not console scratch.' },
    ],
    verdict: 'The hunting finding is now a shipped, scheduled KQL detection: entity-mapped incidents, both corpora green in CI, a 15-minute schedule with overlap and dedup, and a forecast of roughly four fires per week dominated by on-call engineers reaching new incident servers — a benign population named in the spec, not discovered in the queue. Unknowns are recorded honestly: prevalence drift as the estate grows, the cold-start behavior of new accounts (covered by the zero-default fix on the empty side), and the machine-account exclusion that must be revisited if service-account RDP ever changes shape.',
  },
  mistakes: [
    'Promoting a console query to a scheduled rule unchanged. The console version never had an output schema, an entity mapping or a dedup key — production invents all three for you, badly.',
    'Scheduling the lookback exactly equal to the frequency. Events straddling window boundaries vanish between runs, and the gap stays invisible until an incident lands in one.',
    'Skipping entity mapping because the query works without it. Alerts without asset and user context break incident merging, automation and every analyst habit that depends on anchors.',
  ],
  practice: {
    guided: 'Take one saved search from your own SIEM console history and grade it against the four-part anatomy: where does it filter, what does it project, where does the grouping live, and is the output schema deterministic? Then write the two corpus tests it would need before it could ship as content.',
    challenge: 'The KQL rule from the worked case must move to a 5-minute frequency for a containment pilot. Recompute the cost math (runs per day, overlap sizing, dedup window), name the one risk the faster schedule introduces that the 15-minute schedule did not have, and write the rollback criterion into the change ticket.',
  },
  takeaway: 'Query detections are the content type your SIEM makes easiest to create and easiest to hoard — so the discipline is the same as Sigma: anatomy (filter early, project, group, fixed schema), language craft (indexed fields and stats semantics in SPL, the aggregation pipe and entity mapping in KQL), honest scheduling math with overlap and dedup, and CI gates on both corpora. The console gives you leads; git gives you detections.',
}

// ----------------------------------------------------------
const DET_10: TrackLesson = {
  id: 'det-10', title: 'ETW, eBPF and EDR telemetry internals: what the sensors actually emit', mins: 15,
  objectives: [
    'Trace where endpoint telemetry originates: ETW providers on Windows and auditd or eBPF on Linux, and where each link of the chain can drop events.',
    'Explain why endpoint events go missing: unregistered providers, 32/64-bit process gaps, capture throttling and admin-added sensor exclusions.',
    'Contrast datasheet promises with the field reality of what a sensor actually emits per event id, using Sysmon coverage as the worked example.',
    'Describe the sensor tamper surface — ETW session stopping, auditd rule removal, driver unload attempts — and the detections that watch the watchers.',
    'Run an event-id-level coverage assessment: atomic-style replays per technique, then measure what actually arrived in the SIEM.',
  ],
  sections: [
    {
      h: 'The sensor food chain',
      md: `Endpoint telemetry is a chain, and every link is a place events die. On Windows, **ETW** is the substrate: providers (the kernel, the process and image-loading machinery, .NET, PowerShell) publish events into sessions, and consumers — Sysmon, EDR agents, forwarders — subscribe and ship. On Linux the equivalents are **auditd** (the kernel audit system plus rules loaded into it) and modern **eBPF-based sensors**. After the sensor comes the agent pipeline: filtering, queueing, backoff under load, compression — then the network hop, then the SIEM parser. When a detection fails, the fault can live at any link; the debugging discipline is to walk the chain from event generation to search-time field, not to start by rewriting the rule.`,
    },
    {
      h: 'The providers that matter for detection',
      md: `A handful of sources carry most endpoint detections. Process creation arrives as Windows 4688 or, richer, as Sysmon Event 1 via kernel callbacks — command line, hashes, parent image. Image loads are Sysmon Event 7; network connections per process are Event 3. PowerShell Operational logging (ScriptBlock 4104) and .NET assembly-load events cover the scripting runtime. Commercial EDR agents generally do not read these logs at all: they register **kernel process, thread and image callbacks** directly, so they see creation even where logging is off — but their events are only as good as the user-mode pipeline that filters, queues and ships them. Knowing which provider feeds which field tells you what a rule can honestly require.`,
    },
    {
      h: 'Why events go missing',
      md: `The honest failure catalog: **provider not registered** — PowerShell module logging never enabled on a build, so 4104 simply does not exist there; **bitness gaps** — a 32-bit agent on 64-bit Windows misses events from the other side of the WOW64 boundary; **capture-rate throttling** — under load, agents drop events by policy and increment loss counters almost nobody watches; **exclusions added under pressure** — an admin quiets a noisy image-load rule or a performance complaint by excluding a path from collection, and the exclusion outlives the incident that motivated it; and **config drift** — a GPO reverts the Sysmon config to defaults and half the fields quietly vanish. Every one of these masquerades as a detection failure first.`,
    },
    {
      h: 'Field reality versus the datasheet',
      md: `What a sensor promises and what it emits per event id are different documents. Sysmon Event 1 genuinely carries command line, hashes and parent — but which hash algorithms, and whether DLL capture is even on, are **config decisions**, not properties of Sysmon. Datasheet phrases like "full process lineage" describe a join you build from ProcessGuid chains across events, not a field that arrives populated. Event-id coverage differs by sensor version, and per-field population differs again by configuration. The detection engineer reads the deployed config and the arrival rates, never the brochure — and writes rules against what the fleet actually sends.`,
    },
    {
      h: 'eBPF on Linux: stable-ish sensors without kernel modules',
      md: `Classic Linux sensors needed out-of-tree kernel modules that broke on every kernel upgrade. **eBPF** changes the trade: **kprobes** attach to kernel functions, **uprobes** to userspace functions, and the verifier guarantees the programs cannot crash the kernel — deployable, restartable, and with compile-once techniques largely portable across kernels. "Largely" is the operative word: kernel function signature changes can still break a probe, so every kernel release is a re-validation event for the sensor, not a non-event. The architecture is still probe plus map plus a user-space agent — which means the food chain, and its drop points, look familiar from the Windows side.`,
    },
    {
      h: 'Tamper surface and the coverage question',
      md: `Sensors are attack surface, and the techniques have names: stopping or patching **ETW sessions** (the "Silence" family of tooling), flushing **auditd rules** with a single command, killing agent processes or attempting driver unloads. The countermeasure is content: detections that watch the watchers — audit-log clear events, session state changes, agent heartbeat loss, auditd rule-count drops, EDR self-protection alerts — registered and owned like any other rule, mapped to the impair-defense technique family. Then the vendor question: coverage claims mean an **event-id-level matrix with per-event field population**, verified by your own **atomic-style replays** — execute a technique on a canary host, then measure what arrived in the SIEM. The delta between executed and arrived is your real coverage number.`,
    },
  ],
  tips: [
    'Sensor health is a detection surface: heartbeat loss, per-host event-id arrival rates and audit-log clear events belong in the rule registry like any other detection.',
    'Before authoring against any event id, pull its per-host arrival rate over 7 days — a field that exists on 40 percent of the fleet is a trap, not a capability.',
    'Ask vendors for an event-id-level coverage matrix with per-event field population; anything less specific is marketing, not documentation.',
  ],
  worked: {
    scenario: 'A proposed detection for lateral-movement tooling depends on Sysmon Event 7 image loads — the rule watches for rare DLLs loading into outlook.exe. Before the PR goes anywhere, you run the fleet coverage report and it shows 30 percent of servers send no Sysmon at all, and another slice runs an old config with DLL capture disabled. You own making the rule shippable and honest.',
    steps: [
      { action: 'Quantify the gap precisely, not anecdotally', detail: 'The coverage query counts distinct hosts sending Event 7 over 7 days against the CMDB server inventory: 1,940 of 2,770 servers report — 70 percent. Of the missing 830, some 600 are legacy application servers under an agent-install freeze, and 230 are freshly built from a template that predates the current Sysmon GPO. Two populations, two different tickets and two different urgencies: the 230 are a template fix, the 600 are a deployment project that needs an owner and a date.' },
      { action: 'Answer the fallback question honestly', detail: 'Image loads have no native fallback: without Sysmon or an ETW-based collector, Windows logs nothing equivalent, and the legacy servers will not gain the telemetry this quarter. The decision is recorded in the rule spec: the rule ships scoped to covered hosts, the uncovered 600 are an acknowledged blind spot with a named compensating control — the EDR process telemetry on those hosts covers the parent behavior, weaker but present — and the scope statement travels with the rule so nobody downstream rediscovers it during an incident.' },
      { action: 'Fix the template and the config drift', detail: 'The golden-image template gains the current Sysmon config, and the 230 template-built hosts pick it up through normal patch cycles. A config fingerprint check — hash algorithms and capture flags derived from the events each host actually sends — catches two hosts whose local policy had reverted to an older config. Coverage moves from 70 to 78 percent of servers in three weeks without a single manual install, and the fingerprint check becomes a standing monthly job.' },
      { action: 'Ship the coverage monitor as content', detail: 'The one-off coverage query becomes a standing detection: per-host Event 7 arrival rate over a trailing 7-day window, alerting when a covered host goes silent. The next silent host is either a dead agent, a reverted config or an attacker who found the exclusion path — all three deserve an alert. The monitor is registered like any rule: an owner, a review date, and a false_positive field that already names the patch-window reboots that will legitimately blank a host for an evening.' },
      { action: 'Ship the rule with its honest coverage statement', detail: 'The PR contains the rule, both corpus tests, and the coverage statement: fires on 78 percent of servers today, 100 percent by next quarter when the deployment project lands, blind spot documented with ticket numbers and the compensating control named. Reviewers approve in one pass because the limitations are in the open — and the same statement becomes the ready answer when leadership asks what the rule actually covers.' },
    ],
    verdict: 'The rule ships scoped and honest: 78 percent server coverage with a funded path to full coverage, a template fix that recovered 230 hosts for free, a standing coverage monitor that watches for the next silent host, and a spec that names the blind spot and its compensating control instead of letting an analyst discover it mid-incident. Unknowns remain on the record: the 600 legacy servers carry only the weaker EDR view until the deployment project lands, the coverage monitor needs a false-positive pass after its first full patch cycle, and the 7-day silence window means a fast tamper could lag its detection by days — a trade recorded rather than ignored.',
  },
  mistakes: [
    'Authoring against an event id without checking arrival rates first — the rule that works beautifully in the lab no-ops on a third of the fleet in complete silence.',
    'Diagnosing a coverage gap as a detection-logic bug. When a rule stops firing, check what the sensors sent before you reread the query.',
    'Accepting a vendor datasheet as a coverage statement. The only matrix that matters is event-id-level, per-field, and measured in your own SIEM.',
  ],
  practice: {
    guided: 'Pick one event id your content depends on — a Sysmon EID, a Windows security event, an auditd record type — and compute its per-host arrival rate over 7 days. Name the hosts that should send it and do not, then classify each gap: not deployed, config drift, or exclusion.',
    challenge: 'Write the vendor coverage question you would send before renewing an EDR contract: the event categories, the per-event fields, the bitness behavior, the throttling policy under load, and the tamper events the product itself emits. Then write the replay test you would run to verify two of the answers on a canary host.',
  },
  takeaway: 'Every detection is a bet that the sensor emitted the event, the agent shipped it and the parser preserved it — the food chain has a dozen links and each one is a place events die. Measure arrival rates before authoring, treat sensor tamper as its own detection surface, ask vendors for event-id-level matrices, and ship coverage statements with the rule so nobody downstream rediscovers your blind spots during an incident.',
}

// ----------------------------------------------------------
const DET_11: TrackLesson = {
  id: 'det-11', title: 'Network detection content: Suricata and Zeek rules for the detection engineer', mins: 14,
  objectives: [
    'Manage network detection content as one portfolio: IDS rules, Zeek scripts and NDR analytics in a single backlog with owners and reviews.',
    'Author Suricata rules with local sid ranges, complete metadata, revision discipline and thresholding that survives production traffic.',
    'Describe Zeek scripting conceptually: event handlers, the notice framework, and a stateful notice rule for a rare-SNI style behavior.',
    'Use protocol parser logs as detection substrate and cover application-layer C2 behavior instead of IP lists that rot.',
    'Tame network false positives with expiring allowlists and query-time enrichment so analysts inherit investigations, not puzzles.',
  ],
  sections: [
    {
      h: 'One portfolio, three tool types',
      md: `Network content comes in three runtimes: **IDS rules** (Suricata or Snort — pattern matching on packets and streams), **Zeek scripts** (protocol-aware analytics over parsed connections, with state), and **NDR analytics** (flow modeling in vendor platforms). Different syntaxes, one lifecycle: backlog entry, owner, review, tests, tuning, retirement. The failure mode is structural: feed rules accumulate unowned by the thousand, custom scripts fork and drift in sensor directories, and NDR logic lives in a console nobody exports. The fix is governance, not consolidation — one registry, one backlog, one standard of ownership across all three, because a rule nobody owns is not coverage, it is the absence of a decision executed in rule syntax.`,
    },
    {
      h: 'Suricata authoring craft',
      md: `A Suricata rule is a header (action, protocol, addresses, ports) plus options, and the craft is in the discipline around it. **Local sid ranges**: reserve a block well above the vendor ranges (locally 2,000,000-plus is conventional) so feed updates never collide with your rules. **Metadata**: a behavior-phrased msg, a reference to the technique note or report, a classtype — the fields your tooling and your analysts read. **Revision discipline**: every edit bumps the rev, because rev is how deployment tooling knows a rule changed and must be reloaded; a silent no-reload runs old logic under new metadata. **Thresholding**: track by source or destination with count and seconds, so a matching condition alerts per entity per window instead of per packet.`,
    },
    {
      h: 'Zeek scripting and the notice framework',
      md: `Conceptually, Zeek turns the wire into events: its protocol parsers emit structured log rows — ssl.log with SNI and certificate detail, dns.log with query and response, files.log with hashes and MIME types — and scripts attach **event handlers** that run on every matching event. Handlers can maintain state: tables keyed by whatever you choose, aged by schedulers, populated across connections and days. When a condition crosses, the script raises a **notice** — the alerting primitive — which lands in notice.log with metadata and can drive SIEM forwarding. That statefulness is the expressiveness gap: multi-host-over-a-week logic is a table and a counter in Zeek, and is simply inexpressible in a per-packet IDS rule.`,
    },
    {
      h: 'Parsers as substrate and network ATT&CK coverage',
      md: `The parser logs are the real detection substrate: files.log gives you wire-extracted hashes and MIME types, ssl.log gives SNI and certificate aging, dns.log gives query shape and response codes. C2 coverage — the T1071-style application-layer protocol family — keys on **behavior over that substrate**: rare SNI values, long high-entropy labels under one zone, periodicity in connection intervals. Destination-IP rules are the temptation that rots: CDN and cloud-fronting rotation retires IP lists weekly. The test discipline is pcap CI: a **crafted malicious pcap** must fire with the right payload, and a **benign corpus** — real sampled traffic with its CDNs, scanners and health checks — must stay silent, replayed on every change to the rule set.`,
    },
    {
      h: 'FP reality and query-time enrichment',
      md: `Network false positives have names you already know: **CDNs** put a thousand companies behind every address; **scanners** hit your ranges constantly and are somebody else job; **health checks and monitoring** probe exactly like low-and-slow C2 to any rate logic; **SaaS telemetry** beacons from every endpoint. The sanctioned handling is an **allowlist with expiry**: each entry carries the ticket, the justification and a review date — never a permanent blanket suppression, which is a blind spot wearing a temporary name. And enrich at render time: ASN, geo, asset criticality, the EDR process on the talking endpoint. The analyst who inherits an alert with context investigates; the one who inherits an IP and a timestamp solves a puzzle first.`,
    },
  ],
  tips: [
    'Bump the revision on every rule edit — deployment tooling decides reloads by rev, and a silent no-reload leaves old logic running under new metadata.',
    'Give every allowlist entry an expiry date and a ticket; an undated allowlist is a permanent blind spot wearing a temporary name.',
    'Write the benign pcap set before the rule: the CDN, scanner and health-check traffic your rule must survive is the test that matters.',
  ],
  worked: {
    scenario: 'Hunt findings from the last quarter point at attacker infrastructure hiding inside normal TLS: rare destination SNIs contacted by multiple hosts, where the approved-SaaS list explains most of the common SNIs but not the rare tail. You own shipping this as a Zeek notice — authored, tested against crafted and benign pcaps, with an honest allowlist and a review date — not as a script dropped silently on a sensor.',
    steps: [
      { action: 'Specify the behavior and its benign populations', detail: 'Behavior: an SNI contacted by three or more distinct internal hosts over 7 days, where that SNI was not seen on the network in the prior 30 days. Benign populations, named in the spec before any code exists: new SaaS procurement (legal, and it arrives with a ticket), certificate changes on internal applications that shift SNI values, mobile-carrier captive portals, and the monitoring stack probing newly onboarded endpoints. The pattern is stacking — a rare value times multiple entities — which is exactly why it needs Zeek state rather than an IDS rule.' },
      { action: 'Author the notice with state and metadata', detail: 'The script attaches to the TLS handshake event, maintaining a table keyed by SNI with first-seen, a set of contacting hosts, and a prior-seen flag; a scheduler ages entries at 30 days. When the 7-day host count crosses three and the SNI is younger than the aging window, it raises a notice carrying the SNI, the host list, first-seen, and a reference to the internal technique note. The metadata travels inside the notice so the SIEM side never has to guess provenance or reproduce the logic.' },
      { action: 'Test with the crafted pcap and the benign corpus', detail: 'The crafted pcap stages three internal addresses completing TLS handshakes to one fresh SNI across 8 days of synthetic timestamps: the notice fires once, on the third contact, with all three hosts in the payload. The benign corpus — a week of sampled production traffic containing 1,100 distinct SNIs — produces two notices: a new SaaS rollout and a monitoring probe, both benign and both from the populations the spec predicted in advance. No false negatives, no surprise populations.' },
      { action: 'Allowlist the SaaS provider honestly', detail: 'The SaaS case is verified against the procurement ticket, so that SNI enters the allowlist with the ticket number, the justification and a 90-day expiry — not a permanent suppression. The allowlist lives beside the script in git and is reviewed when the expiry fires. The monitoring-probe case is excluded by a source-subnet predicate instead, because probes originate from a known range and will never be SaaS — two different benign generators, two different exclusion shapes.' },
      { action: 'Ship with metadata, review date and registry entry', detail: 'The PR carries the script, both pcap tests, the allowlist with its expiry, and the CI job that replays both corpora on every change. The registry entry names the owner, the quarterly review date — SNI populations drift as SaaS comes and goes — and the honest limitation: TLS with encrypted SNI would be invisible to this notice, recorded as a known gap rather than discovered later by an auditor with a screenshot.' },
    ],
    verdict: 'The hunting finding is now a shipped Zeek notice: it fires once on the crafted multi-host scenario, stays silent across 1,100 benign SNIs except two predicted populations, one allowlisted with a ticket and an expiry, one excluded by a subnet predicate. The notice carries its own metadata, and the script ships with pcap CI so the next refactor proves itself against the same corpus. Unknowns stay visible: encrypted SNI is out of scope by design, the 30-day aging window is a tuning guess the quarterly review owns, and the host-count threshold of three was chosen from the benign corpus rather than from attack data — a provenance the registry entry states plainly.',
  },
  mistakes: [
    'Keying C2 detections on destination IPs. CDNs and cloud fronting rotate them weekly; behavior — SNI rarity, query shape, periodicity — survives rotation.',
    'Permanent blanket allowlists for scanners and CDNs. The right form is a dated, ticketed, reviewed entry, or a predicate narrow enough to survive review.',
    'Letting feed rules accumulate without owners. A thousand unowned IDS rules is not coverage; it is the absence of a decision, executed in rule syntax.',
  ],
  practice: {
    guided: 'Pick one Suricata rule from a commercial feed and grade it: does it sit in your local sid range, carry complete metadata, show a revision history, and threshold sanely? Write what you would change before you would put your name on it.',
    challenge: 'Draft the spec for your own rare-protocol-behavior notice — behavior, the state it must keep, the aging window, the benign populations, the allowlist policy and the review date — without writing any script. Then name the benign traffic you would need in a pcap corpus to test it honestly.',
  },
  takeaway: 'Network detection content is the same product discipline as endpoint content in different syntax: local sid ranges and revision discipline in Suricata, stateful notices in Zeek, parser logs as the substrate IPs can never be, pcap CI on both corpora, allowlists that expire, and enrichment at render time so the analyst inherits an investigation. Manage IDS rules, scripts and NDR analytics as one backlog — three toolchains, one registry, one standard of ownership.',
}

// ----------------------------------------------------------
const DET_12: TrackLesson = {
  id: 'det-12', title: 'Detection design patterns: stacking, bursts, ratios and rarity', mins: 14,
  objectives: [
    'Apply the four workhorse statistical patterns: rare-pair stacking, burst and rate, ratio, and deviation from an entity own baseline.',
    'Match pattern to behavior: lateral movement to stacking, brute force to bursts, password spray to ratios, beaconing to periodicity.',
    'Forecast false-positive volume from prevalence math before deploying a statistical rule, not after the queue melts.',
    'Size lookbacks and windows deliberately against whiplash and smearing, and handle the cold-start problem with grace periods.',
    'Blend patterns to cut false positives and document pattern intent in the rule header so refactors preserve the math.',
  ],
  sections: [
    {
      h: 'The four workhorse patterns',
      md: `Almost every behavioral detection is a parameter of one of four patterns:

| Pattern | Question it answers | Example key |
| --- | --- | --- |
| Rare-pair stacking | what combination has never been seen before | user to host, parent to child process |
| Burst / rate | how many events per entity per window | failed logons per account in 10 minutes |
| Ratio | what proportion crossed a line | failed fraction of all authentication |
| Own-baseline deviation | how far an entity moved from its own history | bytes out versus 90-day median per host |

**Stacking** asks least-seen questions per entity pair. **Burst** counts within a window. **Ratio** compares a numerator to its own denominator, which normalizes for volume. **Own-baseline deviation** compares an entity to itself, not to the fleet. Everything else — thresholds, lookbacks, keys — is a parameter choice on one of these four skeletons.`,
    },
    {
      h: 'Matching pattern to behavior',
      md: `Each classic behavior has a natural lens. **Lateral movement** is first-touch: a user reaching a host they never touched — rare-pair stacking. **Brute force** is volume against one account: a burst. **Password spray** is deliberately quiet per account — one or two failures each — but the **failed ratio across many accounts** in a window lights up; per-account burst thresholds miss it by design, which is the point of the attack. **Beaconing** is periodicity: interval regularity, measured as variation around the mean interval, not raw counts. The discipline: start from the behavior, state what telemetry facet it bends, then pick the pattern — not the reverse. A lens in search of a behavior is how dashboards get built and queues get burned.`,
    },
    {
      h: 'FP forecasting from prevalence math',
      md: `The false-positive volume of a statistical rule is computable **before deployment**, and the method is a backtest: replay the candidate logic over the last two to four weeks of history, count the fires, and classify every fire into a named population. The rare-event intuition keeps the arithmetic honest: in a fleet of 40,000 hosts, a one-in-ten-thousand event happens four times a day, every day, forever. A rule forecasting 20 fires a day needs a redesign or a carve-out before it ships — and that is a finding you want at the desk, not in the queue. The output is a number with a budget attached: expected fires per day, the benign populations that produce them, and the carve-outs that remove the generators rather than suppressing symptoms.`,
    },
    {
      h: 'Windows, lookbacks and the cold-start problem',
      md: `Window and lookback sizing is a trade with named failure modes. **Too short is whiplash**: patch-day bursts and month-end batch jobs look like anomalies every single time they recur, because the window holds no memory of last month. **Too long is smearing**: an incident from six weeks ago still suppresses a rarity table or poisons a baseline, and the rule reacts to the present like a stranger. Lookback for rarity tables trades freshness against stability — 30 days is a common start, 90 for slow-moving estates. And **cold start**: new entities have no history, so first-seen logic fires on every new hire, every rebuilt server, every onboarded SaaS. The fix is grace periods — first days exempt, or the first K events used as seed — plus a learn-only staging week before anything alerts.`,
    },
    {
      h: 'Blending patterns and documenting intent',
      md: `One lens is often not enough, and the blends are where precision lives: **rare AND burst** — a never-seen pair that also fires intensely this hour — suppresses the benign-once population that dominates raw rare-pair alerts; **rarity plus own-baseline deviation** separates the new behavior from the changed behavior. Blends cost comprehension, which is why the documentation lives in the rule header: which pattern, which entity keys, which window, which threshold, and why each number was chosen. That header is what makes the next refactor honest — doubling a lookback or relaxing a threshold is a **semantic change requiring a re-backtest**, not a style edit, and the docs say so before anyone tries it.`,
    },
  ],
  tips: [
    'Backtest every statistical rule over at least two weeks of history before arming — expected fires per day is a number you can know for free.',
    'Give new entities a grace period: first-seen logic on a fleet with monthly onboarding will otherwise page you about every new hire and every rebuilt server.',
    'Write the pattern and parameter rationale into the rule header; a refactor that changes the math without re-backtesting is a new rule wearing an old name.',
  ],
  worked: {
    scenario: 'You own the lateral-movement gap on the coverage map: user accounts authenticating to destination hosts they have never touched before. The decision is a rare user-to-host stacking rule over network logons. Before it touches the queue, you must forecast the false-positive volume from 90 days of prevalence data, stage the rollout, and tune out the one legitimate pattern the math says will dominate.',
    steps: [
      { action: 'Build the prevalence table from 90 days', detail: 'The study covers 5.8 million network logons and 2.1 million distinct user-host pairs; 1.9 million pairs recur (administration, monitoring, backup), while the tail holds 200,000 pairs seen exactly once — dominated by onboarding, incident response on newly built servers, and service accounts with thin per-host history. The distribution is heavy-tailed: the top 500 pairs account for 40 percent of all volume. This table is the foundation of the rule, lives beside it in git, and is refreshed weekly by the same scheduled job that feeds the lookup at search time.' },
      { action: 'Forecast fires per day before fixing the threshold', detail: 'Backtesting the candidate — network logon where the pair shows fewer than 3 prior occurrences in 30 days — over the trailing 28 days yields 11 fires per day: 9 from a software-deployment pattern (a push service authenticating to target servers the first time each batch reaches them), 1.4 from onboarding, and 0.6 unexplained. The forecast after handling the deployment generator: roughly 2 fires per week, with the onboarding share handled by a 14-day grace period on accounts younger than that. The spec records these numbers as the deployment budget the staging weeks must confirm.' },
      { action: 'Handle the deployment pattern with a carve-out, not an exclusion', detail: 'The push service runs under one machine account from one jump subnet, so the carve-out excludes machine accounts and that subnet — removing the benign generator while leaving every human rare-pair logon fully covered. The rationale, the ticket reference and a review date are written into the false_positive field, and the tradeoff is spelled out: the carve-out shape would hide a stolen machine account used the same way, which is accepted knowingly because a separate rule watches exactly that behavior.' },
      { action: 'Stage the rollout: learn-only, then shadow, then arm', detail: 'Week one runs learn-only: the prevalence lookup populates and nothing alerts. Week two shadows: 15 fires, 13 matching the forecast populations, and 2 unexplained but benign — a contractor onboarding wave nobody had ticketed, which the forecast under-counted and the docs now note. Week three arms the rule at medium severity with dedup and suppression in place. The measured numbers from all three weeks become the efficacy baseline in the registry entry, so the next review compares against reality rather than hope.' },
      { action: 'Document the math where the next refactor will find it', detail: 'The rule header carries the pattern statement: rare-pair stacking over user to host, 30-day lookback, threshold fewer than 3 priors, 14-day grace period, machine-account carve-out with ticket reference. The registry entry links the prevalence-refresh job and the backtest report. When someone later doubles the lookback to catch more, the docs state what breaks: smearing — a 60-day table doubles cold-start exposure and slows reaction to changed administrative behavior — and the change requires a fresh backtest under the rule that semantic edits re-run the math.' },
    ],
    verdict: 'The lateral-movement gap is covered by a stacking rule that shipped with its homework done: a 90-day prevalence table, a forecast of about 2 fires per week after the deployment carve-out, a three-week staged rollout whose measured numbers matched the forecast, and pattern documentation that makes the next refactor a re-backtest instead of a guess. Unknowns are owned on the record: the 0.6 unexplained daily fire is monitored for drift, contractor onboarding is a population the forecast under-counted, and the 30-day lookback is a dated tuning decision — not a law of nature — whose next review owns the freshness-versus-stability trade.',
  },
  mistakes: [
    'Deploying a statistical rule without a backtest. Expected fires per day was computable for free from history; discovering it in the queue costs analyst trust at scale.',
    'Choosing window sizes by feel. Too short whiplashes on batch days and patch cycles; too long smears incidents into baselines and doubles cold-start exposure.',
    'Letting a refactor change the math silently. Thresholds and lookbacks are semantics, not style — every change re-runs the backtest or it does not ship.',
  ],
  practice: {
    guided: 'Take one statistical rule you own or inherited and write its pattern statement: which of the four patterns, which entity keys, which window, which threshold, which carve-outs. If any field cannot be filled from the rule docs, that gap is the finding.',
    challenge: 'Design the ratio rule for password spray in your estate: numerator, denominator, window, per-entity key, and the two benign populations that will dominate the forecast. Then write the backtest you would run to predict fires per day before arming it.',
  },
  takeaway: 'Four patterns — stacking, bursts, ratios, own-baseline deviation — cover most behavioral detection needs, and the craft is matching pattern to behavior, forecasting false positives from prevalence math before deployment, sizing windows against whiplash and smearing, granting cold-start grace, and blending lenses when one is not enough. A statistical rule without a backtest is a guess with a schedule; the numbers belong in the rule docs where refactors will find them.',
}

// ----------------------------------------------------------
const DET_13: TrackLesson = {
  id: 'det-13', title: 'Data normalization: CIM, ECS and the schema tax', mins: 13,
  objectives: [
    'Argue the case for normalization: one detection authored once across many log sources, and the portability that buys.',
    'Compare the field models — Splunk CIM, Elastic ECS and OTel as the pipeline lingua franca — and the mappings between them.',
    'Pay the schema tax honestly: ingest-side parsing cost, lossy mappings where sources lack fields, and schema version churn.',
    'Choose between normalize-at-ingest and normalize-at-search for a given workload and defend the choice with the tradeoffs.',
    'Handle unmappable sources and schema drift: map, isolate or accept the gap, then monitor field null rates as standing content.',
  ],
  sections: [
    {
      h: 'Why normalize at all',
      md: `The argument is arithmetic. Without a schema, every detection is per-source: a process-creation rule written against Sysmon, another against the EDR, a third against native 4688 — **rules times sources**. With a normalized field model, each source gets a mapping and every rule is authored once against the schema: **rules plus mappings**. At five sources and fifty rules the difference is already an order of magnitude, and it compounds — new sources onboard into existing detections instead of a new authoring project, analysts learn one field vocabulary, and hunts run across heterogeneous estates. Normalization is not aesthetic tidiness; it is the leverage that makes detection portfolios scale.`,
    },
    {
      h: 'The field models',
      md: `Same idea, different naming. **Splunk CIM** organizes event categories (processes, authentication, network traffic) as data models with tags and field aliases applied by transforms. **Elastic ECS** is a field naming convention — a dotted namespace like process.name, host.ip, user.name — with mappings applied at ingest or in the pipeline. **OTel semantic conventions** are the vendor-neutral attribute names flowing through the collector ecosystem, increasingly the lingua franca of the pipeline layer: sources emitting OTel-native attributes arrive half-mapped. The models map to each other — CIM user maps to ECS user.name — and those crosswalks drift too. Your estate probably runs at least two of these; the mapping table between them is content you own.`,
    },
    {
      h: 'The schema tax, paid honestly',
      md: `Normalization costs, and pretending otherwise is how programs lose credibility. **Parsing cost at ingest**: every alias, extraction and eval runs per event, on your hottest path — measurable as parse CPU, and it grows with every mapped field. **Lossy mappings**: a firewall has no process name and an EDR event has no URL; the schema field exists but arrives null, and every rule must tolerate the absence rather than assume it. **Version churn**: ECS major versions rename fields, CIM upgrades change data models, and every bump re-tests the rules that consume them. The honest accounting compares total cost — tax plus mappings — against the rules-times-sources alternative, and writes the comparison down. Leverage with a receipt.`,
    },
    {
      h: 'Normalize-at-ingest versus normalize-at-search',
      md: `Where the mapping runs is the architectural decision. **At ingest**: aliases and transforms are written at parse time, searches run against a uniform schema — fast searches on hot data, at the price of higher ingest cost and mappings baked into stored events: a wrong mapping means re-parsing history, which is ruin. **At search**: extraction and coalescing run per query — flexible, re-mappable without touching stored data, but every search pays the extraction cost and rule authors must handle source variance in the query. The rule of thumb: high-volume scheduled detections over hot data want ingest-time mapping for core entities (user, host, process); exploratory hunts over varied and new sources want search-time flexibility. Hybrid is the production norm, and the split should be written down.`,
    },
    {
      h: 'Writing detections against the schema',
      md: `Author against the schema, not the source: key the rule on **process.name and host.id**, never on the native field names of one agent. A rule written this way is portable the day a second source arrives — the new source needs a mapping, not a rewrite. Portability is a test result, not a stylistic preference: the repo carries schema-compliant test events per source, and CI runs the rule against each corpus, proving it fires identically. The moment a rule quietly special-cases one source with a native field name, portability is dead and the rule has started its migration back into the per-source world the schema existed to end.`,
    },
    {
      h: 'Gaps, drift monitors and the pre-mapping estimate',
      md: `Sources that do not map — custom applications, odd appliances — get an explicit decision: **map it** (write the transforms to the schema), **isolate it** (dedicated rules on native fields, quarantined in the registry with a note), or **accept the gap** (documented blind spot, priced). Schema drift then becomes content: **null-rate monitors** on the ten most-consumed schema fields, watched per source — a sudden cliff means a new unmapped log type arrived, a transform broke, or a schema version renamed fields. And before any promise of detections on a new source, run the **effort estimate**: field inventory against the schema, the gap list, an hours figure, and the named detections it unlocks. The estimate is the deliverable that keeps promises and engineering in the same room.`,
    },
  ],
  tips: [
    'Monitor null rates on your ten most-consumed schema fields, per source — the sudden cliff is how you learn about an unmapped source before a rule silently no-ops.',
    'Estimate mapping effort from the field inventory gap before promising detections on a new source; the estimate is the deliverable that prevents the promise from becoming debt.',
    'Author against the schema and test against each source corpus; a portable rule is a test result on two sources, not a stylistic preference.',
  ],
  worked: {
    scenario: 'A second proxy product is rolling out to the branch offices and its logs arrive raw — unparsed, vendor-native field names, no schema mapping. Leadership has already promised the same web-detection coverage on the new proxy as on the old one. You own the mapping, the portable detection that proves it, and the honest effort estimate that should have come before the promise.',
    steps: [
      { action: 'Run the effort estimate before promising anything', detail: 'The field inventory: the new proxy emits 47 fields; 31 map cleanly to the web-proxy schema category (source, destination, url, user, bytes, action), 9 are semantic near-matches — its action vocabulary uses deny where the schema expects blocked, and its user field is populated only for authenticated traffic — and 7 have no schema home at all. The estimate: two days of transforms and lookups, one day for the vocabulary mapping with test events, and a documented gap list for the 7 orphans. The estimate lands in writing before the promise hardens into a date.' },
      { action: 'Write the ingest-side transforms and the vocabulary map', detail: 'The transforms alias vendor fields to schema names, and a lookup translates the action vocabulary — with the twist documented: each of the 9 near-match fields gains a test event asserting the translation, because action-vocabulary drift is exactly the silent logic change that turns detections into polite no-ops. The 7 orphan fields are recorded in the source registry entry as known-unmapped, so nobody later writes a rule that assumes they exist. Core entities map at ingest; two long-tail fields stay search-time by the documented hybrid split.' },
      { action: 'Write one portable detection that must run on both sources', detail: 'The proof is a rule the SOC already owns on the old proxy: an alert on rare-destination large uploads. Authored against the schema, the same rule text runs unchanged over the new source once the mapping lands. Corpus tests per source: the crafted events fire identically on both. The benign corpus then exposes one real semantic difference — the new proxy logs upstream fetches differently, so an inner dedup key changes — caught by the corpus, fixed in the rule, and re-tested on both sources before deployment. That is portability as a test result, not a claim.' },
      { action: 'Ship the null-rate monitor as the safety net', detail: 'A monitor watches the fraction of proxy events with null url or null user, per hour, per source. Baselines: 4 percent null-user on the old proxy (unauthenticated shared kiosks), 11 percent on the new one (it only authenticates explicit traffic) — a known semantic gap, not a fault, and the monitor watches deviation from each source own baseline so cliffs stand out from known gaps. Three weeks later it catches the first firmware change, which renamed two fields; the transform is patched from the alert, not from a queue mystery.' },
      { action: 'Close with the honest accounting', detail: 'The wrap-up states the tax paid: three engineer-days of mapping and tests, a measurable 6 percent parse CPU increase on the ingestion tier, 7 orphan fields documented as unmapped, and one rule edit caught by corpus tests. The leverage bought: eleven existing proxy detections ran on the new source with zero rule changes beyond that one dedup fix, and every future proxy rule is authored once. The registry carries both the cost and the leverage — the numbers that make the next estimate credible when a third proxy appears.' },
    ],
    verdict: 'The new proxy runs schema-mapped with one portable detection proven on both sources, a null-rate monitor that caught the first firmware drift within three weeks, and an accounting that names the tax (3 days, 6 percent parse CPU, 7 orphan fields) against the leverage (11 detections ported at zero marginal rule cost). Unknowns are documented rather than discovered: the unauthenticated-user gap means user-keyed rules run weaker on the new source, the action vocabulary is a lookup that must be re-verified each firmware, and the 7 orphan fields remain one decision away from either mapping or formal gap acceptance.',
  },
  mistakes: [
    'Promising detections on a new source before the field-inventory estimate. The gap list is the difference between a roadmap and an apology.',
    'Mapping at ingest without tests on the vocabulary translations — action and status words are where sources silently disagree, and rules no-op politely.',
    'Treating normalization as free. Parse CPU, lossy nulls and version churn are real costs; the honest comparison is total cost against the rules-times-sources alternative.',
  ],
  practice: {
    guided: 'Pick one source you ingest and list its ten most-consumed fields. For each, state whether it is mapped to your schema, mapped lossily, or unmapped — and what breaks in your rules if the null rate doubled tomorrow.',
    challenge: 'A team proposes onboarding a SaaS audit log with 12 fields: 5 have no schema home and one encodes user and action together in a single string. Write the effort estimate, the map-or-isolate decision per orphan field, and the null-rate monitor you would ship alongside the mapping.',
  },
  takeaway: 'Normalization is leverage with a tax: CIM, ECS and OTel buy one detection across many sources at the price of ingest parsing, lossy nulls where sources fall short, and version churn that re-tests consumers. Choose ingest-time mapping for hot scheduled content, search-time for hunts; author against the schema and prove portability with per-source corpora; monitor null rates so drift announces itself. Estimate mapping effort before promising coverage — the estimate is the deliverable that keeps leverage honest.',
}

// ----------------------------------------------------------
const DET_14: TrackLesson = {
  id: 'det-14', title: 'Rule performance and cost: efficient queries, indexing and the license meter', mins: 13,
  objectives: [
    'Account for the three meters of detection cost — search CPU, license ingestion and storage — and where each is spent.',
    'Apply query efficiency craft: indexed fields first, no leading wildcards, early projection, stats over joins, and tstats or summary accelerations.',
    'Compute scheduling cost with run-frequency math and overlap multipliers, and batch where the latency spec allows.',
    'Measure a rule actual cost with job inspectors and per-rule cost dashboards, before and after any optimization.',
    'Run the cost-driven review: data tiers, the quarterly kill-or-fix list, and hunting zombie searches that nobody owns.',
  ],
  sections: [
    {
      h: 'Three meters: CPU, license, storage',
      md: `Detection cost is metered three ways, and all three are yours. **Search CPU**: scheduled searches share a fixed concurrency budget — one slow rule delays every rule behind it, and afternoon peaks are where it shows. **License ingestion**: every byte every rule touches was licensed on the way in; a rule that rescans 90 days of hot data is re-spending the same license every hour. **Storage**: retention tiers cost money per terabyte per month, and over-retained unconsumed telemetry is spend without a consumer. A detection rule is a standing query against the whole estate, forever — which makes detection engineering a capacity engineering discipline, whether or not the job description says so.`,
    },
    {
      h: 'Query efficiency craft',
      md: `The craft is boring and decisive. **Filter on indexed fields first**: index, sourcetype, host and time before any field comparison, because those read metadata instead of events. **No leading wildcards**: a trailing wildcard like term* uses the index; a leading wildcard like star-term cannot, and forces a full scan of everything it touches. **Project early**: cut the row width with a fields or project before the aggregation, because wide rows cost at every later stage. **Prefer stats over joins**: joins are per-row matching with memory bills; the stats-group-then-lookup pattern usually expresses the same correlation cheaper. And **tstats and summary accelerations**: counting and aggregating from index metadata or precomputed summaries instead of raw events is the difference between seconds and minutes.`,
    },
    {
      h: 'Scheduling math and acceleration patterns',
      md: `Frequency is arithmetic. A 5-minute rule runs **288 times a day against 24 for an hourly rule — 12x** — and each run pays startup, scan and output. Overlap multiplies further: a 20-minute lookback on a 5-minute frequency scans roughly **four times** the data per unit time, because windows overlap three-deep. So frequency comes from the latency requirement in the spec, not from reflex: persistence cleanup survives hourly; only active-containment logic earns 5-minute scheduling. Then the acceleration patterns: a **summary index** — a fast recurring job that materializes a rollup many rules recompute — and **data-model acceleration** turn 200 rules re-deriving the same aggregation into 200 cheap lookups against one precomputation. The amortization math is the justification; the summary job becomes a dependency with its own health alert.`,
    },
    {
      h: 'Measuring a rule cost',
      md: `Never optimize what you have not measured. The **job inspector** gives you the truth per run: duration, events scanned, bytes scanned, and where time went — and the finding is almost always that the expensive part is before the first aggregation, not the clever logic you are proud of. **Resource counters and per-rule cost dashboards** turn one-off inspections into a ranked list: cost per rule per day, top consumers, trend over weeks. The optimization loop is A/B: same time window, old query versus new, diff the counters — and coverage equivalence proven with the rule corpora, because a rewrite that halves cost and silently halves recall is a regression wearing a trophy. Profile, rewrite, prove, publish.`,
    },
    {
      h: 'Tiers, kill-or-fix, and zombie searches',
      md: `**Data tiers** set the rules: hot, accelerated data feeds scheduled detections; cold data feeds hunts and audits — a rule scanning cold data belongs on a batch schedule or belongs rewritten against a summary. The **quarterly kill-or-fix list** is cost-driven review: the top 20 consumers each justify their cost with efficacy numbers or they get fixed, rescheduled or retired — the same evidence bar as any other lifecycle decision. The **MSSP or multi-tenant multiplier** makes all of it sharper: a per-tenant rule is cost times tenants, so per-tenant filtering and shared summaries are the multiplier you control. And **zombie searches**: scheduled jobs nobody owns, still burning compute — found by joining the schedule list against the registry; anything unregistered is a candidate, and anything unowned is a decision that has not been made yet.`,
    },
  ],
  tips: [
    'Read the job inspector before optimizing — the expensive part is almost always the scan before the first aggregation, not the logic you are proud of.',
    'Frequency is a spec decision with arithmetic attached: 12x for 5-minute scheduling, plus the overlap multiplier; batch where latency allows.',
    'Join the scheduler list against the registry quarterly — unregistered scheduled searches are the purest form of paying for nothing.',
  ],
  worked: {
    scenario: 'The platform team flags that scheduled detections now consume 70 percent of the search tier afternoon capacity and points at one rule in particular: an hourly correlation over authentication and process events whose job inspector shows 340 seconds and 1.9 GB scanned per run, joining two 30-day windows. You own profiling it, rewriting it, and proving same coverage at a fraction of the cost — with the before-and-after numbers in the PR.',
    steps: [
      { action: 'Profile before touching anything', detail: 'The job inspector tells the story: 91 percent of run time is spent before the first aggregation — the query pulls 30 days of two source types and only then filters on a non-indexed field for the correlation condition. Scanned: 1.9 GB per run, 24 runs per day, roughly 45 GB of licensed volume touched daily for one rule. The join itself is 6 percent. The diagnosis writes itself: the filter is late, the windows are oversized, and the join everyone suspected is nearly free — the expensive part is everything before it.' },
      { action: 'Rewrite with an early indexed filter', detail: 'The rule only ever cares about events from domain controllers, and the pre-filter field has an indexed extraction available. Moving the filter to the front and constraining index, sourcetype and host cuts scanned volume to 180 MB per run before anything else changes. The 30-day windows turn out to be decorative: the correlation logic needs 24 hours of process context, verified against the spec — the original author has left, but the spec survived in git. Window trimmed, scanned drops to 31 MB per run, and nothing about the logic has changed yet.' },
      { action: 'Replace the shared recomputation with a summary index', detail: 'The audit that follows finds the rule recomputes the same per-user authentication rollup that 14 sibling rules also recompute, every hour, independently. A 15-minute summary job now materializes that rollup once into a summary index, and the rule — plus the 13 siblings — read the precomputed result. The rule itself becomes a 4-second lookup-shaped search. Fleet effect: the summary job costs about 90 seconds per day of compute, and the 14 consumers drop from an aggregate 40 minutes per hour to under a minute. The summary job gets its own health alert, because a silent summary failure is now 14 rules no-op-ing at once.' },
      { action: 'Reschedule with honest latency math', detail: 'The hourly schedule was inherited, not chosen, and nothing in the spec requires sub-hour latency for a persistence-correlation rule — so hourly stays, at 4 seconds a run. But the review sweeps the family: one sibling ran every 5 minutes with a 20-minute lookback — a 4x overlap multiplier — with a containment SLA that tolerates 15 minutes. It moves to 15-minute frequency, cutting its cost by two thirds with a worst-case 10-minute latency regression, recorded in the change note with the SLA reference so the trade is auditable.' },
      { action: 'Prove same coverage, then publish the numbers', detail: 'Both corpora run against the old and new versions: identical fires on the known-bad set, identical silence on the benign set — coverage provably unchanged, not asserted. The PR description carries the table: 340 seconds to 4, 1.9 GB to 31 MB scanned per run, 45 GB to 0.8 GB of daily licensed touch, plus the fleet-level summary-index savings for the 14-rule family. The table becomes the template for the quarterly cost review: profile, rewrite, prove, publish — and the platform team gets its afternoon capacity back with evidence attached.' },
    ],
    verdict: 'Same coverage, a fraction of the cost: one rule went from 340 seconds and 1.9 GB per hourly run to 4 seconds and 31 MB, and the summary-index refactor removed the same recomputation from 13 sibling rules — afternoon capacity returns with efficacy proven by corpus equivalence rather than asserted. Unknowns are owned like the rest: the summary job is a new dependency whose silent failure would no-op all 14 consumers, so it carries its own health alert; the 10-minute latency relaxation on the rescheduled sibling is a dated, SLA-referenced decision reversible if containment requirements tighten; and the decorative-window finding is a reminder that inherited schedules and windows are assumptions, not requirements.',
  },
  mistakes: [
    'Optimizing where you assume the cost is instead of where the job inspector says it is — the join you are proud of rewriting is usually single-digit percent of the bill.',
    'Choosing run frequency by reflex. Five-minute scheduling is 12 times the hourly cost plus the overlap multiplier; latency requirements come from the spec, not from habit.',
    'Leaving zombie searches scheduled because nobody remembers owning them. Unregistered scheduled searches are the purest form of paying for nothing.',
  ],
  practice: {
    guided: 'Take your most expensive scheduled detection — the one the platform team complains about — and read its job inspector output: duration, events scanned, bytes scanned. Identify where time goes before the first aggregation; that late filter is usually the whole story.',
    challenge: 'A rule family of 8 detections each recomputes the same hourly per-host network rollup. Write the summary-index design: what the summary job materializes, how often, what the consumers read, what the health alert watches, and the before-and-after cost estimate for the family.',
  },
  takeaway: 'Detection cost is real and metered three ways — search CPU, licensed ingestion, storage — and the craft is boring and decisive: indexed fields first, no leading wildcards, early projection, stats over joins, summary accelerations for what many rules recompute, frequency chosen from latency needs with the overlap math included. Profile before optimizing, prove coverage with corpora after, publish the numbers — and run the quarterly kill-or-fix list so the zombies stop billing you.',
}

// ----------------------------------------------------------
const DET_15: TrackLesson = {
  id: 'det-15', title: 'Detection naming, metadata and ATT&CK tagging that scales', mins: 11,
  objectives: [
    'Design rule names as automation infrastructure: verb_noun patterns that metrics, dedup logic and tooling can parse reliably.',
    'Define the required metadata set for every rule: author, references, confidence, evidence-calibrated severity, and created and updated dates.',
    'Apply ATT&CK tagging with technique-versus-sub-technique precision, tagging what the logic detects rather than the campaign it came from.',
    'Manage stable rule identifiers: Sigma-style UUIDs, backend rule ids, and the mapping table that keeps them aligned across systems.',
    'Operate the registry as the single source of truth and power program metrics: coverage by tactic, precision trends and deprecation trails.',
  ],
  sections: [
    {
      h: 'Naming is automation infrastructure',
      md: `Compare **attempt_credential_dumping** with **Random6** and ask what each supports downstream. Consistent verb_noun names make **metrics** aggregable — rule counts per behavior family, precision by family, not by spelling. They make **dedup** reliable, because alert keys derive from stable names. They make **automation** possible: routing rules, SOAR playbooks and reporting all key on the name string. Inconsistent names fragment all three — three spellings become three families in every metric, dedup fails silently, and automation matches free text or nothing. The convention itself is small — lowercase verb_noun with a bounded modifier set like attempt_ or success_ — but renames are **migrations with an alias table**, never edits, because everything downstream matches on the old strings.`,
    },
    {
      h: 'Required metadata for every rule',
      md: `The minimum set, none of it optional: **author** — a person or team that can be asked a question, never a vendor string; **references** — the technique note, the report, the ticket that explains why the rule exists; **confidence** — how strong the logic is; **severity calibrated to evidence strength** — severity is what the alert claims about the world, and an estate where everything is critical has taught its analysts to ignore the field, which is the most expensive habit a SOC builds; **created and updated** dates; **status** — test, stable, deprecated. And the **false_positive field as living documentation**: every tuning decision updates it — carve-outs with rationale, tickets and review dates — so the next engineer reads why the rule is shaped the way it is instead of rediscovering it in the queue.`,
    },
    {
      h: 'ATT&CK tagging done right',
      md: `Tag what the logic detects, not where the idea came from. A rule that watches Word spawning PowerShell is a scripted-execution detection — tag the execution sub-technique — not a phishing detection because the campaign that inspired it arrived by email. Campaign-derived tags poison the coverage map: the map inherits every dishonest tag, and leadership plans against fiction. Precision goes down to sub-technique where the logic supports it, with the parent technique as documented fallback when it does not. The test for every tag: can you defend it from the rule logic alone, with the report closed? If the defense needs the campaign narrative, the tag is provenance, not coverage — and provenance belongs in references.`,
    },
    {
      h: 'UUIDs, stable ids and the mapping table',
      md: `The Sigma **uuid** exists to survive renames: it is the tracking key that stays constant while names, owners and backends change. Backend rule ids — saved-search names, Sentinel rule ids, Suricata sids — are per-system and per-format, so the bridge is a **mapping table** tying uuid to every backend id, checked into the repo and verified by CI: an export that drops or regenerates an id fails the build. The failure this prevents is silent history loss — migrate a rule between systems with a regenerated id and its alert history, precision trend and incident contributions orphan overnight. The uuid is authored once, at creation; regenerating it later is how the worked case lost 40 rules of history the first time, and CI is how it never happens again.`,
    },
    {
      h: 'The registry and the metrics it powers',
      md: `The registry is the single source of truth for **what exists, where it runs, who owns it, its status and its last review** — the searchable index of the whole content estate, which is why the audit and the on-call engineer get the same answer from the same place. On top of that index, metadata becomes metrics: **coverage by tactic over time** from the ATT&CK tags; **precision and FP-rate trends** per rule and per family from triage outcomes; **incident contribution** — which rules fired on confirmed cases; **MTTD contribution**. Deprecation is navigable by design: deprecated rules carry deprecation tags and **successor links**, so coverage continuity is verifiable across rule death. The one metric the registry exists to retire is rule count — coverage delta and precision trend are the numbers that mean anything.`,
    },
  ],
  tips: [
    'Treat severity as an evidence-strength claim, not a volume knob — the estate where everything is critical has taught its analysts to ignore the field.',
    'Never regenerate rule identifiers on export or migration; the uuid and its backend-id mapping table are the only reason history survives a rename.',
    'Tag ATT&CK from the rule logic, not the campaign that inspired it — a coverage map inherits every dishonest tag and quietly stops being a map.',
  ],
  worked: {
    scenario: 'You inherit a detection estate from three predecessors and an MSSP: 400 rules whose names mix vendor defaults, auto-generated strings and three house styles; metadata present on perhaps a fifth of them; ATT&CK tags applied by campaign on some and absent on the rest; and a leadership ask for a coverage-by-tactic report within the quarter. You own the cleanup without losing tracking history.',
    steps: [
      { action: 'Inventory and classify before changing anything', detail: 'The registry import pulls every rule from three systems into one table and classifies the 400: 212 vendor-feed rules untouched since import, 118 house rules across three naming styles, and 70 with auto-generated or console-default names. The metadata audit finds 88 with authors, 61 with references, and 40 with ATT&CK tags — of which 17 are campaign tags that do not match what the rule logic detects. This inventory becomes the baseline document; nothing gets renamed until it exists, because renames without a baseline are just new chaos with a date stamp.' },
      { action: 'Design the naming migration with an alias table', detail: 'The convention: lowercase verb_noun with a bounded modifier set (attempt_, success_, post_), documented with examples and a short review of what each modifier asserts. The migration renames in priority order — rules that fired on real incidents first, then active rules, then dormant ones. Every rename writes an alias-table row mapping old name to new, and the alert pipeline matches on both during a 90-day transition, because dashboards, SOAR playbooks and analyst habits all key on the old strings and break silently otherwise.' },
      { action: 'Backfill metadata in priority order, not alphabetically', detail: 'Backfill sequence: owners first — every rule gets a person or a team, and the 212 vendor rules get triaged into explicit own-or-retire decisions rather than blanket ownership. Then references and ATT&CK tags re-derived from rule logic for the active population, with the 17 campaign tags corrected to what the logic detects. Then severity recalibration for the critical-severity rules the audit found carrying weak evidence. The false_positive field is populated from the last 90 days of triage notes — living documentation reconstructed from queue history instead of folklore.' },
      { action: 'Fix the identifier problem before it compounds', detail: 'The export history shows regenerated ids on two of the three systems — 40 rules whose tracking history is already orphaned, unrecoverably. Going forward: every rule gets a uuid at authoring time, the mapping table ties uuid to saved-search name, Sentinel rule id and Suricata sid, and CI fails any export that drops or regenerates an id. The 40 existing orphans are documented as a one-time loss with the migration dates, rather than being quietly re-orphaned on the next platform move.' },
      { action: 'Produce the leadership report from the registry, not from memory', detail: 'The coverage-by-tactic report comes from the tag data: honest cells, including the 17 campaign-tag rules re-tagged to what they actually detect — which moves three techniques from covered back to supported-but-undetected on the map. That regression is reported openly, with the reasoning: the old map over-claimed. The report pairs coverage delta with precision trend and incident contribution, regenerates from the registry in minutes — and the actual deliverable is the registry that makes it a query, not a memory exercise.' },
    ],
    verdict: 'The estate is navigable a quarter later: 400 rules inventoried and classified, names migrated through an alias table without breaking a single dashboard or playbook, metadata backfilled in efficacy-priority order with owners on everything including explicit own-or-retire decisions on the vendor feed, identifier generation stabilized under CI, and a coverage report that is a query against the registry rather than an archaeology project. Unknowns stay visible: the coverage map regressed three cells when campaign tags were corrected — an honest loss, reported upward with the reasoning — and the 40 history-orphaned rules represent permanent tracking loss that better identifier discipline prevents going forward, not retroactively.',
  },
  mistakes: [
    'Renaming rules without an alias table — dashboards, dedup keys and playbooks that match on names break silently, and the breakage surfaces months later as missing metrics.',
    'Tagging ATT&CK from campaign attribution instead of rule logic. The coverage map inherits every dishonest tag, and leadership plans against fiction.',
    'Setting severity by instinct or volume pressure. Severity calibrated above evidence strength trains the queue to ignore it — the most expensive habit a SOC builds.',
  ],
  practice: {
    guided: 'Audit ten rules you own against the metadata set: author, references, confidence, severity versus evidence strength, created and updated dates, false_positive content, and an ATT&CK tag derivable from the logic alone. Count how many pass fully — that number is your registry health.',
    challenge: 'Design the naming convention and alias-table migration for a 60-rule estate you inherited with mixed names: the verb set, the modifier policy, the rename order, the transition window, and the CI check that keeps old and new names aligned until the migration closes.',
  },
  takeaway: 'Names, metadata and tags are infrastructure, not decoration: verb_noun names make metrics, dedup and automation possible; the metadata set — author, references, evidence-calibrated severity, dates, living FP notes — is what makes 400 rules governable; ATT&CK tags derived from logic keep the coverage map honest; uuids and the mapping table keep history alive across systems; and the registry turns all of it into reports that regenerate in minutes. Rename through alias tables, tag what the logic detects, and treat rule count as the vanity metric it is.',
}

// ----------------------------------------------------------
const DET_16: TrackLesson = {
  id: 'det-16', title: 'Rule lifecycle governance: versioning, deprecation and the content registry', mins: 13,
  objectives: [
    'Run content through a product lifecycle: draft, test, deploy, monitor, tune or retire — with an artifact at every stage.',
    'Enforce versioning discipline in git: PR review for detections, semantic bumps, and changelog entries that state what changed and why.',
    'Operate the content registry as the searchable index of what exists, where it runs, who owns it, and when it was last reviewed.',
    'Manage high-volume change safely: canary rules, staged rollout percentages, and instant-rollback criteria written before deployment.',
    'Retire rules with evidence and run the program metrics that prove value: incident contribution, FP-rate trend and coverage delta.',
  ],
  sections: [
    {
      h: 'Content is a product with a lifecycle',
      md: `Every rule moves through **draft, test, deploy, monitor, tune or retire**, and every stage transition has criteria and produces an artifact: the spec, the corpus test report, the review record, the staging numbers, the efficacy snapshot, the tuning changelog, the retirement memo. Governance is what makes this true for the portfolio, not just the one rule you are proud of: the same gates at 500 rules as at 5, enforced by process and tooling rather than memory. The registry records the stage; git holds the content; CI holds the tests. Teams that skip gates at scale do not save time — they move the cost into the alert queue, the on-call rotation and the audit room, where it compounds with interest.`,
    },
    {
      h: 'Versioning in git',
      md: `Detections live in git and change through PRs, reviewed like code — because they are code. The reviewer checks logic, tests and metadata together; a PR that changes logic without touching tests is a flag, not a formality. **Semantic bumps** keep history readable: patch for metadata and tuning tweaks, minor for logic additions like a new selection, major for behavior changes — a new threshold or pattern is a different rule wearing a familiar name, and the version says so. **Changelog discipline**: every merged PR answers what changed, why, and the expected effect on fire rate. The point of all of it is the revert: one click, tested, safe — which is the property that makes every later stage of governance possible.`,
    },
    {
      h: 'The content registry',
      md: `The registry is the searchable index of the estate: for every rule — **what exists** (uuid, name), **where it runs** (system, environment, tenant), **who owns it**, **status** (draft, test, stable, deprecated), **last-reviewed**, and the efficacy snapshot. Git is the source of content and history; the registry is the index of operational state, and the two never diverge because **CI syncs the registry on every merge** — a hand-maintained registry is stale within one sprint and fictional within a quarter. The registry answers the on-call engineer at 03:00 (who owns the rule that just melted the queue) and the auditor at 09:00 (who changed what, when, with what approval) from the same place, which is the entire point.`,
    },
    {
      h: 'Change management at volume',
      md: `A 200-rule tuning push cannot big-bang: the blast radius is unreviewable in flight. The pattern is **canary rules first** — the five most representative changes, watched closely; then **staged rollout percentages** — 10 percent of entities or tenants, then 50, then all, with metrics checked at each stage; and **instant-rollback criteria written before deployment**: fire rate doubles, precision collapses, runtime errors — each with a number and a person empowered to pull the lever without a meeting. Freeze windows exist and so does the exception path, because incident-response content cannot wait for Thursday change review — but the exception is logged and backfilled through the same gates. Rollback decided during an incident is rollback decided badly; the writing happens first.`,
    },
    {
      h: 'Deprecation discipline, ownership and audit',
      md: `Rules die for four reasons: **superseded** (a better rule covers the behavior), **telemetry gone** (the source was decommissioned), **threat extinct** (the family is gone), **efficacy zero** (precision collapsed with no tuning path). Retirement runs on evidence, per rule: the memo carries fire history, precision trend, the death reason and the successor link. Sign-off comes from the owner and the SOC lead; then a **staged disable** — 30 days disabled-but-observable, with would-have-fired counting where telemetry allows — before archive: rule, tests and memo to the archive branch, restorable in minutes, searchable forever. Ownership makes any of this real: rules need owners like services, the on-call escalates to the owner, and the review cadence (quarterly for active rules at minimum) is what catches the zombies before they multiply.`,
    },
    {
      h: 'Program metrics that prove value',
      md: `The program is proven by outcomes, not inventory. **Detections contributing to confirmed incidents** — which rules fired on real cases, from case records joined to rule ids. **FP-rate trend** — is precision improving, per rule and per family. **Coverage delta** — how the ATT&CK map moved this quarter, including the cells that regressed when rules retired or tags were corrected, because a report that hides losses stops being trusted. Alongside them, the cost numbers from the performance review and the registry-health numbers — review age, ownership gaps. Rule count in either direction is the vanity metric; the quarterly program report is coverage delta, precision trend, incident contribution, retirement list and cost trend — the story leadership can actually act on.`,
    },
  ],
  tips: [
    'Write the rollback criteria and the empowered puller into every staged rollout ticket before deployment — rollback decided during an incident is rollback decided badly.',
    'Auto-sync the registry from git on merge; a hand-maintained registry is stale within one sprint and fictional within a quarter.',
    'Disable before you delete, and keep the archive trail — the retired rule you can still read is the one you can resurrect when the threat comes back.',
  ],
  worked: {
    scenario: 'The quarterly content review produces an uncomfortable finding: 60 of the 480 registered rules have fired nothing in six months, a third of them reference telemetry sources that were decommissioned in a data-platform migration, and their owners have mostly left or changed teams. You own the deprecation workflow — evidence, sign-off, staged disable, archive — and the program report that turns the cleanup into a governed outcome rather than a quiet purge.',
    steps: [
      { action: 'Assemble the evidence per rule, not as a batch', detail: 'Each of the 60 gets a one-page evidence card from the registry and the SIEM: fire history (zero alerts in 180 days for 44 of them; 16 fired twice in a year, all benign), last-reviewed date (median 14 months), owner status (21 departed, 11 team-changed, 28 current), telemetry status (22 reference decommissioned sources and are verifiably no-ops), and efficacy history (three fired on confirmed incidents in a prior year — evidence those deserve a second look, not a quiet kill). Batch verdicts are how good rules die; per-rule evidence is the difference between governance and purge.' },
      { action: 'Classify the deaths and route each class differently', detail: 'Four classes emerge: telemetry-gone (22 — the platform migration removed their sources, so death is a fact and the memo documents the decommission dates), superseded (9 — a better rule covers the behavior, and each gets a successor link so coverage continuity is provable), extinct-or-low-value (17 — commodity families that no longer appear, plus rules whose precision collapsed years ago), and review-required (12 — including the three with prior incident history; these go back for retest, not onto the kill list). Classification turns a scary list into four boring workflows with different endpoints.' },
      { action: 'Collect sign-off with the evidence attached', detail: 'The deprecation memo per rule carries the evidence card, the class, the successor link where one exists, and the rollback condition: if the telemetry returns or the threat resurges, the archived rule is restorable. Owner sign-off is tracked per rule, with departed-owner rules routing to the owning team lead, and the SOC lead signs the batch. Two rules get challenged in review: one turns out to be a documented compliance control — kept, re-owned and marked audit-required — and one had a broken schedule that explained its silence: fixed rather than killed, and it fires again, now earning its compute.' },
      { action: 'Stage the disable and watch for regressions', detail: 'The 46 approved retirements disable on a Tuesday, not a Friday, into a 30-day disabled-but-observable window: the registry marks them disabled, the pipeline records would-have-fired counts for the 24 whose telemetry still exists, and the on-call rotation gets a one-line heads-up. On day 9 a would-have-fired spike appears on a sharepoint-administration rule — the pre-written rollback criterion triggers, the rule is re-enabled pending investigation, and it becomes the worked example of why the observable window exists rather than an argument against the cleanup.' },
      { action: 'Archive with the trail, then report the program honestly', detail: 'After the window closes, each retired rule moves to the archive branch in git with its tests, memo and evidence card, tagged with the deprecation date — restorable in minutes, searchable forever. The quarterly program report states: 480 rules reviewed, 46 retired with evidence, one rollback that validated the process, 12 sent for retest, two rescues (a compliance control and a broken schedule), and the coverage delta — three techniques moved to supported-but-undetected where no successor exists, reported rather than hidden, next to the precision trend improving as analyst hours leave the zombie queue.' },
    ],
    verdict: 'The cleanup is governance, not a purge: 60 zombie candidates became 46 evidence-backed retirements across four classes, 12 restests, one compliance-control rescue and one broken-schedule rescue — executed with per-rule evidence cards, sign-off, a 30-day observable disable window that caught one would-have-fired regression on day 9, and an archive trail that makes every death reversible. The program report pairs the retirement count with the honest coverage regression — three techniques newly unsupported — because a report that hides losses stops being trusted. Unknowns remain: the 12 retests may resurrect rules, the would-have-fired counter only exists for rules whose telemetry survived, and the review-required class will shrink or grow with the next quarterly pass.',
  },
  mistakes: [
    'Batch-deprecating rules on silence alone. Zero alerts can mean a dead threat, dead telemetry, a dead schedule or a dead parser — only one of those is a safe death.',
    'Deleting instead of disabling. The 30-day observable window and the archive branch are what separate retirement from amputation.',
    'Reporting rule count and retirements without the coverage delta. Killing rules moves the coverage map backward, and hiding that regression trades credibility for tidiness.',
  ],
  practice: {
    guided: 'Build the evidence card for one silent rule in your estate: fire history, last-reviewed date, owner status, telemetry status, efficacy history. Classify its death route — telemetry-gone, superseded, extinct or review-required — and write the rollback condition that would restore it.',
    challenge: 'Design your own quarterly content review as a registry query: the criteria that flag a rule for review (silence window, review age, owner status), the four death classes, the sign-off chain, the disable window length, and the rollback trigger. Then write the five lines of the program report a director would actually read.',
  },
  takeaway: 'Governance is what makes 500 rules a program instead of a pile: git versioning with PR review and semantic bumps, a registry auto-synced from merge events, staged rollouts with pre-written rollback criteria, and deprecation that runs on per-rule evidence with sign-off, an observable disable window and a reversible archive. Report the program with incident contribution, precision trend and coverage delta — including the regressions — because the number that matters was never how many rules you have, but what they provably catch.',
}

// ----------------------------------------------------------
/** Insertion blocks: where each new lesson splices into the DET-401 order. */
export const DETX_EXPANSION: LessonInsertion[] = [
  { after: 'det-02', lessons: [DET_09, DET_10] },
  { after: 'det-04', lessons: [DET_11, DET_12, DET_13, DET_14] },
  { after: 'det-08', lessons: [DET_15, DET_16] },
]
