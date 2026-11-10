// ============================================================
// CyberRange SOC — Academy 4.0 quiz bank expansion · DET-401
// SERVER-SIDE ONLY — imported exclusively by the quiz grading
// API. Never import from client components: answers ship nowhere.
// Every question must be answerable from the new lesson content.
// ============================================================
import type { QuizBankEntry } from './academy-quiz-types'

/** Knowledge checks — 5 questions per new lesson; ids = lesson ids. */
export const DETX_KC: QuizBankEntry[] = [
  {
    id: 'det-09',
    questions: [
      {
        q: 'Your KQL rule rare_rdp_destination_pairs opens incidents where analysts see five raw columns whose order changes between fires. Which anatomy principle is being violated?',
        options: [
          'Filter early — the rule is scanning too much raw data before restricting the event set',
          'Deterministic output schema — the alert payload must show the same named columns in the same order on every fire',
          'Threshold and grouping logic — the summarize block is computing over the wrong entity keys',
          'Entity mapping — the Account and TargetHost columns are not mapped to incident entities',
        ],
        answer: 1,
        explain: 'The deterministic schema is the fourth part of the anatomy: same columns, same names, same order on every fire, so dashboards, SOAR playbooks and analyst habits all survive. An alert that renders differently on each environment trains analysts to not read it.',
        hint: 'The anatomy section names four parts; which one owns the shape of the alert payload?',
      },
      {
        q: 'In SPL, a detection needs each event to carry the fleet-average duration of its sibling events without collapsing any rows. Which command does the lesson prescribe, and why?',
        options: [
          'eventstats — it computes an aggregation and attaches the result to every original row instead of collapsing them',
          'stats with a by-clause — it already preserves rows while aggregating',
          'a join against a subsearch — the only way to correlate an aggregate with events',
          'dedup after a sort — collapsing duplicates restores the per-row averages',
        ],
        answer: 0,
        explain: 'stats groups and collapses; eventstats computes the same aggregations and writes them back onto each event — lookup-style enrichment. Reaching for a join here is the classic memory-heavy rewrite the SPL craft section warns about.',
        hint: 'The SPL craft section contrasts two aggregation commands by what happens to the original rows.',
      },
      {
        q: 'A Sentinel-style scheduled rule fires correctly in CI, but every incident opens as an empty shell: no user like svc-backup, no host asset like win-fin-02, just the raw result row. What was skipped?',
        options: [
          'The aggregation pipe — summarize is required before incidents can carry context',
          'The lookback overlap — incidents without entities are a boundary-miss symptom',
          'Entity mapping — Account and Host columns must be mapped so incidents carry asset and user context',
          'The dedup key — incidents deduplicate their entities away without one',
        ],
        answer: 2,
        explain: 'Entity mapping anchors the incident to a user and an asset, powering incident merging, timelines and automation triggers. The query technically works without it; the workflow does not — an entity-less incident cannot be correlated with anything the SOC already knows.',
        hint: 'The KQL craft section treats one step as what turns result rows into anchored incidents.',
      },
      {
        q: 'Rule svc_kerberoast_ratio runs every 10 minutes with a lookback of exactly 10 minutes. A burst of events spanning 10:58 to 11:03 produces no alert. What is the failure?',
        options: [
          'The threshold is set too high for the burst volume to clear',
          'The dedup key suppressed both windows because they shared entity keys',
          'The known-benign corpus excluded this event shape in CI',
          'The lookback equals the frequency with no overlap — events straddling the window boundary fall between runs',
        ],
        answer: 3,
        explain: 'Boundary misses are the classic silent gap: a lookback exactly equal to frequency drops every event pair straddling a boundary. The fix is a few minutes of overlap plus a dedup key on entity keys so the overlap never double-alerts.',
        hint: 'The scheduling section: what happens to straddling events when lookback equals frequency?',
      },
      {
        q: 'Per det-09, what does a query detection need before it counts as authored content rather than console scratch?',
        options: [
          'A faster runtime and index-time optimization pass',
          'A dashboard so analysts can find its output reliably',
          'Git residence with owner, version, review and both corpus tests — the same pipeline as the Sigma content',
          'A higher severity so it is triaged ahead of feed rules',
        ],
        answer: 2,
        explain: 'The 02:00 console query is a lead; it becomes a deployment artifact when it lives in git with an owner and a version, passes peer review, and ships with the known-bad and known-benign corpus test report — the same gates as every other rule.',
        hint: 'The opening section separates a console lead from content by naming four things it must carry.',
      },
    ],
  },
  {
    id: 'det-10',
    questions: [
      {
        q: 'A detection keys on Sysmon Event 7 image loads, but the coverage report shows 830 of 2,770 servers send none. What authored artifact does the lesson demand ship with the rule?',
        options: [
          'A fallback query approximating image loads from native 4688 events',
          'A per-host allowlist of the 830 uncovered servers, excluding them from the rule',
          'A severity downgrade so analysts triage the rule last on uncovered hosts',
          'An honest coverage statement naming the blind spot, its size and the compensating control',
        ],
        answer: 3,
        explain: 'The worked case ships the rule scoped to covered hosts with the coverage statement attached: percentage covered today, the ticketed path to full coverage, and the named compensating control — so nobody downstream rediscovers the gap during an incident.',
        hint: 'The worked case closes with the rule shipping alongside a statement — of what, exactly?',
      },
      {
        q: 'An admin disables DLL capture in Sysmon on server srv-app-14 to quiet a performance complaint. Which standing content catches this before a rule silently no-ops?',
        options: [
          'The per-host event-id arrival-rate monitor alerting when a covered host goes silent',
          'The license ingestion monitor, which drops along with the event volume',
          'A YARA rule targeting the modified Sysmon configuration file',
          'The ATT&CK coverage map, which updates automatically from rule tags',
        ],
        answer: 0,
        explain: 'The one-off coverage query becomes a standing detection: per-host event-id arrival over a trailing window, alerting when a covered host goes silent — the next silent host is a dead agent, a reverted config or an exclusion, all of which masquerade as detection failures first.',
        hint: 'The coverage monitoring move: what does the one-off report become so it keeps watching?',
      },
      {
        q: 'During an IR you find auditd rules were flushed with auditctl -D on Linux jump host lin-jump-02, and an ETW session was stopped on Windows server win-dc-03. How does the lesson classify this activity?',
        options: [
          'Data-quality failures that masquerade as detection gaps',
          'Sensor tamper — a detection surface in its own right, with its own watcher detections',
          'Expected maintenance noise that belongs in the false_positive field',
          'Parser failures in the ingest pipeline',
        ],
        answer: 1,
        explain: 'ETW session stopping (the Silence family), auditd rule removal and driver unload attempts are sensor tamper. The countermeasures are content — session state events, rule-count drops, heartbeat loss, self-protection alerts — registered and owned like any other rule, mapped to the impair-defense family.',
        hint: 'The tamper surface section ends with detections that watch the watchers — under which ATT&CK idea?',
      },
      {
        q: 'Why do commercial EDR agents still observe process creation on hosts where native process logging is disabled?',
        options: [
          'They silently re-enable Windows logging during agent deployment',
          'They poll WMI at a frequency high enough to never miss a process',
          'They register kernel process, thread and image callbacks directly rather than reading the native event log',
          'They reconstruct creation events from .NET ETW provider data',
        ],
        answer: 2,
        explain: 'Kernel callbacks fire regardless of the event log configuration — but the resulting events are only as good as the user-mode pipeline that filters, queues and ships them, which is exactly where throttling and admin-added exclusions bite.',
        hint: 'The providers section: what do commercial EDRs register that native logging never uses?',
      },
      {
        q: 'A vendor demo claims full process lineage from its agent, quoting a 99.9 percent capture rate. What does the lesson tell you to request instead?',
        options: [
          'An event-id-level coverage matrix with per-event field population, verified by your own technique replays',
          'A joint roadmap session to discuss lineage requirements',
          'A written SLA covering missed process events',
          'A reduced per-endpoint price for the uncovered event ids',
        ],
        answer: 0,
        explain: 'Datasheet lineage is usually a join you build from event chains, not a field that arrives populated. The vendor question is the event-id-level matrix — and the verification is your own atomic-style replays per technique, measuring what actually arrived in the SIEM.',
        hint: 'The coverage question section asks for matrices instead of brochures — verified how?',
      },
    ],
  },
  {
    id: 'det-11',
    questions: [
      {
        q: 'You tighten the content match in Suricata rule sid 2401042, but the deployment tool never reloads it. What did you forget?',
        options: [
          'Bumping the revision — reload tooling decides a rule changed by watching rev',
          'Moving the sid into the vendor feed range below one million',
          'Adding a threshold so the rule alerts once per source per window',
          'Renaming the msg field to match the new content match',
        ],
        answer: 0,
        explain: 'Every edit bumps the rev: it is how deployment tooling knows a rule changed and must be reloaded. A silent no-reload leaves the old logic running under the new metadata — which is why revision discipline is not optional craft.',
        hint: 'The Suricata craft section: which field tells reload tooling that a rule changed?',
      },
      {
        q: 'Your Zeek notice rare_sni_multihost fires on a new SaaS rollout that has a procurement ticket. What is the honest allowlist handling?',
        options: [
          'A permanent suppression for the SaaS provider SNI to end the noise permanently',
          'An exclusion of all TLS traffic from the egress subnet during rollout',
          'A dated, ticketed entry with a 90-day expiry, reviewed when the expiry fires',
          'A severity downgrade for every notice involving SaaS SNIs',
        ],
        answer: 2,
        explain: 'Allowlist entries carry the ticket number, the justification and an expiry — never a permanent suppression. An undated allowlist is a permanent blind spot wearing a temporary name; the monitoring-probe population is better excluded by a source-subnet predicate.',
        hint: 'The false-positive reality section: what must every allowlist entry carry besides the value itself?',
      },
      {
        q: 'Why does the lesson push C2 detection content toward SNI rarity and DNS query shape instead of destination IP rules?',
        options: [
          'IP-based rules are harder to express in Suricata syntax',
          'IP intelligence is only available in commercial feeds',
          'SNI is never encrypted, unlike destination addresses',
          'CDNs and cloud fronting rotate destination IPs weekly, while application-layer behavior survives rotation',
        ],
        answer: 3,
        explain: 'Destination IPs rot through CDN and fronting rotation; the durable signals are application-layer protocol behaviors — rare SNI, query shape, periodicity — computed on parser logs, which is what T1071-style coverage means for the detection engineer.',
        hint: 'The ATT&CK coverage section: which signal class survives infrastructure rotation?',
      },
      {
        q: 'A crafted pcap staging three internal addresses completing TLS handshakes to one fresh SNI (updates-mgr.example), plus a week of benign production traffic, runs against a new Zeek script in CI. What is this discipline called for?',
        options: [
          'Load testing — proving the sensor survives production volume',
          'Both corpora: the known-bad replay must fire and the benign corpus must stay silent',
          'Regression testing — proving the script still parses ssl.log rows',
          'Coverage testing — proving the parser extracts the SNI field',
        ],
        answer: 1,
        explain: 'The crafted pcap proves the notice fires with the right payload and entities; the benign corpus — with its CDNs, scanners and health checks — proves silence. The CI job replays both on every change to the script or the rule set.',
        hint: 'The testing section names two pcaps proving two directions — which proves which?',
      },
      {
        q: 'What makes a Zeek notice able to express the rare-SNI multi-host behavior when an IDS rule cannot?',
        options: [
          'Notices run at higher priority on the sensor hardware',
          'The script keeps state — a table of SNIs with first-seen and host counts — which no per-packet rule can maintain',
          'Notices bypass thresholding, so they always fire exactly once',
          'Zeek parses TLS payloads that Suricata cannot see at all',
        ],
        answer: 1,
        explain: 'Event handlers maintain tables across connections and days; the multi-host-over-7-days logic is stateful stacking. An IDS rule matches packet by packet and stream by stream, and simply has nowhere to keep the host set — that is the expressiveness gap.',
        hint: 'The Zeek section: what does the script carry between events that a per-packet rule cannot?',
      },
    ],
  },
  {
    id: 'det-12',
    questions: [
      {
        q: 'A password spray hits your estate: one failure per account across 9,000 accounts inside 20 minutes. Which of the four patterns does the lesson assign to this behavior?',
        options: [
          'Rare-pair stacking on account to source pairs',
          'Deviation from own-baseline per account',
          'Ratio — the failed fraction of authentication across many accounts, with low per-account counts',
          'Burst detection on total estate-wide auth volume',
        ],
        answer: 2,
        explain: 'Spray defeats per-account burst thresholds by design — one or two failures each never trips them. The signal is the ratio: the failed proportion across accounts in a window. Brute force is the burst; lateral-movement first touch is the stacking pattern.',
        hint: 'The pattern-to-behavior section pairs spray with one specific lens out of the four.',
      },
      {
        q: 'Backtesting rule rare_user_host_lm over 28 days yields 11 fires per day, 9 of them from a software push service. What does the lesson demand before arming?',
        options: [
          'Arm at low severity and let the queue teach you the residual FP rate over a month',
          'Raise the threshold until the backtest shows zero fires per day',
          'Exclude the 200,000 single-occurrence pairs from the prevalence table',
          'Handle the deployment generator with a carve-out for the machine account and jump subnet, then re-forecast about 2 fires per week',
        ],
        answer: 3,
        explain: 'The worked case removes the benign generator with a carve-out — machine account plus jump subnet, documented in the false_positive field with a review date — dropping the forecast from 11 fires per day to roughly 2 per week while every human rare-pair stays covered.',
        hint: 'The worked case tuned the dominant benign population a specific way — and what number resulted?',
      },
      {
        q: 'What is the cold-start problem in statistical detections, and what is the sanctioned fix?',
        options: [
          'New rules need warm-up data; run them in learn-only mode for a month before trusting output',
          'Lookback tables are empty after SIEM outages; rebuild them from summary indexes first',
          'Statistical rules fire before parsers finish; delay scheduling by one ingestion cycle',
          'New entities lack history so first-seen logic fires on every new hire and rebuilt server; grant grace periods and seed baselines',
        ],
        answer: 3,
        explain: 'Fleet-wide first-seen logic pages about every onboarding and every rebuild: the fix is grace periods — first days exempt, or the first K events used as seed — plus a learn-only staging week. Without it, the rare-pair rule becomes the new-hire fire alarm.',
        hint: 'The windows and lookbacks section names the onboarding failure mode and its remedy together.',
      },
      {
        q: 'A teammate doubles the lookback on stacking rule rare_user_host_lm from 30 to 60 days to catch more activity. What does the lesson say this change is?',
        options: [
          'A tuning tweak that ships without ceremony',
          'A performance optimization, since fewer lookup refreshes occur',
          'A semantic change requiring a re-backtest — longer lookbacks smear incidents into baselines and double cold-start exposure',
          'A metadata change recorded in the changelog only',
        ],
        answer: 2,
        explain: 'Thresholds and lookbacks are semantics, not style: 60 days smears — old incidents suppress rarity tables longer — and doubles cold-start exposure. The rule header documentation exists precisely so parameter changes re-run the backtest or do not ship.',
        hint: 'The documenting-intent section: what must every refactor of the math re-run before shipping?',
      },
      {
        q: 'Which blended rule does the lesson expect to outperform either of its single-pattern components?',
        options: [
          'Rare pair AND a burst of events on that pair within the window',
          'Burst OR ratio, whichever fires first per entity',
          'Own-baseline deviation with a static threshold fallback',
          'Stacking with severity raised one level',
        ],
        answer: 0,
        explain: 'Rarity says never seen before; burst says happening intensely now; together they suppress the benign-once population that dominates raw rare-pair alerts. The blend is the named example of two lenses reinforcing each other against a known FP class.',
        hint: 'The blending section: which two lenses combine, and against which false-positive population?',
      },
    ],
  },
  {
    id: 'det-13',
    questions: [
      {
        q: 'After onboarding a new proxy, the null-rate monitor shows url populated but user null 11 percent of the time, against a 4 percent baseline on the old proxy. What does the lesson say this means?',
        options: [
          'The transform is broken and must be redeployed immediately',
          'A semantic gap — the new proxy only authenticates some traffic; document it, because user-keyed rules run weaker on this source',
          'License exhaustion is dropping events at ingest',
          'The proxy firmware is renaming fields mid-stream',
        ],
        answer: 1,
        explain: 'The 11 percent null-user is the new source only authenticating explicit traffic — a semantic gap to document, not a fault. The monitor watches deviation from per-source baselines, so cliffs like broken transforms or firmware renames stand out from known gaps.',
        hint: 'The worked case gave the new proxy its own null-rate baseline — for exactly this reason.',
      },
      {
        q: 'What is the core portability argument for CIM and ECS normalization?',
        options: [
          'Normalized data compresses better across storage tiers',
          'Vendors require schema compliance for premium support',
          'The SIEM search language only supports normalized field names',
          'One detection authored against the schema runs across many log sources after mapping, instead of rules times sources',
        ],
        answer: 3,
        explain: 'Without a schema every rule is per-source: rules multiplied by sources. With CIM or ECS the cost becomes rules plus mappings — the worked case proved it with eleven existing detections running on the new proxy with zero rule changes beyond one dedup fix.',
        hint: 'The why-normalize section reduces the whole argument to an arithmetic comparison.',
      },
      {
        q: 'The new branch proxy stream, proxy-ng-01, uses the action value deny where your schema expects blocked. Where must the translation live?',
        options: [
          'In each detection rule that reads the action field',
          'In a dashboard filter maintained by the SOC lead',
          'In an ingest-side vocabulary mapping with a test event asserting the translation',
          'In the null-rate monitor thresholds',
        ],
        answer: 2,
        explain: 'Action-vocabulary drift is where sources silently disagree; the translation belongs in the ingest mapping with a corpus test asserting it — so a firmware change that shifts the vocabulary fails CI instead of turning detections into polite no-ops.',
        hint: 'The worked case treated the nine near-match fields specially — how, exactly?',
      },
      {
        q: 'When does normalize-at-search beat normalize-at-ingest, per the lesson?',
        options: [
          'High-volume scheduled detections over hot data',
          'When license ingestion is cheap and parse CPU is expensive',
          'When the schema version never changes',
          'Exploratory hunts across varied sources, where re-mapping without re-ingesting history matters',
        ],
        answer: 3,
        explain: 'Ingest-time buys fast uniform searches on hot data but bakes mappings into stored events — a wrong mapping means re-parsing history, which is ruin. Search-time pays extraction per query but re-maps freely, which is what hunts on new and varied sources need.',
        hint: 'The ingest-versus-search section: which workload values free re-mapping over raw search speed?',
      },
      {
        q: 'A SaaS audit log, saas_hr_tickets, has 12 fields: 5 with no schema home and one string encoding user and action together. The team wants detections on it next sprint. What is the first deliverable?',
        options: [
          'An ingest parser written immediately so the sprint date holds',
          'A temporary schema extension for the five orphan fields',
          'A hunt proving the log has detection value before any engineering',
          'The mapping-effort estimate: field inventory, gap list, hours, and the named detections it unlocks',
        ],
        answer: 3,
        explain: 'The estimate precedes the promise: inventory against the schema, the gap list, the map-or-isolate decision per orphan, and the hours. Without it, leadership dates arrive before the engineering reality and the gap becomes debt with a deadline attached.',
        hint: 'The evaluation section: what comes before any promise of detections on a new source?',
      },
    ],
  },
  {
    id: 'det-14',
    questions: [
      {
        q: 'The job inspector on hourly rule lm_persist_correlate shows 340 seconds, 1.9 GB scanned, and 91 percent of runtime before the first aggregation. What is the first fix?',
        options: [
          'Rewrite the join as an optimized subsearch',
          'Move the filter to the front — constrain index, sourcetype and host before anything else — and question the 30-day window the logic does not need',
          'Increase the schedule frequency so each run scans a smaller slice',
          'Move the rule to the cold tier where data is cheaper to scan',
        ],
        answer: 1,
        explain: 'The profile says the expensive part is everything before the first pipe: a late filter on a non-indexed field over an oversized window. The worked rewrite moved filtering to the front and trimmed the decorative 30-day window to the 24 hours the spec justified — 1.9 GB to 31 MB.',
        hint: 'The worked case: where did the inspector say the time went before the first aggregation?',
      },
      {
        q: 'Fourteen rules each recompute the same per-user authentication rollup every hour. What is the sanctioned fix?',
        options: [
          'Schedule them at staggered times so they never contend',
          'Merge the fourteen rules into one mega-rule with shared logic',
          'A summary-index job that materializes the rollup once, which the consumers then read',
          'Disable twelve of the fourteen as zombies and re-enable on complaint',
        ],
        answer: 2,
        explain: 'Precompute what many rules recompute: the 15-minute summary job costs about 90 seconds a day and drops the 14 consumers from 40 minutes per hour to under a minute — with its own health alert, because a silent summary failure becomes 14 rules no-op-ing at once.',
        hint: 'The acceleration patterns section: what do you build from what 200 rules recompute?',
      },
      {
        q: 'Rule beacon_jitter_fastpath runs every 5 minutes with a 20-minute lookback. What does the lesson say about its cost shape?',
        options: [
          'It costs one quarter of an hourly rule because each run is short',
          'Cost is flat per rule regardless of frequency, only volume matters',
          'The lookback is free because the data is already indexed',
          'It runs 12 times an hourly rule and the lookback multiplies scanned data roughly 4x — the math must be justified by a latency need from the spec',
        ],
        answer: 3,
        explain: '288 runs a day against 24, each paying startup and scan; a 20-minute lookback on 5-minute frequency scans about four times the data per unit time. Frequency is a spec decision with arithmetic attached — the worked case relaxed one sibling from 5 to 15 minutes for two-thirds savings.',
        hint: 'The scheduling math section: which two multipliers ride on every frequency decision?',
      },
      {
        q: 'The quarterly kill-or-fix list finds svc_sharepoint_admin: scheduled hourly, no owner in the registry, no alerts in a year, 40 seconds per run. What is it?',
        options: [
          'A compliance control to be preserved regardless of cost',
          'A canary rule whose silence is its purpose',
          'A zombie search — unregistered and unowned, still burning compute; it joins the kill-or-fix list with an own-or-retire decision',
          'A summary-index consumer whose cost is already amortized',
        ],
        answer: 2,
        explain: 'Zombie searches are scheduled jobs nobody owns, still billing compute; you find them by joining the scheduler list against the registry. The MSSP multiplier sharpens it: per-tenant rules multiply cost by tenants, and the quarterly list is what ends the billing.',
        hint: 'The zombies section: how do you find searches that run but own nothing?',
      },
      {
        q: 'Where do wildcards fit in detection query craft, per the lesson?',
        options: [
          'Nowhere — they are banned outright in all SIEM products',
          'Trailing wildcards like term-star use the index; leading wildcards cannot, and force full scans — avoid them',
          'Only in KQL, which optimizes them transparently',
          'Anywhere, provided the rule passes both corpus tests',
        ],
        answer: 1,
        explain: 'Leading wildcards defeat the index token structure and scan everything they touch; trailing wildcards are index-friendly. It sits in the efficiency craft beside indexed-fields-first filtering, early projection and stats over joins.',
        hint: 'The query efficiency craft section draws a line between two wildcard shapes — which side is safe?',
      },
    ],
  },
  {
    id: 'det-15',
    questions: [
      {
        q: 'Alert dedup and SOAR routing both key on rule names, and your inherited 400-rule estate mixes vendor defaults, names like Random6, and three house styles. What does the lesson prescribe for the rename?',
        options: [
          'A big-bang rename overnight, followed by a memo to analysts',
          'Exporting and re-importing all rules so identifiers regenerate cleanly',
          'A naming migration through an alias table, matching old and new names for a transition window so dashboards, dedup and playbooks keep working',
          'Renaming only rules that fired in the last quarter and archiving the rest',
        ],
        answer: 2,
        explain: 'Names are automation infrastructure: metrics, dedup keys and playbooks match on strings. The migration renames through an alias table with a 90-day dual-match window — skipping it surfaces months later as silently missing metrics.',
        hint: 'The naming section: what travels with every rename so downstream matching survives?',
      },
      {
        q: 'Rule win_word_spawn_powershell watches Word spawning PowerShell but is tagged T1566 (Phishing) because the campaign that inspired it arrived by email. What is wrong, per the lesson?',
        options: [
          'Nothing — campaign origin is the most useful provenance a tag can carry',
          'The rule needs both the phishing and the execution tags to be safe',
          'The tag should name the threat actor rather than a technique',
          'The tag must reflect what the logic detects — scripted execution, the execution sub-technique — not the delivery campaign it came from',
        ],
        answer: 3,
        explain: 'Campaign tags poison coverage maps: the map inherits every dishonest tag and leadership plans against fiction. Tag from the rule logic with the report closed; the worked case re-tagged 17 such rules and reported the honest three-cell regression upward.',
        hint: 'The ATT&CK tagging section: what does the logic detect, versus where the idea came from?',
      },
      {
        q: 'Why does severity need calibration to evidence strength?',
        options: [
          'So dashboards can sort alerts color-consistently',
          'Because the SIEM license prices alerts by severity tier',
          'Because severity is a claim about the world — an estate where everything is critical has taught its analysts to ignore the field',
          'Because ATT&CK requires severity parity per technique',
        ],
        answer: 2,
        explain: 'Severity is what the alert claims about the world; calibrated above evidence strength it becomes noise training for the queue. The metadata audit in the worked case recalibrated critical-severity rules carrying weak evidence as part of the backfill.',
        hint: 'The required-metadata section: what does the severity field claim, and what habit does inflation build?',
      },
      {
        q: 'A platform migration regenerates rule identifiers on every export, orphaning the alert history of 40 rules. What does the lesson require instead?',
        options: [
          'A yearly reconciliation pass to re-link orphaned ids by name',
          'Naming rules by their uuid so ids and names never diverge',
          'Stable identifiers authored once — a Sigma-style uuid plus a CI-checked mapping table to backend ids like saved-search names and sids',
          'Manual export review by the SOC lead before each migration',
        ],
        answer: 2,
        explain: 'The uuid survives renames and ties the registry entry to backend ids across systems; the mapping table is checked in, and CI fails any export that drops or regenerates an id. The worked case documented 40 already-orphaned rules as the one-time cost of learning this.',
        hint: 'The identifiers section: which two artifacts keep history alive across systems?',
      },
      {
        q: 'What does the false_positive field become under the metadata discipline?',
        options: [
          'A static disclaimer copied from the vendor feed',
          'A severity modifier applied by the SOAR platform at routing time',
          'An audit-only field reviewed once a year',
          'Living documentation — every tuning decision updates it, and the backfill reconstructs it from triage notes',
        ],
        answer: 3,
        explain: 'The FP field records each carve-out with its rationale, ticket and review date, so the next engineer reads why the rule is shaped the way it is. The worked backfill populated it from 90 days of queue history — documentation rebuilt from reality instead of folklore.',
        hint: 'The metadata section: what happens to the FP field after every tuning decision?',
      },
    ],
  },
  {
    id: 'det-16',
    questions: [
      {
        q: 'The quarterly review flags 60 rules silent for six months. Before any disable action, what does the lesson demand per rule?',
        options: [
          'A batch memo listing all 60 with a single sign-off from the SOC lead',
          'A cost analysis proving each rule is too expensive to keep running',
          'A successor rule drafted for each of the 60 before any decision',
          'An evidence card — fire history, owner status, telemetry status, efficacy history — because silence has four different causes',
        ],
        answer: 3,
        explain: 'Silence can mean a dead threat, dead telemetry, a dead schedule or a dead parser — only one of those is a safe death. Per-rule evidence cards classified the 60 into telemetry-gone, superseded, extinct and review-required; batch verdicts are how good rules die.',
        hint: 'The worked case: which document precedes every individual deprecation decision?',
      },
      {
        q: 'During the 30-day disabled-but-observable window, rule svc_sharepoint_administration shows a would-have-fired spike on day 9. What happens next?',
        options: [
          'The window extends another 30 days to gather more evidence',
          'The spike is noted in the archive memo for the next quarterly review',
          'The pre-written rollback criterion triggers — the rule is re-enabled pending investigation',
          'A new replacement rule is authored immediately to cover the behavior',
        ],
        answer: 2,
        explain: 'The observable window exists precisely to catch would-have-fired regressions; the rollback criterion is written before deployment and a person is empowered to pull it. This spike made the rule the worked example of why the window exists — not an argument against the cleanup.',
        hint: 'The deprecation discipline section: what does the disable window watch for, day by day?',
      },
      {
        q: 'What distinguishes the content registry from git in the governance model?',
        options: [
          'The registry is the source of truth for rule text; git holds only history',
          'They are duplicates — either can be authoritative if consistently maintained',
          'Git is the source; the registry is the searchable index of operational state — what exists, where it runs, who owns it, status, last-reviewed — auto-synced from merges',
          'The registry only stores retired rules and audit evidence',
        ],
        answer: 2,
        explain: 'Git holds content and history; the registry indexes operational state for the 03:00 on-call engineer and the 09:00 auditor alike. A hand-maintained registry is stale within one sprint — CI syncs it on every merge or it becomes fiction.',
        hint: 'The registry section: which artifact holds operational state, and how does it stay current?',
      },
      {
        q: 'A 200-rule tuning push must ship. What does change management at volume require, per the lesson?',
        options: [
          'A maintenance window and an all-hands announcement',
          'One rule at a time, each with its own change ticket',
          'A freeze exception signed by the CISO',
          'Canary rules first, staged rollout percentages, and instant-rollback criteria written before deployment with a person empowered to pull the lever',
        ],
        answer: 3,
        explain: 'At volume, big-bang changes are unreviewable in flight: five representative canaries, then 10 to 50 to 100 percent, with pre-written triggers — fire rate doubles, precision collapses, runtime errors — and an empowered puller. Rollback decided during an incident is rollback decided badly.',
        hint: 'The change-management section: what gets written before the rollout starts, and who can act on it?',
      },
      {
        q: 'Which metrics does the lesson accept as proof of program value?',
        options: [
          'Total rule count and rules shipped per quarter',
          'Mean time to acknowledge alerts and queue depth',
          'Cost per rule and license utilization percentage',
          'Detections contributing to confirmed incidents, FP-rate trend and coverage delta — with regressions reported openly',
        ],
        answer: 3,
        explain: 'Rule count is the vanity metric in either direction; the program report pairs incident contribution, precision trend and coverage movement. The worked case reported three techniques newly unsupported after retirements — because a report that hides losses stops being trusted.',
        hint: 'The program-metrics section: which three numbers replace rule count, and what must regressions do?',
      },
    ],
  },
]

