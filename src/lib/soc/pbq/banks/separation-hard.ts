// ============================================================
// PBQ separation bank — hard / Threat Hunting (L3, ids 13-24).
// Server-only rubrics. Type order is shifted by one against the
// original bank so each mode half (even/odd slots) holds all 12
// interaction types once the 24-item pool splits disjointly.
// Every item is a self-contained scenario: no fact needed to
// answer one item lives in another item (or the other half).
// All evidence is synthetic training data authored for this exam.
// ============================================================
import type { PbqBank } from '../types'

export const HARD_PBQ_SEPARATION: PbqBank = [
  // 13 — order-steps: hypothesis-driven hunt for LOLBin abuse
  {
    id: 'hard-pbq-13',
    type: 'order-steps',
    topic: 'Threat Hunting Craft',
    points: 15,
    stem: 'Intel suggests a crew active in your sector abuses msbuild.exe and InstallUtil.exe to run code past application control. Order the hunt you would run over 90 days of process telemetry.',
    exhibit: {
      scenario: 'You have Sysmon process-create with parent, command line and hashes for 90 days. No alert has fired on either binary.',
      artifacts: [
        {
          label: 'Hunt charter (synthetic training data)',
          kind: 'other',
          content: 'Hypothesis: an intruder already inside uses signed Microsoft build/install utilities to execute unsigned code. Success = find it, or state with evidence how thoroughly it was looked for.',
        },
      ],
    },
    steps: [
      { id: 'stack-count-parents', text: 'Stack-count parents, command-line shapes and signer status to separate build-server normality from outliers' },
      { id: 'state-falsifiable-hypothesis', text: 'State the falsifiable hypothesis and what evidence would kill it (e.g. all executions signed, expected parents, build hosts only)' },
      { id: 'convert-confirmed-findings', text: 'Convert confirmed findings into a tested detection and report residual coverage gaps (hosts without Sysmon, retention limits)' },
      { id: 'baseline-legitimate-use', text: 'Baseline legitimate use: which hosts, parents and users ever run these binaries normally' },
      { id: 'validate-surviving-outliers', text: 'Validate surviving outliers against change records, software inventory and asset owners before declaring intrusion' },
      { id: 'confirm-telemetry-can', text: 'Confirm the telemetry can answer the question: field completeness, 90-day retention, clock quality' },
      { id: 'pivot-outliers-network', text: 'Pivot outliers into network, file-write and persistence telemetry to build the intrusion chain' },
    ],
    explain: 'Hypothesis and falsification first, telemetry fitness second, baseline before outlier hunting, stack-counting to find rarity, pivoting to build the chain, validation against change/owner context, then detection conversion plus an honest coverage statement. Hunting before baselining drowns you in build-server noise; declaring intrusion before validation burns credibility.',
    rubric: { order: ['state-falsifiable-hypothesis', 'confirm-telemetry-can', 'baseline-legitimate-use', 'stack-count-parents', 'pivot-outliers-network', 'validate-surviving-outliers', 'convert-confirmed-findings'] },
  },

  // 14 — ioc-extract: implant triage across memory/DNS/proxy
  {
    id: 'hard-pbq-14',
    type: 'ioc-extract',
    topic: 'Threat Hunting Craft',
    points: 15,
    stem: 'Three artifacts from one hunt hit. Extract the implant\'s indicators, separating them from the legitimate CDN and update traffic in the same extracts.',
    exhibit: {
      scenario: 'WS-DEV-19, user a.kowalski. Hunt flagged a rare parent-child pair; artifacts pulled for triage.',
      artifacts: [
        {
          label: 'Memory strings from msbuild.exe child (synthetic training data)',
          kind: 'forensic',
          content: [
            'Mutex: Global\\KX7-Update-Check-4419',
            'User-Agent: Mozilla/5.0 (compatible; KXSync/2.1)',
            'POST /api/v2/telemetry?id=DEV19 HTTP/1.1  Host: sync.kx-telemetry.example',
            'Loader SHA-256: 7f2ba8ddb3b3c341ba27ded743707902b089a2be4488981d00c43366e56bd753',
          ].join('\n'),
        },
        {
          label: 'DNS + proxy same hour (synthetic training data)',
          kind: 'dns',
          content: [
            'msbuild.exe -> DNS sync.kx-telemetry.example -> 198.51.100.207, HTTPS POST every 300s +/- 45s jitter',
            'chrome.exe -> DNS fonts.gstatic.com -> 142.250.72.46, HTTPS GET (normal browsing)',
            'VSCodeSetup.exe (signed) -> DNS update.code.visualstudio.com -> 13.107.42.16, HTTPS GET',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'domain', label: 'Implant C2 domain' },
      { key: 'ip', label: 'IP the C2 domain resolved to' },
      { key: 'hash', label: 'SHA-256 of the loader' },
      { key: 'mutex', label: 'Mutex name created by the implant (full string)' },
      { key: 'ua', label: 'Distinctive User-Agent token (the KXSync part with version)' },
    ],
    explain: 'The implant beacons from msbuild.exe to sync.kx-telemetry.example (198.51.100.207) with jittered 300s intervals, mutex Global\\KX7-Update-Check-4419 and UA token KXSync/2.1. The Google Fonts and VS Code update rows are signed, expected developer traffic — the hunt value is in the rare parent plus the implant\'s own artefacts.',
    rubric: {
      fields: {
        domain: ['sync.kx-telemetry.example'],
        ip: ['198.51.100.207'],
        hash: ['7f2ba8ddb3b3c341ba27ded743707902b089a2be4488981d00c43366e56bd753'],
        mutex: ['Global\\KX7-Update-Check-4419'],
        ua: ['KXSync/2.1'],
      },
    },
  },

  // 15 — email-headers: compromised vendor, everything passes
  {
    id: 'hard-pbq-15',
    type: 'email-headers',
    topic: 'Threat Hunting Craft',
    points: 15,
    stem: 'A payment instruction arrives from a real vendor address and every authentication check passes. Read the headers and the thread context, then fill the fields — the interesting answers are not the verdicts.',
    exhibit: {
      scenario: 'Vendor: halloran-steel.com, a genuine supplier for 3 years. This message changes remittance details mid-contract.',
      artifacts: [
        {
          label: 'Message headers (synthetic training data)',
          kind: 'email',
          content: [
            'From: "Halloran Steel AR" <ar@halloran-steel.com>',
            'Return-Path: <ar@halloran-steel.com>',
            'Authentication-Results: mx.corp.example; spf=pass (203.0.113.14 authorised for halloran-steel.com); dkim=pass header.d=halloran-steel.com; dmarc=pass (aligned, p=reject)',
            'Received: from mail.halloran-steel.com (203.0.113.14) by mx.corp.example',
            'X-Originating-IP: 198.51.100.99',
          ].join('\n'),
        },
        {
          label: 'Baseline (synthetic training data)',
          kind: 'email',
          content: 'All previous vendor mail originated from 203.0.113.14 with no X-Originating-IP header. The vendor\'s AR mailbox was later confirmed compromised; the attacker sent through the real account via webmail, hence the foreign originating IP.',
        },
      ],
    },
    fields: [
      { key: 'spf', label: 'SPF verdict (pass / fail / none)' },
      { key: 'dkim', label: 'DKIM verdict (pass / fail / none)' },
      { key: 'dmarc', label: 'DMARC verdict (pass / fail / none)' },
      { key: 'origin', label: 'X-Originating-IP value (the anomaly)' },
      { key: 'verdict', label: 'Overall judgement (genuine / compromised-account / spoofed)' },
    ],
    explain: 'SPF, DKIM and DMARC all pass because the mail really came from the vendor\'s infrastructure — the account itself was compromised and used via webmail, betrayed by the foreign X-Originating-IP 198.51.100.99 against a clean baseline. Authentication proves the domain, never the intent; bank-detail changes need out-of-band verification regardless.',
    rubric: {
      fields: {
        spf: ['pass'],
        dkim: ['pass'],
        dmarc: ['pass'],
        origin: ['198.51.100.99'],
        verdict: ['compromised-account', 'compromised account', 'compromised'],
      },
    },
  },

  // 16 — siem-query: KQL rarity hunt with join
  {
    id: 'hard-pbq-16',
    type: 'siem-query',
    topic: 'Threat Hunting Craft',
    points: 15,
    stem: 'Complete the KQL hunt for rare process-parent pairs: pairs seen on fewer than 3 hosts in 30 days, excluding the known software-deployment parent. Rarity is the signal; volume is the noise.',
    exhibit: {
      scenario: 'DeviceProcessEvents: Timestamp, DeviceName, FileName, InitiatingProcessFileName, AccountName.',
      artifacts: [
        {
          label: 'Draft KQL (synthetic training data)',
          kind: 'query',
          content: [
            'DeviceProcessEvents',
            '| where Timestamp > ago(30d)',
            '| where InitiatingProcessFileName != "SCCMClient.exe"',
            '| summarize Hosts = ___ (DeviceName), Events = count() by FileName, InitiatingProcessFileName',
            '| where Hosts < 3',
            '| ___ by Events asc',
          ].join('\n'),
        },
      ],
    },
    picks: [
      {
        key: 'p1', label: 'Aggregation that counts distinct hosts per pair',
        options: [
          { id: 'a', label: 'count()'  },
          { id: 'b', label: 'dcount(DeviceName)'  },
          { id: 'c', label: 'sum(DeviceName)'  },
          { id: 'd', label: 'arg_max(DeviceName)'  },
        ],
      },
      {
        key: 'p2', label: 'Operator that puts rarest pairs first',
        options: [
          { id: 'a', label: 'sort'  },
          { id: 'b', label: 'top'  },
          { id: 'c', label: 'extend'  },
          { id: 'd', label: 'project'  },
        ],
      },
      {
        key: 'p3', label: 'Why exclude the SCCM parent before aggregating, not after?',
        options: [
          { id: 'a', label: 'It reduces rows scanned and keeps rarity counts honest for the pairs that remain'  },
          { id: 'b', label: 'SCCM rows would otherwise sort first'  },
          { id: 'c', label: 'Excluding after aggregation changes the host counts of surviving pairs'  },
          { id: 'd', label: 'KQL cannot filter after summarize'  },
        ],
      },
      {
        key: 'p4', label: 'First validation step for a surviving rare pair',
        options: [
          { id: 'a', label: 'Raise severity to critical because rare means malicious'  },
          { id: 'b', label: 'Block the binary estate-wide immediately'  },
          { id: 'c', label: 'Check signer, prevalence over 90 days, change records and the device owner\'s role'  },
          { id: 'd', label: 'Delete the pair from the results as a false positive'  },
        ],
      },
    ],
    explain: 'dcount gives distinct hosts (count() would count events, so one noisy host looks widespread). sort/order both work in KQL — sort is the draft\'s verb. Filtering the deployment parent first cuts scan volume without distorting other pairs\' counts. Rarity is a lead, not a verdict: signer, longer prevalence, change and owner context validate it.',
    rubric: { picks: { p1: 'b', p2: 'a', p3: 'a', p4: 'c' } },
  },

  // 17 — packet-read: TLS metadata hunt
  {
    id: 'hard-pbq-17',
    type: 'packet-read',
    topic: 'Threat Hunting Craft',
    points: 15,
    stem: 'TLS payloads are encrypted, but metadata is not. From the Zeek ssl.log extract, extract the facts of the session that a hunter should pull first.',
    exhibit: {
      scenario: 'One workstation, one hour. Three TLS sessions to external hosts.',
      artifacts: [
        {
          label: 'Zeek ssl.log extract (synthetic training data)',
          kind: 'zeek',
          content: [
            '10:02 orig=10.24.8.41 resp=142.250.72.14:443 server_name=www.google.com issuer=Google Trust Services cert_age_days=41 ja3=771,4865-4866,0-23-65281 validation=ok',
            '10:17 orig=10.24.8.41 resp=198.51.100.207:443 server_name=sync.kx-telemetry.example issuer=Let\'s Encrypt cert_age_days=2 ja3=771,4865-4866,0-23-65281 validation=ok',
            '10:31 orig=10.24.8.41 resp=52.113.194.132:443 server_name=outlook.office365.com issuer=DigiCert cert_age_days=210 ja3=771,4865-4866,0-23-65281 validation=ok',
          ].join('\n'),
        },
        {
          label: 'Context (synthetic training data)',
          kind: 'other',
          content: 'All three sessions share the same JA3 (same client TLS stack). sync.kx-telemetry.example was registered 3 days ago and has no other clients in the estate. The other two are long-lived, high-prevalence services.',
        },
      ],
    },
    fields: [
      { key: 'sni', label: 'SNI (server_name) of the session to pull first' },
      { key: 'dst', label: 'Destination IP of that session' },
      { key: 'certage', label: 'Certificate age in days for that session (number)' },
      { key: 'signal', label: 'Why this session stands out despite valid TLS (newly-registered / expired-cert / self-signed)' },
    ],
    explain: 'sync.kx-telemetry.example (198.51.100.207) pairs a 3-day-old domain and 2-day-old certificate with zero estate prevalence — valid TLS and a matching JA3 do not make it benign. Google and Microsoft sessions are high-prevalence with aged certs. Hunting TLS means ranking metadata rarity, not waiting for decryption.',
    rubric: {
      fields: {
        sni: ['sync.kx-telemetry.example'],
        dst: ['198.51.100.207'],
        certage: ['2', '2 days'],
        signal: ['newly-registered', 'newly registered', 'new domain', 'low prevalence'],
      },
    },
  },

  // 18 — timeline-build: long-dwell intrusion
  {
    id: 'hard-pbq-18',
    type: 'timeline-build',
    topic: 'Threat Hunting Craft',
    points: 15,
    stem: 'A hunt found the tail of an intrusion. Reconstruct the full dwell timeline from the dated evidence, earliest first.',
    exhibit: {
      scenario: 'Evidence assembled from mail, EDR, directory and proxy retention. Dates are all UTC.',
      artifacts: [
        {
          label: 'Dated evidence (synthetic training data)',
          kind: 'other',
          content: [
            'Mar 03  Spearphish to a.kowalski; macro document opened, no EDR alert (rule did not exist yet)',
            'Mar 05  First beacon to sync.kx-telemetry.example from WS-DEV-19, 300s jittered interval',
            'Mar 19  New local admin "devops_backup" created on WS-DEV-19 outside change process',
            'Apr 02  LSASS access on WS-DEV-19; a.kowalski token reused to SRV-BUILD-01',
            'Apr 16  Source-code archive staged in C:\\ProgramData\\cache.zip on SRV-BUILD-01',
            'Apr 17  380 MB HTTPS upload from SRV-BUILD-01 to sync.kx-telemetry.example',
            'May 01  Hunt query for rare msbuild parents surfaces WS-DEV-19; investigation opens',
          ].join('\n'),
        },
      ],
    },
    steps: [
      { id: 'source-code-archive', text: 'A source-code archive is staged on the build server' },
      { id: 'jittered-beaconing-telemetry', text: 'Jittered beaconing to the telemetry domain begins' },
      { id: 'hunt-rare-process', text: 'A hunt for rare process parents finally surfaces the host' },
      { id: 'credential-theft-enables', text: 'Credential theft enables token reuse onto the build server' },
      { id: 'spearphishing-macro-document', text: 'Spearphishing macro document is opened by the developer' },
      { id: '380-mb-uploaded', text: '380 MB is uploaded to the C2 domain' },
      { id: 'rogue-local-admin', text: 'A rogue local admin account is created for persistence' },
    ],
    explain: 'Mar 03 initial access -> Mar 05 beaconing -> Mar 19 persistence -> Apr 02 credential theft and lateral movement -> Apr 16 staging -> Apr 17 exfiltration -> May 01 hunt discovery. Dwell was ~59 days and exfiltration preceded discovery by two weeks — the timeline, not the discovery date, defines impact and notification duties.',
    rubric: { order: ['spearphishing-macro-document', 'jittered-beaconing-telemetry', 'rogue-local-admin', 'credential-theft-enables', 'source-code-archive', '380-mb-uploaded', 'hunt-rare-process'] },
  },

  // 19 — severity-assign: strategic severity
  {
    id: 'hard-pbq-19',
    type: 'severity-assign',
    topic: 'Threat Hunting Craft',
    points: 15,
    stem: 'Assign severity and handling at L3 scope: blast radius, detection coverage and business exposure count as much as the single-host facts.',
    rows: [
      { id: 'build-server-compromised', label: 'Build server compromised for 6 weeks; signed releases shipped in that window', detail: 'Exfiltration confirmed; release-signing key was on the host.' },
      { id: 'hunt-finds-90', label: 'Hunt finds a 90-day telemetry blind spot: 40% of servers never forwarded Sysmon', detail: 'No intrusion evidence inside the blind spot — because there is no data.' },
      { id: 'single-developer-workstation', label: 'Single developer workstation with dormant implant, isolated, no lateral movement', detail: 'Full memory image captured; hunt of siblings clean.' },
      { id: 'ransomware-affiliate-actively', label: 'Ransomware affiliate actively negotiating after double extortion of a subsidiary', detail: 'Legal and comms engaged; parent network segmented and clean so far.' },
      { id: 'detection-rule-lsass', label: 'Detection rule for LSASS access found disabled in production for 3 months', detail: 'Change record shows a tuning edit; nobody noticed the disable.' },
    ],
    explain: 'A compromised build server with the signing key and shipped releases is critical/escalate — supply-chain trust is the impact. A 40% telemetry blind spot is high/escalate: absence of evidence there is meaningless. The isolated dormant implant is medium/monitor through eradication. Active double extortion is critical/escalate even in a subsidiary. A silently disabled LSASS rule is high/escalate as a coverage incident with its own hunt-back.',
    rubric: {
      severity: {
        'build-server-compromised': { sev: 'critical', act: 'escalate' },
        'hunt-finds-90': { sev: 'high', act: 'escalate' },
        'single-developer-workstation': { sev: 'medium', act: 'monitor' },
        'ransomware-affiliate-actively': { sev: 'critical', act: 'escalate' },
        'detection-rule-lsass': { sev: 'high', act: 'escalate' },
      },
    },
  },

  // 20 — contain-decide: build-server supply-chain compromise
  {
    id: 'hard-pbq-20',
    type: 'contain-decide',
    topic: 'Threat Hunting Craft',
    points: 15,
    stem: 'SRV-BUILD-01 was intruded for 6 weeks and the release-signing key lived on it. Choose the containment set for the first day.',
    exhibit: {
      scenario: 'Three signed releases shipped during the dwell window. Customers auto-update. The intruder\'s access path is not yet fully mapped.',
      artifacts: [
        {
          label: 'Situation summary (synthetic training data)',
          kind: 'other',
          content: 'Confirmed: beaconing, credential theft, source staging, 380 MB exfiltration. Unknown: whether build artefacts were modified, whether the signing key was copied, full account exposure.',
        },
      ],
    },
    rows: [{ id: 'actions', label: 'First-day containment set' }],
    choices: [
      { id: 'halt-releases-auto', text: 'Halt releases and auto-update pushes until artefact integrity is verified' },
      { id: 'revoke-rotate-release', text: 'Revoke and rotate the release-signing key; re-sign verified artefacts with a new key' },
      { id: 'rebuild-build-server', text: 'Rebuild the build server from known-good media and re-issue all build credentials' },
      { id: 'quietly-patch-server', text: 'Quietly patch the server and keep shipping to avoid alarming customers' },
      { id: 'diff-shipped-artefacts', text: 'Diff shipped artefacts against source and reproducible-build hashes for the dwell window' },
      { id: 'delete-build-server', text: 'Delete the build server VM immediately to stop the intruder' },
      { id: 'announce-full-details', text: 'Announce full details publicly before scoping is complete' },
    ],
    explain: 'Stop the supply chain bleeding (halt pushes), treat the signing key as copied (revoke/rotate), verify what customers actually received (artefact diffing), and rebuild clean. Quiet patching leaves possibly-trojanised releases flowing; deleting the VM destroys scoping evidence; premature full disclosure before facts exist helps no one — disclosure follows scoping, with legal/comms.',
    rubric: { contain: { actions: ['halt-releases-auto', 'revoke-rotate-release', 'rebuild-build-server', 'diff-shipped-artefacts'] } },
  },

  // 21 — rule-match: correlation rule with rarity condition
  {
    id: 'hard-pbq-21',
    type: 'rule-match',
    topic: 'Threat Hunting Craft',
    points: 15,
    stem: 'Correlation rule: alert when a host shows (a) a rare parent-child pair (seen on <3 hosts in 30d) AND (b) an outbound connection to a domain registered <14 days ago, within the same hour. Which hosts alert?',
    events: [
      { id: 'ws-fin-31', text: 'WS-FIN-31: WINWORD.EXE spawns powershell.exe (1 host ever); 3 hours later connects to 6-day-old domain' },
      { id: 'ws-hr-09', text: 'WS-HR-09: explorer.exe spawns chrome.exe (900 hosts); connects to 1-day-old domain' },
      { id: 'ws-dev-22', text: 'WS-DEV-22: InstallUtil.exe loads unsigned DLL (1 host ever); 40 min later connects to 10-day-old domain' },
      { id: 'ws-dev-19', text: 'WS-DEV-19: msbuild.exe spawns cmd.exe (2 hosts ever); 20 min later connects to 3-day-old domain' },
      { id: 'ws-eng-41', text: 'WS-ENG-41: OUTLOOK.EXE spawns rundll32.exe (2 hosts ever); connects to 2-year-old vendor domain' },
      { id: 'srv-build-01', text: 'SRV-BUILD-01: msbuild.exe spawns cl.exe (seen on 40 hosts); connects to 5-day-old domain' },
    ],
    explain: 'Both conditions inside one hour: WS-DEV-19 and WS-DEV-22 alert. WS-ENG-41 fails the domain-age leg, SRV-BUILD-01 and WS-HR-09 fail rarity, and WS-FIN-31\'s legs are 3 hours apart — outside the correlation window as written, however suspicious it looks. Correlation rules fire on their logic, not on vibes; widen the window deliberately if you want that case.',
    rubric: { matching: ['ws-dev-19', 'ws-dev-22'] },
  },

  // 22 — config-hardening: telemetry + credential hardening
  {
    id: 'hard-pbq-22',
    type: 'config-hardening',
    topic: 'Threat Hunting Craft',
    points: 15,
    stem: 'Four gaps from the last intrusion, named in each decision. Match the hardening control to the gap it actually closes.',
    picks: [
      {
        key: 'h1', label: 'Gap: LSASS credential theft is invisible on most servers',
        options: [
          { id: 'a', label: 'Enable Credential Guard and LSA protection (RunAsPPL) on servers'  },
          { id: 'b', label: 'Increase the password length policy for server admins'  },
          { id: 'c', label: 'Block mimikatz.exe by filename in the EDR'  },
        ],
      },
      {
        key: 'h2', label: 'Gap: hunts keep failing because process command lines are not logged',
        options: [
          { id: 'a', label: 'Extend firewall log retention to 1 year'  },
          { id: 'b', label: 'Enable verbose logging on the mail gateway'  },
          { id: 'c', label: 'Turn on 4688 command-line auditing / Sysmon process-create with command line, forwarded centrally'  },
        ],
      },
      {
        key: 'h3', label: 'Gap: unsigned code runs freely on developer workstations',
        options: [
          { id: 'a', label: 'Scan workstations with antivirus twice a day instead of once'  },
          { id: 'b', label: 'Application control (WDAC/AppLocker) allowing signed code + managed installer paths'  },
          { id: 'c', label: 'Remove local admin from developers and hope installers stop'  },
        ],
      },
      {
        key: 'h4', label: 'Gap: detection rules silently stop firing and nobody notices',
        options: [
          { id: 'a', label: 'Add rule-health monitoring: expected fire-rate bands, synthetic test events, alert on silence'  },
          { id: 'b', label: 'Review all rules once a year in a workshop'  },
          { id: 'c', label: 'Lower every rule threshold so they fire more often'  },
        ],
      },
    ],
    explain: 'Credential Guard/LSA protection makes LSASS theft hard and noisy; command-line telemetry is the hunt substrate; application control stops unsigned execution rather than chasing filenames; rule-health monitoring with synthetic events catches silent disablement. Filename blocks and annual reviews do not survive contact with an intruder or a tuning edit.',
    rubric: { picks: { h1: 'a', h2: 'c', h3: 'b', h4: 'a' } },
  },

  // 23 — report-fields: hunt findings to leadership
  {
    id: 'hard-pbq-23',
    type: 'report-fields',
    topic: 'Threat Hunting Craft',
    points: 15,
    stem: 'Write the leadership summary fields for the completed hunt. Decision-grade means impact, confidence and residual risk — not a log dump.',
    exhibit: {
      scenario: 'Hunt closed after 3 weeks. Findings below are final.',
      artifacts: [
        {
          label: 'Hunt findings (synthetic training data)',
          kind: 'other',
          content: 'Hypothesis confirmed: intruder dwelled 59 days from a spearphished developer workstation, reached the build server, exfiltrated 380 MB of source. Signing key treated as compromised and rotated; shipped artefacts verified clean against reproducible builds. 40% of servers lacked Sysmon forwarding for the dwell window, so absence of further findings there is weak evidence. New detections deployed for rare LOLBin parents and new-domain beacons; telemetry gap remediation funded, ETA 6 weeks.',
        },
      ],
    },
    report: [
      { key: 'summary', label: 'What happened and how we know' },
      { key: 'impact', label: 'Business impact and residual risk' },
      { key: 'next', label: 'Decisions/actions needed and owner' },
    ],
    explain: 'Leadership needs the chain (spearphish -> 59-day dwell -> build server -> source exfiltration), the trust consequence (signing key rotated, artefacts verified), and the honest residual risk: the 40% telemetry blind spot means "no more findings" is weak. Actions name the funded remediation and its ETA.',
    rubric: {
      report: {
        summary: [['59', 'dwell', 'spearphish'], ['build server', 'source', 'exfiltrat']],
        impact: [['signing key', 'rotated', 'artefact', 'artifact'], ['blind spot', '40%', 'telemetry gap', 'residual', 'weak evidence']],
        next: [['telemetry', 'sysmon', 'remediation'], ['detection', 'eta', '6 weeks', 'owner', 'funded']],
      },
    },
  },

  // 24 — triage-matrix: hunt findings triage
  {
    id: 'hard-pbq-24',
    type: 'triage-matrix',
    topic: 'Threat Hunting Craft',
    points: 15,
    stem: 'Classify each hunt finding and mark escalation. Hunt output is leads with context — your job is separating intrusion from the estate\'s own weirdness.',
    exhibit: {
      scenario: 'Five findings from the LOLBin + beacon hunt, with validation notes.',
      artifacts: [
        {
          label: 'Findings + validation (synthetic training data)',
          kind: 'other',
          content: [
            'H-1 msbuild.exe -> cmd.exe on WS-DEV-19, unsigned child, beacons to 3-day-old domain. Owner cannot explain.',
            'H-2 InstallUtil.exe on SRV-BUILD-01 during release builds, signed inputs, parent is the CI agent, change record matches.',
            'H-3 regsvr32.exe loading a DLL from a user profile on WS-HR-09; DLL is the signed HR plugin, vendor-documented behaviour, hash matches vendor release.',
            'H-4 Rare parent-child pair on WS-ENG-41 plus LSASS access 10 minutes later; no change record, owner on leave.',
            'H-5 Beacon-like 60s interval traffic from 200 workstations to the software-update CDN, signed updater, vendor-documented.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'h-1-msbuild', label: 'H-1 msbuild spawning cmd + new-domain beacon, unexplained' },
      { id: 'h-2-installutil', label: 'H-2 InstallUtil inside CI builds with matching change record' },
      { id: 'h-3-regsvr32', label: 'H-3 regsvr32 loading signed vendor HR plugin as documented' },
      { id: 'h-4-rare', label: 'H-4 rare parent-child + LSASS access, no change record' },
      { id: 'h-5-fleet', label: 'H-5 fleet-wide 60s updater traffic to vendor CDN' },
    ],
    explain: 'H-1 and H-4 are true positives to escalate — rarity plus beacon/LSASS with no legitimate explanation. H-2 and H-5 are benign expected activity (CI builds, signed updater fleet behaviour). H-3 is a false positive for the hunt hypothesis: the behaviour matches the rule shape but is vendor-documented and hash-verified, so the detection needs an exclusion, not an incident.',
    rubric: {
      triage: {
        'h-1-msbuild': { cls: 'tp', escalate: true },
        'h-2-installutil': { cls: 'benign', escalate: false },
        'h-3-regsvr32': { cls: 'fp', escalate: false },
        'h-4-rare': { cls: 'tp', escalate: true },
        'h-5-fleet': { cls: 'benign', escalate: false },
      },
    },
  },
]
