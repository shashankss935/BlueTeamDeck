// ============================================================
// Identity Vault & Cross-SIEM v4 — Pure Reference & Utility Module
//   • 30 Identity Vault sign-in error codes (AADSTS*)
//   • Authentic entra.microsoft.com User blade hierarchy
//   • 10 Cross-SIEM / IdP / CLI query playbooks (injection-safe)
//   • 14-field Sign-In Diff engine
//   • Full Identity SigninLogs raw JSON, formula-safe CSV, Ticket MD
//   • Zero Trust Containment Impact Simulator metadata
//   • MITRE ATT&CK Identity coverage mapping
// Zero verdict/answer fields are ever read or emitted.
// ============================================================

export interface EntraErrorCodeInfo {
  code: number
  short: string
  category: 'success' | 'credential' | 'mfa' | 'ca' | 'account' | 'session' | 'oauth' | 'device'
  meaning: string
  analystCheck: string
}

export const ENTRA_ERROR_CODES: readonly EntraErrorCodeInfo[] = [
  { code: 0, short: 'Success', category: 'success', meaning: 'Sign-in succeeded; authentication and access-policy requirements were satisfied.', analystCheck: 'Verify whether the device, ASN, location, and client app match the employee baseline.' },
  { code: 50126, short: 'Invalid credentials', category: 'credential', meaning: 'Invalid username or password (or wrong password sent against a valid account).', analystCheck: 'Compare failure volume across distinct usernames (spray) vs one user (brute force / stale client).' },
  { code: 50074, short: 'Strong auth required', category: 'mfa', meaning: 'Password passed; MFA challenge was required by policy and not yet satisfied.', analystCheck: 'Valid password guess confirmed — check if a subsequent 0 or 500121 occurred right after.' },
  { code: 50076, short: 'MFA required (policy)', category: 'mfa', meaning: 'Access or risk policy forced fresh MFA due to location, device, or session change.', analystCheck: 'Pivot to AuditLogs and MFA events: verify whether user approved, denied, or reported fraud.' },
  { code: 500121, short: 'MFA failed / denied', category: 'mfa', meaning: 'User denied the MFA prompt, timed out, or failed verification.', analystCheck: 'Repeated 500121 followed by 0 strongly suggests MFA fatigue or push-approval hijacking.' },
  { code: 53003, short: 'Blocked by CA', category: 'ca', meaning: 'Access blocked by a access policy (location, unmanaged device, legacy auth, or risk).', analystCheck: 'Confirm which policy fired and whether the user retried via a compliant device or different app.' },
  { code: 50053, short: 'Smart Lockout', category: 'account', meaning: 'Account temporarily locked out due to too many failed attempts from unfamiliar or repeated sources.', analystCheck: 'Correlate source IPs to separate external attack pressure from a stale cached mobile/VPN password.' },
  { code: 50057, short: 'Account disabled', category: 'account', meaning: 'Sign-in attempted against a disabled Identity Vault account.', analystCheck: 'Verify HR termination date; check for valid password tests or legacy service tokens still running.' },
  { code: 70044, short: 'Session expired / revoked', category: 'session', meaning: 'Refresh token expired or was revoked due to password reset, CA sign-in frequency, or IR action.', analystCheck: 'Normal after revocation; confirm no fresh session issued from the suspicious ASN afterward.' },
  { code: 50072, short: 'MFA registration required', category: 'mfa', meaning: 'User must enroll an MFA method before access is granted.', analystCheck: 'Verify the enrollment originates from a known corporate IP/device (not an attacker).' },
  { code: 50158, short: 'External challenge unsatisfied', category: 'ca', meaning: 'External security challenge (e.g., third-party IdP or custom control) did not complete.', analystCheck: 'Check federation/IdP logs for corresponding assertions or device posture failures.' },
  { code: 50034, short: 'Account does not exist', category: 'account', meaning: 'Target UPN was not found in the tenant directory.', analystCheck: 'Classic indicator of user-enumeration or uncalibrated password-spray wordlists.' },
  // v2/v3 expansion (12 additional real-world Identity Vault codes)
  { code: 50079, short: 'MFA enrollment needed', category: 'mfa', meaning: 'User must configure MFA because tenant security defaults or policy mandates registration.', analystCheck: 'Watch for attacker registering their own authenticator app right after password compromise.' },
  { code: 53000, short: 'Device not compliant', category: 'device', meaning: 'Device failed MDM compliance check required by Access Policy.', analystCheck: 'Confirm whether compliance lapsed (OS patch/disk encryption) or an attacker tried an unmanaged host.' },
  { code: 53001, short: 'Device not domain-joined', category: 'device', meaning: 'Access requires a Hybrid Directory Joined or Directory Joined device.', analystCheck: 'Verify whether corporate laptops are properly reporting device certificates.' },
  { code: 53002, short: 'Approved client app required', category: 'device', meaning: 'Policy requires an device-managed/MAM-protected mobile or desktop client app.', analystCheck: 'Check User-Agent and ClientAppUsed to spot unauthorized browsers or automated scripts.' },
  { code: 53004, short: 'Cannot complete MFA reg', category: 'mfa', meaning: 'User could not finish MFA registration because access was blocked by location/device CA.', analystCheck: 'Check if CA prevented an attacker from hijacking first-time MFA setup.' },
  { code: 50097, short: 'Device auth required', category: 'device', meaning: 'Primary Refresh Token (PRT) or device certificate authentication was required.', analystCheck: 'Indicates browser/token replay attempts missing the bound corporate hardware key.' },
  { code: 50140, short: 'Keep me signed in', category: 'session', meaning: 'Interactive prompt waiting on user confirmation for persistent session cookie.', analystCheck: 'Normal during interactive web login; check whether session token later jumped ASN.' },
  { code: 50173, short: 'Token revoked (pwd change)', category: 'session', meaning: 'Fresh grant invalidated because user password changed or admin revoked refresh tokens.', analystCheck: 'Confirm expected timing versus recent incident containment or user self-service reset.' },
  { code: 65001, short: 'Consent required', category: 'oauth', meaning: 'OAuth application requested delegated scopes not yet consented by user or admin.', analystCheck: 'Verify publisher verification badge and scope sensitivity before approving consent.' },
  { code: 700016, short: 'Invalid app / tenant', category: 'oauth', meaning: 'Application identifier was not found in the directory (misconfigured or rogue app).', analystCheck: 'Pivot on AppId across tenant logs to detect spoofed client IDs or deprecated integrations.' },
  { code: 700082, short: 'Refresh token expired', category: 'session', meaning: 'Refresh token expired due to inactivity past the configured lifetime window.', analystCheck: 'Distinguish routine idle timeout from anomalous replay of stale exported tokens.' },
  { code: 50011, short: 'Reply URL mismatch', category: 'oauth', meaning: 'OAuth redirect_uri did not match registered URLs on the identity app object.', analystCheck: 'Check for attacker probing open redirects or misconfigured SSO app registration.' },
  // v4 expansion (6 additional Entra portal / Service Principal / App / Device codes)
  { code: 500011, short: 'Resource principal missing', category: 'oauth', meaning: 'The target resource service principal is disabled or does not exist in this tenant.', analystCheck: 'Verify whether an attacker probed cross-tenant APIs or a retired internal app.' },
  { code: 50105, short: 'App role not assigned', category: 'ca', meaning: 'User is signed in to Identity Vault but is not assigned to the target enterprise application.', analystCheck: 'Confirms access was denied by app assignment enforcement even with valid credentials.' },
  { code: 50129, short: 'Device auth failed', category: 'device', meaning: 'Device identity validation failed during Hybrid/identity authentication.', analystCheck: 'Check managed-device certificate expiry, clock skew, or spoofed host attempts.' },
  { code: 50131, short: 'Device blocked / disabled', category: 'device', meaning: 'The device object attempting authentication is disabled or blocked in Identity Vault.', analystCheck: 'Verify whether IT retired/lost-wiped the laptop or an old PRT is being replayed.' },
  { code: 7000215, short: 'Invalid client secret', category: 'oauth', meaning: 'Service principal presented an expired, rotated, or incorrect client secret.', analystCheck: 'Check app credential rotation ticket vs brute-force probing of known client IDs.' },
  { code: 90014, short: 'Missing OAuth parameter', category: 'oauth', meaning: 'Token request body omitted a required OAuth2/OIDC parameter (scope, client_id, grant_type).', analystCheck: 'Often seen with broken custom scripts or raw curl/device-code phishing probes.' },
  // v5 expansion (6 additional B2B, session, password-expiry & app-credential codes)
  { code: 50005, short: 'Unsupported device platform', category: 'device', meaning: 'Device operating system or platform is unsupported for the requested authentication flow or CA policy.', analystCheck: 'Inspect User-Agent and DeviceDetail.operatingSystem for spoofed headers or unmanaged legacy OS.' },
  { code: 50020, short: 'Guest not in tenant (B2B)', category: 'account', meaning: 'External identity provider account does not exist as a guest user in the target tenant.', analystCheck: 'Check whether an attacker probed a wrong tenant URL or a legitimate partner lacks a B2B invite.' },
  { code: 50132, short: 'SSO session invalid', category: 'session', meaning: 'Session is no longer valid due to recent password expiration or password change.', analystCheck: 'Verify expected timing against IT reset tickets; alert if retries persist from external ASNs.' },
  { code: 50135, short: 'Password change required', category: 'credential', meaning: 'User signed in with a temporary or forced-reset password and must update it before proceeding.', analystCheck: 'Common after admin reset or compromise remediation — ensure the change happens from a trusted device.' },
  { code: 50144, short: 'AD password expired', category: 'credential', meaning: 'Synchronized on-premises Active Directory password has expired.', analystCheck: 'Confirm Hybrid AD status and rule out automated scripts holding stale cached passwords.' },
  { code: 7000222, short: 'Client secret expired', category: 'oauth', meaning: 'Application or service principal presented a client secret past its valid expiration timestamp.', analystCheck: 'Verify secret rotation hygiene and check whether a compromised old secret is being replayed.' },
] as const

