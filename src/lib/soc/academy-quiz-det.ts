// ============================================================
// CyberRange SOC — Academy quiz bank: DET-401 (Detection Engineering & Threat Content)
// SERVER-SIDE ONLY — imported exclusively by the quiz grading
// API. Never import from client components: answers ship nowhere.
// Every question must be answerable from the lesson content.
// Answer keys are deterministically balanced in the barrel
// (exam-balance.balanceQuizEntry) — see academy-quiz-bank.ts.
// ============================================================

import type { QuizBankEntry } from './academy-quiz-types'

/** Knowledge checks — 5 questions per lesson, in lesson order. */
export const DET_LESSON_QUIZZES: QuizBankEntry[] = [
  {
    id: 'det-01',
    questions: [
      {
        q: 'What does the detection lifecycle treat a rule as, and what follows from that?',
        options: [
          'A production script tuned primarily for query runtime, memory limits, and parsing speed',
          'A compliance artifact audited annually during regulatory checks rather than per sprint',
          'A managed product with an owner, version, test suite, and explicit retirement criteria',
          'An ad-hoc threat-hunt query judged solely by search latency across hot SIEM indexes',
        ],
        answer: 2,
        explain: 'The lifecycle treats detection rules as engineered products carrying owners, versions, efficacy reviews, and retirement criteria. Every skipped stage shifts unpaid cost directly into the triage queue where it compounds every shift.',
        hint: 'The lesson\'s opening sentence — what is a rule, not a query?',
      },
      {
        q: 'What does it mean when the spec\'s false-positive column cannot be filled in?',
        options: [
          'The author has not understood the rule logic yet, shifting triage pain onto analysts',
          'The drafted rule is unusually precise and can be promoted directly without staging runs',
          'The required log source lacks adequate field normalization to evaluate benign matches',
          'The detection condition simply needs a higher aggregation threshold before deployment',
        ],
        answer: 0,
        explain: 'Listing expected false positives is the author\'s understanding check: if you cannot describe the benign activity your logic will match, you do not yet know what you built — and the SOC queue will pay for it.',
        hint: 'The spec discipline section is explicit about what an empty FP column means.',
      },
      {
        q: 'Why does the lesson insist on a shadow (staging) week before arming a rule?',
        options: [
          'Formal change-advisory boards require seven days of idle tickets before approval',
          'One weekday misses weekend batch jobs and month-end spikes that reveal real FP rates',
          'Distributed SIEM clusters require seven days to warm inverted indexes for new rules',
          'Dual-running identical rules in production is mandated to calculate ATT&CK recall rates',
        ],
        answer: 1,
        explain: 'A full measured week in staging exposes Sunday batch jobs, scheduled scans, and periodic admin tasks that a single weekday hides. Staging FP rate is the cheapest honest signal before paging on-call analysts.',
        hint: 'What does a single weekday miss that a week catches?',
      },
      {
        q: 'When a detection rule is retired, what must ship with the disable action?',
        options: [
          'Immediate deletion of its historical test fixtures, git commits, and tuning notes',
          'A permanent severity downgrade to informational status instead of disabling the rule',
          'Silent reassignment of ownership tags to a rotating junior analyst triage backlog',
          'A short retirement memo recording rationale and naming any replacement coverage added',
        ],
        answer: 3,
        explain: 'Retirement is a first-class lifecycle outcome backed by a memo capturing why the rule stopped delivering value and what replaced it. Keeping zero-precision rules armed taxes every shift and erodes trust in the queue.',
        hint: 'The lesson calls retirement a first-class outcome — with what artifact?',
      },
      {
        q: 'Which metric pair does the lesson say a SOC director actually cares about from detection work?',
        options: [
          'Raw detection rules merged per sprint paired with individual engineer commit velocity',
          'Coverage gained per analyst-hour paired with false-positive queue hours eliminated',
          'Daily SIEM license consumption paired with hot-tier index storage growth percentages',
          'Gross alert volume trends week over week paired with raw rule-repository star counts',
        ],
        answer: 1,
        explain: 'Rule count is a vanity metric that rewards noisy sprawl. Leadership cares about measurable outcomes: validated coverage gained per analyst-hour and analyst triage hours reclaimed by removing false positives.',
        hint: 'What replaced rules-written-per-sprint in the stakeholder conversation?',
      },
    ],
  },
  {
    id: 'det-02',
    questions: [
      {
        q: 'A rule requires command-line fields, but the server fleet only ships Level-1 process events. What happens there?',
        options: [
          'The rule silently degrades or stops matching because required fields are absent there',
          'The SIEM ingestion parser emits a fatal compile error blocking events from those hosts',
          'The endpoint agent automatically promotes affected servers to Level-2 process auditing',
          'The detection fires on every process start using empty placeholder command-line values',
        ],
        answer: 0,
        explain: 'Level-1 telemetry omits enriched command-line fields, so rules referencing them silently fail to match without throwing errors. Recording required logging levels in the registry exposes these blind spots before incidents hit.',
        hint: 'The failure mode is silence, not an error message.',
      },
      {
        q: 'On the ATT&CK coverage map, which zone is the cheapest source of new detections?',
        options: [
          'Telemetry-blind cells requiring new endpoint agents, ETW providers, or network taps',
          'Covered cells focused on refactoring existing high-precision rules for query speed',
          'Supported-but-undetected cells where required telemetry already lands unmonitored',
          'Deprecated technique cells representing older methods adversaries no longer execute',
        ],
        answer: 2,
        explain: 'Supported-but-undetected cells require zero new procurement or platform engineering — the logs already arrive, so engineering effort goes straight into authoring and testing detection logic.',
        hint: 'Where does coverage cost nothing but an engineer\'s week?',
      },
      {
        q: 'Which data-quality failure silently breaks sequence correlation in investigations?',
        options: [
          'Duplicate event ingestion inflating raw occurrence counts during bursty windows',
          'Excessive GeoIP and asset enrichment adding minor parsing latency inside pipelines',
          'Over-retention of archived cold-tier logs extending retrohunt query execution time',
          'Clock skew across log sources scrambling auth-then-execution event ordering badly',
        ],
        answer: 3,
        explain: 'Clock skew makes causal timelines read backward — auth events appear after execution. Treat NTP/time-sync as a monitored SLO alongside ingestion-volume alerts and schema contract checks in CI.',
        hint: 'What makes an auth-then-execution story read backwards?',
      },
      {
        q: 'What makes a data-source requirement implementable by a platform team?',
        options: [
          'An executive escalation email paired with a short ticket requesting Sysmon everywhere',
          'Named source, fields, retention, expected volume, and the detections it unlocks',
          'A vendor pricing quote paired with an unranked compliance urgency score for budgets',
          'A slide deck mapping aspirational ATT&CK v20.2 tactics without naming telemetry fields',
        ],
        answer: 1,
        explain: '"Enable Sysmon everywhere" is not actionable. Platform teams price and deliver concrete requirements: exact source and event IDs/fields, retention duration, GB/day estimate, and the named detections unlocked.',
        hint: 'The worked case priced the DNS requirement with which elements?',
      },
      {
        q: 'Which failure mode does per-source ingestion-volume monitoring catch first?',
        options: [
          'A dead collector agent or silent source outage masquerading as quiet threat traffic',
          'Sophisticated ETW blinding under ATT&CK v20.2 Defense Impairment (TA0112) telemetry',
          'Excessive lookup-table enrichment expenses exceeding monthly cloud storage quotas',
          'Duplicate log shipping doubling license ingestion during scheduled failover tests',
        ],
        answer: 0,
        explain: 'Dead agents, broken forwarders, and silent source outages look identical to "zero attacks" unless per-source volume monitoring alarms immediately when expected event flow drops.',
        hint: 'What is the most common cause when "nothing fired"?',
      },
    ],
  },
  {
    id: 'det-03',
    questions: [
      {
        q: 'In Sigma, what does the stable UUID `id` field provide?',
        options: [
          'A cryptographic digest of the YAML body used to reject unsigned rule modifications',
          'The numeric priority weight read by SIEM schedulers to order concurrent alert jobs',
          'A durable tracking key surviving title edits, tuning, and SIEM backend migrations',
          'A direct pointer binding the YAML file to the vendor internal database primary key',
        ],
        answer: 2,
        explain: 'The UUID stays constant while rule titles, logic, ATT&CK tags, and target backends evolve. It serves as the permanent join key linking git history, test fixtures, registries, and alerting telemetry.',
        hint: 'What stays constant while everything else evolves?',
      },
      {
        q: 'Why is `Image|contains: cmd` a logic bug rather than a detection?',
        options: [
          'The contains modifier enforces case sensitivity and therefore misses uppercase CMD.EXE',
          'The contains modifier only parses directory strings rather than executable filenames',
          'Windows process events store cmd exclusively in uppercase inside normalized log fields',
          'Substring matching hits runcmd.exe or cmdlet.exe; endswith anchors the real binary',
        ],
        answer: 3,
        explain: 'Substring matching triggers on unrelated binaries containing the characters "cmd" (such as runcmd.exe or cmdlet.exe). Use `Image|endswith: \'\\cmd.exe\'` combined with parent/argument context for accurate behavior matching.',
        hint: 'What else contains the letters c-m-d?',
      },
      {
        q: 'A rule needs "more than 5 events in 10 minutes per host". What is Sigma\'s honest position?',
        options: [
          'Duplicate the identical selection block five times inside a single detection clause',
          'Base rules are stateless; use Sigma 2.x correlation rules or SIEM-native thresholds',
          'Write a standard single-event selection and add an inline `|count` string modifier',
          'Rely on every legacy backend converting stateful sliding windows with zero config',
        ],
        answer: 1,
        explain: 'Base Sigma detection rules match single stateless events. Sigma Specification 2.0/2.1 adds companion correlation rules (`event_count`, `value_count`, `temporal`, `temporal_ordered`), though where backends lack full support thresholds remain SIEM-native and documented.',
        hint: 'Re-read "What Sigma is not" — memory, aggregation, baselines.',
      },
      {
        q: 'An engineer drafts a Sigma YAML rule. What actually proves it is portable to your SIEM backend?',
        options: [
          'Reviewing the compiled query diff plus running positive and negative test fixtures',
          'Validating the raw YAML schema alone, since valid Sigma syntax guarantees portability',
          'Checking the rule UUID, which pySigma backends resolve into native schemas globally',
          'Confirming the ATT&CK tags match standard identifiers understood across SIEM vendors',
        ],
        answer: 0,
        explain: 'Field mappings, case-sensitivity rules, and logsource transforms live inside the pySigma processing pipeline. Portability is only proven empirically by inspecting the generated SPL/KQL diff and passing positive/negative test events.',
        hint: 'Which layer broke the two fields in the worked case?',
      },
      {
        q: 'When shipping a new Sigma or KQL detection rule, what belongs in its accompanying test set?',
        options: [
          'Positive attack events alone demonstrating the target technique triggers an alert',
          'A single staging-console screenshot capturing the alert badge inside the SIEM UI',
          'Positive events plus negative FP cases, including substring and tokenizer edge traps',
          'A raw vendor packet capture sample verifying wire-level protocol parser conformance',
        ],
        answer: 2,
        explain: 'Positive events prove recall; negative events guard precision by encoding expected false positives and tokenizer/substring traps (such as `runcmd.exe`). Without negative fixtures, regressions ship silently.',
        hint: 'What did the runcmd.exe case prove about negative tests?',
      },
    ],
  },
  {
    id: 'det-04',
    questions: [
      {
        q: 'What does console-edit rule management cost a team over two years?',
        options: [
          'Minor runtime query slowdowns with otherwise unchanged detection quality and hygiene',
          'Slower promotion speed offset by stronger informal peer reviews inside the web UI',
          'Zero measurable debt, because native web consoles are the vendor-supported workflow',
          'Rule sprawl with no history, owner, or review, letting edits erase prior fixes silently',
        ],
        answer: 3,
        explain: 'Console-only editing breeds undocumented snowflakes: duplicate rules, dead log sources, ownerless alerts, and unrecorded hotfixes that silently wipe earlier tuning. Detection-as-code in Git restores history, review, and tests.',
        hint: 'What did the export of 340 console rules actually contain?',
      },
      {
        q: 'In a detection-as-code repository, what is the role of a "negative event" inside CI tests?',
        options: [
          'A corrupted JSON log record verifying that SIEM ingestion parsers drop malformed data',
          'A benign event from the spec FP list that must not fire across every pull-request run',
          'An inverted alert payload testing whether SOAR playbooks reverse false-positive tags',
          'A synthetic flood replay measuring query stability under ten-times peak ingest load',
        ],
        answer: 1,
        explain: 'Negative events turn documented false positives and exclusion edge cases into automated regression tests executed on every PR, ensuring future edits never re-introduce known noise.',
        hint: 'Where do the spec\'s promised exclusions go to become permanent?',
      },
      {
        q: 'During continuous monitoring, how do canary (synthetic) events protect the detection pipeline?',
        options: [
          'Scheduled replays must fire their rule; silence flags a broken pipeline immediately',
          'Continuous synthetic floods benchmark backend KQL and SPL search latency budgets',
          'Controlled test alerts raise monthly ticket volume metrics to justify analyst staffing',
          'Automated replay fixtures permanently replace unit schema tests inside CI pipelines',
        ],
        answer: 0,
        explain: 'Canaries act as end-to-end health probes: they must trigger on schedule. When a canary stops firing, the pipeline broke (ingestion, mapping, or scheduler) — not that adversaries stopped attacking.',
        hint: 'What does silence from a canary actually indicate?',
      },
      {
        q: 'A rule melts the queue at 02:00. What does detection-as-code make the fix look like?',
        options: [
          'An untracked emergency console edit applied hastily by whichever analyst is on duty',
          'Disabling all SIEM correlation alerting globally until the morning stand-up review',
          'A git revert and automated deploy taking minutes with full audit trail preserved',
          'Opening an urgent vendor support ticket requesting a manual hotfix on the cluster',
        ],
        answer: 2,
        explain: 'With detection-as-code, rollback is a clean `git revert` through CI/CD — completing in minutes with full attribution, review history, and a permanent record of why the rule rolled back.',
        hint: 'The lesson times this fix. How long did it take?',
      },
      {
        q: 'In the 340-rule migration, why did the rule count drop by a third before any new detection was written?',
        options: [
          'Legacy detections were purged blindly so migration metrics appeared leaner to audits',
          'Rules failing first-pass YAML linting were silently deleted without owner review',
          'SIEM license ceilings capped total active rules allowed during the cutover window',
          'Export triage stripped 61 duplicates and 40 dead-source rules before writing new code',
        ],
        answer: 3,
        explain: 'Triaging exported console rules before migrating removes obvious dead weight: deduplicating overlaps, retiring dead log sources, and quarantining ownerless rules trims noise before engineering new coverage.',
        hint: 'Which two categories did the triage remove wholesale?',
      },
    ],
  },
  {
    id: 'det-05',
    questions: [
      {
        q: 'Why do family rules favor structural traits over unique strings?',
        options: [
          'Plaintext string atoms always evaluate slower in YARA-X than PE-module calls',
          'Unique strings vanish on recompile; imports and structure survive tool rebuilds',
          'YARA and YARA-X conditions prohibit mixing ASCII string sets with PE headers',
          'Structural conditions mathematically eliminate every possible benign false match',
        ],
        answer: 1,
        explain: 'Build-specific strings (C2 URLs, campaign paths) die on the next compile. Durable YARA/YARA-X family rules combine 2–3 independent structural traits — import profiles, section traits, and code conventions — that survive rebuilds.',
        hint: 'What happens to a unique string when the author rebuilds?',
      },
      {
        q: 'Why is the `uint16(0) == 0x5A4D` MZ gate placed before pe-module calls?',
        options: [
          'Most scanned files are non-PE, so gating avoids costly PE parsing on every text file',
          'Checking the MZ header silently unpacks compressed payloads for subsequent parsing',
          'The YARA and YARA-X `pe` module throws a compile error unless MZ bytes appear first',
          'Global rule syntax requires magic-byte assertions on line one of every condition',
        ],
        answer: 0,
        explain: 'Short-circuit ordering (cheap header gate -> fast strings -> expensive module evaluation) keeps scans fast across huge corpora in both YARA and YARA-X, preventing CPU spikes that turn endpoint scans into outages.',
        hint: 'What fraction of a typical scan corpus is actually PE?',
      },
      {
        q: 'What does the benign-corpus test protect against that sample testing cannot?',
        options: [
          'Worst-case regular-expression backtracking regressions inside endpoint scanners',
          'Quarterly signature aging and rule-retirement review deadlines across repositories',
          'False positives on legitimate software sharing traits like common mutex naming',
          'Automated packer rotation introduced between consecutive malware family builds',
        ],
        answer: 2,
        explain: 'Malware sample sets prove the rule hits the threat; a large goodware corpus proves it stays quiet on clean installers, golden images, and internal tools. Shared conventions like mutex prefixes collide routinely.',
        hint: 'What matched in the 10k benign corpus on the first run?',
      },
      {
        q: 'The retrohunt over 90 days found 9 extra family samples, three predating the first incident. What did that change?',
        options: [
          'It confirmed the rule was overly generic and required immediate narrowing before use',
          'It flagged the newly written family rule invalid for active production deployments',
          'It automatically generated a mandatory external breach-notification filing package',
          'It re-dated the campaign start earlier and fed concrete historical intel back to CTI',
        ],
        answer: 3,
        explain: 'Retrohunting answers "where has this family already appeared?" Discovering pre-incident samples re-dates campaign dwell time and hands CTI concrete intelligence far beyond future alerting.',
        hint: 'What did the three pre-incident samples establish?',
      },
      {
        q: 'The vendor-labeled cousin matched the import trait but not the mutex. What was the right call?',
        options: [
          'Broaden the mainline condition immediately to match both variants under one rule',
          'Keep the strict rule tight and track the cousin for its own separate family rule',
          'Discard the shared import trait completely because it lacked universal uniqueness',
          'Retire the entire YARA rule immediately as unreliable for production scanning',
        ],
        answer: 1,
        explain: 'Broadening a tight rule to absorb a vendor label sacrifices precision for noise. Split cleanly: keep the mainline rule accurate and author a dedicated evidence-backed rule for the cousin when justified.',
        hint: 'Split or broaden — which did the lesson choose and why?',
      },
    ],
  },
  {
    id: 'det-06',
    questions: [
      {
        q: 'What does atomic technique validation prove that a rule\'s YAML test set cannot?',
        options: [
          'That real host behavior reaches the rule through live ETW/eBPF and SIEM mappings',
          'That the raw Sigma YAML syntax compiles cleanly into valid backend SPL or KQL code',
          'That the deployed rule will maintain zero false positives across production fleets',
          'That automated SOAR tickets route alerts to the correct regional analyst shift queue',
        ],
        answer: 0,
        explain: 'Static YAML unit tests validate query logic against idealized mock events. Atomic emulation verifies the real end-to-end pipeline — OS telemetry (ETW/Sysmon/eBPF), shipping, parsing, field normalization, and rule matching.',
        hint: 'Which failure class lives between YAML tests and production?',
      },
      {
        q: 'In the purple drill, which stages were measured beyond the rule firing?',
        options: [
          'Pure SIEM query execution latency across cold versus hot index storage tiers',
          'Overall SOC analyst staffing headcount and twenty-four-hour shift rotation depth',
          'Event arrival, detection fire, alert routing, and analyst verdict with timestamps',
          'External adversary prevalence rates sourced from vendor annual threat summaries',
        ],
        answer: 2,
        explain: 'Purple drills validate the entire detection system — telemetry arrival, rule evaluation, queue routing, and analyst verdict accuracy — because routing and triage break more often than query syntax.',
        hint: 'Four stages, four timestamps — which two were human?',
      },
      {
        q: 'The drill found variant 3 did not fire. What kind of failure was it?',
        options: [
          'A pipeline ingestion failure dropping telemetry before reaching the SIEM index',
          'A queue-routing defect sending the generated alert to an unmonitored test inbox',
          'A dead collector agent outage on the designated staging emulation workstation',
          'A detection-logic gap where the aged tooling list missed the current wrapper path',
        ],
        answer: 3,
        explain: 'Because the raw telemetry arrived on time yet failed to match, the drill isolated a logic/selection gap rather than a pipeline outage — routing the fix cleanly to rule maintenance.',
        hint: 'Did the event arrive? Then what failed?',
      },
      {
        q: 'Why do canary files and honeytokens have 100% precision by construction?',
        options: [
          'Dedicated Tier-3 responders manually approve every matching event before alerting',
          'No legitimate workflow touches them, so every recorded interaction is anomalous',
          'They deploy solely inside isolated staging labs stripped of normal user traffic',
          'They combine adaptive machine-learning anomaly baselines across peer user groups',
        ],
        answer: 1,
        explain: 'Canary files and honeytokens carry zero benign business purpose; any access is wrong by design, giving near-100% precision while simultaneously proving pipeline liveness.',
        hint: 'What is the benign use of a canary file in a share?',
      },
      {
        q: 'How does "validated coverage" differ from paper coverage in a detection program?',
        options: [
          'Validated coverage proves firing via atomic/purple drills, always trailing claims',
          'Validated coverage reflects ATT&CK rows approved verbally by change-review boards',
          'Validated coverage counts only rules scoped exclusively to critical server subnets',
          'Validated coverage relies solely on vendor-issued matrix badges inside brochures',
        ],
        answer: 0,
        explain: 'Paper coverage counts rules mapped in a registry; validated coverage counts only the subset proven to fire on production-equivalent telemetry during atomic or purple testing. The gap guides next quarter\'s work.',
        hint: 'Which number was smaller after the worked drill?',
      },
    ],
  },
  {
    id: 'det-07',
    questions: [
      {
        q: 'Which question routes a false positive to the correct fix?',
        options: [
          'How many total raw alert tickets did this rule generate over the past seven days',
          'Which detection engineer originally merged the initial YAML file into the repo',
          'Would a reasonable defender predict this benign event from the spec FP column?',
          'Which priority severity badge currently sits attached to the generated alert body',
        ],
        answer: 2,
        explain: 'Unpredicted benign match -> tuning gap (tighten logic). Predicted & authorized -> exclusion with owner evidence. Malicious despite looking familiar -> incident (fix triage, never tune out real threats).',
        hint: 'The three-cause routing hinges on predictability from the spec.',
      },
      {
        q: 'Why is "exclude any process whose parent is SCCM.exe" more dangerous than "exclude SCCM from package cache paths"?',
        options: [
          'Filtering strictly on parent process name executes noticeably slower in SPL/KQL',
          'Package-cache paths rotate unpredictably across routine monthly agent upgrades',
          'Parent-name negation operators cannot compile cleanly through pySigma pipelines',
          'Parent-only exclusions blind impersonators; path-scoped rules keep abuse visible',
        ],
        answer: 3,
        explain: 'Always exclude the narrowest benign shape (path, signer, exact task), never an entire process family. Broad parent-name exclusions let attackers hiding inside or impersonating the parent evade detection cleanly.',
        hint: 'What else has an SCCM parent?',
      },
      {
        q: 'In detection engineering operations, what does the term "exclusion budget" describe?',
        options: [
          'A hard repository limit capping total exclusion lines permitted per Sigma rule',
          'Explicit precision targets and tracked FP hours treating noise as a conscious cost',
          'Total calendar sprint hours reserved for quarterly SOC tuning maintenance cycles',
          'Maximum hot-storage disk quota assigned to archived suppressed telemetry events',
        ],
        answer: 1,
        explain: 'An exclusion budget makes tradeoffs explicit: accepting 6 analyst-hours/week for a high-risk technique is a deliberate decision, whereas untracked alert noise silently bleeds SOC capacity.',
        hint: 'Which currency made the tradeoff legible to finance?',
      },
      {
        q: 'How does the regression test set protect recall during tuning?',
        options: [
          'Requiring every tuning edit to still fire atomic sets and past real intrusions',
          'Mandating dual senior-analyst approvals before merging any exclusion pull request',
          'Restricting every production detection rule to a single exclusion block per file',
          'Triggering automated alerts whenever measured rule precision dips below 100 percent',
        ],
        answer: 0,
        explain: 'Folding atomic emulations and artifacts from real past intrusions into CI positive tests guarantees that future exclusions never quietly blind the rule to attacks you already care about.',
        hint: 'What happened to the actual intrusion from two weeks ago?',
      },
      {
        q: 'What is the correct lifecycle for an exclusion after it is created?',
        options: [
          'Keep exclusions permanently untouched because approved tuning reflects fixed truth',
          'Defer exclusion reviews until the parent detection rule enters full retirement',
          'Track owner, evidence, and expiry date, reviewing quarterly to keep or delete it',
          'Auto-renew every active exclusion entry annually unless an incident hits its path',
        ],
        answer: 2,
        explain: 'Environments drift and every exclusion can decay into a coverage hole. Logging owner, justification evidence, and a mandatory quarterly review date keeps exclusions honest.',
        hint: 'What does the lesson say every exclusion gets at birth?',
      },
    ],
  },
  {
    id: 'det-08',
    questions: [
      {
        q: 'Why do config URLs from a threat report make poor detection logic?',
        options: [
          'Standard SIEM engines lack parsing support for matching extracted HTTP URL strings',
          'Outbound proxy filters already block every URL published inside vendor reports',
          'Published URL indicators routinely generate excessive true-positive alert fatigue',
          'URLs match one ephemeral build while durable behavior survives rotated domains',
        ],
        answer: 3,
        explain: 'Adversaries rotate C2 domains and URLs rapidly. Extract durable mechanics (e.g., Office parent spawning script host from writable paths) for standing rules, and reserve raw URLs for historical retrohunt sweeps.',
        hint: 'What did the worked case reject as rule material — and why?',
      },
      {
        q: 'A report yields a behavior your telemetry cannot see at any logging level. Where does it go?',
        options: [
          'Into the active threat-hunt queue anyway to see if unrelated logs catch pieces',
          'Into the priced data-requirement backlog as an honest zone-one coverage gap',
          'Into the global rule exclusion registry documenting why no alert can trigger yet',
          'Back to CTI marked as a rejected vendor report lacking valid operational utility',
        ],
        answer: 1,
        explain: 'Mapping candidates against the coverage map exposes uncollectable behaviors immediately. Convert them into scoped, priced telemetry requirements rather than burning hunt hours on missing data.',
        hint: 'Which zone of the coverage map does this land in?',
      },
      {
        q: 'What does the "generalization is the value" principle mean for an intel-driven rule?',
        options: [
          'Target durable technique mechanics and label what generalized beyond the report',
          'Widen selection clauses broadly enough to fire on any suspicious scripting binary',
          'Strip every adversary, campaign, and report reference permanently from rule tags',
          'Translate each vendor command-line string verbatim into its own dedicated rule',
        ],
        answer: 0,
        explain: 'Flags and paths change while underlying execution physics endure. Generalize to catch the next variant, and document the generalization explicitly so future reviewers know what the rule covers.',
        hint: 'What must be on the label alongside the generalization?',
      },
      {
        q: 'In the worked report case, what did the IOC sweep add that the behavioral rules did not?',
        options: [
          'Superior precision against future variants running newly compiled loader payloads',
          'Full replacement coverage compensating for missing endpoint process telemetry',
          'Retrospective proof of prior visits — two proxy hits 40 days before the report',
          'High-confidence attribution tying the observed intrusion to a named actor group',
        ],
        answer: 2,
        explain: 'IOCs look backward (sweeping historical logs for past exposure); behavioral rules look forward. Finding pre-report proxy hits validates the exact division of labor between sweeps and rules.',
        hint: 'The sweep found something 40 days old. What kind of value is that?',
      },
      {
        q: 'What is the hallmark of a mature intel-driven rule at its aging review?',
        options: [
          'It continues alerting solely on the original campaign artifacts quoted verbatim',
          'It was retired automatically once the initial vendor blog reached 90 days old',
          'Its title preserves the original vendor campaign codename as the primary anchor',
          'It evolved into a standing behavior-generic rule surviving actor tooling updates',
        ],
        answer: 3,
        explain: 'Mature intel rules migrate from "Actor X, Tool Y, March" to durable behavioral detections tagged with multiple actors — tracking stable adversary mechanics long after one campaign fades.',
        hint: 'Which direction do the best rules migrate over versions?',
      },
    ],
  },
]

