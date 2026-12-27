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
    id: "det-09",
    questions: [
      {
        q: "Your KQL rule rare_rdp_destination_pairs opens incidents where analysts see five raw columns whose order changes between fires. Which anatomy principle is being violated?",
        options: [
          "Filter early — scans too many raw events before narrowing",
          "Deterministic schema — fixed column order",
          "Grouping logic — summarize keys on wrong entity fields",
          "Entity mapping — Account and Host omitted from incident",
        ],
        answer: 1,
        explain: "The deterministic schema is the fourth part of the anatomy: same columns, same names, same order on every fire, so dashboards, SOAR playbooks and analyst habits all survive. An alert that renders differently on each environment trains analysts to not read it.",
        hint: "The anatomy section names four parts; which one owns the shape of the alert payload?",
      },
      {
        q: "In SPL, a detection needs each event to carry the fleet-average duration of its sibling events without collapsing any rows. Which command does the lesson prescribe, and why?",
        options: [
          "eventstats — appends aggregate values onto each original row",
          "stats with by-clause — preserves raw rows while aggregating",
          "subsearch join — sole way to pair aggregates with events",
          "dedup post-sort — restores sibling averages per raw event",
        ],
        answer: 0,
        explain: "stats groups and collapses; eventstats computes the same aggregations and writes them back onto each event — lookup-style enrichment. Reaching for a join here is the classic memory-heavy rewrite the SPL craft section warns about.",
        hint: "The SPL craft section contrasts two aggregation commands by what happens to the original rows.",
      },
      {
        q: "A Sentinel-style scheduled rule fires correctly in CI, but every incident opens as an empty shell: no user like svc-backup, no host asset like win-fin-02, just the raw result row. What was skipped?",
        options: [
          "Aggregation pipe — summarize needed to emit context",
          "Lookback overlap — missing edges strip incident names",
          "Entity mapping — bind Account and Host columns cleanly",
          "Dedup key — missing keys collapse asset names away",
        ],
        answer: 2,
        explain: "Entity mapping anchors the incident to a user and an asset, powering incident merging, timelines and automation triggers. The query technically works without it; the workflow does not — an entity-less incident cannot be correlated with anything the SOC already knows.",
        hint: "The KQL craft section treats one step as what turns result rows into anchored incidents.",
      },
      {
        q: "Rule svc_kerberoast_ratio runs every 10 minutes with a lookback of exactly 10 minutes. A burst of events spanning 10:58 to 11:03 produces no alert. What is the failure?",
        options: [
          "Alert threshold stayed too high for the burst count",
          "Dedup key suppressed both windows on shared entity",
          "Known-benign CI corpus masked this event pattern",
          "Zero overlap — events straddling boundary got missed",
        ],
        answer: 3,
        explain: "Boundary misses are the classic silent gap: a lookback exactly equal to frequency drops every event pair straddling a boundary. The fix is a few minutes of overlap plus a dedup key on entity keys so the overlap never double-alerts.",
        hint: "The scheduling section: what happens to straddling events when lookback equals frequency?",
      },
      {
        q: "Per det-09, what does a query detection need before it counts as authored content rather than console scratch?",
        options: [
          "Query latency pass and index optimization",
          "Attached triage dashboard for queue visibility",
          "Git, owner, version, review, dual corpus tests",
          "Elevated severity routing ahead of feed rules",
        ],
        answer: 2,
        explain: "The 02:00 console query is a lead; it becomes a deployment artifact when it lives in git with an owner and a version, passes peer review, and ships with the known-bad and known-benign corpus test report — the same gates as every other rule.",
        hint: "The opening section separates a console lead from content by naming four things it must carry.",
      },
    ],
  },
  {
    id: "det-10",
    questions: [
      {
        q: "A detection keys on Sysmon Event 7 image loads, but the coverage report shows 830 of 2,770 servers send none. What authored artifact does the lesson demand ship with the rule?",
        options: [
          "Fallback rule approximating DLL loads from 4688",
          "Host allowlist excluding the 830 silent servers",
          "Severity downgrade pushing uncovered hosts last",
          "Coverage statement naming gap, size, and control",
        ],
        answer: 3,
        explain: "The worked case ships the rule scoped to covered hosts with the coverage statement attached: percentage covered today, the ticketed path to full coverage, and the named compensating control — so nobody downstream rediscovers the gap during an incident.",
        hint: "The worked case closes with the rule shipping alongside a statement — of what, exactly?",
      },
      {
        q: "An admin disables DLL capture in Sysmon on server srv-app-14 to quiet a performance complaint. Which standing content catches this before a rule silently no-ops?",
        options: [
          "Per-host event-ID arrival-rate silence monitor",
          "License ingestion chart dipping with byte drops",
          "YARA signature scanning modified Sysmon configs",
          "ATT&CK heat map auto-refreshing from rule tags",
        ],
        answer: 0,
        explain: "The one-off coverage query becomes a standing detection: per-host event-id arrival over a trailing window, alerting when a covered host goes silent — the next silent host is a dead agent, a reverted config or an exclusion, all of which masquerade as detection failures first.",
        hint: "The coverage monitoring move: what does the one-off report become so it keeps watching?",
      },
      {
        q: "During an IR you find auditd rules were flushed with auditctl -D on Linux jump host lin-jump-02, and an ETW session was stopped on Windows server win-dc-03. How does the lesson classify this activity?",
        options: [
          "Data-quality faults masquerading as gaps",
          "Sensor tamper — separate watcher surface",
          "Expected noise noted inside false_positive",
          "Ingest parser failures breaking field maps",
        ],
        answer: 1,
        explain: "ETW session stopping (the Silence family), auditd rule removal and driver unload attempts are sensor tamper. The countermeasures are content — session state events, rule-count drops, heartbeat loss, self-protection alerts — registered and owned like any other rule, mapped to the impair-defense family.",
        hint: "The tamper surface section ends with detections that watch the watchers — under which ATT&CK idea?",
      },
      {
        q: "Why do commercial EDR agents still observe process creation on hosts where native process logging is disabled?",
        options: [
          "Silently re-enable native Windows logging on install",
          "Poll WMI continuously fast enough to catch spawns",
          "Hook kernel process/thread/image callbacks directly",
          "Reconstruct process trees from .NET ETW providers",
        ],
        answer: 2,
        explain: "Kernel callbacks fire regardless of the event log configuration — but the resulting events are only as good as the user-mode pipeline that filters, queues and ships them, which is exactly where throttling and admin-added exclusions bite.",
        hint: "The providers section: what do commercial EDRs register that native logging never uses?",
      },
      {
        q: "A vendor demo claims full process lineage from its agent, quoting a 99.9 percent capture rate. What does the lesson tell you to request instead?",
        options: [
          "Event-ID matrix + replay-verified fields",
          "Joint product roadmap call on lineage features",
          "Written SLA guaranteeing missed-event credits",
          "Discounted pricing for uncovered event ID tiers",
        ],
        answer: 0,
        explain: "Datasheet lineage is usually a join you build from event chains, not a field that arrives populated. The vendor question is the event-id-level matrix — and the verification is your own atomic-style replays per technique, measuring what actually arrived in the SIEM.",
        hint: "The coverage question section asks for matrices instead of brochures — verified how?",
      },
    ],
  },
  {
    id: "det-11",
    questions: [
      {
        q: "You tighten the content match in Suricata rule sid 2401042, but the deployment tool never reloads it. What did you forget?",
        options: [
          "Bumping rev — engines track rev edits",
          "Moving sid under the vendor feed 1M range",
          "Adding a threshold capping alerts per window",
          "Renaming msg text to reflect new match bytes",
        ],
        answer: 0,
        explain: "Every edit bumps the rev: it is how deployment tooling knows a rule changed and must be reloaded. A silent no-reload leaves the old logic running under the new metadata — which is why revision discipline is not optional craft.",
        hint: "The Suricata craft section: which field tells reload tooling that a rule changed?",
      },
      {
        q: "Your Zeek notice rare_sni_multihost fires on a new SaaS rollout that has a procurement ticket. What is the honest allowlist handling?",
        options: [
          "Permanent global suppression for that SaaS SNI",
          "Subnet-wide TLS exclusion across rollout weeks",
          "Dated, ticketed allowlist carrying 90-day expiry",
          "Severity downgrade on every SaaS-labeled notice",
        ],
        answer: 2,
        explain: "Allowlist entries carry the ticket number, the justification and an expiry — never a permanent suppression. An undated allowlist is a permanent blind spot wearing a temporary name; the monitoring-probe population is better excluded by a source-subnet predicate.",
        hint: "The false-positive reality section: what must every allowlist entry carry besides the value itself?",
      },
      {
        q: "Why does the lesson push C2 detection content toward SNI rarity and DNS query shape instead of destination IP rules?",
        options: [
          "IP rules remain harder to parse in Suricata",
          "IP feeds require paid commercial subscriptions",
          "SNI always travels plaintext unlike IP headers",
          "CDNs rotate IPs weekly; behaviors survive churn",
        ],
        answer: 3,
        explain: "Destination IPs rot through CDN and fronting rotation; the durable signals are application-layer protocol behaviors — rare SNI, query shape, periodicity — computed on parser logs, which is what T1071-style coverage means for the detection engineer.",
        hint: "The ATT&CK coverage section: which signal class survives infrastructure rotation?",
      },
      {
        q: "A crafted pcap staging three internal addresses completing TLS handshakes to one fresh SNI (updates-mgr.example), plus a week of benign production traffic, runs against a new Zeek script in CI. What is this discipline called for?",
        options: [
          "Load testing — checks CPU under live traffic",
          "Dual corpora: bad fires, benign quiet",
          "Regression test — checks ssl.log parser schema",
          "Coverage test — verifies SNI field extraction",
        ],
        answer: 1,
        explain: "The crafted pcap proves the notice fires with the right payload and entities; the benign corpus — with its CDNs, scanners and health checks — proves silence. The CI job replays both on every change to the script or the rule set.",
        hint: "The testing section names two pcaps proving two directions — which proves which?",
      },
      {
        q: "What makes a Zeek notice able to express the rare-SNI multi-host behavior when an IDS rule cannot?",
        options: [
          "Notices execute at higher sensor OS priority",
          "Stateful table tracks SNIs, first-seen, hosts",
          "Notices bypass thresholding firing once exact",
          "Zeek decrypts TLS payloads Suricata skips",
        ],
        answer: 1,
        explain: "Event handlers maintain tables across connections and days; the multi-host-over-7-days logic is stateful stacking. An IDS rule matches packet by packet and stream by stream, and simply has nowhere to keep the host set — that is the expressiveness gap.",
        hint: "The Zeek section: what does the script carry between events that a per-packet rule cannot?",
      },
    ],
  },
  {
    id: "det-12",
    questions: [
      {
        q: "A password spray hits your estate: one failure per account across 9,000 accounts inside 20 minutes. Which of the four patterns does the lesson assign to this behavior?",
        options: [
          "Rare-pair stacking on user/source pairs",
          "Per-account baseline deviation scoring",
          "Ratio — failed share across many users",
          "Burst detection on raw auth totals",
        ],
        answer: 2,
        explain: "Spray defeats per-account burst thresholds by design — one or two failures each never trips them. The signal is the ratio: the failed proportion across accounts in a window. Brute force is the burst; lateral-movement first touch is the stacking pattern.",
        hint: "The pattern-to-behavior section pairs spray with one specific lens out of the four.",
      },
      {
        q: "Backtesting rule rare_user_host_lm over 28 days yields 11 fires per day, 9 of them from a software push service. What does the lesson demand before arming?",
        options: [
          "Arm Low severity and learn FP rates live in queue",
          "Raise threshold until backtest hits zero alerts",
          "Purge 200k singleton pairs from lookup tables",
          "Carve out push service; re-forecast ~2/week",
        ],
        answer: 3,
        explain: "The worked case removes the benign generator with a carve-out — machine account plus jump subnet, documented in the false_positive field with a review date — dropping the forecast from 11 fires per day to roughly 2 per week while every human rare-pair stays covered.",
        hint: "The worked case tuned the dominant benign population a specific way — and what number resulted?",
      },
      {
        q: "What is the cold-start problem in statistical detections, and what is the sanctioned fix?",
        options: [
          "Warm-up period — run learn-only 30 days pre-arm",
          "Empty lookups post-outage — rebuild from summary",
          "Lagging parsers — delay runs one ingest cycle",
          "New entities lack history — grant grace + seed",
        ],
        answer: 3,
        explain: "Fleet-wide first-seen logic pages about every onboarding and every rebuild: the fix is grace periods — first days exempt, or the first K events used as seed — plus a learn-only staging week. Without it, the rare-pair rule becomes the new-hire fire alarm.",
        hint: "The windows and lookbacks section names the onboarding failure mode and its remedy together.",
      },
      {
        q: "A teammate doubles the lookback on stacking rule rare_user_host_lm from 30 to 60 days to catch more activity. What does the lesson say this change is?",
        options: [
          "Minor tweak shipping straight without review",
          "Perf win running fewer lookup refresh jobs",
          "Semantic change needing re-backtest",
          "Metadata edit noted inside changelog only",
        ],
        answer: 2,
        explain: "Thresholds and lookbacks are semantics, not style: 60 days smears — old incidents suppress rarity tables longer — and doubles cold-start exposure. The rule header documentation exists precisely so parameter changes re-run the backtest or do not ship.",
        hint: "The documenting-intent section: what must every refactor of the math re-run before shipping?",
      },
      {
        q: "Which blended rule does the lesson expect to outperform either of its single-pattern components?",
        options: [
          "Rare pair AND burst on that pair inside window",
          "Burst OR ratio, whichever fires first per host",
          "Own-baseline deviation with static fallback",
          "Stacking alone with severity bumped one tier",
        ],
        answer: 0,
        explain: "Rarity says never seen before; burst says happening intensely now; together they suppress the benign-once population that dominates raw rare-pair alerts. The blend is the named example of two lenses reinforcing each other against a known FP class.",
        hint: "The blending section: which two lenses combine, and against which false-positive population?",
      },
    ],
  },
  {
    id: "det-13",
    questions: [
      {
        q: "After onboarding a new proxy, the null-rate monitor shows url populated but user null 11 percent of the time, against a 4 percent baseline on the old proxy. What does the lesson say this means?",
        options: [
          "Broken transform requiring immediate redeploy",
          "Semantic gap — partial auth; note weaker rules",
          "License quota capping events dropped at ingest",
          "Proxy firmware renaming fields dynamically live",
        ],
        answer: 1,
        explain: "The 11 percent null-user is the new source only authenticating explicit traffic — a semantic gap to document, not a fault. The monitor watches deviation from per-source baselines, so cliffs like broken transforms or firmware renames stand out from known gaps.",
        hint: "The worked case gave the new proxy its own null-rate baseline — for exactly this reason.",
      },
      {
        q: "What is the core portability argument for CIM and ECS normalization?",
        options: [
          "Normalized logs compress smaller on cold tiers",
          "Vendors require schema compliance for support",
          "SIEM queries execute solely on mapped fields",
          "One rule works across mapped sources",
        ],
        answer: 3,
        explain: "Without a schema every rule is per-source: rules multiplied by sources. With CIM or ECS the cost becomes rules plus mappings — the worked case proved it with eleven existing detections running on the new proxy with zero rule changes beyond one dedup fix.",
        hint: "The why-normalize section reduces the whole argument to an arithmetic comparison.",
      },
      {
        q: "The new branch proxy stream, proxy-ng-01, uses the action value deny where your schema expects blocked. Where must the translation live?",
        options: [
          "Inside each detection rule reading action",
          "Inside SOC triage dashboard filter boxes",
          "Ingest map checked with test event",
          "Inside null-rate monitor alert thresholds",
        ],
        answer: 2,
        explain: "Action-vocabulary drift is where sources silently disagree; the translation belongs in the ingest mapping with a corpus test asserting it — so a firmware change that shifts the vocabulary fails CI instead of turning detections into polite no-ops.",
        hint: "The worked case treated the nine near-match fields specially — how, exactly?",
      },
      {
        q: "When does normalize-at-search beat normalize-at-ingest, per the lesson?",
        options: [
          "High-volume scheduled rules on hot tiers",
          "Cheap ingest license with costly parse CPU",
          "Static schemas that never evolve versions",
          "Hunts remapping without re-ingest",
        ],
        answer: 3,
        explain: "Ingest-time buys fast uniform searches on hot data but bakes mappings into stored events — a wrong mapping means re-parsing history, which is ruin. Search-time pays extraction per query but re-maps freely, which is what hunts on new and varied sources need.",
        hint: "The ingest-versus-search section: which workload values free re-mapping over raw search speed?",
      },
      {
        q: "A SaaS audit log, saas_hr_tickets, has 12 fields: 5 with no schema home and one string encoding user and action together. The team wants detections on it next sprint. What is the first deliverable?",
        options: [
          "Ingest parser written now to meet sprint",
          "Custom schema extension for five orphans",
          "Exploratory hunt proving alert ROI first",
          "Estimate: gaps, hours, unlocked rules",
        ],
        answer: 3,
        explain: "The estimate precedes the promise: inventory against the schema, the gap list, the map-or-isolate decision per orphan, and the hours. Without it, leadership dates arrive before the engineering reality and the gap becomes debt with a deadline attached.",
        hint: "The evaluation section: what comes before any promise of detections on a new source?",
      },
    ],
  },
  {
    id: "det-14",
    questions: [
      {
        q: "The job inspector on hourly rule lm_persist_correlate shows 340 seconds, 1.9 GB scanned, and 91 percent of runtime before the first aggregation. What is the first fix?",
        options: [
          "Rewrite correlation join as a subsearch",
          "Filter early (index/source); trim 30d window",
          "Increase run cadence scanning smaller slices",
          "Shift rule onto cold tier saving hot CPU",
        ],
        answer: 1,
        explain: "The profile says the expensive part is everything before the first pipe: a late filter on a non-indexed field over an oversized window. The worked rewrite moved filtering to the front and trimmed the decorative 30-day window to the 24 hours the spec justified — 1.9 GB to 31 MB.",
        hint: "The worked case: where did the inspector say the time went before the first aggregation?",
      },
      {
        q: "Fourteen rules each recompute the same per-user authentication rollup every hour. What is the sanctioned fix?",
        options: [
          "Stagger run times to avoid CPU contention",
          "Merge all fourteen into one giant mega-rule",
          "Summary-index rollup built once for all 14",
          "Disable twelve searches until users complain",
        ],
        answer: 2,
        explain: "Precompute what many rules recompute: the 15-minute summary job costs about 90 seconds a day and drops the 14 consumers from 40 minutes per hour to under a minute — with its own health alert, because a silent summary failure becomes 14 rules no-op-ing at once.",
        hint: "The acceleration patterns section: what do you build from what 200 rules recompute?",
      },
      {
        q: "Rule beacon_jitter_fastpath runs every 5 minutes with a 20-minute lookback. What does the lesson say about its cost shape?",
        options: [
          "Quarter cost of hourly since runs finish fast",
          "Flat cost regardless of cadence or lookback",
          "Zero lookback cost since events sit indexed",
          "12× hourly cadence × ~4× overlap — justify SLA",
        ],
        answer: 3,
        explain: "288 runs a day against 24, each paying startup and scan; a 20-minute lookback on 5-minute frequency scans about four times the data per unit time. Frequency is a spec decision with arithmetic attached — the worked case relaxed one sibling from 5 to 15 minutes for two-thirds savings.",
        hint: "The scheduling math section: which two multipliers ride on every frequency decision?",
      },
      {
        q: "The quarterly kill-or-fix list finds svc_sharepoint_admin: scheduled hourly, no owner in the registry, no alerts in a year, 40 seconds per run. What is it?",
        options: [
          "Compliance control kept regardless of cost",
          "Silent canary rule functioning by design",
          "Zombie search — own or retire via kill list",
          "Amortized consumer of a summary rollup job",
        ],
        answer: 2,
        explain: "Zombie searches are scheduled jobs nobody owns, still billing compute; you find them by joining the scheduler list against the registry. The MSSP multiplier sharpens it: per-tenant rules multiply cost by tenants, and the quarterly list is what ends the billing.",
        hint: "The zombies section: how do you find searches that run but own nothing?",
      },
      {
        q: "Where do wildcards fit in detection query craft, per the lesson?",
        options: [
          "Banned outright across every SIEM engine",
          "Trailing = indexed; leading = scan",
          "Safe in KQL since engine optimizes leading",
          "Safe anywhere if both corpus tests pass",
        ],
        answer: 1,
        explain: "Leading wildcards defeat the index token structure and scan everything they touch; trailing wildcards are index-friendly. It sits in the efficiency craft beside indexed-fields-first filtering, early projection and stats over joins.",
        hint: "The query efficiency craft section draws a line between two wildcard shapes — which side is safe?",
      },
    ],
  },
  {
    id: "det-15",
    questions: [
      {
        q: "Alert dedup and SOAR routing both key on rule names, and your inherited 400-rule estate mixes vendor defaults, names like Random6, and three house styles. What does the lesson prescribe for the rename?",
        options: [
          "Overnight big-bang rename with analyst memo",
          "Export/re-import rules regenerating clean IDs",
          "Alias table matching old/new during cutover",
          "Rename active rules only; archive the rest",
        ],
        answer: 2,
        explain: "Names are automation infrastructure: metrics, dedup keys and playbooks match on strings. The migration renames through an alias table with a 90-day dual-match window — skipping it surfaces months later as silently missing metrics.",
        hint: "The naming section: what travels with every rename so downstream matching survives?",
      },
      {
        q: "Rule win_word_spawn_powershell watches Word spawning PowerShell but is tagged T1566 (Phishing) because the campaign that inspired it arrived by email. What is wrong, per the lesson?",
        options: [
          "Keep — campaign origin adds helpful context",
          "Tag both phishing and execution for safety",
          "Tag threat actor name rather than technique",
          "Tag detected logic (execution), not delivery",
        ],
        answer: 3,
        explain: "Campaign tags poison coverage maps: the map inherits every dishonest tag and leadership plans against fiction. Tag from the rule logic with the report closed; the worked case re-tagged 17 such rules and reported the honest three-cell regression upward.",
        hint: "The ATT&CK tagging section: what does the logic detect, versus where the idea came from?",
      },
      {
        q: "Why does severity need calibration to evidence strength?",
        options: [
          "Keeps dashboard badge colors uniform",
          "SIEM licensing bills per severity tier",
          "All-Critical trains analysts to ignore",
          "ATT&CK mandates fixed severity per ID",
        ],
        answer: 2,
        explain: "Severity is what the alert claims about the world; calibrated above evidence strength it becomes noise training for the queue. The metadata audit in the worked case recalibrated critical-severity rules carrying weak evidence as part of the backfill.",
        hint: "The required-metadata section: what does the severity field claim, and what habit does inflation build?",
      },
      {
        q: "A platform migration regenerates rule identifiers on every export, orphaning the alert history of 40 rules. What does the lesson require instead?",
        options: [
          "Annual pass relinking orphaned IDs by name",
          "Name rules using UUIDs so names match IDs",
          "Stable UUID + CI map to backend rule IDs",
          "Manual lead review before every migration",
        ],
        answer: 2,
        explain: "The uuid survives renames and ties the registry entry to backend ids across systems; the mapping table is checked in, and CI fails any export that drops or regenerates an id. The worked case documented 40 already-orphaned rules as the one-time cost of learning this.",
        hint: "The identifiers section: which two artifacts keep history alive across systems?",
      },
      {
        q: "What does the false_positive field become under the metadata discipline?",
        options: [
          "Static disclaimer copied from vendor feeds",
          "SOAR routing modifier bumping queue tiers",
          "Compliance field audited once each year",
          "Living notes updated with every tune/triage",
        ],
        answer: 3,
        explain: "The FP field records each carve-out with its rationale, ticket and review date, so the next engineer reads why the rule is shaped the way it is. The worked backfill populated it from 90 days of queue history — documentation rebuilt from reality instead of folklore.",
        hint: "The metadata section: what happens to the FP field after every tuning decision?",
      },
    ],
  },
  {
    id: "det-16",
    questions: [
      {
        q: "The quarterly review flags 60 rules silent for six months. Before any disable action, what does the lesson demand per rule?",
        options: [
          "Single batch memo signed by SOC manager",
          "Cost audit proving runs waste license CPU",
          "Replacement rule drafted for all 60 first",
          "Evidence card: fires, owner, logs, efficacy",
        ],
        answer: 3,
        explain: "Silence can mean a dead threat, dead telemetry, a dead schedule or a dead parser — only one of those is a safe death. Per-rule evidence cards classified the 60 into telemetry-gone, superseded, extinct and review-required; batch verdicts are how good rules die.",
        hint: "The worked case: which document precedes every individual deprecation decision?",
      },
      {
        q: "During the 30-day disabled-but-observable window, rule svc_sharepoint_administration shows a would-have-fired spike on day 9. What happens next?",
        options: [
          "Extend disabled window another 30 days",
          "Log spike in quarterly review archive memo",
          "Trigger rollback criterion; re-enable rule",
          "Author brand-new replacement rule directly",
        ],
        answer: 2,
        explain: "The observable window exists precisely to catch would-have-fired regressions; the rollback criterion is written before deployment and a person is empowered to pull it. This spike made the rule the worked example of why the window exists — not an argument against the cleanup.",
        hint: "The deprecation discipline section: what does the disable window watch for, day by day?",
      },
      {
        q: "What distinguishes the content registry from git in the governance model?",
        options: [
          "Registry holds rule text; git keeps history",
          "Duplicate mirrors usable interchangeably",
          "Git = source; registry = synced ops state",
          "Registry stores retired rules for audits",
        ],
        answer: 2,
        explain: "Git holds content and history; the registry indexes operational state for the 03:00 on-call engineer and the 09:00 auditor alike. A hand-maintained registry is stale within one sprint — CI syncs it on every merge or it becomes fiction.",
        hint: "The registry section: which artifact holds operational state, and how does it stay current?",
      },
      {
        q: "A 200-rule tuning push must ship. What does change management at volume require, per the lesson?",
        options: [
          "Single window plus all-hands email note",
          "Deploy solo rules with individual tickets",
          "CISO change-freeze waiver signature only",
          "Canaries, staged %, pre-set rollback owner",
        ],
        answer: 3,
        explain: "At volume, big-bang changes are unreviewable in flight: five representative canaries, then 10 to 50 to 100 percent, with pre-written triggers — fire rate doubles, precision collapses, runtime errors — and an empowered puller. Rollback decided during an incident is rollback decided badly.",
        hint: "The change-management section: what gets written before the rollout starts, and who can act on it?",
      },
      {
        q: "Which metrics does the lesson accept as proof of program value?",
        options: [
          "Total rule count and quarterly output",
          "Mean time to acknowledge and queue depth",
          "Cost per rule and license fill percent",
          "Confirmed hits, FP trend, coverage delta",
        ],
        answer: 3,
        explain: "Rule count is the vanity metric in either direction; the program report pairs incident contribution, precision trend and coverage movement. The worked case reported three techniques newly unsupported after retirements — because a report that hides losses stops being trusted.",
        hint: "The program-metrics section: which three numbers replace rule count, and what must regressions do?",
      },
    ],
  },
]

