// ============================================================
// Academy Live Examples — DET-401 (19 lessons · Detection Eng)
// Simulated artifacts aligned to SC-200 Manage (40–45%), BTL2/CDEA & GCDA.
// Lazy-loaded only when a learner opens a DET-401 lesson.
// ============================================================
import type { LiveExampleMap } from './types'

export const LIVE_EXAMPLES: LiveExampleMap = {
  'det-bridge-01': {
    title: 'Converting a threat behavior into a 4-line detection spec',
    format: 'yaml',
    source: 'Detection Spec Card (SIMULATED)',
    tier: 'Specialist',
    artifact: `behavior:  Office app spawns hidden scripting engine downloading remote payload
telemetry: Sysmon EID 1 / DeviceProcessEvents (fill >= 98%)
logic:     parent in [winword, excel] AND child in [powershell, mshta] AND net_flag
blindspot: Direct memory-only macro API calls without child process creation`,
    spots: [
      { field: 'behavior first', value: 'Office app spawns', tone: 'normal', why: 'Always specify attacker behavior before writing a single line of KQL or Sigma.' },
      { field: 'fill >= 98%', value: 'fill >= 98%', tone: 'context', why: 'Confirms upstream telemetry actually populates required fields.' },
      { field: 'blindspot stated', value: 'memory-only macro', tone: 'signal', why: 'Honest specs name what the rule will MISS so peers layer compensating controls.' },
      { field: 'parent + child + flag', value: 'net_flag', tone: 'pivot', why: 'Balances recall against benign macro automation.' },
    ],
    steps: [
      'Write the 4-line spec (Behavior, Telemetry, Logic, Blind spot) before coding.',
      'Pick the right logic family (match, threshold, rarity, or sequence).',
      'Check upstream field-fill percentage.',
      'Keep blind spots visible inside the detection registry.',
    ],
    baseline: 'Every production rule carries a clear hypothesis and documented blind spot.',
    pivotQuery: { dialect: 'Sigma', label: 'Draft starter parent-child Sigma selection', query: 'detection:\n  sel:\n    ParentImage|endswith: ["\\\\winword.exe","\\\\excel.exe"]\n    Image|endswith: ["\\\\powershell.exe","\\\\mshta.exe"]\n  condition: sel' },
    trap: { myth: 'Copy-pasting a slick KQL query from social media skips spec work.', reality: 'Without telemetry validation and stated blind spots, borrowed rules fail silently in production.' },
    takeaway: '4 lines before any code: Behavior · Telemetry · Logic · Blind spot.',
    tryView: { view: 'sigma', label: 'Draft in Sigma Console' },
  },
  'det-01': {
    title: 'Tracking a rule through the full detection lifecycle',
    format: 'table',
    source: 'Detection Lifecycle Board (SIMULATED)',
    tier: 'Specialist',
    artifact: `STAGE       GATE                                    EXIT CRITERIA
Draft       Hypothesis + ATT&CK v20 tag           Peer PR review passed
Staging     14d dry-run / report-only               < 2 FPs/week predicted
Production  Live alerting + runbook link            On-call SLA verified
Retire      Zero value / superseded / field dead    Owner signs deprecation`,
    spots: [
      { field: '14d dry-run staging', value: '14d dry-run', tone: 'normal', why: 'Catches runaway backup/scanner noise BEFORE paging tired L1 shifts.' },
      { field: 'runbook link', value: 'runbook link', tone: 'context', why: 'Every live alert owes the 03:00 analyst clear triage steps.' },
      { field: 'Retire stage', value: 'Retire', tone: 'pivot', why: 'Retiring dead/superseded rules frees SIEM license, CPU, and analyst focus.' },
      { field: 'Peer PR review', value: 'Peer PR review', tone: 'signal', why: 'Second pair of eyes catches brittle literals and missing exclusions.' },
    ],
    steps: [
      'Treat detections as living software products, never one-off console queries.',
      'Stage every new rule in dry-run with forecast FP count.',
      'Attach owner, expiry review date, and concise analyst runbook.',
      'Review and retire stale rules quarterly.',
    ],
    baseline: 'No rule reaches production paging without peer review, staging dry-run, and triage runbook.',
    pivotQuery: { dialect: 'SPL', label: 'Find stale zero-fire rules needing health check', query: 'index=soc_alerts earliest=-90d | stats count max(_time) as last by rule_id | where count=0' },
    trap: { myth: 'A rule that never fires is obviously broken — or obviously perfect.', reality: 'Zero fires warrants checking telemetry health + atomic test firing to tell the difference.' },
    takeaway: 'Every rule lives through Draft → Staging → Production → Quarterly Review/Retire.',
    tryView: { view: 'detections', label: 'Open Detections Lifecycle' },
  },
  'det-02': {
    title: 'Filtering Windows events with AMA + DCRs before billing',
    format: 'yaml',
    source: 'SC-200 AMA Data Collection Rule (SIMULATED)',
    tier: 'Specialist',
    artifact: `agent: Azure Monitor Agent (AMA) — replaces legacy MMA
dcr_filter_set: Common (EventIDs 4624,4625,4688,4697,4698,4720,4769,1102...)
custom_xpath: Security!*[System[(EventID=4688)] and EventData[Data[@Name='NewProcessName']]]
wef_syslog_cef: Forwarded via AMA -> Sentinel Analytics vs Auxiliary/Data Lake tier`,
    spots: [
      { field: 'AMA replaces legacy MMA', value: 'AMA', tone: 'normal', why: 'Verified SC-200 Oct 2026 blueprint standard for Windows Security, WEF, and Syslog/CEF ingestion.' },
      { field: 'Event Filter Sets / XPath', value: 'custom_xpath', tone: 'context', why: 'Drops noisy irrelevant events at the host BEFORE paying SIEM ingestion cost.' },
      { field: 'Missing EventID 4697/4688?', value: '4697,4688', tone: 'signal', why: 'Check Windows Audit Policy too — DCR cannot ship events the OS never logs!' },
      { field: 'Analytics vs Data Lake', value: 'Data Lake tier', tone: 'pivot', why: 'Route alert-critical logs to Analytics; route verbose archives to lower-cost Data Lake.' },
    ],
    steps: [
      'Audit OS logging policy first (4688 cmdline, PS 4104, 4697 service installs).',
      'Configure AMA + DCR Event Filter Sets (Minimal/Common/Custom XPath) + WEF/Syslog/CEF.',
      'Use Azure Policy to auto-attach diagnostic settings on new cloud subscriptions.',
      'Split hot Analytics alerting tables from cold Data Lake compliance/hunting tables.',
    ],
    baseline: 'Required Event IDs flow reliably within budget via scoped AMA DCRs.',
    pivotQuery: { dialect: 'KQL', label: 'Verify high-signal Security EventIDs arriving via AMA', query: 'SecurityEvent | where TimeGenerated > ago(1h) | summarize count() by EventID | order by EventID asc' },
    trap: { myth: 'Adding EventID 4697 to the DCR guarantees it shows up in Sentinel.', reality: 'If Windows local GPO "Audit Security System Extension" is disabled, the DCR receives zero 4697 events.' },
    takeaway: 'Check OS audit policy → AMA DCR filter → destination tier cost before shipping any rule.',
    tryView: { view: 'detections', label: 'Check Telemetry Coverage' },
  },
  'det-09': {
    title: 'Avoiding NRT rule limits & ingestion-lag drops',
    format: 'kql',
    source: 'Sentinel Analytics Rule Comparison (SIMULATED)',
    tier: 'Specialist',
    artifact: `// NRT Rule (Near-Real-Time): single-table ONLY — NO join / union / _GetWatchlist()!
SecurityEvent | where EventID == 1102

// Scheduled Rule (5m cadence, 15m lookback handles 3–10m ingestion lag!):
SecurityEvent | where EventID == 4624 and LogonType == 10
| join kind=inner (IdentityInfo | summarize arg_max(TimeGenerated,*) by AccountName) on $left.TargetUserName == $right.AccountName`,
    spots: [
      { field: 'NRT forbids join/watchlist', value: 'NO join / union', tone: 'signal', why: 'Classic SC-200 exam limit — NRT rules run single-table sub-minute checks only.' },
      { field: '15m lookback vs 5m lag', value: '3–10m ingestion lag!', tone: 'signal', why: 'Tight ago(5m) scheduled windows silently miss delayed events forever!' },
      { field: 'arg_max on IdentityInfo', value: 'arg_max', tone: 'normal', why: 'Eliminates join fan-out and keeps entity mapping clean.' },
      { field: 'Entity mapping', value: 'TargetUserName', tone: 'pivot', why: 'Map Account/Host/IP entities so Sentinel XDR correlates alerts into incidents.' },
    ],
    steps: [
      'Pick NRT for urgent single-table events (1102 clear, break-glass login).',
      'Pick Scheduled rules whenever joins, watchlists, or multi-day lookbacks are needed.',
      'Size lookback > frequency + ingestion lag (dedup/suppression avoids duplicate incidents).',
      'Map structured entities (Account, Host, IP) for downstream correlation and playbooks.',
    ],
    baseline: 'Zero missed events from ingestion delay and clean entity mapping on every analytics rule.',
    pivotQuery: { dialect: 'KQL', label: 'Check worst ingestion lag before picking window', query: 'SecurityEvent | where TimeGenerated > ago(24h) | summarize P99LagMin=percentile(datetime_diff("minute", ingestion_time(), TimeGenerated), 99)' },
    trap: { myth: 'Always set scheduled rule frequency=5m and lookback=5m so nothing repeats.', reality: 'A 6-minute ingestion spike drops events into the void between windows permanently.' },
    takeaway: 'NRT = single-table fast · Scheduled = joins/watchlists · Lookback must beat real ingestion lag.',
    tryView: { view: 'detections', label: 'Tune Rule Schedules' },
  },
  'det-10': {
    title: 'Using Linux eBPF vs ETW when userspace logs vanish',
    format: 'json',
    source: 'Kernel Sensor Comparison (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "windows_etw": "Microsoft-Windows-Threat-Intelligence / PowerShell / AMSI (kernel-fed!)",
  "linux_ebpf":  "execve + connect + openat captured IN KERNEL (survives 'unset HISTFILE'!)",
  "gap_check":   "Old Sysmon v10 missed DNS; upgrade + enable EID 22 & eBPF sensor health"
}`,
    spots: [
      { field: 'survives unset HISTFILE', value: 'survives', tone: 'normal', why: 'Kernel eBPF hooks syscalls directly before userspace attackers can wipe bash history.' },
      { field: 'ETW TI provider', value: 'Threat-Intelligence', tone: 'context', why: 'Catches reflective/API memory injection (VirtualAlloc/WriteProcessMemory) invisible to basic 4688.' },
      { field: 'dropped DNS EID 22', value: 'EID 22', tone: 'signal', why: 'Missing sensor event types mimic clean telemetry — audit agent versions fleet-wide.' },
      { field: 'eBPF health', value: 'eBPF', tone: 'pivot', why: 'Ensure kernel versions support CO-RE eBPF cleanly without ring-buffer drops.' },
    ],
    steps: [
      'Understand which sensor layer emits each field (userspace vs kernel ETW/eBPF).',
      'Watch ring-buffer drop counters — bursts can drop kernel telemetry silently.',
      'Prefer eBPF over brittle LKMs (kernel modules) for Linux production stability.',
      'Audit EDR/Sysmon config version uniformity across servers and laptops.',
    ],
    baseline: 'Kernel ETW/eBPF telemetry resists simple userspace history truncation.',
    pivotQuery: { dialect: 'CLI', label: 'Verify active Sysmon config & event coverage', query: 'sysmon64.exe -c | head -n 30' },
    trap: { myth: 'Every EDR sees identical low-level Windows & Linux behavior.', reality: 'Field quality and event hooks vary wildly by agent version, kernel, and config schema.' },
    takeaway: 'Know your sensor’s kernel hooks (ETW/eBPF) — verify config version and drop counters.',
    tryView: { view: 'detections', label: 'Audit Telemetry Internals' },
  },
  'det-03': {
    title: 'Authoring portable Sigma rules without modifier traps',
    format: 'sigma',
    source: 'Sigma Rule · proc_creation_win_certutil.yml (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1105', 'T1140'],
    artifact: `title: Suspicious Certutil Download or Decode Flags
id: 7a9f2d41-4c22-4a8e-9b10-001122334455
status: test
logsource:
  category: process_creation
  product: windows
detection:
  sel_bin:
    - Image|endswith: '\\certutil.exe'
    - OriginalFileName: 'CertUtil.exe'
  sel_flags:
    CommandLine|contains: ['-urlcache', '/urlcache', '-decode', '/decode']
  condition: sel_bin and sel_flags
level: high`,
    spots: [
      { field: 'OriginalFileName catch', value: 'OriginalFileName', tone: 'normal', why: 'Catches attackers who rename `certutil.exe` to `c.exe`!' },
      { field: 'contains list = OR', value: 'CommandLine|contains:', tone: 'context', why: 'Plain `contains` list is OR; use `contains|all` when EVERY substring must appear!' },
      { field: 'UUID id', value: '7a9f2d41-4c22-4a8e-9b10-001122334455', tone: 'pivot', why: 'Stable UUID tracks rule lifecycle across renames and SIEM translations.' },
      { field: 'slash + dash variants', value: '/urlcache', tone: 'signal', why: 'Windows binaries accept BOTH `-` and `/` flags — missing `/` creates instant bypass!' },
    ],
    steps: [
      'Include OriginalFileName alongside Image|endswith to beat renamed LOLBins.',
      'Handle Windows flag variants (- and /, plus case/shortened forms).',
      'Watch `contains` (OR) vs `contains|all` (AND) carefully!',
      'Compile via pySigma into Sentinel KQL, Splunk SPL, AND Elastic/ELK and verify each output.',
    ],
    baseline: 'Portable Sigma skips backend-specific hacks and validates on both positive variants and benign CI jobs.',
    pivotQuery: { dialect: 'CLI', label: 'Convert Sigma to KQL & SPL via sigma-cli', query: 'sigma convert -t sentinel -p sysmon rule.yml && sigma convert -t splunk -p sysmon rule.yml' },
    trap: { myth: 'Matching `Image|endswith: \\certutil.exe` catches all certutil abuse.', reality: 'Copying certutil.exe to `update.exe` bypasses path rules completely — include OriginalFileName!' },
    takeaway: 'Use OriginalFileName + `-`/`/` flag variants + correct `|all` modifiers in portable Sigma.',
    tryView: { view: 'sigma', label: 'Open Sigma Console' },
  },
  'det-04': {
    title: 'Preventing UI drift via Detection-as-Code git CI',
    format: 'yaml',
    source: 'Detection-as-Code CI Pipeline (SIMULATED)',
    tier: 'Specialist',
    artifact: `steps:
  - name: Schema & Sigma Lint   # required UUID, ATT&CK v20, owner, runbook
  - name: Positive Variant Tests # MUST fire on exact + obfuscated/renamed samples
  - name: Benign Corpus Test     # MUST fire 0 on backups, CI runners, scanners
  - name: Drift Check            # fail if live SIEM rule differs from git main!`,
    spots: [
      { field: 'Positive Variant Tests', value: 'Positive Variant Tests', tone: 'signal', why: 'Proves the rule catches real evasions, not just textbook strings.' },
      { field: 'Benign Corpus Test', value: 'Benign Corpus Test', tone: 'normal', why: 'Stops noisy regressions from blowing up L1 shifts on Friday night.' },
      { field: 'Drift Check', value: 'Drift Check', tone: 'signal', why: 'Detects manual hot-edits done in the SIEM UI that bypass peer review!' },
      { field: 'required UUID/owner', value: 'owner, runbook', tone: 'context', why: 'Prevents orphan rules nobody dares tune or retire.' },
    ],
    steps: [
      'Store all rules, exclusions, and runbooks in Git with mandatory PR review.',
      'Enforce BOTH positive variant tests and negative benign-corpus tests in CI.',
      'Schedule nightly drift checks reconciling live SIEM vs Git.',
      'Keep one-click rollback via git revert.',
    ],
    baseline: 'Zero unreviewed console edits; 100% of live detections map cleanly to a Git SHA.',
    pivotQuery: { dialect: 'CLI', label: 'Run local Sigma schema lint check', query: 'sigma check ./rules/ && pytest tests/test_detections.py' },
    trap: { myth: 'Tweaking a broken rule straight in the Sentinel/Splunk GUI is faster.', reality: 'Next CI deploy overwrites the hotfix silently — or worse, permanent drift kills auditability.' },
    takeaway: 'Git + variant CI + benign-corpus CI + drift detection turns fragile rules into reliable code.',
    tryView: { view: 'sigma', label: 'Test Detection CI' },
  },
  'det-11': {
    title: 'Pairing Suricata alert rules with Zeek behavioral scripts',
    format: 'sigma',
    source: 'Suricata + Zeek Hybrid Pack (SIMULATED)',
    tier: 'Specialist',
    artifact: `# Suricata: sharp known payload/protocol signature
alert tls $HOME_NET any -> $EXTERNAL_NET any (msg:"Known C2 SNI"; tls.sni; content:"sync-c2.example"; endswith; sid:9002001;)
# Zeek notice: stateful behavior (survives domain rotation!)
if (c$ssl$validation_status == "self-signed" && c$duration > 60secs) NOTICE([$note=Suspicious_SelfSigned_LongTLS]);`,
    spots: [
      { field: 'Suricata exact signature', value: 'sync-c2.example', tone: 'context', why: 'Fast, low-FP alert for known indicators — short shelf life.' },
      { field: 'Zeek stateful notice', value: 'Suspicious_SelfSigned_LongTLS', tone: 'signal', why: 'Catches brand-new unknown C2 domains using long self-signed TLS sessions!' },
      { field: 'endswith modifier', value: 'endswith', tone: 'normal', why: 'Prevents accidental match on `my-sync-c2.example.org`.' },
      { field: 'validation_status', value: 'self-signed', tone: 'pivot', why: 'Check internal test certs before enabling page-severity alerting.' },
    ],
    steps: [
      'Use Suricata for crisp, wire-speed known signatures & protocol anomalies.',
      'Use Zeek scripting for stateful session/protocol behavior across rotating IPs.',
      'Map both outputs to unified normalized fields for SIEM correlation.',
      'Maintain local SID/Notice registries with owners and test PCAPs.',
    ],
    baseline: 'Balanced NDR pairs signature speed (Suricata) with behavioral depth (Zeek).',
    pivotQuery: { dialect: 'CLI', label: 'Syntax-check a Zeek notice script against PCAP', query: 'zeek -r test.pcap custom_tls_notice.zeek && cat notice.log' },
    trap: { myth: 'Suricata alone replaces Zeek completely.', reality: 'Zeek emits rich structured logs for 90-day retrospective hunting even when zero signatures fired!' },
    takeaway: 'Suricata catches known bad fast; Zeek logs and notices catch unknown behaviors.',
    tryView: { view: 'network', label: 'Open Network Rules' },
  },
  'det-12': {
    title: 'Choosing stacking vs burst vs ratio vs rarity patterns',
    format: 'table',
    source: 'Detection Design Pattern Picker (SIMULATED)',
    tier: 'Specialist',
    artifact: `PATTERN     EXAMPLE                                     STRENGTH              RISK
Burst       >20 4625 fails in 60s from 1 IP             Catches fast sprays   Misses slow sprays
Ratio       NXDOMAIN / total_dns > 0.45                 Self-scales w/ traffic Needs min floor!
Stacking    FileName+SHA256 on <= 2 hosts               Finds rare implants   Misses widespread worms
First-seen  New admin ASN never seen in 30d             Great identity lead   Cold-start noise`,
    spots: [
      { field: 'Needs min floor!', value: 'Needs min floor!', tone: 'signal', why: 'Without `total >= 20`, 1 typo out of 2 queries = 50% ratio false positive!' },
      { field: 'Misses slow sprays', value: 'Misses slow sprays', tone: 'pivot', why: 'Slow attackers stay just beneath burst caps — add 24h low-and-slow twin.' },
      { field: 'Cold-start noise', value: 'Cold-start noise', tone: 'context', why: 'New hires/laptops trigger "first-seen" alerts until warm-up window populates.' },
      { field: 'Self-scales w/ traffic', value: 'Self-scales w/ traffic', tone: 'normal', why: 'Ratios survive busy corporate growth spurts far better than static integers.' },
    ],
    steps: [
      'Match behavior shape to pattern — never force every rule into raw count > N.',
      'Always pair ratios with a minimum volume floor (e.g., total >= 20).',
      'Document cold-start handling for first-seen detections.',
      'Forecast alert volume using historical prevalence before deploy.',
    ],
    baseline: 'Mature portfolios blend bursts, ratios, rarity, and sequences across kill-chain stages.',
    pivotQuery: { dialect: 'KQL', label: 'Example ratio + volume floor DNS rule', query: 'DnsEvents | summarize Nxd=countif(ResultCode==3), Tot=count() by ClientIP, bin(TimeGenerated,10m) | where Tot>=20 and todouble(Nxd)/Tot>0.45' },
    trap: { myth: 'A single ratio condition `fail/total > 0.5` is automatically clean.', reality: 'One accidental failed login out of one attempt yields `1.0` — always add a volume floor!' },
    takeaway: 'Match the pattern to the threat, add floors to ratios, and manage cold-start noise.',
    tryView: { view: 'detections', label: 'Review Pattern Library' },
  },
  'det-13': {
    title: 'Handling schema normalization (CIM / ECS / OCSF / ASIM)',
    format: 'table',
    source: 'Cross-SIEM Schema Map (SIMULATED)',
    tier: 'Specialist',
    artifact: `CONCEPT        SPLUNK CIM        ELASTIC ECS         SENTINEL ASIM
Source IP      src_ip            source.ip           SrcIpAddr
Dest Port      dest_port         destination.port    DstPortNumber
Process Cmd    process           process.command_line CommandLine
Alert trap!    Empty if TA old!  Version drift!      Verify parser populate %`,
    spots: [
      { field: 'Empty if TA old', value: 'Empty if TA old!', tone: 'signal', why: 'Normalized fields return blank silently when vendor add-ons drift behind parser schemas!' },
      { field: 'process.command_line', value: 'process.command_line', tone: 'normal', why: 'Elastic ECS / ELK schema standard tested in HTB CDSA!' },
      { field: 'ASIM SrcIpAddr', value: 'SrcIpAddr', tone: 'context', why: 'Sentinel ASIM lets one rule query Palo Alto, Fortinet, and Zeek together.' },
      { field: 'Verify populate %', value: 'populate %', tone: 'pivot', why: 'Always audit normalized field fill % BEFORE migrating a critical detection.' },
    ],
    steps: [
      'Write detections against normalized models (ASIM / CIM / ECS / OCSF) when spanning multiple vendors.',
      'Pay the schema tax honestly: verify parser extraction and field population >95%.',
      'Alert on sudden drops in normalized field coverage.',
      'Know ingest-time vs search-time parsing trade-offs (speed vs flexibility).',
    ],
    baseline: 'One ASIM/CIM/ECS rule replaces five brittle vendor-specific copies cleanly.',
    pivotQuery: { dialect: 'SPL', label: 'Audit CIM field fill before migrating rule', query: 'index=firewall | stats count count(src_ip) count(dest_port) count(action) by sourcetype' },
    trap: { myth: 'Installing a SIEM add-on guarantees every CIM/ASIM field is populated.', reality: 'Custom log formats leave fields silently null — always check fill % on real production rows.' },
    takeaway: 'Normalize to write portable multi-vendor rules — but measure fill % before cutting over.',
    tryView: { view: 'terminal', label: 'Query Normalized Fields' },
  },
  'det-14': {
    title: 'Cutting rule CPU & SIEM license cost cleanly',
    format: 'kql',
    source: 'Query Performance Tuning (SIMULATED)',
    tier: 'Specialist',
    artifact: `// SLOW / EXPENSIVE: leading wildcard regex over 30d raw data!
SecurityEvent | where CommandLine contains "a" and parse_json(EventData).x == 1

// FAST / CHEAP: partition time -> exact EventID -> indexed column -> project!
SecurityEvent
| where TimeGenerated > ago(1h) and EventID == 4688
| where CommandLine has_cs "FromBase64String"
| project TimeGenerated, Computer, Account, CommandLine`,
    spots: [
      { field: 'where TimeGenerated + EventID first', value: 'EventID == 4688', tone: 'normal', why: 'Filters 99% of irrelevant rows on indexed columns before touching expensive string scans.' },
      { field: 'has_cs word-indexed', value: 'has_cs', tone: 'normal', why: 'KQL `has` uses the term index — orders of magnitude faster than `contains` or regex!' },
      { field: '30d raw scan', value: '30d raw data!', tone: 'signal', why: 'Expensive zombie searches hit query timeouts and burn SIEM compute/licensing budgets.' },
      { field: 'project minimal cols', value: 'project TimeGenerated', tone: 'pivot', why: 'Drops unused JSON blobs early to speed joins and cut memory pressure.' },
    ],
    steps: [
      'Filter time range FIRST, then indexed discrete IDs (EventID, ActionType).',
      'Prefer term-indexed `has` / exact match over slow regex / leading `*` wildcards.',
      'Project only needed columns before any `join` or `summarize`.',
      'Kill zombie scheduled queries costing high CPU with zero alerts.',
    ],
    baseline: 'Well-shaped 1h scheduled rules finish in <5 seconds with predictable tier cost.',
    pivotQuery: { dialect: 'SPL', label: 'Benchmark expensive Splunk scheduled searches', query: 'index=_audit action=search info=completed | stats sum(total_run_time) as cpu count by savedsearch_name | sort -cpu | head 10' },
    trap: { myth: 'Regex is cleaner so always use `matches regex` in production rules.', reality: 'Unanchored regex defeats indexes and times out during high-volume attack bursts — right when you need alerts!' },
    takeaway: 'Time → Exact ID → Term index (`has`) → Project early keeps rules blazing fast under attack.',
    tryView: { view: 'terminal', label: 'Optimize Queries Live' },
  },
  'det-05': {
    title: 'Writing YARA-X / yarGen signatures that survive drift',
    format: 'yara',
    source: 'YARA Signature Audit (SIMULATED)',
    tier: 'Specialist',
    artifact: `rule Family_Loader_Structural_2027 {
  strings:
    // BAD:  "http://" or "kernel32.dll" -> hits every file on disk!
    // GOOD: rare decoded config marker + API combo
    $m1 = { 48 8B 05 ?? ?? ?? ?? 48 85 C0 74 0B E8 } // opcode skeleton
    $s1 = "X-Sync-Build-9f4" ascii
  condition:
    uint16(0) == 0x5A4D and filesize < 5MB and ($m1 or $s1)
}`,
    spots: [
      { field: 'uint16(0) == 0x5A4D', value: '0x5A4D', tone: 'normal', why: 'Magic bytes guard ensures rule skips non-PE files instantly.' },
      { field: 'wildcard opcode skeleton', value: '?? ?? ?? ??', tone: 'signal', why: 'Wildcarding relative offsets survives minor recompiles & family drift.' },
      { field: 'avoid generic strings', value: 'kernel32.dll', tone: 'pivot', why: 'yarGen drafts often grab common CRT/API strings — prune them manually!' },
      { field: 'filesize < 5MB', value: 'filesize < 5MB', tone: 'context', why: 'Keeps endpoint memory/disk scans bounded safely.' },
    ],
    steps: [
      'Use yarGen only as a draft accelerator — manually strip every generic Windows/compiler string.',
      'Anchor on PE/ELF magic bytes + filesize bound + structural opcodes/rare config tags.',
      'Test against BOTH new family variants AND a clean Windows/System32 corpus.',
      'Document family alias, TLP level, and review expiry in `meta:`.',
    ],
    baseline: 'Zero hits against clean enterprise OS/software corpora while catching multiple compiled variants.',
    pivotQuery: { dialect: 'CLI', label: 'Run YARA-X / YARA against clean OS folder', query: 'yara -c -p 4 loader.yar /clean_corpus/ && yara -s loader.yar /sample_variants/' },
    trap: { myth: 'Ship raw auto-generated yarGen output straight to endpoint scanners.', reality: 'Unreviewed yarGen strings match innocent libraries and trigger massive IR false alarms.' },
    takeaway: 'Prune generic strings, guard with magic bytes + filesize, wildcard volatile bytes, and clean-test.',
    tryView: { view: 'detections', label: 'Test Signatures' },
  },
  'det-06': {
    title: 'Proving end-to-end alert delivery with canary tests',
    format: 'json',
    source: 'Pipeline Validation Ledger (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "canary_id": "CANARY-4698-TASK",
  "expected_latency_sec": 300,
  "sensor_ok": true,
  "ingest_ok": true,
  "alert_fired": false,
  "root_cause": "Rule suppression list accidentally matched host prefix 'srv-*'!"
}`,
    spots: [
      { field: 'alert_fired: false', value: '"alert_fired": false', tone: 'signal', why: 'Telemetry arrived fine — a sloppy suppression rule silently swallowed ALL server alerts!' },
      { field: 'srv-* over-broad exclusion', value: 'srv-*', tone: 'signal', why: 'Wildcard host exclusion blinded the entire server fleet.' },
      { field: 'expected_latency_sec 300', value: '300', tone: 'context', why: 'Tests measure real SLA latency, not just binary yes/no.' },
      { field: 'sensor_ok + ingest_ok', value: 'ingest_ok": true', tone: 'normal', why: 'Proves quickly whether the break sits in agent, pipeline, or detection logic.' },
    ],
    steps: [
      'Run safe periodic canary tests through the full Sensor → Ingest → Alert → SOAR pipeline.',
      'Check three gates separately: telemetry arrived? alert fired? ticket routed?',
      'Catch over-broad exclusions silently blinding server OUs.',
      'Publish monthly efficacy % to SOC leadership.',
    ],
    baseline: 'Critical rules undergo automated weekly/monthly canary verification.',
    pivotQuery: { dialect: 'SPL', label: 'Detect rules with broad wildcard exclusions', query: '| rest /servicesNS/-/-/saved/searches | search search="*-*" | table title, search' },
    trap: { myth: 'Testing the KQL string in search UI proves the alert rule fires.', reality: 'Schedules, lookbacks, permissions, and suppression rules can still swallow live production alerts.' },
    takeaway: 'Verify the ENTIRE pipeline end to end — UI query tests never catch bad suppression lists.',
    tryView: { view: 'detections', label: 'Verify Efficacy Metrics' },
  },
  'det-07': {
    title: 'Governing exclusions with recall-risk & expiry dates',
    format: 'yaml',
    source: 'Exclusion Register Entry (SIMULATED)',
    tier: 'Specialist',
    artifact: `rule_id: edr:lolbin:certutil-exec
