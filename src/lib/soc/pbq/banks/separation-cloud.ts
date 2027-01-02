// ============================================================
// PBQ separation bank — cloud / Entra & Identity (ids 13-24).
// Server-only rubrics. Type order is shifted by one against the
// original bank so each mode half (even/odd slots) holds all 12
// interaction types once the 24-item pool splits disjointly.
// Every item is a self-contained scenario: no fact needed to
// answer one item lives in another item (or the other half).
// All evidence is synthetic training data authored for this exam.
// ============================================================
import type { PbqBank } from '../types'

export const CLOUD_PBQ_SEPARATION: PbqBank = [
  // 13 — order-steps: tenant compromise response order
  {
    id: 'cloud-pbq-13',
    type: 'order-steps',
    topic: 'Entra & Identity Evidence',
    points: 15,
    stem: 'A finance user\'s refresh token was stolen and the attacker registered their own MFA method. Order the identity containment so the attacker cannot simply sign back in.',
    exhibit: {
      scenario: 'User f.okafor. Attacker session active from an unfamiliar ASN; a new authenticator was added 10 minutes ago.',
      artifacts: [
        {
          label: 'Entra audit extract (synthetic training data)',
          kind: 'entra',
          content: [
            '09:02  Sign-in f.okafor from 198.51.100.77, token replay suspected (same token, new device)',
            '09:07  Security info added: Microsoft Authenticator (device: unknown Android)',
            '09:09  Mailbox rule created: forward invoices externally',
          ].join('\n'),
        },
      ],
    },
    steps: [
      { id: 'remove-attacker-registered', text: 'Remove the attacker-registered MFA method and mailbox rule; check delegates and OAuth grants' },
      { id: 'revoke-refresh-tokens', text: 'Revoke refresh tokens / sessions for f.okafor (revokeSignInSessions) to kill the stolen token' },
      { id: 'hunt-tenant-same', text: 'Hunt the tenant for the same ASN, token-replay pattern and rule shape on other accounts' },
      { id: 'reset-password-require', text: 'Reset the password and require re-registration of MFA under helpdesk identity proofing' },
      { id: 'disable-account-temporarily', text: 'Disable the account temporarily if revocation cannot be confirmed within minutes' },
      { id: 'review-sign-audit', text: 'Review sign-in/audit logs for what the session touched (mail read, files, consent grants)' },
    ],
    explain: 'Kill the stolen token first (password reset alone does not revoke refresh tokens), disable if revocation is unconfirmed, then reset + re-proof MFA, remove attacker persistence (MFA method, rule, grants), scope what was touched, then hunt the tenant. Resetting the password while the token lives just watches the attacker continue.',
    rubric: { order: ['revoke-refresh-tokens', 'disable-account-temporarily', 'reset-password-require', 'remove-attacker-registered', 'review-sign-audit', 'hunt-tenant-same'] },
  },

  // 14 — ioc-extract: Entra sign-in + consent grant
  {
    id: 'cloud-pbq-14',
    type: 'ioc-extract',
    topic: 'Entra & Identity Evidence',
    points: 15,
    stem: 'Extract the attacker indicators from the sign-in and audit extracts. The user\'s normal office sign-ins are noise.',
    exhibit: {
      scenario: 'User l.meyer, normally signs in from 10.24.3.0/24 office egress 203.0.113.5 with a compliant device.',
      artifacts: [
        {
          label: 'SigninLogs extract (synthetic training data)',
          kind: 'entra',
          content: [
            '08:58  l.meyer  203.0.113.5    compliant device WS-FIN-31  MFA satisfied  success',
            '11:42  l.meyer  198.51.100.99  unknown device, no compliance  MFA satisfied (push)  success',
            '11:43  l.meyer  198.51.100.99  risk: token replay, unfamiliar sign-in properties',
          ].join('\n'),
        },
        {
          label: 'AuditLogs extract (synthetic training data)',
          kind: 'entra',
          content: [
            '11:47  Consent granted by l.meyer to app "DocuSign Secure Viewer" (unverified publisher)',
            '11:47  Permissions: Mail.ReadWrite, offline_access, Files.Read.All',
            '11:48  App-only token issued; mailbox enumeration begins',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'ip', label: 'Attacker source IP' },
      { key: 'app', label: 'Malicious OAuth app display name (exact)' },
      { key: 'permission', label: 'Most dangerous mail permission granted (exact scope)' },
      { key: 'user', label: 'Compromised user principal (as shown)' },
    ],
    explain: 'The 11:42 sign-in from 198.51.100.99 on an unknown, non-compliant device with token-replay risk is the attacker; minutes later consent to the unverified "DocuSign Secure Viewer" granted Mail.ReadWrite + offline_access, giving durable mailbox access that survives password resets until the grant is revoked.',
    rubric: {
      fields: {
        ip: ['198.51.100.99'],
        app: ['DocuSign Secure Viewer'],
        permission: ['Mail.ReadWrite'],
        user: ['l.meyer'],
      },
    },
  },

  // 15 — email-headers: M365 BEC with forwarding
  {
    id: 'cloud-pbq-15',
    type: 'email-headers',
    topic: 'Entra & Identity Evidence',
    points: 15,
    stem: 'A mailbox rule forwards invoices externally. The triggering message headers are below — fill the verdict fields and name where mail is being forwarded.',
    exhibit: {
      scenario: 'Finance mailbox f.okafor. Rule created minutes after an unfamiliar sign-in.',
      artifacts: [
        {
          label: 'Message headers (synthetic training data)',
          kind: 'email',
          content: [
            'From: "IT Helpdesk" <helpdesk@corp-secure-login.example>',
            'Reply-To: collect@corp-secure-login.example',
            'Authentication-Results: mx.corp.example; spf=fail (198.51.100.77 not authorised); dkim=none; dmarc=fail (p=reject)',
          ].join('\n'),
        },
        {
          label: 'Mailbox rule (synthetic training data)',
          kind: 'm365',
          content: 'Rule "RSS Feeds": subject contains invoice/payment -> redirect to archive@quickmail-verify.example, mark as read, stop processing.',
        },
      ],
    },
    fields: [
      { key: 'spf', label: 'SPF verdict (pass / fail / none)' },
      { key: 'dkim', label: 'DKIM verdict (pass / fail / none)' },
      { key: 'dmarc', label: 'DMARC verdict (pass / fail / none)' },
      { key: 'forward', label: 'Domain invoices are forwarded to' },
      { key: 'sender', label: 'Sender domain of the phishing message' },
    ],
    explain: 'All three checks fail for corp-secure-login.example, yet the message still reached the user — a gateway/policy gap to fix. The rule forwards invoice mail to quickmail-verify.example under an innocuous "RSS Feeds" name, the classic BEC persistence that keeps paying the attacker after the password reset.',
    rubric: {
      fields: {
        spf: ['fail'],
        dkim: ['none'],
        dmarc: ['fail'],
        forward: ['quickmail-verify.example'],
        sender: ['corp-secure-login.example'],
      },
    },
  },

  // 16 — siem-query: KQL risky sign-ins joined to audit
  {
    id: 'cloud-pbq-16',
    type: 'siem-query',
    topic: 'Entra & Identity Evidence',
    points: 15,
    stem: 'Complete the KQL hunt: successful sign-ins with high risk that were followed within an hour by a consent grant or MFA-method change for the same user.',
    exhibit: {
      scenario: 'SigninLogs: TimeGenerated, UserPrincipalName, RiskLevelDuringSignIn, ResultType. AuditLogs: TimeGenerated, InitiatedBy (user), OperationName.',
      artifacts: [
        {
          label: 'Draft KQL (synthetic training data)',
          kind: 'query',
          content: [
            'let risky = SigninLogs',
            '| where TimeGenerated > ago(7d) and ResultType == 0 and RiskLevelDuringSignIn == "high";',
            'AuditLogs',
            '| where OperationName in ("Consent to application", "User registered security info")',
            '| ___ kind=inner risky on $left.InitiatedBy == $right.UserPrincipalName',
            '| where TimeGenerated between (TimeGenerated1 .. TimeGenerated1 + ___ )',
          ].join('\n'),
        },
      ],
    },
    picks: [
      {
        key: 'p1', label: 'Operator that correlates the two tables',
        options: [
          { id: 'a', label: 'join'  },
          { id: 'b', label: 'union'  },
          { id: 'c', label: 'mv-expand'  },
          { id: 'd', label: 'parse'  },
        ],
      },
      {
        key: 'p2', label: 'Time window after the risky sign-in',
        options: [
          { id: 'a', label: '1d'  },
          { id: 'b', label: '7d'  },
          { id: 'c', label: '1m'  },
          { id: 'd', label: '1h'  },
        ],
      },
      {
        key: 'p3', label: 'Why ResultType == 0 in the risky set?',
        options: [
          { id: 'a', label: 'ResultType 0 means high risk'  },
          { id: 'b', label: 'It excludes MFA prompts'  },
          { id: 'c', label: 'Only successful risky sign-ins can be followed by attacker actions in the tenant'  },
          { id: 'd', label: 'Failed sign-ins are not logged in SigninLogs'  },
        ],
      },
      {
        key: 'p4', label: 'Biggest blind spot of this hunt',
        options: [
          { id: 'a', label: 'High-risk sign-ins are always blocked'  },
          { id: 'b', label: 'Token replay with low risk score or consent granted before the risky sign-in is missed'  },
          { id: 'c', label: 'KQL cannot join on user names'  },
          { id: 'd', label: 'AuditLogs retention is infinite'  },
        ],
      },
    ],
    explain: 'join correlates audit actions to the risky sign-in per user; the 1h window captures attacker persistence setup. ResultType 0 keeps successes — failures cannot grant consent. The blind spot is real: low-scored token replay and pre-positioned grants fall outside, so this hunt complements, not replaces, grant/risk review.',
    rubric: { picks: { p1: 'a', p2: 'd', p3: 'c', p4: 'b' } },
  },

  // 17 — packet-read: VPC flow logs
  {
    id: 'cloud-pbq-17',
    type: 'packet-read',
    topic: 'Entra & Identity Evidence',
    points: 15,
    stem: 'Read the VPC flow log extract for a production subnet. One flow should never exist. Extract its facts.',
    exhibit: {
      scenario: 'Subnet 10.40.1.0/24 hosts app servers. Expected egress: 443 to package repos and the payment API.',
      artifacts: [
        {
          label: 'VPC flow logs (synthetic training data)',
          kind: 'netflow',
          content: [
            '10.40.1.15 -> 52.96.10.4:443    TCP  bytes=84000    ACCEPT (package repo)',
            '10.40.1.15 -> 203.0.113.90:443  TCP  bytes=12000    ACCEPT (payment API)',
            '10.40.1.22 -> 198.51.100.44:22  TCP  bytes=4200000  ACCEPT (inbound-initiated SSH session, 38 min)',
            '10.40.1.22 -> 169.254.169.254:80 TCP  bytes=3100     ACCEPT (instance metadata service)',
            '198.51.100.44 -> 10.40.1.15:3389 TCP bytes=64       REJECT',
          ].join('\n'),
        },
        {
          label: 'Context (synthetic training data)',
          kind: 'cloudtrail',
          content: 'No bastion or admin VPN source matches 198.51.100.44. The metadata-service call came from the app process on 10.40.1.22 minutes before the SSH session.',
        },
      ],
    },
    fields: [
      { key: 'src', label: 'External IP of the suspicious SSH session' },
      { key: 'dst', label: 'Internal instance IP it reached' },
      { key: 'port', label: 'Port of that session' },
      { key: 'precursor', label: 'Link-local IP queried just before (metadata service)' },
    ],
    explain: '198.51.100.44 held a 38-minute SSH session to 10.40.1.22:22 with 4.2 MB transferred, preceded by an instance-metadata query (169.254.169.254) from the app process — the SSRF-to-credential-theft-to-SSH chain. The REJECTed RDP probe and normal 443 egress are background. IMDSv2 enforcement and closing inbound 22 are the structural fixes.',
    rubric: {
      fields: {
        src: ['198.51.100.44'],
        dst: ['10.40.1.22'],
        port: ['22'],
        precursor: ['169.254.169.254'],
      },
    },
  },

  // 18 — timeline-build: OAuth consent phishing
  {
    id: 'cloud-pbq-18',
    type: 'timeline-build',
    topic: 'Entra & Identity Evidence',
    points: 15,
    stem: 'Reconstruct the consent-phishing intrusion from the tenant logs. All times UTC.',
    exhibit: {
      scenario: 'User l.meyer, finance. Logs from mail gateway, Entra sign-in/audit and mailbox audit.',
      artifacts: [
        {
          label: 'Tenant log lines (synthetic training data)',
          kind: 'entra',
          content: [
            '11:38  Mail delivered: "Shared document" from docs@sharepoint-secure.example, link to consent page',
            '11:42  Sign-in l.meyer from 198.51.100.99, token replay risk, MFA push approved',
            '11:47  Consent granted to "DocuSign Secure Viewer" (Mail.ReadWrite, offline_access)',
            '11:52  App-only token used: 214 mailbox items enumerated via Graph',
            '12:20  Inbox rule created via app token: forward invoices to quickmail-verify.example',
            '13:05  SOC alert on unverified-publisher consent; investigation opens',
          ].join('\n'),
        },
      ],
    },
    steps: [
      { id: 'app-token-enumerates', text: 'The app token enumerates 214 mailbox items through Graph' },
      { id: 'consent-phishing-email', text: 'The consent-phishing email is delivered' },
      { id: 'soc-alerts-unverified', text: 'The SOC alerts on the unverified-publisher consent' },
      { id: 'consent-granted-malicious', text: 'Consent is granted to the malicious OAuth app' },
      { id: 'invoice-forwarding-rule', text: 'An invoice-forwarding rule is created with the app token' },
      { id: 'token-replay-sign', text: 'A token-replay sign-in succeeds after an MFA push approval' },
    ],
    explain: 'Delivery 11:38 -> replay sign-in 11:42 -> consent 11:47 -> Graph enumeration 11:52 -> forwarding rule 12:20 -> SOC alert 13:05. The durable access is the OAuth grant with offline_access: password reset alone would leave the app token and rule alive.',
    rubric: { order: ['consent-phishing-email', 'token-replay-sign', 'consent-granted-malicious', 'app-token-enumerates', 'invoice-forwarding-rule', 'soc-alerts-unverified'] },
  },

  // 19 — severity-assign: cloud incidents
  {
    id: 'cloud-pbq-19',
    type: 'severity-assign',
    topic: 'Entra & Identity Evidence',
    points: 15,
    stem: 'Assign severity and handling for these tenant findings. Standing privilege and durable access weigh heaviest.',
    rows: [
      { id: 'storage-account-public', label: 'Storage account with public blob access containing marketing images', detail: 'Content reviewed: public assets only; no keys or PII.' },
      { id: 'conditional-access-policy', label: 'Conditional Access policy accidentally set to report-only for 2 days', detail: 'MFA was not enforced tenant-wide in that window; no exploitation found yet.' },
      { id: 'one-user-s', label: 'One user\'s sign-in blocked by risk policy after travel', detail: 'User verified via helpdesk; no other anomalies.' },
      { id: 'global-admin-account', label: 'Global Admin account without MFA, used daily for email', detail: 'No compromise signs yet; account is a named human admin.' },
      { id: 'malicious-oauth-grant', label: 'Malicious OAuth grant with Mail.ReadWrite on a finance mailbox, active', detail: 'App token used 20 minutes ago; rule forwarding invoices.' },
    ],
    explain: 'An active malicious grant on finance mail is critical/escalate. A daily-use Global Admin without MFA and a 2-day tenant-wide MFA enforcement gap are high/escalate — standing exposure awaiting one phish. Public marketing blobs are low/monitor with a config fix. A verified travel block is low/close with evidence.',
    rubric: {
      severity: {
        'global-admin-account': { sev: 'high', act: 'escalate' },
        'malicious-oauth-grant': { sev: 'critical', act: 'escalate' },
        'storage-account-public': { sev: 'low', act: 'monitor' },
        'conditional-access-policy': { sev: 'high', act: 'escalate' },
        'one-user-s': { sev: 'low', act: 'close' },
      },
    },
  },

  // 20 — contain-decide: illicit consent grant
  {
    id: 'cloud-pbq-20',
    type: 'contain-decide',
    topic: 'Entra & Identity Evidence',
    points: 15,
    stem: 'The "DocuSign Secure Viewer" grant on l.meyer\'s mailbox is confirmed malicious and its token was used 20 minutes ago. Choose the containment set.',
    exhibit: {
      scenario: 'Permissions: Mail.ReadWrite, offline_access, Files.Read.All. An invoice-forwarding rule exists. Other users may have consented.',
      artifacts: [
        {
          label: 'Grant summary (synthetic training data)',
          kind: 'entra',
          content: 'App: DocuSign Secure Viewer (unverified publisher). Consented by l.meyer 11:47. Last app-token use 12:52 (mailbox enumeration + rule creation).',
        },
      ],
    },
    rows: [{ id: 'actions', label: 'Containment set' }],
    choices: [
      { id: 'remove-forwarding-rule', text: 'Remove the forwarding rule and audit mailbox rules/delegates for l.meyer' },
      { id: 'reset-l-meyer', text: 'Reset l.meyer\'s password only and close the ticket' },
      { id: 'hunt-all-consent', text: 'Hunt all consent grants to unverified publishers in the last 90 days' },
      { id: 'revoke-l-meyer', text: 'Revoke l.meyer\'s sessions and review what the app token read via Graph audit' },
      { id: 'block-docusign-s', text: 'Block DocuSign\'s legitimate domains at the mail gateway' },
      { id: 'delete-l-meyer', text: 'Delete l.meyer\'s mailbox and recreate it' },
      { id: 'revoke-oauth-grant', text: 'Revoke the OAuth grant and disable the service principal tenant-wide' },
    ],
    explain: 'Revoke the grant and disable the service principal (the durable access), remove the rule, hunt sibling consents, revoke sessions and scope Graph reads. Password reset alone leaves offline_access alive; blocking legitimate DocuSign or deleting the mailbox punishes the business without touching the grant.',
    rubric: { contain: { actions: ['revoke-oauth-grant', 'remove-forwarding-rule', 'hunt-all-consent', 'revoke-l-meyer'] } },
  },

  // 21 — rule-match: Conditional Access + risk policy evaluation
  {
    id: 'cloud-pbq-21',
    type: 'rule-match',
    topic: 'Entra & Identity Evidence',
    points: 15,
    stem: 'Policy: BLOCK sign-in when (sign-in risk = high) OR (client app is legacy IMAP/POP) OR (device not compliant AND app is SharePoint/Exchange). Which sign-ins are blocked?',
    events: [
      { id: 'h-tanaka-teams', text: 'h.tanaka, Teams, non-compliant phone, risk = medium' },
      { id: 'm-chen-exchange', text: 'm.chen, Exchange Online, compliant device, risk = medium' },
      { id: 'svc-backup-pop3', text: 'svc_backup, POP3 client, server, risk = none' },
      { id: 'l-meyer-outlook', text: 'l.meyer, Outlook web, compliant device, risk = high (token replay)' },
      { id: 'f-okafor-imap', text: 'f.okafor, IMAP client, compliant device, risk = low' },
      { id: 'kowalski-sharepoint-personal', text: 'a.kowalski, SharePoint, personal non-compliant laptop, risk = low' },
    ],
    explain: 'Blocked: l-meyer-outlook (high risk), f-okafor-imap and svc-backup-pop3 (legacy protocol — compliance and risk do not save them), kowalski-sharepoint-personal (non-compliant + SharePoint). Allowed: h-tanaka-teams (Teams is not in the app condition, risk only medium) and m-chen-exchange (compliant, medium risk). Policy evaluation is literal: each OR leg is sufficient, and unlisted apps fall through.',
    rubric: { matching: ['l-meyer-outlook', 'f-okafor-imap', 'kowalski-sharepoint-personal', 'svc-backup-pop3'] },
  },

  // 22 — config-hardening: Entra Conditional Access
  {
    id: 'cloud-pbq-22',
    type: 'config-hardening',
    topic: 'Entra & Identity Evidence',
    points: 15,
    stem: 'Four tenant settings, four holes attackers already use. For each, choose the configuration change that removes the attack path.',
    picks: [
      {
        key: 'h1', label: 'Hole: users consent to any OAuth app, including unverified publishers',
        options: [
          { id: 'a', label: 'Email users monthly to be careful with consent prompts'  },
          { id: 'b', label: 'Block the DocuSign Secure Viewer app name only'  },
          { id: 'c', label: 'Require admin consent workflow for unverified publishers and high-privilege scopes'  },
        ],
      },
      {
        key: 'h2', label: 'Hole: stolen refresh tokens replay from foreign devices',
        options: [
          { id: 'a', label: 'Rename user accounts to employee numbers'  },
          { id: 'b', label: 'Token protection / compliant-device requirement + continuous access evaluation'  },
          { id: 'c', label: 'Shorten password expiry to 30 days'  },
        ],
      },
      {
        key: 'h3', label: 'Hole: legacy IMAP/POP bypasses MFA for mailbox access',
        options: [
          { id: 'a', label: 'Block legacy authentication tenant-wide via Conditional Access'  },
          { id: 'b', label: 'Require stronger passwords for IMAP users'  },
          { id: 'c', label: 'Allow legacy auth only from the office IP range'  },
        ],
      },
      {
        key: 'h4', label: 'Hole: Global Admins use standing privilege for daily work',
        options: [
          { id: 'a', label: 'Give admins a second mailbox for daily email'  },
          { id: 'b', label: 'Audit Global Admin sign-ins weekly'  },
          { id: 'c', label: 'Privileged Identity Management: just-in-time elevation with approval and MFA'  },
        ],
      },
    ],
    explain: 'Admin-consent workflow stops illicit grants at the door; token protection/compliant device binds sessions to the device; blocking legacy auth removes the MFA bypass; PIM removes standing Global Admin. Name-based blocks and reminders do not change the attack path.',
    rubric: { picks: { h1: 'c', h2: 'b', h3: 'a', h4: 'c' } },
  },

  // 23 — report-fields: tenant compromise report
  {
    id: 'cloud-pbq-23',
    type: 'report-fields',
    topic: 'Entra & Identity Evidence',
    points: 15,
    stem: 'Day 2: the IR lead wants the tenant-compromise story in three fields — access path, impact with uncertainty, next actions. Write them from the findings.',
    exhibit: {
      scenario: 'Day 2 of the investigation. Containment complete; scoping of reads continues.',
      artifacts: [
        {
          label: 'Findings (synthetic training data)',
          kind: 'other',
          content: 'Consent phishing granted "DocuSign Secure Viewer" Mail.ReadWrite + offline_access on l.meyer (finance). App token enumerated 214 mailbox items and created an invoice-forwarding rule to quickmail-verify.example; 3 invoices forwarded before revocation. Grant revoked, service principal disabled, rule removed, sessions revoked. Hunt found 2 more users consented to the same app (no rules, no reads found). Graph audit retention limits certainty about exactly which messages were read.',
        },
      ],
    },
    report: [
      { key: 'summary', label: 'What happened (access path and persistence)' },
      { key: 'impact', label: 'Impact and remaining uncertainty' },
      { key: 'next', label: 'Next actions and owner' },
    ],
    explain: 'The report names consent phishing + offline_access persistence, quantifies enumeration and forwarded invoices, extends scope to the 2 sibling consents, and honestly flags Graph-audit limits on read certainty. Next actions cover admin-consent workflow and finance payment verification for the forwarded invoices.',
    rubric: {
      report: {
        summary: [['consent', 'oauth', 'docusign secure viewer'], ['mail.readwrite', 'offline_access', 'forwarding rule']],
        impact: [['214', '3 invoices', 'forwarded', 'enumerated'], ['2 more', 'sibling', 'uncertain', 'retention', 'limits']],
        next: [['admin consent', 'consent workflow', 'revoke'], ['payment', 'invoice', 'verify', 'hunt']],
      },
    },
  },

  // 24 — triage-matrix: cloud alert triage
  {
    id: 'cloud-pbq-24',
    type: 'triage-matrix',
    topic: 'Entra & Identity Evidence',
    points: 15,
    stem: 'Classify each tenant alert and mark escalation, using the enrichment attached.',
    exhibit: {
      scenario: 'Entra ID Protection + audit queue with analyst notes.',
      artifacts: [
        {
          label: 'Alerts + enrichment (synthetic training data)',
          kind: 'entra',
          content: [
            'C-1 Token replay risk: l.meyer sign-in from 198.51.100.99, unknown device, consent grant 5 min later.',
            'C-2 Impossible travel: e.larsen London->New York 6.5h, compliant device, MFA, travel booking matches.',
            'C-3 "Mass download" SharePoint: svc_migration service account moving 40 GB in approved migration window.',
            'C-4 New Global Admin assignment: break-glass account added by IT lead under change ticket, PIM eligible only.',
            'C-5 MFA fatigue pattern: 14 pushes to f.okafor in 10 min from unfamiliar ASN, one approved, then mailbox rule created.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'c-3-migration', label: 'C-3 migration service account mass download in window' },
      { id: 'c-4-break', label: 'C-4 break-glass Global Admin via PIM under change ticket' },
      { id: 'c-5-mfa', label: 'C-5 MFA push fatigue, one approval, then mailbox rule' },
      { id: 'c-1-token', label: 'C-1 token replay + consent grant minutes later' },
      { id: 'c-2-impossible', label: 'C-2 impossible travel with booking, compliant device' },
    ],
    explain: 'C-1 and C-5 are true positives to escalate (replay+consent; push fatigue ending in approval+rule). C-2 and C-3 are benign expected activity with documentation. C-4 is benign governed change — PIM-eligible break-glass under ticket is the control working, and it should be recorded so it does not re-alert.',
    rubric: {
      triage: {
        'c-1-token': { cls: 'tp', escalate: true },
        'c-2-impossible': { cls: 'benign', escalate: false },
        'c-3-migration': { cls: 'benign', escalate: false },
        'c-4-break': { cls: 'benign', escalate: false },
        'c-5-mfa': { cls: 'tp', escalate: true },
      },
    },
  },
]
