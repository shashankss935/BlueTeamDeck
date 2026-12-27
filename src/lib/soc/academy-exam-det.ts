// ============================================================
// CyberRange SOC — Certification exam · DET-401
// Detection Engineering & Threat Content — 100 knowledge questions + 10
// investigation cases (v72) drawn from the actual curriculum:
// lifecycle, telemetry, SPL/KQL authoring, ETW and eBPF
// internals, Sigma, detection-as-code, network content,
// design patterns, normalization, performance and cost, YARA,
// efficacy testing, tuning, intel-driven content, naming and
// ATT&CK tagging, lifecycle governance, AI-era detections.
// ============================================================
import type { ExamQuestion, SocExam } from './academy-types'
import { balanceExam } from './exam-balance'
import { INV_DET } from './academy-exam-investigations'

const QUESTIONS: ExamQuestion[] = [
  // ---- lifecycle (6) ----
  {
    topic: 'Detection Lifecycle',
    q: 'A team treats SIEM alerts as ad-hoc scripts tuned only after noisy pages. Which reframe defines a mature detection lifecycle?',
    options: [
      'Rules are lightweight query snippets optimized mainly for sub-second execution across hot search tiers',
      'Rules are managed products carrying owners, versions, tests, telemetry contracts, and retirement criteria',
      'Rules are static compliance artifacts audited annually to prove logging coverage for external assessors',
      'Rules are ephemeral hunt queries promoted straight into paging queues whenever an incident closes',
    ],
    answer: 1,
    explain: 'Treating detections as products enforces specs, peer review, regression tests, registry ownership, and retirement memos. Skipping lifecycle stages pushes unpaid engineering debt straight into the alert queue.',
  },
  {
    topic: 'Detection Lifecycle',
    q: 'During peer review of a new detection spec, the expected false-positive column is blank. What does that gap indicate?',
    options: [
      'The author has not finished reasoning through benign behaviors that match the proposed detection logic',
      'The rule relies on strong enough indicators that no benign activity will ever satisfy its predicate',
      'The telemetry source lacks sufficient enrichment fields to distinguish normal admin tools from attacks',
      'The peer-review checklist was skipped before moving the query into its scheduled shadow-mode run',
    ],
    answer: 0,
    explain: 'Enumerating expected false positives tests whether the author understands the logic. Unlisted benign twins surface immediately once the rule meets production volume.',
  },
  {
    topic: 'Detection Lifecycle',
    q: 'A detection passes unit tests against lab samples on Tuesday. Why should it still run in shadow mode for a full measured week?',
    options: [
      'To satisfy formal change-advisory freeze windows while the platform team snapshots index mappings',
      'To allow SIEM indexers and correlation caches to warm up before scheduled searches hit production',
      'To measure benign volume across weekly cycles like Sunday batch jobs, patch runs, and month-end tasks',
      'To give L1 analysts seven days of silent exposure so they memorize the alert title before paging begins',
    ],
    answer: 2,
    explain: 'A single weekday misses periodic admin jobs, backups, and billing tasks. Shadow staging exposes the true benign trigger rate before analysts absorb the queue cost.',
  },
  {
    topic: 'Detection Lifecycle',
    q: 'A production rule has delivered zero true positives for three quarters, burns analyst triage hours weekly, and has no viable tuning path. Best action?',
    options: [
      'Retain it active in the paging queue so the ATT&CK coverage matrix still displays a green cell',
      'Drop its alert severity to informational while keeping full scheduled execution against hot storage',
      'Reassign ownership to another shift so fresh reviewers attempt additional regex exclusions next sprint',
      'Disable it with a documented retirement memo naming the rationale and any compensating coverage path',
    ],
    answer: 3,
    explain: 'Zero-precision rules without a tuning path tax every shift while producing alert fatigue. Formal retirement preserves the historical coverage decision without leaving noisy dead weight armed.',
  },
  {
    topic: 'Detection Lifecycle',
    q: 'Before a quarterly budget review, a director asks how detection engineering improved outcomes. Which metric pair best answers?',
    options: [
      'Total rules authored during the quarter and total pull requests merged into the content repository',
      'Validated coverage gained per analyst-hour and recurring false-positive triage hours removed from queues',
      'Daily SIEM license utilization percentage and total compressed terabytes retained inside hot tiers',
      'Gross weekly alert volume generated across every enabled correlation rule regardless of disposition',
    ],
    answer: 1,
    explain: 'Rule counts and ingest volume measure effort and cost, not risk reduction. Coverage gained per analyst-hour and FP hours removed express defensive output in budget-relevant terms.',
  },
  {
    topic: 'Detection Lifecycle',
    q: 'Which deliverable is the primary output of the peer-review stage before a detection advances to shadow deployment?',
    options: [
      'Recorded review notes capturing field assumptions, modifier traps, performance risks, and logic flaws',
      'A signed canary test report proving synthetic production events triggered downstream paging workflows',
      'A quarterly efficacy baseline detailing historical true-positive rates and mean analyst triage speed',
      'A formal retirement memo documenting deprecated rule identifiers and remaining residual threat gaps',
    ],
    answer: 0,
    explain: 'Each lifecycle stage yields a concrete artifact. Peer review produces written notes that catch bad field assumptions, operator bugs, and costly joins before deployment.',
  },

  // ---- telemetry (6) ----
  {
    topic: 'Telemetry & Coverage',
    q: 'A rule inspects process command lines, but the Linux server fleet ships presence-only exec events without arguments. What occurs on those hosts?',
    options: [
      'The SIEM automatically rejects the rule at compile time and opens a pipeline-error incident ticket',
      'The backend silently upgrades the remote endpoint agent policy to begin shipping full command strings',
      'The rule degrades into a silent no-op on those servers unless registry metadata tracks logging levels',
      'The rule fires continuously on every server process start whenever the command-line field returns null',
    ],
    answer: 2,
    explain: 'Missing enrichment produces silence rather than a runtime error. Recording each rule’s required logging level in the registry exposes partial-estate blind spots before an incident.',
  },
  {
    topic: 'Telemetry & Coverage',
    q: 'Reviewing an ATT&CK coverage matrix, which zone yields the lowest-cost new detections because no telemetry procurement is needed?',
    options: [
      'Telemetry-blind cells where no endpoint, network, or cloud sensor currently captures the behavior',
      'Supported-but-undetected cells where relevant events already arrive in storage with no active rule',
      'Already-covered cells where existing scheduled rules fire reliably against validated atomic tests',
      'Deprecated cells referencing legacy technique IDs removed during recent framework restructurings',
    ],
    answer: 1,
    explain: 'Supported-but-undetected cells require authoring work only, with zero agent rollout or ingest expansion. Telemetry-blind cells require priced data-source requirements first.',
  },
  {
    topic: 'Telemetry & Coverage',
    q: 'During incident triage, an authentication-then-execution correlation rule appears to fire backwards in time. Which data-quality defect explains this?',
    options: [
      'Duplicate log forwarding caused the same raw event payload to be indexed twice inside one shard',
      'Over-extended retention windows forced hot-tier lookups to merge archived partitions out of order',
      'Aggressive field truncation stripped trailing milliseconds from the event payload string at ingest',
      'Clock skew between the identity provider and endpoint sensors distorted cross-source timestamps',
    ],
    answer: 3,
    explain: 'Unsynchronized clocks corrupt sequence correlations and timeline reconstruction. Treat NTP/time-sync accuracy as a pipeline SLO alongside schema checks and drop monitoring.',
  },
  {
    topic: 'Telemetry & Coverage',
    q: 'Which phrasing turns a vague logging request into an actionable, priceable data-source requirement for the platform team?',
    options: [
      'Enable full verbose telemetry across every production endpoint immediately to achieve total visibility',
      'Source, specific events and fields, retention target, estimated GB/day, and the rules it unlocks',
      'A vendor datasheet quote showing competitor ingest compression ratios across similar enterprise fleets',
      'A bare ATT&CK tactic tag copied from an industry threat report without naming fields or expected volume',
    ],
    answer: 1,
    explain: 'Platform teams need concrete scope to price cost against return. Naming the source, fields, retention, expected volume, and unlocked detections turns a wish list into a decision.',
  },
  {
    topic: 'Telemetry & Coverage',
    q: 'Why do mature detection-engineering teams treat ingestion-volume-by-source drop alerts as first-class detections?',
    options: [
      'They replace scheduled atomic emulation exercises by guaranteeing every rule logic branch still matches',
      'They measure per-rule alert precision automatically without requiring analyst verdict feedback loops',
      'They catch silent outages, dead agents, and broken parsers that masquerade as quiet threat activity',
      'They automatically tune noisy false-positive thresholds whenever weekly business log volume spikes',
    ],
    answer: 2,
    explain: 'A silent collector looks identical to an absence of attackers. Source-volume monitors catch dead agents, expired tokens, and broken forwarders before blind spots linger.',
  },
  {
    topic: 'Telemetry & Coverage',
    q: 'Stakeholders ask whether the SOC can detect DNS tunneling, but the estate collects zero DNS query or resolver logs. What is the honest map entry?',
    options: [
      'Mark it as a telemetry-blind zone-one gap backed by a priced data-source requirement, not a rule ticket',
      'Assign it a low-priority detection ticket so engineers author a placeholder regex against proxy traffic',
      'Tag it partially covered based on the assumption that endpoint antivirus handles malicious domains',
      'Record it as adequate coverage pending the next annual external penetration-testing engagement cycle',
    ],
    answer: 0,
    explain: 'No DNS logs means no DNS-tunneling detection regardless of query cleverness. Honest coverage maps turn unobservable behaviors into costed telemetry requirements.',
  },

  // ---- Sigma (7) ----
  {
    topic: 'Sigma & Rule Authoring',
    q: 'A Sigma rule is renamed, tuned twice, and migrated from Splunk to Microsoft Sentinel. Which role does its YAML `id` UUID serve?',
    options: [
      'It stores a cryptographic digest of the YAML body so CI detects any formatting change automatically',
      'It acts as a stable tracking key across renames, tuning edits, and backend migrations in the registry',
      'It encodes the rule’s baseline alert severity integer consumed directly by SOAR paging policies',
      'It mirrors the target SIEM’s internal database row identifier created during the first deployment',
    ],
    answer: 1,
    explain: 'Rule filenames, titles, and compiled queries evolve over time. The permanent UUID remains the registry join key across version control, metrics, and platform migrations.',
  },
  {
    topic: 'Sigma & Rule Authoring',
    q: 'During review of a Windows process-creation Sigma rule, you spot `Image|contains: cmd`. Why is that selector a logic bug?',
    options: [
      'The `contains` modifier forces strict case sensitivity, so uppercase `CMD.EXE` bypasses the rule',
      'The `contains` modifier is unsupported on the `Image` field across standard Sigma compiler backends',
      'Unanchored substring matching hits benign binaries like `runcmd.exe`; `|endswith` anchors the path',
      'Sigma requires `|windash` whenever matching executable names containing fewer than four characters',
    ],
    answer: 2,
    explain: 'Substring matching triggers on unrelated binaries and paths containing `cmd`. Anchoring with `|endswith: "\\cmd.exe"` and pairing context facets sharpens precision.',
  },
  {
    topic: 'Sigma & Rule Authoring',
    q: 'A Sigma rule defines `sel_trigger` and `sel_context` blocks. Which `condition` requires both facets on the same matching event?',
    options: [
      'Use `sel_trigger or sel_context` so either standalone indicator triggers downstream analyst triage',
      'Use `1 of sel_*` so the backend selects whichever single selection block matches fastest at runtime',
      'Use `2 of them` across all defined filter blocks so unrelated exclusions satisfy the match count',
      'Use `sel_trigger and sel_context` so the event must satisfy both trigger and context constraints',
    ],
    answer: 3,
    explain: 'Behavioral detections pair a trigger with context using logical `and`. `or` and `1 of sel_*` model alternative indicators, which widen noise when context is mandatory.',
  },
  {
    topic: 'Sigma & Rule Authoring',
    q: 'An engineer wants to express a 30-day per-user rarity baseline and cross-event sequence directly in core Sigma YAML. What is the limit?',
    options: [
      'Core Sigma YAML cannot express stateful cross-event joins, rolling baselines, or thresholds portably',
      'Core Sigma YAML lacks support for case-insensitive wildcards or multi-value list matching on strings',
      'Core Sigma YAML forbids declaring more than two separate selection dictionaries inside one rule file',
      'Core Sigma YAML rejects regular expressions even when the backend supports the `|re` type modifier',
    ],
    answer: 0,
    explain: 'Core Sigma rules match single events statelessly. Aggregations, sequences, and per-entity baselines require native SIEM queries or Sigma correlation rules with explicit backend support.',
  },
  {
    topic: 'Sigma & Rule Authoring',
    q: 'A team publishes Sigma YAML rules claiming full portability across Splunk and Elastic. Where does portability actually get proven?',
    options: [
      'Inside the YAML header metadata block by listing multiple ATT&CK tactic and technique tag values',
      'Inside the backend processing pipelines, proven by conversion diffs and schema-mapped test events',
      'Inside the rule UUID generator so duplicate rule titles cannot collide during repository imports',
      'Inside the rule description prose documenting which endpoint agents usually collect the event type',
    ],
    answer: 1,
    explain: 'Field translations, logsource bindings, and case rules live in Sigma processing pipelines. True portability is verified by inspecting compiled queries and running test fixtures.',
  },
  {
    topic: 'Sigma & Rule Authoring',
    q: 'A Sigma pull request attaches three positive attack samples that trigger the alert. What is missing for a complete rule test set?',
    options: [
      'A production console screenshot demonstrating the alert title renders properly in dark-mode queues',
      'A vendor marketing sample confirming the rule matches at least one default synthetic demo payload',
      'Negative benign events from the FP list—including near-miss tokenizer traps—that must not trigger',
      'An encrypted copy of raw packet captures covering the entire corporate VLAN during business hours',
    ],
    answer: 2,
    explain: 'Positives prove the rule fires; negatives prove it stays silent on documented benign twins. Missing negative fixtures let substring and tokenizer traps slip into production.',
  },
  {
    topic: 'Sigma & Rule Authoring',
    q: 'A rule checks encoded PowerShell commands using `CommandLine|base64offset|contains`. What does `|base64offset` generate?',
    options: [
      'It computes a SHA-256 hash of the decoded value so analysts avoid storing raw command strings in git',
      'It generates three Base64 alignment shifts (0, 1, and 2 bytes) so embedded substrings match reliably',
      'It instructs the SIEM engine to Base64-decode every incoming command-line field before query execution',
      'It converts ASCII characters into three separate Unicode UTF-8, UTF-16LE, and UTF-32 query patterns',
    ],
    answer: 1,
    explain: 'In Base64, a substring shifts across three byte alignments modulo 3. `|base64offset` emits those three static middle variants; UTF-16LE encoding requires pairing `|utf16le` or `|wide`.',
  },

  // ---- detection-as-code (5) ----
  {
    topic: 'Detection-as-Code',
    q: 'Before migrating to detection-as-code, a team exports 340 legacy console-managed SIEM rules. What is the typical finding from that triage?',
    options: [
      'Nearly all rules carry complete owners, documented FP lists, and automated regression test fixtures',
      'Zero rules reference retired log sources because SIEM consoles automatically prune dead content nightly',
      'Dozens of duplicates, broken dead-source rules, and ownerless alerts reflecting unmanaged console drift',
      'Consistent naming conventions across teams with identical severity calibrations on every active rule',
    ],
    answer: 2,
    explain: 'Console-only management produces duplicate logic, stale references to retired sources, and ownerless alerts. Export-first triage clears debt before committing rules to git.',
  },
  {
    topic: 'Detection-as-Code',
    q: 'In a detection-as-code CI pipeline, every pull request executes positive and negative fixtures. What defines a negative event test?',
    options: [
      'A known-benign event from the rule’s FP specification that the compiled detection must fail to match',
      'A corrupted JSON log record verifying the parser drops malformed telemetry without crashing indexers',
      'A synthetic ten-times volume spike verifying scheduled search concurrency stays under compute quotas',
      'A deliberately inverted attack payload confirming the alert flips severity from high down to critical',
    ],
    answer: 0,
    explain: 'Negative events turn the spec’s benign-twin assumptions into executable regression checks. Any edit that breaks an exclusion or widens matching fails CI before deployment.',
  },
  {
    topic: 'Detection-as-Code',
    q: 'Scheduled synthetic canary events replay a known technique every six hours, and suddenly stop producing alerts. Most likely meaning?',
    options: [
      'External adversaries halted activity against the estate, leaving the alert queue legitimately quiet',
      'The rule’s precision reached 100% after the latest exclusion PR eliminated all residual test traffic',
      'The SIEM indexer automatically muted redundant test alerts to preserve analyst paging bandwidth',
      'The telemetry, parser, rule, or routing pipeline broke silently and requires immediate investigation',
    ],
    answer: 3,
    explain: 'Canaries exist to fire on schedule. Silence indicates a broken collector, schema drift, disabled rule, or routing defect—never improved attacker behavior.',
  },
  {
    topic: 'Detection-as-Code',
    q: 'At 02:00 UTC, a newly deployed rule begins flooding the on-call pager with false alerts. What is the detection-as-code remediation?',
    options: [
      'Hand-edit the query directly inside the production SIEM console without notifying the repository owner',
      'Run `git revert` on the offending commit and redeploy through CI to restore a clean audited state',
      'Pause every alerting workflow across the entire workspace until the morning engineering stand-up',
      'Open a vendor support ticket requesting a manual hotfix rollback from the previous weekly backup',
    ],
    answer: 1,
    explain: 'Version-controlled rollback restores the last known good state in minutes while preserving full auditability. Unrecorded console hacks create drift that breaks the next deploy.',
  },
  {
    topic: 'Detection-as-Code',
    q: 'Why do teams freeze direct SIEM console editing and enable automated state-sync checks during a detection-as-code migration?',
    options: [
      'SIEM licensing terms forbid modifying enabled correlation rules through the web UI after onboarding',
      'Disabling web console editing cuts cold-storage ingestion volume by compressing saved search metadata',
      'To enforce the repository as source of truth while alerting on out-of-band console drift immediately',
      'To prevent CI runners from compiling vendor-native queries alongside portable Sigma YAML artifacts',
    ],
    answer: 2,
    explain: 'Freezing the console prevents parallel editing paths, and state-sync checks flag bypasses immediately. Together they keep intended repo state aligned with runtime reality.',
  },

  // ---- YARA (5) ----
  {
    topic: 'YARA',
    q: 'A malware family recompiles weekly, changing text literals and compiler padding. Which YARA design choice survives those rebuilds best?',
    options: [
      'Combining structural traits—import profiles, section properties, and stable code byte sequences',
      'Listing fifty decrypted plaintext strings extracted from a single sandbox sample with an `all of them`',
      'Replacing every literal string with unbounded dot-star regular expressions across the entire binary',
      'Raising the required string-match threshold from three hits to twenty hits inside the rule condition',
    ],
    answer: 0,
    explain: 'Plaintext literals churn quickly across builds. Two or three independent structural traits—such as opcode sequences, section characteristics, and import sets—anchor family lineage.',
  },
  {
    topic: 'YARA',
    q: 'Why should a YARA rule checking PE imports gate `pe` module expressions behind `uint16(0) == 0x5A4D` and a `filesize` bound?',
    options: [
      'The YARA-X compiler throws a fatal syntax error whenever a module call lacks an MZ header check',
      'Gating skips expensive module parsing on non-PE files and huge binaries, preventing scan bottlenecks',
      'Checking the MZ magic bytes automatically unpacks UPX-compressed PE sections in memory during scan',
      'The `uint16(0)` header check strips benign digital signatures so fewer installers trigger alerts',
    ],
    answer: 1,
    explain: 'Most files in an estate corpus are not PE executables. Short-circuiting with cheap header and `filesize` checks ensures the engine pays PE/ELF module parsing costs only on viable candidates.',
  },
  {
    topic: 'YARA',
    q: 'Your YARA rule fires on all 14 malware samples, but running it against a clean software corpus catches two legitimate installers. Next step?',
    options: [
      'Ship the rule as written because matching 100% of known malicious samples guarantees acceptable risk',
      'Retire the rule permanently because any collision with a clean installer invalidates family detection',
      'Replace every specific hex pattern with wildcard jumps so the rule matches broader build families',
      'Add a discriminating trait separating the malware from the shared installer mutex or library artifact',
    ],
    answer: 3,
    explain: 'Malware corpora measure recall; benign corpora measure precision. Colliding on shared runtime traits is expected and fixed by adding an independent family differentiator.',
  },
  {
    topic: 'YARA',
    q: 'A retrohunt with a tight family YARA rule surfaces nine extra historical samples, including three uploaded months before the incident. Meaning?',
    options: [
      'The rule condition is overly permissive and must be narrowed with stricter exact-file-size limits',
      'The finding evidences earlier campaign activity, helping CTI re-date initial infrastructure exposure',
      'The retrohunt scanner corrupted rule metadata timestamps while indexing archived submission buckets',
      'The extra matches prove the family uses random packing routines that invalidate static byte rules',
    ],
    answer: 1,
    explain: 'High-precision retrohunts answer historical presence questions. Pre-incident hits expand campaign timelines and feed follow-on scoping across internal repositories.',
  },
  {
    topic: 'YARA',
    q: 'A vendor-labeled cousin sample matches your rule’s import profile but lacks its unique mutex bytes. What is the clean engineering call?',
    options: [
      'Remove the mutex requirement immediately so both lineages collapse into one broad umbrella rule',
      'Delete the import check entirely and rely solely on the sample’s original submission filename string',
      'Keep the mainline rule strict and track the cousin separately for its own evidence-based signature',
      'Lower the rule’s minimum filesize bound to force matching on stripped variants without extra testing',
    ],
    answer: 2,
    explain: 'Broadening a tight family rule just to match a vendor label risks false positives. Splitting keeps mainline precision intact while evaluating the cousin independently.',
  },

  // ---- testing + tuning + intel (11) ----
  {
    topic: 'Testing & Metrics',
    q: 'Your Sigma rule passes YAML syntax validation and offline fixture tests. What does atomic technique validation prove that unit tests cannot?',
    options: [
      'That the rule compiles cleanly into vendor-specific SPL or KQL query syntax without syntax warnings',
      'That real technique execution produces the expected production-equivalent logs and fires the rule',
      'That zero benign enterprise software packages will trigger false positives over a full billing cycle',
      'That SOC shift leads will receive properly formatted Slack and pager notifications inside SLA targets',
    ],
    answer: 1,
    explain: 'Offline fixtures test logic against idealized JSON. Atomic validation exercises live endpoint hooks, agent policies, field parsers, and rule execution end to end.',
  },
  {
    topic: 'Testing & Metrics',
    q: 'A purple-team drill logs timestamps across every stage of an emulated attack. Which full chain should those timestamps measure?',
    options: [
      'Event generation, pipeline ingestion, rule firing, alert routing, and analyst triage disposition',
      'Only the query execution runtime recorded by the SIEM scheduler during each automated test window',
      'Analyst shift-headcount ratios paired with average ticket-comment word counts across active queues',
      'External threat-actor campaign frequency compared against annual vendor malware-prevalence surveys',
    ],
    answer: 0,
    explain: 'Purple drills test operational detection capability, not just query matching. Routing misconfigurations and slow triage frequently break timelines even when the rule fires cleanly.',
  },
  {
    topic: 'Testing & Metrics',
    q: 'How does "validated coverage" differ from "claimed coverage" in a disciplined detection-engineering program?',
    options: [
      'Claimed coverage tracks network rules while validated coverage counts only endpoint EDR signatures',
      'Validated coverage is the board-approved percentage signed off annually during internal audit reviews',
      'Validated coverage counts only vendor-supplied rules certified by third-party marketing evaluations',
      'Validated coverage is the smaller subset of registry claims proven firing by atomic or purple tests',
    ],
    answer: 3,
    explain: 'Registry tags are hypotheses until exercised. Tracking the gap between claimed and validated coverage directs engineering sprints toward unproven assumptions.',
  },
  {
    topic: 'Testing & Metrics',
    q: 'Why do properly placed canary files, decoy credentials, and honeytokens offer near-100% precision by construction?',
    options: [
      'Dedicated L3 analysts review every canary alert manually before allowing it into the paging queue',
      'No legitimate business workflow touches decoy paths, so any access event is anomalous by definition',
      'Canary artifacts operate solely inside isolated lab subnets where corporate users lack VPN routing',
      'Canary alerts apply machine-learning anomaly baselines refreshed nightly from active directory logs',
    ],
    answer: 1,
    explain: 'Precision comes from zero legitimate overlap. Because benign apps never touch properly isolated decoys, every hit carries high signal—and test hits verify pipeline health.',
  },
  {
    topic: 'Tuning & Exclusions',
    q: 'A noisy rule fires 40 times in one afternoon. Which question first routes each alert correctly among tuning gap, authorized use, or incident?',
    options: [
      'How many total tickets has this rule generated compared against the quarterly team alert-volume cap?',
      'Which engineer originally authored the pull request and which sprint team currently owns the alert?',
      'Would a reasonable defender have predicted this benign behavior from the rule spec’s FP column?',
      'Does the rule’s Sigma `level` metadata currently classify the signal as high or critical severity?',
    ],
    answer: 2,
    explain: 'Comparing observed activity against the expected FP set separates undocumented tuning gaps, authorized benign shapes, and genuine intrusions without prematurely muting threats.',
  },
  {
    topic: 'Tuning & Exclusions',
    q: 'Why is "exclude any child process of SCCM" riskier than "exclude SCCM executing signed binaries from the verified package cache"?',
    options: [
      'Broad parent-only exclusions let attackers abusing or hijacking SCCM bypass every rule underneath it',
      'Path-and-signature checks cannot be compiled by Sigma pipelines targeting Splunk or Sentinel backends',
      'Package-cache paths rotate randomly after every OS patch, creating unmanageable exclusion churn',
      'Excluding an entire parent executable executes slower because hash lookups consume extra CPU cycles',
    ],
    answer: 0,
    explain: 'Exclude by narrow benign shape, never by broad tool family. Shape-scoped exclusions suppress the documented admin task while keeping rules armed against living-off-the-land abuse.',
  },
  {
    topic: 'Tuning & Exclusions',
    q: 'In mature detection governance, what does the team’s "exclusion budget" explicitly track and enforce?',
    options: [
      'A hard ceiling of three `not filter` blocks permitted inside any single YAML rule file in git',
      'Target precision and accepted FP triage hours per rule family, making residual noise a conscious choice',
      'A fixed number of quarterly engineering sprint hours reserved solely for closing stale Jira tickets',
      'The maximum byte quota allocated to lookup tables storing temporary alert-suppression entries',
    ],
    answer: 1,
    explain: 'A high-value threat-model rule may justify measured FP hours, while low-value noise should not. Budgets turn tolerated false positives into visible, reviewable decisions.',
  },
  {
    topic: 'Tuning & Exclusions',
    q: 'An engineer adds a broad path exclusion to quiet a noisy alert. What technical guardrail protects recall against accidentally blinding the rule?',
    options: [
      'Requiring two managers to approve the ticket comment without running automated query test suites',
      'Limiting every rule repository folder to one active suppression entry per production host subnet',
      'Running regression tests verifying the modified rule still fires on atomic and real-incident samples',
      'Setting an automated dashboard alert that triggers whenever weekly rule fire counts drop below zero',
    ],
    answer: 2,
    explain: 'Human approval misses subtle logic holes. Retaining atomic and real-intrusion artifacts in the positive regression suite guarantees exclusions cannot silently break true-positive recall.',
  },
  {
    topic: 'Intel-Driven Detection',
    q: 'A new threat report lists ten hardcoded C2 URLs alongside two execution behaviors. Why are the URLs poor standing detection logic?',
    options: [
      'Enterprise SIEM engines cannot parse HTTP URL strings inside proxy or DNS logs at ingest speed',
      'Hardcoded URLs represent one short-lived build; infrastructure rotates faster than behavioral shapes',
      'Matching specific report URLs typically generates unmanageable false-positive floods on internal apps',
      'Outbound TLS inspection proxies strip destination domains before forwarding logs to central storage',
    ],
    answer: 1,
    explain: 'Indicators decay in days as actors rotate domains and IPs. Standing behavioral detections survive tooling and infrastructure swaps across campaigns.',
  },
  {
    topic: 'Intel-Driven Detection',
    q: 'A threat brief describes a cloud persistence behavior your estate lacks telemetry to observe. Where should that candidate move?',
    options: [
      'Into the active hunt backlog so analysts repeatedly query unrelated logs hoping partial hints appear',
      'Into the global exclusion registry so downstream compliance reviews ignore unmonitored cloud accounts',
      'Back to CTI marked permanently out-of-scope without documenting the missing telemetry dependencies',
      'Into the data-requirement queue as a zone-one gap naming the missing source and cost to unlock it',
    ],
    answer: 3,
    explain: 'Unobservable behaviors are telemetry problems, not rule-authoring tasks. Recording them as priced data requirements gives leadership an explicit fund-or-accept choice.',
  },
  {
    topic: 'Intel-Driven Detection',
    q: 'Six months after an intel-driven rule shipped for a named intrusion set, what signals a healthy evolution at aging review?',
    options: [
      'It continues firing exclusively on the original actor’s March hash list without any logic updates',
      'It generalized from actor-specific tool flags into a durable behavioral rule covering multiple threats',
      'It was archived silently after thirty quiet days without documenting whether the technique persisted',
      'Its title still cites only the vendor blog name so analysts remember which old IOC feed sparked it',
    ],
    answer: 1,
    explain: 'Mature intel rules evolve away from brittle campaign artifacts toward resilient behavior patterns, retaining multi-actor context as tooling shifts.',
  },

  // ---- SPL & KQL Authoring (5) ----
  {
    topic: 'SPL & KQL Authoring',
    q: 'A Splunk rule runs `index=win EventCode=4688 | stats count by host, NewProcessName | where count > 500`. What authoring flaw dominates?',
    options: [
      'The threshold lacks an explicit time window (`bin`/`span`) and documented baseline normalizing host role',
      'Splunk forbids using the `stats` command on Windows event codes unless wrapped inside a `join` block',
      'Counting events requires `tstats` exclusively because `stats` drops events above 10,000 raw lines',
      'The `where` clause evaluates strings alphabetically, so numeric comparison `> 500` always returns false',
    ],
    answer: 0,
    explain: 'Magic thresholds without explicit windows or baselines behave wildly across build servers and kiosks. Define the time span, entity normalization, and baseline study in the spec.',
  },
  {
    topic: 'SPL & KQL Authoring',
    q: 'Which SPL or KQL authoring practice best preserves detection portability when sensors or SIEM platforms change?',
    options: [
      'Querying raw vendor-specific field names and hardcoded index strings inside every scheduled rule file',
      'Authoring rules via graphical console builders rather than plain-text versioned query files in git',
      'Authoring against normalized schemas like CIM (`process_name`), ECS (`process.name`), or ASIM fields',
      'Duplicating every correlation query manually for each new sourcetype before enabling ingest parsers',
    ],
    answer: 2,
    explain: 'Schema contracts isolate rules from source churn. Paying the mapping cost once per collector lets one rule survive agent swaps and SIEM migrations.',
  },
  {
    topic: 'SPL & KQL Authoring',
    q: 'In KQL, how does `ProcessCommandLine has "powershell"` differ operationally from `matches regex "powershell\\.exe"`?',
    options: [
      'Both execute identical unindexed substring scans, differing only in how KQL formats output columns',
      '`has` is a fast, case-insensitive term match; `matches regex` is case-sensitive by default and scans',
      'The `has` operator is deprecated in Sentinel and silently falls back to slow full-text regex parsing',
      '`matches regex` always runs faster than `has` because KQL pre-compiles regexes into B-tree indexes',
    ],
    answer: 1,
    explain: 'KQL `has` leverages the term index on non-alphanumeric boundaries (matching `powershell` inside `powershell.exe`). Regex matches patterns case-sensitively unless `(?i)` is set; gate regex with `has` for speed.',
  },
  {
    topic: 'SPL & KQL Authoring',
    q: 'A Splunk rule joins raw alerts to a large actor list via subsearch and begins timing out after ingest doubles. Root cause class?',
    options: [
      'Subsearches and query-time joins hit row/time caps at scale; materialize enrichment at ingest or summary',
      'The SIEM automatically suspends scheduled lookups whenever daily ingestion exceeds the contracted cap',
      'SPL and KQL both disallow enriching streaming alert rows with external identity or threat context',
      'The saved-search file exceeded disk-block limits after adding comments explaining the join logic',
    ],
    answer: 0,
    explain: 'Query-time subsearches re-pay join costs every run and silently truncate at `limits.conf` caps. Move heavy enrichment to ingest time or scheduled summary tables.',
  },
  {
    topic: 'SPL & KQL Authoring',
    q: 'What workflow discipline does "queries are reviewed artifacts, not console settings" enforce for SPL and KQL teams?',
    options: [
      'Restricting all detection authoring rights to one principal engineer who avoids peer-review delays',
      'Disabling web access to the SIEM completely so responders inspect raw alert payloads only via email',
      'Bundling every correlation search into a single monolithic file compiled once per fiscal quarter',
      'Keeping rules in version control with PR review, regression fixtures, and CI deploys as sole truth',
    ],
    answer: 3,
    explain: 'Unreviewed console edits fork production behavior from repo history. Version control, PR review, and automated deploys keep production deterministic and auditable.',
  },

  // ---- Telemetry Internals: ETW & eBPF (5) ----
  {
    topic: 'Telemetry Internals',
    q: 'An EDR vendor advertises that it "uses ETW" for Windows telemetry. What critical detail does that statement omit?',
    options: [
      'Whether Microsoft has already deprecated ETW entirely in favor of native Linux eBPF kernel modules',
      'Which ETW providers, keyword flags, verbosity levels, and filtering rules the sensor actually enables',
      'Whether ETW emits different timestamp epochs depending on which endpoint antivirus vendor licensed it',
      'Nothing critical—every ETW-based endpoint sensor automatically captures identical kernel event fields',
    ],
    answer: 1,
    explain: 'ETW is a tracing framework, not guaranteed coverage. Two ETW sensors can have wildly different visibility depending on enabled providers, keyword bitmasks, levels, and drop logic.',
  },
  {
    topic: 'Telemetry Internals',
    q: 'Sysmon logs process creation, network connection, and DNS query separately for one binary. Why is joining them stronger than alerting on one?',
    options: [
      'Independent event alerts cannot be stored in modern SIEM platforms without first executing a join',
      'Joining process lineage to DNS and outbound sockets turns low-signal parts into a high-signal chain',
      'Correlation exists strictly for executive PDF reporting rather than improving detection precision',
      'Joining removes the need to verify clock synchronization or process identifiers inside endpoint logs',
    ],
    answer: 1,
    explain: 'Individually, spawning a shell or making a DNS lookup is noisy. Correlating parent-child lineage with network and DNS context surfaces high-precision behavior chains.',
  },
  {
    topic: 'Telemetry Internals',
    q: 'What is the accurate engineering view of eBPF-based Linux sensors promoted as "kernel visibility without kernel modules"?',
    options: [
      'eBPF eliminates all coverage gaps automatically and makes user-space enrichment pipelines obsolete',
      'eBPF remains unstable for production fleets and is restricted strictly to offline packet captures',
      'eBPF enables verified, safe kernel hooks, yet coverage still hinges on attached hooks and enrichment',
      'eBPF can inspect raw Layer 2 Ethernet frames only and cannot observe syscalls or file operations',
    ],
    answer: 2,
    explain: 'eBPF improves safety and agility over kernel modules via verifier checks and hot attach. Visibility still depends on which tracepoints/kprobes run and how lineage context is enriched.',
  },
  {
    topic: 'Telemetry Internals',
    q: 'A detection requires `ParentImage`, but the endpoint agent ships only `Image` and `CommandLine`. What is the honest coverage action?',
    options: [
      'Deploy the rule anyway because future agent upgrades might populate the missing field automatically',
      'Reconstruct parent-child lineage heuristically by matching the closest preceding process timestamp',
      'Enable the rule in high-severity paging mode and accept silent zero-fire outcomes during audits',
      'Mark it telemetry-blocked and file a priced data requirement to enable lineage in the agent policy',
    ],
    answer: 3,
    explain: 'Deploying a rule whose required field does not exist creates fake coverage. Timestamp proximity invents false parents; log the gap explicitly until lineage ships.',
  },
  {
    topic: 'Telemetry Internals',
    q: 'Why do detection engineers insist on instance-level process GUIDs rather than executable names when correlating endpoint chains?',
    options: [
      'Executable names recycle and collide across instances, whereas GUIDs bind events to the exact process',
      'Regulatory standards mandate UUID-formatted process identifiers in every archived Windows event log',
      'Process GUIDs compress substantially smaller than short executable names inside columnar data lakes',
      'Process names are always case-sensitive in SIEM engines while GUID strings ignore character casing',
    ],
    answer: 0,
    explain: 'Multiple concurrent `chrome.exe` or reused PIDs blur attribution during busy sessions. Instance GUIDs tie DNS queries, child processes, and sockets to the exact execution.',
  },

  // ---- Normalization & Schemas (4) ----
  {
    topic: 'Normalization & Schemas',
    q: 'Engineering debates adopting ECS/CIM/ASIM normalization: one side cites ingest overhead, the other cites shared content. Accurate view?',
    options: [
      'Normalization adds zero compute or governance cost and should replace raw log retention everywhere',
      'Shared schema rules never work reliably across sensors, so every team should maintain raw silos only',
      'Normalization carries real mapping costs in exchange for portable rules; hybrid raw+normalized wins',
      'Schema adoption is mandated by MITRE ATT&CK licensing before teams can tag techniques inside rules',
    ],
    answer: 2,
    explain: 'Mappings consume compute and need drift governance, yet eliminate N×M per-vendor rule duplication. Retaining raw logs alongside normalized views balances flexibility and cost.',
  },
  {
    topic: 'Normalization & Schemas',
    q: 'One source emits `destination.port` as string `"443"` while others emit integer `443`. What failure follows and where should it be caught?',
    options: [
      'All SIEM query engines silently coerce strings and integers identically during range and join checks',
      'Typed comparisons and groupings silently miss the string source; CI mapping tests catch type drift',
      'Type mismatches affect visual dashboards only while scheduled correlation rules evaluate normally',
      'Annual SIEM license audits automatically normalize conflicting field types across active workspaces',
    ],
    answer: 1,
    explain: 'Type drift rarely crashes queries—it silently returns empty matches on numeric comparisons. End-to-end pipeline tests assert schema types and values on every parser change.',
  },
  {
    topic: 'Normalization & Schemas',
    q: 'Vendor A lowercases `process.name` while Vendor B preserves mixed case. What breaks unless the schema contract enforces canonical casing?',
    options: [
      'Nothing breaks because every SIEM database index treats string equality as case-insensitive globally',
      'The query compiler automatically rewrites mixed-case rules into dual lowercase branches at runtime',
      'Teams must permanently maintain duplicate rules per vendor casing style across the entire catalog',
      'Case-sensitive joins and filters silently miss one vendor until normalization enforces canonical form',
    ],
    answer: 3,
    explain: 'Inconsistent casing turns one rule into a hidden per-vendor blind spot. Enforce canonical form in the mapping layer and validate each source with fixture tests.',
  },
  {
    topic: 'Normalization & Schemas',
    q: 'What is the strongest economic argument for schema-first rule authoring inside a heterogeneous, multi-sensor enterprise?',
    options: [
      'Schema field names appear more polished inside external compliance deliverables and executive decks',
      'One detection covers every conforming source, avoiding N×M vendor-specific rewrites and scaling debt',
      'MITRE ATT&CK revokes technique references inside rules written against raw vendor-specific fields',
      'Normalized field paths always produce shorter YAML character counts that reduce git repository size',
    ],
    answer: 1,
    explain: 'Without normalization, adding a new sensor multiplies rule maintenance across every technique. Schema-first content compounds value because new sources inherit existing rules.',
  },

  // ---- Rule Performance & Cost (4) ----
  {
    topic: 'Rule Performance & Cost',
    q: 'One rule consumes 8% of daily SIEM search compute and fires three times a month. Which framework governs whether to keep, tune, or drop it?',
    options: [
      'Compute cost is irrelevant whenever a rule could theoretically detect any known adversary technique',
      'Apply an across-the-board 50% time-window cut to every rule regardless of technique latency needs',
      'Weigh threat-model yield against compute share; optimize predicates first, or retire with rationale',
      'Delete the rule immediately without review because any query exceeding 5% compute is a defect',
    ],
    answer: 2,
    explain: 'A crown-jewel rule might justify heavy compute; a low-value rule does not. Quantify yield versus cost, test cheaper indexed predicates first, and document the decision.',
  },
  {
    topic: 'Rule Performance & Cost',
    q: 'Which query-authoring habit delivers the largest SIEM compute reduction while preserving identical detection recall?',
    options: [
      'Placing selective indexed filters (index, table, time, rare terms) before regexes, evals, and joins',
      'Omitting initial `WHERE` clauses so the distributed query optimizer infers partitions on its own',
      'Using wildcard `SELECT *` projections everywhere to prevent downstream schema-rename query errors',
      'Running searches every minute over overlapping windows so each execution scans smaller time slices',
    ],
    answer: 0,
    explain: 'Filtering order is cost engineering. Eliminating irrelevant rows early with cheap indexed predicates minimizes the population surviving to expensive regexes and joins.',
  },
  {
    topic: 'Rule Performance & Cost',
    q: 'To curb analytics-tier cost, a Sentinel team adopts summary rules and Data Lake tiers for high-volume logs. What honest trade-off applies?',
    options: [
      'Summary tables retain every raw field lossless forever while cutting total search costs down to zero',
      'Summary rules work exclusively for visual workbooks and cannot support standing scheduled detections',
      'Pre-aggregating freezes query shape for cheap standing rules, while novel pivots need raw retention',
      'Using summary rules alongside Data Lake or Auxiliary tiers violates standard cloud SIEM licensing',
    ],
    answer: 2,
    explain: 'Summary rules and KQL jobs make anticipated aggregations cheap, while search jobs or raw retention cover unforeseen pivots. Choose raw retention intentionally for IR reachback.',
  },
  {
    topic: 'Rule Performance & Cost',
    q: 'Two identical rules run on different cadences: every 5 minutes over 5-minute windows versus hourly over 1-hour windows. Key trade-off?',
    options: [
      'There is zero operational difference beyond cosmetic cron-schedule formatting inside the scheduler',
      'The hourly schedule always detects faster because scanning larger batches improves parallel throughput',
      'The 5-minute schedule is strictly mandatory for every rule regardless of technique containment urgency',
      'Shorter cadences cut detection latency with higher run overhead; match schedule to containment value',
    ],
    answer: 3,
    explain: 'Ransomware spread justifies minute-level latency; slow audit drift tolerates hourly batching. Tie each rule’s schedule to its technique’s containment half-life.',
  },

  // ---- Detection Design Patterns (4) ----
  {
    topic: 'Detection Design Patterns',
    q: 'What core assumption powers rarity-based detections (first-seen or rare-value rules), and when do they predictably fail?',
    options: [
      'They assume all traffic is malicious until allowlisted, failing only when TLS inspection is enabled',
      'They assume a stable baseline, failing on cold low-volume entities, high churn, and mass migrations',
      'They assume attackers exclusively use unique tooling, making them immune to legitimate admin changes',
      'They assume zero clock skew across sensors and remain universally accurate on ephemeral containers',
    ],
    answer: 1,
    explain: 'Rarity compares events against history. Ephemeral hosts, low-volume entities, and major IT rollouts break baseline stability unless gated by minimum observations and entity classes.',
  },
  {
    topic: 'Detection Design Patterns',
    q: 'A raw burst-count rule for authentication abuse floods the queue. What is the classic false-positive trap and sound mitigation?',
    options: [
      'Monitoring probes and mail clients burst legitimately; baseline per source and score failure ratios',
      'Adversaries never execute high-rate login bursts, so burst logic works only on internal firewalls',
      'The sole practical mitigation is muting authentication burst rules throughout normal business hours',
      'Machine-learning anomaly clustering fully replaces threshold checks without needing baseline hygiene',
    ],
    answer: 0,
    explain: 'Automated apps generate benign login bursts constantly. Relative per-source baselines, failure-to-success ratios, and behavior-scoped service exemptions reduce noise safely.',
  },
  {
    topic: 'Detection Design Patterns',
    q: 'Why is the "stacking" pattern (grouping rare values by a shared key such as user-agent per process) prized in hunting and detection?',
    options: [
      'It produces visually balanced stacked bar charts required inside quarterly board briefing decks',
      'It eliminates every threshold and analyst judgment call across high-volume telemetry streams',
      'It condenses noisy high-volume logs into compact outlier tails that surface anomalies efficiently',
      'It is the single correlation design pattern officially recognized inside MITRE ATT&CK metadata',
    ],
    answer: 2,
    explain: 'Stacking shifts judgment from millions of raw events to dozens of aggregated tuples. Analysts still evaluate outliers, but high-frequency noise collapses out of view.',
  },
  {
    topic: 'Detection Design Patterns',
    q: 'Why does `failed_logins / total_logins > 0.9 and total_logins > 50` often outperform a raw failed-login count rule?',
    options: [
      'Ratio expressions compile with fewer characters in SPL and eliminate index-scanning costs completely',
      'It self-normalizes for entity size while the `total > 50` floor prevents noisy tiny-sample spikes',
      'Ratios always look cleaner on executive trend charts than absolute event counts across busier hubs',
      'Dividing counts removes every dependency on historical baseline behavior across service accounts',
    ],
    answer: 1,
    explain: 'Raw counts confound entity size with anomaly severity. Ratios compare small and large services fairly, while the denominator floor filters trivial 3/3 failure bursts.',
  },

  // ---- Lifecycle Governance (5) ----
  {
    topic: 'Lifecycle Governance',
    q: 'Your registry holds 900 enabled rules, and 310 have not fired in twelve months. What is the disciplined governance response?',
    options: [
      'Bulk-delete all 310 silent rules immediately because twelve quiet months prove zero defensive value',
      'Keep every rule untouched indefinitely because scheduled queries impose negligible operational cost',
      'Test-fire each to separate broken logic from quiet threats; fix defects, retire moot rules, log keeps',
      'Trigger synthetic false alarms across every silent rule annually solely to reset dashboard counters',
    ],
    answer: 2,
    explain: 'Silence conflates broken parsers, shifted schemas, obsolete techniques, and rare crown-jewel guards. Test-firing distinguishes defects from legitimately quiet insurance.',
  },
  {
    topic: 'Lifecycle Governance',
    q: 'Why do governed content registries "deprecate" retired rules instead of hard-deleting them from version control?',
    options: [
      'Deprecation simply renames the file politely while erasing historical rationale identically to deletion',
      'Deprecated rules remain active in production paging queues but drop their alert severity to low only',
      'Hard deletion is restricted to vendor-supplied content packs and prohibited for internal SOC teams',
      'Preserving rule, tests, and memo keeps coverage changes auditable and speeds future reactivation',
    ],
    answer: 3,
    explain: 'The registry is an audit record. Keeping deprecated artifacts with retirement memos explains past coverage gaps and allows fast resurrection if the threat returns.',
  },
  {
    topic: 'Lifecycle Governance',
    q: 'An acquisition doubles the enterprise estate overnight with unfamiliar agents and schemas. Which detection asset matters most in month one?',
    options: [
      'A larger uncurated library of third-party vendor detection packs imported straight into production',
      'A coverage map joined to telemetry inventory showing which rules silently observe zero acquired hosts',
      'Additional hot-tier SIEM compute nodes provisioned before verifying whether acquired logs even arrive',
      'New executive overview dashboards displaying aggregate alert totals across both merged business units',
    ],
    answer: 1,
    explain: 'Mergers create invisible coverage discontinuities where rules run against missing schemas. Mapping technique × telemetry × segment exposes silent blind spots immediately.',
  },
  {
    topic: 'Lifecycle Governance',
    q: 'Why do mature detection programs flag an enabled rule whose owner departed and whose `last_review` date is three years old?',
    options: [
      'Unowned stale rules go unpatched for schema drift and FPs, masking silent failures or queue drag',
      'Stale metadata fields fail aesthetic linting standards enforced for quarterly presentation slides',
      'Most commercial SIEM licenses mandate annual personal sign-off on every rule to avoid true-up fees',
      'Internal custom rules never require named owners as long as vendor-managed packs remain updated',
    ],
    answer: 0,
    explain: 'Accountable ownership drives tuning, schema upkeep, and retirement. Departed owners plus stale reviews strongly predict rules discovered broken during a real incident.',
  },
  {
    topic: 'Lifecycle Governance',
    q: 'What is the proper architectural relationship between the detection content registry and the SIEM’s active rule list?',
    options: [
      'The SIEM console rule list serves as the sole authoritative source, removing any need for a registry',
      'The registry serves as a nightly static backup generated automatically from live console exports',
      'The registry defines intended state and history; the SIEM is a runtime target checked for drift',
      'Registries exist strictly to satisfy external audit paperwork while engineers work only in consoles',
    ],
    answer: 2,
    explain: 'Like infrastructure-as-code, the registry holds intended state, specs, tests, and ownership while the SIEM executes deployed state. Drift between them is a defect.',
  },

  // ---- ATT&CK & Content Standards (4) ----
  {
    topic: 'ATT&CK & Content Standards',
    q: 'ATT&CK v18–v20 introduced behavior-driven Detection Strategies, plus Stealth (`TA0005`) and Defense Impairment (`TA0112`). Impact on rule metadata?',
    options: [
      'Technique tags become obsolete because `TA0112` replaces individual detection IDs across all layers',
      'Rules pair technique IDs (`T1685` etc.) with structured signal, data-component, and platform context',
      'Rules mapped to `TA0005` Stealth can no longer reference endpoint telemetry or sub-technique tags',
      'Detection Strategies forbid combining multiple sub-techniques under one modular Sigma rule file',
    ],
    answer: 1,
    explain: 'ATT&CK v20.2 pairs techniques with behavior-driven Detection Strategies and splits Defense Evasion into `TA0005` Stealth and `TA0112` Defense Impairment (`T1685` Disable or Modify Tools). Structured metadata makes detections composable.',
  },
  {
    topic: 'ATT&CK & Content Standards',
    q: 'A rule is tagged exclusively `T1059.001` (PowerShell), yet its query matches any command shell including `bash` and `cmd`. What is the defect?',
    options: [
      'No defect exists because over-tagging or under-tagging technique IDs never affects downstream metrics',
      'Tags should automatically expand to cover every tactic column whenever a query references shell logs',
      'Tag-logic mismatch corrupts coverage math, gap planning, and responder context during live triage',
      'Technique tags function as informal comments ignored by coverage maps and automated SOAR playbooks',
    ],
    answer: 2,
    explain: 'Tags are machine-read contracts driving coverage maps and triage playbooks. CI assertions against test events ensure tagged IDs reflect the actual logic scope.',
  },
  {
    topic: 'ATT&CK & Content Standards',
    q: 'Why do detection libraries enforce strict naming conventions (such as technology + behavior + qualifier) across hundreds of rules?',
    options: [
      'Standardized names accelerate distributed SIEM query parsing by optimizing internal hash lookups',
      'Commercial SIEM compilers refuse to deploy correlation rules lacking vendor-approved naming prefixes',
      'Naming standards exist purely for visual tidiness required during annual regulatory compliance walks',
      'Consistent names act as search, dedup, and playbook keys so engineers navigate the library cleanly',
    ],
    answer: 3,
    explain: 'Predictable naming makes rules searchable by platform and behavior, prevents duplicate authoring across teams, and provides stable handles for response playbooks.',
  },
  {
    topic: 'ATT&CK & Content Standards',
    q: 'Sigma rules define a `level` (`informational`/`low`/`medium`/`high`/`critical`). How should a detection program consume that field?',
    options: [
      'Pipe `high` and `critical` values straight to after-hours paging regardless of affected host identity',
      'Treat it as baseline signal strength combined with asset, user, and environment context for routing',
      'Map the `level` value directly to each rule’s scheduled search frequency and lookback window length',
      'Assign it one-to-one with ATT&CK tactic order so impact techniques always carry critical scores',
    ],
    answer: 1,
    explain: 'Signal strength is not incident severity. A medium rule on a domain controller outranks a high rule on a lab kiosk once asset criticality and privilege context enter routing.',
  },

  // ---- AI-Era Detections (4) ----
  {
    topic: 'AI-Era Detections',
    q: 'Quishing (QR-code phishing) hides credential URLs inside images that bypass email link scanners. Best detection-engineering response?',
    options: [
      'Correlate QR-heavy image mail with post-scan telemetry like mobile visits to fresh login domains',
      'Prohibit every embedded image and QR code enterprise-wide across customer and vendor email traffic',
      'Conclude QR delivery is unobservable by security tooling and skip monitoring mobile browser egress',
      'Rely exclusively on mobile antivirus signatures to intercept remote web-phishing login credentials',
    ],
    answer: 0,
    explain: 'When an adversary crosses a visibility boundary (text → image → mobile), detection must follow across mail, endpoint, and DNS/proxy telemetry rather than relying on one gateway.',
  },
  {
    topic: 'AI-Era Detections',
    q: 'LLM-generated phishing lures remove typos and awkward phrasing. Which detection signal layer should carry increased engineering weight?',
    options: [
      'Expanding spell-check and grammar-error dictionaries to catch subtler synthetic wording variations',
      'Disabling email authentication enforcement because AI lures bypass DMARC and SPF validation checks',
      'Infrastructure and behavior: domain age, auth alignment, redirect chains, and business-ask anomalies',
      'Relying solely on message-tone sentiment classifiers to flag urgent business email compromise lures',
    ],
    answer: 2,
    explain: 'LLMs erase prose-quality heuristics, not operational footprints. Detection weight shifts toward domain reputation, authentication alignment, delivery chains, and process asks.',
  },
  {
    topic: 'AI-Era Detections',
    q: 'Attackers use deepfake voice calls to request urgent wire transfers. Which control layer owns prevention, and how does the SOC contribute?',
    options: [
      'The SOC deploys automated real-time voice-biometric classifiers at the telecom gateway as sole fix',
      'Process controls enforce out-of-band callback verification; SOC detects bypasses and urgency chains',
      'The telecom carrier owns liability entirely, eliminating any need for internal fraud or SOC alerts',
      'Finance teams handle wire fraud privately without correlating suspicious email or identity telemetry',
    ],
    answer: 1,
    explain: 'Synthetic audio defeats voice recognition. Out-of-band callbacks and dual approval anchor trust, while the SOC monitors approval-flow bypasses and paired phishing activity.',
  },
  {
    topic: 'AI-Era Detections',
    q: 'Teams evaluate LLMs inside SOC alert triage, considering prompt-injection risks (`T1685.007`). Which pipeline role is structurally sound?',
    options: [
      'Autonomous alert closure where the LLM dismisses low-confidence tickets without deterministic checks',
      'Replacing SIEM correlation queries completely with free-form LLM prompts scanning raw endpoint logs',
      'Enforcing a blanket ban on all AI summarization helpers inside internal triage and briefing tooling',
      'Context summarization and hypothesis drafting while deterministic logic or humans own final verdicts',
    ],
    answer: 3,
    explain: 'ATT&CK v20.2 tracks indirect prompt injection against autonomous triage under `T1685.007` (Impair Autonomous Defenses). Keep LLMs in assist roles; keep verdicts deterministic and auditable.',
  },

  // ---- YARA depth (3) ----
  {
    topic: 'YARA',
    q: 'A family YARA rule ANDs twelve plaintext strings together and misses a slightly altered variant. What authoring lesson applies?',
    options: [
      'Over-conjunction creates twelve single points of failure; pair 2–4 stable anchors with OR groups',
      'Add six additional volatile string literals to the AND block to improve lineage completeness',
      'Replace static YARA rules entirely with dynamic sandboxing because byte matching cannot scale',
      'Collapse the rule down to one short generic ASCII string to guarantee zero missed future builds',
    ],
    answer: 0,
    explain: 'Every ANDed condition is a fragile dependency that one recompile can break. Balanced family rules require a few stable anchors plus flexible OR groups for mutable artifacts.',
  },
  {
    topic: 'YARA',
    q: 'High-volume file pipelines split YARA scanning into fast pre-filter rules and slower confirmation rules. What drives that design?',
    options: [
      'Legacy C YARA and YARA-X syntax forbid combining literal strings and PE module calls in one rule',
      'Cost-tiering runs cheap anchors on every file and triggers costly regex or module scans on hits',
      'Open-source YARA-X licensing restricts heavy module parsing to isolated secondary worker nodes',
      'Running two separate rule passes doubles match recall automatically even against identical payloads',
    ],
    answer: 1,
    explain: 'Two-stage scanning keeps estate-scale throughput fast. Cheap literal/header pre-filters cull most files before deep regexes, `pe`/`elf` modules, or YARA-X full logic execute.',
  },
  {
    topic: 'YARA',
    q: 'A retrohunt shows a family YARA rule missed packed samples whose payload strings appear only after unpacking in memory. Best fix?',
    options: [
      'Add the exact unpacked strings again while raising minimum scanned file size thresholds to 50 MB',
      'Run the exact same static disk scan twice sequentially to catch transient packer byte patterns',
      'Target the observable layer: packer traits, unpacking stages, memory scans, or behavioral telemetry',
      'Accept permanent blind spots because YARA-X cannot inspect decrypted memory buffers on live hosts',
    ],
    answer: 2,
    explain: 'Static disk scans cannot see strings that exist only post-unpack. Move coverage to the visible layer via packer signatures, dynamic unpacking stages, or runtime memory/behavior rules.',
  },

  // ---- Sigma depth (4) ----
  {
    topic: 'Sigma & Rule Authoring',
    q: 'What is the core engineering value proposition of adopting Sigma YAML inside a multi-SIEM detection program?',
    options: [
      'Sigma YAML executes significantly faster at runtime than native Splunk SPL or Sentinel KQL queries',
      'One vendor-neutral rule compiles to multiple SIEM backends, making detection logic portable and shared',
      'Sigma eliminates the underlying need for log shippers, normalized schemas, or central SIEM indexing',
      'Any rule authored in Sigma YAML automatically guarantees higher precision than native SIEM queries',
    ],
    answer: 1,
    explain: 'Sigma decouples detection logic from query syntax. Backends and pipelines translate one shared YAML source into SPL, KQL, or Elastic queries—no extra speed, pure portability.',
  },
  {
    topic: 'Sigma & Rule Authoring',
    q: 'A Sigma rule uses `category: process_creation`, `product: windows`, and `ParentImage`, targeting a source lacking parent data. Expected discipline?',
    options: [
      'The backend invents a synthetic parent-name mapping automatically using recent process timestamps',
      'Sigma prohibits referencing `ParentImage` in any public rule unless every global SIEM exports it',
      'Pipeline mapping must declare support explicitly so CI compilation or fixture tests fail loudly',
      'Deploy the compiled rule anyway because missing target fields default to matching suspicious values',
    ],
    answer: 2,
    explain: 'Unsupported logical fields must fail loudly during compilation or CI fixture runs rather than deploying as silent no-ops. Pipelines document each source’s real field contract.',
  },
  {
    topic: 'Sigma & Rule Authoring',
    q: 'A Sigma `selection` sets `Image|endswith: \'\\cmd.exe\'` and `ParentImage|endswith: \'\\winword.exe\'` with `condition: selection`. Meaning?',
    options: [
      'Both fields in one selection block imply AND: a `cmd.exe` instance spawned directly by `winword.exe`',
      'Any execution of `cmd.exe` occurring within 24 hours on a host where Microsoft Word was ever opened',
      'Embedded Office macro documents containing literal references to the text string `cmd.exe` on disk',
      'An invalid Sigma syntax pattern because `|endswith` cannot appear twice inside the same selection',
    ],
    answer: 0,
    explain: 'Keys inside the same Sigma selection dictionary join with logical AND. Pairing `Image` and `ParentImage` with `|endswith` captures the direct parent-child execution chain cleanly.',
  },
  {
    topic: 'Sigma & Rule Authoring',
    q: 'What primary engineering benefit does structuring Sigma detections as `condition: selection and not filter` provide?',
    options: [
      'It schedules when the compiled rule should pause execution automatically during weekend maintenance',
      'It optimizes backend index compression by pruning unreferenced log fields before query compilation',
      'It embeds the benign FP model directly inside the versioned rule rather than hiding console mutes',
      'It extends raw log retention windows automatically whenever excluded administrative accounts match',
    ],
    answer: 2,
    explain: 'Keeping `filter` exclusions inside the rule YAML makes benign-twin reasoning reviewable, testable, and portable—unlike scattered console suppressions nobody exports.',
  },

  // ---- Efficacy & testing depth (4) ----
  {
    topic: 'Testing & Metrics',
    q: 'What does "alert-to-incident conversion rate" measure, and why is a low percentage not automatically a detection failure?',
    options: [
      'It measures SIEM query throughput speed; values below 25% always indicate overloaded search heads',
      'It tracks alerts becoming true incidents; low rates can reflect cheap triage filtering if cost stays low',
      'It tracks analyst shift utilization efficiency by dividing open queues against active headcount totals',
      'It measures incident closure velocity from initial pager receipt through post-mortem sign-off dates',
    ],
    answer: 1,
    explain: 'A 2% conversion rate with 30-second triage can reflect healthy filtering, while 2% with 20-minute triage signals precision debt. Read conversion alongside triage cost and family precision.',
  },
  {
    topic: 'Testing & Metrics',
    q: 'A purple-team exercise runs 20 atomic tests and three expected alerts never appear. How should the SOC classify those three misses?',
    options: [
      'Discard all three misses as emulator scripting errors until red-team leads repeat the entire run',
      'Write them off as normal SIEM variance and schedule the identical test batch again next quarter',
      'Triage each as missing telemetry, missing rule, or faulty logic—tracked as concrete findings to close',
      'Mark them acceptable coverage because no enterprise detection program expects complete visibility',
    ],
    answer: 2,
    explain: 'Every miss maps to a distinct owner and remediation path: telemetry gap, content gap, or authoring defect. Tracking decomposition converts drill results into engineering wins.',
  },
  {
    topic: 'Testing & Metrics',
    q: 'Why do mature efficacy programs run both single-technique atomic tests and multi-step attack scenario exercises?',
    options: [
      'Atomic tests validate individual rule firing; scenario tests verify chaining, routing, and playbooks',
      'They are largely interchangeable, so running whichever exercise fits the quarterly calendar suffices',
      'Scenario exercises serve purely for compliance sign-offs while atomic scripts drive all engineering',
      'Atomic unit tests are obsolete once organizations adopt automated CI compilation for Sigma rules',
    ],
    answer: 0,
    explain: 'Atomics act like unit tests for single rules; scenarios act like integration tests for correlation, severity ranking, analyst routing, and response playbooks.',
  },
  {
    topic: 'Testing & Metrics',
    q: 'Leadership tracks mean time to detect (`MTTD`) and mean time to contain (`MTTC`). What statistical flaw hides risk in bare averages?',
    options: [
      'Neither metric can be measured reliably outside fully automated cloud-native serverless workloads',
      'Means hide long tails where dwell times stretch for weeks; report p50/p95 percentiles per class',
      'MTTD and MTTC measure analyst job satisfaction scores rather than operational detection latency',
      'Both metrics penalize teams unfairly whenever endpoint sensors ship logs in sub-minute batches',
    ],
    answer: 1,
    explain: 'Fast automated catches pull the mean down while slow, damaging intrusions sit in the tail. Track p50/p95 distributions segmented by technique class.',
  },

  // ---- Telemetry internals extra (2) ----
  {
    topic: 'Telemetry & Coverage',
    q: 'An executive claims, "We deployed EDR across 100% of laptops, so coverage is done." What makes that statement inaccurate?',
    options: [
      'Deployment equals visibility only on servers; laptops require packet taps for accurate detection',
      'Endpoint agents never collect telemetry relevant to lateral movement or identity abuse campaigns',
      'Coverage requires sensor health × logging policy × pipeline flow × active firing rules, not installs',
      'Installed EDR binaries are tamper-proof, yet fail to function whenever devices leave corporate Wi-Fi',
    ],
    answer: 2,
    explain: 'Install counts represent only the first mile. Disabled policies, tampered agents, or dropped parsers yield zero visibility despite a 100% deployment badge.',
  },
  {
    topic: 'Telemetry & Coverage',
    q: 'Enabling verbose debug logging would double ingest spend for roughly 0.1% extra detection coverage. Disciplined engineering call?',
    options: [
      'Pay the full doubling automatically because no financial budget ceiling outweighs marginal visibility',
      'Reject verbose events permanently without checking which specific techniques live only in that tier',
      'Delegate logging-level choices completely to the SIEM vendor’s default onboarding policy templates',
      'Document which threat-model techniques require it, price the trade, and record fund-or-accept choice',
    ],
    answer: 3,
    explain: 'Neither blind spending nor blind cutting defends a risk posture. Naming the unique techniques, weighing threat priority, and recording the costed decision keeps gaps auditable.',
  },

  // ---- Detection-as-code extra (2) ----
  {
    topic: 'Detection-as-Code',
    q: 'A detection CI pipeline merges pull requests straight to production alerting with zero staging step. Which key control is missing?',
    options: [
      'A pre-production shadow/staging tier running compile checks, fixture tests, and live FP measurement',
      'A longer manual merge-queue delay forcing engineers to wait 48 hours before clicking approve',
      'Periodic manual exports pushed over SFTP during quarterly weekend maintenance change windows',
      'Nothing critical—direct merge-to-production represents the ideal modern detection CI/CD workflow',
    ],
    answer: 0,
    explain: 'Direct-to-production deploys put bad regexes and logic typos straight onto the pager. Staging and shadow validation catch regressions harmlessly before arming.',
  },
  {
    topic: 'Detection-as-Code',
    q: 'Automated drift detection finds production SIEM rules differ from git. What are the two likely causes and required responses?',
    options: [
      'Always treat drift as an external SIEM compromise and immediately isolate every search-head node',
      'Either unauthorized console bypass (revoke/revert) or unrecorded IR hotfix (adopt and retro-review)',
      'Ignore drift alerts routinely because dynamic console tuning renders git reconciliation unnecessary',
      'Overwrite the git repository automatically from live production state every night to silence alerts',
    ],
    answer: 1,
    explain: 'Unauthorized bypass is a governance defect; emergency IR hotfixes need retroactive PR review. Either way, reconcile cleanly so git stays the single truth.',
  },

  // ---- Final top-up (10) ----
  {
    topic: 'Detection Lifecycle',
    q: 'A stakeholder asks for a detection targeting an adversary technique with zero observable telemetry today. Best professional response?',
    options: [
      'Publish a stub placeholder rule so the backlog shows progress while waiting on future log projects',
      'Decline the request bluntly as technically impossible without citing missing telemetry or pricing',
      'Deliver a priced data requirement naming source, ingest cost, and unlocked techniques for decision',
      'Enable the query against empty tables and rely on scheduled status reports to stay silently green',
    ],
    answer: 2,
    explain: 'Placeholder rules fabricate false confidence. A costed data requirement turns an impossible rule ticket into a clear investment decision for leadership.',
  },
  {
    topic: 'Detection Lifecycle',
    q: 'A scheduled correlation rule alerts an average of 30 minutes after technique execution. When is that 30-minute latency a defect?',
    options: [
      'It is always a critical defect because every enterprise detection rule must run in sub-second mode',
      'Only when the technique’s containment half-life demands faster response, such as active encryption',
      'It is never a defect because hourly batching always outperforms streaming across every threat class',
      'Only when machine-learning rules run late; deterministic query rules carry zero latency expectations',
    ],
    answer: 1,
    explain: 'Latency SLAs belong to the technique’s response window. Thirty minutes beats slow persistence easily, yet misses the decisive window during rapid ransomware encryption.',
  },
  {
    topic: 'Sigma & Rule Authoring',
    q: 'A shared Sigma repository tracks `status` (`experimental`, `test`, `stable`, `deprecated`, `unsupported`). What does it govern?',
    options: [
      'The hexadecimal badge color rendered beside alert titles inside executive SIEM reporting dashboards',
      'Whether Level 1 analysts are permitted to inspect the underlying YAML detection logic during triage',
      'The query execution cron interval overriding backend scheduling defaults inside production engines',
      'Promotion posture: shadow measurement (`experimental`), low-stakes alert (`test`), or full (`stable`)',
    ],
    answer: 3,
    explain: 'Sigma `status` signals content maturity and gates what each rule is allowed to cost the queue—from silent shadow testing through full production alerting.',
  },
  {
    topic: 'Telemetry & Coverage',
    q: 'Why must coverage mapping start from adversary techniques in your threat model rather than inventorying existing enabled alerts?',
    options: [
      'Alert-first inventories measure only what you collect, hiding unmonitored gaps by circular design',
      'Existing SIEM alerts are fundamentally unreliable and should be excluded from all risk assessments',
      'Framework licensing rules prohibit evaluating coverage matrices from an existing alert inventory',
      'Threat-first mapping generates fewer cells automatically so executive dashboards render faster online',
    ],
    answer: 0,
    explain: 'Counting existing alerts is self-referential and always looks complete. Auditing against external threat-model techniques exposes named, actionable absences.',
  },
  {
    topic: 'Telemetry & Coverage',
    q: 'A vendor sales demo claims "100% ATT&CK coverage out of the box." Which single question tests that claim most rigorously?',
    options: [
      'Which specific ATT&CK release number printed on the marketing PDF cover sheet last fiscal year?',
      'What exact telemetry sources and fields do those rules consume inside our actual deployed estate?',
      'How many Fortune 500 enterprises signed multi-year renewal contracts with the vendor last quarter?',
      'What annual list-price discount tier applies when bundling the rule pack with endpoint licensing?',
    ],
    answer: 1,
    explain: 'Coverage equals rules × telemetry × environment. Asking which sources actually fire on your estate separates decorative rule counts from real detection capability.',
  },
  {
    topic: 'Tuning & Exclusions',
    q: 'A ticket requests: "Exclude host `APP-09` from rule Y because it runs a known process." What critical element is missing?',
    options: [
      'Nothing essential—combining hostname and rule ID satisfies standard narrow-exclusion requirements',
      'The exact benign shape—binary path, signer, and parent process—plus evidence and a review deadline',
      'A third management approver signature confirming `APP-09` resides inside an internal VLAN segment',
      'The asset owner’s phone number attached directly inside the YAML comment block of the rule source',
    ],
    answer: 1,
    explain: 'Host-level exclusions grant attackers a blanket blind spot on that machine. Always constrain exclusions to the verified benign shape with an expiry review date.',
  },
  {
    topic: 'Testing & Metrics',
    q: 'What unique advantage do passive canary artifacts on real paths hold over scheduled red-team atomic test executions?',
    options: [
      'They eliminate the need to author or maintain any behavioral detection rules across the environment',
      'They test far more ATT&CK sub-techniques simultaneously inside a single automated emulation run',
      'They validate the live chain end to end with zero attack tooling and near-100% inherent precision',
      'They automatically patch misconfigured endpoint logging policies whenever synthetic tests stay silent',
    ],
    answer: 2,
    explain: 'Canaries sit safely on production paths without emulation windows or collateral risk, proving pipeline liveness continuously alongside targeted atomic unit tests.',
  },
  {
    topic: 'Intel-Driven Detection',
    q: 'An advisory arrives with 200 perishable IOCs and three attacker behaviors. How should detection-engineering intake prioritize them?',
    options: [
      'Ship the 200 IOCs as permanent headline rules because bulk indicator volume maximizes catch rates',
      'Ignore both sets entirely until commercial SIEM vendors publish vetted correlation packs next month',
      'Treat all 200 IOCs and three behaviors with identical permanent rule engineering effort every sprint',
      'Engineer durable detections for the three behaviors; route IOCs to short-lived block and hunt feeds',
    ],
    answer: 3,
    explain: 'Indicators expire rapidly while behavioral shapes compound across campaigns. Build standing rules on behaviors and consume IOCs via automated short-TTL feeds.',
  },
  {
    topic: 'Detection Design Patterns',
    q: 'What core dependency drives a "first-seen" detection rule, and what operational wave must the team plan around?',
    options: [
      'It requires stored entity history and triggers noisy FP spikes whenever legitimate assets onboard',
      'It operates with zero state dependencies, firing strictly on cloud control-plane audit logs only',
      'It mandates GPU-accelerated machine-learning clusters before deploying to production alert queues',
      'It compares only current-hour events without needing historical baselines or change coordination',
    ],
    answer: 0,
    explain: 'First-seen means absent from the reference window. Plan for baseline storage and coordinate around new hires, server builds, and planned software rollouts.',
  },
  {
    topic: 'Lifecycle Governance',
    q: 'For a quarterly capability dashboard, which metric pairing measures real detection readiness rather than busy-work activity?',
    options: [
      'Total rules merged into version control paired alongside raw monthly alert tickets opened by L1',
      'Daily SIEM license utilization percentage paired alongside total compressed GB ingested per source',
      'Validated coverage exercised within N days paired with p50/p95 time-to-detect per technique class',
      'Gross analyst shift hours logged inside ticket queues paired alongside total saved-search run counts',
    ],
    answer: 2,
    explain: 'Teams optimize what leadership measures. Exercised coverage and latency percentiles track proven readiness and speed, whereas rule counts and volume measure raw effort.',
  },
]

export const DET_EXAM: SocExam = balanceExam({
  id: 'det',
  name: 'DET-401 Detection Engineering Certification',
  difficulty: 'Hard',
  tier: 'L3',
  blurb: 'The DET-401 certification exam, in two parts: 100 knowledge questions covering the actual curriculum — the detection lifecycle, telemetry and coverage, SPL and KQL authoring, ETW and eBPF sensor internals, Sigma, detection-as-code, network detection content, design patterns (stacking, bursts, ratios, rarity), normalization schemas, rule performance and cost, YARA, purple-team efficacy testing, tuning and exclusions, intel-driven content, ATT&CK v20 structured content and lifecycle governance, and AI-era detections — plus 10 hands-on detection-review cases (rule logic, FP tuning calls, efficacy results, coverage gaps). 70% overall to pass. Grading is server-side; answers are never sent to the browser before you submit.',
  passPct: 0.7,
  xpPerCorrect: 8, // L3 — same XP per tier as the SOC-301 gate (v72 equal footing)
  questions: [...QUESTIONS, ...INV_DET], // v53: + 5 detection-review cases
})
