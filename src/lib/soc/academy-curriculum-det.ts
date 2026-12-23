// ============================================================
// CyberRange SOC — Academy curriculum · Specialist elective
// DET-401 — Detection Engineering & Threat Content. 8 deep
// lessons on the detection lifecycle: telemetry coverage, Sigma
// authoring, detection-as-code, YARA, efficacy testing, tuning,
// exclusions and intelligence-driven content.
// ============================================================
import type { AcademyTrack } from './academy-types'
import { insertLessons } from './academy-lesson-insert'
import { DETX_EXPANSION } from './academy-lessons-detx'
import { DET_BRIDGE_EXPANSION } from './academy-lessons-detbridge'

export const DET_TRACK: AcademyTrack = {
  code: 'DET-401',
  name: 'Detection Engineering & Threat Content',
  tier: 'L3',
  examId: 'det',
  blurb: 'Detections are products with lifecycles, tests and failure modes. Learn the full craft: map telemetry coverage to ATT&CK, write portable Sigma and durable YARA, run detection-as-code with quality gates, measure efficacy with purple-team testing, tune without blinding, and turn intelligence reporting into content that ships.',
  meta: {
    audience: 'L2/L3 analysts moving into detection engineering; SOC leads who own rule quality and coverage.',
    difficulty: 'Advanced — detection engineering',
    prerequisites: 'SOC-201 required — a bridge lesson (det-bridge-01) carries the ATT&CK fluency, SIEM query craft and hunting methodology an L2 analyst needs before detection engineering; SOC-301 is not required. The Module 0 command-line lessons (m0-06) are the revision path.',
    outcomes: [
      'Run the detection lifecycle from use-case proposal through peer review, staged deployment and retirement',
      'Map telemetry coverage to ATT&CK and justify logging-level decisions with a threat model',
      'Author portable Sigma rules and production YARA with correct logic, modifiers and performance discipline',
      'Operate detection-as-code: versioned rules, CI tests with sample events, drift detection and rollback',
      'Measure rule efficacy (TP/FP rates, coverage, alert-to-incident conversion) and run a disciplined tuning backlog',
      'Convert threat-intelligence reporting into behavioral detections with documented assumptions',
    ],
    certificate: 'Detection Engineering Certificate',
  },
  lessons: insertLessons([

    // ----------------------------------------------------------
    {
      id: 'det-01', title: 'The detection lifecycle: from use case to tuned rule', mins: 11,
      objectives: [
        'Write a detection use-case specification that names behavior, data source, threshold logic and expected false positives before any query is written.',
        'Explain why peer review and staged deployment are quality gates that catch rules that "work" but cannot survive production.',
        'Describe the full lifecycle stages — proposal, authoring, review, staging, deployment, efficacy review, tuning, retirement — and the artifact each stage produces.',
        'Treat rules as products with owners, version history and retirement criteria rather than as queries in a console.',
        'Justify a detection backlog prioritization across threat-model fit, coverage gaps and operational pain.',
      ],
      sections: [
        { h: 'A rule is a product, not a query', md: `The console query that "finds bad stuff" is not a detection until it has: a **written specification** (what behavior, in what data, with what logic, tripping on which benign activity), an **owner**, a **version**, a **test result**, and a **review record**. The lifecycle enforces this: proposal → authoring → peer review → staging → deployment → efficacy review → tuning → retirement. Each stage has an artifact — spec, rule, review notes, canary results, efficacy numbers, tuning changelog, retirement memo. Teams that skip stages do not save time; they move the cost into the SOC's alert queue where it compounds daily.` },
        { h: 'The specification discipline', md: `A usable spec answers five questions before implementation: **behavior** — what attacker or risk activity, phrased in telemetry terms, not threat-actor romance; **source** — which log/field set answers it, and at what logging level; **logic** — the condition family (threshold, rarity, sequence, correlation) with initial values; **false positives** — the benign activities this logic *will* trip, named in advance; **action** — what an analyst does on fire: the triage path, the escalation bar. If the FP column cannot be filled in, the author has not understood their own rule — and the analysts who inherit it will pay for that in verdict quality.` },
        { h: 'Review and staging catch the killers', md: `Peer review looks for the failure classes production reveals later: **field assumptions** (the field exists on every source the rule runs against), **case sensitivity and tokenization** surprises, **time-window arithmetic** (event-time vs ingest-time), **thresholds tuned to one noisy week**, and **performance** (a rule that scans 90 days unfiltered is a DOA rule). Staging/canary proves precision on live traffic before paging humans: run the rule in shadow mode, measure the FP rate per day against the FP budget, and only then arm it. A rule that fires 40 times daily was never ready — the staging week knew, the queue found out.` },
        { h: 'Efficacy review and retirement', md: `Rules age: log schemas change, adversaries adapt, infrastructure migrates. The efficacy review asks the quarterly questions — is it still firing, is precision holding, has its alert-to-incident conversion collapsed, is its logic still attack-relevant? Retirement is a first-class outcome: rules with sustained zero precision and no tuning path, or whose data source died, are **disabled with a memo**, not left to smolder. Every retired rule names what, if anything, replaced it. The registry that tracks this is the detection team's real product.` },
        { h: 'Running the backlog', md: `The backlog balances four pressures: **threat-model fit** (techniques your adversaries actually use), **coverage gaps** (ATT&CK cells your telemetry supports but nothing detects), **operational pain** (the noisy rule family costing analyst hours), and **requests** (IR learnings, CTI, compliance). A simple scoring — threat fit, feasibility given telemetry, expected precision, effort — beats heroics. The output the SOC director cares about is not rules-written-per-sprint; it is **coverage gained per analyst-hour and FP hours removed**.` },
      ],
      tips: [
        'Write the false-positive column of the spec before the rule — if you cannot name the benign activity, you do not understand your own logic yet.',
        'Shadow-run every new rule for a measured week; the staging FP rate is the cheapest truth you will ever get about the rule.',
      ],
      worked: {
        scenario: 'IR hands you a learning: the last intrusion used a signed utility to spawn a script host from a user-writable directory, and nothing in the estate would have fired. You own turning this into a shipped detection, with telemetry at the Sysmon level fleet-wide and a SOC that already drowns in script-host alerts.',
        steps: [
          { action: 'Write the spec with the FP set named in advance', detail: 'Behavior: signed system/utility binary parenting a script interpreter from a user-writable path. Source: Sysmon Event 1 with the writable-path lookup from the earlier hunt lesson. Expected FPs, enumerated: software installers (excluded via change tickets and installer lookup), developer toolchains on dev-OU hosts (scope carve-out), and the known add-in that spawns cmd — each with its exclusion rationale stated before implementation.' },
          { action: 'Author the rule with the rarity engine, not a static list', detail: 'The logic combines a behavior filter with fleet-frequency rarity: parent-child pairs seen on fewer than N hosts in 30 days, within the behavior family. The rarity term is what makes the rule survive the noise budget — the static version of this rule was measured at 40 alerts/day in staging; the rarity-joined version fires 0.4/day.' },
          { action: 'Peer review catches two field assumptions', detail: 'Reviewer flags: (1) the writable-path enrichment is absent for the server fleet\'s older Sysmon config — the rule would silently no-op there, so the deployment scopes to the covered fleet and a telemetry ticket tracks the gap; (2) event-time vs ingest-time skew made the staging windows overlap — fixed before arming.' },
          { action: 'Stage in shadow and measure against the budget', detail: 'One shadow week: 14 fires, 12 explained by the enumerated FPs (installers with change tickets), 2 unexplained — both benign developer toolchain, adding the dev-OU carve-out. FP precision lands inside budget; the exclusions are documented as tunable rules-level notes, not hardcoded magic.' },
          { action: 'Arm, register and schedule the review', detail: 'Deployed with the registry entry: owner, spec, version, exclusion rationale, efficacy baseline (precision 85%, 2-3/week). The efficacy review is calendared quarterly, and the retirement criterion is written now — if precision collapses below 50% with no tuning path, the rule is disabled with a memo.' },
        ],
        verdict: 'A shipped detection: rarity-joined behavioral rule covering the IR learning, staged at 0.4 fires/day inside the FP budget, with two field-assumption failures caught in review, scope honestly limited to telemetry-covered fleets, and a registry entry with owners, exclusions and retirement criteria. The IR learning is now a standing control instead of a slide.',
      },
      mistakes: [
        'Shipping the console query because "it works on the demo data". The FP set you did not enumerate is the queue noise you will debug for a quarter.',
        'Staging in shadow for a day. One weekday tells you nothing about Sunday batch jobs and month-end accounting — a week is the minimum honest sample.',
        'Treating retirement as failure. A rule kept alive at zero precision is a tax on every shift; the memo that retires it is a deliverable.',
      ],
      practice: {
        guided: 'Take the worked case\'s spec and deliberately attack it: name two benign activities in your own environment that would fire it, and write the exclusion for each with the evidence source that proves the exclusion is safe.',
        challenge: 'Your director asks why the team "only shipped three rules this quarter". Draft the four-line answer using coverage-gained, FP-hours removed, staged-but-pending rules and the registry quality — the language that reframes rule-count as the wrong metric.',
      },
      takeaway: 'The lifecycle is what separates a detection team from a query collection: specs with FP sets, reviews that catch field assumptions, shadow weeks that measure truth, and retirement memos that keep the registry honest. Every stage you skip moves cost into the alert queue where it compounds — and the registry, not the rule count, is the product.',
      killChain: ['Installation'],
    },

    // ----------------------------------------------------------
    {
      id: 'det-02', title: 'Telemetry first: coverage, logging levels and the data you actually have', mins: 11,
      objectives: [
        'Grade telemetry sources into logging levels (event presence → enriched → behavioral) and state what each level can and cannot detect.',
        'Map detection coverage to ATT&CK and read the map honestly: supported-but-undetected versus telemetry-blind.',
        'Explain clock skew, dropped events and schema drift as data-quality failures that masquerade as detection failures.',
        'Prioritize telemetry investments using the threat model instead of vendor defaults or collection for its own sake.',
        'Write a data-source requirement that a platform team can implement: events, fields, retention, volume budget.',
      ],
      sections: [
        { h: 'Logging levels: the honest ladder', md: `Per record type (process, network, file, auth, cloud), grade what you collect: **Level 1 — presence**: native logs with the basics (Windows Security 4688 without command line). **Level 2 — enriched**: the fields that make detection possible (command lines, hashes, parent images — Sysmon-class). **Level 3 — behavioral context**: the joins that make analysis possible (network by process, file lineage, auth by host pattern). A rule written for Level-2 data silently degrades to noise or silence on Level-1 sources — which is why every rule registry entry names its **required logging level**, and why "we have Windows logs" is not an answer to "can we detect service creation from user paths?"` },
        { h: 'The coverage map, read honestly', md: `Map telemetry to ATT&CK and the map divides into three zones: **telemetry-blind** — no source collects anything for the technique (no DNS logs: no DNS tunneling detection, ever); **supported-but-undetected** — the events arrive and nothing watches them (the cheapest coverage you will ever gain); **covered** — detected and tuned. Teams lie to themselves in zone two ("we'd catch that") — the discipline is enumerating it: per technique, the specific events and fields required, and whether they exist. Zone-two cells are the detection backlog; zone-one cells are **data-source requirements**, priced and justified by threat model.` },
        { h: 'Data quality: the failures that look like detection failures', md: `**Clock skew** breaks every sequence correlation (auth-then-execution timelines that order wrongly); **dropped/sampled events** silently break thresholds (the "no failures logged" window that was actually an agent outage); **schema drift** — a renamed field turns rules into no-ops without any error. The defenses are dull and decisive: ingestion monitors (volume by source per hour — the alert that catches the dead agent), schema tests in CI for critical fields, and time-sync as an SLO. A detection team that cannot see its own pipeline health is debugging the wrong layer half the time.` },
        { h: 'Prioritizing telemetry by threat model', md: `Collection for its own sake is how SOCs buy storage they cannot analyze. The threat-model-first question: for the techniques your adversaries (industry, commodity-vs-targeted, recent IR learnings) actually use, which telemetry closes the most zone-one cells per dollar — and which vendor default can be dropped because nothing consumes it? The deliverable is a **data-source requirement** the platform team can build: source, events/fields required, retention, expected volume, and the detections it unlocks. "Enable Sysmon everywhere" is not a requirement; "Sysmon Event 1 + 3 with command line and hash, 180-day retention, ~40 GB/day, unlocks 6 backlog rules" is.` },
        { h: 'The coverage conversation with stakeholders', md: `Executives understand the map when you frame it as risk: "of the techniques in our threat model, X% are telemetry-blind, Y% supported-but-unwatched, Z% detected-and-tuned; the quarter's plan moves two blind cells to watched for one platform cost and one engineer-week." The honest map also protects the team: the incident review question "why didn't we detect this?" gets the answer with a cell reference, not a shrug — and the follow-up ticket that actually fixes the gap instead of a vague "improve monitoring" action item.` },
      ],
      tips: [
        'Ingestion-volume-by-source monitoring is a detection too — the dead agent is the most common "detection failure" you will ever triage.',
        'Label every rule with its required logging level; the rules that silently no-op on Level-1 sources are invisible until the incident.',
      ],
      worked: {
        scenario: 'Post-incident review: the intrusion\'s C2 used DNS over a rarely-used resolver, and the review\'s action item is "improve DNS monitoring". You own converting that sentence into a coverage decision the platform team can execute.',
        steps: [
          { action: 'Place the technique on the map honestly', detail: 'DNS-tunneling/beacon detection lands in zone one: the estate forwards DNS through resolvers that log queries to two of nine sites, retention 14 days, no NXDOMAIN or query-length fields. The honest statement: detection was not missed — it was architecturally absent at seven sites.' },
          { action: 'Specify the requirement the gap becomes', detail: 'The data-source requirement: resolver query logs to the SIEM from all nine sites, fields — client IP, query name, qtype, response code, ~2 TB/day total, 90-day retention. The unlocks, named: DNS-tunneling entropy rule, new-domain beaconing, NXDOMAIN spikes, and the rarity baseline for rare destinations. Volume vs value is stated so the platform team can price it.' },
          { action: 'Propose the staged rollout with the quality gates', detail: 'Three sites first (the ones with prior beaconing history in IR cases), ingestion monitors per site, schema test in CI before each site ships — the drift problem from the section is a when, not an if. The remaining six sites follow once the first three prove volume and field fidelity.' },
          { action: 'Ship the first detection against the new data and calibrate', detail: 'The new-domain + periodicity rule shadow-runs on the first three sites: baseline noise is dominated by SaaS telemetry beacons — the exclusion list (documented vendor domains) is the tuning artifact. Precision lands at 92% with two real findings in the shadow week, both benign-but-new SaaS procurement, which is exactly what the rule should surface.' },
          { action: 'Close the review item with the map, not a memo', detail: 'The review action item closes with the coverage map updated: the cell moves zone-one → zone-two for six sites, zone-three for three. The remaining gap is visible, owned and priced — which is the difference between a detection program and a collection habit.' },
        ],
        verdict: 'The vague action item became an executed coverage decision: DNS telemetry specified (events, fields, retention, volume, unlocks), staged across three sites with quality gates, one detection live at 92% precision, and the coverage map honestly updated with the remaining gap owned and priced. The incident review now has a artifacts to point to instead of an aspiration.',
      },
      mistakes: [
        'Treating "we collect DNS logs" as coverage. Sites, fields, retention and quality decide — collection is not coverage until the map says so.',
        'Enabling everything a vendor emits. Unconsumed telemetry is storage spend; the threat model, not the vendor console, picks the sources.',
        'Letting the review close on "improve monitoring". Coverage work ends at a priced requirement, a staged rollout and a map update — or it never happened.',
      ],
      practice: {
        guided: 'Pick one record type in your estate (process, DNS, auth, or cloud control plane) and grade it across your sites into the three logging levels. Name one rule in your registry that silently no-ops on the lowest level.',
        challenge: 'Write the complete data-source requirement for the one telemetry investment you would make first: source, events, fields, retention, volume estimate, the named rules it unlocks, and the honest volume-vs-value tradeoff.',
      },
      takeaway: 'Detection engineering starts before the first rule: the coverage map, graded honestly into blind / supported-but-undetected / covered, is the strategy document. Grade your logging levels, watch your own pipeline health, buy telemetry the way a threat model dictates — and turn every vague "improve monitoring" action item into a requirement with named unlocks.',
      killChain: ['Reconnaissance'],
    },

    // ----------------------------------------------------------
    {
      id: 'det-03', title: 'Sigma: writing portable detection logic', mins: 12,
      objectives: [
        'Read and author a Sigma rule: title, id, logsource, detection selections, condition, falsepositives and tags.',
        'Use field modifiers correctly (contains, contains|all, re, base64offset, endswith) and explain how backend mapping treats each.',
        'Structure multi-selection logic (or/and, |, of-comparisons) to express attacker-behavior alternatives without over-broad conditions.',
        'Explain what Sigma cannot do — state across events, aggregation thresholds, per-entity baselines — and route those needs to SIEM-native detections.',
        'Convert a rule between backends and verify field mappings against each target schema (CIM/ECS/Logsource mappings).',
      ],
      sections: [
        { h: 'The anatomy of a rule', md: `A Sigma rule is YAML with a contract: \`title\` (behavior-phrased), \`id\` (a UUID that survives renames — the tracking key), \`logsource\` (category/product/service — the selector that maps to your indices), \`detection\` with named **selections** and a **condition**, plus \`falsepositives\`, \`tags\` (ATT&CK T-numbers), \`status\` and \`references\`. The discipline that makes Sigma worth its overhead: the selection expresses **behavior alternatives** (this technique has four command shapes — four selections under one rule), and the condition composes them honestly. A rule with one selection and a condition of \`selection\` is usually a query wearing a YAML hat.` },
        { h: 'Modifiers and their traps', md: `\`|contains\` is substring (case-insensitive in most backends — verify per backend!), \`|contains|all\` requires all list items present, \`|endswith\` anchors the tail (\`cmd.exe\` vs \`cmd.exe /c anything\` — the difference between a process-name match and a full-command-line match), \`|re\` switches to regex (backend dialect differences bite here), and \`|base64offset|contains\` matches encoded payloads across the three UTF offsets. The classic mistakes: \`contains: cmd\` (matches \`,cmdlet\`, \`runcmd\` — tokenization is not implied), and forgetting that **wildcards are Sigma-native** (\`*.ps1\`) while regex must say so explicitly. Test both directions: what fires, and what you believe does not fire.` },
        { h: 'Selection logic as behavior modeling', md: `Named selections compose in the condition: \`selection1 or selection2\` for technique alternatives; \`sel_exe and sel_path\` for required facets; \`1 of selection*\` for families; \`2 of them\` for multi-signal rules. Over-broad is the recurring sin: one selection matching \`Image|endswith: powershell.exe\` is not a detection, it is a description of Windows. The craft: pair the trigger with the security-relevant facet (execution **from** a writable path, **with** an encoded payload, **parented by** an office app). Behavior = trigger + context; rules that state only the trigger describe the whole estate.` },
        { h: 'What Sigma is not', md: `Sigma has no memory: no state across events, no aggregation thresholds (\`count > 5 in 10m\` — expressible only in some backend dialects as aggregation, not portably), no per-entity baselines, no lookups beyond local lists. When the detection needs those, the design says so honestly: the Sigma rule expresses the **behavior candidate**, and the SIEM-native layer adds the threshold/baseline — or the rule lives natively in the SIEM and Sigma documents the logic. Pretending otherwise produces rules that pass review and cannot be implemented as written.` },
        { h: 'Portability in practice', md: `The \`logsource\` maps through **pipeline/mapping files** to each backend's indices and fields — that mapping layer is where portability actually lives, and where it breaks: field renames between schema versions, category mappings that silently route to the wrong index, case-sensitivity differences between Elastic and Splunk. The verification habit: for every backend you target, run the converter, diff the generated query against your native syntax, and keep a **test event set** (fires / does-not-fire pairs) in the repo. Portability is a test result, not a YAML property.` },
      ],
      tips: [
        'Prefer endswith over contains for binary names, and pair every trigger with a security-relevant facet — "powershell ran" is not behavior, "powershell spawned by Word" is.',
        'Keep a fires/does-not-fire test-event set per rule in the repo; if the negative cases are not written, the rule is not done.',
      ],
      worked: {
        scenario: 'You must ship a Sigma rule for the technique family from det-01: signed utility spawning a script host from a user-writable path. The estate runs Splunk (Sysmon CIM-mapped) and one Elastic fleet; the rule must work on both and survive review by the platform team.',
        steps: [
          { action: 'Draft the rule with behavior selections, not a trigger dump', detail: 'Selections: sel_pair (ParentImage|endswith in signed-utility list AND Image|endswith in script-host list), sel_path (CurrentDirectory or CommandLine referencing user-writable markers), and sel_rare carried as a documented SIEM-side join (Sigma cannot express fleet rarity — the rule states the pairing; the backend adds the rarity term). Condition: sel_pair and 1 of sel_path*. Tags: T1059.001-style command-and-scripting-interpreter mapping. Falsepositives: installers, dev toolchains — inherited verbatim from the spec.' },
          { action: 'Write the negative test cases with the rule', detail: 'The repo gains five event pairs: fires (signed utility + cmd from %APPDATA%), does-not-fire (cmd from C:\\Windows\\Temp by SCCM — documented exclusion), does-not-fire (unsigned binary from writable path — different rule), does-not-fire (signed utility + cmd from Program Files), and the tokenizer trap case (`runcmd.exe` must not fire). These tests are the review artifact.' },
          { action: 'Convert and verify per backend', detail: 'Splunk conversion: field mappings verified against the CIM transforms — two fields (ParentImage, CurrentDirectory) need explicit mapping additions, caught in the diff. Elastic: the `contains` case-sensitivity note verified (Elastic wildcard queries are case-sensitive by default; the mapping layer adds the lowercase pipeline). Both converted queries are stored alongside the rule — the diff IS the portability proof.' },
          { action: 'Run the trap-hunt on the logic before arming', detail: 'The tokenizer review finds `contains` on Image would match `runcmd.exe` — replaced with endswith. The path selection\'s wildcard (`*\\AppData\\Roaming\\*`) is tightened after staging shows it matches telemetry paths from the agent itself. Two logic bugs caught by tests before any analyst saw an alert.' },
          { action: 'Ship with the honest limitation note', detail: 'The registry entry states: pairing logic portable in Sigma; the rarity term is SIEM-native per backend (documented in both dialects); aggregation thresholds are out of scope for this format. The rule arms in shadow, passes its week inside the FP budget, and the UUID enters the registry as the permanent tracking key across both backends.' },
        ],
        verdict: 'A production Sigma rule shipped to two backends with verified mappings, negative test cases in the repo, two tokenizer/wildcard traps caught before arming, and an honest limitation note separating the portable pairing logic from the SIEM-native rarity term. Portability was proven by diff and test — not assumed from the format.',
      },
      mistakes: [
        'Using contains for binary names. `cmd` matches `runcmd` and `,cmdlet`; endswith plus a path facet is the behavior-accurate shape.',
        'Treating Sigma aggregation/thresholds as portable. The condition engine has no memory — thresholds belong to the backend layer, stated honestly.',
        'Skipping per-backend conversion diffs. Field mappings and case-sensitivity live in the pipeline layer; the YAML alone proves nothing about your SIEM.',
      ],
      practice: {
        guided: 'Take the draft selection `Image|contains: powershell` and rewrite it to behavior-accurate Sigma: endswith, the parent facet from the worked case, and one modifier for encoded payloads. Explain each change in one line as if defending it in review.',
        challenge: 'A teammate proposes a Sigma rule with condition `selection | count() > 5`. Write the review verdict: what Sigma can express here, what it cannot, and the two acceptable implementations (backend-native threshold vs paired portable rule) with the tradeoff each carries.',
      },
      takeaway: 'Sigma\'s value is the contract: behavior-phrased rules with stable ids, selections that model technique alternatives, and modifiers you understand at the backend level. Its limits are equally contractual — no state, no aggregation, no baselines. Ship rules with test events and conversion diffs, and portability becomes a measured property instead of a hope.',
      killChain: ['Installation', 'Command and Control'],
    },

    // ----------------------------------------------------------
    {
      id: 'det-04', title: 'Detection-as-code: pipelines, tests and drift control', mins: 10,
      objectives: [
        'Run detection content in version control with the review, CI and deployment gates that code gets.',
        'Author unit tests for rules: sample events that must fire and must not fire, executed in CI on every change.',
        'Explain rule drift — silent schema changes, field renames, source loss — and the monitoring that catches it.',
        'Implement rollback and change-attribution so a bad rule can be reverted in minutes with an audit trail.',
        'Scale the pipeline across teams: shared libraries, linting standards and the rule-quality checklist that CI enforces.',
      ],
      sections: [
        { h: 'Rules in git, not in the console', md: `The console-edit workflow makes every rule a snowflake: no history, no owner, no review, and a "fix" that quietly deletes someone else's logic. Detection-as-code moves content to a repository: rules as files, changes by **pull request**, review gates (the det-01 checklist, enforced), and CI that runs linting + tests before merge. The deploy pipeline ships merged rules to the SIEM on a cadence — and, critically, **detects out-of-band console edits** (state-sync drift checks): the console change that skips review is found and reverted or adopted properly within a day.` },
        { h: 'Tests are the review that never gets tired', md: `Every rule carries a test set: **positive events** (must fire — the technique's real shapes) and **negative events** (must not fire — the enumerated FPs from the spec). CI executes them against the rule logic on every PR: the modifier trap from det-03 (the \`contains: cmd\` that matches \`runcmd.exe\`) is a failing test, not a queue incident three weeks later. Beyond per-rule tests, repo-level CI lints structure (required fields, id uniqueness, ATT&CK tag validity, status field) and runs the **mapping tests**: does the rule still compile against each backend's current schema? The test suite is the team's institutional memory — the reviewer who left took their knowledge; the tests stayed.` },
        { h: 'Drift: the silent killer', md: `Rules fail without errors: a log schema rename turns a selection into a no-op; a source stops shipping; an index moves and the logsource mapping silently routes to nothing. The defenses: **schema contract tests** (CI validates critical fields still exist in the ingest pipeline), **canary events** (synthetic technique events replayed into the pipeline on a schedule — the rule must fire; if it does not, the pipeline, not the technique, broke), and **volume dashboards** per rule family (a rule that stopped firing entirely is either great news or a no-op — the dashboard plus canary distinguishes them). Drift checks are unglamorous and are the difference between a detection program and a rule graveyard.` },
        { h: 'Rollback and attribution', md: `When a rule melts the queue at 02:00, the fix is \`git revert\` + pipeline deploy — minutes, with the audit trail intact. The registry records: who changed what, when, why (the PR body), and the efficacy history. This is also the compliance story: an auditor asking "prove this control was in place in Q1" gets a tag, not a console screenshot. The same history powers the **exclusion audit** from det-07 — every tuning change is a reviewed commit, so "why does this rule not fire on X?" has an answer with an author and a date.` },
        { h: 'Scaling past one team', md: `Multiple teams authoring content needs shared structure: a **library** of reusable selections and macros (the writable-path list, the installer lookup — one source of truth, versioned), linting that enforces the house style (title phrasing, tag coverage, falsepositives required), and an ownership model (CODEOWNERS-style: security-content changes route to the detection team; data-source mappings route to the platform team). The pipeline is also the onboarding tool: a new engineer's first PR failing CI on a tokenizer trap teaches more than a month of shadowing.` },
      ],
      tips: [
        'Replay synthetic canary events on a schedule — the rule that must fire and does not is your pipeline telling you it broke before an incident does.',
        'A rule without negative test cases is not done: the FPs you enumerated in the spec are the tests, and CI executes them better than memory does.',
      ],
      worked: {
        scenario: 'Your team inherits 340 rules living in three SIEM consoles, edited by six people over two years. An auditor\'s finding and a near-miss (a schema rename silenced a critical rule for 11 days) force the migration to detection-as-code. You own the pipeline design and the migration plan.',
        steps: [
          { action: 'Export, deduplicate and grade before migrating anything', detail: 'The export reveals: 61 duplicate rules across consoles, 40 rules referencing a decommissioned source, 28 with no owner inferable. The migration triage: duplicates merged (one survivor, history noted), dead-source rules retired with memos, ownerless rules assigned or parked. 340 consoles-rules become 221 candidates — the count drop is the first quality win and the argument-saver when someone asks why numbers shrank.' },
          { action: 'Stand up the repo with structure and CI before bulk import', detail: 'Repo layout: rules/ by logsource, tests/ mirrored per rule, mappings/ per backend, lib/ for shared lists. CI stage one: lint (structure, ids, tags, required falsepositives). Stage two: test execution. Stage three: backend compile checks. The first PR is a template rule with deliberate lint failures — the team\'s training artifact.' },
          { action: 'Migrate in risk order with tests written per rule', detail: 'Batch one: the 30 rules protecting the incident-review-critical techniques (the near-miss rule first, its negative tests reconstructed from its FP history). Batches two/three: by rule family. Each migration PR carries the rule, tests, and a registry entry. The console rules are frozen read-only at batch one — new edits land in the repo or nowhere.' },
          { action: 'Deploy the drift defenses with the pipeline', detail: 'Canary replay for the 12 canary-family techniques (hourly, alerting on no-fire), schema contract tests in CI for the 40 critical fields, per-rule fire-rate dashboards, and the console state-sync check (out-of-band edits open a ticket automatically). The near-miss failure mode — silent no-op — now has three independent alarms.' },
          { action: 'Prove the pipeline with the audit trail and the first revert', detail: 'The auditor gets: repo history as control evidence (every change authored, reviewed, dated). Week three produces the pipeline\'s first real incident: a tuning PR broadened a selection; the negative test for the excluded case failed in CI — caught pre-merge — and the follow-up hotfix-revert drill ran in six minutes. The pipeline\'s value is demonstrated by the bad change that never reached the queue.' },
        ],
        verdict: 'The migration delivered: 340 console snowflakes became 221 owned, tested, versioned rules with CI gates, three independent drift alarms (canary, schema contracts, fire-rate), console freeze with state-sync checks, and an audit trail that satisfied the finding. Quality effects on day one: 61 duplicates and 40 dead rules gone before a single new detection was written.',
      },
      mistakes: [
        'Migrating rules 1:1 into the repo. The export-first triage (dedupe, dead-source, ownerless) is where the first quality win lives.',
        'Believing CI is lint-only. The tests that matter are the negative cases — the FPs you promised in the spec, executed on every change.',
        'Freezing the console without state-sync checks. The console edit that bypasses review will happen; drift detection makes it visible instead of silent.',
      ],
      practice: {
        guided: 'Design the CI stages for your own rule repo: list what each stage checks, what fails a PR, and what runs on schedule rather than per-PR (canaries, drift checks). Mark the one stage your current workflow has no equivalent of.',
        challenge: 'Write the migration triage rubric for the inherited-340-rules case: the five categories (migrate, merge, retire, park, rewrite), the evidence each category requires, and the one-line stakeholder message that explains why the rule count dropped by a third.',
      },
      takeaway: 'Detection-as-code is not a fashion — it is the difference between rules and content: versioned, tested, reviewed, reverted and auditable. The pipeline pays for itself the first time CI catches a tokenizer trap, the first time a canary catches a broken pipeline, and the first time an auditor asks for evidence. Migrate by triage, not by copy-paste.',
    },

    // ----------------------------------------------------------
    {
      id: 'det-05', title: 'YARA for SOC analysts: signatures that survive', mins: 11,
      objectives: [
        'Author a YARA rule with correct structure: meta, strings (text, hex, regex), conditions and module use (pe).',
        'Build family-identifying rules from triage artifacts — structural traits, import profiles, imphash-class features — instead of brittle unique strings.',
        'Manage performance: condition ordering, module cost, and the difference between scan-on-endpoint and scan-on-corpus economics.',
        'Test rules against benign corpora to quantify false-positive risk before deployment to endpoints.',
        'Maintain rules across family evolution: versioning, when to broaden, when to split, and the retirement path.',
      ],
      sections: [
        { h: 'What YARA is for in a SOC', md: `YARA describes **malware families and tooling** by structural pattern: "files like this". The SOC uses it at three ranges: **triage** (does this sample match known tooling?), **retrohunt** (where has this family been in our corpus/history?), and **deployment** (endpoint/EDR custom indicators, mail-gateway scanning). The craft decision up front: a rule for **one build** (exact strings — fast, dies on recompile) vs a rule for a **family** (structural traits — harder to author, survives tool updates). SOC value mostly lives in family rules; build-exact rules are a CTI delivery format.` },
        { h: 'From sample to rule: the structural approach', md: `Triage artifacts feed the rule: strings dump (unique-enough phrases, config URLs, mutexes, PDB paths), PE structure (imports profile — the API set that betrays capability: VirtualAlloc + WriteProcessMemory + CreateRemoteThread is injection-shaped; section names/entropy oddities; the pe module's imphash for import-profile matching), and packer/behavior notes. Family rules combine 2-3 **independent** traits in the condition (e.g., a distinctive resource section trait and an import-pattern test) — independence is what survives the author changing one string. The anti-pattern: one long unique string = one recompile away from dead.` },
        { h: 'Performance and the cost of modules', md: `Condition order matters: cheap string tests before module calls (\`uint16(0) == 0x5A4D\` MZ check first), regex as a last resort, and the \`pe\` module only after the MZ gate — scanning engines evaluate conditions per file, and module calls on every text file are how a scan takes hours. On-endpoint deployment has a stricter budget than corpus scanning: a rule that costs 200ms per file across 500k files is an outage, not a detection. The house rule: every deployed rule states its measured scan cost on the reference corpus, and regex-heavy rules stay in the corpus tier.` },
        { h: 'Testing before deployment', md: `The false-positive corpus is the equivalent of the negative test set: scan against the OS image inventory, installed-software corpus, and (honestly) everything in \`C:\\Windows\` — a rule matching compiler-generated binaries will fire on every dev machine and half of IT. Quantify: matches per 10k benign files, and which benign families matched. Rules also get **variant testing**: the known samples of the family (and close cousins) must match, and — the hard honesty — samples of *other* families should not. A rule that fires on its family and nothing else, across both corpora, with a stated scan cost, is deployable.` },
        { h: 'Maintenance: families drift', md: `Tooling updates break rules — strings change, imports shift with a compiler bump, packers rotate. The maintenance loop: retrohunt on new samples (does the rule still catch the family?), version bumps with changelogs (v2 broadened the string set, v3 replaced a broken trait), and the split decision — when a family forks into two lineages with different traits, one rule becomes two, each with its own evidence. Retirement with a memo applies here as everywhere in this course: a rule kept alive that matches nothing but costs scan time is a tax. The rule registry for YARA mirrors the detection registry — same discipline, different artifact.` },
      ],
      tips: [
        'Gate every pe-module call behind uint16(0) == 0x5A4D — module calls on non-PE files are how scans become outages.',
        'Combine 2-3 independent structural traits for family rules; single-string rules die on the first recompile.',
      ],
      worked: {
        scenario: 'IR hands you three samples of a loader family seen across two incidents, plus one sample the vendor labels the same family but which your EDR missed. You own producing a family rule for corpus retrohunt and mail-gateway deployment.',
        steps: [
          { action: 'Extract the traits that look structural, not incidental', detail: 'Across the four samples: a distinctive mutex prefix, a PDB path convention leaking the builder, a consistent import profile (VirtualAlloc/WriteProcessMemory without CreateRemoteThread — self-injection shaped), and a resource section with anomalous entropy. The config URLs differ per build — explicitly rejected as rule material. Two independent traits chosen: mutex-prefix string + import-profile test via pe.imphash-class match.' },
          { action: 'Author with the performance gate first', detail: 'Condition: MZ gate, then the string test, then the pe module test — the module never runs on non-PE files. Regex avoided entirely (gateway deployment target); the mutex prefix is a stable-enough literal. Meta carries family name, confidence, first-seen dates, and the author/review chain — the same registry discipline as Sigma ids.' },
          { action: 'Run the benign corpus honestly', detail: 'Reference corpus: 10k benign binaries (OS image inventory + installed software). Two matches — both a legit installer family sharing the mutex-prefix convention. The string test gains an additional differentiator byte-sequence that the installer lacks; the import test stays. Re-run: zero benign matches, at a measured 4ms/file average.' },
          { action: 'Validate family coverage including the cousin', detail: 'The four known samples match. The retrohunt over 90 days of corpus history finds 9 more samples of the family — three predating the first incident, which re-dates the campaign and hands CTI a real finding. The vendor-labeled cousin matches on the import trait but not the mutex — splitting decision: keep the strict rule for the mainline family, note the cousin for a second rule rather than broadening this one into noise.' },
          { action: 'Deploy with the maintenance loop attached', detail: 'Mail-gateway deployment with the measured cost documented; monthly retrohunt scheduled; version v1.1 changelog records the installer disambiguation. The rule registry entry carries the retirement criterion — if two consecutive retrohunts produce zero family matches and CTI reports the family retired, the rule is archived with a memo.' },
        ],
        verdict: 'A deployable family rule: two independent structural traits, module cost gated, 4ms/file measured, zero benign matches on a 10k corpus after one disambiguation pass, nine previously-unknown family samples recovered by retrohunt (re-dating the campaign), and the cousin correctly kept out via a split decision instead of a broadening. Maintenance loop and retirement criteria attached before deployment.',
      },
      mistakes: [
        'Building on config URLs and build-specific strings. They identify one build; structure (imports, resources, conventions) identifies the family.',
        'Running pe-module conditions without an MZ gate. The scan cost is paid on every file the engine touches, most of which are not PE files.',
        'Deploying after only sample testing. The benign corpus is the test that protects the deployment — the two-installers match in the worked case is the normal outcome, not the exception.',
      ],
      practice: {
        guided: 'From the worked case, write the rule skeleton: condition order (gate → string → module), the meta block, and the one-line justification for why the config URLs were excluded. Then state which trait you expect to break first and why.',
        challenge: 'Design the benign-corpus test plan for your estate: the three corpora you would assemble, the match threshold that blocks deployment, and the extra test required before mail-gateway (vs corpus-only) deployment.',
      },
      takeaway: 'YARA\'s craft is choosing traits that survive: structure over strings, independence over uniqueness, and honest corpus testing over sample-only validation. Performance is part of correctness — gate the modules, measure the cost, and keep the registry discipline (versions, changelogs, retirement) that every other detection artifact in this course obeys.',
      killChain: ['Delivery', 'Installation'],
    },

    // ----------------------------------------------------------
    {
      id: 'det-06', title: 'Testing detections: purple drills, canaries and efficacy metrics', mins: 11,
      objectives: [
        'Run atomic technique testing (Atomic Red Team-style) to validate that a rule fires against the behavior it claims.',
        'Design purple-team drills that test the full pipeline — telemetry, rule, alert routing, analyst action — not just the rule.',
        'Define and measure rule efficacy: TP rate, FP rate, alert-to-incident conversion, MTTD per technique family.',
        'Explain canary/deception signals as precision instruments for pipeline health, distinct from technique validation.',
        'Run the feedback loop: test results become tuning tickets, coverage-map updates and telemetry requirements.',
      ],
      sections: [
        { h: 'Does the rule fire? Atomic validation', md: `Atomic testing executes the technique's smallest honest unit — the T1059.001 shape, the service-create-from-user-path action, the OAuth consent flow — against a controlled host and checks the rule fired. This is the only proof that the rule detects the **behavior** rather than the author's memory of a sample. The discipline: test the rule's **selections individually** (which alternative fired?), at the required logging level, on a host that mirrors production telemetry; and record results in the registry. A rule that passes its test-event set but fails atomic validation has a mapping or field problem — which is exactly the failure class CI cannot see from YAML alone.` },
        { h: 'Purple drills: the pipeline is the system under test', md: `The drill extends past the rule: execute the technique **and time everything** — did the event arrive (pipeline), did the rule fire (detection), did the alert route to the right queue (ops), did the analyst reach the right verdict (humans)? The measured numbers — telemetry latency, detection latency, triage quality — turn "we would catch that" into a duration and a confidence. Purple drills also test the **harder half**: containment actions run by IR under time pressure against the technique. The output artifact is the same shape as an incident timeline — because the best drills are reconstructions of the last real incident, with the attacker replayed and the defense measured.` },
        { h: 'Efficacy metrics that matter', md: `Per rule, tracked over time: **precision** (TP / (TP+FP)) — drift here is the tuning signal; **alert-to-incident conversion** — rules that never become incidents are either superb early-warning or dead weight (trend + triage notes disambiguate); **FP hours** — analyst minutes consumed per week, the metric finance understands; **MTTD per technique family** — the drill-measured duration. Per program: **coverage** (the map from det-02, zone counts), and **validated coverage** — the subset proven by atomic/purple testing, which is always smaller than the paper number. Report both; the gap between them is the honest frontier.` },
        { h: 'Canaries and deception: precision instruments', md: `Canary files, decoy credentials, fake service accounts and honeytokens are not technique tests — they are **pipeline health checks with teeth**: anything that touches them is wrong by definition, so precision is 100% by construction, and any silence means the pipeline (not the technique) broke. Deploy them where the path is behaviorally unique (canary file in the shares ransomware touches, decoy credential in the vault the AiTM kit would harvest, honeytoken OAuth grant). The detection rule for canary access should be trivially reliable — its job is to prove the pipeline works and to catch the intruder who did everything else right.` },
        { h: 'Closing the loop', md: `Test results route to four destinations: **tuning tickets** (the FP the drill exposed), **telemetry requirements** (the atomic test the pipeline could not see — a det-02 cell), **coverage-map updates** (validated coverage, not paper coverage), and **rule retirement** (the drill that proves a rule cannot work with current telemetry is a retirement memo, not a shame). The quarterly purple report — techniques tested, validated, failed, coverage delta — is the program's honest scoreboard and the strongest budget argument a detection team can make.` },
      ],
      tips: [
        'Atomic-test rules individually per selection — a rule whose second selection has never fired is half a rule you are reporting as whole.',
        'Track validated coverage separately from paper coverage; the gap is where next quarter\'s plan lives.',
      ],
      worked: {
        scenario: 'The registry claims coverage for service-creation persistence from user-writable paths (the det-01/det-03 rule family). A purple drill is scheduled: replay the technique from the last real incident on a staging host, measure the full pipeline, and validate the claimed coverage.',
        steps: [
          { action: 'Replay the technique against production-equivalent telemetry', detail: 'The staging host runs the same Sysmon config and pipeline as production. The drill executes: service create from %APPDATA% (the incident shape), plus two variants — scheduled task from user path, and the LOLBin service-wrapper the actor used as fallback. Three techniques, one drill, per the incident script.' },
          { action: 'Measure the pipeline stages with timestamps', detail: 'Event arrival: 40s (agent to SIEM). Rule firing: service-create rule fires on variant 1 within one aggregation window; variant 2 (task-from-user-path) fires the paired task rule; **variant 3 (LOLBin wrapper) does not fire** — the rule\'s signed-utility list predates the actor\'s current tooling. Routing: correct queue. Analyst action: test-triage reaches the right verdict in 14 minutes with the runbook.' },
          { action: 'Diagnose the failure honestly', detail: 'Variant 3\'s miss is a **selection gap**, not a pipeline failure — the event arrived, the rule logic excludes the wrapper because its parent is a legit service host. The atomic validation did its job: it found the difference between the rule\'s claim and the technique\'s current shape. The registry entry for the family is annotated: validated for variants 1-2, failed variant 3.' },
          { action: 'Fix, re-test and update the map', detail: 'The tuning ticket adds the wrapper shape (the service-host facet, not a new hash list), re-tested atomically within the week: all three variants fire. The coverage map moves the family from paper-covered to validated-covered with the caveat recorded — validated as of the drill date, against the current tooling generation.' },
          { action: 'Ship the scoreboard and schedule the next drill', detail: 'The quarterly report records: three techniques replayed, two validated end-to-end (MTTD 40s detection, 14min triage), one selection gap found and closed, telemetry unchanged, one tuning ticket shipped. The next drill is scheduled against the exfiltration family — the same incident-replay method, one kill-chain stage later.' },
        ],
        verdict: 'The purple drill converted a paper claim into a measured one: two of three technique variants validated end-to-end with latencies recorded, one selection gap discovered (the rule\'s tooling list had aged past the actor\'s toolkit), fixed and re-validated within the week. The registry, the coverage map and the quarterly scoreboard all moved from claimed to validated.',
      },
      mistakes: [
        'Testing only whether the alert exists. The drill\'s value is the timestamps at every stage — routing and triage quality fail more often than the rule does.',
        'Letting the atomic harness substitute for production telemetry parity. A staging host with a different Sysmon config validates nothing.',
        'Reporting validated coverage as coverage. The gap between the two numbers is not embarrassment — it is the honest frontier and next quarter\'s plan.',
      ],
      practice: {
        guided: 'Design the canary set for your estate: three honeytokens (file, credential, OAuth grant), the path each must sit on, and the trivially-reliable detection each gets. For each, write the one-line "why is this path behaviorally unique" justification.',
        challenge: 'Reconstruct your team\'s last real incident as a purple drill plan: techniques to replay, telemetry parity requirements, the four measured stages, and the two registry annotations you expect the drill to produce.',
      },
      takeaway: 'Testing turns coverage claims into measurements: atomic validation proves the rule sees the behavior, purple drills prove the pipeline and the humans, canaries prove the pipeline lives. Track precision, FP hours and validated coverage — and let every failed test become a ticket, a telemetry requirement or a retirement memo, never a shrug.',
      killChain: ['Installation', 'Command and Control'],
    },

    // ----------------------------------------------------------
    {
      id: 'det-07', title: 'False positives, tuning and the exclusion budget', mins: 10,
      objectives: [
        'Classify false positives into the three root causes — tuning gap, authorized activity, attack — and route each correctly.',
        'Design exclusions at the right layer (rule, use case, upstream) with evidence requirements for each.',
        'Operate the exclusion budget: measure FP hours, set precision targets per rule family, and review exclusions on a cadence.',
        'Explain recall risk — how broad exclusions silently reopen coverage holes — and the regression tests that protect against it.',
        'Run the tuning backlog as a prioritized queue with the same lifecycle discipline as rule authoring.',
      ],
      sections: [
        { h: 'Three root causes, three routes', md: `Every false positive is one of: **tuning gap** — the rule's logic needs refinement (the FP is informative; the fix is a rule change); **authorized activity** — a legitimate process the environment genuinely runs (the fix is an exclusion with evidence — owner, change ticket, security review); **attack** — the "FP" is not one (the alert was right; the triage was wrong — route to IR and fix the triage path, not the rule). The misdiagnosis is the danger: calling an attack a tuning gap tunes away the detection; calling a tuning gap authorized activity builds an exclusion that hides the next incident. The routing question: *would a reasonable defender have predicted this benign activity from the spec's FP column?* No → tuning gap. Yes, and documented → exclusion. Yes, but it's malicious → incident.` },
        { h: 'Exclusions at the right layer', md: `Exclusion layers, from safest to most dangerous: **rule-level logic** — the exclusion expresses as behavior ("exclude if parent is SCCM AND path is package cache"), versioned and testable; **use-case level** — the whole rule disabled for an OU/host group where the technique is definitionally legitimate (dev machines for LOLBin rules); **upstream filtering** — dropping events before the rule ever sees them (fast, but blinds every other rule using that data — the layer of last resort). The evidence bar rises with the layer: rule-level needs a test case; use-case needs an owner sign-off; upstream needs an architecture review. The anti-pattern is the console filter someone added at 02:00 that silently deleted a data source for six rules.` },
        { h: 'The exclusion budget', md: `Precision targets are set per rule family, not universally: a canary rule targets ~100% (anything less is pipeline failure), a behavioral rarity rule may honestly run at 70% with high value, a compliance-driven rule at 40% with a size cap. The program metric is **FP hours per week** — analyst minutes consumed by each rule — and the budget conversation is explicit: "this rule costs 6 analyst-hours/week for a technique in our threat model; we accept it" is a decision, whereas untracked noise is a leak. The exclusion registry (like every registry in this course) carries: the exclusion, its evidence, its author, its review date, and its **decay** — exclusions reviewed quarterly either re-justify or die.` },
        { h: 'Recall risk and regression protection', md: `Every exclusion spends coverage: the SCCM exclusion that also matches the attacker's SCCM-impersonating binary is the classic. The protections: **narrow by construction** (exclude the benign shape, not the family — "package cache path" beats "SCCM.exe parent"); **regression tests** (the exclusion change must still fire the atomic event set — det-06's harness run in CI); **exclusion blast-radius review** (which techniques does this exclusion touch? one rule, or the six sharing the lookup?); and the **attacker-in-exclusion assumption** — for high-value rules, the exclusion itself gets a secondary detection (the excluded path alerts at low severity instead of vanishing). Recall is the quiet casualty of tuning; the test suite is what keeps it visible.` },
        { h: 'The tuning backlog', md: `Tuning runs the same lifecycle as authoring: spec change → PR → tests → staged validation → deploy, with the exclusion registry updated atomically. Backlog priority: **FP hours** (pain), **precision trend** (drift), **threat-model relevance** (a noisy rule covering a key technique gets tuned, not disabled), and **inherited exclusions** (the 02:00 console filters found by drift checks get either formalized or deleted). The team-level goal is not zero FPs — it is a queue where every alert is worth an analyst's attention, and the numbers that prove it: precision by family, FP hours trend, and the exclusion registry's decay rate.` },
      ],
      tips: [
        'Narrow exclusions by benign shape, never by family: "SCCM from package cache" is safe, "any SCCM child" reopens the hole the rule was built to close.',
        'Every exclusion gets a review date at birth; an exclusion without a decay plan is a future coverage hole with paperwork.',
      ],
      worked: {
        scenario: 'The service-creation rule from det-01/06 fires 22 times per week; triage notes show 19 are SCCM software distribution, 2 are a backup agent, 1 was an actual unauthorized persistence attempt two weeks ago that was correctly escalated. The queue is losing trust in the rule. You own the tuning cycle.',
        steps: [
          { action: 'Classify all 22 with the three-cause routing', detail: '19 SCCM: authorized activity, owner documented, change tickets exist. 2 backup agent: authorized, but the owner initially untraceable — held at tuning-gap classification until the owning team confirmed (the discipline that prevents ownerless exclusions). 1 true positive: correctly escalated, confirming the rule\'s core value — this rule earns its noise budget if the noise is tuned, not disabled.' },
          { action: 'Design the exclusions at rule level with behavior shapes', detail: 'SCCM: exclude when parent is the SCCM client service AND binary path is the package cache — the benign shape, not the SCCM name. Backup agent: exclude on its published binary path + scheduled-window combination. Both exclusions written as rule logic with test cases: the benign events must not fire; the atomic set (all three drill variants from det-06) must still fire.' },
          { action: 'Run the blast-radius and regression review', detail: 'Blast radius: the package-cache exclusion touches only this rule; the SCCM-name-based alternative would have touched three — the shape-based choice wins. Regression: CI runs the negative events (must-not-fire) and the full atomic set; all green. The one true positive\'s artifacts are added to the positive test set — the real intrusion is now the regression guard.' },
          { action: 'Deploy, measure, and set the family budget', detail: 'Post-deploy week: 3 fires (the true-positive class), precision 100% this sample but honestly projected ~80% with seasonal installer activity; FP hours drop from ~5.5h to <1h/week. The family\'s precision target set at 75% with a 2h/week budget; exclusions entered in the registry with quarterly review dates and named owners.' },
          { action: 'Close the loop on the triage miss', detail: 'The one true positive surfaced two weeks of queue trust erosion — triage notes show it nearly got a "known noise" dismissal. The queue feedback: the rule\'s triage runbook gains the "unmatched SCCM-looking activity escalates" line, and the near-miss is briefed. Tuning fixed the noise; the runbook fix protects the signal.' },
        ],
        verdict: 'A completed tuning cycle with full discipline: 22 fires classified into 20 authorized (2 held until owned), 1 tuning-gap-shaped false alarm, 1 true positive; behavior-shaped rule-level exclusions with tests, blast-radius review and regression protection; measured post-tuning FP hours down 82%; registry entries with owners and decay dates; and a runbook fix for the near-missed true positive. The rule\'s noise budget is now a managed number, not a grievance.',
      },
      mistakes: [
        'Routing an FP to exclusion without the three-cause classification. The "FP" that is an attack tunes away your coverage of exactly the technique you built the rule for.',
        'Excluding by family name (all SCCM children) instead of benign shape (SCCM from package cache). The impersonating binary thanks you.',
        'Letting exclusions live without review dates. Every exclusion decays toward a coverage hole; the registry\'s quarterly review is the only thing standing between them.',
      ],
      practice: {
        guided: 'Take the last ten false positives your team dispositioned and classify each into the three root causes with the routing evidence. Name any that were routed wrong, and what the wrong routing would have cost.',
        challenge: 'Draft the exclusion-review questionnaire your team will run quarterly: the five questions asked of every exclusion, the evidence required to re-justify it, and the automatic-death conditions that delete an exclusion without debate.',
      },
      takeaway: 'Tuning is detection engineering\'s continuous half: classify FPs honestly, exclude benign shapes with tests and blast-radius review, budget precision per family, and protect recall with regression sets — including the real intrusions. The goal is not silence; it is a queue where every alert deserves the analyst who reads it, with numbers that prove the queue is worth trusting.',
    },

    // ----------------------------------------------------------
    {
      id: 'det-08', title: 'From intelligence to content: detections born from reporting', mins: 10,
      objectives: [
        'Extract behavioral detection candidates from a threat report — TTPs and technique shapes, not indicators.',
        'Prioritize intel-driven candidates by threat-model applicability, telemetry feasibility and expected precision.',
        'Write the detection with its assumptions documented: what the report observed, what your telemetry generalizes, what it cannot.',
        'Validate intel-driven rules against the atomic set and report coverage back to the intel team as feedback.',
        'Maintain the intel-content lifecycle: aging, actor-tooling drift, and the decision to keep, generalize or retire.',
      ],
      sections: [
        { h: 'Reading a report as a detection engineer', md: `The report gives you a narrative; the detection needs a **behavior in telemetry**. The extraction pass marks: techniques with ATT&CK mappings (the T-numbers anchor the family), the **observable mechanics** (what process, what API, what protocol pattern), the **infrastructure** (IOCs — useful for sweep and retrohunt, poor as detection logic), and the **attribution caveats** (single-sample claims, unverified tooling names). The output of the reading pass is a candidate list: behavior, required telemetry, expected precision, threat-model fit. Most reports yield 2-4 real candidates; extracting a dozen means you mistook narrative for technique.` },
        { h: 'Prioritization: applicability × feasibility × precision', md: `Not every extracted candidate earns a rule. **Applicability**: does your threat model include this actor class/targeting (a mobile-surveillance chain matters little to an ICS-only shop)? **Feasibility**: does your telemetry support the behavior at the required logging level (det-02's map answers this in seconds — that is why the map exists)? **Precision**: can the behavior be narrowed enough to survive the FP budget (a technique shape that also describes the entire backup industry does not ship)? The scored backlog feeds the same lifecycle as every other rule — intel content is not a fast lane past review; it is a source of well-motivated specs.` },
        { h: 'Writing with assumptions on the label', md: `The intel-driven rule carries its provenance: which report, which claim, what was generalized. "Actor X used tool Y with flag Z" becomes "script host spawned with encoded payload from office-app parent" — the **generalization is the value** (flags change, physics do not), and it must be stated: the rule detects the generalized shape, the report's specific variant is one match of many. The registry entry links report → spec → rule → test set, so when CTI updates the report (tooling changed, actor renamed), the dependency chain shows exactly which content is affected. Unlabeled generalization is how rules end up detecting one 2021 campaign forever.` },
        { h: 'Validation and the feedback loop', md: `Intel-driven rules validate like any other — atomic tests built from the report's observed shapes plus your generalizations — but they add a loop closure: **report back to intel**. What fired, what the FP set looked like, what the telemetry could not see ("the technique requires process-credential access events we do not collect — zone-one cell, requirement filed"). This feedback is what makes intel teams send better-targeted reporting (they learn your telemetry shape), and it is the operational proof of the intel program's value: report → rule → validated coverage → (when lucky) the catch, documented end to end.` },
        { h: 'Aging: the half-life of actor tooling', md: `Intel content decays by two clocks: the **report clock** (the campaign window — sweep value drops fast) and the **tooling clock** (the technique shape survives until the actor retools). The maintenance review asks per rule: still catching the family? generalized enough to survive retooling? applicable to actors beyond the original report (the best intel rules **migrate** from actor-specific to behavior-generic over versions)? The retirement/split decision mirrors det-05's YARA maintenance. The hallmark of a mature program: a rule that started as "Actor X, tool Y, March" and ended as a standing behavioral detection with three actor tags.` },
      ],
      tips: [
        'Generalize the mechanics, label the assumption: "office parent → encoded script host from writable path" outlives any flag list from the report.',
        'Feed results back to the intel team — what fired and what telemetry could not see. It is how reporting quality and coverage improve together.',
      ],
      worked: {
        scenario: 'CTI circulates a report on a financially-motivated actor targeting your sector: initial access via sector-lure spearphish with ISO attachments, execution via a signed remote-tool dropped to ProgramData, persistence via scheduled task under the user profile, C2 over a commercial red-team framework with profile-mimicking traffic. You own the extraction pass and the content decisions.',
        steps: [
          { action: 'Extract candidates with telemetry feasibility marked', detail: 'The pass yields four candidates: (1) office-process spawning mount/collection utilities (ISO pattern) — feasible, high precision; (2) signed remote-tool binary appearing outside its install baseline — feasible via first-seen/rarity, medium precision (remote tools are everywhere); (3) scheduled-task creation under user profile — already covered by the det-01 family (dependency, not new rule); (4) framework-profile C2 shapes — feasible only with TLS fingerprinting telemetry the estate lacks (zone-one cell, requirement filed). Two rules enter the backlog; one is a dependency note; one is a telemetry requirement.' },
          { action: 'Score and spec the two shippable candidates', detail: 'Candidate 1 scores high on applicability (sector-lure targeting matches the threat model), feasibility (process telemetry present) and precision (office→mount utility is rare by fleet-frequency). Candidate 2: high applicability, feasible via rarity join, precision risk from legitimate remote-support usage — spec includes the FP column (IT tooling inventory, helpdesk change tickets) and the rarity term from the start.' },
          { action: 'Author with provenance labels', detail: 'Both rules carry: report reference, the generalization statement ("detects the office→utility spawn shape; the report\'s ISO-specific chain is one instance"), ATT&CK tags, and the caveat that candidate 2\'s logic detects the technique family, not the actor. Test sets built from the report\'s observed shapes plus generalized variants — including the negative cases (legit office add-ins, helpdesk-installed remote tools with tickets).' },
          { action: 'Validate and sweep with the IOCs — separately', detail: 'Atomic validation passes both. The report\'s IOC set (hashes, domains) runs as a **retrohunt sweep**, not as rule logic: it finds two historical proxy hits on the C2 domains 40 days pre-report — the sweep found the actor\'s earlier visit that the behavioral rules (not yet existing then) would now catch at the execution stage. Both results recorded: the sweep proves past presence; the rules prove future coverage.' },
          { action: 'Feed back and schedule the aging review', detail: 'Feedback to CTI: two rules shipped, one telemetry requirement filed (JA3-class TLS telemetry), the 40-day pre-report proxy finding returned to the report thread. Aging review set: 90 days — by then the expected outcomes are either catches, precision data, or the generalization review that migrates the rules from actor-tagged to behavior-generic.' },
        ],
        verdict: 'One report converted into two behavior-generalized detections with provenance and test sets, one dependency note (existing coverage), one honest telemetry requirement (zone-one cell), and a retrohunt sweep that independently confirmed pre-report presence. The intel→content pipeline produced coverage, feedback and a historical finding — with the generalization explicitly labeled so the rules outlive the report.',
      },
      mistakes: [
        'Building rules from IOCs because they are concrete. Hashes die on recompile; the office→utility spawn shape is the part that survives.',
        'Shipping actor-specific logic without the generalization label. Six months later the rule detects one dead campaign and nobody knows what it actually watches for.',
        'Treating intel rules as review-exempt. Well-motivated specs, yes — fast lanes past the FP budget, no.',
      ],
      practice: {
        guided: 'Take any recent threat report in your sector and run the extraction pass: list every candidate with behavior, telemetry feasibility (zone from det-02), precision guess and threat-model fit. Mark which you would spec, which are dependencies on existing coverage, and which become telemetry requirements.',
        challenge: 'Write the aging review for the worked case\'s candidate-2 rule at the 90-day mark under two scenarios: (a) two true positives, four FPs from unlicensed remote tools; (b) zero fires of any kind. For each, the decision, the registry change and the feedback to CTI.',
      },
      takeaway: 'Intel becomes detection value through a translation discipline: extract behaviors, not indicators; prioritize by applicability, feasibility and precision; write with the generalization on the label; validate, sweep and feed results back. The best intel rules age in one direction — from actor-specific to behavior-generic — and that migration is planned in the first version, not hoped for later.',
      killChain: ['Delivery', 'Installation', 'Command and Control'],
    },
  ], [...DETX_EXPANSION, ...DET_BRIDGE_EXPANSION]),
}
