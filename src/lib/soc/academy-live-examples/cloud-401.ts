// ============================================================
// Academy Live Examples — CLOUD-401 (20 lessons · Cloud Specialist)
// Simulated artifacts aligned to SC-200 Oct 2026 blueprint, SAL2, SC-300 & AWS SCS-C02.
// Lazy-loaded only when a learner opens a CLOUD-401 lesson.
// ============================================================
import type { LiveExampleMap } from './types'

export const LIVE_EXAMPLES: LiveExampleMap = {
  'cloud-01': {
    title: 'Naming the three cloud evidence planes',
    format: 'table',
    source: 'Cloud Telemetry Plane Matrix (SIMULATED)',
    tier: 'Specialist',
    artifact: `PLANE        EXAMPLE LOG TABLE                   ANSWERS
Identity     Entra SigninLogs / IAM STS          Who logged in, MFA/CA, token replay
Management   AzureActivity / CloudTrail Mgmt     Who changed SG, trail, policy, RBAC
Data         S3 Data Events / Purview / Graph    Who actually read or copied sensitive files!`,
    spots: [
      { field: 'Data plane opt-in', value: 'Who actually read or copied', tone: 'signal', why: 'Management logs miss file downloads — enable Data Events / Purview explicitly!' },
      { field: 'Identity plane', value: 'Entra SigninLogs', tone: 'normal', why: 'Always anchor cloud incidents starting from the identity/token claim.' },
      { field: 'Management plane', value: 'CloudTrail Mgmt', tone: 'context', why: 'Records resource creation/policy changes, never object reads.' },
      { field: 'Purview / Graph', value: 'Purview / Graph', tone: 'pivot', why: 'Pivot here whenever checking mailbox or SharePoint exfiltration scope.' },
    ],
    steps: [
      'Declare which plane(s) your evidence covers before concluding anything.',
      'Join Identity session → Management policy change → Data object read.',
      'Check if Data Events are turned ON before claiming "zero data accessed".',
      'Document shared-responsibility gaps (e.g., hypervisor owned by vendor).',
    ],
    baseline: 'Critical cloud accounts log all three planes into an isolated security archive.',
    pivotQuery: { dialect: 'KQL', label: 'Verify all three Azure/Entra planes ingesting', query: 'union withsource=Tbl SigninLogs, AzureActivity, CloudAppEvents | where TimeGenerated > ago(24h) | summarize count() by Tbl' },
    trap: { myth: 'Turning on CloudTrail or Azure Activity logs every file download.', reality: 'Data-plane object reads are separate opt-in logs — empty mgmt logs never prove clean data.' },
    takeaway: 'Name the plane first (Identity / Management / Data) — join all three before calling scope closed.',
    tryView: { view: 'incidents', label: 'Review Cloud Planes' },
  },
  'cloud-02': {
    title: 'Decoding Entra ID SigninLogs error codes',
    format: 'table',
    source: 'Microsoft Entra ID SigninLogs (SIMULATED)',
    tier: 'Specialist',
    artifact: `TIME_UTC  USER        IP              RESULT  CA_STATUS  MEANING
08:01Z    r.singh     198.51.100.77   50126   notApplied Invalid password
08:04Z    r.singh     198.51.100.77   50074   failure    PWD CORRECT — MFA required!
08:05Z    r.singh     198.51.100.77   53003   failure    Blocked by Conditional Access
08:06Z    r.singh     198.51.100.77   0       success    AUTH SUCCEEDED (check token!)`,
    spots: [
      { field: '50074 -> PWD CORRECT', value: '50074', tone: 'signal', why: 'Attacker knew the password! Never treat 50074 like harmless 50126 typo noise.' },
      { field: '53003 CA block', value: '53003', tone: 'context', why: 'Conditional Access blocked that app/location — check whether another app succeeded!' },
      { field: '0 success 1m later', value: 'AUTH SUCCEEDED', tone: 'signal', why: 'Failure → success transition from the same external IP demands urgent eviction.' },
      { field: '198.51.100.77', value: '198.51.100.77', tone: 'pivot', why: 'Sweep non-interactive sign-ins and Purview Audit for this IP across the tenant.' },
    ],
    steps: [
      'Check interactive SigninLogs AND AADNonInteractiveUserSignInLogs.',
      'Read error codes accurately: 50126 bad pwd · 50074/50076 MFA req · 50199 interrupted · 53003 CA block.',
      'Correlate every failure burst for a follow-up 0 (success) from the same IP/ASN.',
      'Revoke refresh tokens before resetting password on any hit.',
    ],
    baseline: 'Normal remote staff return 0 from registered compliant devices/ISPs.',
    pivotQuery: { dialect: 'KQL', label: 'Find failure-to-success Entra transitions', query: 'SigninLogs | where TimeGenerated > ago(24h) | summarize Fails=countif(ResultType!="0"), Wins=countif(ResultType=="0") by UserPrincipalName, IPAddress | where Fails>=3 and Wins>=1' },
    trap: { myth: 'Every non-zero Entra ResultType means the password remained secret.', reality: '50074, 50076, and 53003 frequently fire *after* the attacker entered the correct password!' },
    takeaway: 'Look past ResultType != 0: 50074/53003 expose valid passwords; 0 right after means breach.',
    tryView: { view: 'triage', label: 'Triage Entra Sign-ins' },
  },
  'cloud-09': {
    title: 'Validating Conditional Access Report-only census & PIM',
    format: 'json',
    source: 'Entra ID CA Policy Audit (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "policy": "CA-Block-LegacyAuth-Prod",
  "state_change": "enabledForReportingButNotEnforced -> disabled",
  "actor": "admin.temp@meridianfreight.example",
  "breakglass_excluded": false,
  "would_block_7d": 14  // Check legacy SMTP/IMAP service accounts BEFORE enforcing!
}`,
    spots: [
      { field: 'state_change -> disabled', value: 'disabled', tone: 'signal', why: 'Weakening or disabling a Conditional Access policy is a P1 control-plane tamper signal!' },
      { field: 'breakglass_excluded: false', value: 'false', tone: 'signal', why: 'Forgetting break-glass exclusion risks total tenant lockout during outage or enforcement.' },
      { field: 'would_block_7d: 14', value: 'would_block_7d', tone: 'normal', why: 'Always run a Report-only would-block census before flipping any CA policy to On.' },
      { field: 'admin.temp', value: 'admin.temp', tone: 'pivot', why: 'Check PIM activation ticket & sign-in IP for admin.temp immediately.' },
    ],
    steps: [
      'Always alert on Conditional Access policy modifications/deletions/disables.',
      'Verify emergency break-glass accounts stay excluded and vault-monitored.',
      'Check PIM justification ticket for the administrator making the change.',
      'Deploy new CA rules in Report-only first and inspect ConditionalAccessPolicies hits.',
    ],
    baseline: 'CA changes proceed through PR/change board, Report-only validation, and named break-glass exclusions.',
    pivotQuery: { dialect: 'KQL', label: 'Alert on Conditional Access policy edits', query: 'AuditLogs | where OperationName has "conditional access policy" | project TimeGenerated, OperationName, InitiatedBy, TargetResources' },
    trap: { myth: 'Turning a new CA policy straight to "On" is safest during an attack.', reality: 'Without excluding break-glass and running a quick impact check, you can lock out your own responders.' },
    takeaway: 'Ship CA in Report-only first; page immediately on any CA disable or break-glass login.',
    tryView: { view: 'triage', label: 'Check CA Tamper Alerts' },
  },
  'cloud-10': {
    title: 'Using Defender XDR custom collection & Attack Disruption',
    format: 'json',
    source: 'Defender XDR Incident Stitch (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "incident_id": "XDR-7741",
  "workloads": ["Defender for Office 365", "Entra ID", "Defender for Endpoint", "Cloud Apps"],
  "auto_disruption": "ContainDevice (FIN-WS-09) + DisableUser (m.chen)",
  "sc200_note": "Verify custom data collection + email notification rules remain active"
}`,
    spots: [
      { field: 'auto_disruption', value: 'ContainDevice', tone: 'normal', why: 'Automatic Attack Disruption correlates cross-workload signals to halt active spread in seconds.' },
      { field: '4 correlated workloads', value: 'Defender for Endpoint', tone: 'context', why: 'Single stitched incident beats 14 disconnected alert tickets — verify stitch logic!' },
      { field: 'DisableUser (m.chen)', value: 'DisableUser', tone: 'signal', why: 'Confirm true positive before re-enabling m.chen; never blindly undo auto-containment.' },
      { field: 'custom data collection', value: 'custom data collection', tone: 'pivot', why: 'SC-200 Oct 2026 blueprint checks custom data collection & email alert notification health.' },
    ],
    steps: [
      'Review every correlated entity across Email, Identity, Endpoint, and Cloud Apps.',
      'Validate Automatic Attack Disruption actions before restoring user/device access.',
      'Confirm incident correlation did NOT erroneously merge two unrelated alerts.',
      'Audit custom XDR data collection & email notification routing periodically.',
    ],
    baseline: 'XDR handles fast containment; analysts validate scope, persistence, and root cause.',
    pivotQuery: { dialect: 'KQL', label: 'Inspect XDR AlertEvidence entities', query: 'AlertEvidence | where Timestamp > ago(24h) | summarize dcount(AlertId), make_set(EntityType) by AccountUpn, DeviceName' },
    trap: { myth: 'XDR Automatic Attack Disruption removes the need for manual hunting.', reality: 'It isolates active damage — analysts still eradicate OAuth persistence, InboxRules, and initial vector.' },
    takeaway: 'Trust XDR auto-containment to buy time — then validate correlation and eradicate every persistence hook.',
    tryView: { view: 'incidents', label: 'Inspect Correlated Incidents' },
  },
  'cloud-03': {
    title: 'Catching illicit OAuth consent & app-secret persistence',
    format: 'json',
    source: 'Entra ID AuditLogs (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1528', 'T1098.001'],
    artifact: `{
  "OperationName": "Consent to application",
  "TargetApp": "PdfViewerSync-Free (unverified publisher!)",
  "Permissions": "Mail.ReadWrite Files.ReadWrite.All offline_access",
  "User": "j.wong@meridianfreight.example",
  "note": "Zero password entered! Attacker holds refreshable API access."
}`,
    spots: [
      { field: 'offline_access + Mail.ReadWrite', value: 'Mail.ReadWrite', tone: 'signal', why: 'Grants long-lived silent API access to read/send mail and files even after MFA!' },
      { field: 'unverified publisher', value: 'unverified publisher!', tone: 'signal', why: 'External multi-tenant app lacking verified Microsoft publisher badge.' },
      { field: 'Files.ReadWrite.All', value: 'Files.ReadWrite.All', tone: 'signal', why: 'Enables bulk SharePoint/OneDrive exfiltration without touching a laptop.' },
      { field: 'Consent to application', value: 'Consent to application', tone: 'context', why: 'AuditLogs operation recording user- or admin-approved OAuth permission grants.' },
      { field: 'j.wong', value: 'j.wong', tone: 'pivot', why: 'Revoke enterprise app grant, check Graph API calls, and inspect tenant consent policy.' },
    ],
    steps: [
      'Spot broad delegated/application scopes (Mail.ReadWrite, Files.ReadWrite.All, offline_access).',
      'Revoke the OAuth grant AND delete/disable the rogue service principal across the whole tenant.',
      'Check MicrosoftGraphActivityLogs to measure exact files/emails read.',
      'Restrict user self-consent to verified publishers + admin-consent workflow.',
    ],
    baseline: 'Standard users cannot self-consent high-impact Mail/Files/Directory permissions.',
    pivotQuery: { dialect: 'KQL', label: 'Find risky OAuth consent grants', query: 'AuditLogs | where OperationName == "Consent to application" and TargetResources has_any ("Mail.Read","Files.ReadWrite","offline_access")' },
    trap: { myth: 'Resetting j.wong’s password kicks out the malicious OAuth app.', reality: 'OAuth refresh tokens (`offline_access`) survive password changes until the consent grant is revoked!' },
    takeaway: 'Treat illicit OAuth consents like persistent backdoors — revoke app grants and restrict user consent.',
    tryView: { view: 'triage', label: 'Check OAuth Alerts' },
  },
  'cloud-04': {
    title: 'Stopping AiTM session-cookie theft in the exact right order',
    format: 'log',
    source: 'Defender + Entra Correlation (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1539', 'T1550.004'],
    artifact: `09:00Z User clicks reverse-proxy phishing link (login.m365-secure.example)
09:01Z SigninLogs: user=a.patel status=0 ip=198.51.100.77 (AiTM proxy IP!)
09:02Z Non-interactive sign-in: SAME sessionId reused from 203.0.113.99 (different ASN!)
Action: [1] RevokeRefreshTokens  [2] Remove MFA backdoors  [3] Reset pwd  [4] Audit UAL`,
    spots: [
      { field: 'SAME sessionId, 2 ASNs', value: 'SAME sessionId', tone: 'signal', why: 'Session token captured by AiTM proxy replayed from a totally different network 60s later!' },
      { field: 'login.m365-secure.example', value: 'm365-secure.example', tone: 'signal', why: 'Classic reverse-proxy kit relaying real Microsoft login + MFA prompt live.' },
      { field: 'Revoke FIRST', value: 'RevokeRefreshTokens', tone: 'normal', why: 'Kills live cookie/refresh replay immediately before changing password.' },
      { field: '203.0.113.99', value: '203.0.113.99', tone: 'pivot', why: 'Check Purview Audit + Graph logs for all actions tagged to that sessionId.' },
    ],
    steps: [
      'Spot impossible/concurrent ASN reuse sharing one Entra sessionId / correlationId.',
      'Execute exact eviction order: Revoke sessions → Remove rogue MFA methods → Reset pwd → Remove persistence.',
      'Scope blast radius across MailItemsAccessed and OneDrive downloads.',
      'Upgrade high-risk roles to FIDO2 / device-bound passkeys (phishing-resistant!).',
    ],
    baseline: 'Device-bound FIDO2 keys cryptographically bind auth to origin domain, defeating AiTM proxies.',
    pivotQuery: { dialect: 'KQL', label: 'Hunt one SessionId used across multiple ASNs', query: 'SigninLogs | where TimeGenerated > ago(24h) | summarize ASNs=dcount(AutonomousSystemNumber), IPs=make_set(IPAddress) by SessionId, UserPrincipalName | where ASNs > 1' },
    trap: { myth: 'Push-approval Authenticator MFA stops AiTM reverse proxies.', reality: 'The attacker relays the live MFA prompt and steals the resulting session cookie right out of the stream.' },
    takeaway: 'SessionId jumping across ASNs = AiTM replay. Revoke tokens FIRST; deploy FIDO2 to prevent.',
    tryView: { view: 'triage', label: 'Work AiTM Alerts' },
  },
  'cloud-05': {
    title: 'Scoping M365 BEC via Purview eDiscovery & Graph logs',
    format: 'json',
    source: 'Purview + MicrosoftGraphActivityLogs (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1114.002'],
    artifact: `{
  "purview_ual": "New-InboxRule MoveToFolder='Conversation History' (hidden) + FileDownloaded=19",
  "ediscovery": "Content search isolated 12 emails containing SSN/invoice attachments",
  "graph_api": "GET /v1.0/users/ap@corp/messages?$filter=contains(subject,'wire') (HTTP 200)"
}`,
    spots: [
      { field: 'MoveToFolder=Conversation History', value: 'Conversation History', tone: 'signal', why: 'Hides warning replies from victims inside an ignored folder.' },
      { field: 'eDiscovery Content search', value: 'eDiscovery', tone: 'normal', why: 'SC-200 Oct 2026 blueprint workflow for scoping regulated PII inside exposed mailboxes.' },
      { field: 'MicrosoftGraphActivityLogs', value: 'GET /v1.0/users/', tone: 'signal', why: 'Exposes silent API-driven search for "wire" invoices beyond basic mailbox logins.' },
      { field: 'FileDownloaded=19', value: 'FileDownloaded=19', tone: 'pivot', why: 'List exact 19 SharePoint/OneDrive files to feed Legal/privacy breach review.' },
    ],
    steps: [
      'Pull Purview Unified Audit Log for inbox rules, forwarding, and FileDownloaded events.',
      'Query MicrosoftGraphActivityLogs for bulk API searches targeting "wire/invoice/payroll".',
      'Use Purview eDiscovery Content search to quantify exposed PII/regulated files cleanly.',
      'Export legal-hold evidence before resetting mailbox settings.',
    ],
    baseline: 'Standard staff access messages via Outlook/web client, never bulk Graph regex filtering for "wire".',
    pivotQuery: { dialect: 'KQL', label: 'Hunt Graph API searches for wire/invoice mail', query: 'MicrosoftGraphActivityLogs | where RequestUri has_any ("messages","drive/root") and RequestUri has_any ("wire","invoice","bank") | project TimeGenerated, UserId, IPAddress, RequestUri, ResponseStatusCode' },
    trap: { myth: 'Checking SigninLogs alone tells you what a BEC attacker saw.', reality: 'Only Purview Audit (MailItemsAccessed/FileDownloaded) and Graph logs prove data access scope.' },
    takeaway: 'Pair Purview Audit + eDiscovery Content search + Graph API logs to scope every M365 BEC.',
    tryView: { view: 'mail', label: 'Scope BEC Cases' },
  },
  'cloud-06': {
    title: 'Reading the AWS CloudTrail intrusion verb sequence',
    format: 'json',
    source: 'AWS CloudTrail · us-east-1 (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1087.004', 'T1580'],
    artifact: `{"t":"03:00Z","eventName":"GetCallerIdentity","user":"AKIA...7F2","ip":"198.51.100.88"}
{"t":"03:01Z","eventName":"ListBuckets","user":"AKIA...7F2","ip":"198.51.100.88"}
{"t":"03:02Z","eventName":"CreateUser","requestParameters":{"userName":"svc-sys-health"},"ip":"198.51.100.88"}
{"t":"03:02Z","eventName":"AttachUserPolicy","policyArn":"arn:aws:iam::aws:policy/AdministratorAccess"}`,
    spots: [
      { field: 'GetCallerIdentity -> ListBuckets', value: 'GetCallerIdentity', tone: 'context', why: 'First command stolen keys run: "who am I and what can I access?"' },
      { field: 'CreateUser svc-sys-health', value: 'svc-sys-health', tone: 'signal', why: 'Blends into service naming to build stealth IAM persistence.' },
      { field: 'AdministratorAccess attach', value: 'AdministratorAccess', tone: 'signal', why: 'Immediate privilege escalation — treat account as fully compromised!' },
      { field: '198.51.100.88', value: '198.51.100.88', tone: 'pivot', why: 'Deactivate AKIA...7F2 AND delete svc-sys-health after capturing full event trail.' },
    ],
    steps: [
      'Read the classic verb chain: WhoAmI (GetCallerIdentity) → Enum → Persist (CreateUser/AccessKey) → Escalate.',
      'Check if CloudTrail tamper calls (StopLogging) ran nearby.',
      'Disable compromised keys AND hunt newly created IAM users/roles/policies.',
      'Confirm org SCPs block leaving Organization or deleting security logs.',
    ],
    baseline: 'IAM users and policies change strictly through version-controlled Terraform/CI pipelines.',
    pivotQuery: { dialect: 'SPL', label: 'Find all IAM actions from suspect key', query: 'index=cloudtrail userIdentity.accessKeyId="AKIA*7F2" | table _time, eventName, awsRegion, sourceIPAddress, errorCode | sort _time' },
    trap: { myth: 'Disabling the leaked AKIA key evicts the attacker.', reality: 'The attacker already created svc-sys-health with AdministratorAccess — remove all downstream persistence!' },
    takeaway: 'In CloudTrail, watch the 4-step chain: GetCallerIdentity → List → Create → AttachPolicy.',
    tryView: { view: 'incidents', label: 'Investigate AWS Sequence' },
  },
  'cloud-11': {
    title: 'Spotting Azure RBAC escalation & Activity Log tampering',
    format: 'json',
    source: 'AzureActivity · Subscription Prod (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1098', 'TA0005'],
    artifact: `{"op":"Microsoft.Authorization/roleAssignments/write","role":"Owner","scope":"/subscriptions/sub-01","caller":"ops.ext@corp.example","ip":"203.0.113.71"}
{"op":"Microsoft.Insights/diagnosticSettings/delete","resource":"sub-01-diag","caller":"ops.ext@corp.example"}`,
    spots: [
      { field: 'Owner role assignment', value: 'Owner', tone: 'signal', why: 'Subscription-wide Owner write outside PIM grants full control over every VM and key vault.' },
      { field: 'diagnosticSettings/delete', value: 'diagnosticSettings/delete', tone: 'signal', why: 'Turns off streaming log collection — classic Azure defense impairment (TA0005)!' },
      { field: 'AzureActivity operation', value: 'Microsoft.Authorization/roleAssignments/write', tone: 'context', why: 'Management-plane control log (pair with AzureDiagnostics/Data Plane for KeyVault reads).' },
      { field: 'ops.ext', value: 'ops.ext', tone: 'pivot', why: 'Trace caller Entra sign-ins and revert rogue Owner assignment + re-enable diag via Azure Policy.' },
    ],
    steps: [
      'Alert on Owner/User Access Administrator RBAC writes outside approved PIM/IaC pipelines.',
      'Detect diagnosticSettings/delete or activityLogAlerts/delete instantly.',
      'Use Azure Policy (SC-200 Oct 2026 blueprint) to auto-remediate diagnostic settings across subscriptions.',
      'Revoke caller sessions and inspect Key Vault/Storage data-plane access logs.',
    ],
    baseline: 'Standing subscription Owner grants are zero; Azure Policy enforces diagnostic forwarding.',
    pivotQuery: { dialect: 'KQL', label: 'Hunt Owner/UAA writes & diagnostic deletes', query: 'AzureActivity | where OperationNameValue has_any ("roleAssignments/write","diagnosticSettings/delete") and ActivityStatusValue == "Success"' },
    trap: { myth: 'Removing Azure VM logs doesn’t matter because Defender runs locally.', reality: 'Deleting diagnostic settings blinds SIEM correlation across Key Vault, Storage, and ARM.' },
    takeaway: 'Guard RBAC Owner writes and diagnosticSettings deletes — enforce forwarding with Azure Policy.',
    tryView: { view: 'detections', label: 'Monitor Cloud Guardrails' },
  },
  'cloud-12': {
    title: 'Separating CSPM posture risk from live runtime alerts',
    format: 'table',
    source: 'Defender for Cloud Queue (SIMULATED)',
    tier: 'Specialist',
    artifact: `TYPE     FINDING                                         QUEUE        SLA
Posture  Storage account allows TLS 1.1 (no access)      Backlog/CSPM 30 days
Runtime  Suspicious crypto-miner spawned in AKS pod      SOC P1!      < 15 min!
Posture  NSG allows TCP/22 from 0.0.0.0/0 (exposed!)     Urgent fix   24 hours`,
    spots: [
      { field: 'Runtime crypto-miner', value: 'crypto-miner spawned', tone: 'signal', why: 'Active compromise right now — page SOC immediately!' },
      { field: 'TLS 1.1 posture', value: 'TLS 1.1', tone: 'normal', why: 'Configuration hygiene belongs in platform engineering backlog, NOT waking on-call SOC.' },
      { field: 'NSG 0.0.0.0/0 SSH', value: '0.0.0.0/0', tone: 'pivot', why: 'Pair posture exposure with VPC/NSG flow logs to verify nobody already got in!' },
      { field: 'Backlog/CSPM', value: 'Backlog/CSPM', tone: 'context', why: 'Routing posture findings into SOC P1 queue causes catastrophic alert fatigue.' },
    ],
    steps: [
      'Split CSPM posture recommendations (risk tomorrow) from runtime threat alerts (breach today).',
      'Elevate posture issues to urgent check when combined with internet exposure or KEV.',
      'Enable JIT VM Access so management ports close automatically.',
      'Keep remediation tickets mapped to resource owner teams.',
    ],
    baseline: 'SOC queues hold active runtime threats; platform teams burn down CSPM posture scores weekly.',
    pivotQuery: { dialect: 'KQL', label: 'Filter live High/Med Defender for Cloud runtime alerts', query: 'SecurityAlert | where ProviderName == "MDC" and AlertSeverity in ("High","Medium") | project TimeGenerated, AlertName, CompromisedEntity, Tactics' },
    trap: { myth: 'Forward every Defender for Cloud recommendation straight into the SOC queue.', reality: 'Hundreds of hygiene items bury genuine runtime intrusions instantly.' },
    takeaway: 'Posture = engineering backlog; Runtime = live SOC queue (bridge the two on internet exposure!).',
    tryView: { view: 'vulns', label: 'Review Posture vs Runtime' },
  },
  'cloud-13': {
    title: 'Checking AWS S3 Data Events vs CloudTrail Management',
    format: 'json',
    source: 'AWS S3 Audit Gap Analysis (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1530'],
    artifact: `{
  "management_trail": "PutBucketAcl (public-read set at 04:01Z) — OBSERVED",
  "s3_data_events":   "DISABLED on bucket customer-exports-prod! (0 rows!)",
  "guardduty":        "Policy:S3/BucketAnonymousAccessGranted (Severity: High)",
  "honest_conclusion":"Exposure PROVEN; exfiltration UNKNOWN (data events missing!)"
}`,
    spots: [
      { field: 'PutBucketAcl public-read', value: 'public-read', tone: 'signal', why: 'Control-plane change opened the bucket to the entire internet.' },
      { field: 's3_data_events DISABLED', value: 'DISABLED', tone: 'signal', why: 'Zero GetObject rows means you CANNOT prove nobody downloaded the bucket!' },
      { field: 'exfiltration UNKNOWN', value: 'UNKNOWN', tone: 'normal', why: 'Gold-standard honest scoping — never declare "zero theft" over missing telemetry.' },
      { field: 'BucketAnonymousAccess', value: 'BucketAnonymousAccessGranted', tone: 'pivot', why: 'Revert ACL, enable S3 Block Public Access, check server access logs if enabled.' },
    ],
    steps: [
      'Confirm management-plane exposure event AND immediate remediation (Block Public Access).',
      'Check if S3 Data Events or S3 Server Access Logs were enabled BEFORE calling data safe.',
      'Correlate with GuardDuty findings (remember GuardDuty summarizes; raw logs verify).',
      'Report "Exposure proven, exfiltration unverified due to missing Data Events" clearly.',
    ],
    baseline: 'Sensitive production buckets enforce S3 Block Public Access + S3 Data Events logging.',
    pivotQuery: { dialect: 'CLI', label: 'Check AWS S3 Public Access Block & logging', query: 'aws s3api get-public-access-block --bucket customer-exports-prod && aws s3api get-bucket-logging --bucket customer-exports-prod' },
    trap: { myth: 'Zero GetObject entries in CloudTrail proves no files were stolen.', reality: 'Standard CloudTrail excludes S3 Data Events — you must check enrollment first.' },
    takeaway: 'Exposure ≠ Exfiltration; missing S3 Data Events means theft is Unknown, not Clean.',
    tryView: { view: 'triage', label: 'Check Cloud Exposure' },
  },
  'cloud-14': {
    title: 'Reading cross-account AssumeRole chains & SCP caps',
    format: 'json',
    source: 'AWS STS + Org SCP Trace (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1550.001'],
    artifact: `{
  "hop1": "External vendor role -> AssumeRole (NO ExternalId condition! — confused deputy!)",
  "hop2": "Assumed role tried ec2:TerminateInstances in prod -> AccessDenied by Org SCP!",
  "check": "IAM policy allowed *, yet Organization SCP explicit Deny stopped damage"
}`,
    spots: [
      { field: 'NO ExternalId', value: 'NO ExternalId', tone: 'signal', why: 'Missing ExternalId allows confused-deputy cross-account hijacking via shared SaaS vendor.' },
      { field: 'Org SCP explicit Deny', value: 'explicit Deny', tone: 'normal', why: 'SCP caps override even full IAM AdministratorAccess — strongest cloud guardrail!' },
      { field: 'AssumeRole', value: 'AssumeRole', tone: 'pivot', why: 'Trace full role chain back to original sourceAccount & sourceIPAddress.' },
      { field: 'AccessDenied', value: 'AccessDenied', tone: 'context', why: 'Stopped attempt still proves unauthorized intent — investigate the caller session!' },
    ],
    steps: [
      'Walk multi-hop AssumeRole chains backward to the originating principal and IP.',
      'Require sts:ExternalId conditions on every third-party cross-account trust policy.',
      'Remember SCPs act as max-permission guardrails (never grant permissions alone).',
      'Investigate repeated AccessDenied calls from assumed roles (recon/confused deputy).',
    ],
    baseline: 'Third-party vendor trusts enforce strict ExternalId + least-privilege read scopes + Org SCP guardrails.',
    pivotQuery: { dialect: 'SPL', label: 'Trace cross-account AssumeRole denials', query: 'index=cloudtrail eventName="AssumeRole" errorCode="AccessDenied" | stats count by userIdentity.accountId, requestParameters.roleArn, sourceIPAddress' },
    trap: { myth: 'IAM Admin Allow overrides an AWS Organization SCP Deny.', reality: 'An explicit Deny in an SCP ALWAYS wins — even against root/admin IAM policies.' },
    takeaway: 'Guard cross-account trusts with ExternalId and lock blast radius with Org SCP explicit Denies.',
    tryView: { view: 'incidents', label: 'Trace IAM Role Chains' },
  },
  'cloud-15': {
    title: 'Spotting container escape clues in Kubernetes audit logs',
    format: 'json',
    source: 'EKS/AKS/GKE K8s Audit Log (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1609', 'T1611'],
    artifact: `{"verb":"create","objectRef":{"resource":"pods","namespace":"prod"},"requestObject":{"spec":{"containers":[{"securityContext":{"privileged":true},"volumeMounts":[{"mountPath":"/host"}]}]}}}
{"verb":"create","objectRef":{"resource":"pods","subresource":"exec","name":"dbg-1"},"user":{"username":"system:serviceaccount:dev:ci"}}`,
    spots: [
      { field: 'privileged: true + /host', value: '"privileged":true', tone: 'signal', why: 'Mounting host root `/` inside a privileged container yields immediate node takeover!' },
      { field: 'pods/exec from ci SA', value: '"subresource":"exec"', tone: 'signal', why: 'Interactive shell opened in prod by a dev CI service account.' },
      { field: 'namespace prod', value: '"namespace":"prod"', tone: 'context', why: 'Cross-namespace leap from dev SA into prod namespace violates least privilege.' },
      { field: 'dbg-1', value: 'dbg-1', tone: 'pivot', why: 'Inspect image digest, source IP, and node logs before deleting ephemeral pod (capture state first!).' },
    ],
    steps: [
      'Alert on privileged containers, hostPath `/`, hostPID/hostNetwork, and ClusterRoleBinding edits.',
      'Capture logs, container filesystem diff, and image digest before Kubernetes garbage-collects the pod.',
      'Revoke the dev CI ServiceAccount token and tighten PodSecurity Admission (`restricted`).',
      'Audit neighboring pods and cloud node IAM instance metadata.',
    ],
    baseline: 'Production namespaces enforce PodSecurity `restricted` with zero privileged mounts or dev execs.',
    pivotQuery: { dialect: 'SPL', label: 'Hunt privileged pod creation in K8s audit', query: 'index=k8s_audit verb="create" objectRef.resource="pods" "privileged":true | table _time, user.username, objectRef.namespace, sourceIPs{}' },
    trap: { myth: 'Deleting the suspect pod safely finishes K8s incident response.', reality: 'Containers are ephemeral — deleting kills volatile evidence while Deployment controllers just respawn it!' },
    takeaway: 'Guard privileged/hostPath/exec verbs in K8s audit — snapshot ephemeral evidence before deleting pods.',
    tryView: { view: 'triage', label: 'Inspect K8s Alerts' },
  },
  'cloud-16': {
    title: 'Validating container image signatures, SBOM & drift',
    format: 'json',
    source: 'Registry + Admission Audit (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "event": "Image pushed to prod-registry/payments:latest (DIGEST CHANGED!)",
  "cosign_signature": "MISSING (unsigned push!)",
  "source_ip": "198.51.100.77 (NOT CI runner pool!)",
  "sbom_delta": "New crypto/libcurl binary added outside PR history"
}`,
    spots: [
      { field: 'unsigned push :latest', value: 'MISSING (unsigned push!)', tone: 'signal', why: 'Mutable :latest tag overwritten with an unsigned image bypassing admission control.' },
      { field: 'non-CI source_ip', value: '198.51.100.77', tone: 'signal', why: 'Direct human/external push straight into production container registry!' },
      { field: 'sbom_delta', value: 'New crypto/libcurl', tone: 'pivot', why: 'Compare SBOM diff to trace injected malicious layer across running clusters.' },
      { field: 'DIGEST CHANGED', value: 'DIGEST CHANGED!', tone: 'context', why: 'Always pin production deployments by immutable sha256 digest, never `:latest`.' },
    ],
    steps: [
      'Pin images by immutable SHA-256 digest — never floating `:latest` tags.',
      'Require Sigstore/Cosign signature verification inside cluster admission controller.',
      'Diff SBOM layers against verified CI build provenance.',
      'Rotate registry push tokens and roll back nodes pulling the unsigned digest.',
    ],
    baseline: '100% of prod registry pushes originate strictly from signed CI builders.',
    pivotQuery: { dialect: 'CLI', label: 'Verify Cosign image signature', query: 'cosign verify --certificate-identity-regexp="github.com/org/*" prod-registry/payments@sha256:...' },
    trap: { myth: 'Image name `payments:v2.1` proves it matches last week’s audited image.', reality: 'Mutable tags can be silently overwritten — only the SHA-256 digest + signature guarantee integrity.' },
    takeaway: 'Pin immutable digests, require CI signatures, and alert on any non-CI registry push.',
    tryView: { view: 'vulns', label: 'Audit Supply Chain' },
  },
  'cloud-17': {
    title: 'Catching GitHub Actions pull_request_target PPE (T1195)',
    format: 'yaml',
    source: 'CI/CD Workflow Security Review (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1195'],
    artifact: `on:
  pull_request_target:   # <-- RUNS WITH BASE REPO SECRETS!