export function decodeEntraError(code: number): EntraErrorCodeInfo {
  return ENTRA_ERROR_CODES.find((e) => e.code === code) ?? {
    code,
    short: `AADSTS${code}`,
    category: 'credential',
    meaning: 'Identity Vault authentication status code returned during sign-in processing.',
    analystCheck: 'Look up AADSTS code in Identity Vault sign-in error reference and pivot by CorrelationId.',
  }
}

export interface SiemPivotBlock {
  platformId:
    | 'sentinel'
    | 'splunk'
    | 'secops'
    | 'crowdstrike'
    | 'elastic'
    | 'qradar'
    | 'okta'
    | 'graph'
    | 'aws'
    | 'xsiam'
  platform: string
  language: string
  workflowSummary: string
  checks: string[]
  query: string
}

/** Escape untrusted alert values before interpolating into SIEM queries. */
export function sanitizeQueryValue(raw: string): string {
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/'/g, "''")
    .replace(/`/g, '')
    .trim()
}

export function buildSiemPlaybooks(params: {
  upn: string
  sam: string
  ip: string
  correlationId: string
  hostname?: string | null
}): SiemPivotBlock[] {
  const safeUpn = sanitizeQueryValue(params.upn)
  const safeSam = sanitizeQueryValue(params.sam)
  const safeIp = sanitizeQueryValue(params.ip)
  const safeCorr = sanitizeQueryValue(params.correlationId)
  const safeHost = sanitizeQueryValue(params.hostname || '')

  return [
    {
      platformId: 'sentinel',
      platform: 'SIEM / Endpoint XDR',
      language: 'KQL',
      workflowSummary: 'Open User Entity Page → correlate SigninLogs, Non-Interactive tokens, AuditLogs, and BehaviorAnalytics (±24h).',
      checks: [
        'Verify ConditionalAccessPolicies evaluated, CAE status & ErrorCode',
        'Join CorrelationId against AuditLogs, OfficeActivity & CloudAppEvents',
        'Inspect BehaviorAnalytics UsersInsights & ActivityInsights peer baselines',
      ],
      query: `let targetUpn = "${safeUpn}";
let lookback = 7d;
union SigninLogs, AADNonInteractiveUserSignInLogs, AADServicePrincipalSignInLogs
| where TimeGenerated > ago(lookback)
| where UserPrincipalName =~ targetUpn or IPAddress == "${safeIp}" or CorrelationId == "${safeCorr}"
| project TimeGenerated, Type, UserPrincipalName, IPAddress, Location, AppDisplayName,
          ClientAppUsed, ResultType, ConditionalAccessStatus, OriginalTransferMethod,
          UniqueTokenIdentifier, DeviceDetail.isCompliant, DeviceDetail.trustType, RiskLevelDuringSignIn
| order by TimeGenerated desc`,
    },
    {
      platformId: 'splunk',
      platform: 'Splunk Enterprise Security',
      language: 'SPL',
      workflowSummary: 'Enrich identity via Asset & Identity framework, then inspect Risk-Based Alerting (RBA) score accumulation.',
      checks: [
        'Confirm priority, bunit, managedBy & watch_list from identity lookup',
        'Inspect 24h contributing risk_message entries inside index=risk',
        'Pivot src_ip across firewall, proxy, and email indexes',
      ],
      query: `(index=entra OR index=risk) (user="${safeSam}" OR user="${safeUpn}" OR src_ip="${safeIp}") earliest=-7d
| lookup identity_lookup_expanded identity AS user OUTPUT priority bunit managedBy watch_list
| stats count values(risk_message) AS risk_signals values(src_country) AS countries sum(risk_score) AS total_rba by user priority bunit
| sort - total_rba`,
    },
    {
      platformId: 'secops',
      platform: 'Google SecOps (Chronicle)',
      language: 'UDM / YARA-L',
      workflowSummary: 'Pivot through the Entity Context Graph for 30-day ASN prevalence, linked hosts, and UDM login chains.',
      checks: [
        'Review principal.user graph edges (IPs, OAuth apps, endpoints)',
        'Check tenant-wide prevalence of source ASN & JA4 fingerprint',
        'Correlate USER_LOGIN with subsequent RESOURCE_ACCESS events',
      ],
      query: `metadata.event_type = "USER_LOGIN"
AND (principal.user.email_addresses = "${safeUpn}" OR principal.ip = "${safeIp}")
// Entity Context Graph: pivot target.location.country_or_region,
// security_result.action, and network.tls.ja3 prevalence (30d).`,
    },
    {
      platformId: 'crowdstrike',
      platform: 'CrowdStrike Falcon Identity Protection',
      language: 'CQL',
      workflowSummary: 'Check privilege tier, auth protocol hygiene (NTLM/Kerberos/OIDC), and potential lateral movement paths.',
      checks: [
        'Inspect privileged group changes & Golden SAML / Kerberoast signals',
        'Review Identity Protection risk score factors & abnormal geo flags',
        `Verify Falcon sensor telemetry health${safeHost ? ` on ${safeHost}` : ''}`,
      ],
      query: `#event_simpleName=UserLogon
| (UserName="${safeSam}" OR RemoteAddressIP4="${safeIp}")
| groupBy([UserName, RemoteAddressIP4, LogonType, AuthenticationPackage], function=[count(), max(@timestamp)])
| sort(_count, order=desc)`,
    },
    {
      platformId: 'elastic',
      platform: 'Elastic Security',
      language: 'EQL',
      workflowSummary: 'Hunt ordered authentication failure → success → privilege/data sequences on the same user timeline.',
      checks: [
        'Check 15m sequence of auth failure/MFA prompt followed by success',
        'Compare source ASN against 30-day user baseline anomalies',
        'Attach CorrelationId and IP indicators to the Elastic case',
      ],
      query: `sequence by user.name with maxspan=15m
  [authentication where event.outcome == "failure" and user.name == "${safeSam}"]
  [authentication where event.outcome == "success" and source.ip == "${safeIp}"]`,
    },
    {
      platformId: 'qradar',
      platform: 'IBM QRadar',
      language: 'AQL',
      workflowSummary: 'Run an AQL offense pivot tying username, source IP, QID event names, and magnitude scoring.',
      checks: [
        'Inspect offense rule contributors & asset criticality weight',
        'Check distinct destination IPs & log sources for the user',
        'Correlate custom identity properties (dept, manager, privilege)',
      ],
      query: `SELECT DATEFORMAT(starttime, 'yyyy-MM-dd HH:mm:ss') AS event_time,
       username, sourceip, destinationip, QIDNAME(qid) AS event_name, magnitude
FROM events
WHERE (username = '${safeSam}' OR sourceip = '${safeIp}')
ORDER BY starttime DESC
LIMIT 50
LAST 7 DAYS`,
    },
    {
      platformId: 'okta',
      platform: 'Okta System Log',
      language: 'Filter',
      workflowSummary: 'Inspect Okta ThreatInsight risk, MFA factor challenges, and suspicious session/token mutations.',
      checks: [
        'Check outcome.reason & debugContext.debugData.riskLevel',
        'Review FastPass / WebAuthn vs SMS/Push factor transitions',
        'Check parenthesized eventType OR group for MFA reset / bypass',
      ],
      query: `(actor.alternateId eq "${safeUpn}" or client.ipAddress eq "${safeIp}") and (eventType eq "user.session.start" or eventType eq "user.mfa.factor.activate" or eventType eq "user.authentication.auth_via_mfa")`,
    },
    {
      platformId: 'graph',
      platform: 'Identity Graph Read-Only CLI',
      language: 'PowerShell',
      workflowSummary: 'Pull authoritative live directory object, sign-in logs, risk detections, and OAuth grants safely (read-only).',
      checks: [
        'Use AuditLog.Read.All, IdentityRiskEvent.Read.All & Directory.Read.All',
        'Compare sign-in correlationId & uniqueTokenIdentifier directly',
        'Never mutate tenant state from an exploratory read-only session',
      ],
      query: `Connect-MgGraph -Scopes "User.Read.All","AuditLog.Read.All","IdentityRiskEvent.Read.All","Directory.Read.All"
Get-MgUser -UserId "${safeUpn}" -Property Id,DisplayName,JobTitle,Department,AccountEnabled,OnPremisesSyncEnabled,SignInSessionsValidFromDateTime
Get-MgAuditLogSignIn -Filter "userPrincipalName eq '${safeUpn}' or ipAddress eq '${safeIp}'" -Top 25
Get-MgRiskDetection -Filter "userPrincipalName eq '${safeUpn}'" -Top 15
Get-MgUserOauth2PermissionGrant -UserId "${safeUpn}"`,
    },
    {
      platformId: 'aws',
      platform: 'AWS IAM Identity Center / CloudTrail',
      language: 'Athena SQL',
      workflowSummary: 'Trace federated SSO role assumptions, cross-account AssumeRole chains, and control-plane mutations.',
      checks: [
        'Match federated principalId / sourceIdentity back to directory UPN',
        'Look for sts:AssumeRole, iam:PassRole & CloudTrail StopLogging (T1685)',
        'Check S3/KMS data-event spikes inside the same session token window',
      ],
      query: `SELECT eventtime, eventname, eventsource, sourceipaddress,
       useridentity.arn, errorcode
FROM cloudtrail_logs
WHERE (useridentity.username = '${safeUpn}' OR sourceipaddress = '${safeIp}')
  AND eventtime >= date_format(date_add('day', -7, current_timestamp), '%Y-%m-%dT%H:%i:%sZ')
ORDER BY eventtime DESC
LIMIT 100;`,
    },
    {
      platformId: 'xsiam',
      platform: 'Palo Alto Cortex XSIAM / XDR',
      language: 'XQL',
      workflowSummary: 'Correlate xdr_data identity/auth events with endpoint process trees and cloud identity findings.',
      checks: [
        'Join actor_effective_username with action_local_ip & endpoint_id',
        'Inspect causality group owner (CGO) on associated workstation',
        'Check cloud_identity_audit for simultaneous role or OAuth grants',
      ],
      query: `dataset = xdr_data
| filter event_type = ENUM.AUTH or event_type = ENUM.PROCESS
| filter actor_effective_username ~= "(?i)${safeSam}" or action_remote_ip = "${safeIp}"
| fields _time, agent_hostname, actor_effective_username, action_remote_ip, action_process_image_name, event_sub_type
| sort desc _time
| limit 50`,
    },
  ]
}

