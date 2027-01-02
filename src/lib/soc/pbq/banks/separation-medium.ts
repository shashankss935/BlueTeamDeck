// ============================================================
// PBQ separation bank — medium / Investigation (L2, ids 13-24).
// Server-only rubrics. Type order is shifted by one against the
// original bank so each mode half (even/odd slots) holds all 12
// interaction types once the 24-item pool splits disjointly.
// Every item is a self-contained scenario: no fact needed to
// answer one item lives in another item (or the other half).
// All evidence is synthetic training data authored for this exam.
// ============================================================
import type { PbqBank } from '../types'

export const MEDIUM_PBQ_SEPARATION: PbqBank = [
  // 13 — order-steps: scoping a suspected LSASS credential dump
  {
    id: 'medium-pbq-13',
    type: 'order-steps',
    topic: 'Investigation Method Craft',
    points: 15,
    stem: 'EDR reports a process reading LSASS memory on a server that also runs a line-of-business app. Order your investigation so you neither tip off an intruder nor break the business while you scope it.',
    exhibit: {
      scenario: 'SRV-APP-02, 23:40. The suspect process is still running; the app owner is unreachable until morning.',
      artifacts: [
        {
          label: 'EDR alert (synthetic training data)',
          kind: 'edr',
          content: 'Process svch0st.exe (unsigned, C:\\ProgramData\\svch0st.exe) opened lsass.exe with PROCESS_VM_READ. Parent: services.exe. First seen on this host 2 days ago. No network connection yet attributed to it.',
        },
      ],
    },
    steps: [
      { id: 'hunt-file-hash', text: 'Hunt the file hash, path and parent pattern across the estate to size the blast radius' },
      { id: 'preserve-volatile-evidence', text: 'Preserve volatile evidence: memory image and a process dump before anything is killed' },
      { id: 'write-scoped-incident', text: 'Write the scoped incident record: affected hosts, accounts exposed, eradication and credential-rotation plan' },
      { id: 'verify-alert-signer', text: 'Verify the alert: signer, path, parent and first-seen against the known-good baseline for this server' },
      { id: 'identify-which-accounts', text: 'Identify which accounts had logon sessions on the host since first-seen — those credentials are exposed' },
      { id: 'network-isolate-host', text: 'Network-isolate the host at the EDR/firewall while keeping it powered for forensics' },
      { id: 'rotate-exposed-credentials', text: 'Rotate exposed credentials and revoke sessions in dependency order (service accounts last, with owners)' },
    ],
    explain: 'Verify before you act, preserve volatile evidence before killing anything, isolate without powering off, work out whose credentials were in LSASS, hunt the estate, then rotate in an order that does not break services, and record scope. Killing the process first destroys the memory evidence; rotating before scoping misses exposed accounts.',
    rubric: { order: ['verify-alert-signer', 'preserve-volatile-evidence', 'network-isolate-host', 'identify-which-accounts', 'hunt-file-hash', 'rotate-exposed-credentials', 'write-scoped-incident'] },
  },

  // 14 — ioc-extract: Sysmon + DNS correlation with noise
  {
    id: 'medium-pbq-14',
    type: 'ioc-extract',
    topic: 'Investigation Method Craft',
    points: 15,
    stem: 'Correlate the Sysmon and DNS extracts to extract the stager\'s indicators. Two of the four processes are the signed software-deployment agent doing its normal job.',
    exhibit: {
      scenario: 'WS-ENG-41, user h.tanaka. Window 16:00-16:10.',
      artifacts: [
        {
          label: 'Sysmon process create (synthetic training data)',
          kind: 'sysmon',
          content: [
            '16:01  SCCMClient.exe (signed, Microsoft) -> ccmexec.exe /install KB5034441',
            '16:03  OUTLOOK.EXE -> rundll32.exe C:\\Users\\h.tanaka\\AppData\\Roaming\\msupdate.dll,Start',
            '16:03  rundll32.exe -> writes C:\\Users\\h.tanaka\\AppData\\Roaming\\msupdate.dll (unsigned)',
            '16:04  msupdate.dll SHA-256: 2c7d3c6459491a65830293cd3fb312ae257fa8c92590d85fa9814d9aed6f988c',
            '16:05  SCCMClient.exe -> BITS transfer from 10.24.1.15 (distribution point)',
          ].join('\n'),
        },
        {
          label: 'DNS + proxy (synthetic training data)',
          kind: 'dns',
          content: [
            '16:04  rundll32.exe DNS query update-cdn-check.example -> 198.51.100.141',
            '16:04  rundll32.exe HTTPS POST https://update-cdn-check.example/beacon?id=ENG41 (312 bytes, every 60s)',
            '16:06  chrome.exe DNS query intranet.corp.example -> 10.24.1.20',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'domain', label: 'Beacon domain' },
      { key: 'ip', label: 'IP the beacon domain resolved to' },
      { key: 'hash', label: 'SHA-256 of the unsigned DLL' },
      { key: 'loader', label: 'Signed Windows binary abused to load the DLL (file name)' },
      { key: 'dll', label: 'DLL file name dropped in AppData\\Roaming' },
    ],
    explain: 'Outlook spawned rundll32.exe loading an unsigned msupdate.dll from Roaming, which beacons to update-cdn-check.example (198.51.100.141). The SCCM/BITS rows are the signed deployment agent talking to an internal distribution point — blocking those would break patching.',
    rubric: {
      fields: {
        domain: ['update-cdn-check.example'],
        ip: ['198.51.100.141'],
        hash: ['2c7d3c6459491a65830293cd3fb312ae257fa8c92590d85fa9814d9aed6f988c'],
        loader: ['rundll32.exe', 'rundll32'],
        dll: ['msupdate.dll'],
      },
    },
  },

  // 15 — email-headers: thread-hijack BEC, DKIM passes for attacker domain
  {
    id: 'medium-pbq-15',
    type: 'email-headers',
    topic: 'Investigation Method Craft',
    points: 15,
    stem: 'A reply inside a genuine supplier thread asks for payment to a new account. The headers look better than a crude phish — read them precisely and fill the fields.',
    exhibit: {
      scenario: 'Real supplier domain: brightline-logistics.com. The thread subject and quoted history match a real shipment.',
      artifacts: [
        {
          label: 'Message headers (synthetic training data)',
          kind: 'email',
          content: [
            'From: "Brightline Logistics" <ops@brightline-logistics.com>',
            'Reply-To: ops@brightline-logistics-billing.com',
            'Return-Path: <ops@brightline-logistics-billing.com>',
            'Authentication-Results: mx.corp.example; spf=pass (198.51.100.88 authorised for brightline-logistics-billing.com); dkim=pass header.d=brightline-logistics-billing.com; dmarc=fail (no aligned identifier for brightline-logistics.com, p=reject)',
            'X-Mailer: Roundcube Webmail',
          ].join('\n'),
        },
        {
          label: 'Thread note (synthetic training data)',
          kind: 'email',
          content: 'The quoted history is genuine, but the genuine supplier signs with header.d=brightline-logistics.com and never uses Reply-To. The bank-change request is the first financial instruction in the thread.',
        },
      ],
    },
    fields: [
      { key: 'spf', label: 'SPF verdict (pass / fail / none)' },
      { key: 'dkim', label: 'DKIM verdict (pass / fail / none)' },
      { key: 'dmarc', label: 'DMARC verdict (pass / fail / none)' },
      { key: 'dkimdomain', label: 'Domain that actually DKIM-signed the message (header.d value)' },
      { key: 'replyto', label: 'Domain replies would go to' },
    ],
    explain: 'SPF and DKIM both pass — for the attacker\'s lookalike domain brightline-logistics-billing.com, which is also where replies go. DMARC fails because neither identifier aligns with the real From domain. Passing checks on the wrong domain are the hallmark of a registered-lookalike BEC, and the genuine quoted thread is there to borrow trust.',
    rubric: {
      fields: {
        spf: ['pass'],
        dkim: ['pass'],
        dmarc: ['fail'],
        dkimdomain: ['brightline-logistics-billing.com'],
        replyto: ['brightline-logistics-billing.com'],
      },
    },
  },

  // 16 — siem-query: SPL beaconing statistics
  {
    id: 'medium-pbq-16',
    type: 'siem-query',
    topic: 'Investigation Method Craft',
    points: 15,
    stem: 'Complete the Splunk hunt for beaconing: hosts contacting one external destination at near-regular intervals. Human browsing is irregular; a beacon\'s interval spread is tiny relative to its mean.',
    exhibit: {
      scenario: 'index=proxy has _time, src_ip, dest_ip, bytes_out. Draft query with four blanks:',
      artifacts: [
        {
          label: 'Draft SPL (synthetic training data)',
          kind: 'query',
          content: 'index=proxy earliest=-24h | ___ _time span=1m | stats count, avg(interval_sec) as mean_i, ___ as sd_i by src_ip, dest_ip | eval cv = sd_i/mean_i | where count >= 30 AND ___ | sort cv',
        },
      ],
    },
    picks: [
      {
        key: 'p1', label: 'Command that buckets events into 1-minute bins',
        options: [
          { id: 'a', label: 'bin'  },
          { id: 'b', label: 'dedup'  },
          { id: 'c', label: 'streamstats'  },
          { id: 'd', label: 'transaction'  },
        ],
      },
      {
        key: 'p2', label: 'Statistic that measures interval spread',
        options: [
          { id: 'a', label: 'stdev(interval_sec)'  },
          { id: 'b', label: 'sum(interval_sec)'  },
          { id: 'c', label: 'max(interval_sec)'  },
          { id: 'd', label: 'dc(interval_sec)'  },
        ],
      },
      {
        key: 'p3', label: 'Filter that keeps machine-regular beacons, drops browsing',
        options: [
          { id: 'a', label: 'mean_i > 3600'  },
          { id: 'b', label: 'count < 5'  },
          { id: 'c', label: 'cv > 1.0'  },
          { id: 'd', label: 'cv < 0.3'  },
        ],
      },
      {
        key: 'p4', label: 'Biggest false-positive source you must allowlist after this hunt',
        options: [
          { id: 'a', label: 'Failed password attempts'  },
          { id: 'b', label: 'Software update checks and monitoring agents on fixed timers'  },
          { id: 'c', label: 'Users reading long articles'  },
          { id: 'd', label: 'DNS lookups for the intranet'  },
        ],
      },
    ],
    explain: 'bin makes the time bins, stdev measures spread, and coefficient of variation cv = sd/mean under ~0.3 is machine-regular while browsing sits above 1. Legitimate timers — updaters, monitoring agents — beacon too, so the allowlist is part of the hunt, not an afterthought.',
    rubric: { picks: { p1: 'a', p2: 'a', p3: 'd', p4: 'b' } },
  },

  // 17 — packet-read: Zeek conn log, exfil among noise
  {
    id: 'medium-pbq-17',
    type: 'packet-read',
    topic: 'Investigation Method Craft',
    points: 15,
    stem: 'Read the Zeek conn.log extract from a file server. One connection moved data the wrong way. Extract its facts; the backup and patch rows are expected.',
    exhibit: {
      scenario: 'SRV-FILE-03 overnight window. orig = connection initiator, resp = responder.',
      artifacts: [
        {
          label: 'Zeek conn.log extract (synthetic training data)',
          kind: 'zeek',
          content: [
            '01:00  orig=10.24.2.30 (SRV-FILE-03) resp=10.24.1.60 (backup tenant gateway) resp_port=443 proto=tcp orig_bytes=412000000 resp_bytes=980000 duration=1800s service=ssl',
            '02:15  orig=10.24.2.30 (SRV-FILE-03) resp=52.113.194.132 resp_port=443 proto=tcp orig_bytes=84000 resp_bytes=12500000 duration=240s service=ssl',
            '03:41  orig=10.24.2.30 (SRV-FILE-03) resp=203.0.113.201 resp_port=8443 proto=tcp orig_bytes=48600000 resp_bytes=210000 duration=612s service=-',
            '04:05  orig=10.24.6.18 (WS-SALES-12) resp=10.24.2.30 (SRV-FILE-03) resp_port=445 proto=tcp orig_bytes=120000 resp_bytes=3400000 duration=95s service=smb',
          ].join('\n'),
        },
        {
          label: 'Context (synthetic training data)',
          kind: 'other',
          content: 'The 01:00 backup to the internal gateway and the 02:15 patch download (large resp_bytes = data coming IN) are both scheduled. No change ticket covers 03:41.',
        },
      ],
    },
    fields: [
      { key: 'dst', label: 'External destination IP of the suspicious upload' },
      { key: 'port', label: 'Destination port of that connection' },
      { key: 'direction', label: 'Direction of the bulk data (upload / download)' },
      { key: 'service', label: 'Zeek service field for that connection (ssl / smb / - )' },
    ],
    explain: 'At 03:41 SRV-FILE-03 sent 48.6 MB out (orig_bytes) to 203.0.113.201:8443 with almost nothing back and no recognised service — an upload/exfil shape. The backup is internal and scheduled; the 02:15 row is a download (resp_bytes dominates). Direction is decided by which byte counter is large, not by who initiated.',
    rubric: {
      fields: {
        dst: ['203.0.113.201'],
        port: ['8443'],
        direction: ['upload', 'exfiltration', 'exfil', 'outbound'],
        service: ['-', 'none', 'unknown'],
      },
    },
  },

  // 18 — timeline-build: ransomware precursor, mixed timezones
  {
    id: 'medium-pbq-18',
    type: 'timeline-build',
    topic: 'Investigation Method Craft',
    points: 15,
    stem: 'Reconstruct the intrusion that preceded a ransomware detonation. Careful: the VPN gateway logs in UTC, the endpoint in local time (UTC+2). Convert before you order.',
    exhibit: {
      scenario: 'Detonation was detected Monday 06:10 local. Logs pulled from VPN (UTC) and endpoint SRV-DB-01 (UTC+2).',
      artifacts: [
        {
          label: 'Raw log lines (synthetic training data)',
          kind: 'other',
          content: [
            'VPN (UTC)        Sun 21:14  svc_backup authenticates from 198.51.100.60 (first external use ever)',
            'Endpoint (UTC+2) Sun 23:31  svc_backup runs net group "Domain Admins" /domain',
            'Endpoint (UTC+2) Mon 00:05  vssadmin delete shadows /all /quiet',
            'VPN (UTC)        Sun 22:48  svc_backup session transfers 2.1 GB inbound to SRV-DB-01 (tool staging)',
            'Endpoint (UTC+2) Mon 01:20  Scheduled task "UpdateCheck" created, runs encryptor at 06:00',
            'Endpoint (UTC+2) Mon 06:10  Mass file rename detected; ransom note written',
          ].join('\n'),
        },
      ],
    },
    steps: [
      { id: '2-1-gb', text: '2.1 GB of tooling is staged onto the database server over the VPN session' },
      { id: 'encryption-detonates-ransom', text: 'Encryption detonates and the ransom note appears' },
      { id: 'backup-service-account', text: 'The backup service account logs in over VPN from an external address for the first time' },
      { id: 'volume-shadow-copies', text: 'Volume shadow copies are deleted' },
      { id: 'intruder-enumerates-domain', text: 'The intruder enumerates Domain Admins membership from the server' },
      { id: 'scheduled-task-planted', text: 'A scheduled task is planted to launch the encryptor at 06:00' },
    ],
    explain: 'Convert VPN times to local (UTC+2): logon Sun 23:14, Domain Admins enumeration 23:31, shadow-copy deletion Mon 00:05, tool staging 00:48 (22:48 UTC), scheduled task 01:20, detonation 06:10. Read raw, the 22:48 staging line looks like it precedes the 00:05 deletion — mixing UTC and local without converting scrambles exactly this sequence.',
    rubric: { order: ['backup-service-account', 'intruder-enumerates-domain', 'volume-shadow-copies', '2-1-gb', 'scheduled-task-planted', 'encryption-detonates-ransom'] },
  },

  // 19 — severity-assign: nuanced L2 queue
  {
    id: 'medium-pbq-19',
    type: 'severity-assign',
    topic: 'Investigation Method Craft',
    points: 15,
    stem: 'Assign severity and handling. Each row has a mitigating or aggravating fact — weigh the whole row, not the headline.',
    rows: [
      { id: 'helpdesk-reset-vip', label: 'Helpdesk reset a VIP password after a convincing phone impersonation', detail: 'Attacker signed in once, read 2 emails, session now revoked.' },
      { id: 'edr-agent-disabled', label: 'EDR agent disabled on 60 endpoints by a faulty policy push', detail: 'Change record exists; vendor fix ETA 4 hours; other controls still logging.' },
      { id: 'single-workstation-beaconing', label: 'Single workstation beaconing to a newly registered domain every 60s', detail: 'Host isolated by EDR already; no lateral movement seen.' },
      { id: 'dormant-scheduled-task', label: 'Dormant scheduled-task persistence found on one workstation, last run 40 days ago', detail: 'No C2 seen; host otherwise clean; user still active.' },
      { id: 'internet-facing-vpn', label: 'Internet-facing VPN appliance vulnerable to an exploited CVE, patch available', detail: 'MFA enforced, no exploitation signs in logs, patch window tonight.' },
    ],
    explain: 'Dormant persistence is medium/monitor while you eradicate and hunt siblings — real, but not active harm. The vulnerable VPN with MFA, no exploitation and a patch tonight is high/escalate to own the emergency patch. A successful VIP impersonation with mailbox read is high/escalate (BEC risk). Sixty blind endpoints is high/escalate — a coverage outage is an incident even with a benign cause. The isolated beacon is medium/monitor: contained, scope it before closing.',
    rubric: {
      severity: {
        'dormant-scheduled-task': { sev: 'medium', act: 'monitor' },
        'internet-facing-vpn': { sev: 'high', act: 'escalate' },
        'helpdesk-reset-vip': { sev: 'high', act: 'escalate' },
        'edr-agent-disabled': { sev: 'high', act: 'escalate' },
        'single-workstation-beaconing': { sev: 'medium', act: 'monitor' },
      },
    },
  },

  // 20 — contain-decide: stolen domain-admin token
  {
    id: 'medium-pbq-20',
    type: 'contain-decide',
    topic: 'Investigation Method Craft',
    points: 15,
    stem: 'A domain admin\'s token was stolen from a jump host and used to create a new admin account 20 minutes ago. Choose the containment set for the next hour.',
    exhibit: {
      scenario: 'The rogue account "svc_helpdesk2" is in Domain Admins. The jump host JMP-01 is the only confirmed foothold so far.',
      artifacts: [
        {
          label: 'Directory audit extract (synthetic training data)',
          kind: 'winevent',
          content: [
            '21:02  JMP-01: LSASS access by unsigned process (token theft suspected)',
            '21:19  Account svc_helpdesk2 created by da.morris session from JMP-01',
            '21:20  svc_helpdesk2 added to Domain Admins',
            '21:24  svc_helpdesk2 authenticates to DC-01 (no changes made yet)',
          ].join('\n'),
        },
      ],
    },
    rows: [{ id: 'actions', label: 'Next-hour containment set' }],
    choices: [
      { id: 'delete-svc-helpdesk2', text: 'Delete svc_helpdesk2 outright so the attacker cannot use it again' },
      { id: 'force-password-reset', text: 'Force a password reset for every user in the domain tonight' },
      { id: 'disable-svc-helpdesk2', text: 'Disable svc_helpdesk2 and remove it from Domain Admins, preserving its audit trail' },
      { id: 'isolate-jmp-01', text: 'Isolate JMP-01 and image memory before rebooting it' },
      { id: 'reset-da-morris', text: 'Reset da.morris\'s password and revoke all of da.morris\'s sessions/tickets' },
      { id: 'reset-krbtgt-account', text: 'Reset the krbtgt account twice, immediately, with no replication checks' },
      { id: 'hunt-other-new', text: 'Hunt for other new accounts, group changes and LSASS access across servers' },
    ],
    explain: 'Disable (not delete — you need the audit trail) the rogue admin, isolate and preserve the jump host, kill the stolen identity\'s sessions, and hunt for siblings. A rushed double krbtgt reset without replication checks can break Kerberos estate-wide and is only warranted with evidence of ticket forgery; a domain-wide reset tonight is disproportionate before scoping.',
    rubric: { contain: { actions: ['disable-svc-helpdesk2', 'isolate-jmp-01', 'reset-da-morris', 'hunt-other-new'] } },
  },

  // 21 — rule-match: Sigma-style selection + filter logic
  {
    id: 'medium-pbq-21',
    type: 'rule-match',
    topic: 'Investigation Method Craft',
    points: 15,
    stem: 'Detection logic: (Image endswith \\powershell.exe AND CommandLine contains "-enc") AND NOT (ParentImage endswith \\SCCMClient.exe). Which events fire the rule?',
    events: [
      { id: 'pwsh-exe-enc', text: 'pwsh.exe -enc SQBFAFgA... parent: cmd.exe' },
      { id: 'powershell-exe-encodedcommand', text: 'powershell.exe -EncodedCommand aQBmAA== parent: explorer.exe' },
      { id: 'powershell-exe-enc-3', text: 'powershell.exe -enc SQBFAFgA... parent: SCCMClient.exe, user: SYSTEM, 03:00' },
      { id: 'powershell-exe-enc', text: 'powershell.exe -enc SQBFAFgA... parent: WINWORD.EXE' },
      { id: 'powershell-exe-enc-2', text: 'powershell.exe -enc JABzAD0A... parent: SCCMClient.exe (software deployment)' },
      { id: 'powershell-exe-file', text: 'powershell.exe -File C:\\Scripts\\backup.ps1 parent: services.exe' },
    ],
    explain: 'powershell-exe-enc and powershell-exe-encodedcommand fire: powershell.exe with "-enc" in the command line and a non-SCCM parent — Sigma contains matching is case-insensitive, so -EncodedCommand matches "-enc". w2/powershell-exe-enc-3 are filtered by the SCCM parent exclusion, powershell-exe-file has no encoded command, and pwsh-exe-enc is pwsh.exe (the rule names powershell.exe — a coverage gap worth fixing, but not a match as written).',
    rubric: { matching: ['powershell-exe-enc', 'powershell-exe-encodedcommand'] },
  },

  // 22 — config-hardening: AD hardening picks
  {
    id: 'medium-pbq-22',
    type: 'config-hardening',
    topic: 'Investigation Method Craft',
    points: 15,
    stem: 'Pick the Active Directory hardening change that actually closes the attack path in each decision.',
    picks: [
      {
        key: 'h1', label: 'Local admin passwords are identical on every workstation',
        options: [
          { id: 'a', label: 'Make the shared password 20 characters instead of 12'  },
          { id: 'b', label: 'Deploy Windows LAPS so each machine has a unique, rotated local admin password'  },
          { id: 'c', label: 'Rename the local Administrator account to something obscure'  },
        ],
      },
      {
        key: 'h2', label: 'SMB relay risk between workstations and servers',
        options: [
          { id: 'a', label: 'Block SMB at the perimeter firewall only'  },
          { id: 'b', label: 'Require SMB signing on servers and workstations'  },
          { id: 'c', label: 'Disable the Computer Browser service'  },
        ],
      },
      {
        key: 'h3', label: 'Domain admins log on to ordinary user workstations for support',
        options: [
          { id: 'a', label: 'Tier administration: DA accounts only on DCs/jump hosts, separate workstation-admin accounts'  },
          { id: 'b', label: 'Audit DA logons weekly and remind admins to be careful'  },
          { id: 'c', label: 'Give domain admins stronger passwords'  },
        ],
      },
      {
        key: 'h4', label: 'Service account with Domain Admin rights runs a legacy app',
        options: [
          { id: 'a', label: 'Rename it to look like a normal user account'  },
          { id: 'b', label: 'Replace with a group Managed Service Account scoped to only what the app needs'  },
          { id: 'c', label: 'Set its password to never expire so the app never breaks'  },
        ],
      },
    ],
    explain: 'LAPS kills pass-the-hash across workstations; SMB signing kills relay; tiering keeps DA credentials off hosts where they can be stolen; a scoped gMSA removes standing domain-admin privilege from a service. Renaming and longer shared passwords do not change the attack path.',
    rubric: { picks: { h1: 'b', h2: 'b', h3: 'a', h4: 'b' } },
  },

  // 23 — report-fields: lateral movement incident report
  {
    id: 'medium-pbq-23',
    type: 'report-fields',
    topic: 'Investigation Method Craft',
    points: 15,
    stem: 'Write the L2 incident report fields from the evidence. State scope honestly — what is confirmed, what is still unknown — in your own words.',
    exhibit: {
      scenario: 'Investigation notes, 6 hours in. Containment is partial.',
      artifacts: [
        {
          label: 'Findings (synthetic training data)',
          kind: 'other',
          content: 'Intruder entered via phished VPN account of contractor c.vidal (no MFA on contractor VPN group). Moved WS-VPN-14 -> SRV-FILE-03 using PsExec with c.vidal credentials, then created local admin "support2" on SRV-FILE-03. No evidence yet of access to DC-01 or the finance database; log retention on SRV-FILE-03 only covers 7 days. c.vidal disabled, support2 disabled, SRV-FILE-03 isolated.',
        },
        {
          label: 'Open questions (synthetic training data)',
          kind: 'other',
          content: 'Dwell time before the 7-day log window unknown. Whether data was read from SRV-FILE-03 shares is unconfirmed — file-access auditing was off. Contractor VPN group still lacks MFA for 14 other accounts.',
        },
      ],
    },
    report: [
      { key: 'summary', label: 'What happened (entry, movement, persistence)' },
      { key: 'impact', label: 'Confirmed impact and what remains unknown' },
      { key: 'next', label: 'Next actions and owner' },
    ],
    explain: 'The report must chain entry (phished contractor VPN, no MFA) -> PsExec lateral movement -> local-admin persistence; separate confirmed scope (one server, contained) from unknowns (dwell time, data access with auditing off); and assign the MFA fix for the remaining contractor accounts, not just this incident.',
    rubric: {
      report: {
        summary: [['c.vidal', 'contractor', 'vpn'], ['psexec', 'lateral', 'srv-file-03'], ['support2', 'local admin', 'persistence']],
        impact: [['contained', 'isolated', 'one server', 'srv-file-03'], ['unknown', 'unconfirmed', 'dwell', 'auditing was off', 'no evidence']],
        next: [['mfa'], ['contractor', '14', 'hunt', 'forensic', 'image']],
      },
    },
  },

  // 24 — triage-matrix: ambiguous twins
  {
    id: 'medium-pbq-24',
    type: 'triage-matrix',
    topic: 'Investigation Method Craft',
    points: 15,
    stem: 'Classify each alert and mark escalation. Every row has a benign explanation available — decide whether the evidence actually supports it.',
    exhibit: {
      scenario: 'L2 queue with your enrichment attached.',
      artifacts: [
        {
          label: 'Alerts + enrichment (synthetic training data)',
          kind: 'other',
          content: [
            'Q-1 PsExec service creation on SRV-APP-02 by svc_deploy during the approved deployment window; binary hash matches the deployment package.',
            'Q-2 PsExec service creation on SRV-DB-01 by svc_deploy at 02:40, no deployment window, source is a user workstation.',
            'Q-3 "Impossible travel" for exec e.larsen: London 09:00, New York 15:30 same day, MFA passed, corporate travel booking exists.',
            'Q-4 Kerberos RC4 ticket requests (etype 0x17) for 30 service accounts from WS-ENG-41 in 2 minutes; estate enforces AES.',
            'Q-5 Vulnerability scan of the server VLAN from the scanner appliance inside its weekly window; findings auto-ticketed.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'q-3-exec', label: 'Q-3 exec impossible travel with booking and MFA' },
      { id: 'q-4-rc4', label: 'Q-4 RC4 Kerberos requests for 30 service accounts (Kerberoasting shape)' },
      { id: 'q-5-scheduled', label: 'Q-5 scheduled vulnerability scan in its window' },
      { id: 'q-1-psexec', label: 'Q-1 PsExec by deployment account inside its window' },
      { id: 'q-2-psexec', label: 'Q-2 PsExec to the DB server at 02:40 from a workstation' },
    ],
    explain: 'Same tool, opposite verdicts: Q-1 is benign (approved window, hash matches), Q-2 is a tp to escalate (02:40, workstation source, DB target). Q-3 is benign — the travel is documented and physically feasible. Q-4 is a tp: bulk RC4 requests in an AES estate is Kerberoasting until proven otherwise — escalate. Q-5 is benign expected scanning.',
    rubric: {
      triage: {
        'q-1-psexec': { cls: 'benign', escalate: false },
        'q-2-psexec': { cls: 'tp', escalate: true },
        'q-3-exec': { cls: 'benign', escalate: false },
        'q-4-rc4': { cls: 'tp', escalate: true },
        'q-5-scheduled': { cls: 'benign', escalate: false },
      },
    },
  },
]
