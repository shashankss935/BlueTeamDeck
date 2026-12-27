// ============================================================
// CyberRange SOC — Academy quiz bank: CLOUD-401 (Cloud & Identity Security Operations)
// SERVER-SIDE ONLY — imported exclusively by the quiz grading
// API. Never import from client components: answers ship nowhere.
// Every question must be answerable from the lesson content.
// ============================================================

import type { QuizBankEntry } from './academy-quiz-types'

/** Knowledge checks — 5 questions per lesson, in lesson order. */
export const CLOUD_LESSON_QUIZZES: QuizBankEntry[] = [
  {
    id: 'cloud-01',
    questions: [
      {
        q: 'A SaaS-only estate reports suspicious document downloads. Why is endpoint telemetry useless as a first source here?',
        options: [
          'SaaS providers strictly prohibit endpoint detection agents from monitoring browser tabs',
          'SaaS exposes no customer-managed OS host, so identity and audit logs form the evidence plane',
          'Cloud document transfers use TLS pinning that prevents endpoints from recording network sockets',
          'Browser-based downloads bypass local user profiles and leave zero host-side process artifacts',
        ],
        answer: 1,
        explain: 'Under the SaaS shared responsibility model, you own data, identities, and configuration — there is no customer-managed OS or agent surface to interrogate. Provider audit logs and the Entra ID identity plane record who accessed what.',
        hint: 'Re-read the shared responsibility section — which planes do you actually control in SaaS?',
      },
      {
        q: 'Which log family answers "who changed this tenant configuration" in a cloud estate?',
        options: [
          'Control-plane and directory audit logs capturing tenant API calls and configuration edits',
          'Object-level data-plane access logs recording reads and writes on the affected resource',
          'Edge WAF and CDN request telemetry tracking inbound HTTP headers and client source addresses',
          'Endpoint process-creation telemetry collected from the administrator browser workstation',
        ],
        answer: 0,
        explain: 'Control-plane audit logs (Entra ID audit, M365 Purview Unified Audit Log, AWS CloudTrail management events) record API calls that create or modify tenant resources. Data-plane logs show content access; WAF logs show web traffic.',
        hint: 'The three-plane model: which plane do configuration changes live on?',
      },
      {
        q: 'An investigator only ingests interactive sign-in logs. Which attacker path does this blind them to?',
        options: [
          'Slow password spraying rotating common passwords across dozens of directory accounts',
          'MFA fatigue push bombing sending repeated approval requests to a mobile authenticator',
          'Token replay using non-interactive refresh flows that never prompt for a user password',
          'Legacy protocol sign-ins authenticating over basic SMTP or IMAP without modern clients',
        ],
        answer: 2,
        explain: 'Non-interactive sign-ins silently present cached and refresh tokens without a password prompt — exactly how stolen tokens maintain access while defenders watch only interactive logins. Conditional Access and Token Protection narrow this window.',
        hint: 'Which sign-in record type never involves typing a password at all?',
      },
      {
        q: 'Why should cloud control-plane and identity logs be exported to storage the SOC controls?',
        options: [
          'Cloud portals meter per-query costs aggressively once tenants exceed a small free tier',
          'Native console logs lack cryptographic timestamps required for legal chain-of-custody',
          'Tenant administrators routinely purge provider audit stores during routine maintenance',
          'Short provider retention windows (often 30–90 days) bound historical incident scoping',
        ],
        answer: 3,
        explain: 'Default provider retention windows (for example, 30 days on Entra ID P1/P2 or 90 days in CloudTrail Event history) are shorter than typical dwell times. Exporting early ensures the SOC owns the evidence window rather than renting it.',
        hint: 'What happens to an investigation that needs day-120 evidence on a 30-day default retention?',
      },
      {
        q: 'In a cloud estate, which unit of investigation replaces the host as the primary anchor?',
        options: [
          'The segmented network subnet where client traffic enters corporate peering points',
          'The principal identity, because legitimate-looking API calls can arrive from anywhere',
          'The VPC or virtual network boundary enforcing east-west routing and flow-log visibility',
          'The immutable container image hash deployed across ephemeral compute clusters today',
        ],
        answer: 1,
        explain: 'Cloud attackers invoke legitimate APIs using compromised identities, often without dropping malware on a host. Risk signals cluster around identities — sign-in anomalies, PIM role activations, privilege grants, and first-seen principals.',
        hint: 'The lesson states the unit of investigation shifts when the perimeter moves.',
      },
    ],
  },
  {
    id: 'cloud-02',
    questions: [
      {
        q: 'Sign-in failures show 50126 errors against 200+ distinct usernames from one ASN in 12 minutes. What is this pattern?',
        options: [
          'Password spraying testing a few common passwords across many distinct target users',
          'Single-target brute force cycling hundreds of candidate passwords against one user',
          'A misconfigured batch service continuously retrying its expired static credentials',
          'Entra Smart Lockout throttling repeated sign-ins triggered by automated risk rules',
        ],
        answer: 0,
        explain: 'Password spraying tests few passwords across many usernames from a shared source; brute force targets one username with many passwords. Grouping by source ASN and counting distinct target usernames cleanly separates the two shapes.',
        hint: 'Group by source ASN and count distinct target usernames.',
      },
      {
        q: 'Entra ID logs a burst of error 500121 events whose status detail reports the MFA prompt was declined. Why is this high-value evidence?',
        options: [
          'Error 500121 definitively proves the primary password was rotated by an attacker',
          'Error 500121 means a Conditional Access policy failed evaluation during token issue',
          'A live user declining unexpected pushes strongly signals active MFA fatigue in progress',
          'Error 500121 fires exclusively on non-interactive service principals and app tokens',
        ],
        answer: 2,
        explain: 'AADSTS500121 denotes a failure during the strong-authentication (MFA) request — it can also reflect timeouts or wrong codes. When its status detail reports a declined push in a burst without 50126 failures, a live human is rejecting unexpected MFA prompts.',
        hint: 'Re-read the error-code table: which code is a human refusing the push?',
      },
      {
        q: 'A sign-in record shows MFA was satisfied via TOTP. What does this prove?',
        options: [
          'The legitimate enrolled employee personally approved the sign-in on a managed phone',
          'Conditional Access policies evaluated the originating device as Intune-compliant',
          'The authentication flow could not have passed through an adversary-in-the-middle proxy',
          'Only that a valid TOTP code passed — an attacker may have enrolled their own method',
        ],
        answer: 3,
        explain: 'A passing MFA claim confirms a valid factor was presented, not who held it. Attacker-enrolled TOTP authenticators produce clean MFA successes, and AiTM reverse-proxy phishing relays real victim MFA in real time.',
        hint: 'Check the enrollment date and source in the worked investigation.',
      },
      {
        q: 'After containing a compromised identity, which ordering is correct?',
        options: [
          'Reset the password first, then revoke live sessions, then strip rogue persistence',
          'Revoke sessions and tokens first, then reset credentials, then remove rogue MFA/OAuth',
          'Disable the user account last so interactive sessions keep generating audit telemetry',
          'Delete suspicious inbox rules first, then revoke tokens, then rotate user passwords',
        ],
        answer: 1,
        explain: 'Active refresh tokens and session cookies let an attacker re-mint access immediately, even after a password reset. Revoke sessions first via Microsoft Graph (with CAE accelerating revocation on supported apps), reset credentials, and clear persistence.',
        hint: 'The lesson\'s containment order: what re-mints everything else if left alive?',
      },
      {
        q: 'Which combination most strongly indicates a spray success became an incident?',
        options: [
          'A hosting-ASN failure burst preceded a success and rapid control-plane persistence',
          'The successful login originated from an established corporate VPN egress IP address',
          'The targeted employee filed a helpdesk lockout ticket during that same morning shift',
          'The login appeared as a non-interactive refresh without triggering a fresh MFA prompt',
        ],
        answer: 0,
        explain: 'The incident pivot is what the session does in its first minutes: minting new app secrets, granting OAuth consent, or enrolling MFA methods immediately after a spray success separates active intrusion from stray noise.',
        hint: 'What did the session do in its first minutes?',
      },
    ],
  },
  {
    id: 'cloud-03',
    questions: [
      {
        q: 'What is the core reason attackers prefer OAuth tokens over stolen passwords?',
        options: [
          'OAuth tokens are stored in encrypted memory regions that EDR agents cannot inspect',
          'OAuth access and refresh tokens cannot be revoked until their natural lifetime ends',
          'Tokens bypass MFA prompts and blend directly into legitimate cloud API traffic flows',
          'Consent grants execute exclusively inside compliant corporate-managed device pools',
        ],
        answer: 2,
        explain: 'Once granted, OAuth tokens carry delegated or application permissions without re-prompting for passwords or MFA, and subsequent API calls look like normal app traffic. The consent event itself is therefore the primary detection surface.',
        hint: 'Re-read the opening: what do tokens skip entirely?',
      },
      {
        q: 'Which permission combination in an illicit consent grant signals tenant-admin-level risk?',
        options: [
          'Delegated Mail.Read granted to a verified first-party Microsoft productivity client',
          'Delegated User.Read.BasicProfile requested by an unverified third-party calendar app',
          'Delegated offline_access granted alone without any Graph resource-access permissions',
          'Application-only RoleManagement.ReadWrite.Directory scoped across the entire tenant',
        ],
        answer: 3,
        explain: 'App-only (application) directory permissions such as RoleManagement.ReadWrite.Directory act tenant-wide under the app identity itself — effectively a tenant-admin key. Scoped delegated read grants carry far lower blast radius.',
        hint: 'Which scope family acts as the app itself across the whole tenant?',
      },
      {
        q: 'How should an analyst verify an app behind a consent event?',
        options: [
          'Compare the app display name and brand logo against approved SaaS vendor catalogs',
          'Inspect the service principal object ID and publisher verification status in Entra ID',
          'Assume any application indexed inside the enterprise app gallery is pre-authorized',
          'Verify that the consent prompt includes a valid privacy-policy URL and support email',
        ],
        answer: 1,
        explain: 'Display names, logos, and policy links are trivially spoofed by attackers. The immutable service principal object ID, app ID, and Entra verified-publisher badge uniquely identify the software requesting tenant access.',
        hint: 'What did the worked case say about display names and logos?',
      },
      {
        q: 'You revoke a malicious OAuth grant. Why is containment not complete?',
        options: [
          'Already-issued access and refresh tokens remain usable until revoked or expired out',
          'Suspended enterprise apps automatically re-consent themselves within a 24-hour cycle',
          'Microsoft Entra ID requires up to 30 days to propagate revoked consent policy edits',
          'Removing an OAuth permission grant permanently purges prior Graph API audit records',
        ],
        answer: 0,
        explain: 'Deleting the grant blocks future token issuance, not tokens already held by the attacker. Complete containment disables the service principal, deletes the grant, revokes refresh tokens via Microsoft Graph, and resets credentials as needed.',
        hint: 'What survives consent removal until its natural expiry?',
      },
      {
        q: 'Which audit pattern indicates app registrations are being used as attacker persistence?',
        options: [
          'An approved service principal authenticating nightly using a scheduled certificate',
          'A new app registration provisioned during an approved CI/CD deployment change window',
          'Unplanned secrets added to privileged apps or new principals assigned high roles',
          'Routine delegated consent granted by a user to the first-party Microsoft Graph app',
        ],
        answer: 2,
        explain: 'Fresh secrets on high-privilege registrations and newly privileged service principals establish durable non-interactive access that survives password resets and MFA re-enrollment. Scheduled, owner-verified workloads carry documented context.',
        hint: 'The lesson asks: does a legitimate owner claim this, and does activity match the story?',
      },
    ],
  },
  {
    id: 'cloud-04',
    questions: [
      {
        q: 'Why does number matching defeat MFA fatigue push bombing?',
        options: [
          'It enforces strict server-side rate limits on outbound push requests per user account',
          'It transparently upgrades legacy Authenticator push prompts to FIDO2 security keys',
          'It automatically blocks push authentication attempts arriving from unfamiliar user ASNs',
          'It requires typing the displayed challenge number, defeating blind tap-to-approve hits',
        ],
        answer: 3,
        explain: 'Push fatigue exploits reflexive approvals under annoyance. Microsoft Authenticator number matching forces the user to read and enter the challenge digits shown on the signing-in screen — though phishing-resistant MFA (FIDO2/passkeys) remains stronger.',
        hint: 'What must the user do differently when number matching is on?',
      },
      {
        q: 'In an incident review, how does an AiTM reverse-proxy relay defeat password plus MFA?',
        options: [
          'It captures the initial login hash and cracks the server-side TOTP seed value offline',
          'It proxies the live login so the victim passes MFA and steals the issued session cookie',
          'It exploits a cryptographic downgrade flaw inside the identity provider SAML handshake',
          'It intercepts an expired TOTP token and replays it synchronously from another IP range',
        ],
        answer: 1,
        explain: 'No cryptography is broken: the phishing proxy forwards the victim through the real Entra ID login flow, captures the authenticated session cookie after MFA succeeds, and replays it. Telemetry tells shift from login errors to session discontinuity.',
        hint: 'The lesson\'s phrase: relaying the session, not breaking it.',
      },
      {
        q: 'Which telemetry pattern best indicates a hijacked session in use?',
        options: [
          'The same session ID renewing across distant ASNs inside impossible-travel intervals',
          'A sharp spike of 50126 invalid-password events targeting one executive user mailbox',
          'A recurring 53003 Conditional Access block stopping an unmanaged mobile mail client',
          'A scheduled self-service password reset logged from the employee home ISP subnet',
        ],
        answer: 0,
        explain: 'Session-continuity analytics flag ASN, geo, or client-app discontinuities on the same session family — precisely the replay signature when a stolen token is reused elsewhere. Token Protection helps bind tokens to device keys to resist replay.',
        hint: 'The worked case: what appeared 72 hours after the clean sign-in?',
      },
      {
        q: 'Infostealer cookie theft differs from AiTM relay mainly in that stolen cookies…',
        options: [
          'Fail to satisfy MFA requirements when replayed against modern Entra ID cloud apps',
          'Remain cryptographically bound to the original compromised browser host hardware',
          'Often resurface days or weeks later via logs markets, decoupling theft from replay',
          'Expire automatically within fifteen minutes of being extracted from browser storage',
        ],
        answer: 2,
        explain: 'AiTM operators replay session cookies live during the phishing flow, whereas infostealer cookies are traded on underground markets and replayed days or weeks later from unrelated infrastructure. Historical EDR telemetry often retains the stealer execution.',
        hint: 'Where do infostealer cookies go between theft and use?',
      },
      {
        q: 'An analyst resets a compromised user\'s password but does not revoke sessions. What happened to the AiTM-stolen cookie?',
        options: [
          'It was immediately invalidated tenant-wide the moment the new password hash synced',
          'It silently converts into a rotating refresh token monitored by Entra ID Protection',
          'It immediately triggers a high-severity Defender XDR automated device-isolation rule',
          'It stays valid until expiry because resetting passwords alone leaves active tokens',
        ],
        answer: 3,
        explain: 'Resetting a password does not automatically kill existing session cookies or refresh tokens. Always revoke sessions and refresh tokens first (and leverage CAE where supported), then reset credentials and strip attacker persistence.',
        hint: 'Re-read the containment ordering — what does step two not do?',
      },
    ],
  },
  {
    id: 'cloud-05',
    questions: [
      {
        q: 'Which UAL operation is the workhorse for scoping what a mailbox attacker actually read?',
        options: [
          'MessageBind — deprecated preview-render logging replaced in modern Exchange audits',
          'MailItemsAccessed — batches accessed InternetMessageIds across mail client protocols',
          'MailboxLogin — enumerates client authentication handshakes for owner and delegate logs',
          'New-TransportRule — records tenant-wide Exchange mail-flow rules and routing edits',
        ],
        answer: 1,
        explain: 'MailItemsAccessed logs message access across REST, IMAP, POP, MAPI, EWS, and ActiveSync and batches InternetMessageIds for precise breach scoping. The older MessageBind operation only recorded preview renders and was deprecated in favor of MailItemsAccessed.',
        hint: 'Which operation gives you the exact message list?',
      },
      {
        q: 'An inbox rule moves messages containing "payment" or "wire" to the RSS Feeds folder and marks them read. What is this?',
        options: [
          'A classic BEC hiding rule suppressing finance and security threads from owner view',
          'Routine Outlook junk-mail tuning created automatically during inbox declutter scans',
          'A Microsoft Purview retention policy auto-archiving regulated accounting keywords',
          'A tenant-wide Exchange transport rule routing invoices to shared treasury folders',
        ],
        answer: 0,
        explain: 'Rules moving security or finance terms into rarely opened folders (RSS Feeds, Conversation History) with MarkAsRead are the textbook BEC persistence signature. Verify intent directly with the mailbox owner to rule out benign automation.',
        hint: 'Re-read the persistence set — which folders are the textbook hiding spots?',
      },
      {
        q: 'Why should UAL ClientIP not be trusted for attribution?',
        options: [
          'The Purview audit schema truncates IPv6 client addresses down to 15-character strings',
          'ClientIP records are populated solely for interactive desktop Outlook authentication',
          'The field can record cloud service infrastructure IPs or remain blank during access',
          'Microsoft hashes ClientIP strings with rotating tenant salts to prevent geo tracking',
        ],
        answer: 2,
        explain: 'Unified Audit Log ClientIP values frequently reflect Microsoft proxy/service infrastructure or appear empty. Pivot to correlated Entra ID sign-in records and session IDs rather than attributing off UAL ClientIP strings alone.',
        hint: 'What does the field sometimes contain that is not the actor at all?',
      },
      {
        q: 'In the BEC playbook, what is the correct containment relationship between cleanup and session revocation?',
        options: [
          'Delete malicious rules and forwards first, then invalidate active user token sessions',
          'Sequence is interchangeable provided both cleanup steps close inside the same shift',
          'Downgrade the mailbox license first, since removing Exchange access kills all tokens',
          'Revoke sessions and tokens first, because live access re-creates deleted rules fast',
        ],
        answer: 3,
        explain: 'Revoke-first applies directly to BEC: if you delete hiding rules or forwarding entries while the attacker retains a live session token, the attacker simply re-creates them within minutes before the ticket even closes.',
        hint: 'What does an active attacker session do to deleted persistence?',
      },
      {
        q: 'The strike email in a BEC case quoted the vendor thread correctly and arrived from the CFO\'s real identity. What does this establish?',
        options: [
          'The CFO personally authorized the reply and is denying the transfer during triage',
          'The attacker read the live thread via mailbox access rather than display-name spoofs',
          'An external transport rule silently forged the inline quotes into the vendor thread',
          'The external vendor colluded directly with an insider to fabricate message headers',
        ],
        answer: 1,
        explain: 'Accurate quoting of private thread context combined with the authentic sender identity establishes compromised mailbox access and thread-riding, corroborated by Entra ID sign-ins and MailItemsAccessed scoping — not external spoofing.',
        hint: 'How did the mail know details only an internal reader would have?',
      },
    ],
  },
  {
    id: 'cloud-06',
    questions: [
      {
        q: 'A CloudTrail record shows userIdentity "arn:aws:sts::…:assumed-role/payments-etl-role/etl-runner-7f3". What does the final token tell you?',
        options: [
          'The role session name identifying the caller or workload behind the assumed access',
          'The specific AWS commercial region in which the STS API call was routed and logged',
          'The canonical AWS error-code identifier emitted if IAM denied the requested action',
          'The semantic version tag attached to the role trust policy JSON document in IAM',
        ],
        answer: 0,
        explain: 'AssumedRole ARNs follow the structure assumed-role/RoleName/SessionName. The trailing session name is your primary attribution anchor back to the originating human or workload, which is why strict session-naming discipline matters.',
        hint: 'The lesson calls this field the reason role naming discipline matters.',
      },
      {
        q: 'Which pair of API calls is the near-certain compromise signal the lesson highlights?',
        options: [
          'ListBuckets followed immediately by GetBucketPolicy across production asset stores',
          'AssumeRole invoked by an engineer stepping into a scoped read-only triage profile',
          'CreateAccessKey for another IAM user, or CreateLoginProfile on an API-only account',
          'PutBucketPolicy executed during a Terraform apply against a static marketing bucket',
        ],
        answer: 2,
        explain: 'Minting access keys for a different principal or attaching console password login to an API-only IAM user are classic persistence actions with almost no legitimate story. Both anchor compromise hunts in AWS CloudTrail.',
        hint: 'Which two events mint credentials for identities other than the caller?',
      },
      {
        q: 'Why can S3 GetObject activity be invisible in your CloudTrail investigations?',
        options: [
          'AWS encrypts object-level read metadata so trails can never inspect GetObject calls',
          'Object read events route exclusively to the calling requester account rather than you',
          'GetObject telemetry appears solely inside Amazon GuardDuty findings, not CloudTrail',
          'S3 data events are opt-in and volume-priced, so default management trails omit them',
        ],
        answer: 3,
        explain: 'CloudTrail logs management (control-plane) events by default, while object-level data events such as GetObject and PutObject must be explicitly enabled via event selectors or CloudTrail Lake. Server-access logs can help fill historical gaps.',
        hint: 'Management events versus data events — which is default?',
      },
      {
        q: 'What is the right way to treat a GuardDuty finding in an investigation?',
        options: [
          'Escalate solely on the finding severity title because GuardDuty completed triage',
          'Pivot into raw CloudTrail records, verify principal and sequence, and judge locally',
          'Defer containment until three independent GuardDuty detectors fire on the same host',
          'Forward the GuardDuty finding identifier directly to law enforcement as final proof',
        ],
        answer: 1,
        explain: 'GuardDuty findings are prioritized leads, not standalone proof. Follow the same triage chain everywhere: finding -> underlying evidence (CloudTrail, VPC Flow, DNS, S3 logs) -> independent analyst disposition.',
        hint: 'Findings are to evidence as alerts are to…?',
      },
      {
        q: 'Which set should be alerted on fleet-wide as unambiguous anti-forensics?',
        options: [
          'StopLogging, DeleteTrail, and UpdateTrail invoked against active CloudTrail trails',
          'CreateRole, AttachRolePolicy, and ListAccessKeys executed inside sandbox accounts',
          'GetBucketPolicy, ListObjects, and HeadBucket probing public configuration settings',
          'RunInstances, TerminateInstances, and DescribeInstances called by autoscaling jobs',
        ],
        answer: 0,
        explain: 'CloudTrail tampering is low-volume, unambiguous, and always worth paging on under ATT&CK v20.2 Defense Impairment (TA0112) — and the tampering API call itself is recorded as a management event before logging halts.',
        hint: 'What does an attacker do to the record-keeper first?',
      },
    ],
  },
  {
    id: 'cloud-07',
    questions: [
      {
        q: 'A bucket is found publicly readable. What is the correct relationship between fixing and investigating?',
        options: [
          'Close public access only, because absent user complaints establish zero data loss',
          'Freeze the misconfigured policy untouched until full log forensics conclude safely',
          'Block public exposure now and analyze access logs in parallel to preserve scope',
          'Hold all remediation changes until legal counsel signs off on public exposure risk',
        ],
        answer: 2,
        explain: 'Public exposure is an active condition; exfiltration is an event. Preserve a copy of logs, close the exposure immediately, and investigate historical access in parallel so remediation never waits on analysis or vice versa.',
        hint: 'The worked case ran two workstreams. What were they?',
      },
      {
        q: 'Which access-log shape indicates targeted exfiltration rather than crawler noise?',
        options: [
          'High-volume anonymous GET sweeps carrying recognizable public search-crawler agents',
          'Occasional HEAD probes hitting only the bucket root prefix across scattered regions',
          'Sparse single-object GET requests aligning tightly with product-launch traffic spikes',
          'LIST enumeration then complete sequential key fetches from a non-browser host ASN',
        ],
        answer: 3,
        explain: 'Enumerate-then-fetch completeness from a datacenter ASN with a scripted non-browser client is exfiltration-shaped. Opportunistic scanners spray shallow, broad GETs across many buckets indiscriminately.',
        hint: 'Shape matters: what does enumerate-then-fetch-everything look like?',
      },
      {
        q: 'Why can anonymous bulk reads of a public bucket be absent from your CloudTrail data-event review?',
        options: [
          'S3 suppresses anonymous HTTP requests whenever a bucket-level logging policy exists',
          'Data events are opt-in and lack HTTP user-agent depth that access logs capture well',
          'Amazon S3 discards anonymous read telemetry entirely across all AWS logging engines',
          'CloudTrail systematically samples anonymous GET traffic at one percent to cut costs',
        ],
        answer: 1,
        explain: 'If S3 data events are off, scoped narrowly, or hit unlogged edge cases (like certain denied/auth-failure flows or missing HTTP user-agent detail), CloudTrail leaves blind spots. Always check S3 server-access logs first for anonymous exposure questions.',
        hint: 'Which of the two log sources sees the anonymous reader?',
      },
      {
        q: 'In shadow-IT triage, what evidence settles "exposure" versus "low risk" for a discovered SaaS tenant?',
        options: [
          'Data sensitivity stored, SSO versus local auth enforcement, and available audit logs',
          'Marketing claims on the vendor trust portal advertising annual SOC 2 attestations',
          'Total count of corporate email addresses registered as free-tier trial accounts',
          'Whether the application appears once inside the tenant OAuth consent-grant report',
        ],
        answer: 0,
        explain: 'Shadow-IT triage mirrors bucket triage: evaluate what sensitive data sits inside, who can reach it (SSO/Conditional Access vs local passwords), and what forensic audit logs exist if an incident occurs.',
        hint: 'Same three questions as the bucket case, applied to SaaS.',
      },
      {
        q: 'A public S3 bucket has been locked down. When is the remediation ticket genuinely complete?',
        options: [
          'Immediately once S3 Block Public Access is toggled on for the affected bucket ARN',
          'Once the bucket policy JSON is manually edited and the internal reporter is thanked',
          'After exposure closes, access logs scope loss, IaC root cause fixes, and alerts ship',
          'When legal counsel signs an acknowledgment memo documenting the exposure duration',
        ],
        answer: 2,
        explain: 'Closing at "bucket locked" repeats the same failure. Complete remediation closes four deliverables: exposure fixed, loss scoped via logs, root-cause IaC/guardrail corrected, and misconfiguration detection shipped.',
        hint: 'Re-read the four deliverables of the worked case.',
      },
    ],
  },
  {
    id: 'cloud-08',
    questions: [
      {
        q: 'Why is the Microsoft Entra Connect sync account effectively a tier-0 asset?',
        options: [
          'It caches plaintext copies of every synchronized Active Directory user password',
          'It is the sole hybrid account allowed to bypass hardware MFA registration policies',
          'It stores the AD FS federation token-signing private key inside its user profile',
          'It bridges on-prem AD and Entra ID, letting attackers control synced cloud identities',
        ],
        answer: 3,
        explain: 'The Microsoft Entra Connect sync account bridges on-prem AD and Entra ID, handling Password Hash Sync and attribute writes. Treat it as tier-0: no interactive logons, strict credential protection, and dedicated alerts.',
        hint: 'What two capabilities make the bridge worth guarding?',
      },
      {
        q: 'What is the identity-plane signature of a Golden SAML incident?',
        options: [
          'Repeated 50126 invalid-password bursts directed across federated domain accounts',
          'Many users authenticating from one odd source with MFA satisfied and no password hit',
          'Unexpected FIDO2 and TOTP security methods newly registered on executive profiles',
          'Recurring 53003 Conditional Access blocks stopping non-interactive app principals',
        ],
        answer: 1,
        explain: 'Forged SAML assertions carry valid private-key signatures and attacker-chosen claims, including MFA satisfaction. The cluster shape — many federated identities, one foreign source, MFA claim present, zero credential events — flags forgery.',
        hint: 'What did the forger write into the assertion?',
      },
      {
        q: 'Which on-prem evidence corroborates the certificate-theft step of Golden SAML?',
        options: [
          'Certificate-export processes (certutil/DPAPI) and key-store access on AD FS servers',
          'Microsoft Entra ID audit logs recording newly created multi-tenant app registrations',
          'Clustered Kerberos smart-card logon failures logged against Tier-0 domain controllers',
          'An unexpected interactive desktop sign-in performed by the Entra Connect sync account',
        ],
        answer: 0,
        explain: 'Golden SAML starts on-premises by exporting the AD FS token-signing private key. Correlate endpoint/server telemetry for key-export commands, DPAPI access, and AD FS key-store reads with cloud assertion replays.',
        hint: 'What must the attacker export before forging anything?',
      },
      {
        q: 'Which audit events belong in the same alarm tier as AWS trail tampering?',
        options: [
          'Routine helpdesk password resets and standard security-group membership additions',
          'Intermittent failed interactive login attempts logged on the Entra Connect server',
          'New federated domains and federation trust-policy edits moving the IdP boundary',
          'Bulk Microsoft 365 license reassignments executed across external guest accounts',
        ],
        answer: 2,
        explain: 'Adding federated domains or modifying federation trust repoints cloud authentication to a different identity provider — a rare, high-blast-radius trust-boundary shift that always merits immediate paging.',
        hint: 'Which events literally move the trust boundary of a domain?',
      },
      {
        q: 'In Golden SAML containment, why does the token-signing certificate roll come before password resets?',
        options: [
          'Automated certificate rollover executes substantially faster than bulk password resets',
          'Microsoft Entra ID blocks bulk password resets whenever the signing cert is untrusted',
          'Rolling the AD FS signing certificate automatically rotates the sync account secret',
          'Forged assertions survive password resets, so rolling the cert breaks the trust chain',
        ],
        answer: 3,
        explain: 'Because forged SAML tokens are validated purely by signature trust rather than user passwords, password resets cannot stop them. Roll the token-signing certificate (twice, cleanly) and revoke sessions before user-level cleanup.',
        hint: 'What does a valid signature prove to the cloud IdP regardless of passwords?',
      },
    ],
  },
]

