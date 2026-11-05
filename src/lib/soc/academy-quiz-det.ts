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
          'A script — optimized for runtime and error handling',
          'A product — with owner, version, test results and retirement criteria',
          'A compliance control — reviewed only at audit time',
          'A query — with performance as the only quality axis',
        ],
        answer: 1,
        explain: 'The lifecycle\'s core reframe: rules are products with owners, versions, reviews and retirement. Every stage skipped moves cost into the alert queue where it compounds daily.',
        hint: 'The lesson\'s opening sentence — what is a rule, not a query?',
      },
      {
        q: 'What does it mean when the spec\'s false-positive column cannot be filled in?',
        options: [
          'The rule will have no false positives — ship it',
          'The author has not understood their own logic; the analysts who inherit it will pay in verdict quality',
          'The telemetry does not support the rule',
          'The rule needs a higher threshold',
        ],
        answer: 1,
        explain: 'The FP set is the understanding test: if you cannot name the benign activity your logic will trip on, you do not yet know what you built — and the queue will teach you at scale.',
        hint: 'The spec discipline section is explicit about what an empty FP column means.',
      },
      {
        q: 'Why does the lesson insist on a shadow (staging) week before arming a rule?',
        options: [
          'To satisfy change-management paperwork',
          'One weekday proves nothing about Sunday batch jobs and month-end noise — a measured week is the cheapest honest truth about the FP rate',
          'To let the SIEM indexes warm up for the new rule',
          'Because dual-running rules is required for recall',
        ],
        answer: 1,
        explain: 'The staging FP rate measured over a real week is the truth about the rule; the worked case\'s static version showed 40 alerts/day in staging and was re-joined with rarity before arming.',
        hint: 'What does a single weekday miss that a week catches?',
      },
      {
        q: 'When a detection rule is retired, what must ship with the disable action?',
        options: [
          'Immediate deletion of its test artifacts and history',
          'A retirement memo naming what, if anything, replaced it',
          'A severity downgrade instead of removal',
          'Reassignment to a different owning analyst',
        ],
        answer: 1,
        explain: 'Retirement is a first-class outcome with an artifact: the memo preserves the history and the coverage decision — a rule kept alive at zero precision is a tax on every shift.',
        hint: 'The lesson calls retirement a first-class outcome — with what artifact?',
      },
      {
        q: 'Which metric pair does the lesson say a SOC director actually cares about from detection work?',
        options: [
          'Rules written per sprint and commit velocity',
          'Coverage gained per analyst-hour and FP hours removed',
          'SIEM license utilization and index sizes',
          'Alert volume trends week over week',
        ],
        answer: 1,
        explain: 'Rule-count is the vanity metric; the real outputs are coverage gained per analyst-hour and FP hours removed — the worked case\'s closing argument reframes exactly this.',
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
          'The rule throws an ingestion error on those hosts',
          'The rule silently no-ops or degrades — which is why every registry entry names its required logging level',
          'The SIEM auto-upgrades the source to Level 2',
          'The rule fires with empty command lines',
        ],
        answer: 1,
        explain: 'Level-1 sources lack the enrichment fields the logic needs — silent failure, not error. The registry\'s required-logging-level label exists so nobody is surprised by the incident.',
        hint: 'The failure mode is silence, not an error message.',
      },
      {
        q: 'On the ATT&CK coverage map, which zone is the cheapest source of new detections?',
        options: [
          'Telemetry-blind — collect more sources',
          'Supported-but-undetected — the events already arrive and nothing watches them',
          'Covered — tune existing rules',
          'Deprecated — techniques actors abandoned',
        ],
        answer: 1,
        explain: 'Zone two needs no procurement, no platform work — just authoring against events you already collect. Zone one requires data-source requirements priced against the threat model.',
        hint: 'Where does coverage cost nothing but an engineer\'s week?',
      },
      {
        q: 'Which data-quality failure silently breaks sequence correlation in investigations?',
        options: [
          'Duplicate event ingestion',
          'Clock skew between sources — auth-then-execution timelines order wrongly',
          'Over-retention of old logs',
          'Excessive field enrichment',
        ],
        answer: 1,
        explain: 'Skew makes timelines lie; dropped events break thresholds; schema drift turns rules into no-ops. The lesson\'s defenses: ingestion monitors, schema tests in CI, time-sync as an SLO.',
        hint: 'What makes an auth-then-execution story read backwards?',
      },
      {
        q: 'What makes a data-source requirement implementable by a platform team?',
        options: [
          'A vendor quote and a urgency rating',
          'Source, events/fields, retention, expected volume, and the named detections it unlocks',
          'An ATT&CK reference and a slide',
          'A ticket saying "enable Sysmon everywhere"',
        ],
        answer: 1,
        explain: '"Enable Sysmon everywhere" is not a requirement. Volume vs value stated with named unlocks is — that is what the worked DNS case produced.',
        hint: 'The worked case priced the DNS requirement with which elements?',
      },
      {
        q: 'Which failure mode does per-source ingestion-volume monitoring catch first?',
        options: [
          'Attacker tampering with agent configurations',
          'The dead agent or silent source outage — the most common "detection failure" you will ever triage',
          'Excessive field enrichment cost',
          'Duplicate event ingestion',
        ],
        answer: 1,
        explain: 'Dropped events and dead agents masquerade as detection failures; the volume monitor is the alarm that keeps the pipeline honest — the lesson\'s dull-but-decisive defense.',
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
          'A hash of the rule content for integrity checks',
          'A permanent tracking key that survives renames and backend moves — the registry\'s join key',
          'The rule\'s priority in the SIEM queue',
          'The mapping to the SIEM\'s internal rule id',
        ],
        answer: 1,
        explain: 'The UUID survives title changes, tuning and backend migrations — it is the identity that registries and test sets reference. Content changes; the id does not.',
        hint: 'What stays constant while everything else evolves?',
      },
      {
        q: 'Why is `Image|contains: cmd` a logic bug rather than a detection?',
        options: [
          'contains is case-sensitive and misses CMD.EXE',
          'contains is substring matching — it matches runcmd.exe and ,cmdlet; endswith anchors the real binary name',
          'contains only works on path fields, not names',
          'cmd must be uppercase to match Windows binaries',
        ],
        answer: 1,
        explain: 'The modifier trap: substring semantics match anything containing the token. endswith plus a security-relevant facet (parent, path) is the behavior-accurate shape.',
        hint: 'What else contains the letters c-m-d?',
      },
      {
        q: 'A rule needs "more than 5 events in 10 minutes per host". What is Sigma\'s honest position?',
        options: [
          'Express it natively — Sigma supports windowed aggregation portably',
          'Sigma has no memory — thresholds belong to the SIEM-native layer, stated honestly in the registry',
          'Express it with |count in the selection modifiers',
          'Duplicate the selection five times to count five events',
        ],
        answer: 1,
        explain: 'The format has no state across events and no portable aggregation. The design says so: portable behavior candidate in Sigma, threshold natively — or the rule lives natively entirely.',
        hint: 'Re-read "What Sigma is not" — memory, aggregation, baselines.',
      },
      {
        q: 'What proves a Sigma rule is portable to your backend?',
        options: [
          'The YAML schema — Sigma is portable by definition',
          'The conversion diff against native syntax plus the fires/does-not-fire test events',
          'The rule UUID, which backends resolve globally',
          'The ATT&CK tags, which every backend understands',
        ],
        answer: 1,
        explain: 'Field renames, case-sensitivity and category mappings live in the pipeline layer. Portability is a test result — the diff of the generated query against native syntax.',
        hint: 'Which layer broke the two fields in the worked case?',
      },
      {
        q: 'What belongs in a rule\'s test set when it ships?',
        options: [
          'Only positive events proving the technique fires',
          'Positive events plus the negative cases — the enumerated FPs that must not fire, including tokenizer traps',
          'A screenshot of the rule firing in staging',
          'The vendor\'s sample packet capture',
        ],
        answer: 1,
        explain: 'If the negative cases are not written, the rule is not done. The worked case\'s five event pairs caught two logic bugs before any analyst saw an alert.',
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
          'Nothing — consoles are the vendor-supported interface',
          'Every rule becomes a snowflake: no history, no owner, no review — and fixes can silently delete someone else\'s logic',
          'Only performance degradation',
          'Slower rule deployment but better quality',
        ],
        answer: 1,
        explain: 'The inherited-340-rules case found 61 duplicates, 40 dead rules and 28 ownerless — the direct cost of console-only management. Git brings history, review and tests.',
        hint: 'What did the export of 340 console rules actually contain?',
      },
      {
        q: 'What is a "negative event" in a rule\'s CI test set?',
        options: [
          'A malformed event testing parser robustness',
          'A benign event from the spec\'s FP list that must NOT fire — executed on every change',
          'An event with the answer field inverted',
          'A stress-test event at 10x volume',
        ],
        answer: 1,
        explain: 'Negative events are the enumerated FPs as executable tests — the modifier trap and the excluded case both live here. They are the review that never gets tired.',
        hint: 'Where do the spec\'s promised exclusions go to become permanent?',
      },
      {
        q: 'How do canary (synthetic) events protect the pipeline?',
        options: [
          'They benchmark SIEM query performance',
          'Replayed on a schedule, they must fire their rules — silence means the pipeline broke, not that attackers stopped',
          'They inflate alert volume to justify headcount',
          'They replace the need for schema tests',
        ],
        answer: 1,
        explain: 'The canary contract: a rule that must fire and does not is a pipeline failure alarm — one of three independent drift defenses in the lesson (canary, schema contracts, fire-rate dashboards).',
        hint: 'What does silence from a canary actually indicate?',
      },
      {
        q: 'A rule melts the queue at 02:00. What does detection-as-code make the fix look like?',
        options: [
          'A console emergency edit by whoever is on shift',
          'git revert plus pipeline deploy — minutes, with the audit trail intact and the change attributed',
          'Disabling the SIEM alerting until morning',
          'An emergency vendor support ticket',
        ],
        answer: 1,
        explain: 'Rollback is a version-control operation with attribution — and the incident becomes part of the rule\'s history rather than an unrecorded console hack.',
        hint: 'The lesson times this fix. How long did it take?',
      },
      {
        q: 'In the 340-rule migration, why did the rule count drop by a third before any new detection was written?',
        options: [
          'Old rules were deleted to make the migration look efficient',
          'Export-first triage found 61 duplicates and 40 dead-source rules — quality wins that come before quality work',
          'Rules that failed CI were dropped silently',
          'The SIEM license limited the import count',
        ],
        answer: 1,
        explain: 'Triage before migration: dedupe, retire the dead, assign or park the ownerless. 340 console snowflakes became 221 owned candidates — the count drop was the first deliverable.',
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
          'Strings are slower to match than structure',
          'Strings die on the first recompile; structure (import profiles, section traits, conventions) survives tool updates',
          'Strings cannot be expressed in YARA conditions',
          'Structural traits produce fewer false positives by definition',
        ],
        answer: 1,
        explain: 'The build-vs-family distinction: config URLs and build strings identify one sample; import profiles and structural conventions identify the lineage — 2-3 independent traits are the rule.',
        hint: 'What happens to a unique string when the author rebuilds?',
      },
      {
        q: 'Why is the `uint16(0) == 0x5A4D` MZ gate placed before pe-module calls?',
        options: [
          'MZ gate decrypts packed samples for the module',
          'Most scanned files are not PE — gating stops module cost being paid on every text file, which is how scans become outages',
          'The pe module requires MZ headers to exist before import',
          'It is a YARA syntax requirement for all rules',
        ],
        answer: 1,
        explain: 'Performance is correctness at deployment scale: condition order — cheap gate, string tests, module last — is the difference between 4ms/file and an endpoint outage.',
        hint: 'What fraction of a typical scan corpus is actually PE?',
      },
      {
        q: 'What does the benign-corpus test protect against that sample testing cannot?',
        options: [
          'Performance regressions',
          'False positives on legitimate software — the worked case\'s installer family shared the mutex convention and forced a disambiguation pass',
          'Rule expiry and retirement',
          'Packer rotation in the malware family',
        ],
        answer: 1,
        explain: 'Sample-only testing proves the rule fires on the family; the corpus proves it does not fire on everything else. The two-installers match is the normal outcome, not the exception.',
        hint: 'What matched in the 10k benign corpus on the first run?',
      },
      {
        q: 'The retrohunt over 90 days found 9 extra family samples, three predating the first incident. What did that change?',
        options: [
          'It proved the rule was too broad',
          'It re-dated the campaign and handed CTI a real finding — retrohunt value beyond detection',
          'It invalidated the family rule',
          'It triggered a compliance report',
        ],
        answer: 1,
        explain: 'Retrohunt answers "where has this family been" — the historical finding re-dated the campaign. The same query logic powers the "were we touched" sweep from CTI-401.',
        hint: 'What did the three pre-incident samples establish?',
      },
      {
        q: 'The vendor-labeled cousin matched the import trait but not the mutex. What was the right call?',
        options: [
          'Broaden the rule to catch both',
          'Keep the strict rule for the mainline family and note the cousin for a second rule — split instead of broaden into noise',
          'Remove the import trait as useless',
          'Retire the rule as unreliable',
        ],
        answer: 1,
        explain: 'Broadening trades precision for a vendor label. The split decision keeps the mainline rule tight and gives the cousin its own evidence-based rule if warranted.',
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
          'That the rule compiles on the target backend',
          'That the rule fires against the real behavior on production-equivalent telemetry — mapping and field problems CI cannot see',
          'That the rule has no false positives',
          'That the alert routes to the correct queue',
        ],
        answer: 1,
        explain: 'Test events validate logic; atomic validation proves the pipeline sees the behavior. The worked drill\'s variant-3 miss was exactly this class — logic fine, technique shape aged.',
        hint: 'Which failure class lives between YAML tests and production?',
      },
      {
        q: 'In the purple drill, which stages were measured beyond the rule firing?',
        options: [
          'Only the detection latency',
          'The full pipeline: event arrival, detection, alert routing, and analyst verdict quality with timestamps at each stage',
          'The SOC\'s headcount and shift coverage',
          'The technique\'s prevalence in the wild',
        ],
        answer: 1,
        explain: 'The drill tests the system: 40s arrival, one-window detection, correct routing, 14-minute triage. Routing and triage fail more often than rules do.',
        hint: 'Four stages, four timestamps — which two were human?',
      },
      {
        q: 'The drill found variant 3 did not fire. What kind of failure was it?',
        options: [
          'A pipeline ingestion failure',
          'A selection gap — the rule\'s tooling list aged past the actor\'s current wrapper, a detection-logic miss',
          'A routing failure to the wrong queue',
          'A telemetry outage on the staging host',
        ],
        answer: 1,
        explain: 'The event arrived; the logic excluded the wrapper. That distinction (pipeline vs logic) is the drill\'s diagnostic value — each failure routes to a different fix.',
        hint: 'Did the event arrive? Then what failed?',
      },
      {
        q: 'Why do canary files and honeytokens have 100% precision by construction?',
        options: [
          'They are watched by dedicated analysts',
          'Anything touching them is wrong by definition — no benign activity exists on their path',
          'They only fire in lab environments',
          'They use machine-learning baselines',
        ],
        answer: 1,
        explain: 'Canaries are pipeline health checks with teeth: no benign story touches them, so any hit is signal — and their silence proves the pipeline lives.',
        hint: 'What is the benign use of a canary file in a share?',
      },
      {
        q: 'What is "validated coverage" versus paper coverage?',
        options: [
          'Coverage approved by the change board',
          'The subset of claimed coverage proven by atomic/purple testing — always smaller, and the honest frontier the report tracks',
          'Coverage limited to production hosts',
          'Coverage validated by the vendor',
        ],
        answer: 1,
        explain: 'The registry claims coverage; drills validate it. The gap between the numbers is where next quarter\'s plan lives — reporting both is the program\'s honesty.',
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
          'How loud is this rule this week?',
          'Would a reasonable defender have predicted this benign activity from the spec\'s FP column?',
          'Who wrote the rule originally?',
          'What severity does the alert carry?',
        ],
        answer: 1,
        explain: 'No → tuning gap (fix the logic). Yes, documented → authorized activity (exclusion with evidence). Yes, but malicious → incident (fix triage, not the rule). Misrouting is the danger.',
        hint: 'The three-cause routing hinges on predictability from the spec.',
      },
      {
        q: 'Why is "exclude any process whose parent is SCCM.exe" more dangerous than "exclude SCCM from package cache paths"?',
        options: [
          'The first is slower to evaluate',
          'The family-level exclusion also matches an attacker impersonating or living off SCCM — the benign-shape exclusion closes only the benign case',
          'Package paths change with SCCM versions',
          'The first cannot be expressed in most SIEMs',
        ],
        answer: 1,
        explain: 'Narrow by benign shape, never by family: the impersonating binary thanks the family-level exclusion. The worked case checked blast radius before choosing.',
        hint: 'What else has an SCCM parent?',
      },
      {
        q: 'What is the "exclusion budget"?',
        options: [
          'A cap on the number of exclusions per rule',
          'Explicit precision targets per rule family and tracked FP hours — the acceptance of noise as a decision, not a leak',
          'The time allowed for tuning sprints',
          'The storage allocated to suppressed events',
        ],
        answer: 1,
        explain: '"This rule costs 6 analyst-hours/week for a threat-model technique; we accept it" is a decision. Untracked noise is a leak — the budget makes the tradeoff visible.',
        hint: 'Which currency made the tradeoff legible to finance?',
      },
      {
        q: 'How does the regression test set protect recall during tuning?',
        options: [
          'By requiring analyst sign-off on every exclusion',
          'Exclusion changes must still fire the atomic event set — the real intrusion\'s artifacts join the positive tests as the guard',
          'By limiting exclusions to one per rule',
          'By alerting when precision drops below 100%',
        ],
        answer: 1,
        explain: 'The worked case added the true positive\'s artifacts to the positive set — the real intrusion became the regression guard that every future exclusion change must still catch.',
        hint: 'What happened to the actual intrusion from two weeks ago?',
      },
      {
        q: 'What is the correct lifecycle for an exclusion after it is created?',
        options: [
          'Permanent — exclusions are tuning facts',
          'Registry entry with evidence, owner and a review date — reviewed quarterly, re-justified or deleted',
          'Reviewed only when the rule is retired',
          'Renewed automatically every year',
        ],
        answer: 1,
        explain: 'Every exclusion decays toward a coverage hole; the quarterly review is what stands between exclusions and blind spots. No review date at birth = a future hole with paperwork.',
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
          'URLs cannot be matched by SIEM engines',
          'They identify one build — actors rotate infrastructure; the behavior shape outlives any indicator set',
          'URLs are already covered by the proxy',
          'They generate too many true positives',
        ],
        answer: 1,
        explain: 'The extraction discipline: generalizable mechanics (office parent → script host from writable path), not incident-specific artifacts. The worked case rejected config URLs explicitly.',
        hint: 'What did the worked case reject as rule material — and why?',
      },
      {
        q: 'A report yields a behavior your telemetry cannot see at any logging level. Where does it go?',
        options: [
          'The hunt backlog to attempt anyway',
          'The data-requirement queue — a det-02 zone-one cell, honestly recorded as unanswerable today',
          'The exclusion list',
          'Back to CTI as a rejected report',
        ],
        answer: 1,
        explain: 'The coverage map answers feasibility in seconds — that is why it exists. Telemetry-impossible candidates become priced requirements, not silent dead ends.',
        hint: 'Which zone of the coverage map does this land in?',
      },
      {
        q: 'What does the "generalization is the value" principle mean for an intel-driven rule?',
        options: [
          'Detect the broadest possible pattern to maximize catches',
          'Detect the technique\'s durable mechanics, and state on the label what was generalized from the report\'s specific variant',
          'Remove all actor references from the rule',
          'Write one rule per report claim, verbatim',
        ],
        answer: 1,
        explain: 'Flags change, physics do not — the generalized shape catches the tooling\'s next version. But the generalization is stated: unlabeled generalization is how rules detect one dead campaign forever.',
        hint: 'What must be on the label alongside the generalization?',
      },
      {
        q: 'In the worked report case, what did the IOC sweep add that the behavioral rules did not?',
        options: [
          'Higher precision on the current campaign',
          'Historical confirmation — two pre-report proxy hits proving the actor visited 40 days earlier',
          'A replacement for the missing detections',
          'Attribution of the campaign to a named crew',
        ],
        answer: 1,
        explain: 'IOCs sweep the past (retrohunt value), behaviors cover the future. The sweep\'s pre-report finding is exactly the division of labor the lesson teaches.',
        hint: 'The sweep found something 40 days old. What kind of value is that?',
      },
      {
        q: 'What is the hallmark of a mature intel-driven rule at its aging review?',
        options: [
          'It has fired on the original actor repeatedly',
          'It has migrated from actor-specific to behavior-generic — surviving the original report\'s tooling changes',
          'It was retired and replaced by a newer rule',
          'It still references the original report in its title',
        ],
        answer: 1,
        explain: 'The best intel rules age in one direction: from "Actor X, tool Y, March" toward standing behavioral detection with multiple actor tags — a migration planned in version one.',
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
          'Author → propose → deploy → review',
          'Proposal → authoring → peer review → staging → deployment → efficacy review → tuning → retirement',
          'Author → test → deploy → document → done',
          'Spec → deploy → tune → stage → review',
        ],
        answer: 1,
        explain: 'Each stage has an artifact — spec, rule, review notes, canary results, efficacy numbers, tuning changelog, retirement memo. Skipping stages moves cost into the queue.',
        hint: 'Which stage comes before any query is written?',
      },
      {
        q: 'What did the staging week reveal about the static version of the IR-learning rule?',
        options: [
          'It missed the technique entirely',
          'It fired 40 alerts/day — the rarity join was added and staging re-measured at 0.4/day inside budget',
          'Its fields did not exist in the schema',
          'It duplicated an existing rule',
        ],
        answer: 1,
        explain: 'Staging exists to catch exactly this — the FP rate the spec promised but the first implementation could not deliver. The rarity engine fixed precision without losing the technique.',
        hint: 'What number forced the redesign before arming?',
      },
      {
        q: 'Which two field assumptions did peer review catch in the worked rule?',
        options: [
          'Wrong timestamp format and missing severity',
          'Writable-path enrichment absent on older server configs, and event-time vs ingest-time skew overlapping staging windows',
          'Case-sensitivity of the path field and a missing hash field',
          'Missing device fields and a wrong index name',
        ],
        answer: 1,
        explain: 'Review catches what production reveals later: silent no-ops on uncovered fleets and window arithmetic. Both were fixed before arming — cheap there, expensive in the queue.',
        hint: 'One was about fleet coverage, one about time.',
      },
      {
        q: 'What does a logging level actually grade?',
        options: [
          'The severity of alerts a source produces',
          'Per record type: presence-only vs enriched vs behavioral-context telemetry — what detections the source can support',
          'The cost tier of ingesting the source',
          'The retention period of the data',
        ],
        answer: 1,
        explain: 'Levels describe capability: Level-1 presence cannot support command-line logic; Level-2 enrichment can. Rules name their required level so silent no-ops are visible.',
        hint: 'It is about what the source can detect, not what it costs.',
      },
      {
        q: 'The DNS gap after an incident became which deliverable?',
        options: [
          'A vague "improve monitoring" action item',
          'A priced data-source requirement: events, fields, retention, volume, and the named detections it unlocks',
          'A rule written against the existing partial logs',
          'A vendor escalation ticket',
        ],
        answer: 1,
        explain: 'Coverage work ends at an implementable requirement, not an aspiration — the platform team can price and build "Sysmon Event 1 + 3, 180 days, ~40GB/day, unlocks 6 rules".',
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
          'selection1 or selection2',
          'sel_exe and sel_path — and-of-selections requires both',
          '1 of selection*',
          'them | count() > 1',
        ],
        answer: 1,
        explain: 'Behavior = trigger + context; the and-composition requires both facets. Or-models technique alternatives; of-family models similar selections.',
        hint: 'Trigger plus context — which boolean joins them?',
      },
      {
        q: 'What does `|base64offset|contains` accomplish?',
        options: [
          'It hashes the field before matching',
          'It matches encoded payloads across the three UTF encoding offsets — catching base64-encoded command strings',
          'It base64-decodes the rule itself',
          'It anchors the match to the string start',
        ],
        answer: 1,
        explain: 'Encoded payloads shift by offset depending on content; the modifier tests the candidate offsets so encoded commands match without decoding in the rule.',
        hint: 'Why one offset is not enough for base64 strings.',
      },
      {
        q: 'The repo\'s CI lint stage checks which rule properties?',
        options: [
          'Query performance and index usage',
          'Structure: required fields, id uniqueness, ATT&CK tag validity, required falsepositives',
          'Analyst triage quality for past alerts',
          'The SIEM license tier compatibility',
        ],
        answer: 1,
        explain: 'Lint enforces house structure; tests execute logic; compile checks verify backend mappings. Three stages, three failure classes — all before merge.',
        hint: 'Lint is about the file, not the logic.',
      },
      {
        q: 'What made the near-miss in the migration story (11-day silent rule death)?',
        options: [
          'An analyst disabled the rule by mistake',
          'A log schema rename turned a selection into a no-op — no error anywhere',
          'The rule license expired',
          'An index rollover lost the data',
        ],
        answer: 1,
        explain: 'Drift kills silently: the schema contract tests, canary replays and fire-rate dashboards exist precisely because schema renames write no errors.',
        hint: 'What changed in the data that nothing announced?',
      },
      {
        q: 'Why freeze the console at migration batch one?',
        options: [
          'To reduce SIEM license consumption',
          'New edits land in the repo or nowhere — with state-sync checks catching out-of-band console changes',
          'Because the console becomes read-only after migration by vendor design',
          'To force analysts onto the repo UI',
        ],
        answer: 1,
        explain: 'The console edit that skips review will happen; drift detection makes it visible instead of silent. Freeze plus state-sync is the control pair.',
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
          'Config URLs + compile timestamp; rejected mutexes',
          'Mutex prefix + import-profile match; rejected config URLs as build-specific',
          'File size + entropy; rejected all strings',
          'Packer signature + extension; rejected imports',
        ],
        answer: 1,
        explain: 'Two independent structural traits survive recompiles; config URLs die with infrastructure rotation. Independence is what makes the rule a family rule.',
        hint: 'Which artifacts survive the author rebuilding the tool?',
      },
      {
        q: 'What did the benign-corpus run find on first execution, and what was done?',
        options: [
          'Nothing — the rule shipped unchanged',
          'Two legitimate installers sharing the mutex convention — an extra differentiator byte-sequence was added and the corpus re-run clean',
          'Eleven matches — the rule was retired',
          'A virus in the corpus — the test was aborted',
        ],
        answer: 1,
        explain: 'The corpus test\'s job is finding exactly this. The disambiguation (adding a differentiator the installer lacks) is the normal iteration — then re-run, quantify, deploy.',
        hint: 'Which legitimate family collided with the mutex prefix?',
      },
      {
        q: 'What does "validated coverage" require beyond the registry claim?',
        options: [
          'Vendor certification of the rule',
          'Atomic/purple testing proving the rule fires against the behavior on production-equivalent telemetry',
          'A quarter of zero false positives',
          'Approval from the architecture board',
        ],
        answer: 1,
        explain: 'Claims are paper; drills validate. The gap between the two numbers is tracked — and it is where the next quarter\'s work lives.',
        hint: 'What did the drill do to the family\'s coverage claim?',
      },
      {
        q: 'In the drill, the LOLBin-wrapper variant failed while two variants passed. Why is that a valuable outcome?',
        options: [
          'It proved drills waste time on edge cases',
          'It found the exact difference between the rule\'s claim and the technique\'s current shape — fixed and re-validated within the week',
          'It showed the staging host was misconfigured',
          'It demonstrated the rule needed a higher threshold',
        ],
        answer: 1,
        explain: 'The tooling list had aged past the actor\'s toolkit — the drill converted a paper claim into a measured one and produced a tuning ticket with the wrapper shape added.',
        hint: 'What had changed since the rule was written?',
      },
      {
        q: 'Why is a canary rule\'s precision target ~100%?',
        options: [
          'Canaries are expensive to maintain',
          'Anything touching a canary is wrong by definition — precision loss means pipeline failure, which is the canary\'s actual job to reveal',
          'Canaries only alert executives',
          'Canary rules have no exclusions',
        ],
        answer: 1,
        explain: 'Canaries are pipeline health checks with teeth: no benign path exists. Silence proves the pipeline works; any hit is signal — 100% by construction.',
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
          'Until the tuning sprint ended',
          'Until the owning team confirmed the agent — the discipline that prevents ownerless exclusions',
          'Until the rule was retired',
          'Until two more weeks of data arrived',
        ],
        answer: 1,
        explain: 'Authorized-activity classification needs an owner and evidence. Holding the classification open until ownership is proven is what keeps exclusions honest.',
        hint: 'What was missing before the classification could change?',
      },
      {
        q: 'What did the blast-radius review compare between the two exclusion designs?',
        options: [
          'Query performance of each design',
          'How many rules each touches — the SCCM-name version would have affected three rules, the shape-based version only one',
          'The analyst training cost for each',
          'The storage impact of suppressed events',
        ],
        answer: 1,
        explain: 'Exclusions leak sideways through shared lookups. The shape-based choice ("package cache path") touched one rule; the family choice would have silently changed three.',
        hint: 'Which design would other rules have inherited?',
      },
      {
        q: 'In intel extraction, what determines whether a report candidate becomes a rule, a dependency note or a telemetry requirement?',
        options: [
          'The report\'s publication date and vendor',
          'Threat-model applicability × telemetry feasibility (the coverage-map zone) × expected precision',
          'The number of IOCs the report contains',
          'Whether the actor has a catchy vendor name',
        ],
        answer: 1,
        explain: 'The scored backlog feeds the same lifecycle as every rule. Candidate 4 in the worked case failed feasibility (no TLS telemetry) and became a requirement — not a rule.',
        hint: 'Three factors — one of them comes straight from the coverage map.',
      },
      {
        q: 'Why must the generalization be labeled on an intel-driven rule?',
        options: [
          'To credit the original report\'s author',
          'So the registry shows what the rule actually detects beyond the report\'s specific variant — otherwise it silently detects one dead campaign forever',
          'Because the SIEM requires a comment field',
          'To satisfy the exclusion budget review',
        ],
        answer: 1,
        explain: 'Unlabeled generalization is the failure mode: six months later nobody knows the rule watches a shape, not a campaign. The label keeps the maintenance review possible.',
        hint: 'What happens at the 90-day aging review without the label?',
      },
      {
        q: 'What closed the loop back to CTI in the worked intel case?',
        options: [
          'A request for more IOCs',
          'Two rules shipped, one telemetry requirement filed, and the 40-day pre-report proxy finding returned to the report thread',
          'A request to re-run the sandbox on the samples',
          'A complaint about the report\'s IOC quality',
        ],
        answer: 1,
        explain: 'Feedback with specifics — what fired, what telemetry lacked, what history showed — is what makes intel teams send better-targeted reporting next cycle.',
        hint: 'Which historical finding went back up the chain?',
      },
    ],
  },
]
