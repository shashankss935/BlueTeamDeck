// ============================================================
// v213 (A1) — PBQ bank · MEDIUM / SOC Investigator (L2 paper)
//
// 12 performance-based questions at the SOC-201 tier: scoping
// investigations, Windows/Linux analysis, persistence, identity
// attacks, malware triage, timeline work, containment judgment
// and case writing. SERVER-ONLY (rubrics never ship before
// grading). All evidence is synthetic training data.
// ============================================================
import type { PbqBank } from '../types'

export const MEDIUM_PBQ: PbqBank = [
  // 1 — triage-matrix (escalated queue, L2 scope decisions)
  {
    id: 'med-pbq-01',
    type: 'triage-matrix',
    topic: 'Timeline & Scoping',
    points: 15,
    stem: 'Scope the escalated incident: for each finding decide scope-relevant (tp), out-of-scope noise (fp) or benign-true (benign) — and whether it must join the incident now.',
    exhibit: {
      scenario: 'Incident IR-2081: a service account compromise on FIN-LEG-01. You are scoping how far it reached. Findings from the sweep:',
      artifacts: [
        {
          label: 'Sweep findings (synthetic training data)',
          kind: 'other',
          content: [
            'F-1  FIN-LEG-01: svc_backup ran psexec.exe against APP-SRV-04 at 03:31 — one hop, then nothing.',
            'F-2  APP-SRV-04: scheduled task "TelemetryHelper" created 03:33, runs hourly, binary in C:\\Users\\Public.',
            'F-3  WEB-PRD-02: unrelated botnet scanner from yesterday\'s DMZ wave — firewall denied, no success.',
            'F-4  FIN-LEG-01: legit backup agent upgraded itself 03:00 (signed, vendor-cert, matches CHG-2288).',
            'F-5  k.otto (finance user): logged in from HQ at 09:12 after the incident window — normal business login.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'r1', label: 'F-1 psexec hop from FIN-LEG-01 to APP-SRV-04' },
      { id: 'r2', label: 'F-2 new scheduled task "TelemetryHelper" in C:\\Users\\Public' },
      { id: 'r3', label: 'F-3 yesterday\'s denied DMZ scan' },
      { id: 'r4', label: 'F-4 signed backup-agent upgrade (matches change)' },
    ],
    explain: 'F-1 (psexec lateral movement) and F-2 (public-folder persistence) are in-scope and join the incident. F-3 is a different, already-handled event; F-4 is a change-controlled vendor action — benign true positive of the sweep, not attack.',
    rubric: {
      triage: {
        r1: { cls: 'tp', escalate: true },
        r2: { cls: 'tp', escalate: true },
        r3: { cls: 'fp', escalate: false },
        r4: { cls: 'benign', escalate: false },
      },
    },
  },

  // 2 — order-steps (the L2 case method)
  {
    id: 'med-pbq-02',
    type: 'order-steps',
    topic: 'Investigation Method',
    points: 15,
    stem: 'Order the L2 investigation method for the escalated compromise case.',
    steps: [
      { id: 's1', text: 'Freeze the known state: collect the escalation package and confirm the initial evidence' },
      { id: 's2', text: 'Establish the entry point: how the actor got in (credential theft, exploit, misconfig)' },
      { id: 's3', text: 'Pivot on identity: what else did the compromised account touch' },
      { id: 's4', text: 'Pivot on host + network: processes, persistence, lateral movement, egress' },
      { id: 's5', text: 'Define scope: affected assets, accounts, and the earliest evidence of activity' },
      { id: 's6', text: 'Contain, eradicate, and document the case with a timeline + IOCs' },
    ],
    explain: 'L2 works the case: confirm the handoff, find the entry point, pivot identity-first (cheapest blast-radius answer), then host/network, declare scope, then contain + document. Containing before scoping loses the evidence trail.',
    rubric: { order: ['s1', 's2', 's3', 's4', 's5', 's6'] },
  },

  // 3 — ioc-extract (from a malicious autorun + run keys dump)
  {
    id: 'med-pbq-03',
    type: 'ioc-extract',
    topic: 'Persistence & Malware',
    points: 15,
    stem: 'Pull the persistence artifacts from this registry + autoruns excerpt.',
    exhibit: {
      scenario: 'Collected from APP-SRV-04 during the IR-2081 sweep.',
      artifacts: [
        {
          label: 'Run keys + scheduled task dump (synthetic training data)',
          kind: 'registry',
          content: [
            'HKLM\\...\\Run:  "OneDriveSync" = "C:\\Users\\Public\\svc_public\\onesync.exe"',
            'schtasks /query  →  TelemetryHelper  (runs hourly, C:\\Users\\Public\\svc_public\\onesync.exe)',
            'SHA256 of onesync.exe: 9f2a7c14dd50e9b4a3c8c6d5e7f011aabb2299887766554433221100ffeeddcc',
            'Scheduled-task creating user: svc_backup (the compromised account)',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'runkey_name', label: 'The malicious Run-key value name' },
      { key: 'binary_path', label: 'Full path of the malicious binary' },
      { key: 'sha256', label: 'The binary\'s SHA-256' },
    ],
    explain: 'The "OneDriveSync" Run key points to a public-folder binary (C:\\Users\\Public\\svc_public\\onesync.exe), reinforced by the hourly TelemetryHelper task — classic dual persistence. The hash is the file IOC to sweep the estate with.',
    rubric: {
      fields: {
        runkey_name: ['onedrivesync'],
        binary_path: ['c:\\users\\public\\svc_public\\onesync.exe'],
        sha256: ['9f2a7c14dd50e9b4a3c8c6d5e7f011aabb2299887766554433221100ffeeddcc'],
      },
    },
  },

  // 4 — email-headers (AiTM session theft — the L2 identity angle)
  {
    id: 'med-pbq-04',
    type: 'email-headers',
    topic: 'Identity Attacks',
    points: 15,
    stem: 'An adversary-in-the-middle phishing kit captured a session. Read the sign-in evidence and answer the four fields.',
    exhibit: {
      scenario: 'The AiTM kit relayed the login to the real tenant — so authentication PASSED. What gives it away is the session, not the auth.',
      artifacts: [
        {
          label: 'Sign-in log — the captured session (synthetic training data)',
          kind: 'entra',
          content: [
            'userPrincipalName: a.moreau@northwind.example',
            'ipAddress: 198.51.100.153  (ASN: cloud hosting, country: NL)',
            'userAgent: "Mozilla/5.0 (Windows NT 10.0) python-requests/2.31"',
            'authenticationRequirement: multiFactorAuthentication',
            'deviceDetail: unregistered; compliant: False',
            'session theft confirmed: token replayed 42 s after the MFA prompt at a different ASN',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'ip', label: 'The replay source IP' },
      { key: 'ua', label: 'The giveaway user-agent (one word — the tool family)', placeholder: 'e.g. curl' },
      { key: 'device', label: 'Is the device registered? (yes / no)' },
      { key: 'giveaway', label: 'What proves theft rather than a real login? (one keyword, e.g. replay)' },
    ],
    explain: 'IP 198.51.100.153 on hosting infrastructure, a python-requests user agent, an unregistered non-compliant device, and a token replayed 42 seconds after the MFA prompt at a different ASN — AiTM kits relay auth so password and MFA PASS; the session replay is the tell.',
    rubric: {
      fields: {
        ip: ['198.51.100.153'],
        ua: ['python', 'python-requests', 'requests'],
        device: ['no', 'unregistered'],
        giveaway: ['replay', 'token replay', 'session theft', 'asn', 'mfa', 'geo'],
      },
    },
  },

  // 5 — siem-query (L2 KQL across processes)
  {
    id: 'med-pbq-05',
    type: 'siem-query',
    topic: 'Endpoint-Network Correlation',
    points: 15,
    stem: 'Finish the KQL to list every psexec execution the compromised account spawned on FIN-LEG-01, newest first.',
    exhibit: {
      scenario: 'Hunting the process tree behind the brute-force success.',
      artifacts: [
        {
          label: 'KQL skeleton',
          kind: 'query',
          content: [
            'DeviceProcessEvents',
            '| where AccountName == {{r1}}',
            '| where DeviceName =~ {{r2}}',
            '| where {{r3}} contains "psexec"',
            '| order by Timestamp {{r4}}',
          ].join('\n'),
        },
      ],
    },
    picks: [
      { key: 'r1', options: [{ id: 'a', label: '"administrator"' }, { id: 'b', label: '"svc_backup"' }, { id: 'c', label: '"system"' }] },
      { key: 'r2', options: [{ id: 'a', label: '"web-prd-02"' }, { id: 'b', label: '"app-srv-04"' }, { id: 'c', label: '"fin-leg-01"' }] },
      { key: 'r3', options: [{ id: 'a', label: 'ProcessCommandLine' }, { id: 'b', label: 'InitiatingProcessFolderPath' }, { id: 'c', label: 'AccountName' }] },
      { key: 'r4', options: [{ id: 'a', label: 'asc' }, { id: 'b', label: 'desc' }] },
    ],
    explain: 'Filter to svc_backup on fin-leg-01 (using =~ for case-insensitive hostname match), match the psexec command line (the tool that made the hop), newest first — desc — so the analyst reads the latest activity at the top.',
    rubric: {
      picks: { r1: 'b', r2: 'c', r3: 'a', r4: 'b' },
    },
  },

  // 6 — packet-read (beacon extraction from netflow)
  {
    id: 'med-pbq-06',
    type: 'packet-read',
    topic: 'Malware Triage',
    points: 15,
    stem: 'Extract the C2 beacon facts from the netflow excerpt.',
    exhibit: {
      scenario: 'Egress flows from APP-SRV-04 after the persistence landed.',
      artifacts: [
        {
          label: 'Netflow — 03:33–03:36 window (synthetic training data)',
          kind: 'netflow',
          content: [
            '03:33:12  10.20.4.20:49331 -> 203.0.113.90:443  bytes=1420 dur=1s',
            '03:34:12  10.20.4.20:49332 -> 203.0.113.90:443  bytes=1380 dur=1s',
            '03:35:12  10.20.4.20:49333 -> 203.0.113.90:443  bytes=1410 dur=1s',
            '03:36:12  10.20.4.20:49334 -> 203.0.113.90:443  bytes=1405 dur=1s',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'src', label: 'Beaconing internal host' },
      { key: 'dst', label: 'C2 IP' },
      { key: 'port', label: 'C2 port' },
      { key: 'interval', label: 'Beacon interval (seconds)' },
    ],
    explain: '10.20.4.20 (APP-SRV-04) beacons 203.0.113.90:443 every 60 seconds — machine-timed regularity to fresh external infrastructure over standard HTTPS (443) is the C2 signature. TLS hides payload content, not rhythm.',
    rubric: {
      fields: {
        src: ['10.20.4.20', 'app-srv-04'],
        dst: ['203.0.113.90'],
        port: ['443'],
        interval: ['60', '60s', '60 sec', '60 seconds'],
      },
    },
  },

  // 7 — timeline-build (the multi-stage incident)
  {
    id: 'med-pbq-07',
    type: 'timeline-build',
    topic: 'Timeline & Scoping',
    points: 15,
    stem: 'Assemble the IR-2081 chronology: order the six confirmed events.',
    steps: [
      { id: 't1', text: '03:14 — Brute-force SUCCESS on svc_backup (FIN-LEG-01)' },
      { id: 't2', text: '03:31 — psexec hop from FIN-LEG-01 to APP-SRV-04' },
      { id: 't3', text: '03:33:02 — Persistence: Run key + scheduled task TelemetryHelper' },
      { id: 't4', text: '03:33:12 — First C2 beacon to 203.0.113.90' },
      { id: 't5', text: '06:02 — SIEM correlation alerts on the hop' },
      { id: 't6', text: '07:40 — L2 opens IR-2081 and starts the sweep' },
    ],
    explain: 'Compromise → lateral movement → persistence → C2 → detection → response. The timestamps pin dwell time at 2h 48m to alert (4h 26m to response start) and show the alert fired only AFTER persistence+C2 — the coverage gap the AAR will address.',
    rubric: { order: ['t1', 't2', 't3', 't4', 't5', 't6'] },
  },

  // 8 — severity-assign (incident board at L2)
  {
    id: 'med-pbq-08',
    type: 'severity-assign',
    topic: 'Response Decisions',
    points: 15,
    stem: 'Assign severity + handling to the four scoped items of IR-2081.',
    exhibit: {
      scenario: 'Your scoped incident board. Domain-controllers are Tier-0.',
      artifacts: [
        {
          label: 'Scoped items (synthetic training data)',
          kind: 'other',
          content: [
            'I-1  Compromised service account with AD-tier access on FIN-LEG-01 (still active)',
            'I-2  Persistence on APP-SRV-04 (hourly task + Run key, 60s C2 beacon confirmed)',
            'I-3  4 finance users received the same phishing lure; no clicks detected',
            'I-4  DC-01 shows one failed logon from the compromised account (denied, no lateral evidence)',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'i1', label: 'I-1 active compromised service account' },
      { id: 'i2', label: 'I-2 persistence + 60s C2 beacon on APP-SRV-04' },
      { id: 'i3', label: 'I-3 4 lure recipients, no clicks' },
      { id: 'i4', label: 'I-4 denied Tier-0 access attempt from the compromised account' },
    ],
    explain: 'I-1 and I-2 are critical + escalate (active compromise with C2). I-4 is high + escalate — a Tier-0 ACCESS ATTEMPT is a near-miss on the crown jewels; treat as the actor testing reach. I-3 is medium + monitor (prevention worked; watch for delayed clicks).',
    rubric: {
      severity: {
        i1: { sev: 'critical', act: 'escalate' },
        i2: { sev: 'critical', act: 'escalate' },
        i3: { sev: 'medium', act: 'monitor' },
        i4: { sev: 'high', act: 'escalate' },
      },
    },
  },

  // 9 — contain-decide (right-sized L2 containment)
  {
    id: 'med-pbq-09',
    type: 'contain-decide',
    topic: 'Response Decisions',
    points: 15,
    stem: 'IR-2081 containment: select EVERY right-sized action — nothing that destroys evidence or halts the business unnecessarily.',
    exhibit: {
      scenario: 'Active C2, two servers involved, one compromised service account. You are the on-shift L2 with authority to execute.',
      artifacts: [
        {
          label: 'Proposed containment actions',
          kind: 'other',
          content: [
            'A1  Disable svc_backup and revoke its sessions/tickets (kerberos included)',
            'A2  Network-isolate FIN-LEG-01 and APP-SRV-04 (keep memory + disks for forensics)',
            'A3  Block 203.0.113.90 at the egress firewall + sinkhole the C2 domain',
            'A4  Wipe both servers immediately — containment first, evidence later',
            'A5  Remove the Run key + scheduled task on APP-SRV-04 now',
            'A6  Credential-shadow the svc_backup path: every account/host it touched gets a forced rotation this week',
          ].join('\n'),
        },
      ],
    },
    rows: [{ id: 'actions', label: 'The right containment set' }],
    choices: [
      { id: 'A1', text: "Disable svc_backup and revoke its sessions/tickets (kerberos included)" },
      { id: 'A2', text: "Network-isolate FIN-LEG-01 and APP-SRV-04 (keep memory + disks for forensics)" },
      { id: 'A3', text: "Block 203.0.113.90 at the egress firewall + sinkhole the C2 domain" },
      { id: 'A4', text: "Wipe both servers immediately \u2014 containment first, evidence later" },
      { id: 'A5', text: "Remove the Run key + scheduled task on APP-SRV-04 now" },
      { id: 'A6', text: "Credential-shadow the svc_backup path: every account/host it touched gets a forced rotation this week" },
    ],
    explain: 'Disable the account + isolate (not wipe — forensics needs memory/disks) + block C2 + rotate the credential path. Eradication of persistence (A5) waits for evidence capture; wiping (A4) destroys the trail.',
    rubric: {
      contain: { actions: ['A1', 'A2', 'A3', 'A6'] },
    },
  },

  // 10 — rule-match (Sigma logic vs events)
  {
    id: 'med-pbq-10',
    type: 'rule-match',
    topic: 'Detection & Visibility',
    points: 15,
    stem: 'A Sigma rule detects suspicious scheduled-task creation. Pick the event lines that MATCH.',
    exhibit: {
      scenario: 'Rule (abridged): EventID 4688 (with command-line auditing) schtasks.exe /create AND (binary path contains \\Users\\Public\\ OR user is a service account).',
      artifacts: [
        {
          label: 'Candidate events (synthetic training data)',
          kind: 'winevent',
          content: [
            'E1  schtasks /create /tn "TelemetryHelper" — svc_backup — onesync.exe in C:\\Users\\Public\\',
            'E2  schtasks /create /tn "BackupV2" — backupadmin — vendor-signed binary in C:\\Program Files\\',
            'E3  schtasks /create /tn "Sync2" — svc_backup — onesync.exe in C:\\Users\\Public\\',
            'E4  schtasks /run /tn "BackupV2" — backupadmin (running an existing task, not creating)',
            'E5  powershell Register-ScheduledTask — svc_backup — onesync.exe in C:\\Users\\Public\\',
          ].join('\n'),
        },
      ],
    },
    events: [
      { id: 'e1', text: 'E1 schtasks /create by svc_backup, public-folder binary' },
      { id: 'e2', text: 'E2 schtasks /create by backupadmin, Program Files binary' },
      { id: 'e3', text: 'E3 schtasks /create by svc_backup, public-folder binary' },
      { id: 'e4', text: 'E4 schtasks /run (no creation)' },
      { id: 'e5', text: 'E5 powershell Register-ScheduledTask by svc_backup, public-folder binary' },
    ],
    explain: 'E1 and E3 match every clause. E2 is a benign admin path; E4 runs an existing task (creation is the trigger); E5 registers the task through PowerShell — this 4688-based schtasks.exe rule misses it, which is exactly the coverage gap worth reporting to detection engineering.',
    rubric: { matching: ['e1', 'e3'] },
  },

  // 11 — config-hardening (identity hardening after AiTM)
  {
    id: 'med-pbq-11',
    type: 'config-hardening',
    topic: 'Identity Attacks',
    points: 15,
    stem: 'After an AiTM session-theft incident, harden identity. Pick the correct setting for each decision.',
    picks: [
      {
        key: 's1',
        label: 'Session lifetime for risky sign-ins',
        options: [
          { id: 'a', label: 'Extend token lifetime to 30 days to reduce re-authentication ticket volume' },
          { id: 'b', label: 'Force re-authentication and shorten session lifetime when sign-in risk is high' },
          { id: 'c', label: 'Keep static 14-day sessions and review risky sign-ins in weekly audit reports' },
        ],
      },
      {
        key: 's2',
        label: 'Legacy authentication protocols',
        options: [
          { id: 'a', label: 'Allow legacy protocols tenant-wide while alerting on failed IMAP/POP attempts' },
          { id: 'b', label: 'Require complex passwords without Conditional Access for legacy mail clients' },
          { id: 'c', label: 'Block legacy authentication protocols outright via Conditional Access policy' },
        ],
      },
      {
        key: 's3',
        label: 'MFA coverage',
        options: [
          { id: 'a', label: 'Enforce phishing-resistant MFA (FIDO2/WebAuthn) for privileged and finance roles' },
          { id: 'b', label: 'Deploy SMS one-time passcodes as the primary MFA factor for finance executives' },
          { id: 'c', label: 'Use standard mobile push notifications without number matching for privileged roles' },
        ],
      },
      {
        key: 's4',
        label: 'Token binding / device posture',
        options: [
          { id: 'a', label: 'Permit token replay from any browser session if the initial password passed' },
          { id: 'b', label: 'Require registered, compliant devices and token protection for session use' },
          { id: 'c', label: 'Trust any unmanaged personal device once a user approves a push notification' },
        ],
      },
    ],
    explain: 'Risk-based re-auth kills replayed sessions; legacy auth bypasses MFA entirely; phishing-resistant MFA survives AiTM relays; device-bound tokens make a stolen token worthless off a trusted device.',
    rubric: {
      picks: { s1: 'b', s2: 'c', s3: 'a', s4: 'b' },
    },
  },

  // 12 — report-fields (the L2 case closeout)
  {
    id: 'med-pbq-12',
    type: 'report-fields',
    topic: 'Investigation Method',
    points: 15,
    stem: 'Write the IR-2081 closeout case summary. One line per field.',
    exhibit: {
      scenario: 'Known: brute-force success on svc_backup, hop to APP-SRV-04, persistence + C2, contained by account disable + isolation + egress block.',
      artifacts: [
        {
          label: 'Case summary template',
          kind: 'other',
          content: [
            'ENTRY    — how the actor got in',
            'SCOPE    — assets/accounts reached',
            'PERSIST  — the persistence mechanisms found',
            'EGRESS   — where the C2 went',
            'ACTIONS  — containment already executed',
            'GAP      — the detection gap the AAR must own',
          ].join('\n'),
        },
      ],
    },
    report: [
      { key: 'entry', label: 'ENTRY' },
      { key: 'scope', label: 'SCOPE' },
      { key: 'persist', label: 'PERSIST' },
      { key: 'egress', label: 'EGRESS' },
      { key: 'actions', label: 'ACTIONS' },
      { key: 'gap', label: 'GAP' },
    ],
    explain: 'Entry: brute-force success on svc_backup. Scope: FIN-LEG-01 + APP-SRV-04. Persistence: Run key + scheduled task. Egress: 203.0.113.90:443 every 60s. Actions: account disabled, hosts isolated, C2 blocked. Gap: the alert fired ~2.5h after C2 started (03:33 to 06:02) — detection engineering owns that AAR item.',
    rubric: {
      report: {
        entry: [['brute', 'password guess', '41 fail', 'repeated fail', 'credential']],
        scope: [['fin-leg-01', 'finleg01', 'finance'], ['app-srv-04', 'appsrv04']],
        persist: [['run key', 'runkey', 'registry', 'onedrivesync'], ['task', 'scheduled', 'telemetryhelper']],
        egress: [['203.0.113.90', '203.0.113', 'c2', '443']],
        actions: [['disabl', 'isolat', 'block', 'revok'], ['account', 'host', 'server', 'network', 'egress', 'svc_backup', 'c2']],
        gap: [['alert', 'detect', 'delay', 'dwell', 'miss', 'late'], ['hour', 'late', 'after', '2.5', '3h', '06:02', 'gap']],
      },
    },
  },
]
