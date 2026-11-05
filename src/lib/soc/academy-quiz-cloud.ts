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
          'SaaS vendors block endpoint agents from installing',
          'In SaaS there is no host you control — identity and audit logs are the investigation surface',
          'Endpoints cannot log SaaS activity because it is encrypted end to end',
          'The downloads happen in a browser, which never leaves process evidence',
        ],
        answer: 1,
        explain: 'In SaaS the shared responsibility model leaves you owning data, identities and configuration — there is no OS or agent to interrogate. The provider audit log plus the identity plane are the records that answer who did what.',
        hint: 'Re-read the shared responsibility section — which planes do you actually control in SaaS?',
      },
      {
        q: 'Which log family answers "who changed this tenant configuration" in a cloud estate?',
        options: [
          'The data-plane access logs of the affected resource',
          'The identity and control-plane audit logs — directory and API change records',
          'The WAF and CDN request logs',
          'Endpoint process trees from the admin workstation',
        ],
        answer: 1,
        explain: 'Control-plane audit logs (Entra ID audit, M365 UAL, CloudTrail management events) record API calls that create or change resources. Data-plane logs show content access; WAF logs show web requests — neither names the configuration change.',
        hint: 'The three-plane model: which plane do configuration changes live on?',
      },
      {
        q: 'An investigator only ingests interactive sign-in logs. Which attacker path does this blind them to?',
        options: [
          'Password spraying across many accounts',
          'Token replay via non-interactive refresh flows that never type credentials',
          'MFA fatigue push bombing',
          'Legacy authentication protocol attempts',
        ],
        answer: 1,
        explain: 'Non-interactive sign-ins use cached and refresh tokens silently — exactly how a stolen token continues a session without any password event. The lesson calls this the side gate the attacker uses while you watch the doorbell.',
        hint: 'Which sign-in record type never involves typing a password at all?',
      },
      {
        q: 'Why should cloud control-plane and identity logs be exported to storage the SOC controls?',
        options: [
          'Provider consoles charge per query after a free tier',
          'Provider retention (often 30–90 days) bounds how far back you can investigate',
          'Exported logs are admissible in court; console logs are not',
          'The provider deletes logs whenever an admin requests it',
        ],
        answer: 1,
        explain: 'Provider retention windows are short and outside your control — investigations routinely outlive them. Exporting early means the evidence window is yours, which the lesson calls owning versus renting your evidence.',
        hint: 'What happens to an investigation that needs day-120 evidence on a 30-day default retention?',
      },
      {
        q: 'In a cloud estate, which unit of investigation replaces the host as the primary anchor?',
        options: [
          'The network segment',
          'The identity — because API access from anywhere looks identical to legitimate admin work',
          'The VPC or virtual network',
          'The container image',
        ],
        answer: 1,
        explain: 'Cloud attackers use legitimate APIs with stolen identities; there is no "connection" or host artifact to anchor on. Behavioral signals cluster around identities — sign-in risk, privilege changes, first-seen principals.',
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
          'Brute force — one account, many passwords',
          'Password spraying — few passwords across many users',
          'A misconfigured service retrying expired credentials',
          'Smart lockout triggered by Microsoft risk engines',
        ],
        answer: 1,
        explain: 'Spray = many usernames × few passwords × one source; brute force = one username × many passwords. Counting distinct target users per source ASN is the grouping that separates the two.',
        hint: 'Group by source ASN and count distinct target usernames.',
      },
      {
        q: 'Error code 500121 on an Entra sign-in means the user denied the MFA prompt. Why is this high-value evidence?',
        options: [
          'It proves the account password is compromised',
          'A live human rejecting a push they did not expect is the signature of MFA fatigue in progress',
          'It indicates the conditional access policy is misconfigured',
          'It only fires for service accounts and is normally ignorable',
        ],
        answer: 1,
        explain: 'The MFA-fatigue pattern is: valid password (no 50126), repeated pushes, 500121 denials in a burst, then a success. A denial is a live human saying "not me" — treat it with the surrounding sequence.',
        hint: 'Re-read the error-code table: which code is a human refusing the push?',
      },
      {
        q: 'A sign-in record shows MFA was satisfied via TOTP. What does this prove?',
        options: [
          'The enrolled human performed the sign-in',
          'Only that a TOTP code was valid — the attacker may have self-enrolled their own authenticator the evening before',
          'The conditional access policies evaluated the device as compliant',
          'The session cannot be an AiTM relay',
        ],
        answer: 1,
        explain: 'MFA success proves a factor passed, not who holds it. The worked case pivoted on the enrollment timestamp — attacker-enrolled MFA the night before, then a clean TOTP success. AiTM relays likewise satisfy real MFA.',
        hint: 'Check the enrollment date and source in the worked investigation.',
      },
      {
        q: 'After containing a compromised identity, which ordering is correct?',
        options: [
          'Reset the password first, then revoke sessions, then remove persistence',
          'Revoke sessions and refresh tokens first, then reset credentials, then strip attacker-added MFA methods and OAuth grants',
          'Disable the account last so logs keep flowing during investigation',
          'Delete the mailbox rules first, then revoke sessions',
        ],
        answer: 1,
        explain: 'Tokens are the attacker\'s live asset — revoke them first or everything else gets re-minted. Password resets alone invalidate nothing for a cookie thief. Persistence (MFA methods, app secrets) must be removed or they return.',
        hint: 'The lesson\'s containment order: what re-mints everything else if left alive?',
      },
      {
        q: 'Which combination most strongly indicates a spray success became an incident?',
        options: [
          'The success sign-in came from the corporate VPN range',
          'Failure burst from a hosting ASN, then a success, then control-plane persistence actions within minutes',
          'The user had a helpdesk ticket about a lockout the same morning',
          'The success was non-interactive with no MFA prompt',
        ],
        answer: 1,
        explain: 'The lesson\'s decision point: control-plane actions (new app secrets, grants, MFA enrollment) within minutes of a spray success. A success alone may be noise; success plus minted persistence is an incident.',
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
          'Tokens are harder for EDR to detect on disk',
          'Tokens bypass MFA and ride legitimate API traffic — no sign-in anomaly is generated',
          'Tokens cannot be revoked once issued',
          'OAuth only works from trusted devices',
        ],
        answer: 1,
        explain: 'The consent flow grants access without a password or an MFA prompt; subsequent API calls look like legitimate app traffic. That is why the consent event, not a sign-in anomaly, is the detection surface.',
        hint: 'Re-read the opening: what do tokens skip entirely?',
      },
      {
        q: 'Which permission combination in an illicit consent grant signals tenant-admin-level risk?',
        options: [
          'Delegated Mail.Read on a verified first-party app',
          'App-only Directory permissions such as RoleManagement.ReadWrite.Directory',
          'Delegated User.Read.BasicProfile on any app',
          'Offline_access alone',
        ],
        answer: 1,
        explain: 'Application (app-only) Directory permissions act tenant-wide as the app itself — the lesson calls that family a tenant-admin key. Delegated read scopes on verified apps are far lower risk.',
        hint: 'Which scope family acts as the app itself across the whole tenant?',
      },
      {
        q: 'How should an analyst verify an app behind a consent event?',
        options: [
          'Match the display name and logo against known products',
          'Check the service principal object id and verified-publisher status — branding is attacker-decorated',
          'Trust apps listed in the tenant gallery automatically',
          'Check whether the app has a privacy policy URL',
        ],
        answer: 1,
        explain: 'Lookalike branding is trivial; the service principal object id and verified publisher are the only identity that matters. The worked case verified consent by object id and publisher status.',
        hint: 'What did the worked case say about display names and logos?',
      },
      {
        q: 'You revoke a malicious OAuth grant. Why is containment not complete?',
        options: [
          'The app re-consents itself automatically within 24 hours',
          'Access and refresh tokens already issued keep working until expiry — revoke the user\'s tokens too',
          'Consent removal takes 30 days to propagate',
          'Revoking consent deletes the audit evidence',
        ],
        answer: 1,
        explain: 'Consent removal stops future grants, but tokens already in the attacker\'s memory work until expiry. The lesson\'s containment order: disable the service principal, revoke the grant, revoke the user\'s refresh tokens, then reset.',
        hint: 'What survives consent removal until its natural expiry?',
      },
      {
        q: 'Which audit pattern indicates app registrations are being used as attacker persistence?',
        options: [
          'A service principal authenticating with a certificate nightly',
          'New credentials added to an existing high-privilege app registration, or new service principals granted privileged roles',
          'An app registration created during a documented deployment window',
          'Consent granted to the Microsoft Graph first-party app',
        ],
        answer: 1,
        explain: 'New secrets on existing trusted registrations and new privileged service principals are the quiet persistence moves — they survive password resets and MFA re-enrollment. Documented deployments and first-party apps have owner stories.',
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
          'It rate-limits the number of pushes an attacker can send',
          'The user must type a number from the screen, so blind tap-approvals stop working',
          'It switches authentication to FIDO2 keys automatically',
          'It blocks sign-ins from unfamiliar ASNs',
        ],
        answer: 1,
        explain: 'Fatigue works by making approval reflexive; number matching forces the user to read and enter the displayed number, breaking the blind-tap reflex. The lesson notes push MFA remains a speed bump, not a wall.',
        hint: 'What must the user do differently when number matching is on?',
      },
      {
        q: 'How does an AiTM relay defeat password plus MFA?',
        options: [
          'It cracks the MFA seed offline after capturing the password',
          'It relays the real login — a real human completes real MFA — and steals the resulting session cookie',
          'It exploits a vulnerability in the identity provider\'s MFA implementation',
          'It replays the TOTP code within its validity window from another device',
        ],
        answer: 1,
        explain: 'Nothing is broken cryptographically: the victim authenticates into the real page through the proxy, and the proxy keeps the session cookie. The authentication record looks spotless — the tells move to session continuation.',
        hint: 'The lesson\'s phrase: relaying the session, not breaking it.',
      },
      {
        q: 'Which telemetry pattern best indicates a hijacked session in use?',
        options: [
          'A 50126 failure burst from the same account',
          'The same session family renewing from a different ASN/geo with impossible travel timing',
          'A 53003 conditional-access block on the account',
          'A password change event on the identity',
        ],
        answer: 1,
        explain: 'Session continuity analytics read ASN/geo/client discontinuity on the same session — the worked case pivoted on token re-presentation from a second attacker host 72 hours later. Authentication failure patterns are absent in AiTM by design.',
        hint: 'The worked case: what appeared 72 hours after the clean sign-in?',
      },
      {
        q: 'Infostealer cookie theft differs from AiTM relay mainly in that stolen cookies…',
        options: [
          'Cannot be used to bypass MFA',
          'Often resurface days or weeks later from markets, adding a lag between infection and replay',
          'Only work on the originally infected device',
          'Expire within minutes of theft',
        ],
        answer: 1,
        explain: 'Infostealer cookies are sold and resurface later — the replay sign-in may be far from the original infection, and endpoint EDR history can still show the stealer. AiTM sessions are used live by the phishing operator.',
        hint: 'Where do infostealer cookies go between theft and use?',
      },
      {
        q: 'An analyst resets a compromised user\'s password but does not revoke sessions. What happened to the AiTM-stolen cookie?',
        options: [
          'It was invalidated by the password change',
          'It remains valid until its lifetime ends — password changes do not revoke existing sessions or tokens',
          'It becomes a refresh token that Microsoft rotates',
          'It triggers a risk detection automatically',
        ],
        answer: 1,
        explain: 'The lesson\'s containment ordering exists for exactly this: revoke sessions and refresh tokens first, then reset credentials. A password reset alone invalidates nothing for a cookie thief.',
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
          'MessageBind — it fires on every preview render',
          'MailItemsAccessed — it batches accessed InternetMessageIds across protocols',
          'MailboxLogin — it lists every authentication',
          'New-TransportRule — it captures mail-flow changes',
        ],
        answer: 1,
        explain: 'MailItemsAccessed records message access by any protocol and batches InternetMessageIds, giving a precise read list for legal and notification. MessageBind was retired and only fired on preview rendering.',
        hint: 'Which operation gives you the exact message list?',
      },
      {
        q: 'An inbox rule moves messages containing "payment" or "wire" to the RSS Feeds folder and marks them read. What is this?',
        options: [
          'Outlook junk-filter tuning by the mailbox owner',
          'The textbook BEC hiding rule — attacker persistence suppressing security- and finance-relevant mail',
          'A compliance policy auto-archiving sensitive terms',
          'A transport rule created by the mail admin',
        ],
        answer: 1,
        explain: 'Moving security/finance keywords to hidden folders (RSS Feeds, Conversation History) with MarkAsRead is the canonical BEC persistence tell. Discriminator from benign rules: owner intent — interview the user.',
        hint: 'Re-read the persistence set — which folders are the textbook hiding spots?',
      },
      {
        q: 'Why should UAL ClientIP not be trusted for attribution?',
        options: [
          'The UAL truncates IP addresses to 15 characters',
          'The field may contain the service\'s own infrastructure IP or be empty — correlate with Entra sign-in sessions instead',
          'ClientIP is only populated for interactive sign-ins',
          'It is hashed for privacy and unrecoverable',
        ],
        answer: 1,
        explain: 'UAL ClientIP is notoriously unreliable — it can show a datacenter IP of the service itself. The lesson: lean on session correlation with Entra sign-in records, not UAL IPs.',
        hint: 'What does the field sometimes contain that is not the actor at all?',
      },
      {
        q: 'In the BEC playbook, what is the correct containment relationship between cleanup and session revocation?',
        options: [
          'Delete rules and forwards first, then revoke sessions',
          'Revoke sessions and tokens first — an active session re-creates deleted rules within minutes',
          'Order does not matter as long as both happen the same day',
          'Change the mailbox license, which disables all sessions',
        ],
        answer: 1,
        explain: 'The revoke-first ordering from cloud-04 carries into BEC: deleting the hiding rule while the attacker\'s session lives means the rule is back before the ticket closes.',
        hint: 'What does an active attacker session do to deleted persistence?',
      },
      {
        q: 'The strike email in a BEC case quoted the vendor thread correctly and arrived from the CFO\'s real identity. What does this establish?',
        options: [
          'The CFO sent it and is covering with a false denial',
          'The attacker had read access to the thread — compromise plus thread-riding, not display-name spoofing',
          'A transport rule injected the reply into the thread',
          'The vendor colluded with an insider',
        ],
        answer: 1,
        explain: 'Correct quoting plus the real identity means the attacker was inside the mailbox reading the thread — the identity timeline (AiTM-pattern sign-in) and MailItemsAccessed scope corroborate. Spoofing cannot quote internal context.',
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
          'The AWS region the call executed in',
          'The session name — usually the human or workload that assumed the role, which is the attribution anchor',
          'The API call\'s error code',
          'The version of the role trust policy',
        ],
        answer: 1,
        explain: 'AssumedRole sessions read as arn → assumed-role/RoleName/SessionName. The session name is the principal attribution — which is why session-naming discipline is a security control.',
        hint: 'The lesson calls this field the reason role naming discipline matters.',
      },
      {
        q: 'Which pair of API calls is the near-certain compromise signal the lesson highlights?',
        options: [
          'ListBuckets followed by GetBucketPolicy',
          'CreateAccessKey on a user other than the caller, or CreateLoginProfile on an API-only user',
          'AssumeRole into a read-only role',
          'PutBucketPolicy on a marketing assets bucket',
        ],
        answer: 1,
        explain: 'Creating credentials for someone else, or console access on an API-only principal, are persistence moves with almost no legitimate story. They anchor the intrusion pattern in the worked case.',
        hint: 'Which two events mint credentials for identities other than the caller?',
      },
      {
        q: 'Why can S3 GetObject activity be invisible in your CloudTrail investigations?',
        options: [
          'GetObject calls are encrypted and unlogged',
          'Data events (S3 object-level APIs) are opt-in and volume-priced — management events alone do not cover them',
          'S3 logs only to the bucket owner\'s account',
          'GetObject only appears in GuardDuty, never CloudTrail',
        ],
        answer: 1,
        explain: 'Management events log control-plane APIs by default; data events — GetObject/PutObject — must be enabled. The worked case recovered object detail from bucket server-access logs and stated the coverage gap honestly.',
        hint: 'Management events versus data events — which is default?',
      },
      {
        q: 'What is the right way to treat a GuardDuty finding in an investigation?',
        options: [
          'Act on the finding title — the service has already triaged it',
          'Open the underlying CloudTrail events, name the principal and API sequence, and write your own verdict',
          'Wait for three corroborating findings before responding',
          'Escalate directly to law enforcement with the finding id',
        ],
        answer: 1,
        explain: 'Findings are leads with a confidence label — packaging, not evidence. The lesson: finding → evidence → disposition, the same translation as alert triage everywhere.',
        hint: 'Findings are to evidence as alerts are to…?',
      },
      {
        q: 'Which set should be alerted on fleet-wide as unambiguous anti-forensics?',
        options: [
          'CreateRole, AttachRolePolicy, ListAccessKeys',
          'StopLogging, DeleteTrail, UpdateTrail on the audit trails themselves',
          'GetBucketPolicy, ListObjects, HeadBucket',
          'RunInstances, TerminateInstances, DescribeInstances',
        ],
        answer: 1,
        explain: 'Trail tampering is short, stable and always worth paging on — and the attempt itself is a logged management event. The worked case explicitly checked and cleared this set.',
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
          'Fix only — a public bucket with no complaints proves no access',
          'Block the exposure immediately and run the access-log story in parallel — remediation and investigation are concurrent',
          'Investigate fully before touching the policy so the condition is preserved as evidence',
          'Report to legal and wait for written authorization to remediate',
        ],
        answer: 1,
        explain: 'Exposure is a condition, exfiltration an event. Remediate the condition now; the access logs answer the loss question in parallel — and logs get copied to evidence storage first.',
        hint: 'The worked case ran two workstreams. What were they?',
      },
      {
        q: 'Which access-log shape indicates targeted exfiltration rather than crawler noise?',
        options: [
          'Massive anonymous GET sweeps with common crawler user-agents',
          'LIST followed by complete sequential fetches of a key set from a datacenter ASN with a non-browser client',
          'HEAD requests on the bucket root only',
          'Intermittent single-object GETs matching marketing campaign launches',
        ],
        answer: 1,
        explain: 'The lesson\'s discriminator: enumerate-then-fetch completeness, datacenter source, non-browser client — exfiltration-shaped. Crawler sweeps hit everything indiscriminately.',
        hint: 'Shape matters: what does enumerate-then-fetch-everything look like?',
      },
      {
        q: 'Why can anonymous bulk reads of a public bucket be invisible in CloudTrail data events?',
        options: [
          'Anonymous requests are excluded from typical data-event records — bucket server-access logs capture them',
          'Anonymous reads only log when the bucket policy allows logging',
          'S3 never logs anonymous access at all',
          'Data events sample anonymous traffic to control cost',
        ],
        answer: 1,
        explain: 'The telemetry pair has a gap: data events give principal-rich records but typically exclude anonymous requests; server-access logs cover them. "No data events" is not "no access".',
        hint: 'Which of the two log sources sees the anonymous reader?',
      },
      {
        q: 'In shadow-IT triage, what evidence settles "exposure" versus "low risk" for a discovered SaaS tenant?',
        options: [
          'The vendor\'s website claims of SOC 2 compliance',
          'What data lives there, who can reach it (SSO-enforced or local passwords), and what logs exist if it leaves',
          'The number of employees with accounts',
          'Whether the tenant appears in the OAuth grant inventory',
        ],
        answer: 1,
        explain: 'The exposure question is identical to buckets: data sensitivity, authentication strength, and log availability. Discovery telemetry scores tenants; vendor marketing does not.',
        hint: 'Same three questions as the bucket case, applied to SaaS.',
      },
      {
        q: 'The remediation ticket for a public bucket is done when…',
        options: [
          'Block Public Access is enabled on the bucket',
          'The condition is fixed, the access-log analysis answers the loss question, root cause is fixed, and the detection for the next misconfiguration exists',
          'The bucket policy is updated and the requester is thanked',
          'Legal signs off on the exposure window',
        ],
        answer: 1,
        explain: 'The lesson\'s closing: remediation includes the loss answer, the IaC root-cause fix and the shipped detection — closing at "bucket blocked" leaves the next case unguarded.',
        hint: 'Re-read the four deliverables of the worked case.',
      },
    ],
  },
  {
    id: 'cloud-08',
    questions: [
      {
        q: 'Why is the AD Connect sync account effectively a tier-0 asset?',
        options: [
          'It holds a plaintext copy of every user password',
          'It bridges both directories — controlling it means controlling identity in the cloud and feeding hashes into Entra ID',
          'It is the only account with MFA enrolled',
          'It stores the federation token-signing certificate',
        ],
        answer: 1,
        explain: 'The sync account can change cloud passwords of synced users and is the conduit for PHS. The lesson\'s hardening: no interactive logons, dedicated monitoring, tier-0 controls.',
        hint: 'What two capabilities make the bridge worth guarding?',
      },
      {
        q: 'What is the identity-plane signature of a Golden SAML incident?',
        options: [
          '50126 failure bursts across federated domains',
          'Sign-ins where MFA appears satisfied via the provider, from infrastructure the identities never use, often many users one source, with no password events',
          'New MFA methods enrolled on executive accounts',
          '53003 conditional-access blocks on service principals',
        ],
        answer: 1,
        explain: 'Forged assertions carry valid signatures and attacker-chosen claims — including MFA. The cluster shape (many identities, one source, MFA-satisfied, no credential events) is the tell.',
        hint: 'What did the forger write into the assertion?',
      },
      {
        q: 'Which on-prem evidence corroborates the certificate-theft step of Golden SAML?',
        options: [
          'The Entra ID audit log showing new app registrations',
          'A certificate-export process tree (e.g. certutil/DPAPI) on the federation servers plus access to the token-signing key store',
          'Smart-card logon failures on the domain controllers',
          'The sync account signing in interactively',
        ],
        answer: 1,
        explain: 'The forgery starts with exporting the ADFS token-signing private key — endpoint/ADFS telemetry shows the export process and key-store access. The worked case correlated exactly this.',
        hint: 'What must the attacker export before forging anything?',
      },
      {
        q: 'Which audit events belong in the same alarm tier as AWS trail tampering?',
        options: [
          'User password resets and group membership changes',
          'New federated domains and federation configuration changes — trust-boundary moves',
          'Failed interactive sign-ins on the sync account',
          'License assignment changes for guest users',
        ],
        answer: 1,
        explain: 'Federation changes repoint authentication at a new IdP — a moved trust boundary with rare benign explanations and documented change windows. Low volume, high value, always worth the page.',
        hint: 'Which events literally move the trust boundary of a domain?',
      },
      {
        q: 'In Golden SAML containment, why does the token-signing certificate roll come before password resets?',
        options: [
          'Certificate rollover is faster to execute than resets',
          'Valid-signature forgeries survive password resets — rolling the certificate invalidates the forged assertions themselves',
          'Password resets require the federation certificate to be valid',
          'Rolling the certificate also rotates the sync account credentials',
        ],
        answer: 1,
        explain: 'The forgery is valid-signature — no credential is involved. Trust revocation (cert roll, session revocation) precedes user-level cleanup, or the forgeries keep authenticating.',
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
        options: ['Identity plane only', 'Data plane, with the principal attributed from identity-plane context', 'Control plane audit of management events', 'The WAF layer'],
        answer: 1,
        explain: 'Object access is a data-plane question; the principal identity comes from the identity plane (who held the session). A complete investigation usually needs all three planes working together.',
        hint: 'Which plane records the object read, and which names the human?',
      },
      {
        q: 'Which grouping query best separates password spraying from brute force?',
        options: [
          'Count failures per username per hour',
          'Count distinct target usernames per source ASN over the window',
          'Count successes from hosting ASNs',
          'Count MFA denials per user',
        ],
        answer: 1,
        explain: 'Spray is many usernames from few sources; brute force is the inverse. Distinct-username-per-source counting makes the difference a single query.',
        hint: 'What dimension flips between the two attack shapes?',
      },
      {
        q: 'A success sign-in follows a spray burst. What single follow-up check upgrades it to an incident?',
        options: [
          'Whether the user has MFA enrolled',
          'What the session did next — especially control-plane persistence within minutes',
          'Whether the ASN is residential or hosting',
          'Whether the sign-in was interactive or non-interactive',
        ],
        answer: 1,
        explain: 'The first actions after a success decide everything: MFA self-enrollment, new app secrets, OAuth grants — persistence minting is the incident trigger.',
        hint: 'The lesson reads the first five actions after any success.',
      },
      {
        q: 'Why is provider-side log retention a scoping risk?',
        options: [
          'Retention cannot be configured at all in cloud services',
          'Short default windows (30–90 days) expire mid-investigation unless logs were exported to storage you control',
          'Retention logs are admissible but console logs are not',
          'Retention resets whenever an admin changes configuration',
        ],
        answer: 1,
        explain: 'Investigation windows are bounded by retention you do not control — export early. The orphaned-account case worked against a 30-day window.',
        hint: 'Who owns the evidence window after export — you or the provider?',
      },
      {
        q: 'Which is a control-plane event rather than identity or data-plane?',
        options: [
          'A refresh-token renewal',
          'A new enterprise-app secret created via API',
          'An S3 object download',
          'A sign-in from a new country',
        ],
        answer: 1,
        explain: 'Creating an app credential is an API call that changes tenant configuration — control plane. Token renewal and sign-ins are identity plane; object reads are data plane.',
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
          'The scopes are all delegated, which apps cannot use',
          'The requested privilege is far beyond the claimed invoice-review function — privilege beyond purpose is the consent-red flag',
          'Mail.ReadWrite does not exist as a scope',
          'The user was an admin, so consent is expected',
        ],
        answer: 1,
        explain: 'Scope-proportionality is the review lens: an invoice tool does not need read-write to all mail and files. The worked case called this out before any activity analysis.',
        hint: 'Compare requested privilege to the app\'s claimed function.',
      },
      {
        q: 'What is the correct containment order after confirming an illicit consent grant?',
        options: [
          'Reset the user\'s password and stop — the grant is gone once revoked',
          'Disable the service principal, revoke the grant, revoke the user\'s refresh tokens, then reset credentials as defense-in-depth',
          'Delete the app registration globally, then email the user',
          'Revoke the tenant-wide consent admin setting only',
        ],
        answer: 1,
        explain: 'Principal first, grant second, tokens third — already-issued tokens survive consent removal, so token revocation is part of containment, not optional cleanup.',
        hint: 'What is still in the attacker\'s memory the moment you revoke?',
      },
      {
        q: 'Which sign-in pattern indicates device-code phishing?',
        options: [
          'A 50126 failure burst from one ASN',
          'An interactive sign-in where the client app is the phished resource and the source is the attacker\'s infrastructure, moments after the victim entered a code',
          'A non-interactive renewal from a familiar ASN',
          'A conditional-access block on a first-party app',
        ],
        answer: 1,
        explain: 'In device-code flow the token lands in the attacker\'s session — the sign-in shows the resource\'s client id from attacker infrastructure, timed with the victim\'s code entry.',
        hint: 'Whose session receives the token when the victim types the code?',
      },
      {
        q: 'The same session renews daily and this morning appears from a different hosting ASN. What is this and what does it warrant?',
        options: [
          'Normal roaming — no action',
          'Token re-presentation from new infrastructure — a session-continuity tell warranting immediate revocation and BEC-persistence checks',
          'A conditional-access misconfiguration',
          'A non-interactive service principal renewal',
        ],
        answer: 1,
        explain: 'ASN discontinuity on one session family is the stolen-session tell; the worked case paired it with mailbox rules created 60 seconds later. Revoke tokens, then hunt persistence.',
        hint: 'One session family, two infrastructures — what moved?',
      },
      {
        q: 'Why are app-registration credentials treated like service accounts?',
        options: [
          'They use the same password complexity rules',
          'They survive password resets, MFA re-enrollment and user departures — non-interactive access that outlives identity hygiene',
          'They are billed as users in licensing',
          'They cannot be listed in the audit log',
        ],
        answer: 1,
        explain: 'A secret or certificate on an app registration is durable non-interactive access — exactly why new credentials on existing registrations are quiet persistence worth auditing like service accounts.',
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
          'The user\'s deleted-items folder',
          'MailItemsAccessed InternetMessageIds matched against message inventory',
          'The UAL ClientIP set',
          'The transport-rule audit log',
        ],
        answer: 1,
        explain: 'The InternetMessageId batch in MailItemsAccessed is the exact reading list — the difference between "some mail" and 61 named messages in the worked BEC case.',
        hint: 'Which field inside which operation?',
      },
      {
        q: 'A delegate was added to an executive mailbox. What is the fastest discriminator between admin tooling and attacker persistence?',
        options: [
          'The delegate\'s department',
          'Owner intent — interview the user about the delegate, rule or forward',
          'The time of day it was added',
          'Whether the delegate also has MFA',
        ],
        answer: 1,
        explain: 'Exec assistants legitimately hold delegates; ticketing systems create rules. Every persistence move has a benign lookalike — the interview resolves intent fastest.',
        hint: 'Every persistence move has a lookalike — what resolves them?',
      },
      {
        q: 'Why is CreateLoginProfile on an API-only IAM user near-certain compromise?',
        options: [
          'Console passwords are deprecated in AWS',
          'An API-only principal should never have console access — the call mints a credential for an identity that was never meant to log in',
          'LoginProfile events are only logged for root',
          'It always follows a CreateAccessKey',
        ],
        answer: 1,
        explain: 'The lesson\'s compromise-signal pair: credentials for someone else (CreateAccessKey on another user) and console access where none should exist. Both are persistence with no benign story.',
        hint: 'What should an API-only principal never have?',
      },
      {
        q: 'GuardDuty flags InstanceCredentialExfiltration. What does that finding literally mean?',
        options: [
          'An EC2 instance was terminated by an unknown principal',
          'EC2-instance credentials were used from outside EC2 address space — the workload identity is being replayed elsewhere',
          'The instance metadata service was disabled',
          'An AMI was copied to another region',
        ],
        answer: 1,
        explain: 'Instance credentials should originate from EC2 ranges; usage from elsewhere means exfiltrated workload credentials — the worked case\'s entry point via a leaked CI secret chain.',
        hint: 'Where should those credentials originate from — and where were they used?',
      },
      {
        q: 'What survives an attacker\'s StopLogging attempt in AWS?',
        options: [
          'Nothing — logging stops retroactively',
          'The StopLogging call itself is a logged management event up to that moment, and multi-region/org trails plus S3 access logs often outlive cleanup',
          'Only GuardDuty findings survive',
          'CloudTrail writes a tombstone event after re-enabling',
        ],
        answer: 1,
        explain: 'Trail tampering is itself evidence: the attempt is logged until the moment of the call, organization trails persist elsewhere, and object versions/access logs often outlive the cleanup.',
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
          'The researcher signed a disclosure agreement',
          'They are different access stories — conflating them misstates both the notification scope and the exfiltration evidence',
          'The researcher used a browser; the bulk reader did not',
          'Legal required separate case numbers',
        ],
        answer: 1,
        explain: 'The disclosure email exposed an unrelated second reader. Merging them would misattribute exfiltration to the reporter and contaminate the notification list.',
        hint: 'Who actually exfiltrated — and who reported the condition?',
      },
      {
        q: 'Which statement about anonymous reads and data events is correct?',
        options: [
          'Data events capture anonymous reads with a synthetic principal',
          'Anonymous reads typically appear only in bucket server-access logs — data-event absence is not evidence of no access',
          'Anonymous reads appear in both sources equally',
          'Anonymous reads are never logged anywhere',
        ],
        answer: 1,
        explain: 'The telemetry pair\'s gap: data events attribute principals but exclude anonymous traffic; access logs see it. The worked case\'s evidence-gap statement hinged on this.',
        hint: 'Which log did the 4-hour bulk read appear in?',
      },
      {
        q: 'What identity-plane cluster shape suggests Golden SAML rather than AiTM?',
        options: [
          'Per-user relay infrastructure with clean single-user sessions',
          'Many identities, one source, MFA satisfied by the provider, no credential events',
          '50126 bursts preceding successes',
          'New MFA methods enrolled per user',
        ],
        answer: 1,
        explain: 'Forged assertions scale: one signing certificate, many identities, one source. AiTM is per-victim and per-relay; spray has credential failures.',
        hint: 'How many certificates does the forger need — and how many users can that mint?',
      },
      {
        q: 'Why must Golden SAML containment roll the signing certificate?',
        options: [
          'To force users to re-enroll MFA',
          'Rolling invalidates the forged assertions — password resets change nothing for valid-signature forgeries',
          'Because the certificate is expired by the attack',
          'To synchronize the sync account credentials',
        ],
        answer: 1,
        explain: 'Trust revocation precedes user cleanup: the forged assertion authenticates regardless of any credential state. The worked case rolled the cert, then revoked sessions tenant-wide for touched identities.',
        hint: 'What makes a forged assertion valid to Entra ID?',
      },
      {
        q: 'Which hardening choice restores leak-credential detection signals in a hybrid estate?',
        options: [
          'Keeping federation-only authentication',
          'Moving to PHS with smart lockout — Entra regains the signals federation bypasses',
          'Disabling the sync account',
          'Enforcing legacy authentication for break-glass',
        ],
        answer: 1,
        explain: 'PHS lets Entra see credential patterns and run identity-protection detections that federation hides — the worked case\'s architecture recommendation, backed by the forgery evidence.',
        hint: 'Which bridge lets the cloud see password-level signals?',
      },
    ],
  },
]