// ---------- Sign-in diff, raw JSON, formula-safe CSV, Ticket MD ----------

export interface SignInDiffRow {
  field: string
  baseline: string
  target: string
  changed: boolean
}

export interface AuthStepDetail {
  stepDateTime: string
  method: string
  methodDetail: string
  succeeded: boolean
  resultDetail: string
  requestSequence: number
  statusSequence: number
}

export interface SignInComparable {
  id: string
  ts: string
  logTable: string
  signInEventType: 'interactiveUser' | 'nonInteractiveUser' | 'servicePrincipal' | 'managedIdentity'
  appDisplayName: string
  appId: string
  resourceDisplayName: string
  resourceId: string
  clientAppUsed: string
  protocol: string
  ipAddress: string
  asn: string
  city: string
  countryCode: string
  errorCode: number
  caStatus: string
  deviceDisplayName: string
  deviceTrust: string
  deviceCompliant: boolean
  mfaDetail: string
  riskLevelDuringSignIn: string
  uniqueTokenIdentifier: string
  incomingTokenType: string
  originalTransferMethod: string
  caeStatus: string
  correlationId: string
  sessionId: string
  tokenIssuerDisplay: string
  authRequirement: string
  riskEventTypes: string[]
  deviceOs: string
  deviceBrowser: string
  deviceManaged: boolean
  statusLabel: string
  userAgent: string
  homeTenantId: string
  resourceTenantId: string
  appOwnerTenantId: string
  crossTenantAccessType: string
  clientCredentialType: string
  flaggedForReview: boolean
  tokenProtectionStatus: string
  networkLocationDetails: string
  authenticationDetails: AuthStepDetail[]
  caPolicies: Array<{ name: string; result: string; grantControls: string; conditionsSatisfied: string; conditionsNotSatisfied: string; sessionControls: string[] }>
  authenticationProcessingDetails: Array<{ key: string; value: string }>
}

