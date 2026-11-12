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
  // ---- Investigation — Phishing Analysis (2) ----
  {
    topic: 'Investigation — Phishing Analysis',
    q: 'You are handed the header block below from a reported payroll phish. Which single observation is the strongest proof this message was NOT sent by Northwind\u2019s real payroll system?',
    options: [
      'The display name says "Northwind Payroll" but the From address is on another domain — display names are free text',
      'The message arrived at 03:14 local time, outside normal business hours',
      'The subject line creates urgency ("action required within 24 hours")',
      'The message was addressed to two employees at once',
    ],
    answer: 0,
    explain: 'The header block shows spf=fail for a sending IP unauthorized for evetell-shipping.com, dmarc=fail, and a Return-Path (envelope) domain completely unrelated to the From domain — that is cryptographic and protocol evidence of spoofing. Display-name mismatch alone is weak, odd hours and urgency are social-engineering smells, and multi-recipient mail is normal. Always rank hard authentication evidence above stylistic signals.',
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
      'Likely benign — password-protected archives are common for invoices, so release it',
      'Malicious by default — the password exists specifically to defeat gateway and sandbox scanning, and the password arrives in the body',
      'Benign true positive — the gateway flagged it but the user asked for the file',
      'Cannot be judged — verdicts require detonating it on the analyst workstation first',
    ],
    answer: 1,
    explain: 'A password-protected archive whose password is supplied in the email body is a deliberate anti-analysis technique: the gateway and sandbox cannot open it, so nobody has a verdict before the user does. That combination is treated as malicious by default. Legit encrypted archives exist but are rare and verifiable out-of-band. Detonation belongs in a sandbox only — never on your workstation.',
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

  // ---- Investigation — Authentication Logs (2) ----
  {
    topic: 'Investigation — Authentication Logs',
    q: 'The auth event sequence below triggered a "multiple failed logons" alert. Classify it and pick the correct immediate action.',
    options: [
      'Password spraying — lock the source IP and move on; no account is at risk',
      'Benign — a user who keeps mistyping their password; just close the ticket',
      'Brute force that ended in a successful logon — treat the account as compromised: block the source, reset the account, then check what the successful logon did',
      'Duplicate events from a misconfigured log forwarder — verify with the logging team first',
    ],
    answer: 2,
    explain: '412 failures for ONE account from one external IP in 9 minutes, followed by one success, is a completed brute force — the attacker almost certainly has the password now. This is a true positive: contain (block source, disable/reset the account), then investigate what the 09:52:07 successful session accessed. One user mistyping looks like a handful of failures from the user\u2019s own workstation, not hundreds from one external IP.',
    caseFile: {
      scenario: 'SIEM alert "BRUTE-AUTH: repeated logon failures" on user jsmith. You pull the authentication events for the window.',
      artifacts: [
        {
          label: 'Windows Security events for jsmith — 09:43–09:53 UTC (synthetic training data)',
          kind: 'winevent',
          content: [
            '09:43:11  EventID 4625  LogonType=10  WorkstationName=—  SourceIP=198.51.100.23  Status=0xC0000064 (user not found → Status 0xC000006A after 12 tries)',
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
      'Type 3 means the user sat down at the server and typed the password — check CCTV',
      'Type 3 is a network logon — the credential was used over the network (share, service, remote call). A workstation source for a domain service account that normally logs on to servers is a lateral-movement signal worth pivoting on',
      'Type 3 is a scheduled-task logon — routine on any Windows host',
      'Type 3 proves the password was phished',
    ],
    answer: 1,
    explain: 'Logon Type 3 = network logon: someone presented the credential across the network (SMB share access, remote service call, database connection). The signal here is the mismatch: svc-sql normally authenticates between app and SQL servers, not from a random workstation. Pivot: what did that workstation do around the same time (4688 process creations), and were there more Type 3 events for the same account to other hosts?',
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

  // ---- Investigation — Endpoint Triage (2) ----
  {
    topic: 'Investigation — Endpoint Triage',
    q: 'The process-creation events below are from one workstation. What do they establish, and what is the correct next pivot?',
    options: [
      'A legitimate software install — WINWORD spawning PowerShell is normal office behavior',
      'A log-forwarding artifact — these events cannot originate on a workstation',
      'Office spawning an encoded PowerShell command is classic macro-payload execution — decode the command, and pivot to that host\u2019s network connections (proxy/DNS) and any files written after it',
      'Nothing actionable until antivirus produces a detection',
    ],
    answer: 2,
    explain: 'Word documents never need to spawn interpreters; when they do, it is payload execution. The encoded (-enc) hidden (-w hidden) PowerShell window is a deliberate concealment pattern. Next pivots: decode the base64 (it is not encryption — it is encoding) to see the behavior, and check the same host\u2019s proxy/DNS/EDR network events right after 10:14:03 for C2 callbacks. Waiting for AV is the classic L1 mistake — telemetry already shows malicious behavior.',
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
      'False positive — antivirus updates install services all the time',
      'Suspected malicious persistence — a service named like a Windows component whose binary lives in a user-writable Temp path is impersonation; escalate with the binary path + hash and recommend isolating the host',
      'Benign true positive — the user installed it intentionally, so no action',
      'Low priority — services only matter on servers',
    ],
    answer: 1,
    explain: 'Two independent red flags: the binary path (C:\\Users\\alice\\AppData\\Local\\Temp — a user-writable directory no legitimate system service ships from) and the name (WinDefendUpdSvc mimicking Windows Defender). Event 7045 with a user-writable binary path is one of the highest-signal persistence detections on Windows. Escalate with the file path and hash so the receiving tier can detonate/attribute it; note the alert does NOT prove malware by itself — the evidence pattern does.',
    caseFile: {
      scenario: 'Alert "SERVICE-INSTALL: new service registered" on FIN-WS-221 (the same host as the macro alert, 3 minutes later).',
      artifacts: [
        {
          label: 'Windows Security event 7045 — service installed (synthetic training data)',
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

  // ---- Investigation — Network Beaconing (2) ----
  {
    topic: 'Investigation — Network Beaconing',
    q: 'Four hosts\u2019 proxy activity is summarized below. Which host shows the C2 beacon pattern, and what makes it different from the others?',
    options: [
      'HOST-CORP-11 — the highest total volume of requests',
      'HOST-FIN-07 — connections at machine-regular ~60 second intervals, around the clock, to a domain registered 3 days ago on a hosting ASN. The other hosts\u2019 traffic is bursty and human-timed to well-known vendor domains',
      'HOST-IT-09 — the connection to a .com domain',
      'None of them — beaconing can only be proven in packet captures',
    ],
    answer: 1,
    explain: 'Beaconing is a timing pattern, not a volume pattern: machine-regular intervals (60s ± small jitter) sustained for hours including off-hours, aimed at freshly registered infrastructure. Humans and CDNs produce bursty, daytime, large-payload traffic to known providers. HOST-FIN-07\u2019s fixed-size 2 KB POSTs every ~60 s to a 3-day-old domain on a hosting ASN is the classic signature — validate domain age/ASN (you have it) and pull the host\u2019s process connections next.',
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
    q: 'The DNS log excerpt below shows one workstation\u2019s queries. What is this pattern?',
    options: [
      'A misconfigured printer looking for drivers',
      'Normal CDN load balancing',
      'DNS tunneling — long, high-entropy subdomain labels under one attacker-controlled zone is the classic exfiltration/C2 channel because DNS must be allowed outbound',
      'A DoH (DNS-over-HTTPS) client resolving normally',
    ],
    answer: 2,
    explain: 'Encoding data into subdomain labels (base32/base16 blobs like q7xk2m…​.tunnel.evetell-cdn.example) is DNS tunneling: the data rides inside queries that every network must allow. The tells: extreme label length, high entropy, many unique labels, one zone, one authoritative NS. Confirm by checking the record types queried (TXT is common for tunnels) and block/escalate the zone.',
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
            '... 198 further queries, every 30s, all unique labels of 40 chars, all under tunnel.evetell-cdn.example',
            'authoritative NS for evetell-cdn.example: ns1.evetell-infra.invalid (registered 3 days ago)',
          ].join('\n'),
        },
      ],
    },
  },

  // ---- Investigation — Triage Decisions & Escalation (2) ----
  {
    topic: 'Investigation — Triage Decisions & Escalation',
    q: 'The malware alert below comes from the vulnerability-scanning appliance. Classify it correctly.',
    options: [
      'False positive — the file does not really exist',
      'True positive — the server is infected with malware',
      'Benign true positive — the behavior genuinely happened but is authorized scanner behavior; document what made it benign so detection engineering can exclude it',
      'Duplicate — close it without a note',
    ],
    answer: 2,
    explain: 'The scanner really did write and execute that payload file — it is not a false positive — but the behavior is authorized security tooling, so it is a benign true positive (BTP). The professional close-out records the exact reason (tool, owner, path) — those reason codes are what detection engineering uses to build safe exclusions, and misclassifying it as TP would trigger pointless containment.',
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
      'The alert ID — escalations must open with the ticket number',
      'What you are asking the next tier to do — there are no recommended next steps, and no verification or enrichment is recorded, so L2 cannot continue without redoing the work',
      'The user\u2019s phone number',
      'The SOC\u2019s SLA policy reference',
    ],
    answer: 1,
    explain: 'A complete escalation package lets the receiving tier continue with zero re-work: alert IDs, assets/users in scope, what was verified and how (queries run), enrichment verdicts with sources, hypothesis, actions taken, and recommended next steps. This note has none of the middle — it is a title and an opinion. Adding the alert ID alone would still leave L2 blind.',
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
  // ---- Investigation — Lateral Movement (2) ----
  {
    topic: 'Investigation — Lateral Movement',
    q: 'The process-creation events below span two hosts. What do they establish, and where do you pivot next?',
    options: [
      'PsExec-style remote service execution (T1021.002-pattern) moving from ADMIN-WS-05 to FILE-02 — pivot on ADMIN-WS-05\u2019s earlier activity and the account used',
      'A legitimate software deployment — IT pushed an agent',
      'DNS misconfiguration — the hosts were resolving each other',
      'Nothing — 7045 and 4688 events never correlate with movement',
    ],
    answer: 0,
    explain: 'The chain is textbook remote-service lateral movement: admin share file copy (ADMIN-WS-05 → FILE-02, ipc$/admin$ writes), a new service (7045, svclike name, 4624 service install), then the service spawning whoami and net commands as SYSTEM. Pivot: which account performed the copy (4624/4625 on FILE-02), and what ADMIN-WS-05 did before 22:41 (how did that workstation get the credential?).',
    caseFile: {
      scenario: 'EDR flagged a new service on FILE-02 (a file server). You pull the surrounding events from both hosts.',
      artifacts: [
        {
          label: 'FILE-02 — Windows events around 22:41 UTC (synthetic training data)',
          kind: 'winevent',
          content: [
            '22:41:07  4624  LogonType=3  Account=NORTHWIND\\tadmin  SourceIP=10.12.3.5 (ADMIN-WS-05)  LogonId=0x3B11E2',
            '22:41:09  5145  ShareAccess: \\\\FILE-02\\ADMIN$  Client=ADMIN-WS-05  Write=svclike.exe',
            '22:41:10  7045  ServiceName=WinSvcHelper  BinaryPath=%COMSPEC% /c \\\\ADMIN-WS-05\\c$\\tools\\svclike.exe',
            '22:41:12  7045  ServiceName=WinSvcHelper  StartMode=auto  Account=LocalSystem',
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
      'Scope is only the last server touched — earlier logons were probably glitches',
      'Scope is the originating workstation and all three destination servers — a single account hitting multiple hosts in seconds is a scripted pattern; each destination needs its 4688/7045/4625 history checked, and the workstation needs its own timeline',
      'Scope is the account only — reset the password and the incident is closed',
      'Scope cannot be determined from Windows events',
    ],
    answer: 1,
    explain: 'Machine-speed sequential logons (three hosts in 40 s) are automation, not a human walking between servers — the pattern of WMI remote execution with WmiPrvSE as parent confirms tooling. Correct scope: originating workstation (where did the execution start, what else ran there) plus EVERY destination the account touched (each needs process-creation, service-install and auth-failure history — failed attempts reveal what the script tried). A password reset is one containment action, not the scope.',
    caseFile: {
      scenario: 'Alert "IMPOSSIBLE-SPEED: service account touched multiple hosts". svc-deploy\u2019s baseline is: authenticates only to BUILD-01 from the build controller.',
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
            '03:09:44  powershell.exe -w hidden -c "1..3 | % { Invoke-WmiMethod -ComputerName $targets[$_] Win32_Process \u0027cmd /c quser\u0027 }"',
            '03:10:58  WmiPrvSE.exe → cmd.exe → quser   (parent chain: WmiPrvSE — no console parent)',
          ].join('\n'),
        },
      ],
    },
  },

  // ---- Investigation — Identity Attacks (2) ----
  {
    topic: 'Investigation — Identity Attacks',
    q: 'The Kerberos ticket requests below triggered an identity alert. What is happening?',
    options: [
      'Normal application service-ticket churn',
      'Kerberoasting — one host requesting RC4 tickets for many high-value SPNs; the TGS tickets can be cracked offline to recover service-account passwords',
      'A misconfigured load balancer duplicating requests',
      'Password spraying against the krbtgt account',
    ],
    answer: 1,
    explain: 'Kerberoasting asks for service tickets (4769) for as many crackable SPNs as possible; encryption type 0x17 (RC4) is the giveaway because RC4 tickets are cheap to crack offline, and the request source here is a workstation, not the application servers that normally use these SPNs. Response: identify the requester (host 10.44.7.71 — the same subnet as the earlier svc-sql anomaly), rotate the targeted service accounts\u2019 passwords (prefer gMSA going forward), and assess what those accounts can reach.',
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
      'Routine directory maintenance — close as benign',
      'A failed replication attempt from a misconfigured new DC',
      'DCSync — a member workstation impersonating replication (DS-Replication-Get-Changes-All) to dump the entire directory, including password hashes. Contain the workstation, assume all credentials exposed, and plan forced resets including krbtgt twice',
      'An antivirus scan reading the directory',
    ],
    answer: 2,
    explain: 'Event 4662 with AccessMask 0x1130 / DS-Replication-Get-Changes-All requested by a machine account that is not a domain controller is DCSync — the attacker asked AD to hand over replication data (every user\u2019s hash). This is credential-state compromise, not one-account compromise: contain the source machine, reset affected credentials in priority order, and follow the organization\u2019s krbtgt double-reset procedure. "Only one host logged on" readings miss that replication access is itself the exfiltration.',
    caseFile: {
      scenario: 'Alert "REPL-ACCESS-ANOMALY" on DC-01. The workstation WS-IT-09 is NOT a domain controller.',
      artifacts: [
        {
          label: 'DC-01 — directory-service access events (synthetic training data)',
          kind: 'winevent',
          content: [
            '04:17:22  4662  Operation=Replica Get Changes  ObjectClass=domainDNS',
            '          SubjectUserName=WS-IT-09$  AccessMask=0x1130',
            '          Properties: DS-Replication-Get-Changes-All; DS-Replication-Get-Changes',
            '04:17:24  4662  (same, repeated 41 times over 6 minutes)',
            '          → the workstation pulled replication data for the whole domain',
            'context: WS-IT-09$ had no prior directory-service access in 90 days',
          ].join('\n'),
        },
      ],
    },
  },

  // ---- Investigation — Persistence & Malware (2) ----
  {
    topic: 'Investigation — Persistence & Malware',
    q: 'Three persistence mechanisms reference the same binary (events below). What does the correlation establish and what does eradication require?',
    options: [
      'One persistence mechanism — remove the Run key and the host is clean',
      'Nothing new — three events about one file are duplicates',
      'A multi-mechanism persistence strategy — eradication must remove ALL of them (Run key, scheduled task, service), the binary itself, and any credentials the implant had access to; killing the live process removes none of it',
      'The binary is legitimate — three separate registrations prove IT installed it',
    ],
    answer: 2,
    explain: 'Registering the same implant through Run key + scheduled task + service is deliberate redundancy: remove any one and the others resurrect it. Eradication means every mechanism gone plus the payload plus credential rotation — the implant ran as the user and LocalSystem, so anything it could read is considered exposed. This is the "mechanism of return" question: the host is only clean when the attacker has no automated way back in.',
    caseFile: {
      scenario: 'You are working a confirmed implant on FILE-03. Three artifacts reference the same sha256 8a3f...c21.',
      artifacts: [
        {
          label: 'FILE-03 — persistence artifacts (synthetic training data)',
          kind: 'registry',
          content: [
            'Run key: HKCU\\...\\CurrentVersion\\Run → "OneDriveSyncHelper" = C:\\Users\\svc\\AppData\\Roaming\\svchostc.exe',
          ].join('\n'),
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
      'Clean — only 3 of 68 engines flag it, majority rules',
      'Wait for more engines to report before deciding',
      'Malicious — the behavioral evidence (unsigned binary in a user path, fresh C2 domain in the sandbox network log) outweighs the detection ratio; VT scores are votes that lag hours behind new samples',
      'Benign true positive — the user downloaded it intentionally',
    ],
    answer: 2,
    explain: 'Detection ratios on fresh samples are near-meaningless: engines need hours to days to add signatures, so 3/68 on a 2-hour-old sample says "new", not "clean". The sandbox gives you the real evidence — unsigned binary written to a user-writable path, DNS resolved to a 2-day-old domain, beacon POSTs during detonation. Behavior beats signature votes. The benign-true-positive option fails because nothing here is authorized tooling.',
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
            'dropped to:  %APPDATA%\\Roaming\\ChromeUpd\\ (user-writable)',
          ].join('\n'),
        },
      ],
    },
  },

  // ---- Investigation — Timeline & Scoping (2) ----
  {
    topic: 'Investigation — Timeline & Scoping',
    q: 'The cross-host event chain below is one incident. Which statement identifies patient-zero evidence and the correct scope?',
    options: [
      'FILE-02 is patient zero — it was contacted last',
      'The phishing delivery + macro execution on FIN-WS-221 at 10:14 is patient zero; scope = FIN-WS-221 plus every host the svc-sql credential subsequently touched (WS-4471\u2019s logons, SQL-01) and the C2 infrastructure for blocking',
      'The domain controller — everything touches AD eventually',
      'The proxy — all traffic passes through it',
    ],
    answer: 1,
    explain: 'Patient zero is where the chain STARTS with evidence, not where the most damage lands: the reported phish delivered at 10:10, WINWORD spawning encoded PowerShell at 10:14:01, the dropper 10:15, first beacon 10:16. Forward-scoping then follows the credential: svc-sql used from WS-4471 (14:02), Kerberoast attempts from the same workstation (10:41 next day), 4769/4662 anomalies. Backward check completes it: WS-4471\u2019s history before 10:10 for any earlier access.',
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
      'The host was offline all week',
      'The host is compromised and deleted its logs',
      'Nothing yet — "no events" and "no telemetry" look identical; verify the host actually ships that log source (forwarder health) before treating emptiness as evidence',
      'The SIEM is down — retry tomorrow',
    ],
    answer: 2,
    explain: 'Zero results has at least four causes: host idle, telemetry broken (forwarder/agent dead), wrong index/timezone, or genuine absence of activity — and you cannot rank them without a telemetry check. The professional move: confirm the host has healthy data in a different index or a longer window, THEN interpret emptiness. Treating "no logs" as "no activity" is one of the most common scoping errors an L2 makes.',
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

  // ---- Investigation — Response Decisions (2) ----
  {
    topic: 'Investigation — Response Decisions',
    q: 'The events below show ransomware staging on FILE-04. Choose the correct FIRST containment action.',
    options: [
      'Power off FILE-04 immediately to stop the encryption',
      'Delete the attacker\u2019s archive file to protect the data',
      'Network-isolate FILE-04 (and block its share access) while keeping power on — contain the spread, preserve volatile evidence, then escalate to IR; powering off destroys memory evidence and deleting files destroys evidence of what was taken',
      'Wait for the nightly backup to complete before touching anything',
    ],
    answer: 2,
    explain: 'Ransomware staging (shadow-copy deletion, log clearing, archive creation) followed by SMB transfers means the attacker is both preparing encryption AND staging exfiltration. Containment is network isolation: cut the host off from shares and C2 while the OS keeps running, preserving RAM (encryption keys, injected processes) and on-disk evidence. Power-off is the classic wrong call — it destroys volatile memory evidence. Then IR takes over scoping every host the attacker\u2019s credentials can reach.',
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
            '23:40:15  smbclient-style outbound: FILE-04 → 203.0.113.145:443  4.1 GB  (exfil upload begins)',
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
    q: 'The Entra ID sign-in events below describe the finance director\u2019s account. What is the correct FIRST action?',
    options: [
      'Reset the password — that fixes session theft',
      'Revoke all refresh tokens/sessions AND remove the malicious inbox rule — stolen session cookies survive a password reset, and the attacker\u2019s persistence sits in the mailbox',
      'Enable MFA — the account clearly lacked it',
      'Block the country of the second sign-in tenant-wide',
    ],
    answer: 1,
    explain: 'AiTM phish harvests the session cookie, not the password: the attacker reuses the authenticated session, which is why the second sign-in satisfies MFA (it already holds the token). A password reset does NOT invalidate stolen refresh tokens in all flows — you revoke sessions/tokens AND apply the mailbox persistence fix (delete the hidden inbox rule, check forwarding). MFA is already satisfied as "satisfied by token" — enabling it changes nothing for cookie reuse.',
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
  // ---- Investigation — Detection Tuning (2) ----
  {
    topic: 'Investigation — Detection Tuning',
    q: 'The rule below false-positives weekly on an authorized CI agent. Which tuning change is the correct one?',
    options: [
      'Disable the rule until a better one exists',
      'Raise the threshold to 20 processes so the scanner burst fits under it',
      'Add a scoped exclusion — exact binary path + hash + service account, documented with owner and review date in the tuning ticket — keeping the rule live for everything else',
      'Exclude the whole host SCAN-01 from all process rules',
    ],
    answer: 2,
    explain: 'Tuning is engineering, not suppression: a scoped exclusion (exact path AND hash AND the service context) removes this one authorized behavior while the rule keeps firing on anything else — including an attacker who happens to run on SCAN-01. Host-wide exclusions and threshold inflation trade real coverage for quiet, and disabling hands the technique back to every attacker. Exclusions must be reviewable artifacts: owner, reason, expiry/review date.',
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
      'Exclude CommandLine contains "update" — that word only appears in software updates',
      'Exclude all processes under C:\\Users\\ (attackers never persist there)',
      'Exclude publisher=NorthwindIT signed binaries where parent=winlogon.exe AND CommandLine matches the documented agent pattern, with owner, reason and 90-day review — narrow, verifiable, expiring',
      'Lower severity to informational so analysts stop seeing it',
    ],
    answer: 2,
    explain: 'Safe exclusions are narrow (specific publisher + context), verifiable (checkable against a real owner), and expiring (re-reviewed). The first two are evasion gifts: attackers name binaries "update" constantly, and user-writable paths are the #1 malware landing zone. Severity-laundering is not tuning — it just hides the alert from people who would have looked at it, which is how real intrusions get missed.',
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

  // ---- Investigation — Rule Review (2) ----
  {
    topic: 'Investigation — Rule Review',
    q: 'Review the Sigma rule below before it merges to main. What is wrong with it?',
    options: [
      'The rule uses the wrong log source — 4688 is not a Windows event',
      'The condition is wrong: OR-ing "encoded_command" and "log_cleared" makes the rule fire on security-log clearing (a different behavior) instead of only the encoded PowerShell execution it documents — the alert title will lie to triage',
      'Sigma rules cannot reference Windows event IDs',
      'Nothing — YAML is valid so the logic is valid',
    ],
    answer: 1,
    explain: 'Detection-as-code reviews exist precisely because YAML validity says nothing about logic validity. This rule\u2019s documentation ("encoded PowerShell execution") does not match its OR condition, which also fires on event 1102 (log cleared) — so every log-clear event will page someone with a PowerShell alert title. Mislabeled detections destroy triage trust. Fix: separate selections with proper conditions (and is the encoded-command branch), or split into two rules with true titles.',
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
      'The field CommandLine does not exist in Windows logs',
      'CommandLine|startswith: "powershell" anchors at the START of the full command line — real events begin with the executable\u2019s path ("C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe ..."), so nothing matches. Use contains (or match the leaf binary) instead',
      'Sigma does not support startswith',
      'The severity is too low to alert',
    ],
    answer: 1,
    explain: 'Field modifiers change matching semantics: startswith compares against the beginning of the string, and 4688\u2019s CommandLine stores the full invocation — which almost always starts with the binary\u2019s path, never the bare process name. The rule therefore matches nothing while validating fine in CI. This is why efficacy testing (execute the real behavior, confirm the alert) is mandatory before a rule is called a detection.',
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

  // ---- Investigation — Hunt Analysis (2) ----
  {
    topic: 'Investigation — Hunt Analysis',
    q: 'Three hunt hypotheses are on the backlog. The telemetry inventory below shows what the SOC actually collects. Which hypothesis is executable TODAY?',
    options: [
      'H3 — every hypothesis is equally executable with a SIEM',
      'H1 — password-protected-archive delivery is fully covered by the mail gateway logs the SOC already ingests; H2\u2019s VLAN-9 has no sensor and H3\u2019s USB history needs EDR telemetry the fleet does not report yet — both are documented as coverage gaps first',
      'H2 — the missing VLAN sensor is just a detail',
      'H3 — USB mass-storage history is available from Windows event 4663',
    ],
    answer: 1,
    explain: 'Hunts are only executable when the telemetry to test the hypothesis exists — the first step of any hunt is verifying the data can answer the question. H1 maps onto collected logs end to end (gateway email logs). H2 requires east-west flow visibility on VLAN 9, which the inventory shows is unsensored, and H3 needs USB-storage device history the current EDR config does not report. The correct move is: run H1, open two coverage-gap tickets for H2/H3 (which is how hunts justify sensor spend).',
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
    q: 'The hunt table below summarizes one destination\u2019s traffic. Which verdict and next step are correct?',
    options: [
      'Normal backup traffic — 1,904 sessions over 6 hours is expected',
      'C2 beacon candidate — 60s ± 12s interval (CoV 0.20) with fixed ~2 KB payloads starting on day 1; next step: WHOIS/passive-DNS on the domain and endpoint attribution (which process owns the connections)',
      'Denial of service — block the destination and close',
      'Inconclusive — interval data can never support a verdict',
    ],
    answer: 1,
    explain: 'The interval statistics ARE the evidence: human and CDN traffic is irregular, machine beaconing is regular (60s ± 12s, coefficient of variation 0.20) with consistent payload size, and it began the day the domain was registered. Count alone would be misleading — the meaning is in the regularity. Next steps follow the pyramid of pain: attribute the infrastructure (WHOIS/passive DNS feeds detection), then find the owning process on the endpoint (EDR connection correlation) to scope the implant.',
    caseFile: {
      scenario: 'Hunt "machine-timed callbacks" produces a per-destination table for FILE-05 over 6 hours.',
      artifacts: [
        {
          label: 'Per-destination flow summary — FILE-05 (synthetic training data)',
          kind: 'netflow',
          content: [
            'dest: cdn-metrics-serve.com (203.0.113.145)  ASN: hosting provider',
            'first-seen: day the domain was registered (3 days ago)',
            'sessions: 1,904 over 6h   interval: 60s ± 12s (CoV 0.20)',
            'bytes:    1.9–2.2 KB outbound per session (fixed-size POSTs)',
            'compare:  kerberos bursts to DC-01 at 09:00/13:00 (business-hours app pattern, high variance)',
          ].join('\n'),
        },
      ],
    },
  },

  // ---- Investigation — Query Craft (2) ----
  {
    topic: 'Investigation — Query Craft',
    q: 'The SPL below is meant to find C2 beacons. What does it actually find, and what is its blind spot?',
    options: [
      'It finds beacons perfectly — nothing missing',
      'It finds the single busiest source IPs in 24h — volume, not periodicity. Low-and-slow beacons (one small connection every few minutes) never cross a 1000-connection threshold, so the exact pattern beacons use evades it; per-destination interval statistics are needed',
      'It finds DNS tunneling — the stats block aggregates domains',
      'It fails — SPL does not support "stats count by"',
    ],
    answer: 1,
    explain: 'stats count by src_ip ranks NOISE, not beacons: the busiest browsing host outranks a beacon making 1,440 tiny regular connections a day if the threshold is high enough, while a slow beacon at 0.5 connections/minute (720/day, split across bursts) stays invisible. Beacons are a TIMING signature — group by destination, compute inter-connection deltas, score regularity (low CoV). Volume queries answer "who is loudest", which is a different question.',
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
      'KQL cannot aggregate — summarize is unsupported',
      'summarize count() by UserId collapses each user to one row and loses WHEN the rule was created and its parameters; first-seen needs arg_min(TimeGenerated, *) (or make-set) so the earliest event\u2019s full context survives the aggregation',
      'OfficeActivity is the wrong table for inbox rules',
      'Nothing — count() by UserId is the standard pattern',
    ],
    answer: 1,
    explain: 'Aggregation discards detail: count() by UserId answers "how many" and silently drops timestamps and rule parameters — exactly the evidence a BEC hunt needs (which rule, created when, forwarding where). arg_min(TimeGenerated, *) returns the earliest row with ALL its fields. This is the classic aggregation trap: summarize is lossy by design, so decide which evidence you must keep before writing the summarize line.',
    caseFile: {
      scenario: 'Hunt "hidden inbox rules" — the analyst\u2019s query and the evidence requirement:',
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

  // ---- Investigation — Coverage Gaps (2) ----
  {
    topic: 'Investigation — Coverage Gaps',
    q: 'The coverage matrix below maps the SOC\u2019s current detections (D) and hunt coverage (H). Which technique is the priority detection gap?',
    options: [
      'T1059.001 (PowerShell) — it has the most detections',
      'T1555 (credentials from password stores) — no detection AND no hunt covers it anywhere in the matrix',
      'T1003 (OS credential dumping) — a hunt exists, so it is covered',
      'T1053 (scheduled task) — one detection is enough to close the gap',
    ],
    answer: 1,
    explain: 'Coverage math is simple: a technique with neither a detection nor an active hunt is invisible to the SOC. T1555 has zero coverage in every row of the matrix, while the others have at least one control (T1003\u2019s hunt is weaker than a detection but it is coverage; T1053 has a detection). The deliverable from this reading is a prioritized detection request for T1555 — plus, if the data exists, an interim hunt hypothesis.',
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
      'The test failed — rerun it until the alert fires',
      'The rule matches a different procedure than the test exercised (path-anchored match), so the technique has a confirmed procedural coverage gap — file a detection request with the test evidence and add an interim hunt',
      'Purple-team tests never produce alerts by design',
      'The rule is fine — CI validation proves coverage',
    ],
    answer: 1,
    explain: 'Efficacy is proven by executing the real behavior and observing the alert — a passed CI unit test only proves the rule compiles and matches a synthetic string. Here the live behavior used a different command-line shape than the rule\u2019s anchored match, so the technique is uncovered in practice even though a "covering" rule exists. The professional output is a detection request (behavior, evidence, suggested logic) plus an interim hunt — never quietly rerunning the test until it matches the rule.',
    caseFile: {
      scenario: 'Purple team runs T1059.001 via "pwsh.exe" (PowerShell 7) with an encoded command; the SIEM shows no alert. The supposedly-covering rule:',
      artifacts: [
        {
          label: 'rule + test evidence (synthetic training data)',
          kind: 'rule',
          content: [
            'rule PS-Execution (D1):  EventID 4688 AND CommandLine|startswith "C:\\\\Windows\\\\System32\\\\WindowsPowerShell"',
            'test executed:          "C:\\\\Program Files\\\\PowerShell\\\\7\\\\pwsh.exe" -nop -enc SQBFAFgA',
            'CI unit test:           passes (synthetic string "powershell -enc" matched)',
            'SIEM during test:       4688 events for pwsh.exe present, zero alerts',
          ].join('\n'),
        },
      ],
    },
  },
]

