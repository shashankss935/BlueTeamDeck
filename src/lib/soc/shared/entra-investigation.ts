// ============================================================
// Microsoft Sentinel / Entra ID & Cross-SIEM Entity Investigation
// Version 5 — entra.microsoft.com + Defender XDR + In-Blade KQL.
// Pure, deterministic, 100% SPOILER-FREE.
//
// SECURITY CONTRACT:
//   Reads ONLY public alert fields (id, username, hostname, srcIP,
//   dstIP, createdAt, severity, source, category, mitreId, protocol,
//   enrichment.srcGeo/srcASN, evidence.identity [NO oauth verdict!],
//   evidence.corp.hr).
//   NEVER reads groundTruth, why, triageGuide, actions, or verdict.
//   All synthetic telemetry is clearly labeled SIMULATED.
// ============================================================

import { USERNAMES, type CorpContext, type IdentityMeta } from './ids'
import { ESTATES } from './estates'
import {
  ENTRA_ERROR_CODES,
  ENTRA_CONTAINMENT_ACTIONS,
  IDENTITY_MITRE_COVERAGE,
  buildSiemPlaybooks,
  csvCell,
  decodeEntraError,
  diffSignInEvents,
  formatInvestigationMarkdown,
  formatSignInRawJson,
  formatSignInsCsv,
  sanitizeQueryValue,
  type AuthStepDetail,
  type ContainmentAction,
  type EntraErrorCodeInfo,
  type MitreCoverageItem,
  type SiemPivotBlock,
  type SignInDiffRow,
} from './entra-investigation-siems'
import {
  ENTRA_KQL_STARTERS,
  analyzeTenantSpray,
  buildDecodedTokenClaims,
  formatInvestigationCaseJson,
  runEntraKql,
  type DecodedJwtPreview,
  type KqlResult,
  type KqlStarter,
  type SprayCluster,
} from './entra-investigation-kql'

export {
  ENTRA_ERROR_CODES,
  ENTRA_CONTAINMENT_ACTIONS,
  ENTRA_KQL_STARTERS,
  IDENTITY_MITRE_COVERAGE,
  analyzeTenantSpray,
  buildDecodedTokenClaims,
  csvCell,
  decodeEntraError,
  diffSignInEvents,
  formatInvestigationCaseJson,
  formatInvestigationMarkdown,
  formatSignInRawJson,
  formatSignInsCsv,
  runEntraKql,
  sanitizeQueryValue,
  type AuthStepDetail,
  type ContainmentAction,
  type DecodedJwtPreview,
  type EntraErrorCodeInfo,
  type KqlResult,
  type KqlStarter,
  type MitreCoverageItem,
  type SiemPivotBlock,
  type SignInDiffRow,
  type SprayCluster,
}

export interface GeoPoint {
  city: string
  country: string
  countryCode: string
  lat: number
  lon: number
  asn: string
  org: string
}

export interface EntraDirectoryRole {
  roleName: string
  assignmentType: 'Active' | 'Eligible (PIM)'
  scope: string
  privileged: boolean
  lastActivated: string
}

export interface EntraPimHistoryRow {
  roleName: string
  action: 'Activated' | 'Renewed' | 'Deactivated'
  requestedAt: string
  duration: string
  justificationTicket: string
  approver: string
}

export interface EntraAzureRbacRole {
  roleDefinitionName: string
  scope: string
  scopeLevel: 'Management Group' | 'Subscription' | 'Resource Group'
  assignmentType: 'Active' | 'Eligible (PIM)'
  inherited: boolean
}

export interface EntraGroup {
  name: string
  type: 'Security' | 'Microsoft 365' | 'Dynamic'
  membershipSource: 'Direct' | 'Transitive (Nested)' | 'Dynamic'
  privileged: boolean
  purpose: string
}

export interface EntraAdminUnit {
  name: string
  membershipType: 'Assigned' | 'Dynamic'
  scope: string
}

export interface EntraAppAssignment {
  displayName: string
  appId: string
  ssoMode: 'SAML' | 'OIDC' | 'Password SSO' | 'Linked'
  role: string
  publisher: string
  lastAccess: string
}

export interface EntraDevice {
  deviceId: string
  displayName: string
  os: string
  osVersion: string
  trustType: 'Entra Joined' | 'Hybrid Entra Joined' | 'Entra Registered' | 'Unmanaged'
  isCompliant: boolean
  isManaged: boolean
  mdm: string
  bitLockerEscrowed: boolean
  defenderOnboarded: boolean
  lapsEnabled: boolean
  registeredDateTime: string
  complianceGraceUntil: string
  lastActivity: string
}

export interface EntraMfaMethod {
  method: string
  state: 'Enabled' | 'Pending' | 'Weak / Legacy'
  isDefault: boolean
  phishingResistant: boolean
  detail: string
  lastUsed: string
}

export interface EntraHybridSyncStatus {
  syncEnabled: boolean
  adDomain: string
  lastDirSyncTime: string
  syncHealth: 'Healthy' | 'Warning' | 'Cloud-only'
  onPremAccountAgeDays: number
  adPasswordLastSet: string
  adUserAccountControl: string
  kerberosEncryption: 'AES-256' | 'AES-128 / RC4 Review' | 'N/A (Cloud-only)'
  onPremisesImmutableId: string
}

export interface EntraOrgPerson {
  displayName: string
  upn: string
  title: string
  department: string
  relation: 'Manager' | 'Direct Report' | 'Peer'
}

export interface EntraAssignedPlan {
  plan: string
  service: string
  capabilityStatus: 'Enabled' | 'PendingInput' | 'Suspended'
}

export interface EntraProfile {
  userPrincipalName: string
  displayName: string
  objectId: string
  mail: string
  proxyAddresses: string[]
  userType: 'Member' | 'Guest'
  creationType: string
  companyName: string
  businessPhones: string[]
  mobilePhone: string
  preferredLanguage: string
  onPremisesSamAccountName: string
  onPremisesSid: string
  onPremisesSyncEnabled: boolean
  hybridSync: EntraHybridSyncStatus
  extensionAttributes: Array<{ key: string; value: string }>
  employeeId: string
  employeeType: 'Member' | 'Service Account' | 'Privileged Admin' | 'Contractor'
  jobTitle: string
  department: string
  manager: string
  managerUpn: string
  directReports: EntraOrgPerson[]
  peers: EntraOrgPerson[]
  officeLocation: string
  usageLocation: string
  homeGeo: GeoPoint
  accountEnabled: boolean
  createdDateTime: string
  lastPasswordChangeDateTime: string
  signInSessionsValidFromDateTime: string
  refreshTokensValidFromDateTime: string
  passwordPolicies: string
  assignedLicenses: string[]
  assignedPlans: EntraAssignedPlan[]
  perUserMfaState: 'Disabled' | 'Enabled' | 'Enforced'
  ssprRegistered: boolean
  ssprCapable: boolean
  passwordlessCapable: boolean
  systemPreferredMfa: string
  userRiskLevel: 'none' | 'low' | 'medium' | 'high'
  signInRiskLevel: 'none' | 'low' | 'medium' | 'high'
  riskState: 'none' | 'atRisk' | 'needsReview'
  blastRadius: 'Low' | 'Medium' | 'High' | 'Critical'
  blastRadiusFactors: string[]
  rbaRiskScore: number
  rbaFactors: Array<{ label: string; points: number }>
  privilegeTier: 'Tier-0' | 'Tier-1' | 'Standard' | 'Service'
  splunkPriority: 'critical' | 'high' | 'medium' | 'low'
  splunkWatchList: boolean
  roles: EntraDirectoryRole[]
  pimHistory: EntraPimHistoryRow[]
  azureRbacAssignments: EntraAzureRbacRole[]
  administrativeUnits: EntraAdminUnit[]
  appAssignments: EntraAppAssignment[]
  groups: EntraGroup[]
  devices: EntraDevice[]
  mfaMethods: EntraMfaMethod[]
}

export interface EntraCaPolicyEval {
  name: string
  result: 'success' | 'failure' | 'notApplied' | 'reportOnly'
  grantControls: string
  conditionsSatisfied: string
  conditionsNotSatisfied: string
  sessionControls: string[]
}

export interface EntraSignInEvent {
  id: string
  correlationId: string
  sessionId: string
  uniqueTokenIdentifier: string
  tokenIssuerDisplay: string
  incomingTokenType: string
  originalTransferMethod: 'none' | 'deviceCodeFlow' | 'authenticationTransfer'
  caeStatus: 'evaluated' | 'tokenRevocationEnforced' | 'notSupported'
  authenticationProcessingDetails: Array<{ key: string; value: string }>
  authenticationDetails: AuthStepDetail[]
  ts: string
  logTable: 'SigninLogs' | 'AADNonInteractiveUserSignInLogs' | 'AADServicePrincipalSignInLogs' | 'AADManagedIdentitySignInLogs' | 'IdentityLogonEvents'
  signInEventType: 'interactiveUser' | 'nonInteractiveUser' | 'servicePrincipal' | 'managedIdentity'
  interactive: boolean
  appDisplayName: string
  appId: string
  resourceDisplayName: string
  resourceId: string
  homeTenantId: string
  resourceTenantId: string
  appOwnerTenantId: string
  crossTenantAccessType: 'none' | 'b2bCollaboration' | 'b2bDirectConnect' | 'serviceProvider'
  clientAppUsed: string
  clientCredentialType: 'none' | 'clientSecret' | 'federatedIdentityCredential' | 'certificate'
  userAgent: string
  protocol: string
  tokenIssuerType: 'AzureAD' | 'ADFederationServices' | 'ExternalAzureAD'
  networkLocationDetails: string
  tokenProtectionStatus: 'bound' | 'unbound' | 'notApplied'
  flaggedForReview: boolean
  ipAddress: string
  asn: string
  asnOrg: string
  city: string
  country: string
  countryCode: string
  lat: number
  lon: number
  errorCode: number
  statusLabel: string
  authRequirement: 'singleFactorAuthentication' | 'multiFactorAuthentication'
  mfaDetail: string
  caStatus: 'success' | 'failure' | 'notApplied'
  caPolicies: EntraCaPolicyEval[]
  deviceDisplayName: string
  deviceOs: string
  deviceBrowser: string
  deviceTrust: 'Entra Joined' | 'Hybrid Entra Joined' | 'Entra Registered' | 'Unmanaged'
  deviceCompliant: boolean
  deviceManaged: boolean
  riskLevelDuringSignIn: 'none' | 'low' | 'medium' | 'high'
  riskEventTypes: string[]
  isCurrentAlert: boolean
  fromAlertEvidence?: boolean
}

export interface EntraActiveSession {
  id: string
  startedAt: string
  expiresAt: string
  app: string
  clientType: string
  ip: string
  geo: string
  device: string
  trust: string
  caeCapable: boolean
  status: 'active' | 'revoked' | 'expired'
}

export interface EntraNamedLocation {
  id: string
  name: string
  kind: 'IP ranges' | 'Countries / Regions'
  trusted: boolean
  definition: string
  matchedCurrentIp: boolean
}

export interface EntraTenantPosture {
  tenantId: string
  tenantDomain: string
  securityDefaults: boolean
  legacyAuthBlocked: boolean
  ssprPolicy: string
  userConsentPolicy: string
  defaultSessionLifetime: string
  caeTenantEnabled: boolean
  riskySignInPolicy: 'Enforced' | 'Report-only'
  mfaRegistrationCampaign: 'Enabled' | 'Disabled'
}

export interface EntraRiskDetection {
  id: string
  table: 'AADUserRiskEvents' | 'AADServicePrincipalRiskEvents'
  detectedAt: string
  riskEventType: string
  riskLevel: 'low' | 'medium' | 'high'
  riskState: 'atRisk' | 'confirmedSafe' | 'remediated' | 'dismissed'
  detectionTimingType: 'realtime' | 'offline'
  ipAddress: string
  location: string
  source: string
  correlationId: string
  additionalInfo: string
}

export interface EntraOAuthGrant {
  id: string
  appDisplayName: string
  appId: string
  consentType: 'AllPrincipals' | 'Principal'
  publisherVerified: boolean
  scopes: string[]
  scopeRisk: 'Low' | 'Medium' | 'High' | 'Critical'
  offlineAccess: boolean
  grantedAt: string
  replyUrl: string
  reviewNote: string
  fromAlertEvidence?: boolean
}

export interface M365ActivityEvent {
  id: string
  ts: string
  table: 'OfficeActivity' | 'CloudAppEvents'
  workload: 'Exchange' | 'SharePoint' | 'OneDrive' | 'Teams' | 'AzureAD'
  operation: string
  clientIp: string
  objectId: string
  resultStatus: 'Succeeded' | 'Failed'
  detail: string
}

export interface TravelLeg {
  fromEventId: string
  toEventId: string
  fromLabel: string
  toLabel: string
  fromTs: string
  toTs: string
  distanceKm: number
  elapsedHours: number
  impliedSpeedKmh: number
  assessment: 'same-location' | 'plausible' | 'borderline' | 'impossible'
  analystNote: string
}

export interface EntraAuditEvent {
  id: string
  ts: string
  category: 'UserManagement' | 'Authentication' | 'GroupManagement' | 'RoleManagement' | 'ApplicationManagement' | 'Device'
  activityDisplayName: string
  result: 'success' | 'failure'
  initiatedBy: string
  target: string
  correlationId: string
  detail: string
}

export interface UebaComparisonRow {
  metric: string
  peerBaseline: string
  observed: string
  status: 'normal' | 'novel' | 'verify'
}

export interface UebaSummary {
  usersInsights: Array<{ label: string; value: string; flag: boolean }>
  activityInsights: Array<{ label: string; value: string; flag: boolean }>
  peerComparison: UebaComparisonRow[]
}

export interface EntityGraphNode {
  id: string
  kind: 'user' | 'ip' | 'device' | 'role' | 'oauth' | 'group' | 'app'
  label: string
  sub: string
  elevated: boolean
}

export interface EntityGraphEdge {
  from: string
  to: string
  relation: string
}

export interface EntityGraph {
  nodes: EntityGraphNode[]
  edges: EntityGraphEdge[]
}

export interface UnifiedTimelineEntry {
  id: string
  ts: string
  relativeLabel: string
  source: 'SigninLogs' | 'NonInteractive' | 'ServicePrincipal' | 'AuditLogs' | 'RiskEvents' | 'OAuth' | 'OfficeActivity'
  title: string
  summary: string
  actor: string
  ip: string
  tone: 'neutral' | 'info' | 'warn' | 'alert'
}

export interface CaWhatIfOverrides {
  enforceLegacyBlock: boolean
  enforceCompliantDevice: boolean
  enforcePhishingResistantMfa: boolean
  enforceTokenProtection: boolean
  enforceRiskBlock: boolean
  trustNamedLocation: boolean
}