export function diffSignInEvents(baseline: SignInComparable, target: SignInComparable): SignInDiffRow[] {
  const pairs: Array<[string, string, string]> = [
    ['Location', `${baseline.city}, ${baseline.countryCode}`, `${target.city}, ${target.countryCode}`],
    ['IP Address', baseline.ipAddress, target.ipAddress],
    ['ASN', baseline.asn, target.asn],
    ['Application', baseline.appDisplayName, target.appDisplayName],
    ['Client App', baseline.clientAppUsed, target.clientAppUsed],
    ['Device Name', baseline.deviceDisplayName, target.deviceDisplayName],
    ['Device Trust', baseline.deviceTrust, target.deviceTrust],
    ['Compliant', String(baseline.deviceCompliant), String(target.deviceCompliant)],
    ['Error Code', String(baseline.errorCode), String(target.errorCode)],
    ['Access Policy', baseline.caStatus, target.caStatus],
    ['Incoming Token', baseline.incomingTokenType, target.incomingTokenType],
    ['Transfer Method', baseline.originalTransferMethod, target.originalTransferMethod],
    ['CAE Status', baseline.caeStatus, target.caeStatus],
    ['Sign-In Risk', baseline.riskLevelDuringSignIn, target.riskLevelDuringSignIn],
  ]
  return pairs.map(([field, b, t]) => ({ field, baseline: b, target: t, changed: b !== t }))
}