exclusion:
  match: "host=ci-runner-01 AND parent=gitlab-runner.exe AND args='-hashfile *'"
  owner: "platform-sec@meridianfreight.example"
  ticket: "CHG-2027-441"
  recall_risk: "Narrow — attacker on ci-runner-01 using gitlab-runner -hashfile only"
  expires_at: "2027-07-01"   # Mandatory quarterly re-review!`,
    spots: [
      { field: 'host + parent + args', value: "args='-hashfile *'", tone: 'normal', why: 'Tight multi-field scope preserves detection for `-urlcache`/`-decode` even on the CI runner!' },
      { field: 'recall_risk documented', value: 'recall_risk', tone: 'context', why: 'Makes the exact blind spot honest and auditable.' },
      { field: 'expires_at mandatory', value: '2027-07-01', tone: 'signal', why: 'Without expiry dates, temporary exclusions turn into permanent invisible holes!' },
      { field: 'named owner + CHG', value: 'CHG-2027-441', tone: 'pivot', why: 'Links accountability directly to the team justifying the exception.' },
    ],
    steps: [
      'Try root-cause tuning first (fix broken script/scanner) before adding any exclusion.',
      'Scope exclusions tightly (specific host + parent + flag — never whole OU or tool).',
      'Require named owner, ticket, recall-risk statement, and expiry date.',
      'Audit and expire stale exclusions quarterly.',
    ],
    baseline: 'Zero permanent silent allow-lists; every exclusion has an expiry clock.',
    pivotQuery: { dialect: 'Audit', label: 'Find expired exclusions in Git rules repo', query: 'rg -n "expires_at: \"2026-" rules/exclusions/' },
    trap: { myth: 'Excluding `certutil.exe` on all build servers is clean tuning.', reality: 'Build servers hold production signing keys — wide exclusions hand attackers a free highway.' },
    takeaway: 'Tight scope + named owner + recall risk + mandatory expiry = safe exclusion governance.',
    tryView: { view: 'detections', label: 'Audit Exclusions' },
  },
  'det-08': {
    title: 'Prioritizing intel-to-detection builds (Applicability × Feasibility)',
    format: 'table',
    source: 'CTI-to-DET Backlog Intake (SIMULATED)',
    tier: 'Specialist',
    artifact: `INTEL ITEM                   APPLICABLE?  DATA EXISTS?  PRECISION  DECISION
ClickFix -> mshta -> cookie  YES (Win11)  YES (EDR)     HIGH       BUILD NOW (#1)
macOS legacy kernel exploit  NO (0 Macs)  NO            LOW        ARCHIVE (not our stack!)
OAuth device-code abuse      YES (M365)   YES (Entra)   HIGH       BUILD NOW (#2)`,
    spots: [
      { field: 'NO (0 Macs)', value: '0 Macs', tone: 'normal', why: 'Skip sensational news irrelevant to your actual estate!' },
      { field: 'ClickFix #1', value: 'BUILD NOW (#1)', tone: 'signal', why: 'High applicability + existing EDR telemetry + crisp precision = maximum ROI.' },
      { field: 'OAuth device-code #2', value: 'BUILD NOW (#2)', tone: 'pivot', why: 'Direct match to cloud M365 stack with ready Entra SigninLogs.' },
      { field: 'state assumptions', value: 'PRECISION', tone: 'context', why: 'Record exact assumptions & IOC half-life right inside the ticket.' },
    ],
    steps: [
      'Score every intel brief on Applicability × Telemetry Feasibility × Precision.',
      'Reject hype that targets OS/products absent from your estate.',
      'Prioritize durable TTP rules over 48-hour disposable IPs.',
      'Send built-rule links + coverage limits back to CTI (closed loop!).',
    ],
    baseline: 'Backlog focuses engineering hours on threats touching real assets with verified telemetry.',
    pivotQuery: { dialect: 'Audit', label: 'Check OS inventory before building new rules', query: 'DeviceInfo | summarize dcount(DeviceName) by OSPlatform' },
    trap: { myth: 'Every trending threat report deserves a new SIEM rule today.', reality: 'Building irrelevant rules wastes engineering sprints and floods triage with zero ROI.' },
    takeaway: 'Build only where Applicability × Data × Precision converge — skip stack-mismatched hype.',
    tryView: { view: 'intel', label: 'Connect Intel to Rules' },
  },
  'det-15': {
    title: 'Scalable rule naming, UUIDs & ATT&CK v20 tagging',
    format: 'yaml',
    source: 'Detection Naming Registry (SIMULATED)',
    tier: 'Specialist',
    artifact: `name: "edr:defense-impairment:byovd-driver-load"
uuid: "c312ab90-14e9-41a7-98b2-88aa77cc1122"
owner: "det-eng@meridianfreight.example"
attack_v20: { tactic: "TA0005", technique: "T1070", strategy: "DETxxxx" }
severity: "high"
runbook_url: "https://wiki.corp.example/runbooks/byovd"`,
    spots: [
      { field: 'category:class:variant name', value: 'edr:defense-impairment:byovd-driver-load', tone: 'normal', why: 'At 03:00, an analyst immediately knows sensor, tactic class, and exact behavior!' },
      { field: 'TA0005 / T1070 / DETxxxx', value: 'DETxxxx', tone: 'context', why: 'Accurate v20 tags power automated coverage reporting and executive dashboards.' },
      { field: 'immutable uuid', value: 'c312ab90-14e9-41a7-98b2-88aa77cc1122', tone: 'pivot', why: 'Keeps historical FP/TP metrics intact even if the rule title gets refined.' },
      { field: 'runbook_url', value: 'runbook_url', tone: 'signal', why: 'Mandatory field — prevents un-actionable mystery alerts.' },
    ],
    steps: [
      'Enforce `category:technique-class:variant` naming across Git.',
      'Assign immutable UUIDs separate from human display titles.',
      'Tag ATT&CK ids from the register baseline (`TA0005`, `T1070`, strategy pattern `DETxxxx`) and verify per release.',
      'Automate metadata completeness checks on every PR.',
    ],
    baseline: 'Consistent naming powers clean dashboards, automated routing, and calm 03:00 triage.',
    pivotQuery: { dialect: 'Audit', label: 'Lint missing runbook links or legacy v17 tags', query: 'rg -n "attack_v17|runbook_url: \"\"" rules/' },
    trap: { myth: 'Naming rules "Alert #42 - John test v2 final" is fine for small teams.', reality: 'Small teams grow fast; unsearchable names destroy metrics and panic on-call responders.' },
    takeaway: 'Good naming + immutable UUID + v20 tags + runbook URL make detections self-documenting.',
    tryView: { view: 'detections', label: 'Inspect Rule Metadata' },
  },
  'det-16': {
    title: 'Managing content registry versioning & deprecation',
    format: 'table',
    source: 'Content Registry Audit (SIMULATED)',
    tier: 'Specialist',
    artifact: `RULE_UUID   VERSION  STATUS      LAST_REVIEW   NOTES
c312ab90    1.4.0    active      2027-01-04    Added lol-driver hash pack
9f441102    0.9.1    deprecated  2026-08-12    Replaced by DETxxxx strategy
44ab8810    1.0.0    orphaned!   2025-03-01    Owner left company — assign or retire!`,
    spots: [
      { field: 'orphaned rule (2025-03)', value: 'orphaned!', tone: 'signal', why: 'Unowned stale rule breaks silently or drifts out of compliance — assign owner or retire!' },
      { field: 'deprecated -> DETxxxx', value: 'deprecated', tone: 'normal', why: 'Clean migration pointer preserves audit trail before removal.' },
      { field: 'semantic version 1.4.0', value: '1.4.0', tone: 'context', why: 'Tracks minor tuning vs breaking logic changes cleanly in Git tags.' },
      { field: 'LAST_REVIEW', value: 'LAST_REVIEW', tone: 'pivot', why: 'Automate alerts for any rule unreviewed > 180 days.' },
    ],
    steps: [
      'Track every rule inside a central registry with owner, version, status, and review date.',
      'Reassign ownership automatically during employee offboarding.',
      'Deprecate cleanly with migration link + 30-day overlap before deleting old rule.',
      'Report portfolio hygiene KPIs (% owned, % tested, % retired) quarterly.',
    ],
    baseline: '100% of active rules have a current owner and passed review within 6 months.',
    pivotQuery: { dialect: 'Audit', label: 'Flag rules unreviewed in 180+ days', query: 'rg -n "last_review: \"202[0-5]-" rules/' },
    trap: { myth: 'Never delete old detection rules just in case.', reality: 'Hoarding dead rules drains SIEM compute and blinds teams to which rules actually protect production.' },
    takeaway: 'Every rule needs an active owner, semantic version, review clock, and graceful deprecation path.',
    tryView: { view: 'detections', label: 'Review Registry Hygiene' },
  },
  'detu-01': {
    title: 'Authoring ATT&CK v20 Data Components v2.0 content',
    format: 'yaml',
    source: 'Detection Strategy Schema (SIMULATED)',
    tier: 'Specialist',
    attck: ['TA0005', 'T1070'],
    artifact: `strategy: DETxxxx  # tool-tampering / indicator removal (verify id per release)
log_sources:
  - data_component: "Process Creation"      # Windows 4688 / Sysmon 1
  - data_component: "Driver Load"           # Sysmon 6
  - data_component: "Service Metadata"      # System 7045 / Security 4697
coverage_note: "Degraded on unmanaged BYOD and legacy Win2016 missing Sysmon 6"`,
    spots: [
      { field: 'Data Components explicit', value: 'Driver Load', tone: 'normal', why: 'Maps rules straight to real underlying sensors (SC-200/DeTTECT clarity).' },
      { field: 'DETxxxx / T1070', value: 'T1070', tone: 'context', why: 'Strategy-id pattern (DETxxxx/ANxxxx) — verify concrete ids in the current ATT&CK release.' },
      { field: 'Degraded on BYOD/Win2016', value: 'missing Sysmon 6', tone: 'signal', why: 'Names exact unsupported asset cohorts honestly.' },
      { field: 'Service Metadata', value: '7045 / Security 4697', tone: 'pivot', why: 'Cross-checks two independent channels when one auditing flag is missing.' },
    ],
    steps: [
      'Anchor every strategy to explicit Data Component v2.0 log sources.',
      'Validate whether every target OS actually emits that component.',
      'Pair at least 2 complementary analytics per high-risk strategy.',
      'Update DeTTECT YAML immediately as sensors expand.',
    ],
    baseline: 'Strategy coverage tracks real telemetry emission, not hopeful wish lists.',
    pivotQuery: { dialect: 'KQL', label: 'Check which servers emit Sysmon Event 6', query: 'Event | where EventLog == "Microsoft-Windows-Sysmon/Operational" and EventID == 6 | summarize dcount(Computer)' },
    trap: { myth: 'Marking DETxxxx complete covers servers lacking Sysmon 6.', reality: 'Coverage applies strictly to assets emitting the required data components.' },
    takeaway: 'Tie strategies explicitly to verified Data Components and name uncovered OS cohorts.',
    tryView: { view: 'frameworks', label: 'Check Data Component Coverage' },
  },
  'detu-02': {
    title: 'Authoring detections for quishing & LLM-crafted lures',
    format: 'kql',
    source: 'Defender XDR Anti-Quishing Rule (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1566.002'],
    artifact: `// Flag inline/attached images paired with MFA/QR urgency + 0 body URLs
EmailEvents
| where Timestamp > ago(24h) and UrlCount == 0 and AttachmentCount > 0
| where Subject has_any ("MFA","QR","2FA","re-enroll","password expires")
| join kind=inner (EmailAttachmentInfo | where FileType in ("png","jpg","pdf")) on NetworkMessageId`,
    spots: [
      { field: 'UrlCount == 0 + image', value: 'UrlCount == 0', tone: 'signal', why: 'Classic quishing evasion: hides URL inside PNG/PDF so link scanners report 0 URLs!' },
      { field: 'MFA/QR/2FA subject', value: 're-enroll', tone: 'context', why: 'High-signal pretext driving mobile phone QR scanning.' },
      { field: 'EmailAttachmentInfo join', value: 'png","jpg","pdf', tone: 'normal', why: 'Joins on NetworkMessageId to isolate exact image-bearing mail.' },
      { field: 'Follow-on mobile Entra', value: 'NetworkMessageId', tone: 'pivot', why: 'Pair mail rule with Entra ID impossible-travel/new-ASN follow-up checks.' },
    ],
    steps: [
      'Stop relying on grammar/typo heuristics — LLMs write spotless lures!',
      'Catch quishing via 0-URL image/PDF lures paired with identity-urgency pretexts.',
      'Feed decoded QR URLs into proxy/DNS blocks and tenant-wide mail purge.',
      'Pair with FIDO2 phishing-resistant MFA so even scanned lures cannot steal sessions.',
    ],
    baseline: 'Legitimate MFA renewal reminders link directly to managed portals, never attached QR PNGs.',
    pivotQuery: { dialect: 'SPL', label: 'SPL twin catching image-only MFA lure emails', query: 'index=email url_count=0 attachment_ext IN ("png","jpg","pdf") (subject="*MFA*" OR subject="*QR*" OR subject="*2FA*")' },
    trap: { myth: 'Scanning links in email body stops all phishing campaigns.', reality: 'Quishing buries URLs inside images and ClickFix hands commands to the clipboard — layer behavior rules!' },
    takeaway: 'Detect AI-era phishing on delivery mechanics (image-only QR, domain age, auth), never grammar typos.',
    tryView: { view: 'mail', label: 'Test Quishing Rules' },
  },
}
