// ============================================================
// CyberRange SOC — v53 investigation case library
//
// The hands-on half of every certification exam. Each question
// carries a caseFile: the alert/incident an analyst is handed
// plus synthetic evidence artifacts (logs, headers, timelines),
// then asks for the analyst call a real L1/L2/L3 must make.
//
// Same delivery contract as the rest of the exam: served via
// /api/soc/academy/exam (case files hold no answers — safe to
// ship), graded exclusively server-side after submission, and
// run through balanceExam with the knowledge questions so the
// answer key stays spread across A/B/C/D.
//
// ALL artifact content is synthetic training data written for
// these cases — hostnames use RFC-5737 documentation space or
// .example / .invalid domains so nothing here reads as a real
// capture.
// ============================================================
import type { ExamQuestion } from './academy-types'

// ---------------- L1 · SOC Foundations (10 cases) ----------------

export const INV_EASY: ExamQuestion[] = [
  {
    topic: 'Investigation — Phishing Analysis',
    q: 'You are handed the header block below from a reported payroll phish. Which single observation is the strongest proof this message was NOT sent by Northwind’s real payroll system?',
    options: [
      'spf=fail, dmarc=fail, and Return-Path domain evetell-shipping.com unrelated to the From header domain',
      'Display name reads "Northwind Payroll" while the From address uses northwind-portal.example instead',
      'Message subject line applies time pressure ("action required within 24 hours") to rush the recipient',
      'Message originated from a non-corporate sender IP outside the usual Northwind business-hours window',
    ],
    answer: 0,
    explain: 'The header block shows spf=fail for sending IP 203.0.113.77 unauthorized for evetell-shipping.com, dmarc=fail, and a Return-Path envelope domain completely unrelated to the From domain — protocol and authentication evidence of spoofing. Display-name mismatch alone is weak, urgency is a social-engineering cue, and off-hours delivery is common in automated mail.',
    caseFile: {
      scenario: 'Employee Alice reported an email titled "Payroll action required within 24 hours" asking her to re-enter bank details on a linked portal. She forwarded the ORIGINAL message (.eml). Triage the headers.',
      artifacts: [
        {
          label: 'Email headers — reported message (original .eml, synthetic training data)',
          kind: 'email',
          content: [
            'Received: from mail.evetell-shipping.com (203.0.113.77) by mx.northwind.example',
            'Authentication-Results: mx.northwind.example;',
            '    spf=fail (sender IP is 203.0.113.77) smtp.mailfrom=evetell-shipping.com;',
            '    dkim=none; dmarc=fail (p=none)',
            'From: "Northwind Payroll" <payroll-updates@northwind-portal.example>',
            'Return-Path: <bounce@evetell-shipping.com>',
            'Reply-To: payroll.support@evetell-shipping.com',
            'Subject: Payroll action required within 24 hours',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Phishing Analysis',
    q: 'The same mailbox received the message described in the artifact. What is the correct default verdict for the attachment and why?',
    options: [
      'Likely benign — encrypted ZIP archives are routine for vendor invoices, so release the file after logging',
      'Inconclusive — analysts should extract and open the archive on a local workstation before setting a verdict',
      'Benign true positive — the gateway skipped scanning only due to size limits, not deliberate evasion cues',
      'Malicious by default — body-supplied password bypasses gateway scanning, paired with SPF/DMARC failures',
    ],
    answer: 3,
    explain: 'A password-protected archive whose password is supplied in the email body prevents gateway and sandbox inspection before delivery. Combined with SPF/DMARC failures and an executable .scr payload inside, it is malicious by default. Legitimate encrypted invoices are verified out-of-band, and detonation belongs exclusively in an isolated sandbox.',
    caseFile: {
      scenario: 'A second reported email in the same campaign: subject "Overdue invoice #4471", body reads "Password for the archive: 4471!" and carries invoice_4471.zip (password-protected). The mail gateway shows: attachment analysis = skipped (encrypted archive), no verdict.',
      artifacts: [
        {
          label: 'Email summary — gateway view (synthetic training data)',
          kind: 'email',
          content: [
            'From:      billing@evetell-shipping.com  (SPF fail, DMARC fail)',
            'Subject:   Overdue invoice #4471',
            'Body:      Please find the attached invoice. Password for the archive: 4471!',
            'Attachment: invoice_4471.zip  (encrypted, 1 file inside: invoice.scr)',
            'Gateway:    attachment analysis = SKIPPED (password-protected archive)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Authentication Logs',
    q: 'The auth event sequence below triggered a "multiple failed logons" alert. Classify it and pick the correct immediate action.',
    options: [
      'Password spraying across multiple users — block the external IP only; individual accounts remain unaffected',
      'RDP brute force ending in success — contain source IP, reset jsmith credentials, and scope post-logon actions',
      'Benign credential caching — a user workstation retried stale saved credentials; close after user confirmation',
      'Log-forwarder duplication — identical 4625 records replayed by the agent; escalate to logging engineering',
    ],
    answer: 1,
    explain: '412 failures (4625) for one account from one external IP (198.51.100.23) over 9 minutes followed by a successful LogonType 10 (RDP) event (4624) and net.exe execution (4688) indicates completed brute force. Contain the source IP, disable or reset jsmith, and investigate everything executed under LogonId 0x9A4F1.',
    caseFile: {
      scenario: 'SIEM alert "BRUTE-AUTH: repeated logon failures" on user jsmith. You pull the authentication events for the window.',
      artifacts: [
        {
          label: 'Windows Security events for jsmith — 09:43–09:53 UTC (synthetic training data)',
          kind: 'winevent',
          content: [
            '09:43:11  EventID 4625  LogonType=10  WorkstationName=—  SourceIP=198.51.100.23  Status=0xC000006A (wrong password)',
            '09:43:58  EventID 4625  LogonType=10  SourceIP=198.51.100.23  Status=0xC000006A (wrong password)',
            '... 410 more 4625 events from 198.51.100.23, all LogonType=10 (RDP), all target jsmith ...',
            '09:52:07  EventID 4624  LogonType=10  SourceIP=198.51.100.23  LogonId=0x9A4F1  (SUCCESS)',
            '09:52:09  EventID 4688  NewProcess=C:\\Windows\\System32\\net.exe  CommandLine=net user jsmith /domain',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Authentication Logs',
    q: 'Event 4624 below shows a successful network logon (Logon Type 3) for a service account. Which reading is correct?',
    options: [
      'Interactive console logon — the operator sat directly at the server keyboard and typed the account password',
      'Scheduled-task batch logon — routine automated execution that regularly originates from finance workstations',
      'Network logon (SMB/RPC) — svc-sql using NTLM from finance host WS-4471 deviates sharply from its baseline',
      'Confirmed credential phishing — Type 3 NTLM authentication proves the password leaked via an email lure',
    ],
    answer: 2,
    explain: 'Logon Type 3 indicates a network logon (SMB share, RPC, or service connection). Here svc-sql authenticated via NTLM from finance workstation WS-4471 despite a 30-day baseline of 100% Kerberos from APP-01..03 and SQL-01. Pivot to WS-4471 process creation (4688) and any other Type 3 events using svc-sql.',
    caseFile: {
      scenario: 'During a routine sweep you notice the SQL service account authenticating from an unusual source. Baseline: svc-sql authenticates only between APP-01..03 and SQL-01.',
      artifacts: [
        {
          label: 'Windows Security event 4624 — svc-sql (synthetic training data)',
          kind: 'winevent',
          content: [
            'EventID      4624 (Successful logon)',
            'Account      NORTHWIND\\svc-sql',
            'LogonType    3   (Network — SMB / remote service call)',
            'Workstation  WS-4471        ← a finance user workstation, not an app server',
            'SourceIP     10.44.7.71     ← same subnet as finance users',
            'AuthPackage  NTLM',
            'Time         14:02:31 UTC',
          ].join('\n'),
        },
        {
          label: 'Baseline query result — svc-sql logons, previous 30 days (synthetic)',
          kind: 'query',
          content: [
            'sources in window: APP-01, APP-02, APP-03, SQL-01 (100% of 1,842 logons)',
            'WS-4471 as source: 0 prior logons ever',
            'auth package: Kerberos (100%) — NTLM never observed',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Endpoint Triage',
    q: 'The process-creation events below are from one workstation. What do they establish, and what is the correct next pivot?',
    options: [
      'Macro-payload execution — decode the base64 command and pivot to network and file events after 10:14:03',
      'Authorized Office repair — WINWORD routinely spawns hidden PowerShell commands during document updates',
      'Telemetry ingestion error — Sysmon EID 1 cannot attribute parent-child command chains on user workstations',
      'Unactionable alert — wait for a blocking antivirus signature match before starting any network investigation',
    ],
    answer: 0,
    explain: 'WINWORD.EXE spawning cmd.exe and hidden encoded PowerShell (-nop -w hidden -enc) followed 2 seconds later by an outbound TCP 443 connection (Sysmon EID 3) to 203.0.113.145 is strong macro-payload behavior. Decode the base64 string (encoding, not encryption) and inspect proxy/DNS/file telemetry after 10:14:03 without waiting for AV.',
    caseFile: {
      scenario: 'EDR telemetry from FIN-WS-221, 10:14 UTC. The user opened "Q3_Bonus_Details.docm" received by email 4 minutes earlier.',
      artifacts: [
        {
          label: 'Sysmon Event ID 1 — process creation, FIN-WS-221 (synthetic training data)',
          kind: 'sysmon',
          content: [
            '10:14:01  WINWORD.EXE  →  cmd.exe   Parent: WINWORD.EXE  User: NORTHWIND\\alice',
            '          CommandLine: cmd.exe /c powershell -nop -w hidden -enc SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoA...',
            '10:14:02  cmd.exe     →  powershell.exe   Parent: cmd.exe',
            '          CommandLine: powershell -nop -w hidden -enc SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoA...',
            '10:14:03  powershell.exe → (network connect logged by EID 3)  DestIp=203.0.113.145:443',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Endpoint Triage',
    q: 'The event below fired a "new service installed" alert. Classify it and choose the correct action.',
    options: [
      'False positive — built-in Defender updates routinely register auto-start services inside user Temp paths',
      'Benign true positive — the user context shows interactive execution, so verify verbally and close the case',
      'Low-severity hygiene — LocalSystem services in Temp directories only pose risk when installed on servers',
      'Suspected persistence — disguised name and Temp path binary warrant escalating path/hash and host isolation',
    ],
    answer: 3,
    explain: 'Event 7045 (in the Windows System log) shows a service impersonating Windows Defender (WinDefendUpdSvc) pointing to an unsigned binary (wdupd.exe) written by powershell.exe into a user-writable Temp directory, running auto-start as LocalSystem. Escalate with the path and SHA-256 hash and recommend isolating FIN-WS-221.',
    caseFile: {
      scenario: 'Alert "SERVICE-INSTALL: new service registered" on FIN-WS-221 (the same host as the macro alert, 3 minutes later).',
      artifacts: [
        {
          label: 'Windows System event 7045 — service installed (synthetic training data)',
          kind: 'winevent',
          content: [
            'EventID      7045  (A service was installed in the system)',
            'ServiceName  WinDefendUpdSvc',
            'DisplayName  Windows Defender Update Service',
            'BinaryPath   C:\\Users\\alice\\AppData\\Local\\Temp\\wdupd.exe -s -q',
            'StartMode    auto',
            'Account      LocalSystem',
            'User         NORTHWIND\\alice',
          ].join('\n'),
        },
        {
          label: 'EDR file telemetry — wdupd.exe (synthetic)',
          kind: 'edr',
          content: [
            'file: C:\\Users\\alice\\AppData\\Local\\Temp\\wdupd.exe',
            'sha256: 4b1f9e2a... (unsigned, first seen today 10:15, never seen in env before)',
            'writer: powershell.exe (the encoded-command process)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Network Beaconing',
    q: 'Four hosts’ proxy activity is summarized below. Which host shows the C2 beacon pattern, and what makes it different from the others?',
    options: [
      'HOST-CORP-11 — highest total request count over 24 hours across business and cloud productivity endpoints',
      'HOST-FIN-07 — steady 60s POSTs around the clock to a 3-day-old domain hosted on an external provider ASN',
      'HOST-IT-09 — elevated outbound volume directed toward Microsoft update infrastructure during business hours',
      'Inconclusive — C2 beaconing can only be established with decrypted full packet capture from network taps',
    ],
    answer: 1,
    explain: 'Beaconing is identified by regularity, not volume. HOST-FIN-07 sends fixed 2.0–2.1 KB POST requests every 60s ±6s continuously (including 02:00–05:00) to cdn-metrics-serve.com, registered 3 days ago on hosting ASN AS14061. Other hosts show bursty, daytime traffic to established vendors.',
    caseFile: {
      scenario: 'You are sweeping the proxy log for C2 candidates. The table below summarizes outbound HTTPS request patterns per host over the last 24 hours.',
      artifacts: [
        {
          label: 'Proxy log summary — 24h, per host (synthetic training data)',
          kind: 'proxy',
          content: [
            'HOST-CORP-11  3,841 reqs  214 domains  office365.com, sharepoint.com, cdn.office.net  — bursty 09:00–18:00',
            'HOST-FIN-07     1,439 reqs   3 domains  office365.com (daytime), cdn-metrics-serve.com',
            '                → cdn-metrics-serve.com: 1,439 POSTs, interval 60s ±6s, size 2.0–2.1 KB each,',
            '                  continuous 24h incl. 02:00–05:00. Domain registered 3 days ago, AS14061 (hosting).',
            'HOST-IT-09      2,105 reqs  187 domains  microsoft.com, windowsupdate.com — bursty daytime',
            'HOST-MKT-03     1,201 reqs  302 domains  mixed social/media CDNs — bursty daytime',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Network Beaconing',
    q: 'The DNS log excerpt below shows one workstation’s queries. What is this pattern?',
    options: [
      'Misconfigured printer driver repeatedly polling local discovery zones for updated network driver packages',
      'Normal CDN geographic load balancing shifting clients between rotating edge hostnames every thirty seconds',
      'DNS tunneling — unique high-entropy subdomains and TXT queries to one newly registered authoritative zone',
      'Standard DNS-over-HTTPS resolution routing encrypted browser lookups through a third-party stub resolver',
    ],
    answer: 2,
    explain: 'Long, unique, high-entropy subdomain labels queried via A and TXT records under a single newly registered authoritative zone (evetell-cdn.example) indicate DNS tunneling for C2 or exfiltration. Confirm the owning process on HOST-FIN-07 and block the zone while inspecting TXT response sizes.',
    caseFile: {
      scenario: 'DNS log sweep flags HOST-FIN-07 (the same host from the beacon sweep). You pull its raw DNS queries for 10 minutes.',
      artifacts: [
        {
          label: 'DNS query log — HOST-FIN-07, 14:02–14:12 UTC (synthetic training data)',
          kind: 'dns',
          content: [
            '14:02:11  A?    q7xk2m9fj3d0k1la.tunnel.evetell-cdn.example  → 203.0.113.145',
            '14:02:41  TXT?  z8xw4n2c7v1b5m3q.tunnel.evetell-cdn.example  → 203.0.113.145',
            '14:03:11  A?    p2l9s6d4h8g3j5kt.tunnel.evetell-cdn.example  → 203.0.113.145',
            '... 17 further queries, every 30s, all unique high-entropy labels, all under tunnel.evetell-cdn.example',
            'authoritative NS for evetell-cdn.example: ns1.evetell-infra.invalid (registered 3 days ago)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Triage Decisions & Escalation',
    q: 'The malware alert below comes from the vulnerability-scanning appliance. Classify it correctly.',
    options: [
      'Benign true positive — authorized scanner ran as scheduled; document tool, owner, and path for tuning',
      'False positive — no test payload was actually written to disk because the scanner simulates file telemetry',
      'True positive — recurring Tuesday detections indicate scheduled malware persistence requiring host isolation',
      'Duplicate alert — silently close the ticket because identical alerts already fired during previous weeks',
    ],
    answer: 0,
    explain: 'The payload genuinely executed on disk, so it is not a false positive; because it is an authorized, signed scanner (vulnscan-engine.exe) operating on SCAN-01 inside the scheduled Tuesday 02:00 window, it is a benign true positive (BTP). Record tool, owner, and path so detection engineering can build a scoped exclusion.',
    caseFile: {
      scenario: 'Alert "MALWARE-EXEC: exploit payload written and executed" on SCAN-01, the vulnerability-scanning appliance, firing for the 4th consecutive Tuesday at 02:00.',
      artifacts: [
        {
          label: 'Alert context — SCAN-01 (synthetic training data)',
          kind: 'edr',
          content: [
            'detection: EICAR-style test payload + exploit simulation files',
            'process:   vulnscan-engine.exe (signed, vendor: Northwind Security Ops)',
            'path:      D:\\vulnscan\\payloads\\eicar_test.com',
            'schedule:  Tuesdays 02:00 — matches the documented scan window',
            'owner:     Vulnerability Management team (CMDB: SCAN-01 = scanner appliance)',
            'history:   same alert every Tuesday since the scanner was onboarded',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Triage Decisions & Escalation',
    q: 'Review the escalation note below. Which REQUIRED element of a complete escalation package is missing?',
    options: [
      'Ticket identifier — escalations are rejected unless the summary line opens with the SOC case reference',
      'End-user contact phone number — L2 analysts need direct dial-in details before reviewing host telemetry',
      'Contractual SLA reference — escalation packages must cite the response-time tier before queue transfer',
      'Verification, enrichment, and next steps — draft lacks evidence gathered and a clear ask for tier two',
    ],
    answer: 3,
    explain: 'Ticket SOC-14012 is already present, yet the draft gives only a title and opinion. A usable escalation package summarizes assets in scope, verification queries run, enrichment verdicts with sources, analyst hypothesis, containment taken, and concrete recommended next steps so L2 does not redo triage.',
    caseFile: {
      scenario: 'You are about to escalate the HOST-FIN-07 beaconing case. The note you drafted:',
      artifacts: [
        {
          label: 'Escalation note draft — ticket SOC-14012 (synthetic training data)',
          kind: 'other',
          content: [
            'Title: Suspicious traffic on HOST-FIN-07',
            '',
            'Looks bad to me. Please check.',
            '',
            '(nothing else)',
          ].join('\n'),
        },
      ],
    },
  },
]

// ---------------- L2 · Incident Investigation (10 cases) ----------------

export const INV_MEDIUM: ExamQuestion[] = [
  {
    topic: 'Investigation — Lateral Movement',
    q: 'The process-creation events below span two hosts. What do they establish, and where do you pivot next?',
    options: [
      'Remote service lateral movement — SMB share write and service creation from ADMIN-WS-05; pivot to source',
      'Routine software rollout — IT administrators normally push unsigned helpers via ADMIN$ from workstations',
      'DNS resolution glitch — mutual hostname lookups between FILE-02 and ADMIN-WS-05 triggered phantom entries',
      'Unrelated noise — Windows Event 7045 and 4688 records cannot be correlated with lateral host movement',
    ],
    answer: 0,
    explain: 'The chain shows classic SMB/remote-service lateral movement (T1021.002 / T1569.002): 4624 Type 3 network logon, 5145 ADMIN$ write of svclike.exe from ADMIN-WS-05, System Event 7045 creating auto-start WinSvcHelper as LocalSystem, and 4688 recon (whoami/net). Pivot to ADMIN-WS-05 before 22:39 and trace how tadmin credentials were obtained.',
    caseFile: {
      scenario: 'EDR flagged a new service on FILE-02 (a file server). You pull the surrounding events from both hosts.',
      artifacts: [
        {
          label: 'FILE-02 — Windows events around 22:41 UTC (synthetic training data)',
          kind: 'winevent',
          content: [
            '22:41:07  4624  LogonType=3  Account=NORTHWIND\\tadmin  SourceIP=10.12.3.5 (ADMIN-WS-05)  LogonId=0x3B11E2',
            '22:41:09  5145  ShareAccess: \\\\FILE-02\\ADMIN$  Client=ADMIN-WS-05  Write=svclike.exe',
            '22:41:10  7045  ServiceName=WinSvcHelper  BinaryPath=%COMSPEC% /c C:\\Windows\\svclike.exe  StartMode=auto  Account=LocalSystem',
            '22:41:14  4688  svclike.exe → whoami.exe /all',
            '22:41:15  4688  svclike.exe → net.exe group "Domain Admins" /domain',
          ].join('\n'),
        },
        {
          label: 'ADMIN-WS-05 — EDR process telemetry, 22:39–22:41 (synthetic)',
          kind: 'edr',
          content: [
            '22:39:52  powershell.exe -c "Invoke-WmiMethod ... Win32_Process ... svclike.exe"',
            '22:40:30  net use \\\\FILE-02\\ADMIN$ /user:NORTHWIND\\tadmin  (credential entered from stdin)',
            '22:41:05  copy svclike.exe → \\\\FILE-02\\ADMIN$\\',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Lateral Movement',
    q: 'One admin account authenticated to three servers within 40 seconds (events below). Which scope statement is correct?',
    options: [
      'Last destination only — earlier DB-01 and APP-01 authentications likely reflect harmless connection retries',
      'Account credentials only — resetting the svc-deploy password fully closes incident scope without host review',
      'Source host and all three targets — scripted NTLM logons require checking 4688, 7045, and 4625 on each box',
      'Undeterminable scope — Windows Security logon records cannot link a source workstation to remote executions',
    ],
    answer: 2,
    explain: 'Three NTLM Type 3 logons from DEV-WS-13 to APP-01, APP-02, and DB-01 within 37 seconds (against a Kerberos-only BUILD-01 baseline) paired with scripted Invoke-WmiMethod execution confirms automated lateral activity. Scope includes DEV-WS-13 plus every target server for 4688/7045/4625 follow-on checks.',
    caseFile: {
      scenario: 'Alert "IMPOSSIBLE-SPEED: service account touched multiple hosts". svc-deploy’s baseline is: authenticates only to BUILD-01 from the build controller.',
      artifacts: [
        {
          label: 'svc-deploy — 4624 logons, 03:10–03:11 UTC (synthetic training data)',
          kind: 'winevent',
          content: [
            '03:10:02  4624  Type=3  Dest=APP-01  Src=DEV-WS-13  Auth=NTLM',
            '03:10:21  4624  Type=3  Dest=APP-02  Src=DEV-WS-13  Auth=NTLM',
            '03:10:39  4624  Type=3  Dest=DB-01   Src=DEV-WS-13  Auth=NTLM',
            'baseline (30d): 100% of logons → BUILD-01 from BUILD-CTRL-01 (Kerberos)',
          ].join('\n'),
        },
        {
          label: 'DEV-WS-13 — process telemetry 03:09–03:11 (synthetic)',
          kind: 'edr',
          content: [
            '03:09:44  powershell.exe -w hidden -c "1..3 | % { Invoke-WmiMethod -ComputerName $targets[$_] Win32_Process \'cmd /c quser\' }"',
            '03:10:58  [target host] WmiPrvSE.exe → cmd.exe → quser   (parent chain: WmiPrvSE — no console parent)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Identity Attacks',
    q: 'The Kerberos ticket requests below triggered an identity alert. What is happening?',
    options: [
      'Normal service-ticket churn — client workstations routinely fetch RC4 tickets across SQL and SAP services',
      'Kerberoasting — WS-4471 requested RC4 TGS tickets for 17 SPNs in two minutes for offline password cracking',
      'Load-balancer replay — duplicate application calls produced repeated 4769 entries from a single address',
      'krbtgt password spray — repeated failures against the domain ticket-granting service triggered the alert',
    ],
    answer: 1,
    explain: 'Event 4769 showing 17 distinct high-value SPNs requested from one workstation (WS-4471) within 2 minutes using EType 0x17 (RC4) indicates Kerberoasting (T1558.003). RC4 service tickets are cheap to crack offline. Rotate the targeted service-account passwords (migrating toward gMSA) and check subsequent logons.',
    caseFile: {
      scenario: 'Alert "KERBEROS-ANOMALY: multiple service ticket requests" from one workstation in the finance subnet.',
      artifacts: [
        {
          label: 'Domain controller — event 4769, 10:41–10:43 UTC (synthetic training data)',
          kind: 'winevent',
          content: [
            '10:41:02  4769  Service=SQLSVC/SQL-01        EType=0x17 (RC4)  Client=10.44.7.71 (WS-4471)',
            '10:41:09  4769  Service=MSSQLSVC/DB-01       EType=0x17        Client=10.44.7.71',
            '10:41:15  4769  Service=SAPSVC/APP-01        EType=0x17        Client=10.44.7.71',
            '... 14 more, distinct high-value SPNs, all EType 0x17, all from WS-4471, all within 2 minutes',
            'baseline: WS-4471 has NEVER requested these SPNs; app servers request only their own',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Identity Attacks',
    q: 'The events below come from a domain controller. Which verdict is correct?',
    options: [
      'Routine directory maintenance — standard domain health checks query replication rights from IT machines',
      'Misconfigured DC promotion — a new domain controller attempted initial replication before joining the site',
      'Antivirus directory sweep — endpoint security agents regularly read domainDNS replication properties daily',
      'DCSync attack — non-DC WS-IT-09$ pulled replication changes; isolate host and plan dual krbtgt resets',
    ],
    answer: 3,
    explain: 'Event 4662 on DC-01 with AccessMask 0x100 (Control Access) and DS-Replication-Get-Changes-All issued by non-DC machine account WS-IT-09$ is DCSync (T1003.006). Treat all directory password hashes as exposed: isolate WS-IT-09, prioritize credential resets, and execute a controlled double krbtgt reset.',
    caseFile: {
      scenario: 'Alert "REPL-ACCESS-ANOMALY" on DC-01. The workstation WS-IT-09 is NOT a domain controller.',
      artifacts: [
        {
          label: 'DC-01 — directory-service access events (synthetic training data)',
          kind: 'winevent',
          content: [
            '04:17:22  4662  Operation=Replica Get Changes  ObjectClass=domainDNS',
            '          SubjectUserName=WS-IT-09$  AccessMask=0x100',
            '          Properties: DS-Replication-Get-Changes-All; DS-Replication-Get-Changes',
            '04:17:24  4662  (same, repeated 41 times over 6 minutes)',
            '          → the workstation pulled replication data for the whole domain',
            'context: WS-IT-09$ had no prior directory-service access in 90 days',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Persistence & Malware',
    q: 'Three persistence mechanisms reference the same binary (events below). What does the correlation establish and what does eradication require?',
    options: [
      'Redundant persistence — eradicate Run key, task, service, payload file, and rotate exposed credentials',
      'Single persistence vector — deleting the HKCU Run key fully removes the implant from the affected server',
      'Duplicate alert artifact — three telemetry entries referencing one SHA-256 hash indicate a single trigger',
      'Authorized enterprise agent — triple registration under Run, task, and service confirms managed deployment',
    ],
    answer: 0,
    explain: 'The same unsigned binary (svchostc.exe, SHA-256 8a3f...c21) is wired into an HKCU Run key, a daily scheduled task, and an auto-start LocalSystem service. Removing only one lets the others restore execution. Eradication requires removing all three mechanisms, the binary, and rotating exposed user/service credentials.',
    caseFile: {
      scenario: 'You are working a confirmed implant on FILE-03. Three artifacts reference the same sha256 8a3f...c21.',
      artifacts: [
        {
          label: 'FILE-03 — persistence artifacts (synthetic training data)',
          kind: 'registry',
          content: 'Run key: HKCU\\...\\CurrentVersion\\Run → "OneDriveSyncHelper" = C:\\Users\\svc\\AppData\\Roaming\\svchostc.exe',
        },
        {
          label: 'FILE-03 — scheduled task + service (synthetic)',
          kind: 'winevent',
          content: [
            'Task:   \\Microsoft\\Windows\\Defrag\\ScheduledDefragClean  Action: C:\\Users\\svc\\AppData\\Roaming\\svchostc.exe  Trigger: daily 03:00',
            '7045:   ServiceName=TelemetryHelper  BinaryPath=C:\\Users\\svc\\AppData\\Roaming\\svchostc.exe -svc  StartMode=auto',
          ].join('\n'),
        },
        {
          label: 'EDR — binary + process (synthetic)',
          kind: 'edr',
          content: [
            'sha256 8a3f...c21  unsigned  first-seen 11 days ago  written by winword.exe (macro alert that day)',
            'process: svchostc.exe running under svc + LocalSystem, outbound 443 to 203.0.113.145 (nightly, 02:05)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Persistence & Malware',
    q: 'The sandbox report and telemetry below describe a suspicious file. Which triage verdict is correct?',
    options: [
      'Clean verdict — only 3 of 68 AV engines flagged the binary, so majority consensus supports release from hold',
      'Deferred verdict — hold the ticket in pending status until a majority of vendor signatures update overnight',
      'Malicious verdict — unsigned binary, Run-key drop, and 90s C2 beacons outweigh the low 3/68 detection score',
      'Benign true positive — user-initiated downloads from email attachments qualify as authorized local activity',
    ],
    answer: 2,
    explain: 'Fresh samples (first seen 2 hours ago) lag behind AV signatures, making 3/68 VirusTotal hits uninformative. Behavioral evidence dominates: unsigned executable dropped to %APPDATA%, HKCU Run-key persistence, and fixed 1.8 KB beacons every 90s to a 3-day-old hosting-ASN domain (cdn-metrics-serve.com).',
    caseFile: {
      scenario: 'Mail-gateway quarantine contains update_v2.exe from a reported email. You detonate it in the sandbox.',
      artifacts: [
        {
          label: 'Sandbox report — update_v2.exe (synthetic training data)',
          kind: 'forensic',
          content: [
            'sha256 e77d...9f4   signed: NO   first-seen: 2 hours ago',
            'VT: 3/68 engines (all generic.heuristic labels)',
            'network during detonation: POST /gate.php to cdn-metrics-serve.com (registered 3 days ago, hosting ASN)',
            '             6 beacons, 90s interval, fixed 1.8 KB bodies',
            'persistence: added HKCU Run key "ChromeUpdTray"',
            'dropped to:  %APPDATA%\\ChromeUpd\\ (user-writable)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Timeline & Scoping',
    q: 'The cross-host event chain below is one incident. Which statement identifies patient-zero evidence and the correct scope?',
    options: [
      'SQL-01 is patient zero — sqlcmd.exe execution represents the highest-impact asset in the event chain',
      'FIN-WS-221 at 10:10–10:14 is patient zero; scope includes WS-4471, SQL-01, and the observed C2 domain',
      'WS-4471 is patient zero — svc-sql NTLM logon marks the first recorded identity event in the database log',
      'Mail gateway is patient zero — all external phishing messages transit the relay before endpoint arrival',
    ],
    answer: 1,
    explain: 'Patient zero is where execution begins with evidence: the 10:10:33 phishing delivery to FIN-WS-221, 10:14:01 WINWORD→PowerShell execution, 10:15:00 wdupd.exe drop, and 10:16:12 C2 POST. Forward scope follows svc-sql abuse from WS-4471 (14:02:31) to SQL-01 (14:04:55), while checking WS-4471 prior history.',
    caseFile: {
      scenario: 'You are assembling the incident timeline for the Northwind phishing-to-lateral case. Artifacts from five systems:',
      artifacts: [
        {
          label: 'Mail gateway (synthetic training data)',
          kind: 'email',
          content: '10:10:33  delivered: "Q3_Bonus_Details.docm" from evetell-shipping.com to alice (SPF fail — held from quarantine by user release request)',
        },
        {
          label: 'FIN-WS-221 — endpoint (synthetic)',
          kind: 'sysmon',
          content: [
            '10:14:01  WINWORD.EXE → powershell.exe -enc ...   (EID 1)',
            '10:15:00  wdupd.exe written to %TEMP% (7045 service follows)',
            '10:16:12  first outbound POST to cdn-metrics-serve.com (EID 3, 203.0.113.145)',
          ].join('\n'),
        },
        {
          label: 'WS-4471 + SQL-01 — identity plane, later the same day (synthetic)',
          kind: 'winevent',
          content: [
            '14:02:31  WS-4471: 4624 Type 3 svc-sql (NTLM) — first-ever use from a workstation',
            '14:04:55  SQL-01: 4688 sqlcmd.exe -S SQL-01 (session sourced from svc-sql)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Timeline & Scoping',
    q: 'During scoping you search the SIEM for HOST-PLANT-04 and get zero results (query below). What does this prove?',
    options: [
      'Host powered off — zero events over seven days reliably proves HOST-PLANT-04 stayed offline all week',
      'Log tampering confirmed — an attacker deleted local event logs to conceal lateral movement from the SIEM',
      'SIEM ingestion outage — platform-wide search failure invalidated queries; retry the exact search tomorrow',
      'Telemetry gap — 9-day heartbeat loss means absence of events cannot distinguish silence from dead logging',
    ],
    answer: 3,
    explain: 'Zero results cannot separate idle activity from missing telemetry. Metadata shows only 412 of 437 forwarders reporting and HOST-PLANT-04 missed heartbeats for 9 days. Verify agent/forwarder health and alternate log sources before declaring the host clean or attributing absence to tampering.',
    caseFile: {
      scenario: 'You are scoping HOST-PLANT-04 (a plant-floor box, rarely used) for the svc-deploy incident. Your SIEM search:',
      artifacts: [
        {
          label: 'SIEM search — last 7 days (synthetic training data)',
          kind: 'query',
          content: [
            'index=winevent host=HOST-PLANT-04 earliest=-7d',
            '',
            'Result: 0 events returned in 0.4 seconds',
            '',
            'metadata panel: forwarders reporting = 412 of 437 hosts (last 24h)',
            'HOST-PLANT-04 last heartbeat: 9 days ago',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Response Decisions',
    q: 'The events below show ransomware staging on FILE-04. Choose the correct FIRST containment action.',
    options: [
      'Network-isolate FILE-04 while powered on — stop ongoing 443 exfil and preserve volatile RAM for analysis',
      'Power off FILE-04 immediately — cutting electricity halts shadow-copy deletion and preserves raw disk state',
      'Delete perflog.rar immediately — removing the staged archive eliminates exfiltration risk without downtime',
      'Wait for the 00:00 backup job — completing the scheduled snapshot ensures clean recovery before isolation',
    ],
    answer: 0,
    explain: 'Shadow-copy deletion (vssadmin), log clearing (wevtutil — ATT&CK TA0112 / T1685.005), archive staging, and active 4.1 GB upload on port 443 confirm active ransomware staging and exfiltration. Network-isolate FILE-04 immediately while leaving power on so volatile RAM (keys, injected processes) survives for IR. Note: outbound exfil used port 443, not SMB.',
    caseFile: {
      scenario: '23:40 UTC. EDR alerts on FILE-04, the primary file server. Artifacts:',
      artifacts: [
        {
          label: 'FILE-04 — process telemetry, 23:38–23:40 (synthetic training data)',
          kind: 'edr',
          content: [
            '23:38:02  vssadmin.exe delete shadows /all /quiet   (shadow copies destroyed)',
            '23:38:44  wevtutil.exe cl Security   wevtutil.exe cl System   (logs cleared)',
            '23:39:10  rar.exe a -m5 \\\\127.0.0.1\\c$\\perflog.rar D:\\Finance\\ D:\\Legal\\  (archive staging)',
            '23:40:15  outbound exfil client: FILE-04 → 203.0.113.145:443  4.1 GB  (exfil upload begins)',
          ].join('\n'),
        },
        {
          label: 'Backup status (synthetic)',
          kind: 'other',
          content: 'nightly backup window: 00:00–04:00. Last completed backup: yesterday 04:00. Encrypted scope so far: none observed — staging only.',
        },
      ],
    },
  },
  {
    topic: 'Investigation — Response Decisions',
    q: 'The Entra ID sign-in events below describe the finance director’s account. What is the correct FIRST action?',
    options: [
      'Reset account password first — forcing credential rotation invalidates all active browser session cookies',
      'Enable MFA enforcement — the second sign-in claim indicates conditional access failed to register factors',
      'Revoke refresh tokens and delete inbox rule — stolen session claims survive reset and mailbox rules persist',
      'Block CountryB tenant-wide — immediate geo-fencing evicts the attacker without touching user session state',
    ],
    answer: 2,
    explain: 'The second sign-in from an unknown device on hosting IP 198.51.100.77 inherited an already-satisfied MFA claim and minted a new refresh token — classic AiTM session theft. Password reset alone leaves stolen tokens valid; revoke all sessions/refresh tokens, remove the hidden ".." inbox rule, and clear external forwarding.',
    caseFile: {
      scenario: 'Alert "IMPOSSIBLE-TRAVEL + INBOX-RULE" for finance director f.diaz. She is on travel in Country A (real). Artifacts:',
      artifacts: [
        {
          label: 'Entra ID sign-in logs (synthetic training data)',
          kind: 'entra',
          content: [
            '09:58:12  SUCCESS  f.diaz  CityA (matches travel)  MFA=satisfied  device=compliant laptop',
            '10:11:40  SUCCESS  f.diaz  CountryB  IP=198.51.100.77 (hosting ASN)',
            '          MFA=satisfied (claim: previously satisfied token)',
            '          device=unknown Windows Chrome  session=requested new refresh token',
          ].join('\n'),
        },
        {
          label: 'M365 audit log — mailbox changes 10:14 (synthetic)',
          kind: 'm365',
          content: [
            '10:14:02  New-InboxRule  mailbox=f.diaz',
            '          Name=".."  Conditions: subject contains "invoice"',
            '          Actions: MoveToDeletedItems + MarkAsRead',
            '10:14:05  Set-Mailbox  ForwardingSmtpAddress=fin.reports@evetell-shipping.com (hidden)',
          ].join('\n'),
        },
      ],
    },
  },
]

// ---------------- L3 · Hunting & Detection Engineering (10 cases) ----------------

export const INV_HARD: ExamQuestion[] = [
  {
    topic: 'Investigation — Detection Tuning',
    q: 'The rule below false-positives weekly on an authorized vulnerability scanner. Which tuning change is the correct one?',
    options: [
      'Disable Proc-Tamper-AV globally until a lower-noise signature replaces the current command-line logic',
      'Add a scoped exclusion matching binary path, hash, and svc-vulnscan with owner and review expiry date',
      'Raise alert threshold to 20 matching commands so scheduled Tuesday scanner bursts stay beneath the cap',
      'Exclude SCAN-01 across all endpoint process rules so security operations stop receiving scanner noise',
    ],
    answer: 1,
    explain: 'Effective tuning suppresses only verified authorized behavior without opening blind spots. A scoped exclusion pinned to exact path (D:\\vulnscan\\vulnscan-engine.exe), SHA-256 hash, and NORTHWIND\\svc-vulnscan — with documented owner and expiry date — keeps Proc-Tamper-AV live for tampering elsewhere. Note: disabling AV tooling maps to TA0112 / T1685.',
    caseFile: {
      scenario: 'Rule "Proc-Tamper-AV" (alert on processes terminating security products) fires every Tuesday 02:00 from the vulnerability scanner. FP evidence:',
      artifacts: [
        {
          label: 'FP evidence — 8 weeks of matches (synthetic training data)',
          kind: 'rule',
          content: [
            'rule: Proc-Tamper-AV  logic: EID 4688 where CommandLine contains "stop" AND (contains "defender" OR "antivirus")',
            'matches: 100% = vulnscan-engine.exe (signed, sha256 stable) run as NORTHWIND\\svc-vulnscan',
            '         from D:\\vulnscan\\, on SCAN-01, inside the documented Tuesday scan window',
            'no other matches in 8 weeks',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Detection Tuning',
    q: 'A detection engineering review proposes the exclusions below for a noisy rule. Which proposal is the safest?',
    options: [
      'Exclude CommandLine containing "update" so routine installer scripts stop triggering dropper-path alerts',
      'Exclude every execution under C:\\Users\\ because managed desktop tools commonly stage binaries in profiles',
      'Lower rule severity to informational so analysts keep logging hits without cluttering the triage queue',
      'Exclude NorthwindIT-signed nwagent.exe under winlogon.exe with documented owner, reason, and 90-day expiry',
    ],
    answer: 3,
    explain: 'Safe exclusions anchor on hard-to-spoof metadata (signed publisher, expected parent winlogon.exe, documented agent pattern) plus owner and 90-day review. Excluding "update" or all of C:\\Users\\ hands attackers trivial evasion paths, and lowering severity hides true-positive droppers instead of tuning noise.',
    caseFile: {
      scenario: 'Rule "Susp-Dropper-Path" (binary written to user-writable dir then executed) generates 40 FPs/day from the NorthwindIT desktop agent.',
      artifacts: [
        {
          label: 'FP profile (synthetic training data)',
          kind: 'rule',
          content: [
            'rule: Susp-Dropper-Path',
            'FPs:  NorthwindIT agent (signed, parent winlogon.exe, writes %LOCALAPPDATA%\\NWAgent\\)',
            '      documented pattern: publisher "Northwind IT Services", binary nwagent.exe, sha256 rotates with each release',
            'all other 40+/day hits: unknown-origin droppers (true positives being worked)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Rule Review',
    q: 'Review the Sigma rule below before it merges to main. What is wrong with it?',
    options: [
      'OR-ing encoded_command and log_cleared triggers PowerShell alerts on unrelated Event 1102 log clears',
      'Windows Security log cannot provide EventID 4688, so the entire logsource block targets the wrong feed',
      'Sigma YAML syntax prohibits mixing two numeric EventID filters inside a single detection section block',
      'YAML parses without schema errors, proving the combined boolean condition matches documented rule intent',
    ],
    answer: 0,
    explain: 'Valid YAML does not guarantee valid logic. The condition `encoded_command or log_cleared` fires on Event 1102 (Security log cleared — TA0112 / T1685.005) under a PowerShell alert title, misleading triage. Split them into two separate rules with accurate titles and mappings.',
    caseFile: {
      scenario: 'Pull request review — new Sigma rule "PS-Encoded-Command-Execution":',
      artifacts: [
        {
          label: 'ps_encoded_command.yml (synthetic training data)',
          kind: 'rule',
          content: [
            'title: PS-Encoded-Command-Execution',
            'logsource:  product: windows  service: security',
            'detection:',
            '  encoded_command:',
            '    EventID: 4688',
            '    CommandLine|contains: "-enc"',
            '  log_cleared:',
            '    EventID: 1102',
            '  condition: encoded_command or log_cleared',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Rule Review',
    q: 'The rule below never fires in production although the attack it targets is being purple-teamed. Why?',
    options: [
      'Windows Event 4688 omits CommandLine entirely, preventing any string modifier from evaluating arguments',
      'Sigma compilers ignore the startswith modifier on process rules and skip the selection during translation',
      'Full executable paths and quotes start real CommandLine strings, so startswith "powershell" never matches',
      'Low alert severity suppresses runtime generation even when the rule logic matches live purple-team tests',
    ],
    answer: 2,
    explain: 'In production Event 4688 telemetry, CommandLine begins with a quoted full path ("C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" ...), so `CommandLine|startswith: "powershell"` never matches despite passing a synthetic unit test. Match the leaf path (endswith) or Image field and verify with live telemetry.',
    caseFile: {
      scenario: 'Purple team runs T1059.001-style encoded command execution on a test host; the new rule below stays silent. CI validation passed (unit test used the string "powershell -enc foo").',
      artifacts: [
        {
          label: 'ps_execution_startswith.yml + observed event (synthetic training data)',
          kind: 'rule',
          content: [
            'detection:',
            '  selection:',
            '    EventID: 4688',
            '    CommandLine|startswith: "powershell"',
            '',
            'observed production event:',
            '  CommandLine: "C:\\\\Windows\\\\System32\\\\WindowsPowerShell\\\\v1.0\\\\powershell.exe" -nop -enc SQBFAFgA',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Hunt Analysis',
    q: 'Three hunt hypotheses are on the backlog. The telemetry inventory below shows what the SOC actually collects. Which hypothesis is executable TODAY?',
    options: [
      'H3 — USB storage history is natively recorded by default Windows Security Event 4663 on every endpoint',
      'H2 — missing flow sensors on VLAN 9 affect only volume reporting and still allow lateral path hunting',
      'H1 — mail gateway logs retain archive metadata for 13 months; log H2 and H3 as telemetry coverage gaps',
      'All three — modern SIEM correlation can evaluate every backlog hypothesis without additional agent sensors',
    ],
    answer: 2,
    explain: 'A hunt is executable only when supporting telemetry exists. Mail gateway logs (13-month retention with archive metadata) support H1 today. H2 lacks east-west flow sensors and EDR on VLAN 9 plant hosts, and H3 lacks USB storage history (4663 is off). Execute H1 and file coverage-gap tickets for H2 and H3.',
    caseFile: {
      scenario: 'Hunt backlog: H1 "phishing delivery of encrypted archives to finance", H2 "lateral movement on VLAN 9 (plant network)", H3 "USB mass-storage staging on workstations".',
      artifacts: [
        {
          label: 'Telemetry inventory (synthetic training data)',
          kind: 'query',
          content: [
            'mail gateway logs:      ingested (13 months retention) — includes archive metadata + verdicts',
            'EDR process + network:  91% of fleet — plant hosts NOT covered',
            'network flow:           core + DMZ vlans — VLAN 9 (plant) has no sensor',
            'windows events:         4688 on (limited cmd audit), 4663 object access OFF, USB storage history not collected',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Hunt Analysis',
    q: 'The hunt table below summarizes one destination’s traffic. Which verdict and next step are correct?',
    options: [
      'Normal backup job — 360 outbound connections over six hours reflects expected server replication volume',
      'C2 beacon candidate — regular 60s±12s intervals and fixed 2 KB POSTs warrant WHOIS and process pivoting',
      'Outbound DoS flood — sustained sessions toward 203.0.113.145 require immediate blocking and ticket closure',
      'Inconclusive telemetry — interval regularity metrics cannot distinguish automated beacons from user traffic',
    ],
    answer: 1,
    explain: 'Regular intervals (60s ± 12s, CoV 0.20, ~360 sessions in 6 hours) with fixed 1.9–2.2 KB outbound payloads starting the day cdn-metrics-serve.com was registered (3 days ago) on a hosting ASN is a strong C2 beacon signature. Pivot to WHOIS/passive DNS and endpoint process attribution via EDR.',
    caseFile: {
      scenario: 'Hunt "machine-timed callbacks" produces a per-destination table for FILE-05 over 6 hours.',
      artifacts: [
        {
          label: 'Per-destination flow summary — FILE-05 (synthetic training data)',
          kind: 'netflow',
          content: [
            'dest: cdn-metrics-serve.com (203.0.113.145)  ASN: hosting provider',
            'first-seen: day the domain was registered (3 days ago)',
            'sessions: ~360 over 6h    interval: 60s ± 12s (CoV 0.20)',
            'bytes:    1.9–2.2 KB outbound per session (fixed-size POSTs)',
            'compare:  kerberos bursts to DC-01 at 09:00/13:00 (business-hours app pattern, high variance)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Query Craft',
    q: 'The SPL below is meant to find C2 beacons. What does it actually find, and what is its blind spot?',
    options: [
      'Detects C2 beacons directly by highlighting source hosts with repetitive outbound destination intervals',
      'Detects DNS tunneling accurately by aggregating unique external domain counts inside the stats pipeline',
      'Fails to compile because Splunk SPL syntax disallows combining stats count with subsequent where clauses',
      'Ranks high-volume source IPs only, missing low-and-slow periodic beacons that stay under 1,000 events/day',
    ],
    answer: 3,
    explain: '`stats count by src_ip | where count > 1000` measures raw volume across all destinations combined. It surfaces noisy browsing hosts while completely missing low-and-slow C2 beacons (e.g., 720 connections/day). Group by src_ip and destination and compute inter-connection time deltas and CoV.',
    caseFile: {
      scenario: 'A junior analyst proposes this query for the C2 hunt queue:',
      artifacts: [
        {
          label: 'beacon_hunt_v1.spl (synthetic training data)',
          kind: 'query',
          content: [
            'index=proxy earliest=-24h',
            '| stats count by src_ip',
            '| where count > 1000',
            '| sort -count',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Query Craft',
    q: 'The KQL below summarizes inbox-rule creation over 30 days. The hunt needs FIRST-SEEN per user with full context. What is the flaw?',
    options: [
      'summarize count() drops event time and rule parameters; use arg_min(TimeGenerated, *) for full context',
      'KQL rejects summarize operators on OfficeActivity tables; switch to project and sort without grouping',
      'OfficeActivity excludes Exchange inbox-rule operations; query SigninLogs for rule creation timestamps',
      'count() by UserId preserves all rule parameters in hidden metadata fields accessible after export runs',
    ],
    answer: 0,
    explain: '`summarize count() by UserId` collapses each user into a count and discards timestamps, rule names, conditions, and external forwarding targets. To return the earliest full record per user, use `arg_min(TimeGenerated, *) by UserId` so investigative context survives aggregation.',
    caseFile: {
      scenario: 'Hunt "hidden inbox rules" — the analyst’s query and the evidence requirement:',
      artifacts: [
        {
          label: 'inboxrule_hunt.kql (synthetic training data)',
          kind: 'query',
          content: [
            'OfficeActivity',
            '| where Operation == "New-InboxRule"',
            '| where TimeGenerated > ago(30d)',
            '| summarize count() by UserId',
          ].join('\n'),
        },
        {
          label: 'Evidence the hunt must produce per user (synthetic)',
          kind: 'other',
          content: 'first-seen timestamp · rule name · conditions · actions (forward-to / delete) · whether forwarding is external',
        },
      ],
    },
  },
  {
    topic: 'Investigation — Coverage Gaps',
    q: 'The coverage matrix below maps the SOC’s current detections (D) and hunt coverage (H). Which technique is the priority detection gap?',
    options: [
      'T1059.001 (PowerShell) — having two rules and an annual hunt signals highest residual detection exposure',
      'T1003.001 (LSASS access) — an active hunt without a live rule leaves credential dumping fully unmonitored',
      'T1053.005 (Scheduled Task) — relying on one rule without a backup hunt creates the top visibility gap',
      'T1555 (Credentials from stores) — zero detections and zero hunts leave this technique completely blind',
    ],
    answer: 3,
    explain: 'Among the four rows, T1555 has neither a detection rule nor a hunt — complete visibility loss. T1059.001 has two rules plus an annual hunt, T1053.005 has one rule, and T1003.001 has an in-progress hunt. Prioritize a T1555 detection request and interim hunt hypothesis.',
    caseFile: {
      scenario: 'You are updating the ATT&CK coverage review before the quarterly detection-planning meeting.',
      artifacts: [
        {
          label: 'ATT&CK coverage matrix — current state (synthetic training data)',
          kind: 'other',
          content: [
            'technique                          detections              hunts',
            'T1059.001 PowerShell               D1, D2 (2 rules)        H1 (annual)',
            'T1053.005 Scheduled Task           D3 (1 rule)             —',
            'T1003.001 LSASS access             —                       H2 (in progress)',
            'T1555 Credentials from stores      —                       —',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Coverage Gaps',
    q: 'A purple-team atomic test executed the real behavior; no alert fired. The rule that "covers" the technique is below. What is the correct conclusion?',
    options: [
      'Test harness error — repeat the atomic test using Windows PowerShell 5.1 until the existing rule alerts',
      'Procedural coverage gap — rule misses pwsh.exe path; log a detection request plus an interim hunt task',
      'Expected drill behavior — purple-team executions bypass SIEM alerting pipelines unless flagged as live',
      'Adequate rule coverage — passing CI unit tests establish full technique efficacy across all interpreters',
    ],
    answer: 1,
    explain: 'CI unit tests confirm syntax and a narrow test string, not real-world efficacy. Because rule D1 anchors on `C:\\Windows\\System32\\WindowsPowerShell`, PowerShell 7 (`pwsh.exe`) evades detection despite 4688 events landing in the SIEM. File a detection request with test evidence and add an interim hunt.',
    caseFile: {
      scenario: 'Purple team runs T1059.001 via "pwsh.exe" (PowerShell 7) with an encoded command; the SIEM shows no alert. The supposedly-covering rule:',
      artifacts: [
        {
          label: 'rule + test evidence (synthetic training data)',
          kind: 'rule',
          content: [
            'rule PS-Execution (D1):  EventID 4688 AND CommandLine|startswith "C:\\\\Windows\\\\System32\\\\WindowsPowerShell"',
            'test executed:          "C:\\\\Program Files\\\\PowerShell\\\\7\\\\pwsh.exe" -nop -enc SQBFAFgA',
            'CI unit test:           passes (synthetic string "C:\\\\Windows\\\\System32\\\\WindowsPowerShell\\\\v1.0\\\\powershell.exe -enc" matched)',
            'SIEM during test:       4688 events for pwsh.exe present, zero alerts',
          ].join('\n'),
        },
      ],
    },
  },
]

// ---------------- Specialist · NET-401 Wire (10 cases) ----------------

export const INV_WIRE: ExamQuestion[] = [
  {
    topic: 'Investigation — C2 Reconstruction',
    q: 'The Zeek-style connection summary below is from one internal host. What does the evidence establish?',
    options: [
      'Healthy SaaS heartbeat — sustained 2 KB HTTPS POST sessions match typical cloud document synchronization',
      'Managed backup agent — uniform hourly transfer patterns align with automated nightly server snapshots',
      'Port-scan artifact — 1,439 sequential probes toward TCP 443 represent automated external recon sweeps',
      'C2 beacon candidate — 60s fixed POSTs to a 3-day-old domain with non-browser JA3/JA4 need process lookup',
    ],
    answer: 3,
    explain: 'Interval regularity (60s ± 5s across 24h), uniform 2.0–2.1 KB POST payloads, a 3-day-old domain (cdn-metrics-serve.com), and a JA3/JA4 mismatch against installed browsers converge on C2 beaconing. Next step: correlate endpoint telemetry (EDR) to identify the process owning those sockets.',
    caseFile: {
      scenario: 'You are reconstructing outbound traffic for HOST-FIN-07 from the sensor logs.',
      artifacts: [
        {
          label: 'conn.log summary — HOST-FIN-07 → 203.0.113.145:443 (synthetic training data)',
          kind: 'zeek',
          content: [
            'first-seen: 10:16:12 (day of domain registration, 3 days ago)',
            'sessions:   1,439 POSTs over 24h   interval: 60s ± 5s',
            'bytes:      2.0–2.1 KB outbound per session   TLS SNI: cdn-metrics-serve.com',
            'JA3:        8f2b...e1  (does not match any browser fingerprint seen on this host)',
            'JA4:        t13d1516h2_8daaf6152771_e5627efa2ab1 (curl-like client)',
          ].join('\n'),
        },
        {
          label: 'dns.log (synthetic)',
          kind: 'dns',
          content: 'cdn-metrics-serve.com → 203.0.113.145 (single A record, TTL 300) — registered 3 days ago, registrar with privacy proxy',
        },
      ],
    },
  },
  {
    topic: 'Investigation — C2 Reconstruction',
    q: 'The DNS evidence below is from one host. Which statement is the correct reconstruction?',
    options: [
      'DNS tunneling — unique high-entropy subdomains with TXT queries to one authoritative nameserver zone',
      'Browser prefetching — modern browsers proactively synthesize random CDN hostnames to cut page latency',
      'Round-robin load balancing — alternating A and TXT responses distribute client load across edge mirrors',
      'DNSSEC rollover noise — periodic key-signing updates generate randomized subdomain queries every minute',
    ],
    answer: 0,
    explain: 'Unique high-entropy subdomain labels paired with A and TXT queries directed to a single authoritative nameserver (ns1.evetell-infra.invalid) indicate DNS tunneling carrying encoded data. Legitimate CDNs serve stable, finite hostnames rather than random per-query labels. Block the zone and trace the local process.',
    caseFile: {
      scenario: 'Sensor DNS logs for HOST-FIN-07, 14:02–14:12 UTC:',
      artifacts: [
        {
          label: 'dns.log — HOST-FIN-07 (synthetic training data)',
          kind: 'dns',
          content: [
            '14:02:11  A?    q7xk2m9fj3d0k1la.tunnel.evetell-cdn.example  → 203.0.113.145',
            '14:02:41  TXT?  z8xw4n2c7v1b5m3q.tunnel.evetell-cdn.example',
            '... 18 further queries in 10 minutes, each label unique, high-entropy alphanumeric, TTL honored 30s',
            'authoritative NS: ns1.evetell-infra.invalid — the ONLY nameserver for the zone',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Packet Evidence',
    q: 'The SMB and RDP evidence below spans three hosts. Which reconstruction is correct?',
    options: [
      'Routine file maintenance — FILE-02 initiated administrative share transfers toward workstation peers',
      'Backup replication job — dedicated server accounts synchronized system executables across both shares',
      'Remote-service movement — ADMIN-WS-05 wrote svclike.exe to ADMIN$ and installed WinSvcHelper remotely',
      'Antivirus definition sync — endpoint scanners distributed signed engine updates through IPC$ control',
    ],
    answer: 2,
    explain: 'ADMIN-WS-05 initiates first (22:39:52), authenticates via Type 3 SMB logon (22:40:29), writes svclike.exe to ADMIN$ on FILE-02 (22:40:30) and APP-01 (22:41:20), accesses IPC$, and triggers WinSvcHelper creation (7045) spawning SYSTEM recon. ADMIN-WS-05 is the mover origin.',
    caseFile: {
      scenario: 'You are reconstructing a multi-host event from sensor logs:',
      artifacts: [
        {
          label: 'smb_files.log (synthetic training data)',
          kind: 'zeek',
          content: [
            '22:40:30  ADMIN-WS-05 → FILE-02   PUT  svclike.exe    path: \\\\FILE-02\\ADMIN$\\',
            '22:40:31  ADMIN-WS-05 → FILE-02   OPEN \\\\FILE-02\\IPC$   (service control)',
            '22:41:20  ADMIN-WS-05 → APP-01    PUT  svclike.exe    path: \\\\APP-01\\ADMIN$\\',
          ].join('\n'),
        },
        {
          label: 'Windows security events — FILE-02 (synthetic)',
          kind: 'winevent',
          content: [
            '22:40:29  4624 Type=3 tadmin from ADMIN-WS-05',
            '22:41:10  7045 WinSvcHelper installed (svclike.exe)',
            '22:41:14  4688 svclike.exe → whoami /all  (SYSTEM)',
          ].join('\n'),
        },
        {
          label: 'First-seen ordering (synthetic)',
          kind: 'other',
          content: 'ADMIN-WS-05 share activity begins 22:39:52 — 37 seconds before destination-side SMB logon (22:40:29)',
        },
      ],
    },
  },
  {
    topic: 'Investigation — Packet Evidence',
    q: 'The TLS metadata below is one session from HOST-FIN-07. What does the fingerprint mismatch indicate?',
    options: [
      'Uninspectable TLS session — encryption hides all client characteristics, preventing any anomaly verdict',
      'Client masquerading — browser User-Agent conflicts with curl-like JA3/JA4, corroborating C2 automation',
      'Server TLS misconfiguration — mismatched cipher preference indicates an improperly tuned reverse proxy',
      'Verified benign session — a valid Let\'s Encrypt certificate guarantees legitimate client software identity',
    ],
    answer: 1,
    explain: 'TLS ClientHello metadata (JA3/JA4) reflects the actual TLS library stack. Spoofing a Chrome/120 User-Agent while exhibiting a curl-like fingerprint contradicts the host baseline (Chrome JA3 everywhere else) and corroborates automated tooling. Valid certificates authenticate the domain only, not the client.',
    caseFile: {
      scenario: 'One flagged session, full metadata:',
      artifacts: [
        {
          label: 'TLS + HTTP metadata — HOST-FIN-07 → cdn-metrics-serve.com (synthetic training data)',
          kind: 'pcap',
          content: [
            'HTTP User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120',
            'JA3:  8f2b...e1 — matches curl 8.x on Linux (seen in threat feed)',
            'JA4:  t13d1516h2_8daaf6152771_e5627efa2ab1 — curl-like',
            'cert: valid (Let\'s Encrypt, issued 2 days ago for cdn-metrics-serve.com)',
            'baseline: all other FIN-07 TLS sessions carry Chrome JA3 matching the installed browser',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Packet Evidence',
    q: 'The flow summary below shows one internal host’s outbound behavior. What is it?',
    options: [
      'Authorized security scan — sequential sweeps from internal IT hosts belong to routine weekly audits',
      'Peer-to-peer media sync — high port diversity with abandoned sockets reflects normal multicast traffic',
      'Outbound SYN flood DoS — excessive connection attempts aim to exhaust external bandwidth availability',
      'Internal TCP SYN scan — 17,203 SYNs with 0.03% handshakes signal active unscheduled reconnaissance',
    ],
    answer: 3,
    explain: '17,203 SYNs to distinct host:port pairs with only 6 completed handshakes (0.03%), sequential port sweeps (1–10000), and zero scheduled security scans indicate active internal reconnaissance. Internal scanning carries higher priority than external noise because an inside host is already probing laterally.',
    caseFile: {
      scenario: 'Flow summary for IT-WS-33 (an IT workstation), 02:00–02:11 UTC:',
      artifacts: [
        {
          label: 'flow summary — IT-WS-33 → internal /16 (synthetic training data)',
          kind: 'netflow',
          content: [
            'SYN packets: 17,203 to 17,203 unique host:port pairs',
            'completed handshakes:  6 (0.03%)',
            'ports: sequential sweep 1–10000 per host   interval: ~26 SYNs/second',
            'no RST/FIN teardown — connections abandoned',
            'security-team scan schedule: none scheduled tonight',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Packet Evidence',
    q: 'The firewall session record and the Zeek ssl.log disagree. What actually happened?',
    options: [
      'Different layers measured — firewall allowed TCP policy, while TLS failed handshake with fatal alert',
      'Firewall policy defect — logged ALLOW entry confirms misconfigured egress controls needing immediate fix',
      'Zeek sensor packet loss — dropped ClientHello frames caused the collector to misreport handshake failure',
      'Network-layer rejection — destination host dropped the initial TCP SYN packet before completing setup',
    ],
    answer: 0,
    explain: 'Firewall logs record layer-3/4 policy acceptance (TCP 5-tuple allowed). Zeek records layer-7 TLS state: the handshake terminated with a fatal handshake_failure alert and peer TCP RST before any application data crossed the wire. Both sensors are healthy and report distinct layers.',
    caseFile: {
      scenario: 'You are reconciling firewall and sensor records for a reported "failed HTTPS session" from WS-0142.',
      artifacts: [
        {
          label: 'Firewall session log (synthetic)',
          kind: 'firewall',
          content: [
            '2026-11-15T09:14:02Z ALLOW TCP 10.44.12.7:51322 → 198.51.100.30:443',
            'bytes: 1,241 out / 892 in   duration: 3s   end reason: TCP RST (peer)',
          ].join('\n'),
        },
        {
          label: 'Zeek ssl.log excerpt (synthetic)',
          kind: 'zeek',
          content: [
            '09:14:02Z  10.44.12.7 → 198.51.100.30:443',
            '  version: TLS 1.3   cipher: TLS_AES_256_GCM_SHA384',
            '  server_name: api-metrics-sync.example',
            '  last alert: handshake_failure (fatal) — no application data exchanged',
            '  resumed: false   establishment: failed (client received fatal alert)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — C2 Reconstruction',
    q: 'Flow data shows the host quiet for six hours, then steady sessions. What does the resume pattern support?',
    options: [
      'Operator-paused C2 channel — six hours of silence proves deliberate interactive throttling by an attacker',
      'Implant loss on reboot — resumed post-gap sessions must belong to unrelated software after cleanup ran',
      'Sleep/wake power transition — gap aligns with endpoint sleep logs and identical JA4 confirms same client',
      'Retry-backoff failure — silent hours represent suppressed connection errors dropped by the sensor buffer',
    ],
    answer: 2,
    explain: 'The six-hour gap (03:10–09:04Z) aligns directly with endpoint power logs (sleep 03:09Z, wake 09:04Z), and post-wake sessions resume with the exact same cadence, payload size, and JA4 fingerprint. Power state explains the gap cleanly; attributing it to operator pausing or retry backoff overreads the evidence. (Underlying sessions still merit process attribution.)',
    caseFile: {
      scenario: 'You are assessing whether a six-hour gap in an alerting host\'s outbound pattern changes the C2 hypothesis.',
      artifacts: [
        {
          label: 'Flow summary — WS-0142 outbound TLS (synthetic)',
          kind: 'netflow',
          content: [
            'window: 2026-11-14T00:00Z–24:00Z',
            '00:00–03:10Z  sessions every 60s±10s to 203.0.113.145:443 (~2 KB out each)',
            '03:10–09:04Z  zero sessions (gap)',
            '09:04–24:00Z  sessions every 60s±10s resume to same destination, same ~2 KB shape',
            'endpoint power log: sleep 03:09Z, wake 09:04Z',
          ].join('\n'),
        },
        {
          label: 'TLS fingerprint record (synthetic)',
          kind: 'zeek',
          content: 'JA4 before gap: t13d1516h2_8daaf6152771_e5627efa2ab1 — JA4 after gap: identical (same client personality)',
        },
      ],
    },
  },
  {
    topic: 'Investigation — Lateral Movement on the Wire',
    q: 'The Kerberos request pattern below appears in DC events. What is the best-supported verdict?',
    options: [
      'Normal Monday login burst — service accounts routinely pull dozens of RC4 tickets across distinct SPNs',
      'Kerberoasting exposure — 34 distinct SPNs requested at RC4 (0x17) in 90s warrant checking account logons',
      'Golden-ticket forgery — forged Kerberos TGTs consistently surface inside DC 4769 logs with RC4 etype',
      'DCSync replication probe — bulk ticket requests targeting domain controllers extract AD password hashes',
    ],
    answer: 1,
    explain: '34 distinct SPNs requested by svc-fin-reporting from WS-0142 within 90 seconds, all downgraded to RC4 (etype 0x17) against an AES-only baseline of 2–4 TGS/day, is Kerberoasting exposure. Follow up with subsequent logons for those service accounts. Golden tickets are forged TGTs, and DCSync uses Event 4662 replication.',
    caseFile: {
      scenario: 'You are reviewing DC security events for a finance service account during a compromise window.',
      artifacts: [
        {
          label: 'DC event 4769 rollup — svc-fin-reporting (synthetic)',
          kind: 'winevent',
          content: [
            '02:47:11Z–02:48:41Z: 34 TGS requests',
            'SPNs: 34 distinct (MSSQLSvc/sql-01, MSSQLSvc/sql-02, HTTP/intranet, HOST/backup…)',
            'ticket etype: 0x17 (RC4-HMAC) on all 34',
            'requesting host: WS-0142   pre-auth type: Kerberos',
            'baseline for svc-fin-reporting: 2–4 TGS/day, AES-only',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Network Telemetry Gaps',
    q: 'Hunt results reference a subnet that produced zero flow records for the entire incident window. What is the correct handling?',
    options: [
      'Mark unlogged subnets clean — zero flow rows across the incident window establish absence of activity',
      'Remove silent subnets from scope — excluding empty entries keeps incident reporting concise and focused',
      'Document a measurement hole — verify logging coverage before interpreting any empty subnet as benign',
      'Restart the flow collector daemon — service resets automatically backfill missing subnet telemetry rows',
    ],
    answer: 2,
    explain: 'Silence means different things per row: subnet-b has logging enabled with 0 rows (verify collector health before trusting silence), while subnet-c is missing from flow-log configuration entirely (a quantified measurement hole). Never mark unmonitored subnets clean or drop them silently from incident scope.',
    caseFile: {
      scenario: 'During incident scoping you must account for every subnet the reporting touches.',
      artifacts: [
        {
          label: 'Coverage worksheet — VPC flow logs (synthetic)',
          kind: 'other',
          content: [
            'subnet-a (10.44.0.0/22): flow logs ON, all formats — 2.1M rows in window',
            'subnet-b (10.44.4.0/24): flow logs ON, all formats — 0 rows in window',
            'subnet-c (10.44.8.0/24): not in flow-log configuration — coverage unknown',
            'incident systems by subnet: 3 in subnet-a, 2 in subnet-b, 1 in subnet-c',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Exfiltration Reconstruction',
    q: 'The evidence below joins endpoint and wire records. What is the defensible phrasing for the report?',
    options: [
      'Exfiltration confirmed — creating a 212 MB archive at 04:02Z establishes completed outbound transfer',
      'Exfiltration ruled out — absence of observed egress traffic across the DMZ confirms files stayed local',
      'Both stages proven — the local archive proves collection while the planned gap confirms covert egress',
      'Collection staged, egress unwitnessed — archive write is proven while the 22-min gap leaves exfil open',
    ],
    answer: 3,
    explain: 'Endpoint telemetry proves collection (rar.exe wrote 212 MB q3_final.rar from finance shares at 04:02:11Z), while the DMZ sensor gap (03:57Z–04:19Z) and missing flow totals withhold the egress witness. Report collection as established and exfiltration as suspected with the quantified 22-minute gap.',
    caseFile: {
      scenario: 'You are writing the exfiltration finding for an incident report from endpoint and sensor evidence.',
      artifacts: [
        {
          label: 'Endpoint telemetry — FRT-APP-02 (synthetic)',
          kind: 'edr',
          content: [
            '04:02:11Z  process: rar.exe (signed, baseline-present)',
            '  action: archive write  D:\\temp\\q3_final.rar  212 MB',
            '  source files: 14 files from \\\\fileserver\\finance\\',
            '04:02:44Z  rar.exe exits — no network activity recorded by the agent',
          ].join('\n'),
        },
        {
          label: 'Egress sensor coverage window (synthetic)',
          kind: 'other',
          content: [
            'DMZ sensor gap: 03:57Z–04:19Z — sensor restart (planned maintenance)',
            'witnessed sessions from FRT-APP-02 in gap: 0 (no sensor, not "no traffic")',
            'flow data (outside sensor): FRT-APP-02 egress total in gap — unavailable',
          ].join('\n'),
        },
      ],
    },
  },
]

// ---------------- Specialist · CLOUD-401 (10 cases) ----------------

export const INV_CLOUD: ExamQuestion[] = [
  {
    topic: 'Investigation — Cloud Sign-in Evidence',
    q: 'The Entra ID sign-in events below are for a finance director traveling in Country A. Which verdict and first action are correct?',
    options: [
      'Benign travel variance — matching calendar trips in Country A explain subsequent remote cloud sign-ins',
      'AiTM token replay — unknown device on hosting ASN inherited MFA; revoke sessions and refresh tokens first',
      'Blocked authentication attempt — failed token claim validation means no active session was ever granted',
      'Tenant-wide MFA outage — broken conditional access policy requires vendor support instead of containment',
    ],
    answer: 1,
    explain: 'Although f.diaz is genuinely traveling in Country A, the 10:11:40 sign-in originates from an unknown device on hosting IP 198.51.100.77, inherits a previously satisfied MFA claim, and obtains a new refresh token. That indicates AiTM session replay. Revoke all sessions and refresh tokens immediately before auditing mailbox activity.',
    caseFile: {
      scenario: 'Entra ID sign-in logs for f.diaz (real travel in Country A confirmed by her calendar):',
      artifacts: [
        {
          label: 'Entra ID — SignInLogs f.diaz (synthetic training data)',
          kind: 'entra',
          content: [
            '09:58:12  SUCCESS  CityA      device=compliant laptop   MFA=satisfied  (real user)',
            '10:11:40  SUCCESS  CountryB   IP=198.51.100.77 (hosting ASN)',
            '          device=unknown Windows/Chrome  (unregistered)',
            '          MFA=satisfied — claim: previously satisfied  ← inherited, not challenged',
            '          token issued: NEW refresh token granted to unknown device',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Cloud Sign-in Evidence',
    q: 'The sign-in below succeeded for an MFA-enforced user. Why does it matter?',
    options: [
      'Routine authorized access — any successful Entra ID sign-in log confirms conditional access verification',
      'Geographic risk only — basic-auth logins matter strictly when originating from restricted country zones',
      'Service mailbox baseline — legacy POP3 connections originate exclusively from internal automated scripts',
      'Legacy MFA bypass — POP3 basic auth skipped MFA controls, indicating probable password theft or spraying',
    ],
    answer: 3,
    explain: 'Legacy protocols like POP3, IMAP, and SMTP AUTH cannot process modern MFA challenges. Because legacy auth was not blocked by Conditional Access, a basic-auth POP3 success from first-seen hosting IP 198.51.100.23 bypassed MFA entirely. Investigate mail access, reset credentials, and block legacy authentication.',
    caseFile: {
      scenario: 'Entra ID sign-in log, one event:',
      artifacts: [
        {
          label: 'Entra ID — SignInLogs a.chen (synthetic training data)',
          kind: 'entra',
          content: [
            '03:14:02  SUCCESS  a.chen  ClientApp=POP3 (basic auth)',
            '          IP=198.51.100.23 (hosting ASN, first-seen source)',
            '          MFA=not required — legacy protocol',
            '          device=unknown   error=none',
            'tenant policy: MFA enforced via Conditional Access; legacy auth NOT yet blocked',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Cloud Sign-in Evidence',
    q: 'The sign-in block below shows a successful interactive session. Which detail makes it high-priority despite the valid password?',
    options: [
      'High-risk ATO pattern — Tor exit, unmanaged device, and new country on password-reset role need action',
      'Username formatting anomaly — hyphenated helpdesk account names trigger elevated baseline risk scoring',
      'Off-hours login timing — authenticating at 22:41 UTC alone drives priority regardless of source network',
      'Outdated browser string — stale user-agent headers warrant patching guidance rather than token revocation',
    ],
    answer: 0,
    explain: 'A valid password does not establish legitimacy. Combining a Tor exit IP (198.51.100.99), unregistered non-compliant device, zero-baseline country (Country C), and interactive success on privileged helpdesk account svc-desk (tenant password-reset rights) signals probable account takeover requiring immediate revocation and audit.',
    caseFile: {
      scenario: 'Entra ID sign-in log, interactive session for svc-desk (a helpdesk account with password-reset rights):',
      artifacts: [
        {
          label: 'Entra ID — SignInLogs svc-desk (synthetic training data)',
          kind: 'entra',
          content: [
            '22:41:07  SUCCESS  svc-desk  interactive',
            '          IP=198.51.100.99  ASN flagged as Tor exit node',
            '          device: unregistered, compliant=NO',
            '          location: Country C — zero prior sign-ins from this country (30d baseline)',
            '          role: password-reset rights for all staff  ← high-privilege target',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Tenant Compromise',
    q: 'The M365 audit events below fired a mailbox-rule alert. Which verdict and action set are correct?',
    options: [
      'Routine mail sorting — user-created inbox rules managing invoice messages rarely pose security exposure',
      'Client sync artifact — Exchange ActiveSync regularly generates dot-named rules and external forwarders',
      'BEC persistence — delete-on-arrival plus hidden external forwarding require rule removal and token reset',
      'Passive watch item — leave the forwarding configuration intact until the finance owner reports lost mail',
    ],
    answer: 2,
    explain: 'Deleting/marking read messages containing "invoice|payment|wire" paired with external forwarding (fin.reports@evetell-shipping.com, DeliverToMailboxAndForward=FALSE) created minutes after a hosting-ASN login is textbook BEC persistence. Remove the rule and forwarding, revoke sessions, and audit already-forwarded messages.',
    caseFile: {
      scenario: 'M365 Unified Audit Log, mailbox fin-director:',
      artifacts: [
        {
          label: 'M365 UAL — mailbox fin-director (synthetic training data)',
          kind: 'm365',
          content: [
            '10:14:02  New-InboxRule   Name=".."   Client=REST/Graph (non-Outlook UA)',
            '          conditions: subject contains "invoice" OR "payment" OR "wire"',
            '          actions: MoveToDeletedItems, MarkAsRead',
            '10:14:05  Set-Mailbox     ForwardingSmtpAddress=smtp:fin.reports@evetell-shipping.com',
            '          DeliverToMailboxAndForward: FALSE   ← mail diverted without copy',
            'context: sign-in at 10:11:40 from hosting ASN (unknown device)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Tenant Compromise',
    q: 'The audit event below shows a new OAuth consent. Which response is correct?',
    options: [
      'Illicit OAuth grant — Mail.ReadWrite app scope bypasses user sign-in; revoke consent and disable principal',
      'Vetted admin approval — admin-consent grants automatically validate publisher identity and tenant safety',
      'Minimal read exposure — application-level permissions cannot list or retrieve mailbox content via Graph',
      'Cosmetic display risk — renaming the service principal prevents future users from interacting with the app',
    ],
    answer: 0,
    explain: 'Application-permission grants (Mail.ReadWrite) persist independently of user passwords or session tokens: MailExporter Pro (unverified publisher) already listed messages across 14 mailboxes via Graph after svc-desk granted consent from a Tor exit. Revoke consent, disable the service principal, and audit Graph mail reads.',
    caseFile: {
      scenario: 'Azure/M365 audit log, 11:02 UTC:',
      artifacts: [
        {
          label: 'Entra ID AuditLogs — consent grant (synthetic training data)',
          kind: 'entra',
          content: [
            '11:02:14  Consent to application',
            '  App:      "MailExporter Pro" (multi-tenant, publisher unverified, domain evetell-apps.invalid)',
            '  Grant:    Mail.ReadWrite (Application — tenant-wide, NOT delegated)',
            '            Mail.Read (Application)',
            '  Consent:  admin consent granted by svc-desk session (from Tor exit, see prior alert)',
            '  first Graph calls: 11:03–11:07 — ListMessages across 14 mailboxes',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Cloud Sign-in Evidence',
    q: 'The sign-in below succeeded with MFA satisfied. What does the riskDetail and context establish?',
    options: [
      'Blocked password failure — error code 50126 proves bad credentials prevented unauthorized token issuance',
      'Platform MFA defect — native authenticator verification failed internally; await vendor engineering fix',
      'Normal roaming client — first-seen scripting agents routinely trigger elevated travel scores harmlessly',
      'AiTM token replay — anomalousToken riskDetail, 40-min travel, and python-requests signal stolen session',
    ],
    answer: 3,
    explain: 'Error code 0 confirms the sign-in succeeded using a valid session token while Entra ID Protection flagged riskDetail: anomalousToken. Impossible travel (Paris to Singapore in 40 minutes), unmanaged device, hosting IP, and python-requests/2.31 confirm AiTM session replay. Revoke refresh tokens and sessions immediately.',
    caseFile: {
      scenario: 'You are triaging an Entra ID risky-sign-in alert for a finance user.',
      artifacts: [
        {
          label: 'Entra ID sign-in log — two entries (synthetic)',
          kind: 'entra',
          content: [
            '11:04:02Z  user: a.moreau@corp.example  result: success',
            '  location: Paris, FR   IP: 80.67.x.x (residential ISP)   device: managed laptop',
            '  client: Browser   MFA: satisfied (authenticator app)   risk: low',
            '11:44:57Z  user: a.moreau@corp.example  result: success (token presented)',
            '  location: Singapore, SG   IP: 103.74.x.x (hosting)   device: unmanaged',
            '  client: python-requests/2.31   MFA: satisfied by session token',
            '  error code: 0 (success)   riskDetail: anomalousToken   risk: high',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Tenant Compromise',
    q: 'CloudTrail shows the control-plane calls below from a CI role. What is the correct scope-expansion question?',
    options: [
      'Which build triggered the run — pipeline identity is patient zero, so scope closes at the CI commit log',
      'Whether data events show reads/writes post-change — 2,304 S3 GETs quantify real blast radius and impact',
      'Whether engineers changed personal passwords — IAM user rotation resolves assumed-role trust compromises',
      'Whether logging stayed in one region — confine scoping exclusively to events within the originating region',
    ],
    answer: 1,
    explain: 'Control-plane events (UpdateAssumeRolePolicy on role ci-deploy-prod, CreateAccessKey/AttachUserPolicy on user ci-deploy-svc) establish persistence and escalation. Blast radius comes from data events: 2,304 GETs on finance-audit-archive show confirmed read impact — and note 57 of 61 S3 buckets and DynamoDB lack data-event logging.',
    caseFile: {
      scenario: 'You are scoping a CI/CD role compromise in an AWS account.',
      artifacts: [
        {
          label: 'CloudTrail — management events (synthetic)',
          kind: 'cloudtrail',
          content: [
            '13:02:11Z  UpdateAssumeRolePolicy  role: ci-deploy-prod',
            '  new trusted principal: arn:aws:iam::REDACTED-ACCT:root (external account)',
            '13:02:34Z  CreateAccessKey       user: ci-deploy-svc   keyId: AKIA…Q7F2',
            '13:03:02Z  AttachUserPolicy      user: ci-deploy-svc  policy: AdministratorAccess',
            '13:03:40Z  source IP: 198.51.100.77 (not the CI runner subnet)',
          ].join('\n'),
        },
        {
          label: 'CloudTrail — data events coverage (synthetic)',
          kind: 'cloudtrail',
          content: [
            'S3 data events: enabled for bucket class "finance-*" only (4 of 61 buckets)',
            'DynamoDB data events: not configured',
            'window after 13:02Z: 2,304 GETs on finance-audit-archive (data events present)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Cloud Sign-in Evidence',
    q: 'The M365 audit trail below follows a reported BEC. What does the evidence establish about the mailbox rule?',
    options: [
      'Routine inbox cleanup — rules authored under the mailbox owner identity reflect benign personal triage',
      'Harmless client sync — legacy Exchange Web Services clients routinely generate forwarding actions silently',
      'Attacker concealment — external forwarding and folder hiding from a novel ASN match BEC session abuse',
      'Unverified audit claim — Unified Audit Logs omit New-InboxRule parameters, preventing reliable analysis',
    ],
    answer: 2,
    explain: 'New-InboxRule does log full parameters in the M365 Unified Audit Log. Here, the rule hides payment/invoice messages in "RSS Feeds" and forwards externally to a 6-day-old domain under the same SessionId as an off-baseline legacy EWS login from hosting IP 203.0.113.66 — classic BEC concealment.',
    caseFile: {
      scenario: 'You are investigating a finance director\'s mailbox after a supplier reported a payment-diversion email.',
      artifacts: [
        {
          label: 'M365 unified audit — mailbox events (synthetic)',
          kind: 'm365',
          content: [
            '07:41:03Z  UserLoginFailed   IP: 203.0.113.66 (ASN: hosting, first ever seen)',
            '07:41:58Z  MailboxLogin     IP: 203.0.113.66   client: EWS (legacy basic auth; baseline: Browser/Exchange)',
            '07:42:19Z  New-InboxRule    name: "."  (moves mail to "RSS Feeds" folder)',
            '  conditions: sender-domain = corp.example AND subject contains "invoice|payment|wire"',
            '  action: forwardTo supplier-update@external-mail.invalid (external domain, 6 days old)',
            '07:42:19Z  SessionId: 93f2…c1  (same as the EWS login)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Tenant Compromise',
    q: 'The Defender/Entra alerting below is silent while the audit log shows consent grants. What is the operational lesson?',
    options: [
      'Analytics coverage gap — audit logs capture unverified consents; add rules, workflow, and manual review',
      'Platform telemetry failure — silent alerting confirms Defender stopped ingesting Entra audit logs today',
      'Benign consent activity — zero rule triggers over 90 days prove all 27 recorded app grants are legitimate',
      'Safe administrative grants — consent events never require alert monitoring when approved inside the tenant',
    ],
    answer: 0,
    explain: 'Audit logs prove visibility exists (27 grants, 3 unverified multi-tenant apps, 2 with immediate Graph mail reads), yet zero alerts fired and admin-consent workflow is disabled. Silence reflects missing detection rules, not safe activity: audit existing grants now, deploy a custom detection, and enable admin-consent gating.',
    caseFile: {
      scenario: 'A purple-team review compares alert coverage against audit evidence for OAuth app activity.',
      artifacts: [
        {
          label: 'Coverage review — consent activity vs alerts (synthetic)',
          kind: 'other',
          content: [
            'audit log (90d): 27 consent grants total, 3 to multi-tenant unverified publishers',
            '   - 2 of the 3: Graph mail reads observed within 10 minutes of grant',
            'alerts generated by policy/rules: 0',
            'tenant admin-consent workflow: disabled (any user can consent to scoped apps)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Hybrid Attack Paths',
    q: 'The on-prem evidence below follows a cloud-compromise alert. What does it establish?',
    options: [
      'Separate unrelated incidents — on-premises directory events cannot explain cloud federated sign-in logs',
      'Routine AD Connect sync — interactive RDP logons and PFX exports occur normally during scheduled sync jobs',
      'On-prem password spray — failed credential attempts explain the federated executive sessions in Entra ID',
      'Golden SAML staging — sync-account RDP plus cert export bridge trust; roll the token-signing certificate',
    ],
    answer: 3,
    explain: 'Service account svc-aadsync logging on interactively via RDP (LogonType 10), followed by a token-signing key export (Event 5061 cryptographic operation / mimikatz-style tooling) and 6 new federated executive sessions in Entra ID 7 minutes later, indicates Golden SAML staging. Containment requires rolling the ADFS token-signing certificate twice, not just revoking cloud sessions.',
    caseFile: {
      scenario: 'A cloud-compromise alert triggers a look at the hybrid identity bridge on-premises.',
      artifacts: [
        {
          label: 'On-prem events — ADFS + AD Connect servers (synthetic)',
          kind: 'winevent',
          content: [
            '02:31:07Z  AD Connect server   event 4624 (interactive)  account: svc-aadsync',
            '   logon type 10 (RemoteInteractive)   source: 10.44.12.7 (WS-0142)',
            '02:33:52Z  ADFS server   event 5061 (cryptographic op on token-signing key)   note: cert PFX export via mimikatz-style tooling (initial pass silent)',
            '02:41:19Z  Entra ID   new federated session for 6 executive users   MFA: satisfied by provider',
          ].join('\n'),
        },
      ],
    },
  },
]

// ---------------- Specialist · DET-401 (10 cases) ----------------

export const INV_DET: ExamQuestion[] = [
  {
    topic: 'Investigation — Sigma Review',
    q: 'The Sigma rule below is in review before the detection-as-code pipeline deploys it. What is the defect?',
    options: [
      'Invalid YAML structure — inconsistent spacing in the detection mapping prevents parser deserialization',
      'Unmapped field name — event_id misses the backend EventID schema, silently causing zero rule matches',
      'Unsupported modifier — Sigma specification disallows combining |contains with Windows registry path keys',
      'Insufficient rule severity — missing level assignment suppresses alert dispatch across backend pipelines',
    ],
    answer: 1,
    explain: 'The pipeline normalizes Windows event IDs to `EventID`, not `event_id`. The rule parses cleanly as YAML yet silently matches nothing in production. Detection-as-code schema linting against the backend field map catches unmapped fields before deployment, paired with live efficacy testing.',
    caseFile: {
      scenario: 'Pull request — new rule for the Windows backend. The pipeline’s field map normalizes to `EventID`, `CommandLine`, `User`:',
      artifacts: [
        {
          label: 'reg_persistence_attempt.yml (synthetic training data)',
          kind: 'rule',
          content: [
            'title: Registry Run Key Persistence Attempt',
            'logsource:  product: windows  category: registry_set',
            'detection:',
            '  selection:',
            '    event_id: 13                      ← backend map has no `event_id` field',
            '    TargetObject|contains: "\\CurrentVersion\\Run\\"',
            '  condition: selection',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Sigma Review',
    q: 'Review the Sigma detection rule snippet below. Which candidate events match its selection logic?',
    options: [
      'Matches every 4688 event unconditionally regardless of arguments whenever list modifiers are combined',
      'Matches events containing either "vssadmin" or "delete" because |all functions as an inclusive OR alias',
      'Matches 4688 events whose CommandLine holds both "vssadmin" and "delete" in any order (cases a and c)',
      'Matches zero events in production because Sigma forbids chaining |contains and |all on a single field',
    ],
    answer: 2,
    explain: 'The `|all` modifier switches a value list from OR to AND inside the target field. Both "vssadmin" and "delete" must appear in CommandLine in any order, so candidates a and c match while b (only "delete") does not. Reading modifier logic accurately prevents silent over- or under-matching.',
    caseFile: {
      scenario: 'Rule under review — anti-forensics detection:',
      artifacts: [
        {
          label: 'shadow_copy_deletion.yml (synthetic training data)',
          kind: 'rule',
          content: [
            'detection:',
            '  selection:',
            '    EventID: 4688',
            '    CommandLine|contains|all:',
            '      - "vssadmin"',
            '      - "delete"',
            '  condition: selection',
            '',
            'candidate events:',
            '  a) 4688  "vssadmin delete shadows /all"',
            '  b) 4688  "cmd /c delete report.tmp"',
            '  c) 4688  "powershell -c vssadmin; delete shadows"  (split across args)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Sigma Review',
    q: 'The rule below exists to detect malicious macro spawning. What is the effect of the filter clause?',
    options: [
      'Over-filters via spoofable text — any attacker command embedding "legitcorp" evades macro detection',
      'No runtime impact — filter_exclude sections act strictly as inline documentation comments in Sigma YAML',
      'Duplicates alert output — negating a second selection causes matching process events to trigger twice',
      'Restricts alert windows — excluding matched substrings suppresses rule evaluation on weekends only',
    ],
    answer: 0,
    explain: '`and not filter_exclude` is live logic. Filtering on an attacker-controllable CommandLine substring ("legitcorp") creates a trivial bypass: adding a fake path or comment suppresses the alert. Safe exclusions pin to verifiable, non-spoofable attributes such as signed publisher, exact path, and service account.',
    caseFile: {
      scenario: 'Rule review — the tuning ticket proposes adding this filter to cut FP volume from an internal tool:',
      artifacts: [
        {
          label: 'macro_spawn.yml + proposed filter (synthetic training data)',
          kind: 'rule',
          content: [
            'detection:',
            '  sel:',
            '    EventID: 4688',
            '    ParentImage|endswith: "\\WINWORD.EXE"',
            '    Image|endswith: "\\powershell.exe"',
            '  filter_exclude:',
            '    CommandLine|contains: "legitcorp"',
            '  condition: sel and not filter_exclude',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Tuning Decisions',
    q: 'A rule\'s tuning ticket proposes the exclusions below. Which one creates the WORST evasion risk?',
    options: [
      'Global CommandLine contains "temp" match with no host scope, no owner, and no expiration review window',
      'Host SCAN-01 running hash-pinned vulnscan-engine.exe with scoped owner sign-off and 90-day review cycle',
      'Service account svc-backup in documented backup context with explicit owner and scheduled 90-day review',
      'Signed NorthwindIT nwagent.exe under winlogon.exe with documented justification and 90-day expiry date',
    ],
    answer: 0,
    explain: 'Excluding any command line containing "temp" globally with no review date cripples the dropper-path rule itself because droppers routinely land in temp directories. In contrast, the publisher-pinned, hash-pinned, and service-context exclusions bind to verifiable attributes and carry 90-day expiration reviews.',
    caseFile: {
      scenario: 'Tuning ticket — four candidate exclusions for the dropper-path rule:',
      artifacts: [
        {
          label: 'exclusion proposals (synthetic training data)',
          kind: 'rule',
          content: [
            'A) publisher "Northwind IT Services" + parent winlogon.exe + binary nwagent.exe   review: 90d',
            'B) host SCAN-01 + vulnscan-engine.exe (sha256-pinned per release)                 review: 90d',
            'C) CommandLine contains "temp"                                                    review: none',
            'D) user svc-backup + service context, reason documented                            review: 90d',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Tuning Decisions',
    q: 'The efficacy-test result below is attached to a rule change. Which process violation matters most?',
    options: [
      'Execution schedule issue — efficacy validation should not occur during standard Tuesday maintenance hours',
      'Missing change control — unversioned direct UI edit with no ticket or reason mimics blind-spot tampering',
      'Incorrect lab target — running the NWAgent check on a test host invalidates dropper detection results',
      'Formatting inconsistency — uncapitalized rule identifiers violate backend search indexing requirements',
    ],
    answer: 1,
    explain: 'While running an efficacy test is good practice, editing a live rule directly in the UI with no version bump, ticket, or recorded rationale leaves no audit trail. Future responders cannot distinguish legitimate tuning from an unauthorized blind spot. Every rule exclusion must flow through versioned change control.',
    caseFile: {
      scenario: 'Rule change record — what actually happened:',
      artifacts: [
        {
          label: 'change record (synthetic training data)',
          kind: 'other',
          content: [
            'rule: Susp-Dropper-Path  v2.3 → edited directly in production UI',
            'change: exclusion added — CommandLine contains "\\NWAgent\\"',
            'reason: not recorded    version: not bumped   change ticket: none',
            'efficacy test: NWAgent FP scenario passes (no alert), dropper sample still alerts',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Sigma Review',
    q: 'The Sigma rule below is up for promotion from shadow to armed. The efficacy data accompanies it. What is the correct promotion decision?',
    options: [
      'Promote immediately — 100% recall on the four atomic test samples justifies arming the rule right away',
      'Promote immediately — 6.4 false positives per day falls within typical enterprise endpoint alert volume',
      'Promote immediately — waiving shadow requirements accelerates coverage for high-severity macro alerts',
      'Hold and refine — 30 days of shadow yielded 191 FPs and zero TPs, carrying ~200 monthly triage actions today',
    ],
    answer: 3,
    explain: 'Promotion requires both recall and operational value. Across 30 days of shadow mode, the rule fired 191 times (~6.4 FPs/day, ~200 triage actions/month) with zero true positives — dominated by finance workbooks (78%) and marketing add-ins (22%). Hold, tighten logic, or extend shadow before arming.',
    caseFile: {
      scenario: 'Monthly promotion review for a candidate rule coming out of shadow.',
      artifacts: [
        {
          label: 'Shadow-period efficacy report (synthetic)',
          kind: 'other',
          content: [
            'rule: Proc-Spawn-Office-Macro   status: shadow 30 days',
            'fires: 191 (all triaged)   true positives: 0   false positives: 191',
            'top FP causes: finance macro workbooks (78%), marketing add-ins (22%)',
            'atomic test set: 4/4 technique samples fire (recall 100%)',
            'analyst cost at current rate: ~6.4 FPs/day ≈ 200 triage actions/month',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Coverage Gaps',
    q: 'The coverage map below is presented at a detection-program review. What is the most important finding?',
    options: [
      '23 silent rules over 90 days may be dead logic; untested coverage is indistinguishable from no coverage',
      'Program health exceeds benchmarks — 79% rule-to-telemetry coverage demonstrates mature defensive readiness',
      '14 unlogged techniques represent the sole hidden risk because all 54 deployed rules function as designed',
      'Adversary catalog sprawl accounts for the gaps rather than stale, unexercised detection logic in production',
    ],
    answer: 0,
    explain: 'Of 54 techniques with telemetry and rules, 31 fired in 90 days while 23 stayed completely silent (and only 12 of 54 were exercised in purple drills). Silent rules may be healthy or silently broken — existence is not proof. Exercise those 23 rules while tracking the 14 known logging gaps separately.',
    caseFile: {
      scenario: 'A detection coverage review joins the ATT&CK map with 90 days of alert history.',
      artifacts: [
        {
          label: 'Coverage vs activity matrix — excerpt (synthetic)',
          kind: 'other',
          content: [
            'techniques with telemetry + rule: 54   fired ≥1× in 90d: 31',
            'techniques with telemetry, rule exists, zero fires in 90d: 23',
            'techniques with no telemetry at all: 14 (logging gap, data-requirement queue)',
            'exercised by purple drill in last 6 months: 12 of the 54',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Tuning Decisions',
    q: 'A tuning change is proposed for the rule below. Which option preserves recall?',
    options: [
      'Raise count threshold from 5 to 50 SMB-exec events in 10 minutes to reduce nightly backup noise volume',
      'Exclude reporting and backup servers entirely from the rule regardless of initiating host or account',
      'Shift to rarity logic — first-seen parent and rare target cut batch FPs while preserving TP recall',
      'Retire the rule altogether until quarterly tuning budgets approve engineering time for a full rewrite',
    ],
    answer: 2,
    explain: 'True positives hit 5–15 events from interactive hosts to first-seen targets, so raising the threshold to 50 drops every true positive. Replacing raw counts with rarity (first-seen pair + destination outside SMB baseline) suppresses nightly 500–2,000-event batch backups while preserving full lateral-movement recall.',
    caseFile: {
      scenario: 'You own the tuning decision for a noisy but real lateral-movement detection.',
      artifacts: [
        {
          label: 'Rule + 30-day fire analysis (synthetic)',
          kind: 'rule',
          content: [
            'rule: LM-SMB-Exec-Burst   logic: 5+ SMB-exec events from one host in 10m',
            'fires/30d: 412   true positives: 3 (all confirmed lateral movement)',
            'FP anatomy: backup/reporting agents — 500–2,000 events/night, known hosts',
            'TP anatomy: interactive host → first-seen target, 5–15 events, business-hours onset',
            'proposed change (v3): first-seen pair + destination not in SMB-baseline set',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Rule Review',
    q: 'The YARA rule below missed a sample it was written to catch. What is the root cause category?',
    options: [
      'Scanner packing limitation — YARA engines cannot inspect compiled PE binaries containing compressed code',
      'Fragile string anchor — $a pins a volatile build path while code pattern $b stayed intact across builds',
      'Distinct malware family — differing internal DLL filenames prove the missed sample belongs to unrelated code',
      'Rule compilation overflow — oversized hex signatures exceeded engine scan buffers and skipped file matching',
    ],
    answer: 1,
    explain: 'The condition `$a and $b` failed solely because `$a` hard-coded a volatile build path (`release_20260411\\bot.dll`), whereas the family-stable byte sequence `$b` remained intact. Replace brittle build strings with stable structural/code anchors, wildcard volatile bytes, and add missed samples to regression tests.',
    caseFile: {
      scenario: 'A retrospective: a known-family sample slipped past its dedicated YARA rule.',
      artifacts: [
        {
          label: 'Rule excerpt + missed sample strings (synthetic)',
          kind: 'rule',
          content: [
            'rule Banker_Fam_v2 {',
            '  strings:',
            '    $a = "C:\\\\Builds\\\\banker\\\\release_20260411\\\\bot.dll" ascii',
            '    $b = { 8B 45 ?? 50 E8 ?? ?? ?? ?? 83 C4 08 }',
            '  condition: $a and $b',
            '}',
            'missed sample (family-confirmed by config layout):',
            '  build string: "C:\\\\w\\\\b26\\\\r2\\\\core.dll" (different path, different date)',
            '  code pattern $b: present (unchanged)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Efficacy Testing',
    q: 'A purple-team test plan proposes running the full technique catalog against production every Friday. What is the right adjustment?',
    options: [
      'Approve full weekly runs — executing all 240 techniques every Friday maximizes continuous telemetry confidence',
      'Reject production testing — running adversary simulations on live hosts violates baseline change stability',
      'Run all 240 techniques during weekday business hours so full analyst shifts can observe every exercise hit',
      'Rotate subsets targeting the 23 silent rules, coordinate SOC windows, and pre-register expected rule alerts',
    ],
    answer: 3,
    explain: 'Effective efficacy testing is targeted and governed: rotate technique subsets starting with the 23 unexercised armed rules, coordinate windows with the SOC so drills do not look like real intrusions, and pre-register expected alerts so every silent rule produces an actionable engineering finding.',
    caseFile: {
      scenario: 'You are reviewing the purple-team testing plan for the detection program.',
      artifacts: [
        {
          label: 'Proposed plan vs rule-fire history (synthetic)',
          kind: 'other',
          content: [
            'proposal: full catalog (240 techniques) vs production, weekly, Fridays',
            'rule fire history: 31 rules fired in 90d, 23 armed with zero fires, 14 techniques no telemetry',
            'SOC coordination: none proposed   expected-detection registry: none proposed',
            'prior exercises: one annual pen test (12 techniques exercised)',
          ].join('\n'),
        },
      ],
    },
  },
]

// ---------------- Specialist · CTI-401 (10 cases) ----------------

export const INV_CTI: ExamQuestion[] = [
  {
    topic: 'Investigation — Intel Pivoting',
    q: 'A report hands you the IOC set below. Which pivot gives the SOC the most durable detection value?',
    options: [
      'Block both file hashes first — SHA-256 indicators stop repeat executions with the highest operational durability',
      'Pivot on C2 registration, NS naming, and ASN patterns — hosting habits survive cheap hash and domain churn',
      'Pause hunting until the reporting vendor publishes an updated appendix containing additional static IOCs',
      'Add the logistics sector keyword to perimeter firewall policies to halt targeted reconnaissance campaigns',
    ],
    answer: 1,
    explain: 'Hashes sit at the bottom of the Pyramid of Pain and change trivially on recompile. Infrastructure traits — same registrar, ns1.<actor-zone>.invalid pattern, ASN AS14061, and 3-day registration-to-beacon cadence — persist across rotations and produce durable hunt and detection value. Still block hashes as tactical hygiene.',
    caseFile: {
      scenario: 'The report’s IOC appendix (synthetic training data):',
      artifacts: [
        {
          label: 'Report appendix — IOCs (synthetic)',
          kind: 'other',
          content: [
            'hashes:  e77d...9f4 (dropper), 8a3f...c21 (implant)',
            'C2:      cdn-metrics-serve.com → 203.0.113.145',
            'pattern: domain registered 3 days before first beacon; NS ns1.<actor-zone>.invalid;',
            '         hosting ASN AS14061; Let\'s Encrypt cert issued at registration',
            'victim sector: logistics',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Intel Pivoting',
    q: 'The STIX bundle below is from a feed. What does it communicate?',
    options: [
      'Three standalone indicators submitted together without linked behavioral context or relationship typing',
      'A typed TAXII transport manifest declaring polling schedules, collection UUIDs, and API token scopes',
      'A typed STIX graph — IP indicates Evetell Loader using T1059.001, guiding behavior-based detections',
      'A chronological incident timeline recording host compromises, containment actions, and exact UTC events',
    ],
    answer: 2,
    explain: 'STIX intelligence value lives in typed relationships: `indicator → indicates → malware → uses → attack-pattern`. That links a volatile IP (203.0.113.145) to loader malware and PowerShell behavior (T1059.001), guiding durable behavior-based detections and broader pivoting beyond a single address.',
    caseFile: {
      scenario: 'STIX 2.1 bundle (synthetic training data):',
      artifacts: [
        {
          label: 'STIX bundle (synthetic)',
          kind: 'other',
          content: [
            '[indicator]   pattern: "[ipv4-addr:value = \'203.0.113.145\']"',
            '   └─ indicates → [malware]  name: "Evetell Loader"',
            '[malware]  "Evetell Loader"',
            '   └─ uses → [attack-pattern]  external_references: mitre-attack T1059.001',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Intel Pivoting',
    q: 'Two feeds disagree on the hash below. Which adjudication is correct?',
    options: [
      'Defer automatically to the largest commercial vendor brand whenever two threat intelligence feeds conflict',
      'Average conflicting labels to 50% malicious confidence so alert queues balance opposing source judgments',
      'Treat the hash as clean until at least two independent feeds corroborate a malicious behavioral verdict',
      'Weight reliability and recency, run sandbox detonation, and log both verdicts with dates and sources',
    ],
    answer: 3,
    explain: 'Feed B is a 40-day-old community CSV missing the hash, not a clean verdict, while Feed A is a current behavioral lab and your own sandbox confirmed 90s beacons and Run-key persistence. Weigh Admiralty-style reliability and recency, validate locally, and record both source verdicts with timestamps for auditability.',
    caseFile: {
      scenario: 'IOC adjudication queue, hash e77d...9f4:',
      artifacts: [
        {
          label: 'Feed results (synthetic training data)',
          kind: 'other',
          content: [
            'Feed A (paid, behavioral sandbox lab):   MALICIOUS — "loader, C2 to fresh domains"  (checked today)',
            'Feed B (community, CSV dump):            no verdict — hash absent from dataset      (last updated 40 days ago)',
            'your sandbox: POST beacons every 90s to cdn-metrics-serve.com, Run-key persistence',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Campaign Analysis',
    q: 'Three incidents share the traits below. Which analytic statement is professionally correct?',
    options: [
      'Confirm definitive attribution — overlapping beacons and TTPs conclusively identify one named threat actor',
      'Support a common-actor hypothesis at moderate confidence — document convergent traits with explicit caveats',
      'Rule out clustering entirely — incidents affecting finance, logistics, and HR represent unrelated activity',
      'Confirm supply-chain compromise — shared registrar naming patterns prove third-party vendor infiltration',
    ],
    answer: 1,
    explain: 'Identical privacy-proxy registrar timing, NS naming, 60s±12s beacons, and TTP sequence across INC-118/131/140 support a moderate-confidence hypothesis of a shared actor or toolkit — not confirmed attribution. State confidence explicitly and caveat that shared tooling or copied tradecraft can produce similar clusters.',
    caseFile: {
      scenario: 'Campaign clustering working notes:',
      artifacts: [
        {
          label: 'Shared traits across INC-118 / INC-131 / INC-140 (synthetic training data)',
          kind: 'other',
          content: [
            'registrar: same privacy-proxy registrar, all domains registered 3d before first beacon',
            'NS:        ns1.<zone>.invalid naming pattern (3/3 zones)',
            'beacon:    60s ± 12s, fixed ~2 KB POSTs (3/3 incidents)',
            'TTP order: phish → macro → encoded PS → Run key → svc-sql abuse (3/3)',
            'departments affected: finance, logistics, HR (one company)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Campaign Analysis',
    q: 'The source below is the only one reporting a claimed new campaign. How should the SOC use it?',
    options: [
      'Log as a low-reliability lead — monitor claimed themes, seek corroboration, and state uncertainty clearly',
      'Discard and delete the blog post because uncorroborated intelligence offers zero operational triage value',
      'Escalate immediately to executive leadership as an active confirmed campaign targeting regional logistics',
      'Adopt claims as confirmed fact and immediately deploy blocking detection rules across production sensors',
    ],
    answer: 0,
    explain: 'An anonymous, uncorroborated blog post with zero technical IOCs scores low reliability under Admiralty grading. Retain it as a collection lead (watch items, corroboration plan, explicit uncertainty in briefings) rather than triggering executive panic, deploying ungrounded blocks, or discarding potentially early warning.',
    caseFile: {
      scenario: 'Intel triage — new blog post:',
      artifacts: [
        {
          label: 'Source assessment (synthetic training data)',
          kind: 'other',
          content: [
            'source:  single blog post, anonymous author, no prior track record',
            'claim:   "new campaign targeting logistics in Europe", no hashes, no domains, no screenshots',
            'corroboration: none (0 other sources, 5 days since publication)',
            'SOC impact if true: moderate — logistics sector overlap exists',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Intel Pivoting',
    q: 'A phishing kit indicator set is released for a campaign. What is the correct pivot priority for detection value?',
    options: [
      'Sending IPs — block all 14 bulletproof-hosting addresses as the longest-lived barrier against wave three',
      'Email subjects — upload all 41 wave subject strings into mail-gateway filters to stop future delivery',
      'Kit traits — X-Mailer order, /auth/{token}/step2 URL, and font fingerprint outlive rotating infra',
      'Vendor actor name — create SIEM keyword watches matching the named threat group inside incoming headers',
    ],
    answer: 2,
    explain: 'Bulletproof IPs churn in days (median age 3 days) and subjects mutated across two waves (41 variants). By contrast, phishing-kit construction traits — X-Mailer header order, `/auth/{token}/step2` URL structure, and 3-font landing layout — persisted across 4 prior campaigns, yielding far more durable detections.',
    caseFile: {
      scenario: 'You are operationalizing a threat report on a phishing kit used against your sector.',
      artifacts: [
        {
          label: 'Report indicator set (synthetic)',
          kind: 'other',
          content: [
            'sending IPs: 14 (12 on bulletproof ASNs, median age 3 days)',
            'subjects: 41 variants across two waves (wave 2 changed template)',
            'kit traits: X-Mailer header order stable; URL pattern /auth/{token}/step2; landing uses 3-font fingerprint',
            'prior campaigns with same kit family: 4 (all shared the URL pattern and font fingerprint)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Campaign Analysis',
    q: 'The clustering evidence below joins two incidents your team worked. What does the shared infrastructure pattern support?',
    options: [
      'Shared operator or kit — matching DGA pattern, registrar window, and NS link campaigns despite new loaders',
      'Registrar coincidence — common privacy-proxy hosting frequently assigns identical nameservers by chance',
      'Same-victim incident — overlapping domain registration dates prove both intrusions hit one organization',
      'Passive DNS artifact — collector caching bugs commonly generate duplicate nameserver lineage records',
    ],
    answer: 0,
    explain: 'Six domains across incidents A and B share an identical 7–8 char consonant-vowel naming pattern, a 4-day registration window at the same registrar, and ns1/ns2.dns-host-77.invalid nameservers. That clusters them at the operator or shared-toolkit layer even when affiliates deploy different loader families.',
    caseFile: {
      scenario: 'You are deciding whether two separate incidents belong to one campaign.',
      artifacts: [
        {
          label: 'Infrastructure comparison — incidents A and B (synthetic)',
          kind: 'dns',
          content: [
            'incident A domains: xivaneq.com, boqutari.net, lusamedo.io (7–8 char label, cvcvcvc pattern)',
            'incident B domains: fapirelu.com, sogaveta.net, runemida.io (same pattern)',
            'registrar: all 6 registered at same registrar, 2026-11-02–2026-11-05, privacy proxy on',
            'nameservers: ns1/ns2.dns-host-77.invalid for all 6',
            'malware: incident A = loader family X; incident B = loader family Y (different families)',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Feed Grading',
    q: 'A commercial feed trial is being evaluated. The metrics below are the trial results. What is the honest assessment?',
    options: [
      'Strong feed value — receiving 45,000 daily indicators demonstrates comprehensive external threat coverage',
      'Relevant feed coverage — 0.03% estate match rate (1,354 hits) validates tight alignment with internal logs',
      'Low yield — 0.4% precision (6 TPs/1,354 hits) and 12h median lag waste 40 hours past blocking utility',
      'Insufficient trial window — extend ingestion to twelve full months before assessing precision or latency',
    ],
    answer: 2,
    explain: 'Feed value equals precision × freshness × actionability. 6 true positives from 1,354 matches gives 0.4% precision (99.6% wasted triage across ~40 analyst hours), while a 12-hour median indicator age misses the <2-hour blocking window. Renegotiate, filter to high-confidence subsets, or discontinue the feed.',
    caseFile: {
      scenario: 'Ninety-day feed trial review for a commercial indicator feed.',
      artifacts: [
        {
          label: 'Feed trial metrics (synthetic)',
          kind: 'other',
          content: [
            'indicators delivered: 4.05M (~45k/day)',
            'matches against estate telemetry: 1,354 (0.03% of delivered)',
            'true positives after triage: 6 (precision of matches: 0.4%)',
            'median indicator age at first sighting: 12 hours (median blocking useful window: <2 hours)',
            'analyst hours consumed by feed-driven triage: ~40 hours',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Attribution Support',
    q: 'An executive asks "who did it?" for the incident below. What is the defensible intelligence answer?',
    options: [
      'Name the closest vendor APT label — executive risk planning requires a definitive named adversary target',
      'Report layered confidence — TTPs align moderately with T-412, infra low-moderate; nation-state unsupported',
      'Decline to brief any judgment — private SOC teams cannot assess attribution without classified intelligence',
      'Name the country implied by UTC+3 compile paths — timezone metadata reliably determines actor nationality',
    ],
    answer: 1,
    explain: 'Defensible attribution separates layers and confidence: TTP overlap supports moderate-confidence clustering with T-412, limited NS overlap supports low-to-moderate infra linkage, and compile-time offsets/conflicting vendor reports cannot support naming a nation-state. State what evidence would raise each tier.',
    caseFile: {
      scenario: 'Post-incident briefing request for attribution judgment.',
      artifacts: [
        {
          label: 'Evidence summary for attribution (synthetic)',
          kind: 'other',
          content: [
            'TTPs: initial access via supplier VPN + custom loader → 87% overlap with tracked cluster T-412 (4 prior campaigns)',
            'infrastructure: 2 of 7 C2 domains share NS with a T-412-adjacent campaign (1 prior sighting)',
            'tooling: loader is novel (no public or tracked family match)',
            'language artifacts: compile paths in UTC+3, no locale strings',
            'vendor reporting: two vendors attribute similar TTPs to different named groups',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Operationalization',
    q: 'A strategic intelligence product lands in the SOC queue. What is the correct routing and conversion?',
    options: [
      'Archive for annual review — strategic trend assessments lack actionable indicators for daily SOC execution',
      'Broadcast verbatim to analysts — distributing raw reports lets individual queues pick relevant priorities',
      'Convert every named TTP directly into immediate blocking rules across email, proxy, and endpoint sensors',
      'Translate by layer — route hunts, detection candidates, and logging gaps to owners; file report as context',
    ],
    answer: 3,
    explain: 'Operationalize strategic intel by mapping named trends against estate controls: wire-approval deepfake lures inform hunt/process controls, quishing exposes a mail-gateway QR detonation gap (data/control requirement), and LLM lures inform detection candidates. Route each artifact to its owning team and file the report as planning context.',
    caseFile: {
      scenario: 'A strategic assessment of AI-assisted intrusion trends arrives during quarterly planning.',
      artifacts: [
        {
          label: 'Strategic product + estate context (synthetic)',
          kind: 'other',
          content: [
            'product: "AI-assisted social engineering will dominate initial access within 18 months" (moderate confidence)',
            'named TTPs: deepfake voice approval fraud; LLM-crafted lures; quishing (QR phishing)',
            'estate context: voice-approval process for wire transfers exists (finance, 4 people)',
            '              QR codes appear in 2 sanctioned workflows; mail gateway lacks QR detonation',
            'current detections for the named TTPs: none',
          ].join('\n'),
        },
      ],
    },
  },
]