/** Module assessments (rewind) — 5 questions per module. */
export const DETX_REWIND: QuizBankEntry[] = [
  {
    id: "det401-m5",
    questions: [
      {
        q: "KQL rule rare_rdp_pairs fires correctly in CI, but incidents open with no user or host context, and its lookback exactly equals its 15-minute frequency. Which two fixes follow from the module?",
        options: [
          "Filter earlier with fewer columns; batch runs hourly",
          "Add summarize threshold; raise severity for visibility",
          "Move onto summary index; add source coverage check",
          "Map Account/Host entities; extend lookback + dedup key",
        ],
        answer: 3,
        explain: "Two separate anatomy failures: missing entity mapping leaves incidents unanchored to assets and users, and a lookback equal to frequency drops boundary-straddling events — overlap plus a dedup key is the standard repair. Both are first-week authoring discipline, not advanced tuning.",
        hint: "One fix comes from the KQL craft section of det-09, the other from its scheduling section.",
      },
      {
        q: "A new rule depends on PowerShell script-block logging, but the coverage report shows 40 percent of workstations never send event 4104 because the script-block logging GPO never applied there. Per the module, what ships with the rule?",
        options: [
          "Fallback Sigma logic emulating 4104 from 4688 logs",
          "Downgrade severity Info until coverage hits 90%",
          "Omit gap notes — save them for quarterly reviews",
          "Coverage statement, fix ticket, arrival-rate watch",
        ],
        answer: 3,
        explain: "The det-10 worked pattern: quantify the gap, fix what is a template or policy problem, scope the rule to covered hosts, name the compensating control — and turn the one-off coverage query into a standing monitor that catches the next silent host.",
        hint: "The det-10 worked case: what statement travels with the rule, and what standing content results?",
      },
      {
        q: "During an IR you find an attacker stopped an ETW session on win-dc-03 and flushed auditd rules on lin-jump-02. Which module content should already have fired?",
        options: [
          "Rare-pair stacking rule flagging first-seen edits",
          "Schema field null-rate check on affected hosts",
          "Watchers: state, clears, drops, beats",
          "License volume chart dropping when sensors pause",
        ],
        answer: 2,
        explain: "The tamper-surface section of det-10: ETW session stopping (the Silence family), auditd rule removal and driver unloads get their own registry content — the watchers are detections mapped to the impair-defense family, not hoped-for side effects of other rules.",
        hint: "det-10 closes its tamper section with detections that do what to the watchers?",
      },
      {
        q: "In SPL, a colleague rewrites rule dns_latency_profile, replacing a memory-hungry join with a single command that computes the fleet average and stamps it onto every event without collapsing rows. Which command, from which lesson?",
        options: [
          "stats — aggregates preserving rows (det-09)",
          "tstats — counts index metadata (det-14)",
          "streamstats — running window math (det-14)",
          "eventstats — stamps stats/row (det-09)",
        ],
        answer: 3,
        explain: "stats collapses rows into groups; eventstats computes the same aggregations and writes them back onto each event — lookup-style semantics. The det-09 SPL craft section teaches the distinction precisely because the join alternative is the classic memory-heavy rewrite.",
        hint: "The SPL craft section of det-09 contrasts two aggregation commands by row semantics — which keeps the original rows?",
      },
      {
        q: "Six months after your KQL rule rare_rdp_pairs ships from git, a platform migration renames the fields it reads. What makes the change survivable, per the module?",
        options: [
          "Deterministic output schema decoupling source names",
          "Entity mapping binding assets past field renames",
          "Dedup key tracking entities independent of schema",
          "CI corpus tests (bad fires, benign quiet) pre-cutover",
        ],
        answer: 3,
        explain: "Both corpora in CI are the gate: the known-bad events prove the rule still fires post-migration and the benign corpus proves silence. A query that cannot pass both is not done — and migrations are exactly the moment that discipline pays for itself.",
        hint: "The det-09 closing section: which two event sets gate every query change?",
      },
    ],
  },
  {
    id: "det401-m6",
    questions: [
      {
        q: "A Zeek notice fires on an SNI contacted by 4 hosts that turns out to be a ticketed SaaS rollout, while a rare-pair stacking rule floods on a software push service. What is the module-consistent handling for both?",
        options: [
          "Suppress both permanently once verified benign",
          "Raise both thresholds until staging runs quiet",
          "Lower queue priority and inspect both monthly",
          "Dated SaaS allowlist + carve-out with review",
        ],
        answer: 3,
        explain: "Both lessons converge on the same discipline from different runtimes: benign generators get documented, dated, reviewable carve-outs — never permanent blanket suppressions — so the next engineer can re-derive the tradeoff and the expiry forces a re-review.",
        hint: "One fix from the Zeek FP section, one from the stacking worked case — what do both carry?",
      },
      {
        q: "Your network C2 coverage is 300 Suricata rules keyed on destination IPs from a feed, and the IPs rotate weekly through CDNs. What does the module direct instead?",
        options: [
          "Refresh IP threat feeds hourly for freshness",
          "Behavior content: rare SNI, DNS shape, cadence",
          "Bump rule revs to sync inline sensor reloads",
          "Attach Geo/ASN tags to IP rules at query time",
        ],
        answer: 1,
        explain: "Destination IPs rot; application-layer protocol behavior survives rotation — the T1071-style coverage det-11 teaches, built on parser logs (ssl.log, dns.log, files.log) that no per-packet IDS rule can match, proven with pcap CI on both corpora.",
        hint: "The ATT&CK coverage section of det-11: which signal class survives rotation, and on which substrate is it computed?",
      },
      {
        q: "Backtesting a spray-ratio rule over 14 days forecasts 3 fires per week, dominated by a monitoring probe that authenticates against thousands of accounts. What comes next, per the module?",
        options: [
          "Deploy Low severity to measure FP rate live",
          "Widen window so probe rates fall below cap",
          "Seed probe into prevalence as common noise",
          "Carve out probe; stage learn -> shadow -> arm",
        ],
        answer: 3,
        explain: "Forecast from prevalence math first, remove the benign generator with a documented carve-out, then stage the rollout through learn-only and shadow weeks whose measured numbers become the registry baseline. The det-12 discipline applies unchanged to an auth-behavior rule.",
        hint: "The stacking worked case: forecast, carve-out, then which three rollout stages?",
      },
      {
        q: "A rare-pair rule with a 7-day lookback floods after Patch Tuesday rebuilds 300 servers — every rebuilt host fires first-seen pairs for a week. Which module concept was not applied?",
        options: [
          "Backtest missing patch-week spike counts",
          "Blend lacking burst logic to filter floods",
          "Grace period protecting new/rebuilt entities",
          "Dedup key collapsing alerts per host/window",
        ],
        answer: 2,
        explain: "Cold start: entities without history make first-seen logic fire on every rebuild and every onboarding. Grace periods — first days exempt, or the first K events as seed — plus a learn-only staging week exist precisely for this population.",
        hint: "The windows section names whiplash and smearing; the rebuild flood is the third failure mode.",
      },
      {
        q: "Suricata rule sid 2401042 and a Zeek notice both cover DNS-tunneling-adjacent behavior. How does the module say they must be managed?",
        options: [
          "Manage separately by runtime, owner, and review",
          "One portfolio: backlog, registry, owner, corpora",
          "Retire Suricata — stateful Zeek replaces it",
          "Retire Zeek — sids cost less than scripts",
        ],
        answer: 1,
        explain: "Network content is one portfolio — IDS rules, scripts and NDR analytics tracked in a single backlog with owners and reviews. The failure mode det-11 names is feed rules accumulating unowned while custom scripts fork and drift in sensor directories.",
        hint: "det-11 opens by collapsing three tool types into a single management idea — which one?",
      },
    ],
  },
  {
    id: "det401-m7",
    questions: [
      {
        q: "After mapping a new EDR source to ECS, 13 existing process detections run unchanged — but ingest CPU rises 6 percent and one dedup key needed an edit caught by corpus tests. How does the module frame this outcome?",
        options: [
          "Failure — 6% parse CPU outweighs rule reuse",
          "Clean win — portability trumps all costs",
          "Signal to drop ingest maps for search-time",
          "Honest schema tax weighed against 13x reuse",
        ],
        answer: 3,
        explain: "The tax is real — parse CPU, lossy nulls where sources lack fields, version churn — and the honest accounting names it against the leverage. The det-13 worked case published exactly these numbers: effort days, a parse CPU percentage, orphan fields, and detections ported for free.",
        hint: "det-13 has a section about paying something honestly — what is compared against what?",
      },
      {
        q: "An hourly correlation scans 1.9 GB per run with 91 percent of runtime before the first aggregation, and fourteen sibling rules recompute the same rollup. What is the module-sanctioned two-part fix?",
        options: [
          "Move onto cold storage scheduled nightly",
          "Run faster scanning smaller slice windows",
          "Disable zombie search pending complaints",
          "Filter early + shared monitored summary job",
        ],
        answer: 3,
        explain: "Profile first: the late filter and the oversized window are the bill, not the join. Filter early, trim the window the spec does not justify, and precompute the shared rollup once — then watch the summary, because its silent failure no-ops all fourteen consumers at once.",
        hint: "The det-14 worked case: what moved to the front, and what got materialized once for many?",
      },
      {
        q: "The null-rate monitor for process.name jumps from 2 to 17 percent overnight on one source. Per the module, what causes does this monitor exist to surface?",
        options: [
          "SOC analyst dashboard filter typos",
          "License caps and cold-tier moves",
          "Active endpoint sensor tampering",
          "Unmapped, bad parse, renamed field",
        ],
        answer: 3,
        explain: "Drift monitors are content: the cliff is how you learn about an unmapped source or a firmware rename before rules silently no-op. The det-13 worked case caught a firmware field rename three weeks after onboarding through exactly this monitor.",
        hint: "det-13 turns field-coverage cliffs into standing content — which causes does it separate from known gaps?",
      },
      {
        q: "Rule ransom_canary_contain must run every 5 minutes with a 15-minute lookback to meet its containment SLA. What does the module require you to state about its cost?",
        options: [
          "Nothing — SLAs justify any query cost",
          "Owner name approving the fast schedule",
          "Rough monthly license spend estimate",
          "288/day × ~3× scan + cost + rollback",
        ],
        answer: 3,
        explain: "Frequency is a spec decision, but it carries arithmetic: 12 times an hourly rule, an overlap multiplier on scanned volume, and the inspector gives the per-run truth. Latency needs justify cost only when the cost is known — that is the difference between a decision and a reflex.",
        hint: "The det-14 scheduling section: which two multipliers, and which instrument, make frequency a decision?",
      },
      {
        q: "A custom application log packs user and action into one string, and three of its fields have no ECS home. The team wants detections on it next sprint. What does the module demand first?",
        options: [
          "Write parser immediately to hold sprint",
          "Extend schema for three orphan fields",
          "Hunt log first to prove value pre-build",
          "Inventory, gaps, map, unlocked rules",
        ],
        answer: 3,
        explain: "Estimate before promise: the inventory gap list and the hours are the deliverable that keeps the coverage promise from becoming debt. Each orphan field gets a decision — map, isolate or accept — and the null-rate monitor ships with whatever mapping lands.",
        hint: "Both lessons meet here: what precedes a coverage promise, and what ships alongside a mapping?",
      },
    ],
  },
  {
    id: "det401-m8",
    questions: [
      {
        q: "You inherit 400 rules with three naming styles, authors on a fifth, campaign-derived ATT&CK tags, and regenerated ids on two systems. What is the correct execution order from the module?",
        options: [
          "Rename first, fix ATT&CK tags, then metadata",
          "Inventory, alias, backfill, CI, report",
          "Import registry, bulk backfill, ticket renames",
          "Retire worst 20%, then rename surviving rules",
        ],
        answer: 1,
        explain: "The det-15 worked sequence: nothing changes until the inventory exists; renames go through an alias table with a dual-match window; backfill runs by efficacy priority with owners first; and CI stops id regeneration permanently. The report is a registry query, not a memory exercise.",
        hint: "The det-15 worked case ordered five moves — what came before any rename, and what closed?",
      },
      {
        q: "After cleanup, the coverage map loses three techniques because campaign tags were corrected to match rule logic. What does the module say to do with that regression?",
        options: [
          "Keep old tags preserving leadership charts",
          "Hold coverage report until new rules ship",
          "Relabel three cells as covered-by-hunt",
          "Report drop openly — old map over-claimed",
        ],
        answer: 3,
        explain: "Honest maps regress when tags become honest; the det-15 worked case reported the three-cell loss upward alongside the precision wins. The same principle governs the det-16 retirement report: coverage delta including regressions, because credibility is the currency.",
        hint: "Both lessons insist regressions do one specific thing in program reports — what?",
      },
      {
        q: "A quarterly review flags 60 silent rules: 22 with decommissioned telemetry, 9 superseded, 17 extinct or zero-precision, and 12 needing retest. What happens to the 12, and why?",
        options: [
          "Retire alongside the other 48 silent rules",
          "Reassign owners leaving all 12 armed",
          "Mark deprecated-pending-successor in registry",
          "Retest — silence alone does not prove death",
        ],
        answer: 3,
        explain: "Batch verdicts are how good rules die: the 12 include rules with prior incident contributions and one whose silence was a broken schedule. Evidence cards classify deaths; the review-required class exists because silence alone is not an obituary.",
        hint: "The deprecation worked case: silence means four different things — where do the ambiguous ones go?",
      },
      {
        q: "What makes a staged rollout of a 200-rule tuning push safe, per the module?",
        options: [
          "Single window, senior PRs, post-deploy memo",
          "Tenant rollout with weekly metric reviews",
          "Freeze waiver plus shadow-mode monitoring",
          "Canaries, staged %, pre-set rollback owner",
        ],
        answer: 3,
        explain: "At volume the safety is structural: five representative canaries, 10-50-100 percent stages, and pre-written triggers — fire rate doubles, precision collapses, runtime errors — with an empowered puller. Rollback decided during an incident is rollback decided badly.",
        hint: "The change-management section: what is written before the rollout starts, and who can act on it?",
      },
      {
        q: "Which pair of metrics, reported quarterly, proves the program per the module?",
        options: [
          "Total rules shipped and retired",
          "Mean rule age and registry percent",
          "Search savings and license fill",
          "Confirmed hits, FP trend, coverage",
        ],
        answer: 3,
        explain: "The vanity metric is rule count in either direction; the value proof is incident contribution and precision trend, with coverage movement including cells that regressed after retirements or honest re-tagging. The registry makes these regenerable in minutes.",
        hint: "Both lessons reject the same vanity metric; which three numbers replace it, regressions included?",
      },
    ],
  },
]
