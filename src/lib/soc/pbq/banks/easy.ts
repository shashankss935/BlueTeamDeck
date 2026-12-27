// ============================================================
// v213 (A1) — PBQ bank · EASY / SOC Foundations (L1 paper)
//
// 12 performance-based questions (the A1 pool floor) across the
// 12 interaction types, written at the SOC-101 tier: alert triage,
// phishing headers, log basics, IOC spotting, ticket writing,
// ordering, severity + SLA, containment basics, rule matching,
// hardening picks and a phased timeline case.
//
// SERVER-ONLY. The rubrics and explanations never cross the API
// before grading — pbqToView() strips them, /api/soc/academy/exam
// serves the views only (same contract as the exam banks).
// All evidence is synthetic training data authored for this exam.
// ============================================================
import type { PbqBank } from '../types'

export const EASY_PBQ: PbqBank = [
  // 1 — triage-matrix
  {
    id: 'easy-pbq-01',
    type: 'triage-matrix',
    topic: 'Triage Workflow',
    points: 15,
    stem: 'Your shift starts with four fresh alerts. Classify each one — true positive (tp), false positive (fp) or benign true positive (benign) — and mark whether it must be escalated now.',
    exhibit: {
      scenario: 'The overnight queue. Alert IDs reference the SOC handover note.',
      artifacts: [
        {
          label: 'Queue snapshot — 4 alerts (synthetic training data)',
          kind: 'other',
          content: [
            'AL-1001  "Impossible travel" — user m.chen signed in from Berlin 6 hours after a login from London (2FA passed both). Recent ticket: m.chen is on a business trip to Berlin, booked via corporate travel.',
            'AL-1002  "Mail gateway: 14 identical wire-fraud emails from one external sender in 5 minutes" — recipients: finance + 3 executives. From-domain registered 2 days ago.',
            'AL-1003  "Vulnerability scanner detected" — asset WEB-PRD-02, source IP = the scanning appliance 10.20.4.9 (matches the change window CHG-2291 scheduled for tonight).',
            'AL-1004  "Windows: repeated logon failures then SUCCESS" — user svc_backup, 41 failures in 2 minutes, then success at 03:14 local. Asset: legacy finance server FIN-LEG-01.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'r1', label: 'AL-1001 impossible travel (business trip documented)' },
      { id: 'r2', label: 'AL-1002 wire-fraud email wave to finance + execs' },
      { id: 'r3', label: 'AL-1003 scanner detected during approved change window' },
      { id: 'r4', label: 'AL-1004 logon failures then SUCCESS on legacy server' },
    ],
    explain: 'AL-1001 is benign (Benign True Positive — 6 hours London→Berlin is physically feasible, travel ticket documented, 2FA passed). AL-1002 is a wire-fraud/BEC wave aimed at finance — tp, escalate. AL-1003 is benign (Benign True Positive — real scanner traffic matched the rule accurately during approved change window CHG-2291, not a rule malfunction). AL-1004 fits brute-force then success — tp, escalate immediately.',
    rubric: {
      triage: {
        r1: { cls: 'benign', escalate: false },
        r2: { cls: 'tp', escalate: true },
        r3: { cls: 'benign', escalate: false },
        r4: { cls: 'tp', escalate: true },
      },
    },
  },

  // 2 — order-steps
  {
    id: 'easy-pbq-02',
    type: 'order-steps',
    topic: 'Triage Workflow',
    points: 15,
    stem: 'Order the L1 triage workflow from first action to last for a NEW alert.',
    steps: [
      { id: 's1', text: 'Read the alert: what fired, on which asset, for which user' },
      { id: 's2', text: 'Enrich: who owns the asset, is the user expected on it, any related alerts' },
      { id: 's3', text: 'Inspect the evidence tabs (logs, timeline, artifacts)' },
      { id: 's4', text: 'Classify: true positive, false positive or benign true positive' },
      { id: 's5', text: 'Act inside runbook authority (close, monitor, or prepare the escalation)' },
      { id: 's6', text: 'Escalate with a complete package: what, evidence, asset, user, recommended action' },
    ],
    explain: 'The L1 method: read → enrich → inspect → classify → act within authority → escalate complete. Escalating without classification wastes L2 time; closing without inspecting evidence hides real incidents.',
    rubric: { order: ['s1', 's2', 's3', 's4', 's5', 's6'] },
  },

  // 3 — ioc-extract
  {
    id: 'easy-pbq-03',
    type: 'ioc-extract',
    topic: 'Phishing & Attacks',
    points: 15,
    stem: 'Extract the indicators from this reported phishing email so they can be blocked at the gateway.',
    exhibit: {
      scenario: 'A user reported this message from their quarantine. Pull the blocking-relevant IOCs.',
      artifacts: [
        {
          label: 'Reported email — headers + first body line (synthetic training data)',
          kind: 'email',
          content: [
            'From: "IT Service Desk" <support@northwind-helpdesk.example>',
            'Reply-To: quicksurvey2026@gmail-collect.example',
            'Return-Path: bounce@mail.sender456.example',
            'Received: from mail.sender456.example (198.51.100.23) by mx.northwind.example',
            'Subject: Confirm your mailbox — account will be disabled in 24h',
            'Body: "Click to re-validate: http://northwind-portal.example.verify-login456.info/login"',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'reply_domain', label: 'Reply-To domain (where replies actually go)', placeholder: 'e.g. mail.example.com' },
      { key: 'sending_ip', label: 'Sending mail-server IP (from the Received line)', placeholder: 'e.g. 198.51.100.1' },
      { key: 'link_domain', label: 'Domain of the credential-harvesting link', placeholder: 'e.g. evil.example' },
    ],
    explain: 'Reply-To goes to gmail-collect.example (attacker collection), the sending IP is 198.51.100.23, and the link domain is verify-login456.info (the real host under the spoofed prefix northwind-portal.example). Blocking the whole Reply-To + link domains + the IP stops the campaign.',
    rubric: {
      fields: {
        reply_domain: ['gmail-collect.example'],
        sending_ip: ['198.51.100.23'],
        link_domain: ['verify-login456.info'],
      },
    },
  },

  // 4 — email-headers
  {
    id: 'easy-pbq-04',
    type: 'email-headers',
    topic: 'Phishing & Attacks',
    points: 15,
    stem: 'Read the authentication results and answer the four verdict fields.',
    exhibit: {
      scenario: 'The gateway authentication block for the SAME reported email as AL-1002\'s campaign.',
      artifacts: [
        {
          label: 'Authentication-Results (synthetic training data)',
          kind: 'email',
          content: [
            'Authentication-Results: mx.northwind.example;',
            '    spf=fail (sender IP 203.0.113.77 is not authorized for northwind-payroll.example);',
            '    dkim=none (message not signed);',
            '    dmarc=fail (p=reject, adkim=r, aspf=r)',
            'From: "Northwind Payroll" <payroll.updates@northwind-payroll.example>',
            'Reply-To: finance.verify@ext-collect.example',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'spf', label: 'SPF verdict (pass / fail / none)' },
      { key: 'dkim', label: 'DKIM verdict (pass / fail / none)' },
      { key: 'dmarc', label: 'DMARC verdict (pass / fail / none)' },
      { key: 'mismatch', label: 'The From domain that failed authorization', placeholder: 'one domain' },
    ],
    explain: 'SPF fail, DKIM none, DMARC fail — the sender IP is not authorized for northwind-payroll.example, the message is unsigned, and DMARC fails because neither SPF nor DKIM passed and aligned with the From domain (p=reject instructs receivers to reject it). Classic display-name + unauthorized-domain combination of a BEC lure.',
    rubric: {
      fields: {
        spf: ['fail'],
        dkim: ['none'],
        dmarc: ['fail'],
        mismatch: ['northwind-payroll.example'],
      },
    },
  },

  // 5 — siem-query
  {
    id: 'easy-pbq-05',
    type: 'siem-query',
    topic: 'OS & Logs',
    points: 15,
    stem: 'Complete the SIEM search for all SUCCESSFUL sign-ins of the user under attack. Pick the right term for each blank.',
    exhibit: {
      scenario: 'You are hunting sign-in events in the identity log stream. Field names follow the platform schema.',
      artifacts: [
        {
          label: 'Query skeleton',
          kind: 'query',
          content: [
            'identity_log',
            '| where user == "jsmith"',
            '| where result == {{r1}}',
            '| where {{r2}} == 4624',
            '| sort by {{r3}} asc',
          ].join('\n'),
        },
      ],
    },
    picks: [
      { key: 'r1', options: [{ id: 'a', label: '"failure"' }, { id: 'b', label: '"success"' }, { id: 'c', label: '"pending"' }] },
      { key: 'r2', options: [{ id: 'a', label: 'dst_port' }, { id: 'b', label: 'logon_type' }, { id: 'c', label: 'event_id' }] },
      { key: 'r3', options: [{ id: 'a', label: 'timestamp' }, { id: 'b', label: 'username' }, { id: 'c', label: 'auth_result' }] },
    ],
    explain: 'Successful sign-ins: result == "success" and event_id == 4624 (exact match — using >= 4624 would also pull 4625 failed logons and 4634 logoffs), sorted by timestamp ascending so the timeline reads chronologically.',
    rubric: {
      picks: { r1: 'b', r2: 'c', r3: 'a' },
    },
  },

  // 6 — packet-read
  {
    id: 'easy-pbq-06',
    type: 'packet-read',
    topic: 'Networking',
    points: 15,
    stem: 'Read the firewall deny log and answer the four fields.',
    exhibit: {
      scenario: 'One line of the perimeter firewall log during a reported scanning wave.',
      artifacts: [
        {
          label: 'Firewall deny log (synthetic training data)',
          kind: 'firewall',
          content: '2026-12-19T02:41:07Z DENY TCP 203.0.113.200:54321 -> 10.20.8.15:3389 flags=S',
        },
      ],
    },
    fields: [
      { key: 'src_ip', label: 'Source IP (the scanner)' },
      { key: 'dst_ip', label: 'Destination IP (internal asset)' },
      { key: 'dst_port', label: 'Destination port (the targeted service)' },
      { key: 'service', label: 'Which service runs on that port? (RDP / SSH / HTTP / SMB)' },
    ],
    explain: '203.0.113.200 is scanning the internal host 10.20.8.15 on port 3389 — RDP, the classic exposed-admin-service target. flags=S means a SYN (connection attempt) that the firewall denied.',
    rubric: {
      fields: {
        src_ip: ['203.0.113.200'],
        dst_ip: ['10.20.8.15'],
        dst_port: ['3389'],
        service: ['rdp'],
      },
    },
  },

  // 7 — timeline-build
  {
    id: 'easy-pbq-07',
    type: 'timeline-build',
    topic: 'Incident Response',
    points: 15,
    stem: 'Rebuild the attack timeline: arrange the five events in the order they happened.',
    exhibit: {
      scenario: 'The known-good sequence of a phishing-to-credential compromise, from the alert writeup.',
      artifacts: [
        {
          label: 'Events (out of order)',
          kind: 'forensic',
          content: [
            'E-1  Attacker sends the payroll-themed phishing email to 14 recipients',
            'E-2  Two finance users click the link and submit credentials on the fake portal',
            'E-3  Attacker signs in from a new country with the stolen credentials',
            'E-4  Delayed gateway alert fires after batch correlation: "wire-fraud email wave from fresh domain"',
            'E-5  L1 escalates the case with evidence to the incident channel',
          ].join('\n'),
        },
      ],
    },
    steps: [
      { id: 'e1', text: 'E-1 Phishing email lands in 14 mailboxes' },
      { id: 'e2', text: 'E-2 Two users submit credentials on the fake portal' },
      { id: 'e3', text: 'E-3 Attacker signs in with the stolen credentials' },
      { id: 'e4', text: 'E-4 Delayed gateway alert fires on the campaign' },
      { id: 'e5', text: 'E-5 L1 escalates the case' },
    ],
    explain: 'The chain reads: lure lands → credentials harvested → attacker logs in → delayed batch detection fires on the wave → analyst escalation. Knowing what must precede what tells you which alert is upstream of the incident.',
    rubric: { order: ['e1', 'e2', 'e3', 'e4', 'e5'] },
  },

  // 8 — severity-assign
  {
    id: 'easy-pbq-08',
    type: 'severity-assign',
    topic: 'Incident Response',
    points: 15,
    stem: 'Assign each open case a severity (critical / high / medium / low) and a handling decision (escalate / monitor / close).',
    exhibit: {
      scenario: 'Your four open cases at 09:00, from the shift board.',
      artifacts: [
        {
          label: 'Case board (synthetic training data)',
          kind: 'other',
          content: [
            'C-01  Confirmed ransom note on a marketing file share; backups last night completed clean.',
            'C-02  One user clicked a phishing link; credentials reset, no sign of misuse in sign-in logs.',
            'C-03  Port scan from an internet IP against the DMZ web range; firewall denied everything.',
            'C-04  Unpatched critical internet-facing VPN appliance; exploit in the wild; no exploit traffic seen yet.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'c1', label: 'C-01 ransom note on a file share' },
      { id: 'c2', label: 'C-02 clicked phishing link, credentials reset' },
      { id: 'c3', label: 'C-03 denied port scan against the DMZ' },
      { id: 'c4', label: 'C-04 unpatched internet-facing VPN, exploit in the wild' },
    ],
    explain: 'C-01 confirmed ransom = critical, escalate. C-04 exploitable internet-facing exposure with a live exploit = critical (patch NOW — escalate before it burns you). C-02 contained compromise = medium, monitor for misuse. C-03 denied scan = low, monitor.',
    rubric: {
      severity: {
        c1: { sev: 'critical', act: 'escalate' },
        c2: { sev: 'medium', act: 'monitor' },
        c3: { sev: 'low', act: 'monitor' },
        c4: { sev: 'critical', act: 'escalate' },
      },
    },
  },

  // 9 — contain-decide
  {
    id: 'easy-pbq-09',
    type: 'contain-decide',
    topic: 'Incident Response',
    points: 15,
    stem: 'The phishing case is confirmed active. From the proposed actions, select EVERY action that is correct L1/L2 containment for THIS case — and none that overreach.',
    exhibit: {
      scenario: 'Wire-fraud email campaign, two finance users submitted credentials, attacker already signed in once from a new country.',
      artifacts: [
        {
          label: 'Proposed actions',
          kind: 'other',
          content: [
            'A1  Reset the two affected users\' passwords and revoke their active sessions',
            'A2  Block the campaign From/Reply-To domains + harvesting URL at the mail gateway',
            'A3  Physically unplug the finance department\'s switches',
            'A4  Search mailboxes for further recipients of the same campaign and warn them',
            'A5  Wipe and reimage the two users\' laptops before anything else',
            'A6  Open a fraud watch with finance leadership for pending wire transfers',
          ].join('\n'),
        },
      ],
    },
    rows: [{ id: 'actions', label: 'The correct containment set' }],
    choices: [
      { id: 'A1', text: "Reset the two affected users' passwords and revoke their active sessions" },
      { id: 'A2', text: "Block the campaign From/Reply-To domains + harvesting URL at the mail gateway" },
      { id: 'A3', text: "Physically unplug the finance department's switches" },
      { id: 'A4', text: "Search mailboxes for further recipients of the same campaign and warn them" },
      { id: 'A5', text: "Wipe and reimage the two users' laptops before anything else" },
      { id: 'A6', text: "Open a fraud watch with finance leadership for pending wire transfers" },
    ],
    explain: 'Right-sized containment: reset credentials + revoke sessions, block the campaign at the gateway, search-and-warn remaining recipients, alert finance on fraud exposure. Reimaging laptops is overkill (credential theft, not endpoint malware); unplugging switches halts the business for a phishing case.',
    rubric: {
      contain: { actions: ['A1', 'A2', 'A4', 'A6'] },
    },
  },

  // 10 — rule-match
  {
    id: 'easy-pbq-10',
    type: 'rule-match',
    topic: 'OS & Logs',
    points: 15,
    stem: 'A detection rule looks for failed-then-successful logins in 10 minutes. Pick the event windows that MATCH the rule.',
    exhibit: {
      scenario: 'Rule: ≥3 failed authentications followed by a SUCCESS for the same user within 10 minutes.',
      artifacts: [
        {
          label: 'Candidate event windows (synthetic training data)',
          kind: 'winevent',
          content: [
            'W1  svc_backup: 41 failures 03:05–03:13, SUCCESS 03:14',
            'W2  a.reyes: 2 failures 09:00, SUCCESS 09:03',
            'W3  j.smith: 60 failures 14:00–14:09, all failed, no success',
            'W4  k.otto: 5 failures 11:02–11:07, SUCCESS 11:09',
            'W5  m.chen: SUCCESS 08:00 after 0 failures (normal travel login)',
          ].join('\n'),
        },
      ],
    },
    events: [
      { id: 'w1', text: 'W1 — svc_backup: 41 failures 03:05–03:13, SUCCESS 03:14' },
      { id: 'w2', text: 'W2 — a.reyes: 2 failures 09:00, SUCCESS 09:03' },
      { id: 'w3', text: 'W3 — j.smith: 60 failures 14:00–14:09, no SUCCESS' },
      { id: 'w4', text: 'W4 — k.otto: 5 failures 11:02–11:07, SUCCESS 11:09' },
      { id: 'w5', text: 'W5 — m.chen: 0 failures, clean SUCCESS 08:00' },
    ],
    explain: 'W1 (9-minute span, 03:05–03:14) and W4 (7-minute span, 11:02–11:09) match: ≥3 failures AND a success within 10 minutes. W2 fails the count threshold, W3 never succeeds (the rule requires the follow-up success), W5 has no failures at all.',
    rubric: { matching: ['w1', 'w4'] },
  },

  // 11 — config-hardening
  {
    id: 'easy-pbq-11',
    type: 'config-hardening',
    topic: 'SOC Operations',
    points: 15,
    stem: 'Harden the phishing-prone mail flow. Pick the correct setting for each decision.',
    picks: [
      {
        key: 's1',
        label: 'External sender banner',
        options: [
          { id: 'a', label: 'Apply the warning banner only to messages scored above the spam threshold' },
          { id: 'b', label: 'Append an external-sender warning banner to inbound mail from outside domains' },
          { id: 'c', label: 'Strip HTML formatting on inbound mail and rely solely on SPF headers' },
        ],
      },
      {
        key: 's2',
        label: 'Look-alike domain handling',
        options: [
          { id: 'a', label: 'Quarantine inbound mail from newly registered look-alike domains for review' },
          { id: 'b', label: 'Deliver newly registered look-alike domains if the display name matches staff' },
          { id: 'c', label: 'Log newly registered look-alike domains to weekly reports without blocking delivery' },
        ],
      },
      {
        key: 's3',
        label: 'MFA on executive accounts',
        options: [
          { id: 'a', label: 'Use SMS one-time passcodes alongside complex 16-character passwords for execs' },
          { id: 'b', label: 'Exempt executives on corporate-managed laptops from MFA to prevent delays' },
          { id: 'c', label: 'Enforce phishing-resistant MFA (FIDO2/WebAuthn) for finance and executive accounts' },
        ],
      },
      {
        key: 's4',
        label: 'Wire-transfer requests by email',
        options: [
          { id: 'a', label: 'Verify the transfer by replying directly to the sender email to confirm intent' },
          { id: 'b', label: 'Require out-of-band callback verification via a known directory number first' },
          { id: 'c', label: 'Approve transfers automatically when DMARC passes and the sender matches policy' },
        ],
      },
    ],
    explain: 'Banners expose external display-name spoofing, fresh look-alike domains go to quarantine, phishing-resistant MFA (FIDO2/WebAuthn) protects high-value accounts against AiTM/fatigue, and wire requests verify out-of-band via a trusted directory number — not by replying to a potentially compromised thread.',
    rubric: {
      picks: { s1: 'b', s2: 'a', s3: 'c', s4: 'b' },
    },
  },

  // 12 — report-fields
  {
    id: 'easy-pbq-12',
    type: 'report-fields',
    topic: 'Triage Workflow',
    points: 15,
    stem: 'Write the escalation ticket for the brute-force success case (AL-1004). One line per field — the keywords graders need must appear.',
    exhibit: {
      scenario: 'AL-1004: 41 failed logons then SUCCESS at 03:14 for svc_backup on FIN-LEG-01. L1 already confirmed the failures came from inside the finance VLAN.',
      artifacts: [
        {
          label: 'Ticket template',
          kind: 'other',
          content: [
            'WHO     — which account/user is compromised or targeted',
            'WHAT    — what happened, in one sentence',
            'WHEN    — when did the SUCCESS land (from the log)',
            'WHERE   — which asset',
            'WHY     — why this is escalation-worthy (the risk)',
            'NEXT    — the recommended next action for L2',
          ].join('\n'),
        },
      ],
    },
    report: [
      { key: 'who', label: 'WHO' },
      { key: 'what', label: 'WHAT' },
      { key: 'when', label: 'WHEN' },
      { key: 'where', label: 'WHERE' },
      { key: 'why', label: 'WHY' },
      { key: 'next', label: 'NEXT' },
    ],
    explain: 'A complete escalation names the account (svc_backup), the event (41 failures then success = brute-force), the time (03:14), the asset (FIN-LEG-01), the risk (compromised service account on a legacy finance server), and the ask (isolate the host + rotate the service-account credential).',
    rubric: {
      report: {
        who: [['svc_backup', 'svc. backup', 'svc-backup', 'service account']],
        what: [['brute', '41 fail', 'repeated fail', 'credential guess', 'password guess', 'spray'], ['fail', 'logon', 'login', 'auth', 'sign-in', 'signin', 'success']],
        when: [['03:14', '3:14', '0314']],
        where: [['fin-leg-01', 'finleg01', 'fin_leg_01', 'legacy finance server', 'finance server']],
        why: [['compromis', 'credential', 'attacker', 'unauthorized', 'takeover', 'breach', 'valid'], ['server', 'host', 'account', 'finance', 'legacy', 'fin-leg-01']],
        next: [['isolat', 'quarantin', 'contain', 'disabl'], ['rotate', 'reset', 'chang', 'revok'], ['credential', 'password', 'account', 'secret', 'key', 'token']],
      },
    },
  },
]