// ---------------- Specialist · NET-401 Wire (5 cases) ----------------

export const INV_WIRE: ExamQuestion[] = [
  {
    topic: 'Investigation — C2 Reconstruction',
    q: 'The Zeek-style connection summary below is from one internal host. What does the evidence establish?',
    options: [
      'A healthy web application talking to its CDN',
      'An automated uploader run by the backup team',
      'Periodic fixed-size POST callbacks to freshly registered infrastructure — a machine relationship consistent with C2 beaconing; reconstruct the owning process next',
      'A port scan of the destination server',
    ],
    answer: 2,
    explain: 'Four facts compound: interval regularity (60s ± 5s — machine timing), fixed payload size (~2 KB POSTs, not varied human traffic), destination freshness (domain registered 3 days ago on a hosting ASN), and persistence through off-hours. Each alone is explainable; together they form the beacon signature. The next reconstruction step is endpoint-side: which process owns these connections (EDR/agent correlation), because the wire alone cannot name the program.',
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
      'High-cardinality subdomains with TXT queries to one authoritative nameserver = DNS tunneling — the labels carry encoded data outbound; confirm by checking the TXT record contents and block the zone',
      'A browser prefetching subdomains of a CDN',
      'Round-robin DNS load balancing across the A records',
      'DNSSEC key rotation noise',
    ],
    answer: 0,
    explain: 'The fingerprint of DNS tunneling: unique, long, high-entropy labels under ONE attacker zone, TXT record types (tunnels shuttle data in TXT responses), one authoritative NS the attacker controls, and query volume far exceeding any legitimate use of that zone. Browsers never invent subdomains — a CDN\u2019s hostnames are finite and stable, not 40-character unique blobs per query. Blocking the zone and auditing the owning process is the response.',
    caseFile: {
      scenario: 'Sensor DNS logs for HOST-FIN-07, 14:02–14:12 UTC:',
      artifacts: [
        {
          label: 'dns.log — HOST-FIN-07 (synthetic training data)',
          kind: 'dns',
          content: [
            '14:02:11  A?    q7xk2m9fj3d0k1la.tunnel.evetell-cdn.example  → 203.0.113.145',
            '14:02:41  TXT?  z8xw4n2c7v1b5m3q.tunnel.evetell-cdn.example',
            '... 198 queries in 10 minutes, each label unique, 40 chars, base32, TTL honored 30s',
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
      'Routine admin file maintenance from FILE-02',
      'Lateral movement: ADMIN-WS-05 mounted admin shares and copied a service binary to FILE-02 and APP-01 — the SMB write + service-install sequence is the T1021.002-pattern; timeline shows ADMIN-WS-05 first, so it is the mover\u2019s origin',
      'Backup replication between servers',
      'A virus scan reading remote files',
    ],
    answer: 1,
    explain: 'Admin-share writes (ADMIN$/IPC$) followed by remote service creation and SYSTEM-context command execution is the remote-service lateral movement pattern — and the direction matters: ADMIN-WS-05 is the client in every write, first-seen earliest, while FILE-02 and APP-01 only receive. Backup replication would use dedicated service accounts between servers, not a workstation writing executables.',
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
            '22:41:07  4624 Type=3 tadmin from ADMIN-WS-05',
            '22:41:10  7045 WinSvcHelper installed (svclike.exe)',
            '22:41:14  4688 svclike.exe → whoami /all  (SYSTEM)',
          ].join('\n'),
        },
        {
          label: 'First-seen ordering (synthetic)',
          kind: 'other',
          content: 'ADMIN-WS-05 share activity begins 22:39:52 — 90 seconds before any destination-side event',
        },
      ],
    },
  },
  {
    topic: 'Investigation — Packet Evidence',
    q: 'The TLS metadata below is one session from HOST-FIN-07. What does the fingerprint mismatch indicate?',
    options: [
      'Encrypted traffic cannot be analyzed — no verdict is possible',
      'The User-Agent claims a browser but the JA3/JA4 fingerprint matches a scripting client (curl-like) — the client is lying about what it is, which corroborates automated C2 tooling',
      'The server is misconfigured',
      'The session is definitely benign because the certificate is valid',
    ],
    answer: 1,
    explain: 'TLS client hello fields (cipher order, extensions, ALPN) form a fingerprint that an imposter cannot freely fake: a real Chrome fingerprint does not look like curl\u2019s. When the HTTP User-Agent says "Mozilla/5.0" but JA3/JA4 matches a scripting client, the client is masquerading — attacker tooling routinely spoofs browser UAs while their TLS stacks betray them. Valid certificates prove nothing about the client\u2019s identity; C2 frequently rides valid certificates.',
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
            'cert: valid (Let\u0027s Encrypt, issued 2 days ago for cdn-metrics-serve.com)',
            'baseline: all other FIN-07 TLS sessions carry Chrome JA3 matching the installed browser',
          ].join('\n'),
        },
      ],
    },
  },
  {
    topic: 'Investigation — Packet Evidence',
    q: 'The flow summary below shows one internal host\u2019s outbound behavior. What is it?',
    options: [
      'A vulnerability scan run by the security team',
      'Normal peer-to-peer media traffic',
      'A sequential TCP SYN scan — thousands of SYNs to unique ports with near-zero completion is reconnaissance; internal source makes it higher-priority than an external scan because it means hands are already inside',
      'A SYN flood denial-of-service attack against the internet',
    ],
    answer: 2,
    explain: 'SYN-only connections to thousands of distinct ports with almost no completed handshakes is the scan signature (the scanner never finishes the 3-way handshake). Internal scanning is more serious than external weather: it implies a compromised or rogue device enumerating the network for targets. A scan BY the security team is verifiable out-of-band (scanner IP, schedule) — always check before escalating, but verify, do not assume.',
    caseFile: {
      scenario: 'Flow summary for IT-WS-33 (an IT workstation), 02:00–02:11 UTC:',
      artifacts: [
        {
          label: 'flow summary — IT-WS-33 → internal /16 (synthetic training data)',
          kind: 'netflow',
          content: [
            'SYN packets: 17,203 to 17,203 unique host:port pairs',
            'completed handshakes:  6 (0.03%)',
            'ports: sequential sweep 1–10000 per host   interval: ~40 SYNs/second',
            'no RST/FIN teardown — connections abandoned',
            'security-team scan schedule: none scheduled tonight',
          ].join('\n'),
        },
      ],
    },
  },
]

