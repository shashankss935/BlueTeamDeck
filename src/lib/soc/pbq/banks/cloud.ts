// ============================================================
// v213 (A1) — PBQ bank · CLOUD / Cloud & Identity (CLOUD-401)
//
// 12 performance-based questions at the CLOUD-401 tier: Entra ID
// sign-in evidence, OAuth + consent abuse, AiTM + session theft,
// M365 audit + BEC, AWS CloudTrail, conditional-access tuning,
// tenant-scoped containment and reporting. SERVER-ONLY. All
// evidence is synthetic training data.
// ============================================================
import type { PbqBank } from '../types'

export const CLOUD_PBQ: PbqBank = [
  // 1 — triage-matrix (cloud alert queue)
  {
    id: 'cloud-pbq-01',
    type: 'triage-matrix',
    topic: 'Cloud SOC Model',
    points: 15,
    stem: 'Classify each cloud-detection alert: attack-signal (tp), benign-expected (benign), or noise to tune (fp) — and whether it escalates.',
    exhibit: {
      scenario: 'The Cloud SOC queue from the overnight shift.',
      artifacts: [
        {
          label: 'Cloud alert queue (synthetic training data)',
          kind: 'other',
          content: [
            'C-1  "Impossible travel": CFO sign-in from new country — followed by 6 MFA-fatigue push prompts and one approval at 02:11.',
            'C-2  "New OAuth grant": HR survey app requested Mail.Read — publisher verified, change-controlled procurement ticket exists.',
            'C-3  "Consent abuse": third-party app gained Mail.ReadWrite 3 min after a user clicked a "DocuSign" link; publisher unverified.',
            'C-4  "Unusual volume": backup service downloaded 400 GB — matches its nightly window + retention change CHG-2291.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'r1', label: 'C-1 travel + MFA fatigue + 02:11 approval' },
      { id: 'r2', label: 'C-2 verified HR app OAuth grant' },
      { id: 'r3', label: 'C-3 unverified app grants Mail.ReadWrite after a link click' },
      { id: 'r4', label: 'C-4 backup volume matching change control' },
    ],
    explain: 'C-1 is MFA-fatigue-driven account takeover (tp, escalate — the 02:11 approval after 6 pushes is the takeover tell). C-3 is consent-phishing persistence (tp, escalate — revoke the grant now). C-2 is procurement-controlled (benign). C-4 is benign (Benign True Positive — real backup transfer matching its nightly window and CHG-2291).',
    rubric: {
      triage: {
        r1: { cls: 'tp', escalate: true },
        r2: { cls: 'benign', escalate: false },
        r3: { cls: 'tp', escalate: true },
        r4: { cls: 'benign', escalate: false },
      },
    },
  },

  // 2 — order-steps (tenant compromise response)
  {
    id: 'cloud-pbq-02',
    type: 'order-steps',
    topic: 'Investigation — Tenant Compromise',
    points: 15,
    stem: 'Order the tenant-compromise response: from first alert to hardened close.',
    steps: [
      { id: 's1', text: 'Freeze the session: revoke tokens + force re-auth for the affected identity' },
      { id: 's2', text: 'Inventory the abuse: sign-ins, OAuth grants, mailbox rules, audit trail for the identity' },
      { id: 's3', text: 'Revoke + remove: malicious app grants, inbox rules, forwarding, API keys' },
      { id: 's4', text: 'Scope blast radius: what data did the grants/rules expose, who else was targeted' },
      { id: 's5', text: 'Recover access + verify: password/credential reset, MFA re-enrollment, device re-registration' },
      { id: 's6', text: 'Harden + document: CA policies, fraud watch, timeline + IOCs' },
    ],
    explain: 'Cloud-first order: kill the live session BEFORE the inventory (cloud actors keep working otherwise), then inventory abuse paths, revoke persistence, scope exposure, recover credentials, then harden. Documenting last, never first.',
    rubric: { order: ['s1', 's2', 's3', 's4', 's5', 's6'] },
  },

  // 3 — ioc-extract (from audit + OAuth grant evidence)
  {
    id: 'cloud-pbq-03',
    type: 'ioc-extract',
    topic: 'OAuth & Consent Abuse',
    points: 15,
    stem: 'Extract the consent-abuse IOCs from the tenant evidence.',
    exhibit: {
      scenario: 'The user clicked the "DocuSign review" link at 09:41. By 09:44 the app held Mail.ReadWrite.',
      artifacts: [
        {
          label: 'OAuth + audit evidence (synthetic training data)',
          kind: 'entra',
          content: [
            'Consent grant: appId = 7c1f9e2a-b34d-4f5a-9c8d-e0f1a2b3c4d5, name "DocuSignReview", publisher UNVERIFIED',
            'Redirect/reply URL: https://collect.mailtools456.info/callback',
            'Permission set: Mail.ReadWrite, Mail.Send, User.Read',
            'Granting user: a.moreau; sign-in IP for the consent: 203.0.113.99 (hosting ASN)',
            'App tenant created 2026-12-18 (three days ago)',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'app_name', label: 'The malicious app display name' },
      { key: 'reply_url_domain', label: 'The collection domain (from the callback URL)' },
      { key: 'granting_user', label: 'The user who granted consent' },
      { key: 'app_age', label: 'App tenant age (in days, one number)' },
    ],
    explain: '"DocuSignReview" by an unverified publisher, 3 days old, collecting mail access to collect.mailtools456.info — consent phishing IOCs. Mail.ReadWrite + Mail.Send means full mailbox exfil + BEC-capable send.',
    rubric: {
      fields: {
        app_name: ['docusignreview'],
        reply_url_domain: ['collect.mailtools456.info', 'mailtools456.info'],
        granting_user: ['a.moreau', 'a. moreau', 'amoreau', 'moreau'],
        app_age: ['3', 'three'],
      },
    },
  },

  // 4 — email-headers (BEC audit trail read)
  {
    id: 'cloud-pbq-04',
    type: 'email-headers',
    topic: 'M365 Audit & BEC',
    points: 15,
    stem: 'Audit the CFO-mailbox takeover. Answer the four fields from the evidence.',
    exhibit: {
      scenario: 'Mail left the CFO mailbox asking finance to wire €240k. You have the audit trail.',
      artifacts: [
        {
          label: 'M365 audit entries (synthetic training data)',
          kind: 'm365',
          content: [
            '09:58  New-InboxRule: subject contains "invoice" -MoveToFolder "Conversation History" -MarkAsRead $true -StopProcessingRules $true',
            '09:59  Send: external recipient wires@vendor-pay456.info, from CFO mailbox, via EWS app id 7c1f…c4d5',
            '10:01  Set-Mailbox: forwarding to an external address BLOCKED by policy (attempt logged)',
            '10:04  New-InboxRule: subject contains "bank" -MoveToFolder "RSS Feeds" -MarkAsRead $true',
            'sign-in behind these: IP 203.0.113.99 hosting ASN, device unregistered, MFA push-approved at 02:11 after 6 prompts',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'exfil_channel', label: 'The app-based channel used to send the wire mail (3-letter protocol)', placeholder: 'e.g. ews' },
      { key: 'app_id_suffix', label: 'Last 4 chars of the abusing app id' },
      { key: 'rule_effect', label: 'What the inbox rule does to reply traffic (one keyword: hide / delay / delete / mark)' },
      { key: 'blocked', label: 'Was the direct forwarding attempt blocked? (yes / no)' },
    ],
    explain: 'The actor used the consent-granted app over EWS to send the wire mail; the inbox rules HIDE the finance team\'s replies by moving them to Conversation History/RSS Feeds and marking them read so the CFO never sees the questions; direct forwarding was policy-blocked (yes), so the rules + app combo became the exfil path. The 6-push MFA approval at 02:11 opened the door.',
    rubric: {
      fields: {
        exfil_channel: ['ews'],
        app_id_suffix: ['c4d5', '4d5'],
        rule_effect: ['hide', 'mark', 'delete'],
        blocked: ['yes'],
      },
    },
  },

  // 5 — siem-query (KQL over sign-in logs)
  {
    id: 'cloud-pbq-05',
    type: 'siem-query',
    topic: 'Entra ID Sign-in Evidence',
    points: 15,
    stem: 'Complete the KQL that surfaces hosting-ASN sign-ins with fresh MFA approvals.',
    exhibit: {
      scenario: 'Hunting the session-theft wave before it becomes a BEC wave.',
      artifacts: [
        {
          label: 'KQL skeleton',
          kind: 'query',
          content: [
            'SigninLogs',
            '| where ResultType == {{r1}}',
            '| where IPAddress in ("198.51.100.7", {{r2}})',
            '| where tostring(MfaDetail) has "{{r3}}"',
            '| where tobool(DeviceDetail.{{r4}}) == false',
            '| project TimeGenerated, UserPrincipalName, IPAddress, AppDisplayName',
          ].join('\n'),
        },
      ],
    },
    picks: [
      { key: 'r1', options: [{ id: 'a', label: '50053' }, { id: 'b', label: '0' }, { id: 'c', label: '50126' }] },
      { key: 'r2', options: [{ id: 'a', label: '"10.20.4.9"' }, { id: 'b', label: '"127.0.0.1"' }, { id: 'c', label: '"203.0.113.99"' }] },
      { key: 'r3', options: [{ id: 'a', label: 'satisfied' }, { id: 'b', label: 'denied' }, { id: 'c', label: 'timed out' }] },
      { key: 'r4', options: [{ id: 'a', label: 'isManaged' }, { id: 'b', label: 'isCompliant' }, { id: 'c', label: 'trustType' }] },
    ],
    explain: 'ResultType 0 = success (50053 = Smart Lockout, 50126 = bad credentials); match exact known hosting IPs with in(); cast dynamic MfaDetail with tostring() to match "satisfied" (the fatigue-approved prompts); check tobool(DeviceDetail.isCompliant) == false for non-compliant devices. That is the session-theft profile — satisfied MFA is exactly what makes it sneaky.',
    rubric: {
      picks: { r1: 'b', r2: 'c', r3: 'a', r4: 'b' },
    },
  },

  // 6 — packet-read → cloud flow read (CloudTrail event)
  {
    id: 'cloud-pbq-06',
    type: 'packet-read',
    topic: 'AWS CloudTrail',
    points: 15,
    stem: 'Read the CloudTrail event and answer the four fields.',
    exhibit: {
      scenario: 'One CloudTrail management event from the suspicious IAM session.',
      artifacts: [
        {
          label: 'CloudTrail event (synthetic training data)',
          kind: 'cloudtrail',
          content: [
            '{',
            '  "eventName": "CreateAccessKey",',
            '  "eventSource": "iam.amazonaws.com",',
            '  "userIdentity": { "type": "AssumedRole", "arn": "arn:aws:sts::123456789012:assumed-role/DeployRole/svc-cicd" },',
            '  "sourceIPAddress": "203.0.113.120",',
            '  "requestParameters": { "userName": "backup-ops" },',
            '  "responseElements": { "accessKeyId": "AKIA3XAMPLEKEY123" }',
            '}',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'event', label: 'The API call name' },
      { key: 'role', label: 'The assumed role used' },
      { key: 'source_ip', label: 'Source IP of the call' },
      { key: 'target_user', label: 'Which user got the new access key' },
    ],
    explain: 'CreateAccessKey for backup-ops, executed by the assumed DeployRole from an external IP 203.0.113.120 — credential creation under a CI/CD role from outside the pipeline network is the cloud persistence signature.',
    rubric: {
      fields: {
        event: ['createaccesskey'],
        role: ['deployrole', 'assumed-role/deployrole', 'deploy'],
        source_ip: ['203.0.113.120'],
        target_user: ['backup-ops', 'backup ops', 'backupops'],
      },
    },
  },

  // 7 — timeline-build (the session-theft → BEC chronology)
  {
    id: 'cloud-pbq-07',
    type: 'timeline-build',
    topic: 'Investigation — Tenant Compromise',
    points: 15,
    stem: 'Order the CFO-mailbox compromise chronology.',
    steps: [
      { id: 't1', text: 'AiTM phishing page harvests the CFO\'s credentials + session token' },
      { id: 't2', text: 'Attacker signs in via token replay (hosting ASN, unregistered device)' },
      { id: 't3', text: 'Step-up CA triggers MFA-fatigue prompts on the CFO phone until one is approved' },
      { id: 't4', text: 'Consent grant: "DocuSignReview" app gains Mail.ReadWrite' },
      { id: 't5', text: 'Inbox rules hide replies; wire-fraud mail sent via EWS' },
      { id: 't6', text: 'Finance asks about the wire — SOC triage starts' },
    ],
    explain: 'AiTM harvest → token replay sign-in → step-up Conditional Access triggers MFA-fatigue approval unlocking full access → consent grant persists mail access → rules hide evidence + BEC send → finance flags the wire. Token replay precedes the step-up prompt series here because the kit relays the initial session first.',
    rubric: { order: ['t1', 't2', 't3', 't4', 't5', 't6'] },
  },

  // 8 — severity-assign (cloud incident board)
  {
    id: 'cloud-pbq-08',
    type: 'severity-assign',
    topic: 'Response Decisions',
    points: 15,
    stem: 'Severity + handling for the tenant-compromise findings.',
    exhibit: {
      scenario: 'Case CLOUD-2140: CFO mailbox takeover via consent app.',
      artifacts: [
        {
          label: 'Findings (synthetic training data)',
          kind: 'other',
          content: [
            'K-1  Live malicious OAuth grant with Mail.ReadWrite (still active).',
            'K-2  Wire-fraud email already sent; €240k requested; bank recalled the transfer.',
            'K-3  Two other finance users clicked the same lure (no grant yet).',
            'K-4  CA policy gap: hosting-ASN sign-ins allowed without device compliance.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'k1', label: 'K-1 active malicious app grant' },
      { id: 'k2', label: 'K-2 fraud mail sent, transfer recalled' },
      { id: 'k3', label: 'K-3 two lure clicks, no grant' },
      { id: 'k4', label: 'K-4 CA policy gap' },
    ],
    explain: 'K-1 critical (revoke immediately — it is the live exfil channel). K-2 critical (financial fraud attempted — breach procedures + fraud team even though recalled). K-4 high (the standing gap that allowed it — fix now). K-3 medium (prevented so far — monitor their grants).',
    rubric: {
      severity: {
        k1: { sev: 'critical', act: 'escalate' },
        k2: { sev: 'critical', act: 'escalate' },
        k3: { sev: 'medium', act: 'monitor' },
        k4: { sev: 'high', act: 'escalate' },
      },
    },
  },

  // 9 — contain-decide (tenant containment set)
  {
    id: 'cloud-pbq-09',
    type: 'contain-decide',
    topic: 'Response Decisions',
    points: 15,
    stem: 'Select EVERY right-sized containment action for CLOUD-2140.',
    exhibit: {
      scenario: 'CFO mailbox takeover; app grant live; two lure-clickers; CA gap.',
      artifacts: [
        {
          label: 'Proposed actions',
          kind: 'other',
          content: [
            'A1  Revoke all refresh tokens + sessions for the CFO identity',
            'A2  Revoke the "DocuSignReview" grant tenant-wide + block the app id',
            'A3  Remove the malicious inbox rules + purge the wire-fraud mail from recipient mailboxes',
            'A4  Reset the CFO password + re-enroll MFA (device trusted again after verification)',
            'A5  Disable the entire finance department\'s accounts for the day',
            'A6  Block the collection domain + notify the two lure-click users (check their grants)',
          ].join('\n'),
        },
      ],
    },
    rows: [{ id: 'actions', label: 'The containment set' }],
    choices: [
      { id: 'A1', text: "Revoke all refresh tokens + sessions for the CFO identity" },
      { id: 'A2', text: "Revoke the \"DocuSignReview\" grant tenant-wide + block the app id" },
      { id: 'A3', text: "Remove the malicious inbox rules + purge the wire-fraud mail from recipient mailboxes" },
      { id: 'A4', text: "Reset the CFO password + re-enroll MFA (device trusted again after verification)" },
      { id: 'A5', text: "Disable the entire finance department's accounts for the day" },
      { id: 'A6', text: "Block the collection domain + notify the two lure-click users (check their grants)" },
    ],
    explain: 'Kill sessions, revoke the grant, clean rules + mail, reset credentials properly, block the domain, verify the other clickers. Disabling all of finance halts the business — the two clickers get targeted verification instead.',
    rubric: {
      contain: { actions: ['A1', 'A2', 'A3', 'A4', 'A6'] },
    },
  },

  // 10 — rule-match (CA policy effectiveness test)
  {
    id: 'cloud-pbq-10',
    type: 'rule-match',
    topic: 'Entra ID Sign-in Evidence',
    points: 15,
    stem: 'A CA policy blocks risky/hosting-ASN sign-ins for privileged roles. Pick the sign-ins that should be BLOCKED.',
    exhibit: {
      scenario: 'Policy: for privileged roles — block when risk-level ≥ medium OR ASN-type is hosting (unless device compliant + registered).',
      artifacts: [
        {
          label: 'Candidate sign-ins (synthetic training data)',
          kind: 'entra',
          content: [
            'S-1  jsmith (privileged) — hosting ASN, unregistered device, risk=low',
            'S-2  a.moreau (privileged) — corporate office IP, compliant device, risk=none',
            'S-3  svc-deploy (privileged) — hosting ASN (CI/CD runner), compliant registered pipeline device',
            'S-4  p.novak (privileged) — residential ASN, risk=medium (impossible travel flagged)',
            'S-5  k.otto (privileged) — hosting ASN, unregistered, risk=high',
          ].join('\n'),
        },
      ],
    },
    events: [
      { id: 's1', text: 'S-1 hosting ASN, unregistered, low risk' },
      { id: 's2', text: 'S-2 corporate IP, compliant, no risk' },
      { id: 's3', text: 'S-3 CI/CD runner, hosting ASN, compliant registered device' },
      { id: 's4', text: 'S-4 residential, risk=medium' },
      { id: 's5', text: 'S-5 hosting, unregistered, risk=high' },
    ],
    explain: 'S-1 (hosting + unregistered), S-4 (risk ≥ medium), S-5 (hosting + unregistered + high risk) block. S-2 is clean; S-3 is the sanctioned pipeline device carve-out.',
    rubric: { matching: ['s1', 's4', 's5'] },
  },

  // 11 — config-hardening (identity hardening)
  {
    id: 'cloud-pbq-11',
    type: 'config-hardening',
    topic: 'Hybrid Attack Paths',
    points: 15,
    stem: 'Close the identity gaps that made CLOUD-2140 possible. Pick the correct setting for each.',
    picks: [
      {
        key: 's1',
        label: 'OAuth consent for users',
        options: [
          { id: 'a', label: 'Allow user consent for any multi-tenant app requesting Mail.ReadWrite scopes' },
          { id: 'b', label: 'Restrict user consent to verified publishers and low-impact delegated scopes' },
          { id: 'c', label: 'Review unverified OAuth grants quarterly without restricting initial user consent' },
        ],
      },
      {
        key: 's2',
        label: 'Admin consent workflow',
        options: [
          { id: 'a', label: 'Route any risky or elevated-permission app grant through admin approval' },
          { id: 'b', label: 'Auto-approve unverified publisher requests after a second user submits a request' },
          { id: 'c', label: 'Allow department leads to self-approve Mail.Send grants for external web apps' },
        ],
      },
      {
        key: 's3',
        label: 'MFA for privileged + finance roles',
        options: [
          { id: 'a', label: 'Keep legacy push-only MFA approvals without number matching or app context' },
          { id: 'b', label: 'Require SMS one-time codes as the fallback factor for privileged finance roles' },
          { id: 'c', label: 'Enforce phishing-resistant MFA methods and enable number matching everywhere' },
        ],
      },
      {
        key: 's4',
        label: 'Mailbox forwarding + rules',
        options: [
          { id: 'a', label: 'Audit forwarding rules monthly while allowing external auto-forward by default' },
          { id: 'b', label: 'Block external auto-forwarding and alert on inbox rules matching hiding patterns' },
          { id: 'c', label: 'Restrict forwarding only for IT administrators while exempting executive mailboxes' },
        ],
      },
    ],
    explain: 'Verified-publisher consent + admin workflow stops consent phishing at the door; phishing-resistant MFA with number matching kills fatigue attacks; forwarding blocks + rule alerting removes the BEC exfil channel.',
    rubric: {
      picks: { s1: 'b', s2: 'a', s3: 'c', s4: 'b' },
    },
  },

  // 12 — report-fields (the cloud incident report)
  {
    id: 'cloud-pbq-12',
    type: 'report-fields',
    topic: 'Investigation — Tenant Compromise',
    points: 15,
    stem: 'Write the CLOUD-2140 closeout. One line per field.',
    exhibit: {
      scenario: 'Known: AiTM harvest → token replay → MFA-fatigue approval → consent grant → inbox rules + wire mail; contained.',
      artifacts: [
        {
          label: 'Report template',
          kind: 'other',
          content: [
            'ENTRY     — how the actor got in',
            'PERSIST   — the cloud persistence mechanism',
            'EXFIL     — what left / what was attempted',
            'CONTAIN   — what was revoked/removed',
            'GAP       — the control that failed',
            'HARDEN    — the policy changes now in force',
          ].join('\n'),
        },
      ],
    },
    report: [
      { key: 'entry', label: 'ENTRY' },
      { key: 'persist', label: 'PERSIST' },
      { key: 'exfil', label: 'EXFIL' },
      { key: 'contain', label: 'CONTAIN' },
      { key: 'gap', label: 'GAP' },
      { key: 'harden', label: 'HARDEN' },
    ],
    explain: 'Entry: AiTM session theft + MFA fatigue. Persistence: the OAuth grant (Mail.ReadWrite). Exfil: wire-fraud mail via EWS (€240k attempt, recalled). Containment: tokens revoked, grant removed, rules purged. Gap: unrestricted user consent + push-only MFA. Hardening: verified-publisher consent, admin workflow, phishing-resistant MFA, forwarding blocks.',
    rubric: {
      report: {
        entry: [['aitm', 'adversary-in-the-middle', 'in-the-middle', 'phish'], ['session', 'token', 'mfa', 'replay']],
        persist: [['oauth', 'grant', 'app', 'consent', 'docusignreview'], ['mail.readwrite', 'readwrite', 'mailbox']],
        exfil: [['wire', '240', 'fraud', 'bec'], ['ews', 'mail', 'send', 'email']],
        contain: [['revoke', 'remov', 'purg', 'reset', 'block'], ['grant', 'token', 'session', 'rule', 'app']],
        gap: [['consent', 'oauth', 'ca', 'conditional access'], ['mfa', 'push', 'fatigue', 'device', 'phishing-resistant']],
        harden: [['consent', 'verified', 'admin'], ['mfa', 'phishing-resistant', 'fido', 'forwarding', 'block', 'number match']],
      },
    },
  },
]
