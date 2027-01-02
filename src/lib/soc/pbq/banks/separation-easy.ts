// ============================================================
// PBQ separation bank — easy / SOC Foundations (L1, ids 13-24).
// Server-only rubrics. Type order is shifted by one against the
// original bank so each mode half (even/odd slots) holds all 12
// interaction types once the 24-item pool splits disjointly.
// Every item is a self-contained scenario: no fact needed to
// answer one item lives in another item (or the other half).
// All evidence is synthetic training data authored for this exam.
// ============================================================
import type { PbqBank } from '../types'

export const EASY_PBQ_SEPARATION: PbqBank = [
  // 13 — order-steps: handling a user-reported phishing email
  {
    id: 'easy-pbq-13',
    type: 'order-steps',
    topic: 'Triage & Escalation Craft',
    points: 15,
    stem: 'A finance clerk forwards a suspicious "payment overdue" email to the SOC mailbox and says she clicked the link but typed nothing. Put your handling steps in the order you would actually do them.',
    exhibit: {
      scenario: 'The report arrives at 09:41. The clerk is still at her desk and the message is still in her inbox.',
      artifacts: [
        {
          label: 'User report (synthetic training data)',
          kind: 'email',
          content: [
            'From: d.osei (Accounts Payable)',
            '"I clicked the invoice link at about 09:35. A login page opened but looked wrong, so I closed it without typing my password. The email is still in my inbox. Do I need to do anything else?"',
          ].join('\n'),
        },
      ],
    },
    steps: [
      { id: 'search-mail-gateway', text: 'Search the mail gateway for other recipients of the same message and purge unopened copies' },
      { id: 'thank-reporter-tell', text: 'Thank the reporter, tell her not to click again or delete the message, and keep her workstation online' },
      { id: 'close-ticket-verdict', text: 'Close the ticket with the verdict, evidence links and the user-awareness follow-up' },
      { id: 'check-proxy-sign', text: 'Check proxy and sign-in logs for what her click actually reached and whether any credential was submitted' },
      { id: 'pull-full-headers', text: 'Pull the full headers and the clicked URL from the original message (not the forwarded copy)' },
      { id: 'block-sender-domain', text: 'Block the sender domain and URL at the gateway and proxy, then watch for repeat delivery attempts' },
    ],
    explain: 'Preserve the evidence and the reporter first, then read the real headers/URL, then check what the click did, then find sibling recipients, then block, then close with a record. Deleting the message or blocking before scoping destroys the recipient list you need.',
    rubric: { order: ['thank-reporter-tell', 'pull-full-headers', 'check-proxy-sign', 'search-mail-gateway', 'block-sender-domain', 'close-ticket-verdict'] },
  },

  // 14 — ioc-extract: EDR process tree with benign noise
  {
    id: 'easy-pbq-14',
    type: 'ioc-extract',
    topic: 'Triage & Escalation Craft',
    points: 15,
    stem: 'The EDR flagged a process tree on a reception PC. Extract the indicators of the malicious branch only — the signed updater and browser rows are normal office traffic.',
    exhibit: {
      scenario: 'WS-REC-07, user t.ahmed, 11:02. Three process branches were captured in the same minute.',
      artifacts: [
        {
          label: 'EDR process tree (synthetic training data)',
          kind: 'edr',
          content: [
            'chrome.exe (signed, Google) -> DNS www.bbc.co.uk -> 151.101.0.81:443',
            'TeamsUpdate.exe (signed, Microsoft) -> DNS statics.teams.cdn.office.net -> 52.113.194.132:443',
            'WINWORD.EXE -> cmd.exe -> powershell.exe -enc SQBFAFgA... -> wrote C:\\Users\\t.ahmed\\AppData\\Local\\Temp\\Invoice_8841.scr',
            'Invoice_8841.scr -> DNS cdn-invoice-pay.top -> 203.0.113.77:8443',
            'Invoice_8841.scr SHA-256: fc463f56ca3632cf2371343feaef8635a5ca73c2e4472a21beebed2b18f8f7b6',
          ].join('\n'),
        },
        {
          label: 'File note (synthetic training data)',
          kind: 'forensic',
          content: 'Invoice_8841.scr is unsigned, first seen on this host today, and was written 40 seconds after WINWORD.EXE opened Invoice_8841.docm from an email attachment.',
        },
      ],
    },
    fields: [
      { key: 'domain', label: 'Malicious domain contacted by the dropped file', placeholder: 'e.g. evil.example' },
      { key: 'ip', label: 'External IP address it connected to', placeholder: 'e.g. 203.0.113.1' },
      { key: 'hash', label: 'SHA-256 of Invoice_8841.scr' },
      { key: 'parent', label: 'Office application at the top of the malicious branch (file name)' },
    ],
    explain: 'The malicious branch is WINWORD.EXE -> cmd -> PowerShell -> Invoice_8841.scr, which resolved cdn-invoice-pay.top (203.0.113.77:8443). The Chrome and Teams rows are signed, expected traffic and must not be blocked.',
    rubric: {
      fields: {
        domain: ['cdn-invoice-pay.top'],
        ip: ['203.0.113.77'],
        hash: ['fc463f56ca3632cf2371343feaef8635a5ca73c2e4472a21beebed2b18f8f7b6'],
        parent: ['WINWORD.EXE', 'winword.exe', 'WINWORD'],
      },
    },
  },

  // 15 — email-headers: SPF passes for the attacker domain, DMARC alignment fails
  {
    id: 'easy-pbq-15',
    type: 'email-headers',
    topic: 'Triage & Escalation Craft',
    points: 15,
    stem: 'A supplier-payment email claims to be from your real supplier. Read the authentication block carefully — one check passes, and that is the trap — then fill the verdict fields.',
    exhibit: {
      scenario: 'Your supplier is northgate-supplies.co.uk. This message asks Accounts Payable to change the supplier bank account.',
      artifacts: [
        {
          label: 'Message headers (synthetic training data)',
          kind: 'email',
          content: [
            'From: "Northgate Supplies Accounts" <accounts@northgate-supplies.co.uk>',
            'Reply-To: accounts@northgate-supplies-payments.com',
            'Return-Path: <bounce@northgate-supplies-payments.com>',
            'Authentication-Results: mx.corp.example; spf=pass (sender 198.51.100.23 authorised for northgate-supplies-payments.com); dkim=none; dmarc=fail (From domain northgate-supplies.co.uk not aligned, p=quarantine)',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'spf', label: 'SPF verdict (pass / fail / none)' },
      { key: 'dkim', label: 'DKIM verdict (pass / fail / none)' },
      { key: 'dmarc', label: 'DMARC verdict (pass / fail / none)' },
      { key: 'replyto', label: 'Domain replies would actually go to (Reply-To domain)' },
    ],
    explain: 'SPF passes only because it authenticated the attacker\'s own domain, northgate-supplies-payments.com. DKIM is absent and DMARC fails on alignment with the real supplier domain in From — and replies would go to the attacker domain. SPF pass alone never proves the From address is genuine.',
    rubric: {
      fields: {
        spf: ['pass'],
        dkim: ['none'],
        dmarc: ['fail'],
        replyto: ['northgate-supplies-payments.com'],
      },
    },
  },

  // 16 — siem-query: count failed logons per user (KQL basics)
  {
    id: 'easy-pbq-16',
    type: 'siem-query',
    topic: 'Triage & Escalation Craft',
    points: 15,
    stem: 'Complete the KQL hunt that lists users with at least 10 failed sign-ins in the last day, worst first, so you can spot password guessing. The table schema and two sample rows are in the exhibit.',
    exhibit: {
      scenario: 'SigninLogs holds one row per sign-in attempt.',
      artifacts: [
        {
          label: 'SigninLogs schema + sample rows (synthetic training data)',
          kind: 'query',
          content: [
            'Columns: TimeGenerated, UserPrincipalName, ResultType (0 = success, 50126 = bad password), IpAddress, AppDisplayName',
            '2026-11-04T08:12Z  j.park@corp.example  50126  203.0.113.9   Outlook',
            '2026-11-04T08:13Z  j.park@corp.example  0      10.24.3.51    Outlook',
            'Draft: SigninLogs | where TimeGenerated > ago(1d) | where ResultType ___ | summarize Failures = count() by ___ | where Failures >= 10 | sort by ___ desc',
          ].join('\n'),
        },
      ],
    },
    picks: [
      {
        key: 'p1', label: 'Filter that keeps only failed sign-ins',
        options: [
          { id: 'a', label: '== 0'  },
          { id: 'b', label: '!= 0'  },
          { id: 'c', label: '== "success"'  },
          { id: 'd', label: '!= "50126"'  },
        ],
      },
      {
        key: 'p2', label: 'Group failures by…',
        options: [
          { id: 'a', label: 'AppDisplayName'  },
          { id: 'b', label: 'UserPrincipalName'  },
          { id: 'c', label: 'TimeGenerated'  },
          { id: 'd', label: 'IpAddress'  },
        ],
      },
      {
        key: 'p3', label: 'Sort worst first by…',
        options: [
          { id: 'a', label: 'ResultType'  },
          { id: 'b', label: 'IpAddress'  },
          { id: 'c', label: 'UserPrincipalName'  },
          { id: 'd', label: 'Failures'  },
        ],
      },
      {
        key: 'p4', label: 'Why filter TimeGenerated first?',
        options: [
          { id: 'a', label: 'It sorts the results by time'  },
          { id: 'b', label: 'It makes the query scan less data and run faster'  },
          { id: 'c', label: 'KQL refuses to run without a time filter'  },
          { id: 'd', label: 'It removes successful sign-ins automatically'  },
        ],
      },
    ],
    explain: 'ResultType 0 means success, so failures are ResultType != 0 (50126 is just one failure code — filtering to it would miss MFA and lockout failures). Group by the user, keep groups of 10+, sort by the Failures count. The time filter first keeps the scan small.',
    rubric: { picks: { p1: 'b', p2: 'b', p3: 'd', p4: 'b' } },
  },

  // 17 — packet-read: firewall log, one flow is not like the others
  {
    id: 'easy-pbq-17',
    type: 'packet-read',
    topic: 'Triage & Escalation Craft',
    points: 15,
    stem: 'Four outbound flows left the sales VLAN in one minute. Three are ordinary web traffic. Read the log and extract the facts of the one flow that does not belong.',
    exhibit: {
      scenario: 'Perimeter firewall export, 14:22. Sales workstations normally browse on 80/443 only.',
      artifacts: [
        {
          label: 'Firewall flows (synthetic training data)',
          kind: 'firewall',
          content: [
            '14:22:03 src=10.24.6.18 host=WS-SALES-12 dst=142.250.72.14 dport=443 proto=tcp bytes=18420 action=allow',
            '14:22:11 src=10.24.6.31 host=WS-SALES-19 dst=52.96.10.4 dport=443 proto=tcp bytes=9210 action=allow',
            '14:22:19 src=10.24.6.44 host=WS-SALES-23 dst=198.51.100.190 dport=4444 proto=tcp bytes=312 action=allow',
            '14:22:27 src=10.24.6.18 host=WS-SALES-12 dst=93.184.216.34 dport=80 proto=tcp bytes=4211 action=allow',
            '14:23:19 src=10.24.6.44 host=WS-SALES-23 dst=198.51.100.190 dport=4444 proto=tcp bytes=298 action=allow',
            '14:24:19 src=10.24.6.44 host=WS-SALES-23 dst=198.51.100.190 dport=4444 proto=tcp bytes=305 action=allow',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'host', label: 'Internal host making the suspicious connection' },
      { key: 'dst', label: 'External destination IP of that connection' },
      { key: 'port', label: 'Destination port of that connection' },
      { key: 'pattern', label: 'What repeats every 60 seconds with near-identical small byte counts? (one word: beaconing / browsing / backup)' },
    ],
    explain: 'WS-SALES-23 contacts 198.51.100.190:4444 every 60 seconds with ~300 bytes each time — a classic beacon heartbeat, not browsing. Port 4444 is not a normal sales-VLAN service either. Isolate the host and identify the process before blocking, so you keep the evidence.',
    rubric: {
      fields: {
        host: ['WS-SALES-23'],
        dst: ['198.51.100.190'],
        port: ['4444'],
        pattern: ['beaconing', 'beacon'],
      },
    },
  },

  // 18 — timeline-build: USB shortcut malware, times in exhibit
  {
    id: 'easy-pbq-18',
    type: 'timeline-build',
    topic: 'Triage & Escalation Craft',
    points: 15,
    stem: 'Reconstruct what happened on a warehouse PC this morning. The exhibit holds the raw timestamps; order the events as they actually happened.',
    exhibit: {
      scenario: 'WS-WH-04, user r.diaz. All times local, same clock.',
      artifacts: [
        {
          label: 'Host + gateway log lines (synthetic training data)',
          kind: 'winevent',
          content: [
            '08:57  USB mass-storage device inserted (label: KINGSTON)',
            '09:04  Explorer opens E:\\Delivery_Note.pdf.lnk',
            '09:04  cmd.exe spawns powershell.exe -w hidden (parent: explorer.exe)',
            '09:06  DNS query: fileshare-update.example (first seen in estate)',
            '09:11  EDR quarantines UpdateHelper.exe in %TEMP%; process killed',
            '09:19  r.diaz phones the SOC: "my screen flickered and a black window flashed"',
          ].join('\n'),
        },
      ],
    },
    steps: [
      { id: 'pc-resolves-fileshare', text: 'The PC resolves fileshare-update.example, a domain never seen in the estate before' },
      { id: 'usb-stick-plugged', text: 'A USB stick is plugged into the warehouse PC' },
      { id: 'user-phones-soc', text: 'The user phones the SOC to report the flickering screen' },
      { id: 'hidden-powershell-window', text: 'A hidden PowerShell window runs under Explorer' },
      { id: 'edr-quarantines-updatehelper', text: 'The EDR quarantines UpdateHelper.exe and kills the process' },
      { id: 'user-opens-what', text: 'The user opens what looks like a delivery-note PDF on the USB stick' },
    ],
    explain: 'USB insertion (08:57) -> fake PDF shortcut opened (09:04) -> hidden PowerShell (09:04) -> first-seen domain lookup (09:06) -> EDR quarantine (09:11) -> user report (09:19). The user report came last, which is why log time — not report time — anchors the timeline.',
    rubric: { order: ['usb-stick-plugged', 'user-opens-what', 'hidden-powershell-window', 'pc-resolves-fileshare', 'edr-quarantines-updatehelper', 'user-phones-soc'] },
  },

  // 19 — severity-assign: five queue incidents
  {
    id: 'easy-pbq-19',
    type: 'severity-assign',
    topic: 'Triage & Escalation Craft',
    points: 15,
    stem: 'Assign a severity and handling to each incident waiting in the L1 queue. Judge by impact and whether harm is still happening, not by how scary the alert name sounds.',
    rows: [
      { id: 'domain-admin-account', label: 'Domain-admin account signed in at 03:00 from a workstation it never uses', detail: 'MFA passed; owner is on leave and has not answered yet.' },
      { id: 'antivirus-definitions-6', label: 'Antivirus definitions 6 days out of date on one training-room PC', detail: 'PC is isolated from file shares; update job failed silently.' },
      { id: 'ransomware-encrypting-files', label: 'Ransomware encrypting files on the shared finance drive right now', detail: 'Three users report files renaming; encryption still spreading.' },
      { id: 'one-user-entered', label: 'One user entered credentials on a phishing page; password reset and sessions revoked', detail: 'No hostile sign-in seen in 2 hours of logs since.' },
      { id: 'internet-port-scan', label: 'Internet port scan against the firewall, every probe denied', detail: 'No service answered; source is a known research scanner.' },
    ],
    explain: 'Active encryption is critical/escalate. A contained credential entry with reset done is medium/monitor for misuse. A fully denied scan is low/close with evidence. A domain-admin logon at 03:00 from a new host is high/escalate until the owner confirms. Stale AV on an isolated training PC is low/monitor via the patching queue, not an incident escalation.',
    rubric: {
      severity: {
        'ransomware-encrypting-files': { sev: 'critical', act: 'escalate' },
        'one-user-entered': { sev: 'medium', act: 'monitor' },
        'internet-port-scan': { sev: 'low', act: 'close' },
        'domain-admin-account': { sev: 'high', act: 'escalate' },
        'antivirus-definitions-6': { sev: 'low', act: 'monitor' },
      },
    },
  },

  // 20 — contain-decide: compromised mailbox
  {
    id: 'easy-pbq-20',
    type: 'contain-decide',
    topic: 'Triage & Escalation Craft',
    points: 15,
    stem: 'm.chen\'s mailbox was accessed from an unfamiliar country at 02:14 and a rule now forwards invoices to an external address. Choose the containment set you would execute in the first 30 minutes.',
    exhibit: {
      scenario: 'Sign-in succeeded with the correct password; no MFA prompt was recorded (legacy mail protocol). The forwarding rule was created 4 minutes after sign-in.',
      artifacts: [
        {
          label: 'Mailbox audit extract (synthetic training data)',
          kind: 'm365',
          content: [
            '02:14  Sign-in m.chen via IMAP from 203.0.113.55 (country never seen for this user)',
            '02:18  Inbox rule created: subject contains "invoice" -> forward to collect@quickmail-verify.example, mark as read',
            '02:21  3 messages forwarded by the rule',
          ].join('\n'),
        },
      ],
    },
    rows: [{ id: 'actions', label: 'First-30-minutes containment set' }],
    choices: [
      { id: 'disable-whole-company', text: 'Disable the whole company mail flow until the investigation finishes' },
      { id: 'block-legacy-imap', text: 'Block legacy IMAP/POP sign-in for m.chen (and raise a ticket to disable it tenant-wide)' },
      { id: 'wait-until-m', text: 'Wait until m.chen arrives at 09:00 to ask whether the 02:14 sign-in was her' },
      { id: 'search-all-mailboxes', text: 'Search all mailboxes for the same forwarding domain and rule pattern' },
      { id: 'delete-every-email', text: 'Delete every email m.chen received in the last 30 days' },
      { id: 'revoke-m-chen', text: 'Revoke m.chen\'s sessions and reset the password, then re-enrol MFA' },
      { id: 'delete-forwarding-rule', text: 'Delete the forwarding rule and check for other rules, delegates and app passwords' },
    ],
    explain: 'Revoke/reset, remove the rule and hunt for siblings, close the legacy-protocol hole that bypassed MFA, and scope other mailboxes. Shutting down company mail or deleting a month of mail harms the business and evidence; waiting until 09:00 lets forwarding continue.',
    rubric: { contain: { actions: ['revoke-m-chen', 'delete-forwarding-rule', 'block-legacy-imap', 'search-all-mailboxes'] } },
  },

  // 21 — rule-match: failures-then-success threshold boundaries
  {
    id: 'easy-pbq-21',
    type: 'rule-match',
    topic: 'Triage & Escalation Craft',
    points: 15,
    stem: 'Rule: alert when ONE user has at least 5 failed sign-ins within any 15-minute window AND then signs in successfully within 30 minutes of the last failure. Which of these users alert?',
    events: [
      { id: 'k-otto-5', text: 'k.otto: 5 failures spread 08:00-08:40 (one every 10 min), success 08:45' },
      { id: 'm-chen-7', text: 'm.chen: 7 failures between 09:00-09:10, success 09:55' },
      { id: 'r-diaz-12', text: 'r.diaz: 12 failures between 10:00-10:06, success 10:07 from the same office IP as usual' },
      { id: 'j-park-6', text: 'j.park: 6 failures between 08:01-08:09, success 08:12' },
      { id: 'okafor-4-failures', text: 'a.okafor: 4 failures between 08:02-08:10, success 08:11' },
      { id: 's-nguyen-9', text: 's.nguyen: 9 failures between 08:00-08:14, no success all morning' },
    ],
    explain: 'j.park (6 in 8 min, success 3 min later) and r.diaz (12 in 6 min, immediate success — the familiar IP does not stop the rule firing; that is a triage judgement, not a rule condition) match. a.okafor is under threshold, s.nguyen never succeeds, k.otto\'s failures never reach 5 inside 15 minutes, and m.chen\'s success is 45 minutes after the last failure.',
    rubric: { matching: ['j-park-6', 'r-diaz-12'] },
  },

  // 22 — config-hardening: account policy picks
  {
    id: 'easy-pbq-22',
    type: 'config-hardening',
    topic: 'Triage & Escalation Craft',
    points: 15,
    stem: 'You are tightening account settings after a password-spraying wave. Pick the setting that genuinely reduces risk in each decision — every option sounds plausible in a meeting.',
    picks: [
      {
        key: 'h1', label: 'MFA enrolment for the finance team',
        options: [
          { id: 'a', label: 'Require MFA for finance everywhere, including the office network'  },
          { id: 'b', label: 'Send finance a monthly reminder to turn MFA on themselves'  },
          { id: 'c', label: 'Require MFA, but let finance skip it on the office network'  },
        ],
      },
      {
        key: 'h2', label: 'Account lockout after failed passwords',
        options: [
          { id: 'a', label: 'Lock permanently after 3 failures with no alert'  },
          { id: 'b', label: 'Lock for 15 minutes after 10 failures, and alert the SOC'  },
          { id: 'c', label: 'Never lock accounts, so staff are never inconvenienced'  },
        ],
      },
      {
        key: 'h3', label: 'Password policy',
        options: [
          { id: 'a', label: 'Force a change every 30 days, minimum 8 characters'  },
          { id: 'b', label: 'Minimum 14 characters, block known-breached passwords, no routine expiry'  },
          { id: 'c', label: 'Minimum 8 characters with a symbol, change every 90 days'  },
        ],
      },
      {
        key: 'h4', label: 'Legacy mail protocols (IMAP/POP with password only)',
        options: [
          { id: 'a', label: 'Disable them so sign-in must go through MFA-capable modern auth'  },
          { id: 'b', label: 'Enable them only at night when attacks are less likely'  },
          { id: 'c', label: 'Leave enabled; the mail client needs them'  },
        ],
      },
    ],
    explain: 'MFA everywhere (office-network exemptions are exactly what a phished password abuses), lockout with alerting (permanent silent lockout just creates helpdesk chaos), long passphrases with breached-password screening over forced rotation, and legacy protocols off because they bypass MFA entirely.',
    rubric: { picks: { h1: 'a', h2: 'b', h3: 'b', h4: 'a' } },
  },

  // 23 — report-fields: phishing click ticket
  {
    id: 'easy-pbq-23',
    type: 'report-fields',
    topic: 'Triage & Escalation Craft',
    points: 15,
    stem: 'Write the handover ticket for the next shift from the evidence below. Each field is one or two sentences in your own words — the next analyst must be able to continue without re-asking you anything.',
    exhibit: {
      scenario: 'End of shift, 18:00. The case is contained but not closed.',
      artifacts: [
        {
          label: 'Case notes (synthetic training data)',
          kind: 'other',
          content: 'User p.williams (HR) clicked a "shared document" link at 15:32 and entered her password on a lookalike page. Proxy shows one POST to doc-share-login.example. Password reset 15:50, sessions revoked, no hostile sign-in found. Gateway search: same message reached 11 other staff; 9 copies purged unread, 2 users not yet contacted (a.okafor, j.park).',
        },
        {
          label: 'Open items (synthetic training data)',
          kind: 'other',
          content: 'Contact a.okafor and j.park before 10:00 tomorrow; watch p.williams sign-ins for 48h; confirm gateway block on doc-share-login.example propagated.',
        },
      ],
    },
    report: [
      { key: 'summary', label: 'What happened' },
      { key: 'impact', label: 'Impact and scope so far' },
      { key: 'next', label: 'Next actions and owner' },
    ],
    explain: 'A usable handover names the user, the credential entry and the hostile domain; states scope honestly (11 other recipients, 2 not yet contacted, no hostile sign-in yet); and assigns the follow-ups with a time. Vague tickets ("phishing handled") force the next shift to redo the work.',
    rubric: {
      report: {
        summary: [['p.williams', 'williams'], ['password', 'credential'], ['doc-share-login.example', 'lookalike']],
        impact: [['11', 'eleven', 'other staff', 'recipients'], ['no hostile', 'no sign-in', 'not yet', 'contained']],
        next: [['a.okafor', 'okafor', 'j.park', 'contact'], ['watch', 'monitor', '48', 'block']],
      },
    },
  },

  // 24 — triage-matrix: mixed queue with correlation breakers
  {
    id: 'easy-pbq-24',
    type: 'triage-matrix',
    topic: 'Triage & Escalation Craft',
    points: 15,
    stem: 'Classify each alert — true positive (tp), false positive (fp) or benign expected activity (benign) — and mark escalation. Escalate only what L2 must own now; a real but contained issue can stay with you.',
    exhibit: {
      scenario: 'Mid-shift queue, five alerts with the context you gathered.',
      artifacts: [
        {
          label: 'Queue + context (synthetic training data)',
          kind: 'other',
          content: [
            'Q-1 EDR: mimikatz-like credential dumping on WS-HR-09, process still running, user s.nguyen.',
            'Q-2 "Data exfiltration" alert: backup agent uploading 40 GB to the company backup tenant at its scheduled 01:00 window; job ID matches.',
            'Q-3 "Malware" alert on the patch server: file is the signed vendor updater, hash matches the vendor release note, change ticket approved.',
            'Q-4 Phishing click by k.otto: credential entered, you already reset the password, revoked sessions and confirmed no hostile sign-in.',
            'Q-5 USB storage used on WS-FIN-31 against policy: personal drive, no malware found, user admits copying family photos.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'q-4-phishing', label: 'Q-4 phishing credential entry, already reset and checked by you' },
      { id: 'q-5-personal', label: 'Q-5 personal USB drive against policy, no malware' },
      { id: 'q-1-credential', label: 'Q-1 credential dumping still running on WS-HR-09' },
      { id: 'q-2-scheduled', label: 'Q-2 scheduled backup upload flagged as exfiltration' },
      { id: 'q-3-signed', label: 'Q-3 signed vendor updater flagged as malware' },
    ],
    explain: 'Q-1 is a live tp — escalate now. Q-2 is benign expected activity (real upload, authorised job). Q-3 is an fp (signed updater, hash verified — the detection was simply wrong). Q-4 is a tp you have already contained, so it stays with L1 monitoring rather than escalating. Q-5 is benign activity but a policy breach, so it escalates to the user\'s manager/HR route, not as a malware incident.',
    rubric: {
      triage: {
        'q-1-credential': { cls: 'tp', escalate: true },
        'q-2-scheduled': { cls: 'benign', escalate: false },
        'q-3-signed': { cls: 'fp', escalate: false },
        'q-4-phishing': { cls: 'tp', escalate: false },
        'q-5-personal': { cls: 'benign', escalate: true },
      },
    },
  },
]