// ---------------- Specialist · CLOUD-401 (5 cases) ----------------

export const INV_CLOUD: ExamQuestion[] = [
  {
    topic: 'Investigation — Cloud Sign-in Evidence',
    q: 'The Entra ID sign-in events below are for a finance director traveling in Country A. Which verdict and first action are correct?',
    options: [
      'Normal travel — close as benign true positive',
      'Session/token theft (AiTM pattern) — the second sign-in is from a hosting ASN with an unknown device and inherits the MFA claim; first action is revoking all sessions/refresh tokens, not just resetting a password',
      'A failed sign-in attempt — no action needed',
      'MFA is broken tenant-wide — escalate to the identity team only',
    ],
    answer: 1,
    explain: 'The killer detail is not geography — it is "MFA satisfied by previously satisfied claim" on an UNKNOWN device from a hosting ASN: an AiTM phish harvested the session and replayed the token, which legitimately carries the MFA claim. Country A vs B alone would be explainable travel; the device/ASN/claim pattern is not. Revoke sessions and refresh tokens first (a password reset alone leaves stolen refresh tokens valid), then audit the mailbox.',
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
      'It does not — a successful sign-in is by definition authorized',
      'It matters because legacy protocols (POP/IMAP/SMTP AUTH) do not support MFA — basic-auth success on an MFA-enforced account means the password was likely phished or sprayed, and the protocol bypassed the tenant\u2019s MFA control entirely',
      'It matters only if the country is unusual',
      'POP sign-ins are always service accounts',
    ],
    answer: 1,
    explain: 'Legacy authentication predates modern MFA flows: POP/IMAP/SMTP AUTH accept username+password with no second factor, so every "MFA-enforced" tenant with legacy auth enabled still has an MFA bypass. A successful basic-auth POP sign-in for a user account (not a known service mailbox) from a hosting IP is therefore a compromise signal. Response: investigate the source and any mail access, disable legacy auth tenant-wide, and check Conditional Access policies for legacy-auth gaps.',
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
      'The username format',
      'The combination: Tor exit + non-compliant unknown device + new country for this user + interactive success — a fully authenticated session from anonymity infrastructure on an unmanaged device is an account-takeover signature regardless of the valid password',
      'The sign-in time of day',
      'The browser version string',
    ],
    answer: 1,
    explain: 'Any ONE detail can be explainable; the pattern is not. Tor exit + unregistered non-compliant device + a country the user has never signed in from + successful interactive auth = someone with the password (or token) is deliberately hiding their origin. The valid password is not exculpatory — credentials get phished, sprayed and bought. Response: revoke sessions, force re-auth, investigate what the session touched (audit logs), and check for new app consents.',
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
      'Benign — inbox rules are common and users create them daily',
      'BEC persistence — a hidden forwarding rule to an external domain plus delete-on-arrival is the attacker keeping mail theft alive; remove the rule and forwarding, revoke sessions, then audit for what was already forwarded',
      'A sync artifact from the mail client — no action',
      'Close and wait for the user to report it',
    ],
    answer: 1,
    explain: 'The rule combination is the BEC signature: auto-delete/move-to-deleted on security-relevant subjects (invoice, payment) plus external forwarding (often hidden at mailbox level) — the attacker deletes their tracks from the mailbox view while shipping every relevant message out. Rules like this survive the user\u0027s awareness entirely. Actions: remove rule + forwarding, revoke tokens, audit what has ALREADY been forwarded (dwell time matters more than the rule itself), and notify finance to verify any payment requests.',
    caseFile: {
      scenario: 'M365 Unified Audit Log, mailbox fin-director:',
      artifacts: [
        {
          label: 'M365 UAL — mailbox fin-director (synthetic training data)',
          kind: 'm365',
          content: [
            '10:14:02  New-InboxRule   Name=".."   Client=IMAP (not Outlook UI)',
            '          conditions: subject contains "invoice" OR "payment" OR "wire"',
            '          actions: MoveToDeletedItems, MarkAsRead',
            '10:14:05  Set-Mailbox     ForwardingSmtpAddress=smtp:fin.reports@evetell-shipping.com',
            '          HideFromHelpers: TRUE   ← hidden forwarding',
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
      'Approve it — the admin consent prompt means someone vetted it',
      'Illicit OAuth grant — a third-party app with Mail.ReadWrite application permissions reads mail WITHOUT user sign-ins; revoke the consent and disable the service principal, then audit Graph/mail-access logs for what it already read',
      'Ignore it — app consents cannot read mail',
      'Just rename the app so users do not trust it',
    ],
    answer: 1,
    explain: 'Application-permission OAuth grants are persistence-grade access: the app holds Mail.ReadWrite across mailboxes and authenticates with its own credentials, no user password or session involved — which is why session revocation does not touch it. The response is to cut the grant (revoke consent, disable/delete the service principal, rotate its credentials) and then audit Graph audit logs for mail reads already performed. Consent phishing works precisely because one click grants this.',
    caseFile: {
      scenario: 'Azure/M365 audit log, 11:02 UTC:',
      artifacts: [
        {
          label: 'M365/Azure audit — consent grant (synthetic training data)',
          kind: 'cloudtrail',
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
]

// ---------------- Specialist · DET-401 (5 cases) ----------------

export const INV_DET: ExamQuestion[] = [
  {
    topic: 'Investigation — Sigma Review',
    q: 'The Sigma rule below is in review before the detection-as-code pipeline deploys it. What is the defect?',
    options: [
      'YAML indentation is invalid',
      'The field `event_id` is not the backend\u2019s mapped name for the Windows event ID (the pipeline maps `EventID`) — as written the rule compiles but matches nothing; the schema/lint gate must catch unmapped fields before deploy',
      'Sigma does not support `|contains`',
      'The level is set too low',
    ],
    answer: 1,
    explain: 'Field-name drift between rule and backend mapping is the classic silent failure: the rule is valid YAML, passes CI, deploys — and never fires, because `event_id` resolves to a field that does not exist in the backend\u0027s normalized schema. This is exactly what detection-as-code gates are for: a schema check against the backend\u0027s field map rejects unmapped fields at review time, and an efficacy test against real telemetry catches the rest.',
    caseFile: {
      scenario: 'Pull request — new rule for the Windows backend. The pipeline\u2019s field map normalizes to `EventID`, `CommandLine`, `User`:',
      artifacts: [
        {
          label: 'reg_persistence_attempt.yml (synthetic training data)',
          kind: 'rule',
          content: [
            'title: Registry Run Key Persistence Attempt',
            'logsource:  product: windows  category: process_creation',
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
    q: 'Review the Sigma logic below. Which events match?',
    options: [
      'Every 4688 process creation, regardless of content — the bare `CommandLine: null` value matches all rows',
      'Only 4688 events whose single CommandLine field contains BOTH "vssadmin" AND "delete" in any order and position — `|contains|all` is an AND over the value list inside one field',
      'Events containing "vssadmin" OR "delete" — `all` is an OR alias',
      'Nothing — `|contains|all` is not a valid Sigma modifier',
    ],
    answer: 1,
    explain: 'The `all` modifier changes the value list from OR (any) to AND (every): each listed value must appear in the field. Order and position do not matter for contains, so "delete shadows... vssadmin" and "vssadmin ... delete shadows" both match. Reading modifiers precisely is the core skill of rule review — misreading AND/OR semantics is how rules that look right silently over- or under-match.',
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
      'It removes nothing — filters are documentation only',
      'It over-filters: excluding every CommandLine containing "legitcorp" means any attacker command that simply includes that string (e.g. a fake share path) evades the rule — the filter trades coverage for noise reduction without verifying the exclusion is attacker-proof',
      'It makes the rule fire twice',
      'It only filters on weekends',
    ],
    answer: 1,
    explain: 'Filters are live logic, not comments: `filter exclude` removes every matching event from the result set. The proposed filter is content-based on an attacker-controllable string — an attacker who learns the exclusion pattern (trivial: it ships in the rule, and rules leak in reports) embeds "legitcorp" in their command line and walks past the detection. Safe filters exclude by verified, attacker-uncontrollable context: signed publisher, exact documented binary path, specific service account.',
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
    q: 'A rule\u0027s tuning ticket proposes the exclusions below. Which one creates the WORST evasion risk?',
    options: [
      'Exclude publisher=NorthwindIT AND parent=winlogon.exe AND binary=nwagent.exe, 90-day review',
      'Exclude host=SCAN-01 AND process=vulnscan-engine.exe (hash-pinned), 90-day review',
      'Exclude CommandLine|contains: "temp" — so nothing that mentions temp ever alerts again, on any host',
      'Exclude user=svc-backup AND service context, documented',
    ],
    answer: 2,
    explain: 'Content-based wildcards on attacker-controllable strings are evasion gifts: droppers land in temp paths by definition, so an exclusion that suppresses anything mentioning "temp" silences the exact behavior the rule was built to catch — on every host, forever, with no review date. The scoped exclusions (publisher+hash+context, pinned scanner) each bind to verified, hard-to-spoof facts and expire.',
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
      'The test was run on a Tuesday',
      'The exclusion was added straight to the live rule without a version bump, change record or documented reason — an undocumented, unversioned exclusion is indistinguishable from an attacker-planted blind spot in an audit',
      'The analyst used the wrong test host',
      'The rule name was not capitalized',
    ],
    answer: 1,
    explain: 'Detection-as-code exists so every blind spot is a reviewable artifact: a change record stating WHO excluded WHAT, WHY, with what evidence, plus a version bump so the change is diffable and reversible. An edit applied straight to production with no record means the next reviewer (or auditor, or incident responder reconstructing why a missed attack was missed) cannot distinguish deliberate tuning from a planted exclusion. The efficacy evidence itself is good practice — the missing governance is the violation.',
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
]

// ---------------- Specialist · CTI-401 (5 cases) ----------------

export const INV_CTI: ExamQuestion[] = [
  {
    topic: 'Investigation — Intel Pivoting',
    q: 'A report hands you the IOC set below. Which pivot gives the SOC the most durable detection value?',
    options: [
      'Block the two file hashes — fastest and most durable',
      'Pivot the C2 domain through passive DNS/WHOIS for the registration-and-hosting pattern — infrastructure patterns (registrar, NS naming, ASN, fresh-registration cadence) survive attacker infrastructure rotation, while hashes are the cheapest thing in the pyramid of pain for an attacker to change',
      'Wait for the vendor\u2019s next report',
      'Block the victim sector name in the firewall',
    ],
    answer: 1,
    explain: 'The pyramid of pain orders pivots by attacker cost: hashes are free to swap, domains/IPs are cheap, but infrastructure patterns (same registrar, NS naming scheme, hosting ASN, registration cadence) and TTPs are expensive to change. A pattern-based detection (freshly registered domain + hosting ASN + the observed beacon shape) keeps catching this actor after every infrastructure rotation. Hashes belong in blocklists too — as tactical hygiene, not as the strategic deliverable.',
    caseFile: {
      scenario: 'The report\u2019s IOC appendix (synthetic training data):',
      artifacts: [
        {
          label: 'Report appendix — IOCs (synthetic)',
          kind: 'other',
          content: [
            'hashes:  e77d...9f4 (dropper), 8a3f...c21 (implant)',
            'C2:      cdn-metrics-serve.com → 203.0.113.145',
            'pattern: domain registered 3 days before first beacon; NS ns1.<actor-zone>.invalid;',
            '         hosting ASN AS14061; Let\u0027s Encrypt cert issued at registration',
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
      'Three unrelated indicators',
      'A typed relationship chain: the IP indicator indicates the malware, and the malware uses the T1059 attack-pattern — turning a static IOC into behavior-based detection guidance',
      'A TAXII server configuration',
      'An incident report with timestamps',
    ],
    answer: 1,
    explain: 'STIX objects are valuable because of their relationships: `indicator → indicates → malware` and `malware → uses → attack-pattern` connect an observable to behavior, which is what you detect on. Reading the bundle as "three separate strings" misses the point — the relationship graph is the intelligence. This chain tells detection engineering exactly what behavior to cover, and tells analysts what other observables to pivot for.',
    caseFile: {
      scenario: 'STIX 2.1 bundle (synthetic training data):',
      artifacts: [
        {
          label: 'STIX bundle (synthetic)',
          kind: 'other',
          content: [
            '[indicator]   pattern: "[ipv4-addr:value = \u0027203.0.113.145\u0027]"',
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
      'Trust the feed with the bigger brand',
      'Average the verdicts — one malicious out of two means 50% malicious',
      'Weigh source reliability and recency, gather your own evidence (sandbox detonation), document BOTH verdicts with sources and timestamps — a documented disagreement with evidence beats a silently chosen winner',
      'Treat it as clean until two sources agree it is malicious',
    ],
    answer: 2,
    explain: 'Feed disagreement is normal — feeds differ in collection, timeliness and labeling standards. Adjudication is a documented process: check each source\u2019s reliability (A1–F6 Admiralty-style), recency, and whether their claim is behavioral or hearsay; then produce your own verdict from detonation and context, and record BOTH upstream verdicts with dates so the next analyst can re-verify. Silently picking a winner (or averaging) destroys the audit trail.',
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
      'Attribution confirmed: actor X committed all three incidents',
      'The shared infrastructure pattern and TTP ordering support a common-actor hypothesis at moderate confidence — stated with confidence language and evidence, NOT as confirmed attribution; convergent traits are indicators, not proof',
      'The incidents must be unrelated because they hit different departments',
      'The traits prove a supply-chain attack',
    ],
    answer: 1,
    explain: 'Intelligence products distinguish what evidence shows from what it suggests: matching registrar, NS naming, fresh-domain cadence, identical beacon shape and TTP order is convergent evidence that justifies "likely the same actor" at moderate confidence — and every caveat is explicit (these traits are also copyable; infrastructure reuse could be a different crew buying the same service). Flat attribution claims outrun the evidence and are how intelligence products get burned.',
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
      'As fact — publish detections immediately',
      'As a collection lead, not a fact: grade it low-reliability/unconfirmed (single uncorroborated source, no technical detail), add watch items for the claimed indicators, and brief stakeholders with the uncertainty explicit',
      'Ignore and delete — uncorroborated intel is worthless',
      'Escalate to executives as an active threat',
    ],
    answer: 1,
    explain: 'Admiralty-style grading exists exactly for this: a single, uncorroborated, technically-thin source scores low reliability regardless of how exciting the claim is. The professional handling keeps it in the cycle as a LEAD — watch items on the claimed indicators, a collection plan to corroborate or refute — while stakeholder products state the uncertainty explicitly. Neither over-reaction (executive escalation, instant detections) nor dismissal (delete) uses the source correctly.',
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
]