/** Module assessments — 5 questions per new module; ids = module ids. */
export const DETX_REWIND: QuizBankEntry[] = [
  {
    id: 'det401-m5',
    questions: [
      {
        q: 'KQL rule rare_rdp_pairs fires correctly in CI, but incidents open with no user or host context, and its lookback exactly equals its 15-minute frequency. Which two fixes follow from the module?',
        options: [
          'Rewrite the filter to run earlier and project fewer fields; batch the schedule hourly',
          'Add a threshold to the summarize block; raise severity so triage notices the incidents',
          'Move the rule to a summary index; add a coverage monitor for the source',
          'Add entity mapping for Account and TargetHost; extend the lookback a few minutes past frequency with a dedup key',
        ],
        answer: 3,
        explain: 'Two separate anatomy failures: missing entity mapping leaves incidents unanchored to assets and users, and a lookback equal to frequency drops boundary-straddling events — overlap plus a dedup key is the standard repair. Both are first-week authoring discipline, not advanced tuning.',
        hint: 'One fix comes from the KQL craft section of det-09, the other from its scheduling section.',
      },
      {
        q: 'A new rule depends on PowerShell script-block logging, but the coverage report shows 40 percent of workstations never send event 4104 because a module-logging policy never applied there. Per the module, what ships with the rule?',
        options: [
          'A fallback Sigma rule approximating the behavior from 4688 events',
          'A severity downgrade to informational until coverage reaches 90 percent',
          'Nothing — coverage gaps belong in the quarterly review, not the PR',
          'An honest coverage statement naming the gap, the ticketed fix and the compensating view, plus a standing arrival-rate monitor',
        ],
        answer: 3,
        explain: 'The det-10 worked pattern: quantify the gap, fix what is a template or policy problem, scope the rule to covered hosts, name the compensating control — and turn the one-off coverage query into a standing monitor that catches the next silent host.',
        hint: 'The det-10 worked case: what statement travels with the rule, and what standing content results?',
      },
      {
        q: 'During an IR you find an attacker stopped an ETW session on win-dc-03 and flushed auditd rules on lin-jump-02. Which module content should already have fired?',
        options: [
          'The rare-pair stacking rule, because tampering is a first-seen behavior for those hosts',
          'The null-rate monitor on schema fields for the affected sources',
          'The watcher detections: session state events, audit-log clear, rule-count drops and heartbeat loss — sensor tamper as its own detection surface',
          'The license ingestion monitor, since event volume drops when sensors stop',
        ],
        answer: 2,
        explain: 'The tamper-surface section of det-10: ETW session stopping (the Silence family), auditd rule removal and driver unloads get their own registry content — the watchers are detections mapped to the impair-defense family, not hoped-for side effects of other rules.',
        hint: 'det-10 closes its tamper section with detections that do what to the watchers?',
      },
      {
        q: 'In SPL, a colleague rewrites rule dns_latency_profile, replacing a memory-hungry join with a single command that computes the fleet average and stamps it onto every event without collapsing rows. Which command, from which lesson?',
        options: [
          'stats — it aggregates while preserving rows, from det-09',
          'tstats — it counts from index metadata, from det-14',
          'streamstats — it computes running windows, from det-14',
          'eventstats — it attaches aggregations to original rows, from the SPL craft section of det-09',
        ],
        answer: 3,
        explain: 'stats collapses rows into groups; eventstats computes the same aggregations and writes them back onto each event — lookup-style semantics. The det-09 SPL craft section teaches the distinction precisely because the join alternative is the classic memory-heavy rewrite.',
        hint: 'The SPL craft section of det-09 contrasts two aggregation commands by row semantics — which keeps the original rows?',
      },
      {
        q: 'Six months after your KQL rule rare_rdp_pairs ships from git, a platform migration renames the fields it reads. What makes the change survivable, per the module?',
        options: [
          'The deterministic output schema, which names columns independently of source fields',
          'The entity mapping, which pins incidents to assets regardless of field names',
          'The dedup key, which survives renames because it keys on entities',
          'The CI corpus tests — known-bad must fire and known-benign must stay silent — run against the migrated environment before cutover',
        ],
        answer: 3,
        explain: 'Both corpora in CI are the gate: the known-bad events prove the rule still fires post-migration and the benign corpus proves silence. A query that cannot pass both is not done — and migrations are exactly the moment that discipline pays for itself.',
        hint: 'The det-09 closing section: which two event sets gate every query change?',
      },
    ],
  },
  {
    id: 'det401-m6',
    questions: [
      {
        q: 'A Zeek notice fires on an SNI contacted by 4 hosts that turns out to be a ticketed SaaS rollout, while a rare-pair stacking rule floods on a software push service. What is the module-consistent handling for both?',
        options: [
          'Suppress both permanently; both populations are verified benign',
          'Raise both thresholds until neither fires in staging',
          'Route both alert types to a lower-severity queue and review monthly',
          'The SaaS SNI gets a dated, ticketed allowlist entry with expiry; the push service gets a carve-out in the false_positive field with a review date',
        ],
        answer: 3,
        explain: 'Both lessons converge on the same discipline from different runtimes: benign generators get documented, dated, reviewable carve-outs — never permanent blanket suppressions — so the next engineer can re-derive the tradeoff and the expiry forces a re-review.',
        hint: 'One fix from the Zeek FP section, one from the stacking worked case — what do both carry?',
      },
      {
        q: 'Your network C2 coverage is 300 Suricata rules keyed on destination IPs from a feed, and the IPs rotate weekly through CDNs. What does the module direct instead?',
        options: [
          'Refresh the feed hourly so the IP list stays current',
          'Behavior-keyed content: rare-SNI notices, DNS query-shape rules and periodicity analytics over parser logs',
          'Bump revisions on the existing rules so sensor reloads stay in sync',
          'Add geo and ASN enrichment to the IP rules at query time',
        ],
        answer: 1,
        explain: 'Destination IPs rot; application-layer protocol behavior survives rotation — the T1071-style coverage det-11 teaches, built on parser logs (ssl.log, dns.log, files.log) that no per-packet IDS rule can match, proven with pcap CI on both corpora.',
        hint: 'The ATT&CK coverage section of det-11: which signal class survives rotation, and on which substrate is it computed?',
      },
      {
        q: 'Backtesting a spray-ratio rule over 14 days forecasts 3 fires per week, dominated by a monitoring probe that authenticates against thousands of accounts. What comes next, per the module?',
        options: [
          'Deploy at low severity and let the queue teach you the residual FP rate',
          'Widen the window until the probe spreads out below the threshold',
          'Add the probe to the prevalence table so it becomes common and stops being rare',
          'Handle the probe population with a documented carve-out, then stage: learn-only, shadow, arm — recording the measured numbers as the efficacy baseline',
        ],
        answer: 3,
        explain: 'Forecast from prevalence math first, remove the benign generator with a documented carve-out, then stage the rollout through learn-only and shadow weeks whose measured numbers become the registry baseline. The det-12 discipline applies unchanged to an auth-behavior rule.',
        hint: 'The stacking worked case: forecast, carve-out, then which three rollout stages?',
      },
      {
        q: 'A rare-pair rule with a 7-day lookback floods after Patch Tuesday rebuilds 300 servers — every rebuilt host fires first-seen pairs for a week. Which module concept was not applied?',
        options: [
          'The backtest — patch-week volume should have been in the forecast',
          'The blend — rarity needed a burst component to suppress the flood',
          'The grace period for new entities — cold-start protection for onboarding and rebuilds',
          'The dedup key — alerts should have collapsed per host per window',
        ],
        answer: 2,
        explain: 'Cold start: entities without history make first-seen logic fire on every rebuild and every onboarding. Grace periods — first days exempt, or the first K events as seed — plus a learn-only staging week exist precisely for this population.',
        hint: 'The windows section names whiplash and smearing; the rebuild flood is the third failure mode.',
      },
      {
        q: 'Suricata rule sid 2401042 and a Zeek notice both cover DNS-tunneling-adjacent behavior. How does the module say they must be managed?',
        options: [
          'Independently — different runtimes, different owners, different review cycles',
          'As one portfolio: one backlog, one registry, one ownership standard, each with its own test corpus and review date',
          'The Zeek notice supersedes the Suricata rule because it keeps state',
          'The Suricata rule stays because sids are cheaper to maintain than scripts',
        ],
        answer: 1,
        explain: 'Network content is one portfolio — IDS rules, scripts and NDR analytics tracked in a single backlog with owners and reviews. The failure mode det-11 names is feed rules accumulating unowned while custom scripts fork and drift in sensor directories.',
        hint: 'det-11 opens by collapsing three tool types into a single management idea — which one?',
      },
    ],
  },
  {
    id: 'det401-m7',
    questions: [
      {
        q: 'After mapping a new EDR source to ECS, 13 existing process detections run unchanged — but ingest CPU rises 6 percent and one dedup key needed an edit caught by corpus tests. How does the module frame this outcome?',
        options: [
          'A failure — the parse CPU increase outweighs any portability gain',
          'A success with no caveats — portability is the only metric that matters',
          'A reason to switch to normalize-at-search going forward',
          'The schema tax paid honestly: costs and lossy spots documented against the leverage of rules ported at zero marginal rule cost',
        ],
        answer: 3,
        explain: 'The tax is real — parse CPU, lossy nulls where sources lack fields, version churn — and the honest accounting names it against the leverage. The det-13 worked case published exactly these numbers: effort days, a parse CPU percentage, orphan fields, and detections ported for free.',
        hint: 'det-13 has a section about paying something honestly — what is compared against what?',
      },
      {
        q: 'An hourly correlation scans 1.9 GB per run with 91 percent of runtime before the first aggregation, and fourteen sibling rules recompute the same rollup. What is the module-sanctioned two-part fix?',
        options: [
          'Move it to cold storage and schedule it nightly',
          'Increase frequency so each run scans a smaller slice of data',
          'Disable the rule as a zombie and re-enable it on complaint',
          'Early indexed filtering plus a summary-index job the siblings read, with a health alert on the summary',
        ],
        answer: 3,
        explain: 'Profile first: the late filter and the oversized window are the bill, not the join. Filter early, trim the window the spec does not justify, and precompute the shared rollup once — then watch the summary, because its silent failure no-ops all fourteen consumers at once.',
        hint: 'The det-14 worked case: what moved to the front, and what got materialized once for many?',
      },
      {
        q: 'The null-rate monitor for process.name jumps from 2 to 17 percent overnight on one source. Per the module, what causes does this monitor exist to surface?',
        options: [
          'Dashboard filter errors by the SOC analysts',
          'License exhaustion and storage-tier migration',
          'Sensor tamper on the endpoint fleet',
          'A new unmapped log type arriving, a broken transform, or schema version churn renaming fields — coverage cliffs, announced',
        ],
        answer: 3,
        explain: 'Drift monitors are content: the cliff is how you learn about an unmapped source or a firmware rename before rules silently no-op. The det-13 worked case caught a firmware field rename three weeks after onboarding through exactly this monitor.',
        hint: 'det-13 turns field-coverage cliffs into standing content — which causes does it separate from known gaps?',
      },
      {
        q: 'Rule ransom_canary_contain must run every 5 minutes with a 15-minute lookback to meet its containment SLA. What does the module require you to state about its cost?',
        options: [
          'Nothing — the SLA justifies whatever the rule costs',
          'The name of the owner who approved the frequency',
          'An approximate monthly dollar figure for the license team',
          'The math: 288 runs a day, a roughly 3x overlap scan multiplier, and the measured per-run cost from the job inspector — plus the rollback criterion if it is part of a staged change',
        ],
        answer: 3,
        explain: 'Frequency is a spec decision, but it carries arithmetic: 12 times an hourly rule, an overlap multiplier on scanned volume, and the inspector gives the per-run truth. Latency needs justify cost only when the cost is known — that is the difference between a decision and a reflex.',
        hint: 'The det-14 scheduling section: which two multipliers, and which instrument, make frequency a decision?',
      },
      {
        q: 'A custom application log packs user and action into one string, and three of its fields have no ECS home. The team wants detections on it next sprint. What does the module demand first?',
        options: [
          'A parser in the ingest pipeline, written immediately to hold the date',
          'A temporary schema extension for the three orphan fields',
          'A hunt proving the log has detection value before any engineering',
          'The effort estimate: field inventory against the schema, the gap list, the map-or-isolate decision per orphan, and the named detections it unlocks',
        ],
        answer: 3,
        explain: 'Estimate before promise: the inventory gap list and the hours are the deliverable that keeps the coverage promise from becoming debt. Each orphan field gets a decision — map, isolate or accept — and the null-rate monitor ships with whatever mapping lands.',
        hint: 'Both lessons meet here: what precedes a coverage promise, and what ships alongside a mapping?',
      },
    ],
  },
  {
    id: 'det401-m8',
    questions: [
      {
        q: 'You inherit 400 rules with three naming styles, authors on a fifth, campaign-derived ATT&CK tags, and regenerated ids on two systems. What is the correct execution order from the module?',
        options: [
          'Rename everything first for quick wins, then fix tags, then metadata',
          'Inventory and classify first; then the naming migration with an alias table; metadata backfill in efficacy-priority order; identifier discipline under CI; report from the registry',
          'Registry import first, then a big-bang metadata backfill, then renames as tickets allow',
          'Deprecate the worst 20 percent immediately, then rename whatever survives',
        ],
        answer: 1,
        explain: 'The det-15 worked sequence: nothing changes until the inventory exists; renames go through an alias table with a dual-match window; backfill runs by efficacy priority with owners first; and CI stops id regeneration permanently. The report is a registry query, not a memory exercise.',
        hint: 'The det-15 worked case ordered five moves — what came before any rename, and what closed?',
      },
      {
        q: 'After cleanup, the coverage map loses three techniques because campaign tags were corrected to match rule logic. What does the module say to do with that regression?',
        options: [
          'Keep the old tags to avoid destabilizing leadership reporting',
          'Suppress the coverage report until successor rules restore the cells',
          'Tag the three techniques as covered-by-hunt instead',
          'Report the regression openly — the old map over-claimed, and a report that hides losses stops being trusted',
        ],
        answer: 3,
        explain: 'Honest maps regress when tags become honest; the det-15 worked case reported the three-cell loss upward alongside the precision wins. The same principle governs the det-16 retirement report: coverage delta including regressions, because credibility is the currency.',
        hint: 'Both lessons insist regressions do one specific thing in program reports — what?',
      },
      {
        q: 'A quarterly review flags 60 silent rules: 22 with decommissioned telemetry, 9 superseded, 17 extinct or zero-precision, and 12 needing retest. What happens to the 12, and why?',
        options: [
          'They retire with the rest — silence plus uncertainty is not a retention case',
          'They get new owners and stay armed unchanged',
          'They move to the registry as deprecated-pending-successor entries',
          'They go back for retest rather than to the kill list — some had incident history, and silence has causes that are not deaths',
        ],
        answer: 3,
        explain: 'Batch verdicts are how good rules die: the 12 include rules with prior incident contributions and one whose silence was a broken schedule. Evidence cards classify deaths; the review-required class exists because silence alone is not an obituary.',
        hint: 'The deprecation worked case: silence means four different things — where do the ambiguous ones go?',
      },
      {
        q: 'What makes a staged rollout of a 200-rule tuning push safe, per the module?',
        options: [
          'A maintenance window, senior reviewers on every PR, and a follow-up report',
          'Tenant-by-tenant deployment with weekly metrics review',
          'A freeze exception plus post-deployment shadow monitoring',
          'Canary rules first, rollout percentages, and instant-rollback criteria written before deployment with a person empowered to pull the lever',
        ],
        answer: 3,
        explain: 'At volume the safety is structural: five representative canaries, 10-50-100 percent stages, and pre-written triggers — fire rate doubles, precision collapses, runtime errors — with an empowered puller. Rollback decided during an incident is rollback decided badly.',
        hint: 'The change-management section: what is written before the rollout starts, and who can act on it?',
      },
      {
        q: 'Which pair of metrics, reported quarterly, proves the program per the module?',
        options: [
          'Rules shipped and rules retired',
          'Mean rule age and registry completeness percentage',
          'Search cost savings and license utilization',
          'Detections contributing to confirmed incidents, plus FP-rate trend — alongside coverage delta with its regressions',
        ],
        answer: 3,
        explain: 'The vanity metric is rule count in either direction; the value proof is incident contribution and precision trend, with coverage movement including cells that regressed after retirements or honest re-tagging. The registry makes these regenerable in minutes.',
        hint: 'Both lessons reject the same vanity metric; which three numbers replace it, regressions included?',
      },
    ],
  },
]