/** Module assessments (rewinds) — 5 questions per module. */
export const DET_REWIND_QUIZZES: QuizBankEntry[] = [
  {
    id: 'det401-m1',
    questions: [
      {
        q: 'Order the lifecycle stages the lesson teaches for a new detection.',
        options: [
          'Author, propose, deploy, and schedule a post-deployment efficacy review later',
          'Proposal, authoring, review, staging, deploy, efficacy, tuning, and retirement',
          'Author, unit-test, deploy straight to paging, document wiki, and mark finished',
          'Spec, deploy to paging, tune live queue, run staging week, then peer-review it',
        ],
        answer: 1,
        explain: 'Each stage carries a concrete artifact — spec, rule, peer notes, staging metrics, efficacy review, tuning changelog, and retirement memo — keeping unpaid debt out of the SOC queue.',
        hint: 'Which stage comes before any query is written?',
      },
      {
        q: 'What did the staging week reveal about the static version of the IR-learning rule?',
        options: [
          'It produced 40 alerts/day; adding rarity brought staging down to 0.4/day cleanly',
          'It completely failed to match the emulated attack technique in staging telemetry',
          'Multiple referenced schema columns were absent from every production forwarder',
          'Its exact YAML logic duplicated a legacy production rule already running live',
        ],
        answer: 0,
        explain: 'Staging caught the gap between spec expectations and real volume. Adding rarity filtering reduced volume from 40/day to 0.4/day inside budget without sacrificing technique detection.',
        hint: 'What number forced the redesign before arming?',
      },
      {
        q: 'Which two field assumptions did peer review catch in the worked rule?',
        options: [
          'Malformed ISO timestamp strings and a missing alert severity metadata header',
          'Inconsistent path casing across drives and an unpopulated file-hash column',
          'Missing writable-path enrichment on older servers plus event/ingest time skew',
          'Unmapped device hostname fields paired with an outdated SIEM index identifier',
        ],
        answer: 2,
        explain: 'Peer review caught silent fleet-coverage loss (missing enrichment on older servers) and window math affected by event-time vs ingest-time skew — cheap fixes before arming.',
        hint: 'One was about fleet coverage, one about time.',
      },
      {
        q: 'In the telemetry catalog, what does a source logging level actually grade?',
        options: [
          'The default alert severity assigned to detections consuming that data feed',
          'Monthly ingestion license tier billed per gigabyte by the SIEM vendor contract',
          'Mandatory cold-tier compliance retention duration enforced on the log archive',
          'Per-event capability — presence versus enriched fields versus behavioral depth',
        ],
        answer: 3,
        explain: 'Logging levels describe what detections a source can realistically support: Level-1 presence cannot back command-line logic, whereas Level-2+ enriched telemetry can.',
        hint: 'It is about what the source can detect, not what it costs.',
      },
      {
        q: 'The DNS gap after an incident became which deliverable?',
        options: [
          'A brief memo asking platform teams to broadly improve network visibility soon',
          'A priced requirement naming events, fields, retention, volume, and unlocked rules',
          'A brittle stop-gap detection authored against incomplete legacy firewall logs',
          'An escalated vendor support ticket requesting free DNS logging feature add-ons',
        ],
        answer: 1,
        explain: 'Effective coverage work ends in an engineerable spec: exact events/fields, retention target, estimated GB/day volume, and the named detections unlocked so teams can budget and build.',
        hint: 'What closed the review item — a memo or a spec?',
      },
    ],
  },
  {
    id: 'det401-m2',
    questions: [
      {
        q: 'Which Sigma condition composes two required facets (execution AND location)?',
        options: [
          'sel_exe and sel_path — requiring both behavioral facets to match on one event',
          'selection1 or selection2 — firing whenever either standalone facet appears',
          '1 of selection* — matching any single selection defined inside the YAML block',
          'them | count() > 1 — legacy syntax counting matched selections per log batch',
        ],
        answer: 0,
        explain: 'Compound behaviors combine trigger plus context via `and`. `or` models interchangeable variants, while `1 of` selects across parallel alternative blocks.',
        hint: 'Trigger plus context — which boolean joins them?',
      },
      {
        q: 'In a Sigma detection rule, what does the `|base64offset|contains` modifier accomplish?',
        options: [
          'Hashes the target field string before comparing against stored hex signatures',
          'Base64-decodes the YAML rule condition itself prior to compiling backend queries',
          'Generates all three Base64 byte-alignment offsets to match embedded substrings',
          'Anchors the encoded pattern match strictly to offset zero of the command field',
        ],
        answer: 2,
        explain: '`base64offset` produces the three possible Base64 byte-alignment shifts (0, 1, 2 bytes) so a substring matches regardless of position inside a larger encoded blob. For UTF-16LE (PowerShell `-EncodedCommand`), chain `wide|base64offset|contains`.',
        hint: 'Why one offset is not enough for base64 strings.',
      },
      {
        q: 'Before merging a Sigma PR, which rule properties does the CI lint stage validate?',
        options: [
          'Live production query latency and distributed shard balance across hot indexes',
          'Historical analyst triage verdict precision recorded across prior alert cycles',
          'Vendor SIEM subscription tier entitlement needed to deploy correlation addons',
          'Required YAML fields, UUID uniqueness, valid ATT&CK tags, and falsepositives',
        ],
        answer: 3,
        explain: 'Lint checks file structure and metadata hygiene (required keys, unique IDs, valid ATT&CK v20.2 tags such as TA0005/TA0112 and T1685, falsepositives); unit tests check logic; compile checks validate backend conversion.',
        hint: 'Lint is about the file, not the logic.',
      },
      {
        q: 'What made the near-miss in the migration story (11-day silent rule death)?',
        options: [
          'An on-call responder accidentally toggled the production rule off after shift',
          'An upstream log schema rename made the selection a no-op with zero error logs',
          'A lapsed vendor content-pack license suspended scheduled search evaluations',
          'An unannounced index rollover purged hot partitions holding detection lookups',
        ],
        answer: 1,
        explain: 'Silent schema drift throws no parser errors — the query simply returns zero rows forever. Schema contract tests, canary replays, and fire-rate monitors exist precisely to catch silent death.',
        hint: 'What changed in the data that nothing announced?',
      },
      {
        q: 'During migration batch one, why should teams freeze direct SIEM console edits?',
        options: [
          'So changes flow only through Git, with drift checks catching out-of-band edits',
          'Because direct console edits incur extra metered API charges per modified rule',
          'Because SIEM vendors permanently lock web consoles read-only after Git imports',
          'To force Tier-1 alert responders to review every alert directly inside GitHub',
        ],
        answer: 0,
        explain: 'Without a console freeze and state-sync drift detection, ad-hoc UI edits quickly fork production away from Git, re-creating snowflakes and silently reverting reviewed fixes.',
        hint: 'What will someone eventually do in the console anyway?',
      },
    ],
  },
  {
    id: 'det401-m3',
    questions: [
      {
        q: 'Which trait set did the YARA family rule choose — and which did it reject?',
        options: [
          'Volatile config URLs plus compile timestamps; rejected shared mutex prefixes',
          'Raw file size plus section entropy; rejected all ASCII and wide text strings',
          'Mutex prefix plus import-profile structure; rejected ephemeral config URLs',
          'Commercial packer stub plus file extension; rejected PE import-table traits',
        ],
        answer: 2,
        explain: 'Combining independent structural traits (mutex prefix + PE import profile) survives recompiles, whereas build-specific config URLs rotate away with infrastructure churn.',
        hint: 'Which artifacts survive the author rebuilding the tool?',
      },
      {
        q: 'What did the benign-corpus run find on first execution, and what was done?',
        options: [
          'Zero benign hits across 10k clean files; shipped the initial rule unchanged',
          'Eleven widespread system matches; retired the family rule permanently as noisy',
          'An active malware sample embedded in goodware; halted all CI scans overnight',
          'Two clean installers sharing the mutex; added a differentiator and re-ran clean',
        ],
        answer: 3,
        explain: 'Benign-corpus testing exists to catch collisions before deployment. Adding an independent byte differentiator eliminated the two installer false positives cleanly.',
        hint: 'Which legitimate family collided with the mutex prefix?',
      },
      {
        q: 'What does "validated coverage" require beyond the registry claim?',
        options: [
          'A formal vendor marketing attestation certifying broad framework compliance',
          'Atomic or purple drills proving live firing on production-equivalent telemetry',
          'Ninety consecutive calendar days showing zero false-positive queue alerts',
          'Signed approval from the enterprise architecture committee during reviews',
        ],
        answer: 1,
        explain: 'Registry tags are unverified claims; atomic and purple testing proves the rule actually fires against real behavior on production-equivalent logging pipelines.',
        hint: 'What did the drill do to the family\'s coverage claim?',
      },
      {
        q: 'In the drill, the LOLBin-wrapper variant failed while two variants passed. Why is that a valuable outcome?',
        options: [
          'It surfaced the exact gap between claimed coverage and the new wrapper shape',
          'It demonstrated purple-team drills waste time testing obscure lab edge cases',
          'It proved the isolated staging host suffered an unlogged OS kernel outage',
          'It confirmed the underlying detection threshold required stricter throttling',
        ],
        answer: 0,
        explain: 'Catching an aged wrapper list turns a false paper claim into a concrete, measurable tuning ticket — closing the gap before an adversary exploits the exact same variant.',
        hint: 'What had changed since the rule was written?',
      },
      {
        q: 'Why do detection engineers target ~100% precision on canary and honeytoken rules?',
        options: [
          'Canary storage infrastructure consumes prohibitive enterprise licensing fees',
          'Canary notifications bypass Tier-1 queues and page executive leadership first',
          'Any touch is unauthorized by design, so noise or silence signals broken logic',
          'Canary rules omit exception syntax entirely across standard SIEM rule engines',
        ],
        answer: 2,
        explain: 'Zero benign workflows touch a canary or honeytoken: every hit is high-signal by construction, and scheduled-probe silence exposes pipeline failure immediately.',
        hint: 'What benign activity could ever touch a honeytoken?',
      },
    ],
  },
  {
    id: 'det401-m4',
    questions: [
      {
        q: 'The backup-agent FPs were held at "tuning-gap" classification until when?',
        options: [
          'Until the active two-week engineering tuning sprint reached scheduled closure',
          'Until the owning team formally confirmed the agent to prevent ownerless skips',
          'Until the noisy parent detection rule entered formal quarterly retirement review',
          'Until two additional weeks of raw staging telemetry finished collecting cleanly',
        ],
        answer: 1,
        explain: 'Classifying an alert as "authorized activity" requires a verified owning team and documented evidence — preventing unowned exclusions from hiding real attacker tools.',
        hint: 'What was missing before the classification could change?',
      },
      {
        q: 'What did the blast-radius review compare between the two exclusion designs?',
        options: [
          'CPU benchmark runtime of evaluating string-contains versus regex filters live',
          'Total Tier-1 analyst training hours required to memorize each new exception',
          'Cold-storage volume savings realized after dropping excluded telemetry events',
          'Rule blast radius — broad SCCM name hit three rules; cache path hit just one',
        ],
        answer: 3,
        explain: 'Shared lookup lists propagate exclusions sideways across unrelated rules. Checking blast radius showed the broad SCCM-name filter impacted three rules, whereas the shape-based cache path affected only one.',
        hint: 'Which design would other rules have inherited?',
      },
      {
        q: 'In intel extraction, what determines whether a report candidate becomes a rule, a dependency note or a telemetry requirement?',
        options: [
          'Threat-model fit multiplied by coverage-map feasibility and expected precision',
          'The report publication date paired with the commercial vendor brand reputation',
          'Total raw IOC indicator count appended inside the report appendix spreadsheet',
          'Whether the attributed intrusion cluster carries a widely publicized codename',
        ],
        answer: 0,
        explain: 'Scoring candidates by threat-model applicability, telemetry feasibility (coverage-map zone), and expected precision prevents wasting cycles writing rules for missing telemetry.',
        hint: 'Three factors — one of them comes straight from the coverage map.',
      },
      {
        q: 'Why must the generalization be labeled on an intel-driven rule?',
        options: [
          'To ensure proper public copyright credit flows back to the original reporter',
          'Because vendor SIEM schemas reject YAML commits lacking freeform comment tags',
          'So future reviewers see what shape it tracks beyond one expired actor campaign',
          'To pass quarterly exclusion-budget audits mandated for high-volume rule sets',
        ],
        answer: 2,
        explain: 'Unlabeled generalization confuses future maintainers: six months later nobody knows whether the rule detects one dead campaign or a broad technique shape, stalling safe aging reviews.',
        hint: 'What happens at the 90-day aging review without the label?',
      },
      {
        q: 'What closed the loop back to CTI in the worked intel case?',
        options: [
          'An automated request asking the vendor team to supply additional raw hash IOCs',
          'Two rules, one telemetry requirement, and the 40-day pre-report proxy finding',
          'A follow-up request asking analysts to re-detonate binaries in a fresh sandbox',
          'A formal complaint flagging low indicator freshness across the original report',
        ],
        answer: 1,
        explain: 'Specific operational feedback — what shipped, what telemetry lacked, and historical hits discovered (40 days pre-report) — sharpens future threat-intelligence collection and targeting.',
        hint: 'Which historical finding went back up the chain?',
      },
    ],
  },
]
