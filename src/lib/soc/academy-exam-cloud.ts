// ============================================================
// CyberRange SOC — Certification exam · CLOUD-401
// Cloud & Identity Security Operations — 100 knowledge questions + 10 investigation
// cases (v72) drawn from the actual curriculum: cloud SOC model,
// Entra ID sign-ins, Conditional Access and PIM, Defender XDR,
// OAuth abuse, AiTM and stolen sessions, M365 and BEC, AWS
// CloudTrail and GuardDuty, Azure control plane, Kubernetes and
// containers, CI/CD supply chain, secrets, device-code and token
// attacks, AI agents and SaaS supply chain, storage exposure,
// hybrid identity.
// ============================================================
import type { ExamQuestion, SocExam } from './academy-types'
import { balanceExam } from './exam-balance'
import { INV_CLOUD } from './academy-exam-investigations'

const QUESTIONS: ExamQuestion[] = [
  // ---- cloud SOC model (6) ----
  {
    topic: 'Cloud Operations',
    q: 'Under the shared responsibility model, which security domain remains owned by your SOC inside a multi-tenant SaaS application?',
    options: [
      'Physical host patching, hypervisor isolation, and underlying regional datacenter redundancy controls',
      'Tenant data classification, user and app identities, access policies, and service configuration choices',
      'Provider-managed ingestion pipelines, multi-tenant control-plane runtime, and hardware key modules',
      'Backbone packet filtering, physical switch firmware, and cross-region network fabric segmentation',
    ],
    answer: 1,
    explain: 'In SaaS, the customer retains responsibility for data, identities, endpoints, and tenant configuration. The provider operates the physical infrastructure, hypervisor, host OS, network fabric, and application runtime. IaaS adds guest OS patching, and PaaS narrows ownership further toward configuration, identity, and data.',
  },
  {
    topic: 'Cloud Operations',
    q: 'An engineer rotates a client secret on an Entra ID enterprise app registration. Which cloud telemetry plane records that change?',
    options: [
      'Data-plane telemetry logging object reads, database queries, and message bodies accessed by callers',
      'Control-plane audit telemetry logging administrative API calls that create or modify tenant resources',
      'Network-plane flow telemetry logging source ports, byte counts, and TLS handshake metadata over time',
      'Endpoint-plane EDR telemetry logging process trees, driver loads, and registry persistence writes',
    ],
    answer: 1,
    explain: 'Control-plane audit logs (Entra ID audit logs, Azure Activity Log, AWS CloudTrail management events, GCP Admin Activity logs) record API operations that create, update, or delete resources, including adding app credentials. Data-plane logs capture content access such as mailbox reads or object downloads.',
  },
  {
    topic: 'Cloud Operations',
    q: 'Why does identity replace the endpoint hostname as the primary investigation anchor during cloud and SaaS intrusions?',
    options: [
      'Cloud platforms prohibit running EDR agents on virtual machines, containers, or serverless nodes',
      'Adversaries call legitimate cloud APIs with stolen credentials, blending directly with admin activity',
      'Cloud firewalls automatically emit authenticated username fields inside every VPC flow log record',
      'Cloud providers mandate identity-based alert correlation as a contractual prerequisite for logging',
    ],
    answer: 1,
    explain: 'Stolen tokens, phished sessions, and leaked keys invoke the same legitimate APIs as real administrators, often without touching a corporate endpoint. Behavioral signals—risk detections, first-seen service principals, anomalous ASNs, and unusual API sequences—pivot around the identity across control and data planes.',
  },
  {
    topic: 'Cloud Operations',
    q: 'Your Sentinel workspace ingests Entra SigninLogs only and omits NonInteractiveUserSignInLogs and ServicePrincipalSignInLogs. What stays blind?',
    options: [
      'Interactive password-spray bursts originating from rotating residential proxies and hosting ASNs',
      'Silent refresh-token replay and automated app-only API calls running without a user password prompt',
      'Legacy SMTP and IMAP authentication attempts bypassing modern Conditional Access MFA enforcement',
      'Repeated MFA push-notification denials triggered against privileged hybrid accounts during a campaign',
    ],
    answer: 1,
    explain: 'SigninLogs covers interactive user prompts only. NonInteractiveUserSignInLogs captures cached-token and refresh-token activity used during session replay, while ServicePrincipalSignInLogs tracks workload and app-only authentications. Omitting them leaves post-compromise persistence invisible.',
  },
  {
    topic: 'Cloud Operations',
    q: 'A multi-month SaaS intrusion is discovered 160 days after initial access. What most commonly limits historical investigation depth by default?',
    options: [
      'The assigned SOC analyst headcount and shift-handoff rotation schedule configured in the ticketing tool',
      'Default provider retention windows of 30 to 90 days unless logs were exported to owned archive tiers',
      'The total licensed user seat count assigned inside the tenant directory and productivity subscription',
      'The maximum daily KQL query concurrency cap enforced across interactive hunting notebooks per workspace',
    ],
    answer: 1,
    explain: 'Default cloud audit retention is typically 30 to 90 days—far shorter than many intrusion dwell times. Exporting identity and control-plane logs early into long-term storage you control, such as an immutable object bucket or Microsoft Sentinel Data Lake tier, preserves evidence for retrospective KQL jobs.',
  },
  {
    topic: 'Cloud Operations',
    q: 'During incident reconstruction across Azure, AWS, and GCP, which specific question does control-plane audit telemetry answer best?',
    options: [
      'Which physical office badge or wireless access point authenticated the user device prior to login',
      'Which tenant resources, roles, credentials, or policies were created, altered, or deleted via API',
      'Which individual spreadsheet cells, email attachments, or database rows were viewed by the caller',
      'Which browser extensions, clipboard entries, or local cookies resided inside endpoint memory space',
    ],
    answer: 1,
    explain: 'Cloud investigations align three planes: identity telemetry answers who authenticated and how, control-plane audit logs answer what resources and permissions changed, and data-plane logs answer what content was accessed or exported. Complete scoping requires correlating all three.',
  },

  // ---- Entra ID sign-ins (7) ----
  {
    topic: 'Identity & Sign-ins',
    q: 'Entra SigninLogs show 240 distinct usernames failing with one or two attempts each over 20 minutes from a single hosting ASN. What is this?',
    options: [
      'Targeted brute-force guessing directed at a single high-value executive account using a wordlist',
      'Horizontal password spraying structured to test common passwords while avoiding per-user lockouts',
      'An enterprise batch synchronization job retrying expired service credentials across worker nodes',
      'Routine Entra ID Smart Lockout telemetry generated by normal corporate VPN gateway rotation noise',
    ],
    answer: 1,
    explain: 'Password spraying flips brute force horizontally: many distinct user principals, very few attempts per account, and concentrated source infrastructure (often one hosting ASN or proxy pool). Grouping failures by source ASN and counting distinct UserPrincipalName values separates spray from brute force.',
  },
  {
    topic: 'Identity & Sign-ins',
    q: 'During triage of Entra ID SigninLogs for a privileged finance account, you observe repeated error code 500121 events. What does 500121 indicate?',
    options: [
      'The submitted password was rejected before any second-factor challenge could be issued to the user',
      'The strong-authentication MFA challenge was not completed, denied by the user, or timed out in flight',
      'A Conditional Access policy explicitly blocked the session based on untrusted location or app client',
      'The tenant exceeded its monthly active user licensing quota for Entra ID Protection risk evaluation',
    ],
    answer: 1,
    explain: 'Entra ID error 500121 means authentication failed during strong authentication—the user denied the push prompt, let it time out, or failed the MFA challenge. A burst of 500121 errors following valid first-factor checks is a classic MFA-fatigue indicator worth immediate analyst outreach.',
  },
  {
    topic: 'Identity & Sign-ins',
    q: 'A password-spray wave produces hundreds of Entra ID error 53003 rows across finance users. How should the SOC interpret and use these records?',
    options: [
      'Dismiss the rows immediately because 53003 indicates soft-deleted accounts excluded from billing',
      'Verify the blocking Conditional Access policy and extract source IPs, target list, and client apps',
      'Force immediate password resets because 53003 confirms passwords expired midway through the spray',
      'Disable Conditional Access reporting briefly because 53003 means MFA registration is still pending',
    ],
    answer: 1,
    explain: 'Error 53003 indicates a Conditional Access policy blocked the sign-in request. Note that a CA block may occur after password validation succeeds, so verify whether credentials were valid and harvest the source ASNs, targeted accounts, and client applications for blocking and threat hunting.',
  },
  {
    topic: 'Identity & Sign-ins',
    q: 'A sprayed account completes MFA successfully today, yet audit logs show a new TOTP app was enrolled at 02:15 UTC last night. What does this prove?',
    options: [
      'The employee migrated phones via self-service SSPR and triggered a benign MFA token refresh event',
      'The attacker pre-enrolled a controlled factor, making today’s MFA-satisfied status unreliable proof',
      'Microsoft Entra automatically rotated legacy hardware keys during scheduled overnight maintenance',
      'The account transitioned seamlessly to phishing-resistant passkey authentication using device sync',
    ],
    answer: 1,
    explain: 'An MFA-satisfied flag proves only that a registered factor passed—not who controls it. Reviewing the Entra ID audit log for Authentication Methods changes, enrollment timestamp, actor, and source IP exposes attacker-added TOTP or phone factors that neutralize MFA assurance.',
  },
  {
    topic: 'Identity & Sign-ins',
    q: 'An analyst confirms active token hijacking on an Entra ID user who also had an attacker-added MFA method. What is the correct containment sequence?',
    options: [
      'Reset the password first, then wait for token expiry, and finally review mail-forwarding settings',
      'Revoke sessions and refresh tokens first, reset credentials, then remove added MFA and OAuth grants',
      'Place the mailbox on litigation hold, reset the user password, and close the identity incident queue',
      'Delete the user directory object permanently, recreate the UPN, and restore mailbox items from backup',
    ],
    answer: 1,
    explain: 'Live refresh tokens survive password resets and allow the attacker to re-mint access tokens or re-register persistence. Revoke sign-in sessions and refresh tokens first, then reset credentials, then eradicate attacker-added MFA methods, registered devices, inbox rules, and malicious OAuth grants.',
  },
  {
    topic: 'Identity & Sign-ins',
    q: 'Which KQL aggregation over Entra SigninLogs exposes a slow, low-and-slow password spray that per-user failure thresholds completely miss?',
    options: [
      'Grouping successful sessions by device compliance status alongside resolved city-level location data',
      'Grouping failed sign-ins by source ASN and client app, counting distinct targeted user principal names',
      'Grouping interactive logins by parsed browser major version alongside raw operating system build tag',
      'Grouping completed sessions by total idle timeout duration alongside conditional access report status',
    ],
    answer: 1,
    explain: 'Low-and-slow sprays stay under per-account lockout and failure-rate thresholds. Aggregating failures by source ASN (or AutonomousSystemNumber / IP subnet) and computing dcount(UserPrincipalName) over rolling windows immediately reveals the horizontal spray footprint.',
  },
  {
    topic: 'Identity & Sign-ins',
    q: 'An L2 analyst applies the six-field disposition checklist to an unfamiliar Entra ID sign-in alert. Which set of evidence dimensions belongs in it?',
    options: [
      'Six sequential KQL table joins across firewall, proxy, DHCP, DNS, endpoint, and ticketing indexes',
      'ASN/geo baseline, device state, auth method, timing pattern, first post-login actions, and risk flags',
      'Six commercial threat-intelligence vendor scores averaged together into one composite severity index',
      'Six consecutive business days of silent passive observation prior to initiating any user outreach',
    ],
    answer: 1,
    explain: 'Consistent unfamiliar sign-in triage compares six fields against baseline: source ASN/geo, device trust/compliance state, credential/auth path, timing pattern, immediate post-sign-in actions, and attached Entra ID Protection risk detections. Multiple disagreeing fields justify escalation.',
  },

  // ---- OAuth and sessions (8) ----
  {
    topic: 'Identity & Sign-ins',
    q: 'Why does an illicit OAuth consent grant routinely allow sustained data access without triggering traditional password or MFA sign-in anomalies?',
    options: [
      'OAuth consent redirects occur outside Microsoft Entra ID and therefore bypass tenant STS logging',
      'Delegated or app tokens authenticate API calls directly with no recurring password or MFA challenge',
      'Directory audit logs omit user-consent and admin-consent approval records across commercial tenants',
      'Only Global Administrators can approve OAuth prompts, so automated SIEM risk models suppress them',
    ],
    answer: 1,
    explain: 'Once approved, OAuth grants mint access and refresh tokens allowing the application to call Microsoft Graph APIs without re-prompting for passwords or MFA. The primary detection surface is the Entra audit consent record and subsequent ServicePrincipalSignInLogs or anomalous Graph reads.',
  },
  {
    topic: 'Identity & Sign-ins',
    q: 'When triaging Entra ID app registrations and OAuth grants, which permission scope family effectively functions as a tenant-wide admin key?',
    options: [
      'Delegated User.Read scope limited strictly to fetching the signed-in caller’s basic profile attributes',
      'Application-only Directory scopes such as RoleManagement.ReadWrite.Directory granted tenant-wide',
      'Delegated offline_access scope paired solely with standard OpenID Connect identity claim retrieval',
      'Delegated Mail.Read scope granted to a Microsoft-verified publisher app with strict user scoping',
    ],
    answer: 1,
    explain: 'Application (app-only) permissions act as the service principal across the entire tenant without a signed-in user context. High-impact scopes like RoleManagement.ReadWrite.Directory, AppRoleAssignment.ReadWrite.All, or Mail.ReadWrite warrant immediate governance scrutiny.',
  },
  {
    topic: 'Identity & Sign-ins',
    q: 'During review of a suspicious Entra ID consent grant audit event, which pair of attributes reliably verifies the true identity of the app?',
    options: [
      'Application display name string and uploaded brand logo matching a recognized SaaS productivity tool',
      'Service principal object ID (or app ID GUID) paired with verified-publisher status in the directory',
      'Presence of a public marketing website link alongside a populated privacy-policy URL in app metadata',
      'Valid HTTPS TLS certificate protecting the OAuth redirect URI endpoint hosted on a cloud subdomain',
    ],
    answer: 1,
    explain: 'Display names, logos, privacy links, and HTTPS redirect domains are trivially spoofed by attackers. Always pivot on the immutable Application (client) ID, Service Principal Object ID, reply URLs, owning tenant ID, and Microsoft verified-publisher badge status.',
  },
  {
    topic: 'Identity & Sign-ins',
    q: 'An analyst revokes a malicious user-level OAuth consent grant in Entra ID. Which residual access remains briefly viable until revoked or expired?',
    options: [
      'Zero residual access remains, because deleting the consent grant instantly invalidates every token',
      'Previously issued access and refresh tokens remain usable until expiry or explicit session revocation',
      'Only legacy SMTP app passwords continue working while modern Graph OAuth bearer tokens fail instantly',
      'Only the deleted service principal object itself retains administrative rights over user mailboxes',
    ],
    answer: 1,
    explain: 'Removing a consent grant blocks future token issuance, not already-minted tokens held by the attacker (unless Continuous Access Evaluation triggers an immediate signal). Complete containment disables the service principal, deletes the grant, and revokes affected user sessions and refresh tokens.',
  },
  {
    topic: 'Identity & Sign-ins',
    q: 'An attacker wants stealthy, long-lived tenant persistence via OAuth without registering a brand-new suspicious app. Which move achieves this?',
    options: [
      'Creating a newly registered multi-tenant application using an obvious security-testing display name',
      'Adding a rogue client secret or certificate credential to an existing privileged app registration',
      'Requesting basic delegated profile-read scopes from a standard non-privileged employee workstation',
      'Rotating an expiring X.509 signing certificate during a documented change-control maintenance window',
    ],
    answer: 1,
    explain: 'Appending a new secret or certificate to an existing high-privilege Entra ID app registration avoids "new app created" alerts and survives user password resets and MFA re-enrollment. Audit "Update application – Certificates and secrets management" events closely.',
  },
  {
    topic: 'Identity & Sign-ins',
    q: 'During a successful OAuth 2.0 device authorization grant (device-code) phishing attack, where are the resulting tokens ultimately delivered?',
    options: [
      'Directly inside the victim’s local browser storage cookie jar behind an isolated corporate profile',
      'Directly to the attacker’s polling client session running outside the victim’s browser or endpoint',
      'Exclusively inside a temporary read-only staging queue managed inside Microsoft Entra audit storage',
      'Automatically into a tenant-scoped system mailbox inaccessible to external client applications',
    ],
    answer: 1,
    explain: 'In device-code phishing, the adversary initiates the flow on attacker infrastructure and lures the victim into entering the user code on the real verification portal. When MFA succeeds, Entra issues the access and refresh tokens to the attacker’s polling device.',
  },
  {
    topic: 'Identity & Sign-ins',
    q: 'Which Entra ID sign-in telemetry signature strongly indicates replay of a stolen session token rather than a fresh failed credential attack?',
    options: [
      'Repeated error 50126 invalid-password failures targeting one executive mailbox from a home ISP',
      'An identical session or token family resuming from a new hosting ASN with impossible travel timing',
      'A planned self-service registration of a secondary FIDO2 security key from a compliant laptop',
      'An isolated Conditional Access error 53003 block logged for a legacy IMAP client on a guest network',
    ],
    answer: 1,
    explain: 'Tracking session IDs (OriginalTransferMethod, UniqueTokenId, or SessionId) across SigninLogs and NonInteractiveUserSignInLogs reveals mid-session ASN, IP, or user-agent discontinuities. Token Protection and Continuous Access Evaluation (CAE) help detect and cut replay windows.',
  },
  {
    topic: 'Identity & Sign-ins',
    q: 'Why does enabling Microsoft Authenticator number matching effectively disrupt classic MFA-fatigue push-bombing campaigns?',
    options: [
      'It strictly rate-limits outbound push traffic to one notification per tenant account every 24 hours',
      'It forces the user to enter digits displayed on the sign-in screen, defeating blind tap approvals',
      'It automatically disables push notifications globally and forces hardware FIDO2 keys on all devices',
      'It blocks incoming authentication requests originating from known datacenter and hosting-provider ASNs',
    ],
    answer: 1,
    explain: 'MFA fatigue relies on reflexive or accidental taps during repeated push floods. Number matching requires reading the code on the active login screen, stopping blind approvals. However, AiTM reverse proxies can still relay the number—making FIDO2/passkeys the phishing-resistant standard.',
  },

  // ---- M365 & BEC (7) ----
  {
    topic: 'M365 & BEC',
    q: 'During a Microsoft 365 BEC investigation, which Unified Audit Log operation best scopes the exact messages accessed by an unauthorized session?',
    options: [
      'MessageBind logged exclusively when administrators execute PowerShell eDiscovery compliance exports',
      'MailItemsAccessed recording Bind and Sync batches with InternetMessageIds across mail protocols',
      'MailboxLogin recording initial mailbox session opens without listing individual message identifiers',
      'UpdateInboxRules recording modifications made to server-side forwarding and auto-archiving rules',
    ],
    answer: 1,
    explain: 'MailItemsAccessed logs Bind (individual reads) and Sync (folder downloads) operations along with ClientInfoString and InternetMessageId lists, giving legal and incident teams scoping evidence of what was read—even across REST, Graph, or IMAP protocols (watch for throttling flags).',
  },
  {
    topic: 'M365 & BEC',
    q: 'UAL New-InboxRule events show a rule moving emails matching "invoice" or "wire" to RSS Feeds and marking them read. What does this signify?',
    options: [
      'Standard Outlook client junk-filtering heuristics tuned automatically by end-user reading habits',
      'Classic BEC concealment persistence designed to hide finance and security warning replies from view',
      'A tenant-wide Microsoft Purview retention policy automatically routing financial mail to archives',
      'An Exchange Online transport rule authored centrally by messaging administrators for spam triage',
    ],
    answer: 1,
    explain: 'Attack-created inbox rules (logged as New-InboxRule or UpdateInboxRules in the M365 UAL) targeting finance or security keywords, moving items to obscure folders like RSS Feeds or Conversation History, and setting MarkAsRead are textbook BEC concealment persistence.',
  },
  {
    topic: 'M365 & BEC',
    q: 'Why must analysts avoid relying solely on the ClientIP or ClientIPAddress field inside M365 Unified Audit Log records for attacker attribution?',
    options: [
      'Exchange Online truncates all logged IPv4 and IPv6 addresses to eight leading characters by default',
      'It may log Microsoft service-proxy IPs or blank values, requiring Entra session-ID correlation instead',
      'The field is populated solely for Global Administrator accounts and omitted for standard licensed users',
      'Microsoft irreversibly SHA-256 hashes client addresses prior to writing Unified Audit Log records',
    ],
    answer: 1,
    explain: 'UAL ClientIPAddress can contain Microsoft datacenter relay IPs, internal proxy addresses, or empty strings depending on the workload and protocol. Always correlate SessionId, AppId, and timestamps with Entra ID SigninLogs and NonInteractiveUserSignInLogs for defensible attribution.',
  },
  {
    topic: 'M365 & BEC',
    q: 'A fraudulent wire-change email originates from the CFO’s genuine mailbox and accurately quotes a private vendor thread. What does this confirm?',
    options: [
      'The CFO accidentally approved the wire change directly from an authorized corporate mobile device',
      'Active mailbox compromise and thread-riding, since external display-name spoofing lacks thread text',
      'A misconfigured external Exchange transport connector dynamically injecting text into outbound mail',
      'Unauthorized vendor collusion that could not have involved reading internal Microsoft 365 mailboxes',
    ],
    answer: 1,
    explain: 'Sending from the authentic tenant account while accurately replying inside an ongoing internal thread rules out simple spoofing. Correlate the Entra ID sign-in timeline (such as an AiTM or device-code login) with MailItemsAccessed and SentItems logs to confirm compromise scope.',
  },
  {
    topic: 'M365 & BEC',
    q: 'During active BEC containment, why must analysts revoke Entra ID sessions and refresh tokens before deleting attacker-created inbox rules?',
    options: [
      'Exchange Online permanently locks mailbox rule deletions until Entra refresh tokens are purged first',
      'An active hijacked session can immediately recreate deleted inbox rules before containment concludes',
      'Deleted inbox rules automatically regenerate on a fixed daily timer unless Exchange caching is reset',
      'Revoking active sessions automatically deletes all suspicious rules without running PowerShell cleanup',
    ],
    answer: 1,
    explain: 'Cleaning up persistence while the adversary still holds a live session lets them monitor or re-create rules within minutes. Always revoke refresh tokens and sessions first, reset credentials, and then remove rules, forwarding, delegates, MFA methods, and rogue OAuth grants.',
  },
  {
    topic: 'M365 & BEC',
    q: 'Alongside technical containment of a confirmed BEC invoice-fraud incident, which business-recovery actions must run immediately in parallel?',
    options: [
      'Monitor the attacker’s reply thread silently for 48 hours while collecting additional IOC indicators',
      'Alert internal finance, contact banks to recall transfers, and quarantine active phishing threads',
      'Delete the compromised Exchange mailbox permanently to prevent any further inbound vendor replies',
      'Publish an immediate external press advisory before scoping affected customers or payment status',
    ],
    answer: 1,
    explain: 'BEC recovery is time-critical: while the SOC handles technical containment, finance and treasury must halt pending wires, trigger bank recall procedures (such as FBI IC3 / SWIFT recall workflows where applicable), alert counterparties, and purge active malicious messages across mailboxes.',
  },
  {
    topic: 'M365 & BEC',
    q: 'Which quartet accurately represents the four primary persistence mechanisms analysts must inspect during every Microsoft 365 BEC investigation?',
    options: [
      'Inbox rules, external mail forwarding, mailbox delegates, and Entra MFA or OAuth grant changes',
      'Office VBA macros, login batch scripts, Windows scheduled tasks, and rogue system service binaries',
      'Kerberos golden tickets, local SAM hashes, machine TLS certificates, and SSH authorized_keys files',
      'DNS record spoofing, lookalike domain registration, SPF misconfiguration, and DKIM selector drift',
    ],
    answer: 0,
    explain: 'Microsoft 365 BEC persistence spans four surfaces: inbox rules (New-InboxRule / UpdateInboxRules), mail forwarding (mailbox/SMTP rules), delegate or FullAccess permissions, and identity-plane footholds (added MFA methods, registered devices, app passwords, or OAuth consent grants).',
  },

  // ---- AWS (6) ----
  {
    topic: 'AWS',
    q: 'In AWS CloudTrail, a principal ARN reads "arn:aws:sts::111122223333:assumed-role/AdminRole/alice-cli". What does the trailing SessionName provide?',
    options: [
      'The exact AWS commercial region identifier where the STS AssumeRole API call was originally processed',
      'Caller attribution indicating which human, CI job, or workload session requested the assumed role',
      'The immutable IAM managed-policy version number attached to the target role at invocation runtime',
      'The organizational billing cost-center tag inherited by temporary STS session tokens in AWS billing',
    ],
    answer: 1,
    explain: 'The RoleSessionName segment (alice-cli) anchors attribution inside assumed-role ARNs, distinguishing who assumed a shared role. Consistent session-naming discipline (for example, enforced via IAM condition keys and SSO/IdP mapping) directly accelerates CloudTrail investigations.',
  },
  {
    topic: 'AWS',
    q: 'Which pair of AWS CloudTrail management events represents the highest-confidence indicator of active IAM credential-persistence abuse?',
    options: [
      'ListBuckets followed sequentially by GetBucketPolicy executed by an automated inventory role',
      'CreateAccessKey on another IAM user, or CreateLoginProfile added to a headless API-only account',
      'AssumeRole into a scoped SecurityAudit read-only role originating from a corporate SSO portal',
      'DescribeInstances executed across tagged subnets during scheduled infrastructure health polling',
    ],
    answer: 1,
    explain: 'Creating long-lived access keys for a different IAM user or attaching console login passwords (CreateLoginProfile) to accounts designed strictly for programmatic API use has almost no benign rationale—unlike routine discovery or SSO-backed read-only role assumptions.',
  },
  {
    topic: 'AWS',
    q: 'An analyst investigates suspected S3 mass exfiltration, yet finds zero GetObject records inside the default AWS CloudTrail trail. Why does this happen?',
    options: [
      'Amazon S3 intentionally omits object-download logging across all standard commercial AWS regions',
      'CloudTrail logs management events by default, while S3 object-level data events require opt-in',
      'Server-side KMS encryption prevents CloudTrail from recording API names for object read operations',
      'Object-download events are delivered exclusively to the bucket creator’s personal root email inbox',
    ],
    answer: 1,
    explain: 'Default CloudTrail trails record control-plane management events only (bucket creation, policy edits, sts:GetCallerIdentity). Object-level S3 reads such as GetObject are data events that must be explicitly enabled and billed separately; S3 server access logs provide a complementary record.',
  },
  {
    topic: 'AWS',
    q: 'While reviewing AWS GuardDuty (or GCP Security Command Center) alerts in the SOC queue, how should analysts treat a high-severity finding?',
    options: [
      'Close or escalate it verbatim as a final verdict because the cloud provider completed full triage',
      'Treat it as a prioritized lead, then validate underlying CloudTrail, VPC, or audit logs directly',
      'Archive it solely as a quarterly compliance artifact unless auditors request external remediation',
      'Suppress the single finding automatically unless two unrelated severity classes trigger concurrently',
    ],
    answer: 1,
    explain: 'Managed threat-detection findings from GuardDuty or GCP SCC package correlated anomalies with confidence indicators, but they are starting leads rather than verdicts. Analysts must pull the underlying raw events (CloudTrail, VPC Flow Logs, DNS) to determine true intent and blast radius.',
  },
  {
    topic: 'AWS',
    q: 'Which CloudTrail API sequence should trigger an immediate fleet-wide high-severity alert because it signals deliberate audit-log tampering?',
    options: [
      'CreateRole and AttachRolePolicy invoked during an approved CI/CD Terraform deployment workflow',
      'StopLogging, DeleteTrail, or UpdateTrail targeting active organizational or account CloudTrail trails',
      'HeadBucket and ListObjectsV2 issued periodically against staging static-asset hosting buckets',
      'RunInstances and TerminateInstances triggered by an autoscaling group responding to traffic load',
    ],
    answer: 1,
    explain: 'Calling StopLogging, DeleteTrail, or UpdateTrail (for instance, stripping regions or removing management events) impairs cloud visibility. Alert immediately—and recall that the tampering call itself is preserved in CloudTrail management events up to the moment logging stops.',
  },
  {
    topic: 'AWS',
    q: 'GuardDuty emits an "UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS" finding. What specific event does this describe?',
    options: [
      'An Amazon EC2 instance was unexpectedly stopped and terminated outside scheduled maintenance hours',
      'Temporary IAM credentials minted for an EC2 instance role were used from an IP outside AWS space',
      'A custom golden AMI snapshot containing application binaries was shared with an external account',
      'The EC2 metadata endpoint transitioned automatically from IMDSv1 mode to token-enforced IMDSv2',
    ],
    answer: 1,
    explain: 'Instance-role STS credentials are intended for use from the originating EC2 workload. Seeing those credentials invoke APIs (often starting with sts:GetCallerIdentity) from an external IP or VPN ASN strongly indicates SSRF theft, leaked CI output, or compromised host exfiltration.',
  },

  // ---- exposure + hybrid (6) ----
  {
    topic: 'Data Exposure',
    q: 'An automated CSPM alert discovers a production cloud storage bucket configured for public read access. What must run alongside immediate ACL lock-down?',
    options: [
      'Close the ticket immediately after flipping Block Public Access, since remediation ends all risk',
      'Preserve access logs and quantify exposure versus exfiltration: who accessed what, how much, when',
      'Issue a premature public breach notification statement before verifying sensitive object inventory',
      'Enable bucket object versioning retroactively to reconstruct prior unauthenticated GET requests',
    ],
    answer: 1,
    explain: 'Exposure is a configuration state; exfiltration is an access event evidenced by logs. Fix the public ACL, preserve S3 server access logs or CloudTrail data events, classify exposed object sensitivity, and determine whether unauthorized downloads actually occurred.',
  },
  {
    topic: 'Data Exposure',
    q: 'When inspecting access logs for a temporarily public S3 bucket, which pattern points to targeted exfiltration rather than random internet scanning?',
    options: [
      'Broad anonymous GET requests sweeping common filenames with known search-engine crawler user agents',
      'Full bucket LIST enumeration followed by sequential object fetches from a datacenter CLI client',
      'Scattered unauthenticated HEAD probes against the root bucket path returning 200 or 403 statuses',
      'Isolated single-object GET requests arriving from varied consumer ISPs spread across many months',
    ],
    answer: 1,
    explain: 'Automated scanners spray opportunistic GET/HEAD probes for generic paths. Targeted exfiltration typically shows deliberate enumeration (ListObjects) followed by systematic, high-completeness downloads via non-browser scripts or SDKs from hosting/VPN infrastructure.',
  },
  {
    topic: 'Data Exposure',
    q: 'During an investigation into anonymous unauthenticated reads against a public AWS S3 bucket, which log source reliably captures those requests?',
    options: [
      'AWS CloudTrail data events exclusively, recording anonymous traffic with a synthetic IAM user ARN',
      'S3 server access logs, since CloudTrail data events typically omit unauthenticated public accesses',
      'Both CloudTrail management events and VPC Flow Logs record full HTTP object keys symmetrically',
      'No AWS telemetry source records anonymous object reads unless client-side TLS termination logs exist',
    ],
    answer: 1,
    explain: 'Because CloudTrail data events focus on authenticated AWS API calls, anonymous unauthenticated reads of public buckets commonly leave no CloudTrail record—unless S3 server access logs were enabled. Absence of CloudTrail data events never proves absence of public downloads.',
  },
  {
    topic: 'Hybrid Identity',
    q: 'Why must Microsoft Entra Connect (formerly Azure AD Connect) and Cloud Sync accounts be protected and monitored as Tier-0 identity assets?',
    options: [
      'The synchronization service stores plaintext user passwords inside publicly readable directory attributes',
      'Compromising the sync bridge allows credential resets and privilege manipulation across AD and Entra',
      'The sync account natively holds the global SAML token-signing private key used by federated realms',
      'Microsoft permanently exempts directory sync principals from logging inside Entra ID audit streams',
    ],
    answer: 1,
    explain: 'Entra Connect / AD Sync bridges on-premises Active Directory and cloud Entra ID with high-privilege directory-write permissions (such as password hash sync and user modification). Harden its host to Tier-0 standards, prohibit interactive logons, and monitor all sync-account actions.',
  },
  {
    topic: 'Hybrid Identity',
    q: 'Which Entra ID sign-in pattern best distinguishes a Golden SAML forged-federation intrusion from a typical external password-spraying campaign?',
    options: [
      'A high-volume spike of error 50126 invalid-password rows followed by sporadic single-account logins',
      'Multiple identities authenticating from one ASN with valid federated MFA claims and no AD logins',
      'Distinct victim-specific phishing links routing employees through reverse-proxy relay domains',
      'Sudden self-service enrollment of secondary authenticator apps across executive user accounts',
    ],
    answer: 1,
    explain: 'Golden SAML uses a stolen ADFS/IdP token-signing private key to mint validly signed SAML assertions with attacker-chosen UPNs and MFA-satisfied claims. Entra accepts them without contacting on-premises AD, producing multi-user cloud sessions with no matching on-prem auth events.',
  },
  {
    topic: 'Hybrid Identity',
    q: 'In Golden SAML incident response, why must rotating the federation token-signing certificate precede resetting compromised user passwords?',
    options: [
      'Certificate rollover completes faster than initiating bulk directory password resets across accounts',
      'Forged SAML assertions never verify passwords, so valid signatures stay usable until certs rotate',
      'Microsoft Entra ID blocks bulk user password resets while a compromised signing key remains active',
      'Rotating the certificate automatically repairs tampering inside the Entra Connect sync database',
    ],
    answer: 1,
    explain: 'Because forged SAML tokens are signed cryptographically without validating the victim’s password, resetting passwords alone does nothing to stop new forged assertions. Roll the token-signing certificate twice (to invalidate old keys), revoke sessions, then remediate the IdP host.',
  },

  // ---- Conditional Access & PIM (5) ----
  {
    topic: 'Conditional Access & PIM',
    q: 'A Conditional Access policy enforces compliant devices, yet SigninLogs show an unmanaged laptop passed via a device-filter exclusion. What is the risk?',
    options: [
      'Minimal operational risk, because Entra ID automatically re-validates all filter exclusions weekly',
      'The exclusion silently bypasses compliance checks, making stated policy coverage false unless audited',
      'Device filters affect legacy authentication protocols exclusively and leave modern browser flows gated',
      'The unmanaged laptop must already carry an active compliance attestation from an external peer tenant',
    ],
    answer: 1,
    explain: 'Conditional Access coverage equals policy inclusions minus exclusions. An unreviewed filter exclusion acts like a permanent firewall bypass for matching devices, invalidating compliance assumptions. Inventory, justify, and review exclusions on a strict recurring cadence.',
  },
  {
    topic: 'Conditional Access & PIM',
    q: 'A contractor hits Entra error 53003 (CA block), then succeeds 10 minutes later from the same IP with zero policy edits. What should you inspect first?',
    options: [
      'Check whether help-desk staff reset the contractor’s password, which clears Conditional Access blocks',
      'Compare both records’ Applied Policies, target app, device compliance, and MFA/session grant changes',
      'Verify whether the contractor crossed an international border silently between the two login records',
      'Check whether the perimeter firewall released the source IP address from an automated block queue',
    ],
    answer: 1,
    explain: 'Conditional Access blocks intersect all matching policies—another policy cannot simply override a Block grant. When 53003 turns into success without a policy edit, context changed: target resource/client app, refreshed Intune compliance, completed MFA step, or CAE claim update.',
  },
  {
    topic: 'Conditional Access & PIM',
    q: 'Entra PIM logs show an admin activating Global Reader at 02:14 UTC for six minutes, then deactivating. Why is this model valuable for SOC detection?',
    options: [
      'Any privileged activation occurring between midnight and 05:00 UTC constitutes definitive compromise',
      'PIM activation records generate routine compliance clutter that analysts should exclude from alerts',
      'Just-in-time activation shrinks standing privilege and creates rare, scoped, attributable alert events',
      'Activating a role via PIM bypasses MFA enforcement checks for the duration of the assigned time slot',
    ],
    answer: 2,
    explain: 'Privileged Identity Management replaces always-on standing privileges with time-bound, justified activations (across Entra ID and Azure RBAC). Because activations are discrete, attributable events carrying ticket/reason metadata, anomalous elevation stands out sharply in SOC alerting.',
  },
  {
    topic: 'Conditional Access & PIM',
    q: 'Entra ID Protection tags a sign-in as "high risk," yet the corresponding risky-sign-in Conditional Access policy is set to report-only mode. What occurs?',
    options: [
      'Entra enforces an automatic block anyway, because high-risk detections always override CA modes',
      'The underlying risk level is stripped from SigninLogs before ingestion into Microsoft Sentinel',
      'The risky session is allowed through while logs record what the policy would have enforced in live mode',
      'Report-only mode suspends ID Protection ML risk scoring across the tenant until armed live',
    ],
    answer: 2,
    explain: 'Report-only evaluates conditions and logs the simulated verdict in ConditionalAccessStatus without blocking or prompting the user. Risk scoring stays active and visible, allowing teams to measure business impact safely before switching the policy to On.',
  },
  {
    topic: 'Conditional Access & PIM',
    q: 'A deliberately disabled Conditional Access policy returns to "Enabled" in Entra audit logs under actor "sync-provisioning". What is the right triage step?',
    options: [
      'Treat the state flip as benign eventual-consistency lag inside Entra ID and close the alert ticket',
      'Determine whether stale IaC/governance automation re-applied drift or that principal was compromised',
      'Delete the Conditional Access policy object immediately so automated scripts can no longer toggle it',
      'Exclude the sync-provisioning service principal from audit-log ingestion to keep alert queues clean',
    ],
    answer: 1,
    explain: 'Automated drift happens when Infrastructure-as-Code pipelines, backup/export tools, or governance suites hold stale state and re-enable policies. Compare Git/IaC commits and actor sign-in telemetry to distinguish configuration drift from a compromised automation identity.',
  },

  // ---- Defender & XDR (5) ----
  {
    topic: 'Defender & XDR',
    q: 'Microsoft Defender XDR correlates impossible travel, a suspicious inbox rule, and an OAuth grant into one incident. Why does chaining alter triage?',
    options: [
      'It does not; SOC analysts must disposition each constituent alert strictly inside isolated queues',
      'Shared user and time entities align into a coherent BEC narrative, lifting confidence far past noise',
      'Alert chaining lowers false positives only when every underlying alert originates from one sensor',
      'Correlation inside Defender XDR mathematically guarantees a true positive without analyst review',
    ],
    answer: 1,
    explain: 'Individual weak signals can have high standalone false-positive rates, but three correlated alerts sharing the same identity and narrow timeframe—mirroring an attack chain—drastically raise posterior probability. Sentinel Graph and XDR incidents surface that blast radius for review.',
  },
  {
    topic: 'Defender & XDR',
    q: 'Defender for Cloud Apps flags an approved-brand OAuth app with Mail.ReadWrite and dormant activity suddenly calling Microsoft Graph from a hosting ASN. What is the best SC-200 control pairing?',
    options: [
      'Trust the app permanently because the OAuth consent display name matches an approved enterprise vendor',
      'Revoke the grant in App Governance and enforce Conditional Access App Control session policies',
      'Disable Shadow IT firewall discovery uploads so legitimate users no longer trigger SaaS app alerts',
      'Delete the Microsoft Entra tenant Conditional Access baseline and rely solely on password expiration',
    ],
    answer: 1,
    explain: 'App names are trivially spoofed; always verify the verified publisher ID, app registration GUID, and granted scopes. App Governance flags risky or over-privileged OAuth apps and supports revocation, while Conditional Access App Control enforces session-level controls (monitor, block downloads, protect files).',
  },
  {
    topic: 'Defender & XDR',
    q: 'An endpoint process alert fires four minutes after a risky Entra sign-in for the same user. Why does timeline alignment discipline still matter?',
    options: [
      'It rarely matters, because any two events inside five minutes for one user form a single intrusion',
      'Ingestion latency and clock skew differ across pipelines, so joins need normalized UTC time windows',
      'Endpoint OS system clocks should always override cloud identity timestamps during forensic merges',
      'Modern SIEM and XDR ingestion pipelines retroactively rewrite every source clock to exact sync',
    ],
    answer: 1,
    explain: 'Cloud identity, email, endpoint, and network streams experience varying ingestion delays and local clock drift. Always correlate on original event generation timestamps (not ingestion time), document known skew, and verify causal linkage rather than assuming adjacency proves causation.',
  },
  {
    topic: 'Defender & XDR',
    q: 'An analyst wires an AI agent to the Microsoft Sentinel MCP Server to triage phishing alerts and draft KQL queries. Which control prevents silent poisoning and unauthorized containment?',
    options: [
      'Assign Owner role permissions on the Sentinel workspace so the agent can disable broken analytics rules',
      'Enforce read-only RBAC, treat log fields as untrusted input, and validate KQL schemas before trusting zero rows',
      'Pass raw phishing email bodies straight into privileged system instructions to improve triage accuracy',
      'Permit automatic account deletion whenever an LLM summary estimates greater than fifty percent confidence',
    ],
    answer: 1,
    explain: 'Sentinel MCP Server tool collections expose data exploration and triage operations; run them with read-only least-privilege RBAC, require human approval for containment, treat retrieved email/log content as untrusted data (mitigating indirect prompt injection T1698), and verify AI-drafted KQL field names against live tables.',
  },
  {
    topic: 'Defender & XDR',
    q: 'Twenty minutes after revoking Entra sessions and resetting a BEC victim’s password, Defender XDR flags mailbox searches again. What is the likeliest cause?',
    options: [
      'Routine ingestion replay latency causing pre-containment audit records to re-appear as fresh alerts',
      'A non-password access path persisted, such as an OAuth grant, app password, or delegated mailbox',
      'Password complexity rules failed to propagate, requiring an identical repeat of the same reset step',
      'Automated Microsoft Security Copilot enrichment jobs always generate fake search alerts after resets',
    ],
    answer: 1,
    explain: 'When post-containment activity continues, check access paths unaffected by password reset or standard session revocation: delegated mailbox permissions, app-only or delegated OAuth grants, attacker-registered PRT devices, MFA methods, or legacy app passwords.',
  },

  // ---- Kubernetes & Containers (6) ----
  {
    topic: 'Kubernetes & Containers',
    q: 'A vendor requests "securityContext.privileged: true" on a production Kubernetes pod. What core blast-radius argument justifies rejecting that request?',
    options: [
      'Privileged containers reserve double the node’s CPU and RAM quota by default inside kube-scheduler',
      'Privileged mode effectively grants host-root access, letting one pod compromise the node and siblings',
      'Linux kernel namespaces throttle disk I/O performance sharply whenever privileged mode stays active',
      'Upstream Kubernetes clusters hard-block privileged pod specs unconditionally unless beta flags run',
    ],
    answer: 1,
    explain: 'Running privileged strips container isolation boundaries—exposing host devices, kernel capabilities, and node credentials (including kubelet configs). Enforce Pod Security Admission (PSA) or admission controllers (OPA Gatekeeper/Kyverno) to grant only minimal required capabilities.',
  },
  {
    topic: 'Kubernetes & Containers',
    q: 'Kubernetes API server audit logs reveal a pod using the "default" service account to list secrets cluster-wide. Why is this high-priority?',
    options: [
      'Listing secrets across namespaces exhausts etcd write throughput and degrades cluster pod scheduling',
      'The default SA should lack broad secret access; this signals over-broad RBAC or credential theft',
      'Audit logs misreport this call because Kubernetes prohibits pods from querying secret API resources',
      'Cluster health controllers routinely use every namespace’s default SA to snapshot stored secrets',
    ],
    answer: 1,
    explain: 'Workloads should use dedicated, least-privilege service accounts with `automountServiceAccountToken: false` where API access is unneeded. A default SA listing cluster secrets—often targeting credentials before lateral movement—points to misconfigured RBAC or active pod compromise.',
  },
  {
    topic: 'Kubernetes & Containers',
    q: 'A cloud scanner flags an exposed kubelet read-only port (10255). A peer remarks "read-only means zero risk." What is the accurate SOC correction?',
    options: [
      'The peer is accurate, because unauthenticated read-only endpoints cannot aid attacker progression',
      'Read-only still exposes pod specs, env var names, labels, and node versions—high-value recon data',
      'Port 10255 must stay globally reachable so remote kubectl exec sessions can connect reliably',
      'Kubernetes network plugins automatically restrict port 10255 to loopback traffic on every node',
    ],
    answer: 1,
    explain: 'Deprecated kubelet port 10255 serves unauthenticated pod specs, container images, mounted secret names, environment metadata, and cluster versions. While it cannot execute writes directly, it feeds targeted reconnaissance and should be disabled and blocked by host firewalls.',
  },
  {
    topic: 'Kubernetes & Containers',
    q: 'A container image running in production shares an identical tag with last night’s CI build, yet its SHA-256 registry digest changed. What happened?',
    options: [
      'Normal multi-region registry eventual consistency temporarily showing mismatched image hash values',
      'A mutable tag was overwritten via re-push, risking either process drift or supply-chain hijacking',
      'The container runtime recompressed local image layers at boot time, changing its upstream digest',
      'Impossible behavior, because OCI image tags are cryptographically immutable content addresses',
    ],
    answer: 1,
    explain: 'Tags like `:latest` or `:v1.2` are mutable pointers; digests (`@sha256:...`) guarantee content identity. A digest mismatch under an existing tag requires auditing registry push logs, diffing both images, and enforcing digest pinning plus admission verification.',
  },
  {
    topic: 'Kubernetes & Containers',
    q: 'An engineer proposes a Kubernetes egress NetworkPolicy allowing "0.0.0.0/0 on TCP/443" for all pods. Why do defenders consider this ineffective?',
    options: [
      'TCP port 443 lacks encryption controls inside overlay CNIs and exposes pod payloads in cleartext',
      'Most modern C2 and cloud exfiltration rides HTTPS/443, so open destination egress blocks very little',
      'Kubernetes NetworkPolicy objects only filter Layer 4 ports on ingress traffic, never on egress rules',
      'Cluster CoreDNS resolution requires unrestricted outbound TCP/443 access to arbitrary internet IPs',
    ],
    answer: 1,
    explain: 'Because virtually all modern command-and-control and exfiltration flows use TLS over port 443, restricting only the port while permitting any destination IP offers minimal containment. Effective egress policies combine default-deny with allow-listed CIDRs, FQDNs, or service endpoints.',
  },
  {
    topic: 'Kubernetes & Containers',
    q: 'Why do security architects describe a compromised CI/CD runner or build pipeline as a high-leverage "fail-open" foothold against production?',
    options: [
      'Modern CI/CD platforms natively disable authentication controls on public pull-request webhooks',
      'Pipelines hold transitive deploy rights, letting attackers push rogue code or steal workload keys',
      'Build orchestrators lack any mechanism to emit audit logs for job executions or runner allocations',
      'Developers automatically receive permanent cluster-admin kubeconfig access on every managed runner',
    ],
    answer: 1,
    explain: 'CI/CD pipelines concentrate trust: they build artifacts and hold credentials (ideally short-lived OIDC federation roles rather than static keys) to deploy into production. Compromising CI compromises every downstream environment—requiring runner isolation, branch protection, and signed builds.',
  },

  // ---- CI/CD & Supply Chain (5) ----
  {
    topic: 'CI/CD & Supply Chain',
    q: 'A cloud deployment secret prints briefly inside a public CI build log before engineers scrub the text output. What is the complete incident response?',
    options: [
      'Scrubbing the raw log line resolves exposure completely once the text disappears from the web UI',
      'Rotate and revoke the key immediately, audit window usage, and fix pipeline secret masking rules',
      'Delete the entire source repository permanently while leaving the existing cloud IAM key untouched',
      'Close the ticket, since CI execution logs remain accessible exclusively to verified repo maintainers',
    ],
    answer: 1,
    explain: 'Automated bots scrape public CI logs and commits within seconds. Scrubbing hides the text but never un-leaks the value. Treat it as compromised: revoke and rotate immediately, hunt CloudTrail/audit logs for abuse during exposure, migrate to OIDC where feasible, and enforce masking.',
  },
  {
    topic: 'CI/CD & Supply Chain',
    q: 'A package dependency inside your lockfile jumps three major versions overnight without any commit inside your repository. What should you suspect first?',
    options: [
      'A harmless resolver caching bug—regenerate the lockfile locally and push the updated hash directly',
      'Unenforced lockfiles or automated mutable updates; audit the version jump and upstream provenance',
      'Standard behavior across package managers designed to patch transitive vulnerabilities automatically',
      'Confirmed repository admin compromise requiring immediate deletion of every production IAM identity',
    ],
    answer: 1,
    explain: 'Lockfiles exist to ensure deterministic, reproducible builds. Overnight drift without a commit indicates lockfiles are bypassed/regenerated during CI or mirror resolution shifted. Audit the package diff, check for upstream hijack or dependency confusion, and enforce frozen lockfile installs.',
  },
  {
    topic: 'CI/CD & Supply Chain',
    q: 'When targeting enterprise CI build pipelines, which exact misconfiguration does a classic "dependency confusion" supply-chain attack exploit?',
    options: [
      'An unauthenticated remote code execution flaw inside the private artifact registry database engine',
      'Unscoped internal package names resolving to higher-version attacker packages on public registries',
      'Weak static passwords shared across senior developer accounts accessing internal Git repositories',
      'Missing endpoint antivirus exclusions on ephemeral Linux container build runners during compilation',
    ],
    answer: 1,
    explain: 'If a package manager checks both private and public registries (or falls back publicly) for an unscoped internal name, an attacker publishes that name publicly with a higher semver (e.g., 99.0.0) to win resolution. Mitigate with scoped namespaces, internal-only feeds, and pinned lockfiles.',
  },
  {
    topic: 'CI/CD & Supply Chain',
    q: 'Following a maintainer handover like xz-utils, an upstream package ships hidden exfiltration code in version N+1. Which consumer control catches it best?',
    options: [
      'Running traditional signature-only antivirus scans on corporate developer laptops during login',
      'Automated dependency-update PRs enforcing diff review, provenance checks, and lockfile audit gates',
      'Blocking outbound TCP port 25 traffic exclusively from isolated ephemeral build-runner subnets',
      'Verifying that the original upstream founder’s PGP key signed the initial major release years ago',
    ],
    answer: 1,
    explain: 'When an adversary takes over an upstream maintainer identity, the registry serves a legitimately published release. Consumer protection relies on staged update PRs, maintainer/commit provenance inspection, pinned digests, runtime/egress telemetry, and SBOM/diff review gates.',
  },
  {
    topic: 'CI/CD & Supply Chain',
    q: 'A platform team proposes cryptographically signing container images with Cosign/Sigstore. What does image signing guarantee—and what remains uncovered?',
    options: [
      'It proves the packaged binary libraries contain zero known CVEs and zero memory-safety weaknesses',
      'It proves artifact provenance and tamper resistance, not that underlying code is safe or bug-free',
      'It guarantees runtime isolation inside Kubernetes without needing seccomp or egress NetworkPolicies',
      'It encrypts container image layers inside memory solely while transiting untrusted carrier links',
    ],
    answer: 1,
    explain: 'Signatures confirm who produced an artifact and that it stayed unaltered after build (provenance and integrity). A signed image can still ship vulnerable dependencies or malicious upstream code—pair signing with SBOM generation, vulnerability scanning, and code review.',
  },

  // ---- Secrets & Keys (4) ----
  {
    topic: 'Secrets & Keys',
    q: 'A secret-scanning sweep detects the same active AWS access key hardcoded across 14 internal Git repositories. What does the count mean, and what comes first?',
    options: [
      'Repository count is irrelevant; rotate the secret once on schedule and archive the scanning alert',
      'Count measures spread and re-leak risk; rotate and revoke first, then purge copies and fix pipelines',
      'Finding 14 copies mathematically proves an external threat actor already misused the credential live',
      'No remediation is needed as long as all 14 Git repositories remain configured for private visibility',
    ],
    answer: 1,
    explain: 'Secret sprawl multiplies exposure across forks, developer laptops, backups, and CI caches. Even private repositories leak internally. Always revoke/rotate the active key first, review CloudTrail usage, scrub Git history and caches, and migrate workloads to short-lived IAM/OIDC roles.',
  },
  {
    topic: 'Secrets & Keys',
    q: 'Why does an annual static key-rotation policy fall short as a primary security control for high-privilege cloud workload credentials?',
    options: [
      'Annual cryptographic rotation costs substantially more compute overhead than automated quarterly swaps',
      'Leaked cloud keys face automated abuse in minutes, so 365-day keys leave an unbounded blast radius',
      'Major hyperscale cloud providers prohibit static rotation policies exceeding 180 consecutive days',
      'Credentials assigned to headless backend microservices cannot be rotated without rebuilding clusters',
    ],
    answer: 1,
    explain: 'Rotation cadence caps maximum exposure duration, but a year-long static key offers ample time for automated harvesting and abuse. Prefer eliminating long-lived keys altogether through short-lived STS tokens, workload identity federation (OIDC), and managed identities.',
  },
  {
    topic: 'Secrets & Keys',
    q: 'Alerts confirm an attacker is actively replaying a stolen OAuth session token without knowing the user’s password. Which containment stops them immediately?',
    options: [
      'Force a standard user password reset only, treating it as the highest-priority containment control',
      'Revoke refresh tokens, sessions, and OAuth grants immediately to sever the live bearer-token path',
      'Enroll the user in SMS-based MFA only, which automatically terminates every previously active token',
      'Delete the user directory object permanently, purging identity logs and active mailbox evidence trails',
    ],
    answer: 1,
    explain: 'Match containment to the stolen artifact. A bearer-token holder ignores password resets until the token expires or is revoked. Immediately revoke sign-in sessions, refresh tokens, and malicious grants (CAE speeds propagation), then reset credentials and investigate the theft vector.',
  },
  {
    topic: 'Secrets & Keys',
    q: 'An IAM hygiene audit reports 210 active cloud API keys older than two years, most lacking a documented owner. What is the systemic risk?',
    options: [
      'Purely regulatory paperwork findings; aged credentials enforce identical runtime boundaries as new ones',
      'Ownerless keys block safe revocation and act as permanent backdoors where past leaks never expire',
      'Legacy key hashes noticeably degrade IAM API authorization latency across regional cloud endpoints',
      'No operational risk exists unless those aged keys also hold interactive management-console passwords',
    ],
    answer: 1,
    explain: 'Every unowned long-lived key creates an unanswerable question ("who breaks if we disable this?"), paralyzing cleanup and letting historical leaks stay valid indefinitely. Inventory usage via CloudTrail/last-used metadata, assign owners, disable orphans, and move to ephemeral tokens.',
  },

  // ---- Device-Code & Token Attacks (4) ----
  {
    topic: 'Device-Code & Token Attacks',
    q: 'An employee enters an eight-character code on a Microsoft portal after a meeting lure; Entra logs a device-code sign-in from a hosting ASN. What is this?',
    options: [
      'Standard horizontal password spraying attempting to guess weak credentials against one target user',
      'Adversary-in-the-middle reverse-proxy phishing capturing browser cookies through a spoofed hostname',
      'Device-code phishing issuing the victim’s MFA-satisfied token directly to the attacker’s session',
      'Benign single sign-on federation triggered routinely by corporate mobile device enrollment clients',
    ],
    answer: 2,
    explain: 'Device-code phishing requires no password capture or reverse proxy: the attacker starts the flow and sends the user code, and the victim authenticates on the legitimate Microsoft page. Check for attacker-registered devices/PRTs, block unnecessary device-code flows via CA, and revoke tokens.',
  },
  {
    topic: 'Device-Code & Token Attacks',
    q: 'Why does a stolen Entra ID refresh token or Primary Refresh Token (PRT) often let an adversary maintain access well after initial incident cleanup?',
    options: [
      'Cloud identity standards legally forbid revoking active refresh tokens prior to 90-day audit cycles',
      'Short-lived access tokens expire fast, while refresh tokens silently mint fresh tokens for weeks',
      'Refresh tokens automatically re-encrypt themselves locally to evade standard revokeSignInSessions calls',
      'They cannot outlast cleanup, because every refresh token expires instantly alongside access tokens',
    ],
    answer: 1,
    explain: 'Access tokens expire in roughly an hour, but refresh tokens (and device-bound PRTs) silently re-mint fresh access tokens for days or weeks—generating NonInteractiveUserSignInLogs. Containment must revoke sessions, refresh tokens, and attacker-registered devices holding PRTs.',
  },
  {
    topic: 'Device-Code & Token Attacks',
    q: 'Adversary-in-the-middle (AiTM) reverse-proxy kits capture passwords, MFA prompts, and session cookies live. Which identity control defeats them structurally?',
    options: [
      'Increasing minimum corporate password complexity length beyond twenty mixed alphanumeric characters',
      'Deploying phishing-resistant FIDO2/passkey authentication bound cryptographically to the real origin',
      'Triggering additional push-notification MFA challenges whenever unfamiliar browser agents appear',
      'Maintaining static perimeter IP blocklists targeting popular commercial VPN and datacenter ranges',
    ],
    answer: 1,
    explain: 'AiTM proxies relay any replayable credential (passwords, TOTP, SMS, push approvals) in real time. Phishing-resistant FIDO2/WebAuthn passkeys sign an origin-bound challenge tied to the legitimate domain—preventing a lookalike proxy from obtaining a valid assertion.',
  },
  {
    topic: 'Device-Code & Token Attacks',
    q: 'Alerts reveal Microsoft Graph mail reads from an unrecognized third-party OAuth app consented by a user two weeks ago. What two issues must be closed?',
    options: [
      'Both the suspicious app and employee mistake end immediately once the enterprise app listing is deleted',
      'The active OAuth grant still reading mail, plus the original lure or session theft that won consent',
      'Only the external app registration matters; identifying how consent occurred belongs strictly to HR',
      'Zero live issues remain because user-consented apps inside commercial tenants inherit vetted status',
    ],
    answer: 1,
    explain: 'OAuth incidents demand two workstreams: stop ongoing access (disable service principal, revoke grants and user sessions, scope mail reads) and close the entry vector (phishing lure, AiTM session, or permissive user-consent policy) so the attacker cannot simply re-consent a second app.',
  },

  // ---- AI & SaaS Supply Chain (5) ----
  {
    topic: 'AI & SaaS Supply Chain',
    q: 'An enterprise AI agent connector holds tenant-wide "read all documents" privileges to answer employee Q&A. Which primary architectural risk emerges?',
    options: [
      'The underlying language model might occasionally hallucinate stylistic phrasing inside summaries',
      'Aggregated blast radius: indirect prompt injection (T1698) can pivot into broad data theft (T1700)',
      'Automated vector-indexing jobs consume higher API quota limits than standard human search queries',
      'Zero new exposure exists because the connector inherits ordinary read-only permissions for indexing',
    ],
    answer: 1,
    explain: 'Aggregation transforms one compromised connector or prompt-injected workflow into tenant-wide exposure. Under ATT&CK v20+, malicious instructions embedded in retrieved content map to Indirect Prompt Injection (T1698), driving AI-Enabled Exfiltration (T1700) via sanctioned tools.',
  },
  {
    topic: 'AI & SaaS Supply Chain',
    q: 'A red team embeds hidden instructions in a document causing an AI assistant to email its summary externally (T1698/T1700). What design lesson follows?',
    options: [
      'Enterprise AI assistants cannot be defended architecturally and should be prohibited across all teams',
      'Data can steer model execution, so enforce least-privilege scopes, egress limits, and human approval',
      'Prompt-injection risk applies solely when an enterprise AI agent holds Global Administrator roles',
      'Mitigating injection belongs solely to user training advising staff never to paste external text',
    ],
    answer: 1,
    explain: 'Because LLMs blur trusted instructions with untrusted data, safety cannot rely solely on system prompts. Enforce deterministic permission boundaries: scope read access narrowly, restrict external egress or send-mail tools (preventing T1700), and require human approval for side effects.',
  },
  {
    topic: 'AI & SaaS Supply Chain',
    q: 'A SaaS audit uncovers 340 third-party OAuth integrations with tenant data access accumulated over years. What is the sustainable remediation plan?',
    options: [
      'Revoke all 340 OAuth grants simultaneously today to establish a guaranteed zero-trust clean slate',
      'Leave all existing grants intact because employee self-consent implies operational business approval',
      'Tier grants by scope, data volume, and vendor risk; revoke stale apps and enforce admin consent',
      'Purchase expanded DLP licensing solely to passively log future exports without touching permissions',
    ],
    answer: 2,
    explain: 'Blanket revocation breaks critical business workflows, while ignoring the backlog leaves high-risk shadow OAuth intact. Prioritize review by scope sensitivity and data access, prune stale/unowned tail apps, require owner re-attestation, and shift future approvals to admin-consent workflows.',
  },
  {
    topic: 'AI & SaaS Supply Chain',
    q: 'A SaaS AI note-taking app requests tenant-wide Mail.Read, Files.ReadWrite.All, and Teams chat scopes. What is the defensible security review verdict?',
    options: [
      'Approve immediately, because modern collaborative AI tools universally require broad Graph access',
      'Reject as over-scoped: scopes violate least privilege and create disproportionate tenant breach risk',
      'Approve without scoping changes whenever the SaaS vendor operates as a publicly traded enterprise',
      'Approve conditionally after verifying the developer team enforces 14-character local user passwords',
    ],
    answer: 1,
    explain: 'Evaluate OAuth consent requests on scope-to-function proportionality. A personal note-taker does not require tenant-wide file writes or every mailbox. Vendor reputation does not neutralize downstream SaaS supply-chain compromise—demand scoped alternatives or reject the request.',
  },
  {
    topic: 'AI & SaaS Supply Chain',
    q: 'How does an AI-agent integration supply chain differ operationally from a traditional compiled-software supply chain for cloud SOC defenders?',
    options: [
      'It shares identical artifact mechanics; version tags and binary signatures solve both risk classes',
      'Runtime consent, mutable model behavior, and prompt data shift defenses to grant and action controls',
      'Natural-language agent workflows remove exploit paths by eliminating compiled binary dependencies',
      'Only vendor marketing vocabulary changes; identical static build-pipeline gates cover live agents',
    ],
    answer: 1,
    explain: 'Traditional software relies on immutable builds, versions, and signatures. AI agents acquire capabilities at runtime via OAuth/API tool grants, evolve without local release cycles, and process untrusted instructions in data—shifting defense to grant governance, sandboxing, and behavior monitoring.',
  },

  // ---- Azure Control Plane (4) ----
  {
    topic: 'Azure Control Plane',
    q: 'Azure Activity Log records a service principal "automation-deploy" granting subscription Contributor to a user. What is the right investigation path?',
    options: [
      'Close immediately because role assignments issued by service principals reflect benign IaC deploys',
      'Verify the grant against IaC code/PR history; absent from code, investigate principal compromise',
      'Ask the recipient user whether they requested Contributor access and close on verbal confirmation',
      'Disable the service principal unconditionally because automation should never modify Azure RBAC',
    ],
    answer: 1,
    explain: 'Legitimate IaC automation leaves a deterministic trace in Git commits, pull requests, and pipeline runs. A role assignment absent from source control signals either manual drift or a compromised deployment identity—pivot to recent SP sign-ins, secrets changes, and pipeline audit logs.',
  },
  {
    topic: 'Azure Control Plane',
    q: 'An Azure Activity Log alert flags a management-group role assignment granted to a newly invited external guest account. Why is the scope critical?',
    options: [
      'Scope depth has minimal security impact because Azure RBAC evaluates permissions per resource only',
      'Management-group grants cascade downward to every child subscription, multiplying tenant blast radius',
      'External Entra ID guest accounts cannot legally exercise Azure control-plane management group roles',
      'Single-subscription scopes grant broader directory authority than parent management-group bindings',
    ],
    answer: 1,
    explain: 'Azure RBAC inheritance flows strictly downward: a role assigned at a management group applies to every nested subscription, resource group, and resource. Guest accounts can hold Azure roles, so top-level grants must trigger immediate review, narrow scoping, and PIM time limits.',
  },
  {
    topic: 'Azure Control Plane',
    q: 'Azure ARM deployment history reveals a storage account key embedded in plaintext template parameters. What is the exposure and complete fix?',
    options: [
      'Cosmetic documentation drift only; ARM parameter histories remain encrypted away from all operators',
      'Readable by role holders in deployment records; rotate keys, use Key Vault refs, and scan templates',
      'A transient Azure portal rendering defect that warrants filing a support ticket without rotating keys',
      'Zero security concern because infrastructure templates remain classified separately from runtime data',
    ],
    answer: 1,
    explain: 'ARM deployment parameters persist inside deployment history and can be read by identities with deployment-read access. Rotate the exposed key immediately, replace plaintext inputs with Key Vault references or managed identities, and enforce CI template secret scanning.',
  },
  {
    topic: 'Azure Control Plane',
    q: 'Microsoft Sentinel alerts on a single "Microsoft.Authorization/elevateAccess/action" call in the Azure Activity Log. Why page on-call right away?',
    options: [
      'It represents a noisy Azure platform health probe invoked hourly across active resource providers',
      'It elevates a Global Admin to User Access Administrator at root scope, granting all-subscription power',
      'It updates only the caller’s personal Entra ID profile display attributes without altering RBAC',
      'It logs a deprecated read-only audit check unable to modify Azure assignments or tenant policies',
    ],
    answer: 1,
    explain: 'The `elevateAccess` action enables a Global Administrator to assume User Access Administrator at the root (`/`) scope across every subscription in the tenant. Legitimate use is strictly break-glass emergency recovery—verify a matching ticket/PIM record immediately or escalate as active takeover.',
  },

  // ---- AWS Depth (5) ----
  {
    topic: 'AWS Depth',
    q: 'GuardDuty fires "CredentialAccess:IAMUser/AnomalousBehavior" on a developer account. How should an analyst characterize that finding accurately?',
    options: [
      'Definitive confirmation that the IAM user’s static console password was cracked via brute force',
      'ML-detected baseline deviation in APIs or ASN—a high-value lead to verify, not a final verdict',
      'An underlying multi-tenant control-plane vulnerability inside the managed AWS IAM STS service',
      'An automated notice showing the developer exceeded regional API request throttling quotas briefly',
    ],
    answer: 1,
    explain: 'GuardDuty `AnomalousBehavior` findings compare API actions, caller ASNs, and user agents against learned baselines. Legitimate new workflows (migrations, travel, new SDKs) can also trigger them—pull raw CloudTrail events and verify change context before declaring compromise.',
  },
  {
    topic: 'AWS Depth',
    q: 'CloudTrail S3 data events are enabled on 1 critical bucket out of 40 production buckets. What honest audit-coverage statement can the SOC publish?',
    options: [
      'Full object-level S3 auditing is active estate-wide because one enabled selector covers the account',
      'Object reads and writes are logged for that one bucket only; the other 39 remain blind in CloudTrail',
      'Enabling data events on one bucket automatically cascades logging coverage across linked VPC buckets',
      'Missing selectors cause zero gap because Amazon S3 logs all object downloads to CloudTrail natively',
    ],
    answer: 1,
    explain: 'CloudTrail data events are explicitly scoped per resource (bucket, prefix, Lambda, DynamoDB table). Maintain an accurate telemetry coverage register: an incident hitting one of the 39 uncovered buckets cannot retroactively answer object-read questions unless server access logs existed.',
  },
  {
    topic: 'AWS Depth',
    q: 'IAM Access Analyzer flags a KMS key policy granting an external AWS account `kms:Decrypt` permission. Why is this high-severity exposure?',
    options: [
      'Informational noise only, because AWS KMS keys cannot cryptographically decrypt across account IDs',
      'External principals can decrypt protected secrets and snapshots directly without touching IAM logins',
      'Lower priority than public buckets, because AWS ignores external resource grants inside key policies',
      'Minimal exposure unless the external principal also holds the target account’s root MFA credential',
    ],
    answer: 1,
    explain: 'Unlike merely viewing policy metadata, granting an external principal `kms:Decrypt` (or `kms:*`) in a KMS key policy authorizes cross-account decryption of every object, EBS snapshot, or secret wrapped by that key. Validate legitimate partner need immediately and revoke stray grants.',
  },
  {
    topic: 'AWS Depth',
    q: 'An AWS Lambda function uses an unauthenticated public Function URL (`NONE` auth) paired with an execution role granting `s3:*` on `*`. What is the risk?',
    options: [
      'Minimal operational risk because serverless microVM sandboxes isolate functions from S3 data access',
      'Chained public-to-privileged path allowing anonymous internet callers to invoke broad S3 API rights',
      'Moderate risk only, because AWS restricts public Function URL calls strictly to the function author',
      'Zero data-theft exposure because AWS Lambda execution roles cannot invoke cross-service S3 actions',
    ],
    answer: 1,
    explain: 'Chained exposure multiplies severity: anyone on the internet can trigger the unauthenticated Function URL, turning any bug or flexible handler into an anonymous gateway holding full `s3:*` rights. Enforce `AWS_IAM` auth (or remove public exposure) and scope the role to specific buckets/actions.',
  },
  {
    topic: 'AWS Depth',
    q: 'Why does leaving IMDSv1 enabled on legacy EC2 instances let SSRF vulnerabilities escalate rapidly into stolen IAM workload credentials?',
    options: [
      'IMDSv1 exposes the instance metadata endpoint directly over a public internet-routable IPv4 subnet',
      'IMDSv1 answers bare GET calls without IMDSv2’s session-token PUT header or hop-limit restriction',
      'IMDSv1 generates permanent static root credentials that never expire inside instance metadata space',
      'The SSRF-to-metadata credential chain affects Windows Server EC2 workloads exclusively by design',
    ],
    answer: 1,
    explain: 'IMDSv1 serves temporary role credentials to any local GET hitting `169.254.169.254`, making it trivial to exploit via SSRF. Enforcing IMDSv2 requires a session-token `PUT` request carrying `X-aws-ec2-metadata-token-ttl-seconds` plus a hop limit of `1` to block proxy and container SSRF hops.',
  },

  // ---- Cloud Operations (5) ----
  {
    topic: 'Cloud Operations',
    q: 'A major cloud provider suffers a regional outage. Which architectural and SOC practice best prevents availability chaos from turning into a security failure?',
    options: [
      'Switching the SIEM workspace into verbose debug logging until all regional APIs recover normally',
      'Tested multi-AZ/multi-region failover with documented degraded controls, avoiding improvised bypasses',
      'Halting all incident-response coordination while awaiting vendor status-page recovery declarations',
      'Silencing high-severity security detections tenant-wide to eliminate alert noise during recovery',
    ],
    answer: 1,
    explain: 'Outages tempt operators into rushed workarounds—disabled firewall rules, shared break-glass keys, or silenced alerts—that create prime adversary cover. Documented, tested multi-AZ/multi-region failover plans paired with clear degraded-control runbooks protect availability and security.',
  },
  {
    topic: 'Cloud Operations',
    q: 'A FinOps billing alert flags a sudden 900 GB egress spike to an unusual cloud region before SIEM rules trigger. Why does finance sometimes spot theft first?',
    options: [
      'Regional privacy regulations mandate routing automated cloud billing forecasts straight to SOC queues',
      'Bulk exfiltration and egress cost spikes measure identical outbound bytes—a cross-team signal worth wiring',
      'Pure coincidence only, because cloud cost-management meters never reflect data-plane transfer volume',
      'Cloud vendors intentionally forward security exfiltration alerts exclusively to customer billing admins',
    ],
    answer: 1,
    explain: 'Outbound data transfer feeds two audiences: FinOps tracks anomalous spend while the SOC tracks anomalous exfiltration. Integrating sharp egress cost-anomaly alerts (AWS Cost Anomaly Detection, Azure Cost Management, GCP Billing) into SOC triage catches bulk theft missed by static rules.',
  },
  {
    topic: 'Cloud Operations',
    q: 'During a severe identity outage, responders invoke an Entra ID or AWS emergency break-glass account. Which controls keep break-glass access safe?',
    options: [
      'Zero extra oversight is required because break-glass accounts remain inactive during normal quarters',
      'Dedicated non-daily accounts with hardware MFA, automatic SOC paging, time bounds, and post-use audit',
      'Storing one shared complex password string inside a team wiki page accessible to all shift engineers',
      'Provisioning ad-hoc Global Admin accounts on demand whenever major incident bridges run behind plan',
    ],
    answer: 1,
    explain: 'Break-glass accounts deliberately prioritize recovery availability, so security rests on surrounding governance: isolated non-daily identities protected by FIDO2/hardware keys, instant high-severity alerts on any sign-in, strict exclusion documentation, and mandatory post-use forensic review.',
  },
  {
    topic: 'Cloud Operations',
    q: 'A CSPM scan flags a public IP on a cloud database. The owner replies, "Relax—our security group restricts inbound access to office IPs." Best assessment?',
    options: [
      'Close permanently as resolved, because static security-group allow-lists eliminate public exposure',
      'Log conditional exception risk with owner, expiry, and re-validation—office NATs and rules drift fast',
      'Mark the CSPM alert invalid, since posture scanners cannot interpret attached security-group rules',
      'Accept public database exposure indefinitely provided the engine listens on a nonstandard TCP port',
    ],
    answer: 1,
    explain: 'Compensating controls rely on fragile assumptions: corporate NAT IPs change, remote contractors need exceptions, and rules broaden silently. Document an explicit time-boxed risk exception with an owner and review trigger, while planning migration behind private endpoints/bastions.',
  },
  {
    topic: 'Cloud Operations',
    q: 'An AWS org trail logs to a central archive, yet one member account’s separate trail (capturing extra data events) stopped last quarter. What is the impact?',
    options: [
      'Zero forensic impact, because organizational trails automatically replicate every member-trail selector',
      'Potential evidence gap for unique data/regional events in that window; record coverage per trail',
      'Historical records from the disabled trail automatically backfill into the central org bucket nightly',
      'Disabled CloudTrail trails continue streaming management and data events silently for 90 bonus days',
    ],
    answer: 1,
    explain: 'Telemetry coverage is strictly per source and per time window. Org trails and member trails frequently diverge on data events, Insights, or KMS selectors. Maintain a coverage register recording exact selectors and retention tiers (just like Sentinel Analytics vs. Data Lake tiers).',
  },

  // ---- Data Exposure (4) ----
  {
    topic: 'Data Exposure',
    q: 'A misconfigured bucket containing 40,000 objects is found publicly readable. Which evidence establishes whether to report a breach versus mere exposure?',
    options: [
      'The assigned default storage tier class determining whether objects resided on hot or archive media',
      'Access logs showing unauthorized reads, object data sensitivity, and exact duration of public access',
      'The primary AWS or Azure deployment region selected solely for customer latency optimization metrics',
      'Whether default server-side SSE-S3 encryption was enabled across objects stored inside that bucket',
    ],
    answer: 1,
    explain: 'Default server-side encryption decrypts transparently for authorized callers—including "public" when policy allows—so it does not prevent exposure. Legal and executive impact reporting depends on three facts: exposure window, sensitivity of objects present, and access-log proof of reads.',
  },
  {
    topic: 'Data Exposure',
    q: 'Security architecture mandates WORM Object Lock / immutability on central cloud audit-log archives. Which specific threat does immutability defeat?',
    options: [
      'Unauthorized read disclosure when an external attacker steals a read-only analytics IAM role key',
      'Tampering or premature deletion by a compromised admin credential inside the locked retention window',
      'Unexpected cross-region replication bandwidth charges generated by high-volume SIEM forwarding jobs',
      'Statutory legal-hold preservation obligations that apply strictly to on-premises tape backup systems',
    ],
    answer: 1,
    explain: 'WORM (Write-Once-Read-Many) Object Lock (compliance mode) protects integrity and availability: even a compromised root or admin credential cannot overwrite or purge evidence before the retention timer expires. It does not block unauthorized reads, which require strict IAM/KMS controls.',
  },
  {
    topic: 'Data Exposure',
    q: 'A cloud DLP scan fires 12,000 alerts for suspected sensitive identifiers inside object storage. What is the most effective analyst triage workflow?',
    options: [
      'Declare 12,000 separate data breaches simultaneously and trigger external legal notices right away',
      'Sample to verify precision, group by bucket/owner/pipeline, fix top risk, and stop the root source',
      'Bulk-delete all 12,000 flagged storage objects immediately to eliminate potential regulatory fines',
      'Disable the DLP policy globally because high match counts automatically indicate broken regex tuning',
    ],
    answer: 1,
    explain: '12,000 homogeneous DLP matches almost always reflect one systematic data pipeline, backup export, or debug logger rather than 12,000 unrelated incidents. Validate false-positive rate via sampling, triage crown-jewel buckets first, and remediate the upstream generator.',
  },
  {
    topic: 'Data Exposure',
    q: 'Cross-account S3 access that "worked cleanly for years" suddenly throws AccessDenied with zero provider outage. What root cause should you inspect first?',
    options: [
      'An external attacker revoked cross-account access silently without writing any CloudTrail records',
      'Undocumented trust drift—edits to IAM/KMS policies, VPC endpoints, or condition keys like SourceVpce',
      'An unannounced S3 control-plane outage omitted intentionally from the provider’s public health feed',
      'Expired built-in storage object TTL counters deleting bucket ACL bindings after thirty-six months',
    ],
    answer: 1,
    explain: 'Long-lived cross-account access built via ad-hoc console edits breaks abruptly when either account updates a bucket policy, KMS key policy, SCP, VPC endpoint policy, or `aws:SourceVpce` condition. Treat unexpected breaks as an opportunity to codify cross-account trust in IaC.',
  },

  // ---- v72: count top-up (8) ----
  {
    topic: 'Identity & Sign-ins',
    q: 'An Entra ID sign-in record finishes successfully yet lists non-zero error code 50158. How should a SOC analyst interpret error 50158 in context?',
    options: [
      'A wrong-password failure indicating repeated credential guessing prior to an eventual admin override',
      'An external security challenge redirect (such as federation or step-up) read with its follow-on row',
      'A permanently disabled user account object attempting to replay cached legacy browser session cookies',
      'Confirmed multi-factor authentication bypass proving an adversary suppressed Conditional Access checks',
    ],
    answer: 1,
    explain: 'Entra ID error 50158 indicates an external security challenge (federated IdP, third-party MFA, or step-up flow) is in progress. It is an intermediate flow state, not a verdict—always inspect subsequent events sharing the same CorrelationId (wrong password is 50126).',
  },
  {
    topic: 'Identity & Sign-ins',
    q: 'Entra SigninLogs capture an IMAP4 legacy-auth login for an employee who exclusively uses modern Outlook and Teams. Why does this merit its own alert?',
    options: [
      'IMAP4 consumes slightly higher mailbox bandwidth than REST API calls inside Exchange Online clusters',
      'Legacy protocols bypass interactive MFA prompts, making them prime targets for password sprayers',
      'IMAP4 connections originate strictly from internal domain-joined hosts inside corporate offices',
      'Any single IMAP4 authentication event confirms full tenant compromise without inspecting post-login logs',
    ],
    answer: 1,
    explain: 'Legacy protocols (IMAP4, POP3, SMTP AUTH, older Basic Auth clients) cannot satisfy modern interactive MFA prompts and remain favorite spray vectors. Disable legacy auth tenant-wide via Conditional Access; any surviving attempt merits immediate review of source IP and session outcome.',
  },
  {
    topic: 'M365 & BEC',
    q: 'M365 Unified Audit Log records MailItemsAccessed events by the mailbox owner at 03:00 UTC from a foreign hosting ASN. What is the first priority?',
    options: [
      'Close the investigation quickly because activity attributed to the mailbox owner is benign by default',
      'Establish the auth path (token/IMAP) and intersect accessed message IDs with finance or HR mail',
      'Disconnect and re-provision the user’s Exchange Online mailbox archive to flush cached sessions',
      'Discard MailItemsAccessed events entirely because Exchange throttling renders them unreliable noise',
    ],
    answer: 1,
    explain: 'In BEC, stolen sessions impersonate the owner’s identity—so "owner accessed" proves nothing about human intent. Pivot via SessionId into Entra ID sign-ins to find how the session authenticated, and inspect MailItemsAccessed message sets for invoice, wire, or credential exposure.',
  },
  {
    topic: 'OAuth & Consent',
    q: 'Why does OAuth illicit consent phishing routinely bypass employee URL-checking awareness training far more effectively than classic password phishing?',
    options: [
      'Enterprise users routinely lack permission to view OAuth consent dialogs rendered by modern browsers',
      'Victims sign into the real Microsoft portal and see a genuine prompt; abuse hides in granted scopes',
      'Illicit consent dialogs display exclusively in encoded hexadecimal characters unreadable by employees',
      'URL training defeats password phishing and OAuth consent phishing identically across modern browsers',
    ],
    answer: 1,
    explain: 'In consent phishing, the authentication URL is legitimately Microsoft’s (`login.microsoftonline.com`), TLS is valid, and no password is stolen—the risk lies inside opaque permission scopes. Replace reliance on user vigilance with restricted user consent and admin-consent approval workflows.',
  },
  {
    topic: 'Hybrid Identity',
    q: 'Your organization deploys Entra Pass-through Authentication (PTA) agents on member servers. How must the SOC classify and monitor those agent hosts?',
    options: [
      'Classify them as low-sensitivity network relays requiring minimal endpoint or authentication logging',
      'Treat them as Tier-0 authentication chokepoints validating cloud passwords against on-prem AD live',
      'Exclude them from MFA enforcement rollouts because PTA natively replaces all second-factor prompts',
      'Monitor them only for outbound hash-table dumps because agents cache one-way hashes exclusively',
    ],
    answer: 1,
    explain: 'PTA agents sit directly inside the live hybrid authentication path between Microsoft Entra ID and on-premises AD. Compromising a PTA host enables password interception or authentication validation tampering—requiring Tier-0 hardening, no interactive logons, and dedicated process/DLL monitoring.',
  },
  {
    topic: 'Kubernetes & Containers',
    q: 'When hardening Kubernetes clusters against container-escape exploits, which defense-in-depth stack delivers practical, layered risk reduction?',
    options: [
      'Accept escape risk completely because shared-kernel containerization cannot enforce security bounds',
      'Non-root execution, dropped capabilities, seccomp profiles, read-only rootfs, and patched node kernels',
      'Installing traditional signature-based antivirus scanners inside every running ephemeral container pod',
      'Migrating solely to a private commercial container registry without modifying runtime pod policies',
    ],
    answer: 1,
    explain: 'Defense in depth stacks independent runtime barriers so a flaw in one layer meets another: runAsNonRoot, drop all Linux capabilities (add back only what is needed), enforce seccomp/AppArmor, mount read-only root filesystems, restrict host mounts, and patch the container runtime/kernel.',
  },
  {
    topic: 'Defender & XDR',
    q: 'Microsoft Defender XDR automatic attack disruption isolates a compromised server mid-intrusion. What actions remain required from the SOC analyst?',
    options: [
      'Close the incident immediately because automated disruption guarantees complete tenant eradication',
      'Confirm isolation held, preserve volatile evidence, validate AI summaries, and finish full scoping',
      'Disable automatic attack disruption globally to prevent unexpected future production interruptions',
      'Reimage and restore the isolated server from backup immediately before examining related identities',
    ],
    answer: 1,
    explain: 'Automatic attack disruption buys critical containment speed—it never replaces incident response. Verify containment succeeded, capture volatile forensics, validate any embedded Security Copilot summary against raw logs, and scope lateral hosts, cloud tokens, and entry vectors.',
  },
  {
    topic: 'Cloud Operations',
    q: 'An EC2 instance-profile role credential is actively executing unauthorized AWS API calls. Which containment sequence cuts access effectively?',
    options: [
      'Reset the EC2 guest OS administrator password immediately while keeping the attached IAM role live',
      'Isolate the instance, revoke/detach the role or apply a deny SCP, and invalidate active STS keys',
      'Delete the shared IAM role definition permanently across production, erasing role usage context',
      'Reboot the compromised EC2 instance cleanly so AWS refreshes cached credentials on the same host',
    ],
    answer: 1,
    explain: 'Instance-profile credentials are temporary STS tokens—OS password resets do not affect them, and rebooting merely hands compromised code fresh tokens. Contain at the IAM/network layer: isolate the host, detach or apply an inline deny/time-bound revoke policy (or SCP), then investigate.',
  },
]

export const CLOUD_EXAM: SocExam = balanceExam({
  id: 'cloud',
  name: 'CLOUD-401 Cloud & Identity Certification',
  difficulty: 'Hard',
  tier: 'L3',
  blurb: 'The CLOUD-401 certification exam, in two parts: 100 knowledge questions covering the actual curriculum — the cloud SOC model, Entra ID sign-in evidence, Conditional Access and PIM, Defender XDR, OAuth and consent abuse, AiTM and stolen sessions, M365 audit and BEC, AWS CloudTrail and GuardDuty, Azure control plane, Kubernetes and containers, CI/CD supply chain, secrets, device-code and token attacks, AI agents and SaaS supply chain, storage exposure and hybrid attack paths — plus 10 hands-on tenant-investigation cases (sign-in logs, audit trails, consent grants). 70% overall to pass. Grading is server-side; answers are never sent to the browser before you submit.',
  passPct: 0.7,
  xpPerCorrect: 8, // L3 — same XP per tier as the SOC-301 gate (v72 equal footing)
  questions: [...QUESTIONS, ...INV_CLOUD], // v53: + 5 tenant-investigation cases
})
