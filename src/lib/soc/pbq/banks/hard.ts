// ============================================================
// v213 (A1) — PBQ bank · HARD / SOC Specialist (L3 paper)
//
// 12 performance-based questions at the SOC-301 tier: hunting
// methodology, detection-as-code review, tuning + FP triage,
// coverage-gap analysis, query craft and efficacy testing.
// SERVER-ONLY (rubrics never ship before grading). All evidence
// is synthetic training data.
// ============================================================
import type { PbqBank } from '../types'

export const HARD_PBQ: PbqBank = [
  // 1 — triage-matrix (tuning queue triage)
  {
    id: 'hard-pbq-01',
    type: 'triage-matrix',
    topic: 'Tuning & Coverage',
    points: 15,
    stem: 'Triage the rule-tuning queue: for each candidate decide tune-worthy signal (tp), clean noise to exclude (fp), or correct-behavior to leave alone (benign) — and whether it needs engineering this sprint.',
    exhibit: {
      scenario: 'Weekly detection-tuning review. Five rules from the noisy-rules report:',
      artifacts: [
        {
          label: 'Tuning queue (synthetic training data)',
          kind: 'other',
          content: [
            'RULE-A  "LSASS memory access" — 90% of hits are the approved EDR agent process (signed, known path).',
            'RULE-B  "Impossible travel" — fires on every VPN user with anycast egress; 1200 alerts/week.',
            'RULE-C  "Suspicious PowerShell encode" — hits an internal automation tool daily; the tool is owned + documented.',
            'RULE-D  "New scheduled task" — fires on installer-driven tasks; still caught two real persistence cases last month.',
            'RULE-E  "Beacon-like periodicity" — 12 alerts/week, no confirmed FPs, one hunt hit validated as C2.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'r1', label: 'RULE-A LSASS (approved agent dominates)' },
      { id: 'r2', label: 'RULE-B impossible travel via anycast VPN' },
      { id: 'r3', label: 'RULE-C PowerShell encode (owned automation tool)' },
      { id: 'r4', label: 'RULE-E periodicity beacon detector (validated hit)' },
    ],
    explain: 'A: exclude the signed agent path (fp noise). B: tune for egress ASN + trusted device (fp). C: exclusions for the owned tool (fp). E is VALID signal with a proven C2 catch — leave the logic alone; the triage decision is benign-correct, and it stays out of this tuning queue.',
    rubric: {
      triage: {
        r1: { cls: 'fp', escalate: true },
        r2: { cls: 'fp', escalate: true },
        r3: { cls: 'fp', escalate: true },
        r4: { cls: 'benign', escalate: false },
      },
    },
  },

  // 2 — order-steps (the hunt loop)
  {
    id: 'hard-pbq-02',
    type: 'order-steps',
    topic: 'Hunting Methodology',
    points: 15,
    stem: 'Order the threat-hunting loop (TaHiTI-style): from hypothesis to operationalized detection.',
    steps: [
      { id: 's1', text: 'Form the hypothesis: what behavior, on which telemetry, driven by a threat model or intel' },
      { id: 's2', text: 'Scope the data: which tables/fields, what volume, what baseline looks normal' },
      { id: 's3', text: 'Build the query: start narrow, iterate on the baseline, keep it readable' },
      { id: 's4', text: 'Validate hits: enrich each candidate — is it the behavior or lookalike noise?' },
      { id: 's5', text: 'Document the hunt: hypothesis, query, findings, coverage notes' },
      { id: 's6', text: 'Operationalize: promote validated detections to engineering with tuning data' },
    ],
    explain: 'Hunt = hypothesis → data scope → query → validation → documentation → operationalization. Skipping validation floods detection engineering with lookalikes; skipping operationalization means the hunt dies when the hunter moves on.',
    rubric: { order: ['s1', 's2', 's3', 's4', 's5', 's6'] },
  },

  // 3 — ioc-extract (from a Sigma rule under review)
  {
    id: 'hard-pbq-03',
    type: 'ioc-extract',
    topic: 'Detection Engineering',
    points: 15,
    stem: 'Extract the detection-relevant facts from this Sigma rule header.',
    exhibit: {
      scenario: 'A rule submitted to the content pipeline for review.',
      artifacts: [
        {
          label: 'Sigma rule (abridged, synthetic)',
          kind: 'rule',
          content: [
            'title: Suspicious Run Key Modification',
            'id: 4f5b2a10-9c33-4c6a-b2d1-e0f7a8c9d011',
            'status: stable',
            'logsource: { product: windows, category: registry_set }',
            'detection:',
            '    selection:',
            '        TargetObject|contains: \'\\CurrentVersion\\Run\'',
            '        Details|contains: [\'C:\\Users\\Public\\\', \'\\AppData\\Roaming\\Temp\']',
            '    condition: selection',
            'level: high',
            'tags: [attack.persistence, attack.t1547.001]',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'rule_id', label: 'The Sigma rule id' },
      { key: 'technique', label: 'The ATT&CK technique ID (t-prefixed)' },
      { key: 'level', label: 'The rule level' },
    ],
    explain: 'Rule id 4f5b2a10-9c33-4c6a-b2d1-e0f7a8c9d011, ATT&CK T1547.001 (Registry Run Keys / Startup Folder), level high. Note that category: registry_set maps to Sysmon EID 13 (not Security Event Log). Persistence-class rule pinned to public + temp binary paths — the review checks field quality and technique tagging.',
    rubric: {
      fields: {
        rule_id: ['4f5b2a10-9c33-4c6a-b2d1-e0f7a8c9d011'],
        technique: ['t1547.001', 't1547'],
        level: ['high'],
      },
    },
  },

  // 4 — email-headers (deep analyst validation — the BEC escalation judgment)
  {
    id: 'hard-pbq-04',
    type: 'email-headers',
    topic: 'Hunting Methodology',
    points: 15,
    stem: 'Validate whether the exec-email case is spoof or a REAL compromised mailbox. Answer the four fields.',
    exhibit: {
      scenario: 'A wire-instruction email from the CFO\'s address. Authentication PASSED. You must decide: spoof or takeover?',
      artifacts: [
        {
          label: 'Sign-in + mail evidence (synthetic training data)',
          kind: 'entra',
          content: [
            'Authentication-Results: spf=pass dkim=pass dmarc=pass (the CFO\'s real tenant)',
            'Sign-in log (CFO): 08:02 — IP 198.51.100.7, ASN cloud-hosting, device unregistered, MFA = satisfied via push',
            'Mailbox rule: created 08:03 — "move mails containing \'invoice\' to RSS Feeds folder"',
            'Sent volume: 4 external mails 08:03–08:05, none in Sent visible to the user (hidden IMAP sent flag)',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'verdict', label: 'Spoof or takeover? (spoof / takeover)' },
      { key: 'evidence', label: 'The one word that proves it (rule / spf / vpn)' },
      { key: 'asn', label: 'The suspicious sign-in ASN type (hosting / residential)' },
      { key: 'mfa', label: 'Did MFA actually block it? (yes / no)' },
    ],
    explain: 'Auth all passed because the mail came FROM the real mailbox: takeover. Proof: an auto-hide mailbox rule plus hidden external sends seconds after a hosting-ASN sign-in. MFA was satisfied (push fatigue / AiTM), so it did NOT block. This is an account-compromise case, not a gateway case.',
    rubric: {
      fields: {
        verdict: ['takeover', 'compromise', 'take over'],
        evidence: ['rule'],
        asn: ['hosting', 'cloud hosting', 'cloud-hosting'],
        mfa: ['no'],
      },
    },
  },

  // 5 — siem-query (SPL craft — stats + eval)
  {
    id: 'hard-pbq-05',
    type: 'siem-query',
    topic: 'SPL & KQL',
    points: 15,
    stem: 'Complete the SPL that finds host-periodic DNS beacons: compute inter-arrival time jitter per subdomain and source.',
    exhibit: {
      scenario: 'DNS logs with high-entropy subdomain tunneling suspicion.',
      artifacts: [
        {
          label: 'SPL skeleton',
          kind: 'query',
          content: [
            'index=dns',
            '| sort 0 _time',
            '| streamstats current=f last(_time) as prev by subdomain, src',
            '| eval delta=_time-prev',
            '| stats count as n, stdev(delta) as jitter by subdomain, src',
            '| where {{r1}} >= 20',
            '| where jitter {{r2}} 2',
            '| eval beacon = if(jitter < 2, {{r3}}, "normal")',
            '| {{r4}} 50',
          ].join('\n'),
        },
      ],
    },
    picks: [
      { key: 'r1', options: [{ id: 'a', label: 'jitter' }, { id: 'b', label: 'n' }, { id: 'c', label: 'delta' }] },
      { key: 'r2', options: [{ id: 'a', label: '<' }, { id: 'b', label: '>' }, { id: 'c', label: '==' }] },
      { key: 'r3', options: [{ id: 'a', label: '"random"' }, { id: 'b', label: '"burst"' }, { id: 'c', label: '"periodic"' }] },
      { key: 'r4', options: [{ id: 'a', label: 'tail' }, { id: 'b', label: 'head' }, { id: 'c', label: 'rare' }] },
    ],
    explain: 'Compute inter-arrival deltas (delta = _time - prev) with streamstats before taking stdev(delta) — calling stdev(count) directly in stats returns null because count does not exist yet. A beacon has MANY lookups (n ≥ 20) with LOW jitter (< 2 seconds), labeled "periodic", first 50 results via head.',
    rubric: {
      picks: { r1: 'b', r2: 'a', r3: 'c', r4: 'b' },
    },
  },

  // 6 — packet-read (QUIC/HTTP3 vs C2 over 443)
  {
    id: 'hard-pbq-06',
    type: 'packet-read',
    topic: 'Network Hunting',
    points: 15,
    stem: 'Read the proxy + flow evidence for the suspected exfil host and answer the four fields.',
    exhibit: {
      scenario: 'WEB-PRD-02 egressing to a fresh domain over UDP 443. Proxy sees no HTTP metadata.',
      artifacts: [
        {
          label: 'Flow + proxy lines (synthetic training data)',
          kind: 'proxy',
          content: [
            'flow: 10.20.9.31:53111 -> 203.0.113.140:443/udp bytes=104857600 dur=820s',
            'flow: 10.20.9.31:53112 -> 203.0.113.140:443/udp bytes=104838144 dur=815s',
            'proxy: no HTTP CONNECT (QUIC/HTTP3 over UDP/443 — no SNI visible; ECH)',
            'domain: cdn-node456.info — registered 4 days ago',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'proto', label: 'Transport protocol (UDP/TCP)' },
      { key: 'bytes_total', label: 'Approx total bytes of the two flows (MiB, one number)' },
      { key: 'domain', label: 'The egress domain' },
      { key: 'suspicion', label: 'Why is this suspicious? (one keyword: volume / ech / age / domain-age — pick the best one)' },
    ],
    explain: 'UDP/443 = QUIC, 100 MiB per flow × 2 to a 4-day-old "CDN" with encrypted SNI — volume + infrastructure age + ECH-hidden destination is an exfil profile, not a content CDN.',
    rubric: {
      fields: {
        proto: ['udp'],
        bytes_total: ['200', '200mib', '~200', '200 mib'],
        domain: ['cdn-node456.info'],
        suspicion: ['ech', 'domain-age', 'age', 'volume'],
      },
    },
  },

  // 7 — timeline-build (detection pipeline failure ordering)
  {
    id: 'hard-pbq-07',
    type: 'timeline-build',
    topic: 'Tuning & Coverage',
    points: 15,
    stem: 'Order the detection-engineering incident: from missed telemetry to the coverage fix.',
    steps: [
      { id: 't1', text: 'Rule "scheduled task creation" ships — 4688 only, misses PowerShell creation' },
      { id: 't2', text: 'Actor lands persistence via PowerShell Register-ScheduledTask — no alert' },
      { id: 't3', text: 'Hunt validates the gap: 3/3 test cases bypass the rule' },
      { id: 't4', text: 'Coverage map updated: T1053.005 partial — PowerShell/WMI persistence paths dark' },
      { id: 't5', text: 'New rule v2: Security EID 4698 + Sysmon EID 11 (Tasks folder) + PS Script Block (4104)' },
      { id: 't6', text: 'Efficacy re-test: 3/3 cases caught, FP rate within budget' },
    ],
    explain: 'Detection engineering incident chronology: rule ships narrow → real actor bypasses → hunt validates the gap → coverage map updated → v2 engineered → efficacy re-tested. This loop IS the L3 detection lifecycle.',
    rubric: { order: ['t1', 't2', 't3', 't4', 't5', 't6'] },
  },

  // 8 — severity-assign (rule-change board)
  {
    id: 'hard-pbq-08',
    type: 'severity-assign',
    topic: 'Detection Engineering',
    points: 15,
    stem: 'Prioritize the change board: severity + handling for each detection-engineering item.',
    exhibit: {
      scenario: 'This week\'s queue: live rules, coverage asks, and incidents.',
      artifacts: [
        {
          label: 'Change board (synthetic training data)',
          kind: 'other',
          content: [
            'B-1  Tier-1 rule with a bypass PROVEN in production (missed a real intrusion last quarter).',
            'B-2  New ATT&CK technique (T1553.006) with no coverage and public exploit code available.',
            'B-3  Cosmetic rule-description update batch (12 rules, no logic change).',
            'B-4  Rule burning 40% of daily license volume on a known FP pattern (fix is an exclusion list).',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'b1', label: 'B-1 proven bypass in a live Tier-1 rule' },
      { id: 'b2', label: 'B-2 exploited technique, zero coverage' },
      { id: 'b3', label: 'B-3 cosmetic description batch' },
      { id: 'b4', label: 'B-4 license-burning FP pattern' },
    ],
    explain: 'B-1 and B-2 are critical + escalate (a proven bypass and an exploited coverage hole are how intrusions become dwell time). B-4 is high + escalate (it starves real detections of license volume). B-3 is low + close (cosmetic backlog item — close out of the urgent board and batch later).',
    rubric: {
      severity: {
        b1: { sev: 'critical', act: 'escalate' },
        b2: { sev: 'critical', act: 'escalate' },
        b3: { sev: 'low', act: 'close' },
        b4: { sev: 'high', act: 'escalate' },
      },
    },
  },

  // 9 — contain-decide (detection response: what ships in the hotfix)
  {
    id: 'hard-pbq-09',
    type: 'contain-decide',
    topic: 'Detection Engineering',
    points: 15,
    stem: 'The persistence-detection hotfix: select EVERY change that belongs in THIS release — no scope creep.',
    exhibit: {
      scenario: 'B-1 bypass fix + B-2 coverage ask landed in the same sprint. What ships?',
      artifacts: [
        {
          label: 'Proposed changes',
          kind: 'other',
          content: [
            'C1  Add Security EID 4698 + Sysmon EID 11 (Tasks folder) events to the scheduled-task rule',
            'C2  Add PowerShell Script Block Logging (EID 4104) source for Register-ScheduledTask',
            'C3  Rewrite the whole rule family to a new naming convention while we are in there',
            'C4  Unit + efficacy tests: 3 bypass cases must now alert, FP budget verified',
            'C5  Update the ATT&CK coverage map + rule version history',
            'C6  Add a brand-new unrelated TLS-inspection rule you sketched last night',
          ].join('\n'),
        },
      ],
    },
    rows: [{ id: 'changes', label: 'The hotfix set' }],
    choices: [
      { id: 'C1', text: "Add Security EID 4698 + Sysmon EID 11 (Tasks folder) events to the scheduled-task rule" },
      { id: 'C2', text: "Add PowerShell Script Block Logging (EID 4104) source for Register-ScheduledTask" },
      { id: 'C3', text: "Rewrite the whole rule family to a new naming convention while we are in there" },
      { id: 'C4', text: "Unit + efficacy tests: 3 bypass cases must now alert, FP budget verified" },
      { id: 'C5', text: "Update the ATT&CK coverage map + rule version history" },
      { id: 'C6', text: "Add a brand-new unrelated TLS-inspection rule you sketched last night" },
    ],
    explain: 'The hotfix ships the two event sources closing the bypass, the tests proving it, and the coverage-map/version update. The naming rewrite and the unrelated new rule are scope creep — they delay the security fix and dilute review.',
    rubric: {
      contain: { changes: ['C1', 'C2', 'C4', 'C5'] },
    },
  },

  // 10 — rule-match (efficacy test outcomes)
  {
    id: 'hard-pbq-10',
    type: 'rule-match',
    topic: 'Purple Teaming',
    points: 15,
    stem: 'Rule v2 must fire on these efficacy-test cases. Pick the cases that SHOULD alert.',
    exhibit: {
      scenario: 'Purple-team test matrix for the scheduled-task detection v2 (4688 + 4698 + PS Script Block 4104 + WMI-Activity).',
      artifacts: [
        {
          label: 'Test cases (synthetic training data)',
          kind: 'other',
          content: [
            'T-1  schtasks.exe /create with public-folder binary',
            'T-2  PowerShell Register-ScheduledTask with public-folder binary',
            'T-3  WMI Win32_ScheduledJob creation',
            'T-4  Installer-signed task creating a Program Files binary',
            'T-5  User manually creating a reminder task in Task Scheduler GUI',
          ].join('\n'),
        },
      ],
    },
    events: [
      { id: 't1', text: 'T-1 schtasks /create, public binary' },
      { id: 't2', text: 'T-2 PowerShell Register-ScheduledTask, public binary' },
      { id: 't3', text: 'T-3 WMI Win32_ScheduledJob' },
      { id: 't4', text: 'T-4 signed installer task, Program Files' },
      { id: 't5', text: 'T-5 GUI reminder task' },
    ],
    explain: 'v2 covers schtasks + PowerShell + WMI task creation (T-1, T-2, T-3 alert because all three event sources are now ingested). Signed installers and user GUI tasks are the FP class v2 must stay quiet on.',
    rubric: { matching: ['t1', 't2', 't3'] },
  },

  // 11 — config-hardening (telemetry pipeline)
  {
    id: 'hard-pbq-11',
    type: 'config-hardening',
    topic: 'Telemetry & Coverage',
    points: 15,
    stem: 'Fix the telemetry gaps behind the missed detections. Pick the correct setting for each.',
    picks: [
      {
        key: 's1',
        label: 'Windows Scheduled Task Events (Security EID 4698/4699)',
        options: [
          { id: 'a', label: 'Collect only EID 4688 process creation and sample task XML files weekly' },
          { id: 'b', label: 'Enable Audit Other Object Access Events and forward EID 4698/4699 to SIEM' },
          { id: 'c', label: 'Disable Security EID 4698/4699 and rely solely on endpoint antivirus scans' },
        ],
      },
      {
        key: 's2',
        label: 'PowerShell script-block logging (EID 4104)',
        options: [
          { id: 'a', label: 'Enable Script Block Logging (EID 4104) to capture executed script content' },
          { id: 'b', label: 'Log only interactive console history files without enabling EID 4104 events' },
          { id: 'c', label: 'Enable only PowerShell v2 compatibility mode and skip script-block auditing' },
        ],
      },
      {
        key: 's3',
        label: 'WMI-activity logging (Microsoft-Windows-WMI-Activity/Operational)',
        options: [
          { id: 'a', label: 'Monitor only WMI service restarts and drop Operational channel events' },
          { id: 'b', label: 'Collect only Windows Firewall logs to infer remote WMI execution laterally' },
          { id: 'c', label: 'Enable and forward WMI-Activity/Operational (EID 5857–5861) to the SIEM' },
        ],
      },
      {
        key: 's4',
        label: 'Egress TLS/QUIC visibility',
        options: [
          { id: 'a', label: 'Discard UDP/443 flow records since QUIC payloads cannot be parsed as HTTP' },
          { id: 'b', label: 'Capture proxy + flow metadata with SNI where visible and flag ECH traffic' },
          { id: 'c', label: 'Log only unencrypted port 80 HTTP transactions and aggregate port 443 totals' },
        ],
      },
    ],
    explain: 'The bypass matrix maps 1:1 to real Windows sources: Security EID 4698/4699 for scheduled tasks (Sysmon lacks a native Task Creation EID and uses EID 11 on Tasks\\), PowerShell Script Block Logging (EID 4104), WMI-Activity/Operational (EID 5857–5861), and encrypted-egress metadata with ECH flagging.',
    rubric: {
      picks: { s1: 'b', s2: 'a', s3: 'c', s4: 'b' },
    },
  },

  // 12 — report-fields (the coverage-gap AAR)
  {
    id: 'hard-pbq-12',
    type: 'report-fields',
    topic: 'Detection Engineering',
    points: 15,
    stem: 'Write the coverage-gap AAR for the missed persistence. One line per field.',
    exhibit: {
      scenario: 'Known: rule was 4688-only; actor used PowerShell + WMI; hunt proved 3/3 bypass; v2 closes it; efficacy green.',
      artifacts: [
        {
          label: 'AAR template',
          kind: 'other',
          content: [
            'GAP      — what was dark and why',
            'TECH     — the ATT&CK technique(s) involved',
            'CAUSE    — the engineering root cause',
            'IMPACT   — what the miss cost (dwell/exposure)',
            'FIX      — what v2 changed',
            'VERIFY   — how we know it works now',
          ].join('\n'),
        },
      ],
    },
    report: [
      { key: 'gap', label: 'GAP' },
      { key: 'tech', label: 'TECH' },
      { key: 'cause', label: 'CAUSE' },
      { key: 'impact', label: 'IMPACT' },
      { key: 'fix', label: 'FIX' },
      { key: 'verify', label: 'VERIFY' },
    ],
    explain: 'The AAR names the dark paths (PowerShell Register-ScheduledTask = T1053.005, WMI execution/persistence = T1047 / T1546.003), the root cause (single-source 4688-only rule), the impact (unseen persistence + C2 dwell), the fix (Security 4698 + Sysmon EID 11 + PS 4104 + WMI-Activity + exclusions), and the verification (purple-team 3/3 + FP budget).',
    rubric: {
      report: {
        gap: [['powershell', 'ps'], ['wmi']],
        tech: [['t1053', 't1047', 't1546', 'scheduled task', 'task creation', 'wmi']],
        cause: [['4688'], ['single', 'one source', 'only']],
        impact: [['dwell', 'unseen', 'missed', 'blind'], ['persistence', 'c2', 'hours', 'exposure']],
        fix: [['4698', 'sysmon', '4104', 'source', 'wmi'], ['powershell', 'wmi', 'script block', 'module', 'eid 11']],
        verify: [['3/3', 'purple', 'efficacy', 'test', 're-test', 'retest']],
      },
    },
  },
]