export interface CaSimulationResult {
  policy: string
  baseline: 'pass' | 'block' | 'reportOnly' | 'notApplied'
  simulated: 'pass' | 'block' | 'notApplied'
  reason: string
}

export interface ContainmentSimulationOutcome {
  accountEnabled: boolean
  sessionsValidFrom: string
  userRiskState: string
  mfaReRegRequired: boolean
  invalidatedSessionIds: string[]
  survivingOAuthGrants: string[]
  revokedOAuthGrants: string[]
  notes: string[]
}

export interface EntraDirectoryEntry {
  username: string
  displayName: string
  upn: string
  alertCount: number
  highestSeverity: string
  latestAlertId: string
  sourceLabel: string
}

export interface EntraOwnedApp {
  displayName: string
  appId: string
  objectId: string
  signInAudience: 'AzureADMyOrg' | 'AzureADMultipleOrgs'
  credentialType: 'Client Secret' | 'Certificate' | 'Federated OIDC'
  secretExpiresAt: string
  daysUntilExpiry: number
  highPrivAppRoles: string[]
  publisherStatus: 'Verified' | 'Unverified'
  note: string
}

export interface EntraInboxRule {
  id: string
  name: string
  enabled: boolean
  conditions: string
  actions: string
  createdAt: string
  flagged: boolean
}

export interface EntraMailboxDelegate {
  user: string
  permission: 'FullAccess' | 'SendAs' | 'SendOnBehalf'
  grantedAt: string
}

export interface EntraMailboxForensics {
  forwardingSmtpAddress: string | null
  deliverToMailboxAndForward: boolean
  auditEnabled: boolean
  inboxRules: EntraInboxRule[]
  delegates: EntraMailboxDelegate[]
}

export interface EntraInvestigationDossier {
  simulated: true
  version: 5
  tenantPosture: EntraTenantPosture
  namedLocations: EntraNamedLocation[]
  profile: EntraProfile
  ownedApps: EntraOwnedApp[]
  mailboxForensics: EntraMailboxForensics
  activeSessions: EntraActiveSession[]
  signIns: EntraSignInEvent[]
  riskDetections: EntraRiskDetection[]
  oauthGrants: EntraOAuthGrant[]
  m365Activities: M365ActivityEvent[]
  travelLegs: TravelLeg[]
  auditLogs: EntraAuditEvent[]
  ueba: UebaSummary
  entityGraph: EntityGraph
  timeline: UnifiedTimelineEntry[]
  siemPlaybooks: SiemPivotBlock[]
  investigationChecklist: string[]
}

export interface EntraAlertInput {
  id: string
  username?: string | null
  hostname?: string | null
  srcIP?: string | null
  dstIP?: string | null
  createdAt?: string | null
  severity?: string | null
  source?: string | null
  category?: string | null
  protocol?: string | null
  mitreId?: string | null
  enrichment?: { srcGeo?: string | null; srcASN?: string | null } | null
  evidence?: { identity?: IdentityMeta | null; corp?: CorpContext | null } | null
}

// ---------- deterministic PRNG ----------