jobs:
  test:
    steps:
      - uses: actions/checkout@v4
        with:
          ref: \${{ github.event.pull_request.head.sha }}  # <-- UNTRUSTED FORK CODE!
      - run: npm test  # Fork modifies package.json scripts -> exfils PROD_AWS_KEY!`,
    spots: [
      { field: 'pull_request_target + head.sha', value: 'pull_request_target:', tone: 'signal', why: 'Classic Poisoned Pipeline Execution (T1195): executes untrusted fork code WITH production secrets!' },
      { field: 'head.sha checkout', value: 'head.sha', tone: 'signal', why: 'Checking out PR head code overrides the safe base-branch guarantee.' },
      { field: 'PROD_AWS_KEY', value: 'PROD_AWS_KEY', tone: 'pivot', why: 'Assume every secret mounted in that runner is stolen — rotate immediately!' },
      { field: 'npm test', value: 'npm test', tone: 'context', why: 'Arbitrary scripts inside package.json/Makefile run automatically during tests.' },
    ],
    steps: [
      'Flag any workflow combining `pull_request_target` with external PR head checkout.',
      'Replace with standard `pull_request` (zero secrets exposed to forks) or strict maintainer label gate.',
      'Rotate EVERY secret/OIDC role accessible during affected runs.',
      'Audit workflow runner egress logs for stolen token exfiltration.',
    ],
    baseline: 'External fork PR checks run strictly without repo secrets or write-scoped GITHUB_TOKEN.',
    pivotQuery: { dialect: 'Audit', label: 'Scan workflows for pull_request_target PPE', query: 'rg -n "pull_request_target" .github/workflows/ -A 15' },
    trap: { myth: 'Fork PRs can never read repository secrets in CI.', reality: '`pull_request_target` explicitly grants secrets — checking out fork `head.sha` hands them straight over.' },
    takeaway: 'Never mix `pull_request_target` with checking out `pull_request.head.sha` — rotate secrets if exposed.',
    tryView: { view: 'detections', label: 'Check CI/CD Rules' },
  },
  'cloud-18': {
    title: 'Detecting leaked static secrets & emergency rotation',
    format: 'log',
    source: 'Secret Scanner + CloudTrail (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1552.001'],
    artifact: `15:02Z SECRET_SCAN: Hardcoded AWS key AKIA...9Q1 found in public commit (org/docs)
15:04Z CLOUDTRAIL:  Key AKIA...9Q1 used from 198.51.100.55 (2 min AFTER push! Automated bot!)
Action: Revoke key -> audit 30d CloudTrail -> check persistence -> migrate to OIDC!`,
    spots: [
      { field: '2 min AFTER push', value: '2 min AFTER push!', tone: 'signal', why: 'Automated credential harvesters scrape public Git commits in seconds — git revert alone fails!' },
      { field: '198.51.100.55', value: '198.51.100.55', tone: 'pivot', why: 'Check every API call executed by AKIA...9Q1 (especially IAM/S3/STS).' },
      { field: 'migrate to OIDC', value: 'migrate to OIDC!', tone: 'normal', why: 'Short-lived workload identity federation eliminates static key debt permanently.' },
      { field: 'org/docs', value: 'org/docs', tone: 'context', why: 'Even "low-risk docs repos" accidentally embed prod keys in examples or logs.' },
    ],
    steps: [
      'Assume instant compromise — revoke/deactivate the secret FIRST (never just force-push delete!).',
      'Audit CloudTrail/AuditLogs backward AND forward from commit timestamp.',
      'Check if attacker created secondary IAM users/keys/tokens.',
      'Replace static keys with short-lived OIDC / Managed Identities + pre-commit secret scanning.',
    ],
    baseline: 'Zero long-lived cloud keys live in source repos, Slack, tickets, or developer .env backups.',
    pivotQuery: { dialect: 'SPL', label: 'Audit every API call made by leaked key', query: 'index=cloudtrail userIdentity.accessKeyId="AKIA*9Q1" | stats count values(sourceIPAddress) by eventName' },
    trap: { myth: 'Running `git push --force` removes the leaked key safely.', reality: 'Public scrapers grab keys within seconds — history rewrite helps hygiene, ONLY revocation stops abuse.' },
    takeaway: 'Bots harvest leaked keys in seconds — revoke first, audit CloudTrail, migrate to OIDC.',
    tryView: { view: 'vulns', label: 'Track Secret Debt' },
  },
  'cloud-07': {
    title: 'Separating cloud storage exposure from proven exfiltration',
    format: 'table',
    source: 'Storage Exposure + Data Plane (SIMULATED)',
    tier: 'Specialist',
    artifact: `BUCKET / SHARE          EXPOSURE             DATA PLANE LOGS         VERDICT
marketing-assets-pub    Public Read (OK)     Intended CDN            Benign (verify owner)
hr-payroll-archive      Anonymous link       DISABLED (blind!)       Exposure proven / Exfil UNKNOWN
dev-backups-2026        Public List          42 external GetObject   CONFIRMED EXFIL — P1!`,
    spots: [
      { field: '42 external GetObject', value: '42 external GetObject', tone: 'signal', why: 'Data-plane evidence confirms unauthorized external downloads!' },
      { field: 'hr-payroll DISABLED', value: 'DISABLED (blind!)', tone: 'signal', why: 'Close anonymous link immediately AND mark exfil status honestly as UNKNOWN.' },
      { field: 'marketing-assets-pub', value: 'Intended CDN', tone: 'normal', why: 'Documented intentional public bucket — avoid needless panic.' },
      { field: 'dev-backups-2026', value: 'dev-backups-2026', tone: 'pivot', why: 'Check backup contents for DB passwords, PII, and customer secrets.' },
    ],
    steps: [
      'Confirm whether public/anonymous access is intentional and approved.',
      'Close unauthorized exposure immediately before long forensics.',
      'Inspect Data-Plane logs (S3 Data Events / Azure StorageRead / GCS Data Access) to prove or leave UNKNOWN.',
      'Notify Legal/owners immediately for confirmed PII/secret downloads.',
    ],
    baseline: 'Cloud accounts block public/anonymous storage by default except explicit CDN exceptions.',
    pivotQuery: { dialect: 'KQL', label: 'Check anonymous Azure Blob downloads', query: 'StorageBlobLogs | where AuthenticationType == "Anonymous" and OperationName == "GetBlob" | summarize count(), sum(ResponseBodySize) by AccountName, CallerIpAddress' },
    trap: { myth: 'Every public bucket alert is a confirmed data breach.', reality: 'Exposure proves risk; only Data-Plane download logs prove data left.' },
    takeaway: 'Fix exposure fast, then use Data-Plane logs (or admit blind spot) for exfiltration verdicts.',
    tryView: { view: 'triage', label: 'Triage Storage Alerts' },
  },
  'cloud-08': {
    title: 'Monitoring hybrid Tier-0 bridges (Entra Connect / ADFS)',
    format: 'json',
    source: 'Hybrid Identity Watch (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1606.002'],
    artifact: `{
  "bridge_accounts": ["MSOL_sync_acct", "AZUREADSSOACC$", "ADFS Token-Signing Cert"],
  "alert": "ADFS Token-Signing Cert exported from on-prem ADFS-01 (Event 1200 / DKM access!)",
  "blast_radius": "Golden SAML: attacker forges ANY cloud M365 token bypassing MFA forever!"
}`,
    spots: [
      { field: 'Golden SAML cert export', value: 'Token-Signing Cert exported', tone: 'signal', why: 'Stolen ADFS cert lets attackers mint valid Entra/SaaS assertions offline with zero MFA prompts!' },
      { field: 'AZUREADSSOACC$', value: 'AZUREADSSOACC$', tone: 'pivot', why: 'Monitor Seamless SSO & MSOL sync accounts exhaustively (not statistical thresholds!).' },
      { field: 'bypassing MFA forever', value: 'bypassing MFA forever!', tone: 'signal', why: 'Requires rotating token-signing cert TWICE + revoking all cloud sessions!' },
      { field: 'on-prem ADFS-01', value: 'ADFS-01', tone: 'context', why: 'On-prem compromise jumps directly into cloud tenant takeover.' },
    ],
    steps: [
      'Classify ADFS, Entra Connect (`MSOL_*`), and `AZUREADSSOACC$` as Tier-0 crown jewels.',
      'Alert on ANY credential export, DKM container read, or federation trust modification.',
      'If compromised: rotate federation certs TWICE, rotate `AZUREADSSOACC$`, revoke all cloud tokens.',
      'Plan migration to cloud-native PHS/MFA where federation complexity is unneeded.',
    ],
    baseline: 'Zero unexpected processes touch ADFS DKM containers or MSOL sync passwords.',
    pivotQuery: { dialect: 'KQL', label: 'Watch federation trust & sync account edits', query: 'AuditLogs | where OperationName has_any ("Update domain","Set federation settings","Reset password") and TargetResources has_any ("ADFS","MSOL_")' },
    trap: { myth: 'Cloud MFA keeps M365 safe even if on-prem AD is owned.', reality: 'A stolen ADFS signing cert or synced Tier-0 bridge lets attackers bypass cloud MFA entirely.' },
    takeaway: 'Guard hybrid identity bridges like Domain Controllers — monitor exhaustively, rotate twice on breach.',
    tryView: { view: 'triage', label: 'Protect Hybrid Tier-0' },
  },
  'cloudu-01': {
    title: 'Detecting large-scale device-code phishing campaigns',
    format: 'kql',
    source: 'Entra SigninLogs + AuditLogs (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1528'],
    artifact: `SigninLogs
| where TimeGenerated > ago(24h)
| where AuthenticationProtocol == "deviceCode"
| where AppDisplayName in ("Microsoft Authentication Broker","Microsoft Office")
| summarize Hits=count(), IPs=make_set(IPAddress), ASNs=make_set(AutonomousSystemNumber) by UserPrincipalName`,
    spots: [
      { field: 'AuthenticationProtocol == deviceCode', value: 'deviceCode', tone: 'signal', why: 'Flags OAuth device-authorization phishing before tokens pivot to mail/SharePoint.' },
      { field: 'AutonomousSystemNumber', value: 'AutonomousSystemNumber', tone: 'pivot', why: 'External proxy ASNs finishing user-initiated codes confirm remote interception.' },
      { field: 'Microsoft Authentication Broker', value: 'Microsoft Authentication Broker', tone: 'context', why: 'First-party client IDs are abused so users trust the official Microsoft code screen.' },
      { field: 'UserPrincipalName', value: 'UserPrincipalName', tone: 'normal', why: 'Groups attempts to pinpoint targeted executives or departments fast.' },
    ],
    steps: [
      'Spot deviceCode auths initiated from unfamiliar ASNs or headless Linux/curl agents.',
      'Check MicrosoftGraphActivityLogs immediately for post-token mailbox/Teams/OneDrive reads.',
      'Revoke refresh tokens and block device-code flow via Conditional Access (allowlist kiosks only).',
      'Brief users: NEVER type a login code sent via chat, email, or phone call.',
    ],
    baseline: 'Standard corporate workstations almost never complete remote device-code logins.',
    pivotQuery: { dialect: 'KQL', label: 'Correlate device-code token to immediate Graph reads', query: 'MicrosoftGraphActivityLogs | where TimeGenerated > ago(24h) | summarize Calls=count() by UserId, IPAddress, UserAgent | where Calls > 100' },
    trap: { myth: 'Because the URL says microsoft.com/devicelogin, it must be safe.', reality: 'Attackers borrow Microsoft’s real URL and trick victims into authorizing the attacker’s session.' },
    takeaway: 'Block device-code flow via CA wherever unused, and monitor `AuthenticationProtocol == deviceCode`.',
    tryView: { view: 'hunt', label: 'Hunt Device-Code Abuse' },
  },
  'cloudu-02': {
    title: 'Spotting rogue AI-agent OAuth tokens & MCP over-scope',
    format: 'json',
    source: 'AI Agent SaaS Consent Audit (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1528', 'T1059'],
    artifact: `{
  "app": "AutoInbox-Agent-Bot (third-party SaaS)",
  "scopes": ["Mail.ReadWrite.All", "Sites.FullControl.All", "Directory.ReadWrite.All"],
  "owner": "NONE (shadow IT consent by single manager!)",
  "activity": "4,200 Graph API calls/hr reading HR/Legal SharePoint sites"
}`,
    spots: [
      { field: 'Directory.ReadWrite.All', value: 'Directory.ReadWrite.All', tone: 'signal', why: 'Autonomous AI agent holding tenant-wide write authority = catastrophic blast radius!' },
      { field: 'owner NONE (shadow IT)', value: 'shadow IT consent', tone: 'signal', why: 'Unvetted third-party agent bypassing procurement & security review.' },
      { field: '4,200 Graph API calls/hr', value: '4,200', tone: 'pivot', why: 'Machine-speed scraping across HR/Legal sites dwarfs human browsing volume.' },
      { field: 'Sites.FullControl.All', value: 'Sites.FullControl.All', tone: 'context', why: 'Over-scoped far beyond reading a single user’s inbox.' },
    ],
    steps: [
      'Disable the rogue agent app and revoke all active tokens immediately.',
      'Audit MicrosoftGraphActivityLogs + Purview Audit for every HR/Legal file ingested externally.',
      'Enforce least-privilege scoped AI permissions + named app owner + admin consent gate.',
      'Inspect outbound MCP/webhook tools for indirect prompt injection paths.',
    ],
    baseline: 'Approved AI copilots run under least-privilege resource scopes with named owners and audit trails.',
    pivotQuery: { dialect: 'KQL', label: 'Rank top high-volume app principals hitting Graph API', query: 'MicrosoftGraphActivityLogs | where TimeGenerated > ago(24h) | summarize Calls=count(), Users=dcount(UserId) by AppId | order by Calls desc | take 15' },
    trap: { myth: 'AI productivity bots only touch the single email you open.', reality: 'Broad tenant-wide OAuth grants let SaaS agents index every site, chat, and mailbox at machine speed.' },
    takeaway: 'Treat AI-agent OAuth apps like privileged service principals — zero shadow consent, strict least privilege.',
    tryView: { view: 'triage', label: 'Audit AI-Agent Grants' },
  },
}