export function formatSignInRawJson(ev: SignInComparable, upn: string): string {
  return JSON.stringify(
    {
      TimeGenerated: ev.ts,
      Type: ev.logTable,
      SignInEventTypes: [ev.signInEventType],
      IsInteractive: ev.signInEventType === 'interactiveUser',
      UserPrincipalName: upn,
      CorrelationId: ev.correlationId,
      SessionId: ev.sessionId,
      UniqueTokenIdentifier: ev.uniqueTokenIdentifier,
      HomeTenantId: ev.homeTenantId,
      ResourceTenantId: ev.resourceTenantId,
      AppOwnerTenantId: ev.appOwnerTenantId,
      CrossTenantAccessType: ev.crossTenantAccessType,
      TokenIssuerType: ev.tokenIssuerDisplay,
      IncomingTokenType: ev.incomingTokenType,
      OriginalTransferMethod: ev.originalTransferMethod,
      ClientCredentialType: ev.clientCredentialType,
      TokenProtectionStatusDetails: { signInSessionStatus: ev.tokenProtectionStatus },
      AppDisplayName: ev.appDisplayName,
      AppId: ev.appId,
      ResourceDisplayName: ev.resourceDisplayName,
      ResourceId: ev.resourceId,
      ClientAppUsed: ev.clientAppUsed,
      UserAgent: ev.userAgent,
      IPAddress: ev.ipAddress,
      AutonomousSystemNumber: ev.asn,
      NetworkLocationDetails: ev.networkLocationDetails,
      LocationDetails: { city: ev.city, countryOrRegion: ev.countryCode },
      Status: { errorCode: ev.errorCode, additionalDetails: ev.statusLabel },
      AuthenticationRequirement: ev.authRequirement,
      MfaDetail: { authDetail: ev.mfaDetail },
      AuthenticationDetails: ev.authenticationDetails.map((st) => ({
        authenticationStepDateTime: st.stepDateTime,
        authenticationMethod: st.method,
        authenticationMethodDetail: st.methodDetail,
        succeeded: st.succeeded,
        authenticationStepResultDetail: st.resultDetail,
        RequestSequence: st.requestSequence,
        StatusSequence: st.statusSequence,
      })),
      ConditionalAccessStatus: ev.caStatus,
      ConditionalAccessPolicies: ev.caPolicies.map((p) => ({
        displayName: p.name,
        result: p.result,
        enforcedGrantControls: [p.grantControls],
        conditionsSatisfied: p.conditionsSatisfied,
        conditionsNotSatisfied: p.conditionsNotSatisfied,
        enforcedSessionControls: p.sessionControls,
      })),
      ContinuousAccessEvaluation: ev.caeStatus,
      AuthenticationProcessingDetails: ev.authenticationProcessingDetails,
      DeviceDetail: {
        displayName: ev.deviceDisplayName,
        operatingSystem: ev.deviceOs,
        browser: ev.deviceBrowser,
        trustType: ev.deviceTrust,
        isCompliant: ev.deviceCompliant,
        isManaged: ev.deviceManaged,
      },
      RiskLevelDuringSignIn: ev.riskLevelDuringSignIn,
      RiskEventTypes: ev.riskEventTypes,
      FlaggedForReview: ev.flaggedForReview,
      _simulated: true,
    },
    null,
    2,
  )
}

/** Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) in CSV cells. */
export function csvCell(value: unknown): string {
  let s = String(value ?? '')
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

export function formatSignInsCsv(events: SignInComparable[], upn: string): string {
  const header = [
    'TimeGenerated', 'Table', 'EventType', 'UPN', 'App', 'IP', 'ASN', 'City', 'Country',
    'ErrorCode', 'CAStatus', 'Device', 'TrustType', 'Compliant',
    'TransferMethod', 'CAE', 'TokenProtection', 'RiskLevel', 'CorrelationId', 'UniqueTokenId',
  ]
  const rows = events.map((e) => [
    e.ts, e.logTable, e.signInEventType, upn, e.appDisplayName, e.ipAddress, e.asn, e.city, e.countryCode,
    e.errorCode, e.caStatus, e.deviceDisplayName, e.deviceTrust, e.deviceCompliant,
    e.originalTransferMethod, e.caeStatus, e.tokenProtectionStatus, e.riskLevelDuringSignIn, e.correlationId, e.uniqueTokenIdentifier,
  ].map(csvCell).join(','))
  return [header.map(csvCell).join(','), ...rows].join('\n')
}

export interface ContainmentAction {
  id: string
  action: string
  reversibility: 'reversible' | 'disruptive' | 'high-impact'
  propagation: string
  impact: string
  prerequisite: string
}

export const ENTRA_CONTAINMENT_ACTIONS: readonly ContainmentAction[] = [
  { id: 'revoke-sessions', action: 'Revoke sign-in sessions (Refresh Tokens)', reversibility: 'reversible', propagation: '60–90s (CAE apps) · up to 1h legacy', impact: 'Signs user out of cloud apps, team chat, mail, and browser tabs; does NOT revoke delegated OAuth grants.', prerequisite: 'Confirm suspicious token or session replay indicators.' },
  { id: 'require-mfa-rereg', action: 'Require re-register MFA methods', reversibility: 'reversible', propagation: 'Immediate on next sign-in', impact: 'Forces enrollment of new authenticator/FIDO2; verify user completes from trusted network.', prerequisite: 'Audit suspicious MFA registrations in AuditLogs first.' },
  { id: 'reset-pwd', action: 'Reset password + invalidate PRT', reversibility: 'disruptive', propagation: 'Immediate (AADSTS50173)', impact: 'Breaks active password-bound sessions and cached mobile mail clients; OAuth offline_access grants survive.', prerequisite: 'Confirm out-of-band contact with employee or manager.' },
  { id: 'confirm-compromised', action: 'Mark user as Compromised (ID Protection)', reversibility: 'disruptive', propagation: 'Immediate via risk-based CA', impact: 'Elevates UserRiskLevel=high; triggers CA05 password-change/block across tenant.', prerequisite: 'Record CorrelationId and supporting evidence first.' },
  { id: 'revoke-oauth', action: 'Revoke OAuth2 permission grants', reversibility: 'reversible', propagation: 'Immediate for new token exchanges', impact: 'Breaks third-party integrations holding delegated scopes (check business owner).', prerequisite: 'Verify publisherVerified=false or unexpected high-risk scopes.' },
  { id: 'block-signin', action: 'Block sign-in / disable account', reversibility: 'high-impact', propagation: 'Immediate (AADSTS50057)', impact: 'Full lockout of user; on service accounts may cause production outage.', prerequisite: 'Manager / IR lead approval for Tier-0 or Service identities.' },
] as const

export interface MitreCoverageItem {
  id: string
  name: string
  tactic: string
  telemetry: string
  targetBlade: 'overview' | 'signins' | 'locations' | 'oauth' | 'ueba' | 'authmethods' | 'roles'
}

export const IDENTITY_MITRE_COVERAGE: readonly MitreCoverageItem[] = [
  { id: 'T1078', name: 'Valid Accounts', tactic: 'Defense Evasion', telemetry: 'SigninLogs · UEBA', targetBlade: 'signins' },
  { id: 'T1110', name: 'Brute Force / Spray', tactic: 'Credential Access', telemetry: 'Error Codes · IP/ASN', targetBlade: 'signins' },
  { id: 'T1528', name: 'Steal App Access Token', tactic: 'Credential Access', telemetry: 'OAuth2 · Device Code', targetBlade: 'oauth' },
  { id: 'T1539', name: 'Steal Web Session Cookie', tactic: 'Credential Access', telemetry: 'Travel · Token Replay', targetBlade: 'locations' },
  { id: 'T1621', name: 'MFA Request Generation', tactic: 'Credential Access', telemetry: '500121 · MFA Methods', targetBlade: 'authmethods' },
  { id: 'T1098', name: 'Account Manipulation', tactic: 'Persistence', telemetry: 'AuditLogs · PIM Roles', targetBlade: 'roles' },
  { id: 'T1114', name: 'Email Collection', tactic: 'Collection', telemetry: 'OfficeActivity', targetBlade: 'oauth' },
] as const

export function formatInvestigationMarkdown(input: {
  alertId: string
  upn: string
  displayName: string
  userType?: string
  department: string
  privilegeTier: string
  blastRadius: string
  rbaRiskScore: number
  sessionsValidFrom?: string
  currentIp: string
  currentLocation: string
  impossibleLegs: number
  oauthHighRiskCount: number
  containmentSimulated?: string[]
  pinnedEvidence: Array<{ label: string; stance: 'FOR' | 'AGAINST' | 'UNKNOWN' }>
}): string {
  const pinsBlock = input.pinnedEvidence.length
    ? input.pinnedEvidence.map((p) => `- [${p.stance}] ${p.label}`).join('\n')
    : '- (No evidence items pinned yet)'
  const containBlock = input.containmentSimulated?.length
    ? `\n- **Containment Simulated:** ${input.containmentSimulated.join(', ')}`
    : ''
  return [
    `## Identity Investigation Summary (SIMULATED) — ${input.alertId}`,
    `- **Entity:** ${input.displayName} (\`${input.upn}\`${input.userType ? ` · ${input.userType}` : ''})`,
    `- **Department / Tier / Blast:** ${input.department} · ${input.privilegeTier} · ${input.blastRadius}`,
    `- **RBA Score (neutral public signals):** ${input.rbaRiskScore}/100`,
    input.sessionsValidFrom ? `- **signInSessionsValidFrom:** \`${input.sessionsValidFrom}\`` : null,
    `- **Current Alert Sign-in:** \`${input.currentIp}\` (${input.currentLocation})`,
    `- **Velocity Flags (>1,400 km/h):** ${input.impossibleLegs}`,
    `- **Elevated OAuth Grants:** ${input.oauthHighRiskCount}${containBlock}`,
    '',
    '### Pinned Evidence',
    pinsBlock,
    '',
    '*Note: Generated strictly from public alert fields (SIMULATED). Verdict classification remains the analyst decision.*',
  ].filter((l) => l !== null).join('\n')
}