function hashSeed(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function makeRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function detUuid(rng: () => number): string {
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(rng() * 16).toString(16)).join('')
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${['8', '9', 'a', 'b'][Math.floor(rng() * 4)]}${hex(3)}-${hex(12)}`
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)]!
}

// ---------- Geo & Haversine ----------

const OFFICE_GEOS: readonly GeoPoint[] = [
  { city: 'Bengaluru', country: 'India', countryCode: 'IN', lat: 12.9716, lon: 77.5946, asn: 'AS55836', org: 'Corporate Fiber (Reliance Jio)' },
  { city: 'Hyderabad', country: 'India', countryCode: 'IN', lat: 17.385, lon: 78.4867, asn: 'AS9498', org: 'Corporate Fiber (Bharti Airtel)' },
  { city: 'Mumbai', country: 'India', countryCode: 'IN', lat: 19.076, lon: 72.8777, asn: 'AS45609', org: 'Corporate Office ISP' },
  { city: 'London', country: 'United Kingdom', countryCode: 'GB', lat: 51.5074, lon: -0.1278, asn: 'AS2856', org: 'Corporate Office (BT)' },
  { city: 'Frankfurt', country: 'Germany', countryCode: 'DE', lat: 50.1109, lon: 8.6821, asn: 'AS3320', org: 'Corporate Office (DTAG)' },
  { city: 'New York', country: 'United States', countryCode: 'US', lat: 40.7128, lon: -74.006, asn: 'AS7922', org: 'Corporate Office (Comcast Business)' },
  { city: 'Seattle', country: 'United States', countryCode: 'US', lat: 47.6062, lon: -122.3321, asn: 'AS7018', org: 'Corporate Office (AT&T)' },
  { city: 'Singapore', country: 'Singapore', countryCode: 'SG', lat: 1.3521, lon: 103.8198, asn: 'AS7473', org: 'Corporate Office (Singtel)' },
]

const ALT_GEO_LOOKUP: Array<{ re: RegExp; pt: Omit<GeoPoint, 'asn' | 'org'> }> = [
  { re: /\bindia|bengaluru|bangalore|mumbai|hyderabad|delhi|chennai|pune|\bin\b/i, pt: { city: 'Mumbai', country: 'India', countryCode: 'IN', lat: 19.076, lon: 72.8777 } },
  { re: /\bunited kingdom|london|\buk\b|\bgb\b/i, pt: { city: 'London', country: 'United Kingdom', countryCode: 'GB', lat: 51.5074, lon: -0.1278 } },
  { re: /\bgermany|frankfurt|berlin|\bde\b/i, pt: { city: 'Frankfurt', country: 'Germany', countryCode: 'DE', lat: 50.1109, lon: 8.6821 } },
  { re: /\bnetherlands|amsterdam|\bnl\b/i, pt: { city: 'Amsterdam', country: 'Netherlands', countryCode: 'NL', lat: 52.3676, lon: 4.9041 } },
  { re: /\brussia|moscow|\bru\b/i, pt: { city: 'Moscow', country: 'Russia', countryCode: 'RU', lat: 55.7558, lon: 37.6173 } },
  { re: /\bchina|beijing|shanghai|\bcn\b/i, pt: { city: 'Shanghai', country: 'China', countryCode: 'CN', lat: 31.2304, lon: 121.4737 } },
  { re: /\bsingapore|\bsg\b/i, pt: { city: 'Singapore', country: 'Singapore', countryCode: 'SG', lat: 1.3521, lon: 103.8198 } },
  { re: /\bjapan|tokyo|\bjp\b/i, pt: { city: 'Tokyo', country: 'Japan', countryCode: 'JP', lat: 35.6762, lon: 139.6503 } },
  { re: /\bbrazil|sao paulo|\bbr\b/i, pt: { city: 'São Paulo', country: 'Brazil', countryCode: 'BR', lat: -23.5505, lon: -46.6333 } },
  { re: /\bnigeria|lagos|\bng\b/i, pt: { city: 'Lagos', country: 'Nigeria', countryCode: 'NG', lat: 6.5244, lon: 3.3792 } },
  { re: /\bfrance|paris|\bfr\b/i, pt: { city: 'Paris', country: 'France', countryCode: 'FR', lat: 48.8566, lon: 2.3522 } },
  { re: /\bromania|bucharest|\bro\b/i, pt: { city: 'Bucharest', country: 'Romania', countryCode: 'RO', lat: 44.4268, lon: 26.1025 } },
  { re: /\bunited states|new york|ashburn|seattle|chicago|us\b/i, pt: { city: 'Ashburn', country: 'United States', countryCode: 'US', lat: 39.0438, lon: -77.4874 } },
  { re: /\bcanada|toronto|\bca\b/i, pt: { city: 'Toronto', country: 'Canada', countryCode: 'CA', lat: 43.6532, lon: -79.3832 } },
  { re: /\baustralia|sydney|\bau\b/i, pt: { city: 'Sydney', country: 'Australia', countryCode: 'AU', lat: -33.8688, lon: 151.2093 } },
]

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(a))))
}

export function evaluateTravelVelocity(
  distanceKm: number,
  elapsedHours: number,
): { speedKmh: number; assessment: TravelLeg['assessment']; note: string } {
  const safeHours = Math.max(0.05, elapsedHours)
  const speedKmh = Math.round(distanceKm / safeHours)
  if (distanceKm < 50) {
    return { speedKmh, assessment: 'same-location', note: 'Within local metro radius (<50 km).' }
  }
  if (speedKmh <= 900) {
    return { speedKmh, assessment: 'plausible', note: 'Physically achievable by commercial travel — still verify VPN/ticket context.' }
  }
  if (speedKmh <= 1400) {
    return { speedKmh, assessment: 'borderline', note: 'Check corporate VPN egress, mobile carrier NAT, or split-tunneling before escalating.' }
  }
  return { speedKmh, assessment: 'impossible', note: 'Exceeds commercial flight speed — verify token/session replay, proxy exit, or concurrent device usage.' }
}

/** Pure Conditional Access What-If policy simulator (Entra CA blade parity). */
export function simulateConditionalAccess(
  ev: EntraSignInEvent,
  overrides: CaWhatIfOverrides,
  hasPhishingResistantMfa: boolean,
): CaSimulationResult[] {
  const legacy = /legacy|pop|imap|smtp|basic/i.test(`${ev.clientAppUsed} ${ev.protocol}`)
  const hasDeviceCode = ev.originalTransferMethod === 'deviceCodeFlow'
  const tokenBound = ev.caeStatus === 'evaluated' && ev.deviceCompliant
  const elevatedRisk = ev.riskLevelDuringSignIn === 'medium' || ev.riskLevelDuringSignIn === 'high'
  const bypassedByTrustedNet = Boolean(overrides.trustNamedLocation)

  return [
    {
      policy: 'CA01 · Require MFA (All Users)',
      baseline: ev.authRequirement === 'multiFactorAuthentication' && ev.errorCode === 0 ? 'pass' : ev.errorCode === 50074 ? 'block' : 'notApplied',
      simulated: bypassedByTrustedNet ? 'notApplied' : ev.authRequirement === 'multiFactorAuthentication' ? 'pass' : 'block',
      reason: bypassedByTrustedNet
        ? 'Excluded: simulated trusted Named Location bypass.'
        : ev.authRequirement === 'multiFactorAuthentication' ? 'MFA claim satisfied in session.' : 'Single-factor attempt challenged by CA01.',
    },
    {
      policy: 'CA02 · Require Compliant Device',
      baseline: ev.deviceCompliant ? 'pass' : ev.caStatus === 'failure' ? 'block' : 'reportOnly',
      simulated: ev.deviceCompliant ? 'pass' : overrides.enforceCompliantDevice ? 'block' : 'pass',
      reason: ev.deviceCompliant
        ? `${ev.deviceDisplayName} reports Intune compliant.`
        : overrides.enforceCompliantDevice
          ? `Blocked: ${ev.deviceTrust} fails enforced Intune compliance check (AADSTS53000).`
          : 'Permitted under current exception / report-only state.',
    },
    {
      policy: 'CA03 · Phishing-Resistant MFA (FIDO2 / WHfB)',
      baseline: hasPhishingResistantMfa ? 'pass' : 'reportOnly',
      simulated: hasPhishingResistantMfa ? 'pass' : overrides.enforcePhishingResistantMfa ? 'block' : 'pass',
      reason: hasPhishingResistantMfa
        ? 'Hardware-bound FIDO2 / OIDC credential satisfied.'
        : overrides.enforcePhishingResistantMfa
          ? 'Blocked: push/SMS method does not meet phishing-resistant auth strength.'
          : 'Permitted while push MFA remains allowed.',
    },
    {
      policy: 'CA04 · Block Legacy Auth & Device Code Flow',
      baseline: legacy || hasDeviceCode ? 'reportOnly' : 'notApplied',
      simulated: legacy || hasDeviceCode ? (overrides.enforceLegacyBlock ? 'block' : 'pass') : 'notApplied',
      reason: legacy
        ? overrides.enforceLegacyBlock ? 'Blocked: legacy protocol rejected (AADSTS53003).' : 'Allowed until CA04 moves from report-only to enforced.'
        : hasDeviceCode
          ? overrides.enforceLegacyBlock ? 'Blocked: OAuth deviceCodeFlow denied by policy.' : 'deviceCodeFlow allowed — review T1528 exposure.'
          : 'Modern interactive OAuth2 / OIDC flow.',
    },
    {
      policy: 'CA06 · Token Protection & CAE Enforcement',
      baseline: tokenBound ? 'pass' : 'reportOnly',
      simulated: tokenBound ? 'pass' : overrides.enforceTokenProtection ? 'block' : 'pass',
      reason: tokenBound
        ? 'PRT-bound token with CAE active.'
        : overrides.enforceTokenProtection
          ? 'Blocked: unbound bearer token rejected (AADSTS50097).'
          : 'Unbound bearer token permitted without hardware binding.',
    },
    {
      policy: 'CA07 · Risk-Based Sign-In (Medium+)',
      baseline: elevatedRisk ? 'reportOnly' : 'notApplied',
      simulated: bypassedByTrustedNet
        ? 'notApplied'
        : elevatedRisk
          ? overrides.enforceRiskBlock ? 'block' : 'pass'
          : 'notApplied',
      reason: bypassedByTrustedNet
        ? 'Excluded: source simulated as trusted Named Location.'
        : elevatedRisk
          ? overrides.enforceRiskBlock ? `Blocked / fresh MFA forced for signInRisk=${ev.riskLevelDuringSignIn} (AADSTS53003).` : 'Allowed while CA07 remains in report-only mode.'
          : 'Sign-in risk is low/none — policy not triggered.',
    },
  ]
}

/** Pure simulated containment state preview — shows exact Entra IR effects & surviving OAuth tokens. */
export function simulateContainmentState(
  dossier: Pick<EntraInvestigationDossier, 'profile' | 'activeSessions' | 'oauthGrants'>,
  selectedActionIds: ReadonlySet<string>,
  nowIso?: string,
): ContainmentSimulationOutcome {
  const revokeSessions = selectedActionIds.has('revoke-sessions')
  const resetPwd = selectedActionIds.has('reset-pwd')
  const blockSignIn = selectedActionIds.has('block-signin')
  const mfaRereg = selectedActionIds.has('require-mfa-rereg')
  const confirmComp = selectedActionIds.has('confirm-compromised')
  const revokeOauth = selectedActionIds.has('revoke-oauth')

  const sessionsInvalidated = revokeSessions || resetPwd || blockSignIn
  const effectiveTs = sessionsInvalidated
    ? (nowIso ?? new Date().toISOString())
    : dossier.profile.signInSessionsValidFromDateTime

  const invalidatedSessionIds = sessionsInvalidated
    ? dossier.activeSessions.filter((s) => s.status === 'active').map((s) => s.id)
    : []

  const highRiskOffline = dossier.oauthGrants.filter((g) => g.offlineAccess && g.scopeRisk !== 'Low')
  const survivingOAuthGrants = revokeOauth ? [] : highRiskOffline.map((g) => g.appDisplayName)
  const revokedOAuthGrants = revokeOauth ? highRiskOffline.map((g) => g.appDisplayName) : []

  const notes: string[] = []
  if (sessionsInvalidated) {
    notes.push(`signInSessionsValidFromDateTime advances to ${effectiveTs}; CAE-aware apps revoke in 60–90s, legacy clients up to 1h.`)
  }
  if ((revokeSessions || resetPwd) && survivingOAuthGrants.length) {
    notes.push(`GAP ALERT: ${survivingOAuthGrants.length} delegated OAuth grant(s) with offline_access (${survivingOAuthGrants.join(', ')}) SURVIVE password reset & session revocation unless separately revoked.`)
  }
  if (blockSignIn) {
    notes.push('accountEnabled becomes false; subsequent auth fails with AADSTS50057.')
  }
  if (confirmComp) {
    notes.push('ID Protection elevates userRiskLevel=high (riskState=confirmedCompromised) and fires risk-based CA policies.')
  }
  if (mfaRereg) {
    notes.push('Existing MFA methods require re-registration on next interactive sign-in (AADSTS50072/50079).')
  }
  if (revokeOauth && revokedOAuthGrants.length) {
    notes.push(`Elevated OAuth2 permission grants removed: ${revokedOAuthGrants.join(', ')}.`)
  }

  return {
    accountEnabled: blockSignIn ? false : dossier.profile.accountEnabled,
    sessionsValidFrom: effectiveTs,
    userRiskState: confirmComp ? 'confirmedCompromised (high)' : dossier.profile.riskState,
    mfaReRegRequired: mfaRereg,
    invalidatedSessionIds,
    survivingOAuthGrants,
    revokedOAuthGrants,
    notes,
  }
}

/** Build a deduplicated directory of all accounts across the open Alert Queue. */
export function buildEntraDirectory(
  allAlerts: Array<{ id: string; username?: string | null; severity?: string | null; source?: string | null }>,
  primaryUsername?: string | null,
): EntraDirectoryEntry[] {
  const sevRank: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1, info: 0 }
  const map = new Map<string, EntraDirectoryEntry>()
  for (const a of allAlerts) {
    const raw = (a.username ?? '').trim()
    if (!raw || raw === '—' || /^unknown$/i.test(raw)) continue
    const key = raw.includes('@') ? raw.split('@')[0]!.toLowerCase() : raw.toLowerCase()
    const display = raw.includes('@') ? raw.split('@')[0]! : raw
    const existing = map.get(key)
    const sev = a.severity ?? 'Medium'
    if (existing) {
      existing.alertCount += 1
      if ((sevRank[sev.toLowerCase()] ?? 0) > (sevRank[existing.highestSeverity.toLowerCase()] ?? 0)) {
        existing.highestSeverity = sev
        existing.latestAlertId = a.id
      }
    } else {
      map.set(key, {
        username: raw,
        displayName: display.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        upn: raw.includes('@') ? raw : `${key}@corp.example`,
        alertCount: 1,
        highestSeverity: sev,
        latestAlertId: a.id,
        sourceLabel: a.source ?? 'Queue',
      })
    }
  }
  const primaryKey = (primaryUsername ?? '').trim().toLowerCase().split('@')[0] ?? ''
  return [...map.values()].sort((a, b) => {
    const aPri = a.username.toLowerCase().split('@')[0] === primaryKey ? 1 : 0
    const bPri = b.username.toLowerCase().split('@')[0] === primaryKey ? 1 : 0
    if (aPri !== bPri) return bPri - aPri
    return (sevRank[b.highestSeverity.toLowerCase()] ?? 0) - (sevRank[a.highestSeverity.toLowerCase()] ?? 0) || b.alertCount - a.alertCount
  })
}

export interface ProjectDirectoryEntry {
  key: string
  username: string
  samAccountName: string
  userPrincipalName: string
  displayName: string
  employeeId: string
  objectId: string
  department: string
  jobTitle: string
  manager: string
  officeLocation: string
  countryCode: string
  employeeType: 'Member' | 'Privileged Admin' | 'Service Account' | 'Guest'
  privilegeTier: 'Tier-0' | 'Tier-1' | 'Standard' | 'Service'
  estateLabel: string
  accountEnabled: boolean
  hasQueueAlert: boolean
}

export interface DirectorySearchFilter {
  query?: string
  employeeType?: 'all' | ProjectDirectoryEntry['employeeType']
  department?: string
  office?: string
  browseAll?: boolean
}

interface CoreUserIdentity {
  cleanUser: string
  key: string
  isService: boolean
  isAdmin: boolean
  isGuest: boolean
  homeGeo: GeoPoint
  baseDept: string
  baseTitle: string
  mgrObj: (typeof MANAGERS)[number]
  objectId: string
  sidTail: number
  createdDaysAgo: number
  pwDaysAgo: number
  employeeId: string
  upn: string
  sam: string
  baseDisplayName: string
  baseEmployeeType: ProjectDirectoryEntry['employeeType']
  basePrivilegeTier: ProjectDirectoryEntry['privilegeTier']
}

/**
 * Single canonical per-user identity seed generator shared by BOTH
 * buildProjectWideDirectory() and buildEntraInvestigation().
 * Always draws uRng in the exact same order regardless of HR overrides
 * so Employee ID (EMP-XXXXX / SVC-XXXX) and Object ID never drift.
 */
function deriveCoreUserIdentity(rawUser: string): CoreUserIdentity {
  const cleanUser = rawUser.includes('@') ? rawUser.split('@')[0]! : rawUser.replace(/[^a-zA-Z0-9._-]/g, '')
  const key = cleanUser.toLowerCase()
  const uRng = makeRng(hashSeed(`entra-user::${key}`))
  const isService = /^(svc[-_]|app[-_]|role[-_]|system$|daemon|bot[-_]|autoreporter|mdm\.)/i.test(cleanUser)
  const isAdmin = /admin|priv|root|secops|domain/i.test(cleanUser)
  const isGuest = /#ext#|guest|external|vendor/i.test(rawUser)
  const homeGeo = pick(OFFICE_GEOS, uRng)
  const baseDept = isService ? 'IT Operations (Non-Human)' : pick(DEPARTMENTS, uRng)
  const baseTitle = isService ? 'Workload / Automation Identity' : isAdmin ? 'Privileged Identity Administrator' : pick(TITLES, uRng)
  const mgrObj = pick(MANAGERS, uRng)
  const objectId = detUuid(uRng)
  const sidTail = 1100 + Math.floor(uRng() * 8800)
  const createdDaysAgo = 90 + Math.floor(uRng() * 900)
  const pwDaysAgo = isService ? 180 + Math.floor(uRng() * 180) : 12 + Math.floor(uRng() * 75)
  const employeeId = isService ? `SVC-${sidTail}` : `EMP-${10000 + sidTail}`
  const upn = rawUser.includes('@') ? rawUser : `${key}@corp.example`
  const sam = cleanUser.slice(0, 20).toLowerCase()
  const baseDisplayName = isService ? `Service: ${cleanUser}` : cleanUser.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  const baseEmployeeType: ProjectDirectoryEntry['employeeType'] = isGuest ? 'Guest' : isAdmin ? 'Privileged Admin' : isService ? 'Service Account' : 'Member'
  const basePrivilegeTier: ProjectDirectoryEntry['privilegeTier'] = isAdmin ? 'Tier-0' : isService ? 'Service' : /finance|hr|legal|exec|security/i.test(baseDept) ? 'Tier-1' : 'Standard'

  return {
    cleanUser,
    key,
    isService,
    isAdmin,
    isGuest,
    homeGeo,
    baseDept,
    baseTitle,
    mgrObj,
    objectId,
    sidTail,
    createdDaysAgo,
    pwDaysAgo,
    employeeId,
    upn,
    sam,
    baseDisplayName,
    baseEmployeeType,
    basePrivilegeTier,
  }
}

function slugFromPersonName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '')
}

type HrDirectoryHint = {
  employee?: string
  department?: string
  title?: string
  manager?: string
  site?: string
}

function deriveProjectEntry(
  rawUser: string,
  estateLabel: string,
  hasQueueAlert: boolean,
  hr?: HrDirectoryHint | null,
): ProjectDirectoryEntry {
  const core = deriveCoreUserIdentity(rawUser)
  const dept = hr?.department || core.baseDept
  const title = hr?.title || core.baseTitle
  const privilegeTier: ProjectDirectoryEntry['privilegeTier'] = core.isAdmin
    ? 'Tier-0'
    : core.isService
      ? 'Service'
      : /finance|hr|legal|exec|security/i.test(dept)
        ? 'Tier-1'
        : 'Standard'

  return {
    key: core.key,
    username: rawUser,
    samAccountName: core.sam,
    userPrincipalName: core.upn,
    displayName: hr?.employee || core.baseDisplayName,
    employeeId: core.employeeId,
    objectId: core.objectId,
    department: dept,
    jobTitle: title,
    manager: hr?.manager || core.mgrObj.name,
    officeLocation: hr?.site || `${core.homeGeo.city}, ${core.homeGeo.country}`,
    countryCode: core.homeGeo.countryCode,
    employeeType: core.baseEmployeeType,
    privilegeTier,
    estateLabel,
    accountEnabled: true,
    hasQueueAlert,
  }
}

/** Canonical project-wide Entra ID directory covering USERNAMES, all 6 company ESTATES, managers/peers, and live queue accounts (plus neutral HR metadata). */
export function buildProjectWideDirectory(
  allAlerts: Array<{
    username?: string | null
    evidence?: { corp?: { hr?: HrDirectoryHint | null } | null } | null
  }> = [],
): ProjectDirectoryEntry[] {
  const map = new Map<string, ProjectDirectoryEntry>()
  const upsert = (raw: string, estateLabel: string, fromQueue = false, hr?: HrDirectoryHint | null) => {
    const trimmed = raw.trim()
    if (!trimmed || trimmed === '—' || /^unknown$/i.test(trimmed)) return
    const clean = (trimmed.includes('@') ? trimmed.split('@')[0]! : trimmed.replace(/[^a-zA-Z0-9._-]/g, '')).toLowerCase()
    if (!clean) return
    const existing = map.get(clean)
    if (existing) {
      if (fromQueue) existing.hasQueueAlert = true
      if (existing.estateLabel === 'Core Enterprise' && estateLabel !== 'Core Enterprise') {
        existing.estateLabel = estateLabel
      }
      if (hr) {
        if (hr.employee) existing.displayName = hr.employee
        if (hr.department) {
          existing.department = hr.department
          if (existing.privilegeTier === 'Standard' && /finance|hr|legal|exec|security/i.test(hr.department)) {
            existing.privilegeTier = 'Tier-1'
          }
        }
        if (hr.title) existing.jobTitle = hr.title
        if (hr.manager) existing.manager = hr.manager
        if (hr.site) existing.officeLocation = hr.site
      }
      return
    }
    map.set(clean, deriveProjectEntry(trimmed, estateLabel, fromQueue, hr))
  }

  for (const u of USERNAMES) upsert(u, 'Core Enterprise', false)
  for (const estate of Object.values(ESTATES)) {
    for (const u of estate.users) upsert(u, estate.label, false)
    for (const s of estate.serviceAccounts) upsert(s, estate.label, false)
  }
  for (const m of MANAGERS) upsert(m.upn.split('@')[0]!, 'Executive Leadership', false)
  for (const p of PEER_POOL) upsert(p.upn.split('@')[0]!, 'Core Enterprise', false)
  upsert('j.patel', 'Core Enterprise', false)
  for (const a of allAlerts) {
    const hr = a.evidence?.corp?.hr ?? null
    if (a.username) upsert(a.username, 'Queue Identity', true, hr)
    if (hr?.manager) {
      const slug = slugFromPersonName(hr.manager)
      if (slug) upsert(slug, 'Management Directory', false, { employee: hr.manager })
    }
  }

  return [...map.values()].sort((a, b) => a.displayName.localeCompare(b.displayName))
}

/** Neutral search over the project-wide Entra ID directory (name, Employee ID w/ or w/o hyphen, UPN, SAM, Object ID, dept, title, office, estate). */
export function searchProjectDirectory(
  entries: ProjectDirectoryEntry[],
  filter: DirectorySearchFilter,
): ProjectDirectoryEntry[] {
  const q = (filter.query ?? '').trim().toLowerCase()
  const qCompact = q.replace(/[-\s_.]+/g, '')
  const typeF = filter.employeeType ?? 'all'
  const deptF = (filter.department ?? '').trim().toLowerCase()
  const officeF = (filter.office ?? '').trim().toLowerCase()
  const hasAnyFilter = Boolean(q || (typeF && typeF !== 'all') || (deptF && deptF !== 'all') || officeF || filter.browseAll)
  if (!hasAnyFilter) return []

  return entries.filter((e) => {
    if (typeF !== 'all' && e.employeeType !== typeF) return false
    if (deptF && deptF !== 'all' && e.department.toLowerCase() !== deptF) return false
    if (officeF && !`${e.officeLocation} ${e.countryCode}`.toLowerCase().includes(officeF)) return false
    if (!q) return true
    const hay = `${e.employeeId} ${e.displayName} ${e.username} ${e.samAccountName} ${e.userPrincipalName} ${e.objectId} ${e.department} ${e.jobTitle} ${e.manager} ${e.officeLocation} ${e.countryCode} ${e.estateLabel}`.toLowerCase()
    if (hay.includes(q)) return true
    if (qCompact.length >= 4) {
      const idCompact = `${e.employeeId} ${e.samAccountName} ${e.objectId}`.toLowerCase().replace(/[-\s_.]+/g, '')
      return idCompact.includes(qCompact)
    }
    return false
  })
}

function resolveGeo(geoHint: string | null | undefined, asnHint: string | null | undefined, fallback: GeoPoint, rng: () => number): GeoPoint {
  const raw = (geoHint ?? '').trim()
  const asnParts = (asnHint ?? '').trim().split(/\s+/)
  const asnCode = /^AS\d+$/i.test(asnParts[0] ?? '') ? asnParts[0]!.toUpperCase() : fallback.asn
  const asnOrg = asnParts.length > 1 ? asnParts.slice(1).join(' ') : (asnHint?.trim() || fallback.org)

  if (!raw || /internal|corp|rfc\s*1918|private|unknown|—/i.test(raw)) {
    return { ...fallback, asn: asnHint?.trim() ? asnCode : fallback.asn, org: asnHint?.trim() ? asnOrg : fallback.org }
  }
  for (const row of ALT_GEO_LOOKUP) {
    if (row.re.test(raw)) return { ...row.pt, asn: asnCode, org: asnOrg }
  }
  const alt = pick(OFFICE_GEOS, rng)
  return { city: raw.split(',')[0]?.trim() || alt.city, country: raw, countryCode: alt.countryCode, lat: alt.lat, lon: alt.lon, asn: asnCode, org: asnOrg }
}

function isPrivateIp(ip: string | null | undefined): boolean {
  if (!ip) return true
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|127\.|::1|fc|fd)/i.test(ip.trim())
}

function formatIsoOffset(baseMs: number, deltaMinutes: number): string {
  return new Date(baseMs + deltaMinutes * 60_000).toISOString()
}

function fmtRelative(deltaMin: number): string {
  if (deltaMin === 0) return 'T+0m'
  const abs = Math.abs(deltaMin)
  const sign = deltaMin < 0 ? '-' : '+'
  if (abs < 60) return `T${sign}${abs}m`
  if (abs < 1440) return `T${sign}${(abs / 60).toFixed(1).replace(/\.0$/, '')}h`
  return `T${sign}${Math.round(abs / 1440)}d`
}

const TENANT_ID = '9f3a61e2-4c7b-4f88-a2d1-0029c4b1e8a0'
const DEPARTMENTS = ['Finance Operations', 'Enterprise Sales', 'Platform Engineering', 'IT Operations', 'Customer Support', 'Human Resources', 'Legal & Compliance', 'Marketing'] as const
const TITLES = ['Financial Analyst', 'Account Executive', 'Systems Engineer', 'IT Support Specialist', 'Identity Administrator', 'Security Analyst', 'Operations Manager', 'DevOps Engineer'] as const
const MANAGERS = [
  { name: 'R. Whitfield', upn: 'r.whitfield@corp.example', title: 'VP Operations' },
  { name: 'D. Okafor', upn: 'd.okafor@corp.example', title: 'Director Engineering' },
  { name: 'M. Lindqvist', upn: 'm.lindqvist@corp.example', title: 'Director Finance' },
  { name: 'S. Parmenter', upn: 's.parmenter@corp.example', title: 'IAM Director' },
  { name: 'A. Duval', upn: 'a.duval@corp.example', title: 'General Counsel' },
  { name: 'J. Castellanos', upn: 'j.castellanos@corp.example', title: 'Head of Sales' },
  { name: 'T. Nakamura', upn: 't.nakamura@corp.example', title: 'VP Security' },
] as const
const PEER_POOL = [
  { name: 'K. Sharma', upn: 'k.sharma@corp.example', title: 'Senior Analyst' },
  { name: 'L. Meyer', upn: 'l.meyer@corp.example', title: 'Operations Specialist' },
  { name: 'C. Haddad', upn: 'c.haddad@corp.example', title: 'Staff Engineer' },
  { name: 'P. Kowalski', upn: 'p.kowalski@corp.example', title: 'Associate Analyst' },
  { name: 'N. Sato', upn: 'n.sato@corp.example', title: 'Program Lead' },
  { name: 'E. Boateng', upn: 'e.boateng@corp.example', title: 'Systems Administrator' },
] as const
const LICENSES = ['Microsoft 365 E5', 'Microsoft Entra ID P2', 'Defender Suite', 'Power BI Pro'] as const

export function buildEntraInvestigation(alert: EntraAlertInput): EntraInvestigationDossier {
  const rawUser = (alert.username ?? '').trim() || 'unknown.user'
  const core = deriveCoreUserIdentity(rawUser)
  const { cleanUser, homeGeo, mgrObj, objectId, sam, sidTail, createdDaysAgo, pwDaysAgo, upn } = core
  const seed = hashSeed(`entra::${core.key}::${alert.id}`)
  const uRng = makeRng(hashSeed(`entra-user-detail::${core.key}`))
  const rng = makeRng(seed)

  const baseMs = alert.createdAt && !Number.isNaN(Date.parse(alert.createdAt))
    ? Date.parse(alert.createdAt)
    : Date.UTC(2027, 0, 1, 12, 0, 0)

  const idMeta = alert.evidence?.identity ?? null
  const hr = alert.evidence?.corp?.hr ?? null

  const isService = core.isService || /service/i.test(idMeta?.accountType ?? '')
  const isAdmin = core.isAdmin || /admin|priv|tier-0/i.test(`${idMeta?.accountType ?? ''} ${idMeta?.privilegeLevel ?? ''}`)
  const isGuest = core.isGuest

  const dept = hr?.department || core.baseDept
  const title = hr?.title || core.baseTitle
  const manager = hr?.manager || mgrObj.name
  const managerUpn = hr?.manager
    ? `${slugFromPersonName(hr.manager)}@corp.example`
    : mgrObj.upn
  const displayName = hr?.employee || core.baseDisplayName
  const syncEnabled = !isGuest && (!isService || rng() > 0.5)

  const privilegeTier: EntraProfile['privilegeTier'] = isAdmin ? 'Tier-0' : isService ? 'Service' : /finance|hr|legal|exec|security/i.test(dept) ? 'Tier-1' : 'Standard'

  const alertIp = (alert.srcIP ?? '').trim() || '198.51.100.42'
  const alertIsInternal = isPrivateIp(alertIp)
  const alertGeo = alertIsInternal
    ? { ...homeGeo, org: 'Corporate Internal Subnet', asn: homeGeo.asn }
    : resolveGeo(alert.enrichment?.srcGeo, alert.enrichment?.srcASN, homeGeo, rng)

  const alertGeoMismatch = alertGeo.city !== homeGeo.city || alertGeo.countryCode !== homeGeo.countryCode
  const sev = (alert.severity ?? 'Medium').toLowerCase()
  const isDeviceCodeCase = /T1528/i.test(alert.mitreId ?? '') && !alertIsInternal

  const rbaFactors: Array<{ label: string; points: number }> = []
  if (privilegeTier === 'Tier-0') rbaFactors.push({ label: 'Tier-0 privileged role / admin identity', points: 35 })
  else if (privilegeTier === 'Tier-1') rbaFactors.push({ label: 'Sensitive business unit (Tier-1)', points: 20 })
  else if (privilegeTier === 'Service') rbaFactors.push({ label: 'Non-human workload / service account', points: 15 })
  else rbaFactors.push({ label: 'Standard user baseline', points: 5 })

  if (sev === 'critical') rbaFactors.push({ label: 'Alert severity: Critical', points: 30 })
  else if (sev === 'high') rbaFactors.push({ label: 'Alert severity: High', points: 20 })
  else if (sev === 'medium') rbaFactors.push({ label: 'Alert severity: Medium', points: 10 })

  if (!alertIsInternal) rbaFactors.push({ label: 'External source IP observed', points: 10 })
  if (alertGeoMismatch) rbaFactors.push({ label: 'Sign-in city/country differs from home office', points: 15 })
  if (isDeviceCodeCase) rbaFactors.push({ label: 'External OAuth deviceCodeFlow transfer', points: 15 })
  if (idMeta?.riskSignals?.length) rbaFactors.push({ label: `${idMeta.riskSignals.length} identity risk signal(s) on alert`, points: Math.min(20, idMeta.riskSignals.length * 5) })

  const rbaRiskScore = Math.min(100, rbaFactors.reduce((s, f) => s + f.points, 0))
  const blastRadius: EntraProfile['blastRadius'] =
    privilegeTier === 'Tier-0' ? 'Critical' : privilegeTier === 'Tier-1' || isService ? 'High' : 'Low'

  const roles: EntraDirectoryRole[] = isAdmin
    ? [
        { roleName: 'Security Reader', assignmentType: 'Active', scope: '/', privileged: true, lastActivated: formatIsoOffset(baseMs, -1800) },
        { roleName: 'Privileged Role Administrator', assignmentType: 'Eligible (PIM)', scope: '/', privileged: true, lastActivated: formatIsoOffset(baseMs, -10080) },
        { roleName: 'Conditional Access Administrator', assignmentType: 'Eligible (PIM)', scope: '/', privileged: true, lastActivated: formatIsoOffset(baseMs, -21600) },
      ]
    : isService
      ? [{ roleName: 'Application Read/Write (Scoped)', assignmentType: 'Active', scope: '/applications', privileged: true, lastActivated: formatIsoOffset(baseMs, -720) }]
      : [{ roleName: 'Directory Reader (Inherited)', assignmentType: 'Active', scope: '/', privileged: false, lastActivated: formatIsoOffset(baseMs, -createdDaysAgo * 1440) }]

  const pimHistory: EntraPimHistoryRow[] = isAdmin
    ? [
        { roleName: 'Conditional Access Administrator', action: 'Activated', requestedAt: formatIsoOffset(baseMs, -21600), duration: '2h', justificationTicket: 'CHG-44109', approver: 'S. Parmenter' },
        { roleName: 'Privileged Role Administrator', action: 'Deactivated', requestedAt: formatIsoOffset(baseMs, -9960), duration: '1h', justificationTicket: 'CHG-44820', approver: 'Auto-policy' },
      ]
    : []

  const azureRbacAssignments: EntraAzureRbacRole[] = isAdmin
    ? [
        { roleDefinitionName: 'Security Reader', scope: '/subscriptions/prod-core-01', scopeLevel: 'Subscription', assignmentType: 'Active', inherited: true },
        { roleDefinitionName: 'Contributor', scope: '/subscriptions/prod-core-01/resourceGroups/rg-iam', scopeLevel: 'Resource Group', assignmentType: 'Eligible (PIM)', inherited: false },
      ]
    : isService
      ? [{ roleDefinitionName: 'Key Vault Secrets User', scope: '/subscriptions/prod-app-02/resourceGroups/rg-ci', scopeLevel: 'Resource Group', assignmentType: 'Active', inherited: false }]
      : [{ roleDefinitionName: 'Reader', scope: `/subscriptions/corp-shared/resourceGroups/rg-${dept.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}`, scopeLevel: 'Resource Group', assignmentType: 'Active', inherited: true }]

  const administrativeUnits: EntraAdminUnit[] = [
    { name: `AU-${homeGeo.countryCode}-Employees`, membershipType: 'Dynamic', scope: 'Users & Devices' },
    ...(privilegeTier === 'Tier-0' ? [{ name: 'AU-Tier0-Protected', membershipType: 'Assigned' as const, scope: 'Privileged Identities' }] : []),
  ]

  const appAssignments: EntraAppAssignment[] = [
    { displayName: 'Microsoft 365 Portal', appId: '00000002-0000-0ff1-ce00-000000000000', ssoMode: 'OIDC', role: 'User', publisher: 'Microsoft Corporation', lastAccess: formatIsoOffset(baseMs, -240) },
    { displayName: 'Corporate SSO (Workday)', appId: detUuid(uRng), ssoMode: 'SAML', role: isAdmin ? 'HR Auditor' : 'Employee', publisher: 'Workday, Inc.', lastAccess: formatIsoOffset(baseMs, -1440) },
    { displayName: 'Salesforce Enterprise', appId: detUuid(uRng), ssoMode: 'SAML', role: /sales/i.test(dept) ? 'AE Standard' : 'Read-Only', publisher: 'Salesforce.com', lastAccess: formatIsoOffset(baseMs, -2880) },
    ...(isAdmin ? [{ displayName: 'Azure Portal (ARM)', appId: 'c44b4083-3bb0-49c1-b47d-974e53cbdf3c', ssoMode: 'OIDC' as const, role: 'Privileged Admin', publisher: 'Microsoft Corporation', lastAccess: formatIsoOffset(baseMs, -180) }] : []),
  ]

  const groups: EntraGroup[] = [
    { name: `SG-${dept.replace(/[^A-Za-z0-9]/g, '').slice(0, 12)}-Users`, type: 'Dynamic', membershipSource: 'Dynamic', privileged: false, purpose: 'Department SaaS & SharePoint access' },
    { name: 'SG-ConditionalAccess-Baseline', type: 'Security', membershipSource: 'Transitive (Nested)', privileged: false, purpose: 'Enforces MFA & compliant device baseline' },
    ...(isAdmin ? [{ name: 'SG-Tier0-PAM-Admins', type: 'Security' as const, membershipSource: 'Direct' as const, privileged: true, purpose: 'PIM eligible approval group for admin roles' }] : []),
    ...(isService ? [{ name: 'SG-Workload-API-Principals', type: 'Security' as const, membershipSource: 'Direct' as const, privileged: true, purpose: 'Non-interactive service token scope' }] : []),
  ]

  const managedHost = alert.hostname && !/proxy|gw|dc-|fw|api|cloud/i.test(alert.hostname)
    ? alert.hostname
    : `${homeGeo.countryCode}-LT-${100 + Math.floor(uRng() * 890)}`

  const devices: EntraDevice[] = isService
    ? [{
        deviceId: detUuid(uRng),
        displayName: alert.hostname || 'cloud-runner-pool-01',
        os: 'Linux (Ubuntu 24.04)',
        osVersion: '6.8.0-49-generic',
        trustType: 'Hybrid Entra Joined',
        isCompliant: true,
        isManaged: true,
        mdm: 'Fleet MDM / Ansible',
        bitLockerEscrowed: false,
        defenderOnboarded: true,
        lapsEnabled: false,
        registeredDateTime: formatIsoOffset(baseMs, -createdDaysAgo * 1440),
        complianceGraceUntil: 'N/A',
        lastActivity: formatIsoOffset(baseMs, -15),
      }]
    : [
        {
          deviceId: detUuid(uRng),
          displayName: managedHost,
          os: pick(['Windows 11 24H2', 'macOS 15.2'], uRng),
          osVersion: '26100.2894',
          trustType: 'Hybrid Entra Joined',
          isCompliant: true,
          isManaged: true,
          mdm: 'Microsoft Intune',
          bitLockerEscrowed: true,
          defenderOnboarded: true,
          lapsEnabled: true,
          registeredDateTime: formatIsoOffset(baseMs, -(createdDaysAgo - 3) * 1440),
          complianceGraceUntil: 'Compliant (no grace active)',
          lastActivity: formatIsoOffset(baseMs, -30),
        },
        {
          deviceId: detUuid(uRng),
          displayName: `${cleanUser.slice(0, 8)}-mobile`,
          os: pick(['iOS 18.2', 'Android 15'], uRng),
          osVersion: '18.2.1',
          trustType: 'Entra Registered',
          isCompliant: true,
          isManaged: true,
          mdm: 'Intune MAM',
          bitLockerEscrowed: false,
          defenderOnboarded: true,
          lapsEnabled: false,
          registeredDateTime: formatIsoOffset(baseMs, -180 * 1440),
          complianceGraceUntil: 'Compliant',
          lastActivity: formatIsoOffset(baseMs, -195),
        },
      ]

  const mfaMethods: EntraMfaMethod[] = isService
    ? [{ method: 'Workload Identity Federation (OIDC)', state: 'Enabled', isDefault: true, phishingResistant: true, detail: 'GitHub/AKS OIDC issuer trust (no static secret)', lastUsed: formatIsoOffset(baseMs, -20) }]
    : [
        {
          method: isAdmin ? 'FIDO2 Security Key (Passkey)' : 'Microsoft Authenticator (Number Match)',
          state: 'Enabled',
          isDefault: true,
          phishingResistant: isAdmin,
          detail: isAdmin ? 'YubiKey 5C · AAGUID cb69481e-… · attestation verified' : 'Push + number matching + app/location context ON',
          lastUsed: formatIsoOffset(baseMs, -45),
        },
        ...(isAdmin
          ? [{ method: 'Microsoft Authenticator (Number Match)', state: 'Enabled' as const, isDefault: false, phishingResistant: false, detail: 'Backup push factor — restricted on Tier-0 portals', lastUsed: formatIsoOffset(baseMs, -4320) }]
          : [{ method: 'SMS Fallback (Legacy Policy Review)', state: 'Weak / Legacy' as const, isDefault: false, phishingResistant: false, detail: 'SIM-swap risk — candidate for migration to Passkey', lastUsed: formatIsoOffset(baseMs, -28800) }]),
      ]

  const hybridSync: EntraHybridSyncStatus = {
    syncEnabled,
    adDomain: syncEnabled ? 'CORP.INTERNAL' : 'None (cloud-native)',
    lastDirSyncTime: formatIsoOffset(baseMs, -24),
    syncHealth: syncEnabled ? 'Healthy' : 'Cloud-only',
    onPremAccountAgeDays: createdDaysAgo,
    adPasswordLastSet: idMeta?.passwordChangedAt || formatIsoOffset(baseMs, -pwDaysAgo * 1440),
    adUserAccountControl: isService ? 'NORMAL_ACCOUNT | DONT_EXPIRE_PASSWORD' : 'NORMAL_ACCOUNT',
    kerberosEncryption: syncEnabled ? (isService ? 'AES-128 / RC4 Review' : 'AES-256') : 'N/A (Cloud-only)',
    onPremisesImmutableId: syncEnabled ? `imm-${detUuid(uRng).slice(0, 16)}==` : 'N/A (Cloud-only)',
  }

  const peerSelection = [PEER_POOL[Math.floor(uRng() * 3)]!, PEER_POOL[3 + Math.floor(uRng() * 3)]!]
  const directReports: EntraOrgPerson[] = isAdmin
    ? [{ displayName: 'J. Patel', upn: 'j.patel@corp.example', title: 'IAM Analyst', department: dept, relation: 'Direct Report' }]
    : []
  const peers: EntraOrgPerson[] = peerSelection.map((p) => ({
    displayName: p.name,
    upn: p.upn,
    title: p.title,
    department: dept,
    relation: 'Peer',
  }))

  const sessionsValidFrom = formatIsoOffset(baseMs, -pwDaysAgo * 1440)
  const profile: EntraProfile = {
    userPrincipalName: upn,
    displayName,
    objectId,
    mail: upn,
    proxyAddresses: [`SMTP:${upn}`, `smtp:${sam}@corp.onmicrosoft.com`],
    userType: isGuest ? 'Guest' : 'Member',
    creationType: isGuest ? 'Invitation' : syncEnabled ? 'WindowsServerAD' : 'LocalAccount',
    companyName: 'Meridian Global Holdings (SIM)',
    businessPhones: [`+1 (555) 01${String(sidTail).slice(0, 2)}-${String(sidTail).slice(2, 4)}`],
    mobilePhone: isService ? '—' : `+1 (555) 019-${String(sidTail).slice(0, 4)}`,
    preferredLanguage: 'en-US',
    onPremisesSamAccountName: sam,
    onPremisesSid: `S-1-5-21-394810224-1109283741-88412093-${sidTail}`,
    onPremisesSyncEnabled: syncEnabled,
    hybridSync,
    extensionAttributes: [
      { key: 'extensionAttribute1 (CostCenter)', value: `CC-${100 + (sidTail % 800)}` },
      { key: 'extensionAttribute2 (Clearance)', value: privilegeTier === 'Tier-0' ? 'Restricted / PAM' : 'Standard Corporate' },
      { key: 'extensionAttribute3 (BadgeSite)', value: hr?.site || `${homeGeo.city} HQ` },
      { key: 'extensionAttribute4 (VPNProfile)', value: isService ? 'None' : 'Corp-SplitTunnel-Intune' },
    ],
    employeeId: core.employeeId,
    employeeType: isGuest ? 'Contractor' : isAdmin ? 'Privileged Admin' : isService ? 'Service Account' : 'Member',
    jobTitle: title,
    department: dept,
    manager,
    managerUpn,
    directReports,
    peers,
    officeLocation: hr?.site || `${homeGeo.city}, ${homeGeo.country}`,
    usageLocation: homeGeo.countryCode,
    homeGeo,
    accountEnabled: true,
    createdDateTime: formatIsoOffset(baseMs, -createdDaysAgo * 1440),
    lastPasswordChangeDateTime: idMeta?.passwordChangedAt || sessionsValidFrom,
    signInSessionsValidFromDateTime: sessionsValidFrom,
    refreshTokensValidFromDateTime: sessionsValidFrom,
    passwordPolicies: isService ? 'DisablePasswordExpiration (review key rotation)' : 'Default (Entra Smart Lockout enabled)',
    assignedLicenses: isService ? ['Workload Identity Premium'] : isAdmin ? [...LICENSES] : LICENSES.slice(0, 3),
    assignedPlans: [
      { plan: 'Exchange Online (Plan 2)', service: 'exchange', capabilityStatus: isService ? 'PendingInput' : 'Enabled' },
      { plan: 'Microsoft Defender for Endpoint P2', service: 'WinDefATP', capabilityStatus: 'Enabled' },
      { plan: 'Entra ID Protection (P2)', service: 'AADPremiumService', capabilityStatus: 'Enabled' },
      { plan: 'Teams Enterprise', service: 'TeamspaceAPI', capabilityStatus: 'Enabled' },
    ],
    perUserMfaState: isAdmin ? 'Enforced' : isService ? 'Disabled' : 'Enabled',
    ssprRegistered: !isService,
    ssprCapable: !isService,
    passwordlessCapable: isAdmin || isService,
    systemPreferredMfa: isAdmin ? 'FIDO2 Security Key' : isService ? 'OIDC Workload Federation' : 'Microsoft Authenticator (Number Match)',
    userRiskLevel: rbaRiskScore >= 75 ? 'high' : rbaRiskScore >= 50 ? 'medium' : rbaRiskScore >= 25 ? 'low' : 'none',
    signInRiskLevel: alertGeoMismatch && !alertIsInternal ? 'high' : !alertIsInternal ? 'medium' : 'none',
    riskState: rbaRiskScore >= 50 ? 'needsReview' : rbaRiskScore >= 25 ? 'atRisk' : 'none',
    blastRadius,
    blastRadiusFactors: [
      privilegeTier === 'Tier-0' ? 'Directory role scope reaches tenant-wide identity or security settings' : `Scoped primarily to ${dept} resources`,
      isService ? 'Automated credentials may hold broad non-interactive API permissions' : `Reports to ${manager} (${homeGeo.city} office)`,
      alert.hostname ? `Associated host observed: ${alert.hostname}` : 'No bound endpoint hostname in alert payload',
    ],
    rbaRiskScore,
    rbaFactors,
    privilegeTier,
    splunkPriority: rbaRiskScore >= 75 ? 'critical' : rbaRiskScore >= 50 ? 'high' : rbaRiskScore >= 25 ? 'medium' : 'low',
    splunkWatchList: privilegeTier === 'Tier-0' || rbaRiskScore >= 65,
    roles,
    pimHistory,
    azureRbacAssignments,
    administrativeUnits,
    appAssignments,
    groups,
    devices,
    mfaMethods,
  }

  // ---------- Tenant Posture & Named Locations ----------
  const tenantPosture: EntraTenantPosture = {
    tenantId: TENANT_ID,
    tenantDomain: 'corp.example',
    securityDefaults: false,
    legacyAuthBlocked: true,
    ssprPolicy: 'Enabled (All Users · 2 methods required)',
    userConsentPolicy: 'Verified publishers + low-risk scopes only',
    defaultSessionLifetime: '24h (CA Sign-in Frequency)',
    caeTenantEnabled: true,
    riskySignInPolicy: 'Report-only',
    mfaRegistrationCampaign: 'Enabled',
  }

  const baseIpPrefix = `10.${10 + Math.floor(uRng() * 120)}.${20 + Math.floor(uRng() * 180)}`
  const namedLocations: EntraNamedLocation[] = [
    { id: 'nl-hq', name: `NL-Office-${homeGeo.city}`, kind: 'IP ranges', trusted: true, definition: `${baseIpPrefix}.0/24`, matchedCurrentIp: alertIsInternal },
    { id: 'nl-vpn', name: 'NL-Corp-VPN-Egress', kind: 'IP ranges', trusted: true, definition: '203.0.113.0/26, 192.0.2.128/26', matchedCurrentIp: false },
    { id: 'nl-risk-cc', name: 'NL-Elevated-Review-Countries', kind: 'Countries / Regions', trusted: false, definition: 'RU, CN, KP, IR, BY', matchedCurrentIp: ['RU', 'CN', 'KP', 'IR', 'BY'].includes(alertGeo.countryCode) },
    { id: 'nl-partner', name: 'NL-Allowed-Home-Country', kind: 'Countries / Regions', trusted: false, definition: homeGeo.countryCode, matchedCurrentIp: alertGeo.countryCode === homeGeo.countryCode },
  ]
  const currentNetLocLabel = namedLocations.find((n) => n.matchedCurrentIp)?.name ?? 'Outside named locations'

  // ---------- Sign-In Events (all 4 real Entra Sign-in tabs + Auth waterfall) ----------
  const homeDevice = devices[0]!
  const signIns: EntraSignInEvent[] = []
  const baselineOffsets = [-4320, -2880, -1440, -720, -240]
  const baselineApps = ['Microsoft 365', 'Microsoft Teams', 'Outlook Web', 'SharePoint Online', 'Corporate SSO Portal']

  baselineOffsets.forEach((offsetMin, i) => {
    const corr = detUuid(rng)
    const app = baselineApps[i % baselineApps.length]!
    const nonInt = i % 2 === 1
    const ts = formatIsoOffset(baseMs, offsetMin)
    signIns.push({
      id: `si-base-${i}`,
      correlationId: corr,
      sessionId: `sess-${corr.slice(0, 8)}`,
      uniqueTokenIdentifier: `utk-${corr.slice(0, 12)}`,
      tokenIssuerDisplay: 'Microsoft Entra ID (Tenant)',
      incomingTokenType: nonInt ? 'primaryRefreshToken' : 'none',
      originalTransferMethod: 'none',
      caeStatus: 'evaluated',
      authenticationProcessingDetails: [
        { key: 'Legacy TLS', value: 'False' },
        { key: 'Is CAE Token', value: 'True' },
        { key: 'PRT Bound', value: nonInt ? 'True' : 'Issued' },
      ],
      authenticationDetails: nonInt
        ? [{ stepDateTime: ts, method: 'Previously satisfied', methodDetail: 'Primary Refresh Token', succeeded: true, resultDetail: 'SSO claim reused from device-bound PRT.', requestSequence: 1, statusSequence: 1 }]
        : [
            { stepDateTime: formatIsoOffset(baseMs, offsetMin - 0.1), method: 'Password', methodDetail: 'Hash sync validated', succeeded: true, resultDetail: 'Correct password provided.', requestSequence: 1, statusSequence: 1 },
            { stepDateTime: ts, method: mfaMethods[0]?.method ?? 'Authenticator', methodDetail: 'Number Match / FIDO2', succeeded: true, resultDetail: 'MFA completed by user.', requestSequence: 2, statusSequence: 2 },
          ],
      ts,
      logTable: nonInt ? 'AADNonInteractiveUserSignInLogs' : 'SigninLogs',
      signInEventType: nonInt ? 'nonInteractiveUser' : 'interactiveUser',
      interactive: !nonInt,
      appDisplayName: app,
      appId: detUuid(uRng),
      resourceDisplayName: app === 'Corporate SSO Portal' ? 'Corp-Internal-SAML' : 'Microsoft Graph',
      resourceId: '00000003-0000-0000-c000-000000000000',
      homeTenantId: TENANT_ID,
      resourceTenantId: TENANT_ID,
      appOwnerTenantId: TENANT_ID,
      crossTenantAccessType: 'none',
      clientAppUsed: nonInt ? 'Mobile Apps and Desktop clients' : 'Browser',
      clientCredentialType: 'none',
      userAgent: nonInt ? 'Microsoft Office/16.0 (Windows NT 10.0)' : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/131.0',
      protocol: nonInt ? 'OAuth2 (Refresh Token)' : 'OIDC / OAuth2',
      tokenIssuerType: 'AzureAD',
      networkLocationDetails: `NL-Office-${homeGeo.city} (Trusted)`,
      tokenProtectionStatus: 'bound',
      flaggedForReview: false,
      ipAddress: `${baseIpPrefix}.${10 + i * 7}`,
      asn: homeGeo.asn,
      asnOrg: homeGeo.org,
      city: homeGeo.city,
      country: homeGeo.country,
      countryCode: homeGeo.countryCode,
      lat: homeGeo.lat,
      lon: homeGeo.lon,
      errorCode: 0,
      statusLabel: 'Success',
      authRequirement: 'multiFactorAuthentication',
      mfaDetail: nonInt ? 'Previously satisfied (PRT / refresh token)' : `${mfaMethods[0]?.method ?? 'Authenticator'} — satisfied`,
      caStatus: 'success',
      caPolicies: [
        { name: 'CA01-Require-MFA-AllUsers', result: 'success', grantControls: 'MFA', conditionsSatisfied: 'allUsers,allApps', conditionsNotSatisfied: 'none', sessionControls: ['continuousAccessEvaluation'] },
        { name: 'CA02-Require-Compliant-Device', result: 'success', grantControls: 'CompliantDevice', conditionsSatisfied: 'allUsers,devicePlatform', conditionsNotSatisfied: 'none', sessionControls: ['signInFrequency: 24h'] },
      ],
      deviceDisplayName: homeDevice.displayName,
      deviceOs: homeDevice.os,
      deviceBrowser: nonInt ? 'Native App' : 'Edge 131',
      deviceTrust: homeDevice.trustType,
      deviceCompliant: true,
      deviceManaged: true,
      riskLevelDuringSignIn: 'none',
      riskEventTypes: [],
      isCurrentAlert: false,
    })
  })

  // Real Entra Service Principal & Managed Identity rows so all 4 portal sign-in tabs carry real telemetry
  const spCorr = detUuid(rng)
  signIns.push({
    id: 'si-sp-0',
    correlationId: spCorr,
    sessionId: `sess-${spCorr.slice(0, 8)}`,
    uniqueTokenIdentifier: `utk-${spCorr.slice(0, 12)}`,
    tokenIssuerDisplay: 'Microsoft Entra ID (Tenant)',
    incomingTokenType: 'none',
    originalTransferMethod: 'none',
    caeStatus: 'evaluated',
    authenticationProcessingDetails: [
      { key: 'Client Credential', value: 'federatedIdentityCredential' },
      { key: 'Workload Identity', value: 'True' },
    ],
    authenticationDetails: [
      { stepDateTime: formatIsoOffset(baseMs, -95), method: 'OIDC Federated Credential', methodDetail: 'Issuer assertion validated', succeeded: true, resultDetail: 'App token issued without static secret.', requestSequence: 1, statusSequence: 1 },
    ],
    ts: formatIsoOffset(baseMs, -95),
    logTable: 'AADServicePrincipalSignInLogs',
    signInEventType: 'servicePrincipal',
    interactive: false,
    appDisplayName: isService ? displayName : 'Corp-HR-Sync-Connector',
    appId: detUuid(uRng),
    resourceDisplayName: 'Microsoft Graph',
    resourceId: '00000003-0000-0000-c000-000000000000',
    homeTenantId: TENANT_ID,
    resourceTenantId: TENANT_ID,
    appOwnerTenantId: TENANT_ID,
    crossTenantAccessType: 'none',
    clientAppUsed: 'Service Principal',
    clientCredentialType: 'federatedIdentityCredential',
    userAgent: 'azure-sdk-for-js/1.0',
    protocol: 'OAuth2 (Client Credentials)',
    tokenIssuerType: 'AzureAD',
    networkLocationDetails: 'Azure Datacenter (Trusted)',
    tokenProtectionStatus: 'notApplied',
    flaggedForReview: false,
    ipAddress: `${baseIpPrefix}.4`,
    asn: homeGeo.asn,
    asnOrg: homeGeo.org,
    city: homeGeo.city,
    country: homeGeo.country,
    countryCode: homeGeo.countryCode,
    lat: homeGeo.lat,
    lon: homeGeo.lon,
    errorCode: 0,
    statusLabel: 'Success',
    authRequirement: 'singleFactorAuthentication',
    mfaDetail: 'Non-interactive workload principal (no MFA)',
    caStatus: 'notApplied',
    caPolicies: [{ name: 'CA-Workload-ID-Risk', result: 'reportOnly', grantControls: 'Block', conditionsSatisfied: 'servicePrincipals', conditionsNotSatisfied: 'reportOnlyMode', sessionControls: [] }],
    deviceDisplayName: 'workload-pool',
    deviceOs: 'Linux',
    deviceBrowser: 'N/A',
    deviceTrust: 'Entra Joined',
    deviceCompliant: true,
    deviceManaged: true,
    riskLevelDuringSignIn: 'none',
    riskEventTypes: [],
    isCurrentAlert: false,
  })

  const miCorr = detUuid(rng)
  signIns.push({
    id: 'si-mi-0',
    correlationId: miCorr,
    sessionId: `sess-${miCorr.slice(0, 8)}`,
    uniqueTokenIdentifier: `utk-${miCorr.slice(0, 12)}`,
    tokenIssuerDisplay: 'Microsoft Entra ID (Tenant)',
    incomingTokenType: 'none',
    originalTransferMethod: 'none',
    caeStatus: 'evaluated',
    authenticationProcessingDetails: [{ key: 'Managed Identity', value: 'SystemAssigned' }],
    authenticationDetails: [
      { stepDateTime: formatIsoOffset(baseMs, -155), method: 'Managed Identity Token', methodDetail: 'Azure IMDS attestation', succeeded: true, resultDetail: 'Key Vault read token granted.', requestSequence: 1, statusSequence: 1 },
    ],
    ts: formatIsoOffset(baseMs, -155),
    logTable: 'AADManagedIdentitySignInLogs',
    signInEventType: 'managedIdentity',
    interactive: false,
    appDisplayName: 'mi-telemetry-collector-01',
    appId: detUuid(uRng),
    resourceDisplayName: 'Azure Key Vault',
    resourceId: 'cfa8b339-82a2-471a-a3c9-0fc0be7a4093',
    homeTenantId: TENANT_ID,
    resourceTenantId: TENANT_ID,
    appOwnerTenantId: TENANT_ID,
    crossTenantAccessType: 'none',
    clientAppUsed: 'Azure IMDS',
    clientCredentialType: 'certificate',
    userAgent: 'Azure-IMDS/2021-02-01',
    protocol: 'OAuth2 (MSI)',
    tokenIssuerType: 'AzureAD',
    networkLocationDetails: 'Azure Internal',
    tokenProtectionStatus: 'notApplied',
    flaggedForReview: false,
    ipAddress: `${baseIpPrefix}.5`,
    asn: homeGeo.asn,
    asnOrg: homeGeo.org,
    city: homeGeo.city,
    country: homeGeo.country,
    countryCode: homeGeo.countryCode,
    lat: homeGeo.lat,
    lon: homeGeo.lon,
    errorCode: 0,
    statusLabel: 'Success',
    authRequirement: 'singleFactorAuthentication',
    mfaDetail: 'System-assigned managed identity',
    caStatus: 'notApplied',
    caPolicies: [],
    deviceDisplayName: 'vm-telemetry-01',
    deviceOs: 'Linux',
    deviceBrowser: 'N/A',
    deviceTrust: 'Entra Joined',
    deviceCompliant: true,
    deviceManaged: true,
    riskLevelDuringSignIn: 'none',
    riskEventTypes: [],
    isCurrentAlert: false,
  })

  // Optional neutral ingestion of real alert evidence.identity.authHistory (NEVER reads verdict!)
  const realAuthHistory = (idMeta?.authHistory ?? []).slice(0, 4)
  realAuthHistory.forEach((h, idx) => {
    const hCorr = detUuid(rng)
    const hInternal = isPrivateIp(h.src)
    const hGeo = hInternal ? homeGeo : resolveGeo(h.geo, undefined, alertGeo, rng)
    const hErr = h.result === 'failure' ? 50126 : 0
    signIns.push({
      id: `si-ev-${idx}`,
      correlationId: hCorr,
      sessionId: `sess-${hCorr.slice(0, 8)}`,
      uniqueTokenIdentifier: `utk-${hCorr.slice(0, 12)}`,
      tokenIssuerDisplay: 'Microsoft Entra ID (Tenant)',
      incomingTokenType: h.result === 'success' ? 'primaryRefreshToken' : 'none',
      originalTransferMethod: 'none',
      caeStatus: 'evaluated',
      authenticationProcessingDetails: [{ key: 'Source', value: 'Alert Evidence Sync' }],
      authenticationDetails: [
        { stepDateTime: h.ts, method: h.method || 'Password', methodDetail: h.note || 'Synced from alert authHistory', succeeded: h.result === 'success', resultDetail: h.result === 'success' ? 'Authentication completed.' : 'Authentication failed.', requestSequence: 1, statusSequence: 1 },
      ],
      ts: !Number.isNaN(Date.parse(h.ts)) ? h.ts : formatIsoOffset(baseMs, -60 * (idx + 2)),
      logTable: 'SigninLogs',
      signInEventType: 'interactiveUser',
      interactive: true,
      appDisplayName: 'Microsoft 365',
      appId: detUuid(uRng),
      resourceDisplayName: 'Microsoft Graph',
      resourceId: '00000003-0000-0000-c000-000000000000',
      homeTenantId: TENANT_ID,
      resourceTenantId: TENANT_ID,
      appOwnerTenantId: TENANT_ID,
      crossTenantAccessType: 'none',
      clientAppUsed: 'Browser',
      clientCredentialType: 'none',
      userAgent: 'Mozilla/5.0 (Alert Evidence Sync)',
      protocol: h.method || 'OIDC / OAuth2',
      tokenIssuerType: 'AzureAD',
      networkLocationDetails: hInternal ? `NL-Office-${homeGeo.city} (Trusted)` : 'Outside named locations',
      tokenProtectionStatus: hInternal ? 'bound' : 'unbound',
      flaggedForReview: false,
      ipAddress: h.src || alertIp,
      asn: hGeo.asn,
      asnOrg: hGeo.org,
      city: hGeo.city,
      country: hGeo.country,
      countryCode: hGeo.countryCode,
      lat: hGeo.lat,
      lon: hGeo.lon,
      errorCode: hErr,
      statusLabel: hErr === 0 ? 'Success' : 'Invalid credentials',
      authRequirement: 'multiFactorAuthentication',
      mfaDetail: h.method || 'See authHistory note',
      caStatus: hErr === 0 ? 'success' : 'notApplied',
      caPolicies: [],
      deviceDisplayName: hInternal ? homeDevice.displayName : 'unregistered-client',
      deviceOs: hInternal ? homeDevice.os : 'Unknown',
      deviceBrowser: 'Browser',
      deviceTrust: hInternal ? homeDevice.trustType : 'Unmanaged',
      deviceCompliant: hInternal,
      deviceManaged: hInternal,
      riskLevelDuringSignIn: !hInternal && h.result === 'success' ? 'medium' : 'none',
      riskEventTypes: [],
      isCurrentAlert: false,
      fromAlertEvidence: true,
    })
  })

  const preCorr = detUuid(rng)
  const preError = !alertIsInternal ? 50074 : 50126
  const preTs = formatIsoOffset(baseMs, -18)
  signIns.push({
    id: 'si-pre-alert',
    correlationId: preCorr,
    sessionId: `sess-${preCorr.slice(0, 8)}`,
    uniqueTokenIdentifier: `utk-${preCorr.slice(0, 12)}`,
    tokenIssuerDisplay: 'Microsoft Entra ID (Tenant)',
    incomingTokenType: 'none',
    originalTransferMethod: isDeviceCodeCase ? 'deviceCodeFlow' : 'none',
    caeStatus: alertIsInternal ? 'evaluated' : 'notSupported',
    authenticationProcessingDetails: [
      { key: 'Legacy TLS', value: 'False' },
      { key: 'Is CAE Token', value: alertIsInternal ? 'True' : 'False' },
      { key: 'Device Flow', value: isDeviceCodeCase ? 'True' : 'False' },
    ],
    authenticationDetails: preError === 50074
      ? [
          { stepDateTime: formatIsoOffset(baseMs, -18.2), method: 'Password', methodDetail: 'Password verified', succeeded: true, resultDetail: 'Correct password provided.', requestSequence: 1, statusSequence: 1 },
          { stepDateTime: preTs, method: 'MFA Required', methodDetail: 'Challenge issued', succeeded: false, resultDetail: 'AADSTS50074 — Strong authentication required, not yet satisfied.', requestSequence: 2, statusSequence: 2 },
        ]
      : [
          { stepDateTime: preTs, method: 'Password', methodDetail: 'Password rejected', succeeded: false, resultDetail: 'AADSTS50126 — Invalid username or password.', requestSequence: 1, statusSequence: 1 },
        ],
    ts: preTs,
    logTable: 'SigninLogs',
    signInEventType: 'interactiveUser',
    interactive: true,
    appDisplayName: alert.source === 'Email Gateway' ? 'Office 365 Exchange Online' : 'Microsoft 365',
    appId: detUuid(uRng),
    resourceDisplayName: 'Microsoft Graph',
    resourceId: '00000003-0000-0000-c000-000000000000',
    homeTenantId: TENANT_ID,
    resourceTenantId: TENANT_ID,
    appOwnerTenantId: TENANT_ID,
    crossTenantAccessType: isGuest ? 'b2bCollaboration' : 'none',
    clientAppUsed: !alertIsInternal ? 'Browser' : 'Mobile Apps and Desktop clients',
    clientCredentialType: 'none',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0',
    protocol: 'OAuth2',
    tokenIssuerType: 'AzureAD',
    networkLocationDetails: currentNetLocLabel,
    tokenProtectionStatus: 'unbound',
    flaggedForReview: !alertIsInternal,
    ipAddress: alertIp,
    asn: alertGeo.asn,
    asnOrg: alertGeo.org,
    city: alertGeo.city,
    country: alertGeo.country,
    countryCode: alertGeo.countryCode,
    lat: alertGeo.lat,
    lon: alertGeo.lon,
    errorCode: preError,
    statusLabel: decodeEntraError(preError).short,
    authRequirement: 'multiFactorAuthentication',
    mfaDetail: preError === 50074 ? 'MFA challenge initiated — awaiting user response' : 'Credential check failed prior to MFA',
    caStatus: 'notApplied',
    caPolicies: [
      { name: 'CA01-Require-MFA-AllUsers', result: 'notApplied', grantControls: 'MFA', conditionsSatisfied: 'allUsers', conditionsNotSatisfied: 'signInIncomplete', sessionControls: [] },
      { name: 'CA04-Block-Legacy-Auth', result: 'notApplied', grantControls: 'Block', conditionsSatisfied: 'none', conditionsNotSatisfied: 'clientAppType', sessionControls: [] },
    ],
    deviceDisplayName: alertIsInternal ? homeDevice.displayName : 'unregistered-client',
    deviceOs: alertIsInternal ? homeDevice.os : 'Windows 10',
    deviceBrowser: 'Chrome 131',
    deviceTrust: alertIsInternal ? homeDevice.trustType : 'Unmanaged',
    deviceCompliant: alertIsInternal,
    deviceManaged: alertIsInternal,
    riskLevelDuringSignIn: alertGeoMismatch ? 'medium' : 'low',
    riskEventTypes: alertGeoMismatch ? ['unfamiliarFeatures', 'anomalousSignInLocation'] : ['unfamiliarFeatures'],
    isCurrentAlert: false,
  })

  // FIX (v4 authenticity): when errorCode === 0 (Success), caStatus CANNOT be 'failure'!
  // Real Microsoft Entra ID reports caStatus='success' when report-only policies evaluate alongside enforced passing policies.
  const alertCorr = detUuid(rng)
  const alertTs = formatIsoOffset(baseMs, 0)
  signIns.push({
    id: 'si-current-alert',
    correlationId: alertCorr,
    sessionId: `sess-${alertCorr.slice(0, 8)}`,
    uniqueTokenIdentifier: `utk-${alertCorr.slice(0, 12)}`,
    tokenIssuerDisplay: 'Microsoft Entra ID (Tenant)',
    incomingTokenType: isDeviceCodeCase ? 'deviceCode' : !alertIsInternal ? 'refreshToken' : 'primaryRefreshToken',
    originalTransferMethod: isDeviceCodeCase ? 'deviceCodeFlow' : 'none',
    caeStatus: alertIsInternal ? 'evaluated' : 'tokenRevocationEnforced',
    authenticationProcessingDetails: [
      { key: 'Legacy TLS', value: 'False' },
      { key: 'Is CAE Token', value: 'True' },
      { key: 'Original Transfer', value: isDeviceCodeCase ? 'deviceCodeFlow' : 'none' },
      { key: 'Token Protection', value: alertIsInternal ? 'Bound' : 'Unbound' },
    ],
    authenticationDetails: [
      { stepDateTime: formatIsoOffset(baseMs, -0.3), method: isDeviceCodeCase ? 'OAuth Device Code' : 'Password / Token', methodDetail: isDeviceCodeCase ? 'device_code exchanged' : 'Credential or token accepted', succeeded: true, resultDetail: 'Primary factor satisfied.', requestSequence: 1, statusSequence: 1 },
      { stepDateTime: formatIsoOffset(baseMs, -0.1), method: mfaMethods[0]?.method ?? 'Authenticator', methodDetail: alertIsInternal ? 'PRT claim satisfied' : 'Verify AuditLogs MFA event', succeeded: true, resultDetail: alertIsInternal ? 'Bound device claim accepted.' : 'Session satisfied MFA requirement.', requestSequence: 2, statusSequence: 2 },
      { stepDateTime: alertTs, method: 'Conditional Access', methodDetail: alertIsInternal ? 'Enforced policies passed' : 'Strict policies in reportOnly mode', succeeded: true, resultDetail: alertIsInternal ? 'All enforced policies satisfied.' : 'Enforced CA01 passed; CA02/CA07 evaluated as reportOnly (did not block).', requestSequence: 3, statusSequence: 3 },
    ],
    ts: alertTs,
    logTable: alert.source === 'IAM' || alert.category === 'Identity Security' ? 'SigninLogs' : 'IdentityLogonEvents',
    signInEventType: 'interactiveUser',
    interactive: true,
    appDisplayName: alert.source === 'Cloud Security' ? 'Azure Portal / Control Plane' : alert.source === 'Email Gateway' ? 'Exchange Online' : 'Microsoft 365 / Corporate SSO',
    appId: detUuid(uRng),
    resourceDisplayName: alert.source === 'Cloud Security' ? 'Azure Resource Manager' : 'Corporate Tenant',
    resourceId: alert.source === 'Cloud Security' ? '797f4846-ba00-4fd7-ba43-dac1f8f63013' : '00000003-0000-0000-c000-000000000000',
    homeTenantId: TENANT_ID,
    resourceTenantId: TENANT_ID,
    appOwnerTenantId: TENANT_ID,
    crossTenantAccessType: isGuest ? 'b2bCollaboration' : 'none',
    clientAppUsed: 'Browser',
    clientCredentialType: 'none',
    userAgent: alertIsInternal ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/131.0' : 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0',
    protocol: alert.protocol || 'HTTPS / OIDC',
    tokenIssuerType: 'AzureAD',
    networkLocationDetails: currentNetLocLabel,
    tokenProtectionStatus: alertIsInternal ? 'bound' : 'unbound',
    flaggedForReview: !alertIsInternal || alertGeoMismatch,
    ipAddress: alertIp,
    asn: alertGeo.asn,
    asnOrg: alertGeo.org,
    city: alertGeo.city,
    country: alertGeo.country,
    countryCode: alertGeo.countryCode,
    lat: alertGeo.lat,
    lon: alertGeo.lon,
    errorCode: 0,
    statusLabel: 'Success (Alert Triggered)',
    authRequirement: 'multiFactorAuthentication',
    mfaDetail: alertIsInternal ? 'Satisfied via registered device / PRT' : 'Verify MFA event log & token replay evidence',
    caStatus: 'success',
    caPolicies: alertIsInternal
      ? [
          { name: 'CA01-Require-MFA-AllUsers', result: 'success', grantControls: 'MFA', conditionsSatisfied: 'allUsers,allApps', conditionsNotSatisfied: 'none', sessionControls: ['continuousAccessEvaluation'] },
          { name: 'CA02-Require-Compliant-Device', result: 'success', grantControls: 'CompliantDevice', conditionsSatisfied: 'allUsers,devicePlatform', conditionsNotSatisfied: 'none', sessionControls: ['signInFrequency: 24h'] },
        ]
      : [
          { name: 'CA01-Require-MFA-AllUsers', result: 'success', grantControls: 'MFA', conditionsSatisfied: 'allUsers,allApps', conditionsNotSatisfied: 'none', sessionControls: [] },
          { name: 'CA02-Require-Compliant-Device', result: 'reportOnly', grantControls: 'CompliantDevice', conditionsSatisfied: 'allUsers,unmanagedDevice', conditionsNotSatisfied: 'reportOnlyMode', sessionControls: ['appEnforcedRestrictions'] },
          { name: 'CA07-Risk-Based-SignIn', result: 'reportOnly', grantControls: 'RequirePasswordChange + MFA', conditionsSatisfied: 'signInRisk:medium+', conditionsNotSatisfied: 'reportOnlyMode', sessionControls: ['signInFrequency: everyTime'] },
        ],
    deviceDisplayName: alertIsInternal ? homeDevice.displayName : 'unknown-device',
    deviceOs: alertIsInternal ? homeDevice.os : 'Unknown / Spoofable UA',
    deviceBrowser: 'Chrome 131',
    deviceTrust: alertIsInternal ? homeDevice.trustType : 'Unmanaged',
    deviceCompliant: alertIsInternal,
    deviceManaged: alertIsInternal,
    riskLevelDuringSignIn: alertGeoMismatch ? 'high' : !alertIsInternal ? 'medium' : 'low',
    riskEventTypes: alertGeoMismatch ? ['impossibleTravel', 'unfamiliarFeatures'] : !alertIsInternal ? ['unfamiliarFeatures'] : [],
    isCurrentAlert: true,
  })

  // ---------- Active Sessions (synced with alert evidence when present) ----------
  const activeSessions: EntraActiveSession[] = idMeta?.sessions?.length
    ? idMeta.sessions.slice(0, 6).map((s) => ({
        id: s.id,
        startedAt: s.startedAt,
        expiresAt: formatIsoOffset(!Number.isNaN(Date.parse(s.startedAt)) ? Date.parse(s.startedAt) : baseMs, 1440),
        app: 'Microsoft 365 / SSO',
        clientType: 'Browser / Token',
        ip: s.src,
        geo: s.geo,
        device: s.device,
        trust: s.trust,
        caeCapable: true,
        status: s.status,
      }))
    : [
        { id: `sess-${alertCorr.slice(0, 8)}`, startedAt: alertTs, expiresAt: formatIsoOffset(baseMs, 1440), app: 'Microsoft 365 / Corporate SSO', clientType: 'Browser', ip: alertIp, geo: `${alertGeo.city}, ${alertGeo.countryCode}`, device: alertIsInternal ? homeDevice.displayName : 'unknown-device', trust: alertIsInternal ? homeDevice.trustType : 'Unmanaged', caeCapable: true, status: 'active' },
        { id: `sess-${detUuid(uRng).slice(0, 8)}`, startedAt: formatIsoOffset(baseMs, -240), expiresAt: formatIsoOffset(baseMs, 1200), app: 'Microsoft Teams', clientType: 'Desktop App (PRT)', ip: `${baseIpPrefix}.10`, geo: `${homeGeo.city}, ${homeGeo.countryCode}`, device: homeDevice.displayName, trust: homeDevice.trustType, caeCapable: true, status: 'active' },
      ]

  // ---------- Travel Legs (exclude workload service principal / managed identity rows!) ----------
  const humanChronological = signIns
    .filter((s) => s.signInEventType === 'interactiveUser' || s.signInEventType === 'nonInteractiveUser')
    .sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts))
  const travelLegs: TravelLeg[] = []
  for (let i = 1; i < humanChronological.length; i++) {
    const prev = humanChronological[i - 1]!
    const curr = humanChronological[i]!
    const distanceKm = haversineKm(prev.lat, prev.lon, curr.lat, curr.lon)
    const elapsedHours = Math.max(0.05, (Date.parse(curr.ts) - Date.parse(prev.ts)) / 3_600_000)
    const evalRes = evaluateTravelVelocity(distanceKm, elapsedHours)
    if (distanceKm >= 50 || curr.isCurrentAlert) {
      travelLegs.push({
        fromEventId: prev.id,
        toEventId: curr.id,
        fromLabel: `${prev.city}, ${prev.countryCode}`,
        toLabel: `${curr.city}, ${curr.countryCode}`,
        fromTs: prev.ts,
        toTs: curr.ts,
        distanceKm,
        elapsedHours: Number(elapsedHours.toFixed(2)),
        impliedSpeedKmh: evalRes.speedKmh,
        assessment: evalRes.assessment,
        analystNote: evalRes.note,
      })
    }
  }

  // ---------- Risk Detections, OAuth Grants (NEVER reads verdict!), M365 Activity ----------
  const riskDetections: EntraRiskDetection[] = [
    ...(alertGeoMismatch
      ? [{
          id: `rd-${detUuid(rng).slice(0, 8)}`,
          table: (isService ? 'AADServicePrincipalRiskEvents' : 'AADUserRiskEvents') as EntraRiskDetection['table'],
          detectedAt: formatIsoOffset(baseMs, -1),
          riskEventType: 'impossibleTravel',
          riskLevel: 'high' as const,
          riskState: 'atRisk' as const,
          detectionTimingType: 'realtime' as const,
          ipAddress: alertIp,
          location: `${alertGeo.city}, ${alertGeo.countryCode}`,
          source: 'Microsoft Entra ID Protection',
          correlationId: alertCorr,
          additionalInfo: 'Compare against approved travel, VPN exit nodes, and carrier NAT before judging.',
        }]
      : []),
    {
      id: `rd-${detUuid(rng).slice(0, 8)}`,
      table: isService ? 'AADServicePrincipalRiskEvents' : 'AADUserRiskEvents',
      detectedAt: formatIsoOffset(baseMs, -14),
      riskEventType: !alertIsInternal ? 'unfamiliarFeatures' : 'anomalousToken',
      riskLevel: !alertIsInternal ? 'medium' : 'low',
      riskState: 'atRisk',
      detectionTimingType: 'offline',
      ipAddress: alertIp,
      location: `${alertGeo.city}, ${alertGeo.countryCode}`,
      source: 'Microsoft Entra ID Protection',
      correlationId: preCorr,
      additionalInfo: 'Evaluated against 30-day rolling location, device, and client app baseline.',
    },
  ]

  // Explicitly copy ONLY neutral fields from alert evidence oauthGrants (NEVER verdict!)
  const evidenceOauth: EntraOAuthGrant[] = (idMeta?.oauthGrants ?? []).slice(0, 4).map((g, idx) => {
    const scopeList = String(g.scope ?? '').split(/[\s,]+/).filter(Boolean)
    const hasOffline = scopeList.some((s) => /offline_access/i.test(s))
    const hasWriteAll = scopeList.some((s) => /ReadWrite\.All|Directory\.ReadWrite|Mail\.Send/i.test(s))
    return {
      id: `oa-ev-${idx}`,
      appDisplayName: g.app,
      appId: detUuid(rng),
      consentType: 'Principal',
      publisherVerified: false,
      scopes: scopeList.length ? scopeList : ['User.Read'],
      scopeRisk: hasWriteAll ? 'High' : hasOffline ? 'Medium' : 'Low',
      offlineAccess: hasOffline,
      grantedAt: g.grantedAt || formatIsoOffset(baseMs, -60),
      replyUrl: 'https://callback.example/oauth',
      reviewNote: 'Synced from alert evidence (neutral fields only — verify publisher & approval ticket).',
      fromAlertEvidence: true,
    }
  })

  const oauthGrants: EntraOAuthGrant[] = [
    ...evidenceOauth,
    {
      id: `oa-${detUuid(rng).slice(0, 8)}`,
      appDisplayName: 'DocSync Productivity Helper',
      appId: detUuid(rng),
      consentType: 'Principal',
      publisherVerified: true,
      scopes: ['User.Read', 'Calendars.Read'],
      scopeRisk: 'Low',
      offlineAccess: false,
      grantedAt: formatIsoOffset(baseMs, -43200),
      replyUrl: 'https://docsync-app.example/callback',
      reviewNote: 'Standard user-consented calendar helper; publisher verified.',
    },
    ...(isService || !alertIsInternal || /oauth|token|T1528/i.test(alert.mitreId ?? '')
      ? [{
          id: `oa-${detUuid(rng).slice(0, 8)}`,
          appDisplayName: isService ? 'CI Automation Connector' : 'MailArchive Connector',
          appId: detUuid(rng),
          consentType: (isAdmin ? 'AllPrincipals' : 'Principal') as EntraOAuthGrant['consentType'],
          publisherVerified: false,
          scopes: ['Mail.Read', 'Files.ReadWrite.All', 'offline_access'],
          scopeRisk: 'High' as const,
          offlineAccess: true,
          grantedAt: formatIsoOffset(baseMs, -45),
          replyUrl: 'https://oauth-relay.example/redirect',
          reviewNote: 'Unverified publisher with offline_access — persists past password reset until revoked.',
        }]
      : []),
  ]

  const m365Activities: M365ActivityEvent[] = [
    {
      id: 'm365-1',
      ts: formatIsoOffset(baseMs, -120),
      table: 'OfficeActivity',
      workload: 'Teams',
      operation: 'MessageSent',
      clientIp: `${baseIpPrefix}.14`,
      objectId: `channel://${dept.toLowerCase().replace(/\s+/g, '-')}-ops`,
      resultStatus: 'Succeeded',
      detail: 'Routine internal team communication from corporate subnet.',
    },
    {
      id: 'm365-2',
      ts: formatIsoOffset(baseMs, -6),
      table: 'CloudAppEvents',
      workload: alert.source === 'Email Gateway' ? 'Exchange' : 'SharePoint',
      operation: alert.source === 'Email Gateway' ? 'New-InboxRule (check parameters)' : 'FileDownloaded',
      clientIp: alertIp,
      objectId: alert.source === 'Email Gateway' ? `mailbox://${upn}` : `/sites/${dept.toLowerCase().replace(/\s+/g, '-')}/quarterly-export.xlsx`,
      resultStatus: 'Succeeded',
      detail: 'Post-sign-in workload activity correlated within ±15m — verify authorization.',
    },
  ]

  // ---------- AuditLogs ----------
  const auditLogs: EntraAuditEvent[] = [
    {
      id: 'aud-1',
      ts: formatIsoOffset(baseMs, -14400),
      category: 'GroupManagement',
      activityDisplayName: 'Add member to group',
      result: 'success',
      initiatedBy: 'Entra Dynamic Group Engine',
      target: groups[0]!.name,
      correlationId: detUuid(rng),
      detail: `Routine membership sync for ${dept}.`,
    },
    {
      id: 'aud-2',
      ts: idMeta?.mfaChangedAt || formatIsoOffset(baseMs, -4320),
      category: 'Authentication',
      activityDisplayName: 'User registered security info',
      result: 'success',
      initiatedBy: upn,
      target: mfaMethods[0]!.method,
      correlationId: detUuid(rng),
      detail: 'Confirm registration IP/device matches the employee before ruling out MFA takeover.',
    },
    {
      id: 'aud-3',
      ts: formatIsoOffset(baseMs, -12),
      category: isAdmin ? 'RoleManagement' : 'UserManagement',
      activityDisplayName: isAdmin ? 'Add member to role requested (PIM)' : 'Update user sign-in session metadata',
      result: 'success',
      initiatedBy: upn,
      target: isAdmin ? 'Security Reader' : upn,
      correlationId: alertCorr,
      detail: 'Correlated within ±15m of alert timestamp — verify against change ticket or HR approval.',
    },
    ...(idMeta?.privilegedActivity ?? []).slice(0, 2).map((actStr, idx) => ({
      id: `aud-ev-${idx}`,
      ts: formatIsoOffset(baseMs, -8 - idx * 5),
      category: 'RoleManagement' as const,
      activityDisplayName: actStr,
      result: 'success' as const,
      initiatedBy: upn,
      target: 'Directory / Cloud Scope',
      correlationId: detUuid(rng),
      detail: 'Synced from alert privilegedActivity evidence.',
    })),
  ]

  // ---------- UEBA ----------
  const ueba: UebaSummary = {
    usersInsights: [
      { label: 'IsDormantAccount (>180d idle)', value: 'false', flag: false },
      { label: 'IsNewAccount (<30d old)', value: String(createdDaysAgo < 30), flag: createdDaysAgo < 30 },
      { label: 'IsAdmin / Privileged', value: String(privilegeTier === 'Tier-0'), flag: privilegeTier === 'Tier-0' },
      { label: 'AccountEnabled', value: 'true', flag: false },
    ],
    activityInsights: [
      { label: 'FirstTimeConnectionFromCountry', value: String(alertGeoMismatch), flag: alertGeoMismatch },
      { label: 'FirstTimeConnectionFromISP', value: String(!alertIsInternal), flag: !alertIsInternal },
      { label: 'ActionUncommonlyPerformedAmongPeers', value: String(sev === 'high' || sev === 'critical'), flag: sev === 'high' || sev === 'critical' },
      { label: 'FirstTimeUserPerformedAction', value: String(alertGeoMismatch && !alertIsInternal), flag: alertGeoMismatch && !alertIsInternal },
    ],
    peerComparison: [
      { metric: 'Typical sign-in city / ASN', peerBaseline: `${homeGeo.city}, ${homeGeo.countryCode} (${homeGeo.asn})`, observed: `${alertGeo.city}, ${alertGeo.countryCode} (${alertGeo.asn})`, status: alertGeoMismatch ? 'novel' : 'normal' },
      { metric: 'Device trust posture', peerBaseline: 'Hybrid Entra Joined · Intune Compliant', observed: alertIsInternal ? `${homeDevice.trustType} · Compliant` : 'Unmanaged / Non-Compliant', status: alertIsInternal ? 'normal' : 'verify' },
      { metric: 'Authentication flow', peerBaseline: 'Modern Auth + MFA (PRT)', observed: isDeviceCodeCase ? 'OAuth deviceCodeFlow' : !alertIsInternal ? 'MFA + CA Review Needed' : 'Modern Auth + MFA', status: isDeviceCodeCase || !alertIsInternal ? 'verify' : 'normal' },
      { metric: 'Privilege / Blast radius', peerBaseline: `${dept} peer average: Standard`, observed: `${privilegeTier} · ${blastRadius}`, status: privilegeTier === 'Tier-0' ? 'verify' : 'normal' },
    ],
  }

  // ---------- Entity Blast-Radius Graph ----------
  const topRole = roles[0]!
  const topOAuth = oauthGrants[oauthGrants.length - 1]!
  const entityGraph: EntityGraph = {
    nodes: [
      { id: 'n-user', kind: 'user', label: displayName, sub: upn, elevated: privilegeTier === 'Tier-0' },
      { id: 'n-ip', kind: 'ip', label: alertIp, sub: `${alertGeo.city}, ${alertGeo.countryCode} (${alertGeo.asn})`, elevated: !alertIsInternal },
      { id: 'n-dev', kind: 'device', label: alertIsInternal ? homeDevice.displayName : 'unregistered-client', sub: alertIsInternal ? 'Intune Compliant' : 'Unmanaged', elevated: !alertIsInternal },
      { id: 'n-role', kind: 'role', label: topRole.roleName, sub: topRole.assignmentType, elevated: topRole.privileged },
      { id: 'n-oauth', kind: 'oauth', label: topOAuth.appDisplayName, sub: `Risk: ${topOAuth.scopeRisk}`, elevated: topOAuth.scopeRisk === 'High' || topOAuth.scopeRisk === 'Critical' },
      { id: 'n-group', kind: 'group', label: groups[0]!.name, sub: groups[0]!.type, elevated: groups[0]!.privileged },
      { id: 'n-app', kind: 'app', label: m365Activities[1]!.workload, sub: m365Activities[1]!.operation, elevated: alertGeoMismatch },
    ],
    edges: [
      { from: 'n-ip', to: 'n-user', relation: 'signed in as' },
      { from: 'n-dev', to: 'n-user', relation: 'bound device' },
      { from: 'n-user', to: 'n-role', relation: 'holds role' },
      { from: 'n-user', to: 'n-oauth', relation: 'consented' },
      { from: 'n-user', to: 'n-group', relation: 'member of' },
      { from: 'n-user', to: 'n-app', relation: 'accessed' },
    ],
  }

  // ---------- Unified Chronological Timeline ----------
  const rawTimeline: Array<UnifiedTimelineEntry & { ms: number }> = [
    ...signIns.map((s) => ({
      id: `tl-${s.id}`,
      ms: Date.parse(s.ts),
      ts: s.ts,
      relativeLabel: fmtRelative(Math.round((Date.parse(s.ts) - baseMs) / 60_000)),
      source: (s.signInEventType === 'servicePrincipal' || s.signInEventType === 'managedIdentity'
        ? 'ServicePrincipal'
        : s.interactive ? 'SigninLogs' : 'NonInteractive') as UnifiedTimelineEntry['source'],
      title: `${s.appDisplayName} — ${s.statusLabel}`,
      summary: `${s.city}, ${s.countryCode} · ${s.deviceDisplayName} (${s.deviceTrust}) · CA: ${s.caStatus}`,
      actor: upn,
      ip: s.ipAddress,
      tone: (s.isCurrentAlert ? 'alert' : s.errorCode !== 0 ? 'warn' : 'neutral') as UnifiedTimelineEntry['tone'],
    })),
    ...auditLogs.map((a) => ({
      id: `tl-${a.id}`,
      ms: Date.parse(a.ts),
      ts: a.ts,
      relativeLabel: fmtRelative(Math.round((Date.parse(a.ts) - baseMs) / 60_000)),
      source: 'AuditLogs' as const,
      title: a.activityDisplayName,
      summary: `${a.category} → ${a.target}`,
      actor: a.initiatedBy,
      ip: 'directory',
      tone: 'info' as const,
    })),
    ...riskDetections.map((r) => ({
      id: `tl-${r.id}`,
      ms: Date.parse(r.detectedAt),
      ts: r.detectedAt,
      relativeLabel: fmtRelative(Math.round((Date.parse(r.detectedAt) - baseMs) / 60_000)),
      source: 'RiskEvents' as const,
      title: `ID Protection: ${r.riskEventType} (${r.riskLevel})`,
      summary: `${r.location} · ${r.detectionTimingType}`,
      actor: upn,
      ip: r.ipAddress,
      tone: (r.riskLevel === 'high' ? 'alert' : 'warn') as UnifiedTimelineEntry['tone'],
    })),
    ...oauthGrants.map((g) => ({
      id: `tl-${g.id}`,
      ms: Date.parse(g.grantedAt),
      ts: g.grantedAt,
      relativeLabel: fmtRelative(Math.round((Date.parse(g.grantedAt) - baseMs) / 60_000)),
      source: 'OAuth' as const,
      title: `OAuth consent: ${g.appDisplayName}`,
      summary: `Scopes: ${g.scopes.join(', ')} · verified: ${g.publisherVerified}`,
      actor: upn,
      ip: 'oauth',
      tone: (g.scopeRisk === 'High' || g.scopeRisk === 'Critical' ? 'warn' : 'neutral') as UnifiedTimelineEntry['tone'],
    })),
    ...m365Activities.map((m) => ({
      id: `tl-${m.id}`,
      ms: Date.parse(m.ts),
      ts: m.ts,
      relativeLabel: fmtRelative(Math.round((Date.parse(m.ts) - baseMs) / 60_000)),
      source: 'OfficeActivity' as const,
      title: `${m.workload}: ${m.operation}`,
      summary: m.objectId,
      actor: upn,
      ip: m.clientIp,
      tone: (m.clientIp === alertIp ? 'warn' : 'neutral') as UnifiedTimelineEntry['tone'],
    })),
  ]

  const timeline: UnifiedTimelineEntry[] = rawTimeline
    .sort((a, b) => a.ms - b.ms)
    .map(({ ms: _ms, ...rest }) => {
      void _ms
      return rest
    })

  const siemPlaybooks = buildSiemPlaybooks({
    upn,
    sam,
    ip: alertIp,
    correlationId: alertCorr,
    hostname: alert.hostname,
  })

  const ownedApps: EntraOwnedApp[] = isAdmin || isService
    ? [
        {
          displayName: isService ? displayName : 'Entra-IAM-Automation-SP',
          appId: detUuid(uRng),
          objectId: detUuid(uRng),
          signInAudience: 'AzureADMyOrg',
          credentialType: isService ? 'Federated OIDC' : 'Client Secret',
          secretExpiresAt: formatIsoOffset(baseMs, isService ? 365 * 1440 : 14 * 1440),
          daysUntilExpiry: isService ? 365 : 14,
          highPrivAppRoles: isAdmin ? ['Directory.Read.All', 'AuditLog.Read.All', 'RoleManagement.ReadWrite.Directory'] : ['Application.ReadWrite.OwnedBy'],
          publisherStatus: 'Verified',
          note: isService ? 'Federated workload identity (zero static secret risk).' : 'Client secret expires within 14 days — verify rotation owner & justify Directory/Role scopes.',
        },
        {
          displayName: 'Partner-Portal-Integration',
          appId: detUuid(uRng),
          objectId: detUuid(uRng),
          signInAudience: 'AzureADMultipleOrgs',
          credentialType: 'Certificate',
          secretExpiresAt: formatIsoOffset(baseMs, 118 * 1440),
          daysUntilExpiry: 118,
          highPrivAppRoles: ['User.Read.All'],
          publisherStatus: 'Unverified',
          note: 'Multi-tenant registration owned by user — confirm vendor SSO requirement and signInAudience scope.',
        },
      ]
    : [
        {
          displayName: `${dept.replace(/[^A-Za-z0-9]/g, '').slice(0, 12)}-Report-Helper`,
          appId: detUuid(uRng),
          objectId: detUuid(uRng),
          signInAudience: 'AzureADMyOrg',
          credentialType: 'Client Secret',
          secretExpiresAt: formatIsoOffset(baseMs, 190 * 1440),
          daysUntilExpiry: 190,
          highPrivAppRoles: [],
          publisherStatus: 'Verified',
          note: 'Standard internal app registration with no high-privilege Graph application roles.',
        },
      ]

  const isMailCase = alert.source === 'Email Gateway' || /mail|phish|bec|T1114/i.test(`${alert.category ?? ''} ${alert.mitreId ?? ''}`)
  const mailboxForensics: EntraMailboxForensics = {
    forwardingSmtpAddress: isMailCase && !alertIsInternal ? 'ext-archive@relay-review.example' : null,
    deliverToMailboxAndForward: isMailCase && !alertIsInternal,
    auditEnabled: true,
    inboxRules: [
      {
        id: 'ir-1',
        name: 'Newsletter Auto-File',
        enabled: true,
        conditions: 'Sender in marketing list',
        actions: 'Move to Newsletters folder',
        createdAt: formatIsoOffset(baseMs, -90 * 1440),
        flagged: false,
      },
      ...(isMailCase || !alertIsInternal
        ? [{
            id: 'ir-2',
            name: isMailCase ? 'RSS Sync (review rule)' : 'Archive Receipts',
            enabled: true,
            conditions: isMailCase ? 'Subject contains invoice, wire, payment' : 'Body contains statement',
            actions: isMailCase ? 'Move to RSS Feeds + MarkAsRead' : 'Move to Finance Archive folder',
            createdAt: formatIsoOffset(baseMs, -35),
            flagged: true,
          }]
        : []),
    ],
    delegates: [
      { user: managerUpn, permission: 'SendOnBehalf', grantedAt: formatIsoOffset(baseMs, -180 * 1440) },
      ...(privilegeTier === 'Tier-1' ? [{ user: 'shared-fin-ops@corp.example', permission: 'FullAccess' as const, grantedAt: formatIsoOffset(baseMs, -300 * 1440) }] : []),
    ],
  }

  const investigationChecklist = [
    'Confirm employee role, manager, department, and privilege tier (Tier-0 / service / standard) before sizing risk.',
    'Check HR status / travel / change tickets independently — do NOT assume an unfamiliar city is automatically hostile.',
    'Inspect Authentication details waterfall, JWT Token claims, and Named Locations against the 30-day baseline.',
    'Run the in-blade KQL Hunt Console to filter non-compliant devices, AuditLogs, and OAuth grants.',
    'Check Mailbox Rules, SMTP forwarding, Owned App secrets, and OAuth2 offline_access (persists past password reset!).',
    'Push verified facts into the Proof Board (FOR / AGAINST / UNKNOWN) and save a neutral note before classifying TP / BTP / FP.',
  ]

  return {
    simulated: true,
    version: 5,
    tenantPosture,
    namedLocations,
    profile,
    ownedApps,
    mailboxForensics,
    activeSessions,
    signIns: [...signIns].sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts)),
    riskDetections,
    oauthGrants,
    m365Activities,
    travelLegs,
    auditLogs: [...auditLogs].sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts)),
    ueba,
    entityGraph,
    timeline,
    siemPlaybooks,
    investigationChecklist,
  }
}
