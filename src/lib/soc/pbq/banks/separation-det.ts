// ============================================================
// PBQ separation bank — det / Detection Lifecycle (ids 13-24).
// Server-only rubrics. Type order is shifted by one against the
// original bank so each mode half (even/odd slots) holds all 12
// interaction types once the 24-item pool splits disjointly.
// Every item is a self-contained scenario: no fact needed to
// answer one item lives in another item (or the other half).
// All evidence is synthetic training data authored for this exam.
// ============================================================
import type { PbqBank } from '../types'

export const DET_PBQ_SEPARATION: PbqBank = [
  // 13 — order-steps: detection-as-code lifecycle
  {
    id: 'det-pbq-13',
    type: 'order-steps',
    topic: 'Detection Lifecycle Craft',
    points: 15,
    stem: 'You are shipping a new detection for credential dumping. Order the detection-as-code lifecycle from idea to monitored production rule.',
    exhibit: {
      scenario: 'Rules live in Git, deploy via CI to the SIEM, and page the SOC when they fire.',
      artifacts: [
        {
          label: 'Team standard (synthetic training data)',
          kind: 'other',
          content: 'No rule reaches production without: a mapped technique, positive/negative test events, a measured false-positive rate on historical data, and a named owner.',
        },
      ],
    },
    steps: [
      { id: 'backtest-30-90', text: 'Backtest on 30-90 days of historical data; measure fire rate and inspect every would-be alert' },
      { id: 'map-technique-att', text: 'Map the technique (ATT&CK) and confirm the telemetry fields exist and are populated' },
      { id: 'monitor-production-fire', text: 'Monitor in production: fire-rate bands, synthetic test events, owner review on a cadence' },
      { id: 'write-rule-logic', text: 'Write the rule logic with test events: true-positive, benign-twin and edge cases' },
      { id: 'deploy-through-ci', text: 'Deploy through CI with version, changelog and rollback path; announce to the SOC' },
      { id: 'research-how-technique', text: 'Research how the technique appears in your data vs how admin tools mimic it' },
      { id: 'tune-exclusions-narrowly', text: 'Tune exclusions narrowly (signer + path + parent), re-backtest, document residual blind spots' },
    ],
    explain: 'Technique + telemetry first, behaviour research, rule + tests, historical backtest, narrow tuning with re-test, CI deployment, then production health monitoring. Deploying before backtesting pages the SOC with unmeasured noise; exclusions broader than signer+path+parent become attacker-shaped holes.',
    rubric: { order: ['map-technique-att', 'research-how-technique', 'write-rule-logic', 'backtest-30-90', 'tune-exclusions-narrowly', 'deploy-through-ci', 'monitor-production-fire'] },
  },

  // 14 — ioc-extract: Sigma sample events
  {
    id: 'det-pbq-14',
    type: 'ioc-extract',
    topic: 'Detection Lifecycle Craft',
    points: 15,
    stem: 'A Sigma rule under development matched these sample events. Extract the malicious sample\'s indicators; the other two are the benign twins your exclusions must spare.',
    exhibit: {
      scenario: 'Rule draft: process creation where Image endswith \\rundll32.exe. Three test events:',
      artifacts: [
        {
          label: 'Sample events (synthetic training data)',
          kind: 'sysmon',
          content: [
            'EV1 Image=C:\\Windows\\System32\\rundll32.exe Parent=svchost.exe Cmd="rundll32.exe shell32.dll,Control_RunDLL" Signer=Microsoft',
            'EV2 Image=C:\\Windows\\System32\\rundll32.exe Parent=OUTLOOK.EXE Cmd="rundll32.exe C:\\Users\\h.tanaka\\AppData\\Roaming\\msupdate.dll,Start" Signer=Microsoft (DLL unsigned)',
            'EV3 Image=C:\\Windows\\System32\\rundll32.exe Parent=explorer.exe Cmd="rundll32.exe C:\\Program Files\\HRPlugin\\hrplugin.dll,Open" DLL signer=HR Vendor Ltd',
            'msupdate.dll SHA-256: ec5c7486f32543362672a4e303e25616e9815ef78a5f03c7743afb057763e8fc',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'parent', label: 'Parent process in the malicious sample (file name)' },
      { key: 'dll', label: 'Unsigned DLL loaded in the malicious sample' },
      { key: 'hash', label: 'SHA-256 of that DLL' },
      { key: 'path', label: 'Directory the DLL was loaded from (full path as shown, without file name)' },
    ],
    explain: 'EV2 is the malicious sample: Outlook spawning rundll32 to load unsigned msupdate.dll from AppData\\Roaming. EV1 (svchost, Microsoft DLL) and EV3 (signed HR plugin from Program Files) are benign twins — exclusions keyed on parent + DLL path/signer spare them without opening a hole for the EV2 shape.',
    rubric: {
      fields: {
        parent: ['OUTLOOK.EXE', 'outlook.exe', 'OUTLOOK'],
        dll: ['msupdate.dll'],
        hash: ['ec5c7486f32543362672a4e303e25616e9815ef78a5f03c7743afb057763e8fc'],
        path: ['C:\\Users\\h.tanaka\\AppData\\Roaming'],
      },
    },
  },

  // 15 — email-headers: which header should the detection key on
  {
    id: 'det-pbq-15',
    type: 'email-headers',
    topic: 'Detection Lifecycle Craft',
    points: 15,
    stem: 'You are building a phishing detection from gateway logs. Read this delivered phish and fill the fields — including the field your rule should key on.',
    exhibit: {
      scenario: 'Delivered to 40 staff. Display name spoofs the CEO; the domain is a lookalike registered yesterday.',
      artifacts: [
        {
          label: 'Gateway log + headers (synthetic training data)',
          kind: 'email',
          content: [
            'From: "CEO Office" <ceo@corp-executive.example>',
            'Reply-To: ceo@corp-executive.example',
            'Authentication-Results: mx.corp.example; spf=pass (198.51.100.31 authorised for corp-executive.example); dkim=pass header.d=corp-executive.example; dmarc=pass (aligned for corp-executive.example)',
            'Gateway fields available: sender_domain, sender_domain_age_days=1, display_name, recipient_count=40, auth_results',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'spf', label: 'SPF verdict (pass / fail / none)' },
      { key: 'dkim', label: 'DKIM verdict (pass / fail / none)' },
      { key: 'dmarc', label: 'DMARC verdict (pass / fail / none)' },
      { key: 'domain', label: 'Sender domain' },
      { key: 'signal', label: 'Gateway field that actually separates this phish (sender_domain_age_days / auth_results / display_name)' },
    ],
    explain: 'SPF/DKIM/DMARC all pass for the attacker\'s own lookalike domain, so an auth-failure rule never fires. The separating signal is sender_domain_age_days=1 combined with executive display name and bulk recipients. Detections keyed only on authentication verdicts miss every registered-lookalike campaign.',
    rubric: {
      fields: {
        spf: ['pass'],
        dkim: ['pass'],
        dmarc: ['pass'],
        domain: ['corp-executive.example'],
        signal: ['sender_domain_age_days'],
      },
    },
  },

  // 16 — siem-query: measuring rule precision before deploy
  {
    id: 'det-pbq-16',
    type: 'siem-query',
    topic: 'Detection Lifecycle Craft',
    points: 15,
    stem: 'Complete the backtest query that estimates a draft rule\'s daily alert volume and precision before it pages anyone.',
    exhibit: {
      scenario: 'Draft rule matched events are in index=detection_backtest with fields rule_name, verdict (tp/fp/benign, analyst-labelled sample), _time.',
      artifacts: [
        {
          label: 'Draft SPL (synthetic training data)',
          kind: 'query',
          content: 'index=detection_backtest earliest=-30d rule_name="cred_dump_v2" | bin _time span=1d | stats count as alerts, sum(eval(verdict="tp")) as tp by _time | eval precision = tp / ___ | stats avg(alerts) as avg_daily, avg(precision) as avg_precision',
        },
      ],
    },
    picks: [
      {
        key: 'p1', label: 'Denominator for precision',
        options: [
          { id: 'a', label: 'alerts'  },
          { id: 'b', label: 'tp'  },
          { id: 'c', label: '30'  },
          { id: 'd', label: 'count'  },
        ],
      },
      {
        key: 'p2', label: 'Backtest shows 220 alerts/day at 4% precision. Decision?',
        options: [
          { id: 'a', label: 'Do not deploy as paging; tune exclusions and re-backtest, or ship as hunt-only'  },
          { id: 'b', label: 'Deploy at critical severity so it is not ignored'  },
          { id: 'c', label: 'Delete the rule; credential dumping is undetectable'  },
          { id: 'd', label: 'Deploy; the SOC can triage faster'  },
        ],
      },
      {
        key: 'p3', label: 'Why label a sample tp/fp/benign instead of counting raw matches?',
        options: [
          { id: 'a', label: 'Labels make the query faster'  },
          { id: 'b', label: 'Precision is only needed after deployment'  },
          { id: 'c', label: 'Raw volume without precision cannot tell signal from noise'  },
          { id: 'd', label: 'Splunk requires a verdict field'  },
        ],
      },
      {
        key: 'p4', label: 'Exclusion you would try first for the FP bulk (SCCM parent)',
        options: [
          { id: 'a', label: 'Exclude night-time hours'  },
          { id: 'b', label: 'Exclude ParentImage=SCCMClient.exe AND signer=Microsoft AND deployment window'  },
          { id: 'c', label: 'Exclude the whole server VLAN'  },
          { id: 'd', label: 'Exclude rundll32.exe entirely'  },
        ],
      },
    ],
    explain: 'Precision = tp/alerts. 220/day at 4% precision is a paging denial-of-service — tune or ship hunt-only. Labelled samples turn volume into a quality measure, and exclusions stay narrow (parent + signer + window) so the attacker shape still fires.',
    rubric: { picks: { p1: 'a', p2: 'a', p3: 'c', p4: 'b' } },
  },

  // 17 — packet-read: IDS alert packet facts
  {
    id: 'det-pbq-17',
    type: 'packet-read',
    topic: 'Detection Lifecycle Craft',
    points: 15,
    stem: 'An IDS rule fired on this packet. Extract the facts you need to judge whether the rule matched an exploit or a string.',
    exhibit: {
      scenario: 'Rule sid:2024001 "ET EXPLOIT SMB remote code execution attempt", severity high.',
      artifacts: [
        {
          label: 'Alert packet summary (synthetic training data)',
          kind: 'pcap',
          content: [
            'src=10.24.6.41 (WS-ENG-41) dst=10.24.2.30 (SRV-FILE-03) dport=445 proto=tcp',
            'SMB2 negotiate request; filename in tree connect: "quarterly-exploit-review.docx"',
            'Rule content match: "exploit" at offset in filename field; no SMB1, no trans2, no shellcode pattern',
            'Session: authenticated user h.tanaka, normal file-share access, 3rd such alert this week',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'sid', label: 'Rule signature ID that fired (number)' },
      { key: 'dst', label: 'Destination IP' },
      { key: 'port', label: 'Destination port' },
      { key: 'verdict', label: 'Judgement (true-positive / false-positive / benign)' },
    ],
    explain: 'sid 2024001 matched the word "exploit" inside a document filename over normal authenticated SMB2 to SRV-FILE-03:445 — a false positive caused by an unanchored content match. The fix is buffer/offset anchoring to the exploit structure, not suppressing the host. Three repeats a week is the tuning queue telling you the same thing.',
    rubric: {
      fields: {
        sid: ['2024001'],
        dst: ['10.24.2.30'],
        port: ['445'],
        verdict: ['false-positive', 'false positive', 'fp'],
      },
    },
  },

  // 18 — timeline-build: rule regression incident
  {
    id: 'det-pbq-18',
    type: 'timeline-build',
    topic: 'Detection Lifecycle Craft',
    points: 15,
    stem: 'A detection change caused a noisy weekend. Reconstruct the change timeline from the pipeline records.',
    exhibit: {
      scenario: 'Rule cred_dump_v2, detection-as-code pipeline. All times UTC.',
      artifacts: [
        {
          label: 'Pipeline + SOC records (synthetic training data)',
          kind: 'other',
          content: [
            'Fri 16:40  PR merged: exclusion narrowed from ParentImage!=SCCM to signer check (typo: signer field name wrong)',
            'Fri 17:05  CI deploy to production; smoke test passed (synthetic TP event fired)',
            'Fri 18:20  Alert volume 40x baseline; SOC starts bulk-closing as FP',
            'Sat 09:15  On-call detection engineer paged after SOC escalation; root cause found',
            'Sat 10:02  Rollback to previous rule version; volume returns to baseline',
            'Mon 11:00  Post-incident review: add fire-rate canary + field-name contract test to CI',
          ].join('\n'),
        },
      ],
    },
    steps: [
      { id: 'detection-engineer-paged', text: 'The detection engineer is paged and finds the field-name typo' },
      { id: 'tuning-pr-wrong', text: 'A tuning PR with a wrong signer field name is merged' },
      { id: 'review-adds-fire', text: 'The review adds a fire-rate canary and contract test to CI' },
      { id: 'alert-volume-hits', text: 'Alert volume hits 40x baseline and the SOC bulk-closes' },
      { id: 'rule-rolled-back', text: 'The rule is rolled back and volume normalises' },
      { id: 'ci-deploys-rule', text: 'CI deploys the rule; the synthetic TP smoke test passes' },
    ],
    explain: 'Merge Fri 16:40 -> deploy 17:05 (smoke test only proved TP still fires, not FP volume) -> 40x flood 18:20 -> engineer paged Sat 09:15 -> rollback 10:02 -> review Mon. The lesson: TP smoke tests without fire-rate canaries ship noise confidently.',
    rubric: { order: ['tuning-pr-wrong', 'ci-deploys-rule', 'alert-volume-hits', 'detection-engineer-paged', 'rule-rolled-back', 'review-adds-fire'] },
  },

  // 19 — severity-assign: detection gaps
  {
    id: 'det-pbq-19',
    type: 'severity-assign',
    topic: 'Detection Lifecycle Craft',
    points: 15,
    stem: 'Assign severity and handling for these detection-engineering findings. A silent gap on a used technique outranks a noisy rule.',
    rows: [
      { id: 'new-rule-firing', label: 'New rule firing 220/day at 4% precision in backtest, not yet deployed', detail: 'Still in the tuning queue; nobody is being paged.' },
      { id: 'sysmon-forwarding-broken', label: 'Sysmon forwarding broken on 40% of servers for 90 days', detail: 'Multiple rules blind on those hosts; cause is a GPO error.' },
      { id: 'rule-owner-left', label: 'Rule owner left the company; rule fires normally, tests pass', detail: 'Ownership transfer ticket exists, due this month.' },
      { id: 'phishing-detection-keys', label: 'Phishing detection keys only on SPF/DKIM/DMARC failure', detail: 'Lookalike-domain campaigns pass all three and sail through.' },
      { id: 'lsass-access-rule', label: 'LSASS-access rule disabled in production for 3 months, found by audit', detail: 'Technique used in last year\'s incident; no compensating detection.' },
    ],
    explain: 'A disabled LSASS rule and 40% Sysmon blindness are high/escalate coverage incidents needing hunt-backs. The lookalike-blind phishing rule is high/escalate — it misses the dominant campaign shape. The undeployed noisy rule is medium/monitor in tuning (the process working). Owner transfer with passing tests is low/monitor.',
    rubric: {
      severity: {
        'lsass-access-rule': { sev: 'high', act: 'escalate' },
        'new-rule-firing': { sev: 'medium', act: 'monitor' },
        'sysmon-forwarding-broken': { sev: 'high', act: 'escalate' },
        'rule-owner-left': { sev: 'low', act: 'monitor' },
        'phishing-detection-keys': { sev: 'high', act: 'escalate' },
      },
    },
  },

  // 20 — contain-decide: noisy critical rule flooding the SOC
  {
    id: 'det-pbq-20',
    type: 'contain-decide',
    topic: 'Detection Lifecycle Craft',
    points: 15,
    stem: 'A tuning typo made cred_dump_v2 fire 40x baseline on a Friday evening; real alerts are drowning. Choose the containment set for tonight.',
    exhibit: {
      scenario: 'Root cause suspected: signer field-name typo in the exclusion. Previous rule version is in Git. One genuine credential-dumping alert may be inside the flood.',
      artifacts: [
        {
          label: 'Situation (synthetic training data)',
          kind: 'other',
          content: 'Volume 40x, precision collapsed. SOC bulk-closing. Rollback takes 10 minutes via CI. The technique is one intruders in this sector actively use.',
        },
      ],
    },
    rows: [{ id: 'actions', label: 'Tonight\'s containment set' }],
    choices: [
      { id: 'tell-soc-keep', text: 'Tell the SOC to keep bulk-closing; volume will settle' },
      { id: 'fix-typo-directly', text: 'Fix the typo directly in the SIEM console without Git/CI' },
      { id: 'hunt-back-flood', text: 'Hunt back over the flood window once the fixed rule is live' },
      { id: 'roll-back-previous', text: 'Roll back to the previous known-good rule version via CI' },
      { id: 'disable-rule-entirely', text: 'Disable the rule entirely until Monday' },
      { id: 'search-flood-window', text: 'Search the flood window for the genuine shape (unsigned, rare parent) before bulk-closing' },
      { id: 'add-fire-rate', text: 'Add a fire-rate canary alert so the next regression pages detection engineering, not the SOC' },
    ],
    explain: 'Roll back to known-good, mine the flood for the genuine shape before closing, hunt back after the fix, and add a canary. Disabling entirely blinds you to an actively used technique all weekend; console edits bypass version control and will be overwritten; "keep bulk-closing" is how the real alert dies.',
    rubric: { contain: { actions: ['roll-back-previous', 'search-flood-window', 'add-fire-rate', 'hunt-back-flood'] } },
  },

  // 21 — rule-match: Sigma selection/filter/condition
  {
    id: 'det-pbq-21',
    type: 'rule-match',
    topic: 'Detection Lifecycle Craft',
    points: 15,
    stem: 'Sigma rule: selection: Image|endswith: \\rundll32.exe AND CommandLine|contains: AppData; filter: ParentImage|endswith: \\SCCMClient.exe; condition: selection and not filter. Which events fire?',
    events: [
      { id: 'regsvr32-exe-c', text: 'regsvr32.exe C:\\Users\\h.tanaka\\AppData\\Local\\Temp\\x.dll parent cmd.exe' },
      { id: 'rundll32-exe-appdata', text: 'rundll32.exe %APPDATA%\\Roaming\\helper.dll,Start parent WINWORD.EXE' },
      { id: 'rundll32-exe-c-4', text: 'RUNDLL32.EXE C:\\Users\\a.kowalski\\appdata\\roaming\\sync.dll,Start parent explorer.exe' },
      { id: 'rundll32-exe-c', text: 'rundll32.exe C:\\Users\\h.tanaka\\AppData\\Roaming\\msupdate.dll,Start parent OUTLOOK.EXE' },
      { id: 'rundll32-exe-c-2', text: 'rundll32.exe C:\\Users\\Public\\AppData\\update.dll,Start parent SCCMClient.exe' },
      { id: 'rundll32-exe-c-3', text: 'rundll32.exe C:\\Program Files\\HRPlugin\\hrplugin.dll,Open parent explorer.exe' },
    ],
    explain: 'rundll32-exe-c and rundll32-exe-c-4 fire: rundll32 + AppData in the command line, non-SCCM parent (Sigma string matching is case-insensitive, so w6\'s uppercase still matches). rundll32-exe-c-2 is filtered by the SCCM parent, rundll32-exe-c-3 has no AppData, regsvr32-exe-c is regsvr32 (wrong Image), and rundll32-exe-appdata uses %APPDATA% which does not contain the literal "AppData" — an evasion gap to close with an additional selection.',
    rubric: { matching: ['rundll32-exe-c', 'rundll32-exe-c-4'] },
  },

  // 22 — config-hardening: logging and rule config
  {
    id: 'det-pbq-22',
    type: 'config-hardening',
    topic: 'Detection Lifecycle Craft',
    points: 15,
    stem: 'Each decision describes a way detection quietly fails. Choose the configuration change that fixes that specific weakness.',
    picks: [
      {
        key: 'h1', label: 'Weakness: process command lines missing, so LOLBin rules cannot see arguments',
        options: [
          { id: 'a', label: 'Lower the LOLBin rule threshold to fire on image name alone'  },
          { id: 'b', label: 'Enable Sysmon process-create with command line (or 4688 + command-line auditing), forwarded centrally'  },
          { id: 'c', label: 'Increase SIEM storage so more firewall logs fit'  },
        ],
      },
      {
        key: 'h2', label: 'Weakness: rules silently die when a log source stops forwarding',
        options: [
          { id: 'a', label: 'Source-health monitoring: expected volume bands per source, alert on silence'  },
          { id: 'b', label: 'Review log sources annually'  },
          { id: 'c', label: 'Duplicate every rule on a second SIEM'  },
        ],
      },
      {
        key: 'h3', label: 'Weakness: exclusions are broad (whole VLAN) and attacker-shaped',
        options: [
          { id: 'a', label: 'Remove all exclusions and accept the noise'  },
          { id: 'b', label: 'Hide exclusions from the SOC so they trust alerts more'  },
          { id: 'c', label: 'Narrow exclusions to signer + path + parent, with expiry dates and owner review'  },
        ],
      },
      {
        key: 'h4', label: 'Weakness: nobody knows if a rule still detects the technique after tuning',
        options: [
          { id: 'a', label: 'Check the rule fires at least once a month'  },
          { id: 'b', label: 'Atomic/purple-team test events in CI on every rule change, TP and benign-twin'  },
          { id: 'c', label: 'Ask the rule author to confirm verbally'  },
        ],
      },
    ],
    explain: 'Command-line telemetry is the substrate LOLBin detection needs; source-health bands catch silent forwarding death; narrow expiring exclusions close attacker-shaped holes without drowning the SOC; CI test events prove the rule still detects after every tune. Firing monthly proves volume, not detection.',
    rubric: { picks: { h1: 'b', h2: 'a', h3: 'c', h4: 'b' } },
  },

  // 23 — report-fields: detection coverage report
  {
    id: 'det-pbq-23',
    type: 'report-fields',
    topic: 'Detection Lifecycle Craft',
    points: 15,
    stem: 'Leadership review tomorrow: turn the coverage data into three fields — state, biggest gaps with risk, and owned next actions.',
    exhibit: {
      scenario: 'Quarterly coverage review. Data from rule inventory, backtests and purple-team results.',
      artifacts: [
        {
          label: 'Coverage data (synthetic training data)',
          kind: 'other',
          content: 'ATT&CK coverage: 142/201 techniques with a tested detection (71%). Purple team: 18/24 emulated techniques detected; misses clustered in cloud identity (consent grants, token replay). LSASS rule was disabled 3 months (found by audit, now restored + canary). Sysmon forwarding gap on 40% of servers remediated to 4%. Phishing rule rewritten to key on domain age after lookalike campaigns bypassed auth checks.',
        },
      ],
    },
    report: [
      { key: 'summary', label: 'Coverage state in one or two sentences' },
      { key: 'impact', label: 'Biggest gaps and their risk' },
      { key: 'next', label: 'Next actions and owner' },
    ],
    explain: 'The report quantifies coverage (142/201, 71%) and purple-team proof (18/24), names the cloud-identity miss cluster and the disabled-rule lesson, and assigns the identity-detection build plus canary rollout. Percentages without the miss pattern would hide where the next incident comes from.',
    rubric: {
      report: {
        summary: [['142', '71%', 'coverage'], ['purple', '18/24', 'tested']],
        impact: [['cloud identity', 'consent', 'token replay'], ['lsass', 'disabled', 'sysmon', 'gap']],
        next: [['identity', 'consent', 'detection'], ['canary', 'owner', 'remediat', 'forwarding']],
      },
    },
  },

  // 24 — triage-matrix: detection alert triage
  {
    id: 'det-pbq-24',
    type: 'triage-matrix',
    topic: 'Detection Lifecycle Craft',
    points: 15,
    stem: 'Classify each detection alert and mark escalation. You are the detection engineer reviewing what your rules produced.',
    exhibit: {
      scenario: 'This week\'s rule output with analyst verdicts attached.',
      artifacts: [
        {
          label: 'Alerts + verdicts (synthetic training data)',
          kind: 'other',
          content: [
            'D-1 cred_dump_v2: unsigned process reads LSASS on SRV-APP-02, rare parent, no change record.',
            'D-2 cred_dump_v2: SCCM deployment reads LSASS-adjacent API during patch window, signer Microsoft, 300 hosts identical.',
            'D-3 SMB exploit rule: matched "exploit" in a document filename over authenticated SMB2.',
            'D-4 New-domain beacon rule: WS-DEV-19 to 3-day-old domain, jittered 300s, owner cannot explain.',
            'D-5 LOLBin rule: InstallUtil inside CI builds, signed inputs, change record matches, 40 hosts.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'd-2-sccm', label: 'D-2 SCCM patch-window activity, 300 identical hosts' },
      { id: 'd-3-exploit', label: 'D-3 exploit string inside a document filename' },
      { id: 'd-4-jittered', label: 'D-4 jittered beacon to a 3-day-old domain, unexplained' },
      { id: 'd-5-installutil', label: 'D-5 InstallUtil inside CI builds with change record' },
      { id: 'd-1-unsigned', label: 'D-1 unsigned LSASS access, rare parent, no change record' },
    ],
    explain: 'D-1 and D-4 are true positives to escalate. D-2 and D-5 are benign expected activity your exclusions should absorb (narrowly). D-3 is a false positive from an unanchored content match — fix the rule buffer, do not suppress the host.',
    rubric: {
      triage: {
        'd-1-unsigned': { cls: 'tp', escalate: true },
        'd-2-sccm': { cls: 'benign', escalate: false },
        'd-3-exploit': { cls: 'fp', escalate: false },
        'd-4-jittered': { cls: 'tp', escalate: true },
        'd-5-installutil': { cls: 'benign', escalate: false },
      },
    },
  },
]