/** Module assessments (rewinds) — 5 questions per module. */
export const CLOUD_REWIND_QUIZZES: QuizBankEntry[] = [
  {
    id: 'cloud401-m1',
    questions: [
      {
        q: 'In the three-plane model, where does "which principal read this S3 object" get answered — assuming data events are enabled?',
        options: [
          'Identity plane sign-in logs alone, mapping user tokens directly to S3 object ARNs',
          'Data plane logs for object access, enriched with principal context from identity logs',
          'Control-plane management trails summarizing IAM policy edits and bucket creation calls',
          'Edge WAF request logs capturing inbound HTTP verbs before requests reach AWS storage',
        ],
        answer: 1,
        explain: 'Object reads belong to the data plane; attributing the session behind the caller pulls from the identity plane. Complete cloud investigations correlate all three planes together.',
        hint: 'Which plane records the object read, and which names the human?',
      },
      {
        q: 'Which grouping query best separates password spraying from brute force?',
        options: [
          'Count distinct targeted usernames grouped by source ASN across the analysis window',
          'Aggregate total sign-in failure counts grouped by target username per rolling hour',
          'Count successful interactive sign-ins originating exclusively from cloud hosting ASNs',
          'Aggregate total 500121 MFA-failure counts grouped by impacted user principal name',
        ],
        answer: 0,
        explain: 'Spraying hits many usernames from few sources; brute force hammers one username from one or more sources. Counting distinct target usernames per source ASN separates them in a single KQL or SPL query.',
        hint: 'What dimension flips between the two attack shapes?',
      },
      {
        q: 'A success sign-in follows a spray burst. What single follow-up check upgrades it to an incident?',
        options: [
          'Checking whether the targeted account currently maintains an active MFA enrollment',
          'Checking whether the originating ASN belongs to a residential ISP or VPS provider',
          'Inspecting immediate post-login actions, especially control-plane persistence events',
          'Confirming whether the successful authentication used interactive or refresh flows',
        ],
        answer: 2,
        explain: 'The first few actions after a spray success settle severity: MFA method enrollment, new app secrets, or OAuth consent grants immediately elevate a suspicious login into a confirmed incident.',
        hint: 'The lesson reads the first five actions after any success.',
      },
      {
        q: 'An incident started 120 days ago in a tenant with default logging. Why is provider retention a scoping risk?',
        options: [
          'SaaS platforms prohibit administrators from extending audit retention past defaults',
          'Native cloud audit logs remain legally inadmissible until moved to immutable buckets',
          'Default retention clocks automatically reset whenever tenant admins edit CA policies',
          'Short 30–90 day defaults expire mid-case unless logs export to SOC-controlled storage',
        ],
        answer: 3,
        explain: 'Unexported cloud logs vanish when short provider retention expires, slicing off the start of long-dwell intrusions. Export early to immutable storage the SOC owns and retains per IR requirements.',
        hint: 'Who owns the evidence window after export — you or the provider?',
      },
      {
        q: 'Which cloud telemetry record represents a control-plane event rather than identity or data-plane?',
        options: [
          'A silent non-interactive refresh-token renewal executed by a cached browser client',
          'A new client secret created on an enterprise app registration via Microsoft Graph',
          'An S3 GetObject download retrieving customer invoices from a private storage bucket',
          'An interactive user sign-in originating from a previously unseen country and ASN',
        ],
        answer: 1,
        explain: 'Adding a credential to an app registration modifies tenant configuration via API — that is a control-plane audit event. Token renewals and sign-ins belong to the identity plane; object downloads are data plane.',
        hint: 'Which action changes tenant configuration?',
      },
    ],
  },
  {
    id: 'cloud401-m2',
    questions: [
      {
        q: 'A finance user consented to an unverified app requesting Mail.ReadWrite and Files.ReadWrite.All. What makes the scope set itself suspicious?',
        options: [
          'The scopes far exceed the claimed invoice-review purpose — classic over-permissioning',
          'All requested scopes are delegated, which multi-tenant apps cannot validly request',
          'Mail.ReadWrite is a retired Graph scope no longer accepted by Entra ID endpoints',
          'The consenting user lacked Global Admin rights, making delegated consent impossible',
        ],
        answer: 0,
        explain: 'Evaluate scope proportionality first: an invoice-review tool has no business holding read-write access across all mail and files. Excess privilege beyond stated function is an immediate consent red flag.',
        hint: 'Compare requested privilege to the app\'s claimed function.',
      },
      {
        q: 'What is the correct containment order after confirming an illicit consent grant?',
        options: [
          'Reset the user password first and close, since resetting deletes granted app tokens',
          'Remove the global app registration object immediately, then notify the affected user',
          'Disable the service principal, revoke the grant, revoke tokens, then reset passwords',
          'Turn off user-consent settings tenant-wide and wait for active sessions to time out',
        ],
        answer: 2,
        explain: 'Disable the service principal and revoke the grant to stop new access, then revoke the user\'s refresh tokens so already-minted tokens cannot continue operating, followed by credential resets as defense-in-depth.',
        hint: 'What is still in the attacker\'s memory the moment you revoke?',
      },
      {
        q: 'A user reports entering an 8-character code on a Microsoft page. Which sign-in pattern indicates device-code phishing?',
        options: [
          'A dense 50126 invalid-password burst targeting one mailbox from a single cloud ASN',
          'A routine non-interactive refresh-token renewal arriving from the employee home ISP',
          'A 53003 Conditional Access block denying access from a first-party Microsoft client',
          'An interactive login for the target app from attacker infrastructure after code entry',
        ],
        answer: 3,
        explain: 'Device-code phishing decouples authentication from token delivery: the victim enters the code on their browser, and Entra ID issues the session tokens directly to the attacker\'s client polling from attacker infrastructure.',
        hint: 'Whose session receives the token when the victim types the code?',
      },
      {
        q: 'The same session renews daily and this morning appears from a different hosting ASN. What is this and what does it warrant?',
        options: [
          'Routine ISP address rotation on a traveling laptop requiring no analyst escalation',
          'Token replay from new infrastructure — revoke sessions and hunt BEC persistence now',
          'A benign Conditional Access report-only evaluation glitch across regional nodes',
          'A scheduled non-interactive service principal rotating its client certificate token',
        ],
        answer: 1,
        explain: 'ASN discontinuity within the same session family signals a hijacked session cookie or refresh token. Revoke the session immediately and check immediately for mailbox rules, OAuth grants, or newly enrolled MFA methods.',
        hint: 'One session family, two infrastructures — what moved?',
      },
      {
        q: 'Why are app-registration credentials treated like service accounts?',
        options: [
          'They survive user departures, password resets, and MFA resets as durable API access',
          'They inherit identical interactive complexity and lockout policies as user accounts',
          'They consume paid Entra ID P2 user seats identical to standard interactive employees',
          'They operate outside Microsoft Graph and cannot be enumerated in directory audits',
        ],
        answer: 0,
        explain: 'Client secrets and certificates on app registrations grant durable non-interactive access that ignores user password resets, MFA re-enrollment, and offboarding. Audit and rotate them like privileged service accounts.',
        hint: 'What identity-hygiene actions do app credentials simply ignore?',
      },
    ],
  },
  {
    id: 'cloud401-m3',
    questions: [
      {
        q: 'Which artifact gives legal the precise "what was read" list in a mailbox compromise?',
        options: [
          'The recoverable deleted-items folder snapshot exported via eDiscovery after triage',
          'The distinct UAL ClientIP list extracted across all Exchange Online access records',
          'MailItemsAccessed InternetMessageIds correlated against tenant message inventory',
          'The tenant transport-rule audit log summarizing mail-flow edits over thirty days',
        ],
        answer: 2,
        explain: 'MailItemsAccessed batches InternetMessageIds accessed across protocols, giving legal and compliance teams an exact message-level exposure list rather than guesswork.',
        hint: 'Which field inside which operation?',
      },
      {
        q: 'A delegate was added to an executive mailbox. What is the fastest discriminator between admin tooling and attacker persistence?',
        options: [
          'Verifying whether the added delegate belongs to the finance or legal department',
          'Reviewing whether the delegate modification occurred during normal business hours',
          'Confirming whether the newly added delegate account has hardware MFA configured',
          'Checking owner intent directly with the executive or assistant about the change',
        ],
        answer: 3,
        explain: 'Legitimate assistants and ticketing tools create delegates and inbox rules regularly. Direct verification with the mailbox owner resolves intent faster than circumstantial metadata alone.',
        hint: 'Every persistence move has a lookalike — what resolves them?',
      },
      {
        q: 'Why is CreateLoginProfile on an API-only IAM user near-certain compromise?',
        options: [
          'AWS deprecated IAM console passwords globally in favor of federated IAM Identity',
          'An API-only workload identity should never hold interactive console login access',
          'CreateLoginProfile records fire exclusively when invoked by the AWS root account',
          'CreateLoginProfile automatically executes whenever a user calls CreateAccessKey',
        ],
        answer: 1,
        explain: 'Attaching interactive console credentials to a non-human API-only IAM user creates unexpected persistence with no legitimate operational justification. Pair monitoring with CreateAccessKey invoked for another user.',
        hint: 'What should an API-only principal never have?',
      },
      {
        q: 'GuardDuty flags InstanceCredentialExfiltration. What does that finding literally mean?',
        options: [
          'Temporary EC2 role credentials were replayed from IPs outside EC2 address space',
          'An unauthorized IAM principal terminated a running production EC2 compute host',
          'Instance Metadata Service v2 hop limits were lowered by a host automation script',
          'An encrypted production AMI snapshot was copied across an unapproved AWS region',
        ],
        answer: 0,
        explain: 'IAM instance-profile credentials obtained via IMDS belong on that EC2 instance. Observing API calls signed by those credentials from external IP space indicates leaked workload credentials being replayed elsewhere.',
        hint: 'Where should those credentials originate from — and where were they used?',
      },
      {
        q: 'What survives an attacker\'s StopLogging attempt in AWS?',
        options: [
          'Nothing survives, because StopLogging retroactively clears prior trail log files',
          'Only active Amazon GuardDuty findings remain preserved inside the security console',
          'The StopLogging event itself, plus org trails, multi-region trails, and access logs',
          'A synthetic CloudTrail tombstone event appended automatically once trails restart',
        ],
        answer: 2,
        explain: 'StopLogging is itself logged as a management event right before logging pauses, and immutable organization trails, log-file validation digests, and S3 server-access logs typically remain intact.',
        hint: 'What was already written to the trail before the call landed?',
      },
    ],
  },
  {
    id: 'cloud401-m4',
    questions: [
      {
        q: 'In the public-bucket case, why were the polite researcher and the bulk reader kept separate in the record?',
        options: [
          'The researcher operated under a bilateral disclosure NDA covering read telemetry',
          'The researcher browsed interactively whereas the bulk reader used an SDK client',
          'Corporate legal policy mandates separate ticket numbers per unique external ASN',
          'They represent distinct events, so merging them corrupts scope and loss reporting',
        ],
        answer: 3,
        explain: 'Treating the responsible discloser and the bulk exfiltrator as separate access stories prevents misattributing bulk loss to the reporter and keeps legal notification scopes accurate.',
        hint: 'Who actually exfiltrated — and who reported the condition?',
      },
      {
        q: 'Which statement about anonymous reads and data events is correct?',
        options: [
          'Data events guarantee complete anonymous GET coverage with full HTTP user-agents',
          'Server-access logs cover anonymous reads even when opt-in data events leave gaps',
          'Both CloudTrail data events and S3 server-access logs mirror identical HTTP fields',
          'AWS silently drops anonymous read traffic from every S3 and CloudTrail log stream',
        ],
        answer: 1,
        explain: 'S3 server-access logs capture anonymous HTTP-level requests including User-Agent and bytes sent, whereas CloudTrail data events are opt-in and can leave gaps around disabled selectors, unlogged denials, or missing HTTP metadata.',
        hint: 'Which log did the 4-hour bulk read appear in?',
      },
      {
        q: 'What identity-plane cluster shape suggests Golden SAML rather than AiTM?',
        options: [
          'Many federated users from one source with MFA satisfied and no password events',
          'Individual per-victim phishing proxies producing isolated single-user sessions',
          'Dense 50126 invalid-password bursts immediately preceding successful sign-ins',
          'Fresh TOTP authenticators enrolled individually across targeted user accounts',
        ],
        answer: 0,
        explain: 'A single stolen token-signing certificate lets an attacker forge valid assertions for any federated user from shared infrastructure with no password events. AiTM relays occur per victim; sprays produce password errors.',
        hint: 'How many certificates does the forger need — and how many users can that mint?',
      },
      {
        q: 'Why must Golden SAML containment roll the signing certificate?',
        options: [
          'Rotating the signing cert forces every federated user to re-enroll MFA tokens',
          'Golden SAML attacks corrupt the certificate chain and trigger premature expiry',
          'Rolling breaks signature trust, invalidating forged assertions passwords cannot stop',
          'Certificate rotation automatically resets the Entra Connect sync account secret',
        ],
        answer: 2,
        explain: 'Because Entra ID trusts any SAML assertion carrying a valid signature, user password resets leave the forgery pathway wide open. Roll the token-signing certificate and revoke active sessions before user cleanup.',
        hint: 'What makes a forged assertion valid to Entra ID?',
      },
      {
        q: 'Which hardening choice restores leak-credential detection signals in a hybrid estate?',
        options: [
          'Retaining strict AD FS federation-only authentication across all user domains',
          'Disabling the Microsoft Entra Connect synchronization account across all tenants',
          'Allowing legacy basic authentication protocols solely for break-glass accounts',
          'Adopting Password Hash Sync with smart lockout so Entra ID inspects sign-ins',
        ],
        answer: 3,
        explain: 'Moving to Password Hash Sync (PHS) lets Entra ID evaluate leaked-credential risk, smart lockout, and Identity Protection detections that on-prem federation alone hides from the cloud identity plane.',
        hint: 'Which bridge lets the cloud see password-level signals?',
      },
    ],
  },
]
