// ============================================================
// Microsoft Sentinel / Entra ID & Cross-SIEM Entity Investigation
// Version 3 — pure, deterministic, 100% SPOILER-FREE engine.
//
// SECURITY CONTRACT:
//   Reads ONLY public alert fields (id, username, hostname, srcIP,
//   dstIP, createdAt, severity, source, category, mitreId, protocol,
//   enrichment.srcGeo/srcASN, evidence.identity, evidence.corp.hr).
//   NEVER reads groundTruth, why, triageGuide, actions, or verdict.
//   All generated telemetry is labeled SIMULATED.
// ============================================================

import type { CorpContext, IdentityMeta } from './ids'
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
  type ContainmentAction,
  type EntraErrorCodeInfo,
  type MitreCoverageItem,
  type SiemPivotBlock,
  type SignInDiffRow,
} from './entra-investigation-siems'

export {
  ENTRA_ERROR_CODES,
  ENTRA_CONTAINMENT_ACTIONS,
  IDENTITY_MITRE_COVERAGE,
  csvCell,
  decodeEntraError,
  diffSignInEvents,
  formatInvestigationMarkdown,
  formatSignInRawJson,
  formatSignInsCsv,
  sanitizeQueryValue,
  type ContainmentAction,
  type EntraErrorCodeInfo,
  type MitreCoverageItem,
  type SiemPivotBlock,
  type SignInDiffRow,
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

export interface EntraGroup {
  name: string
  type: 'Security' | 'Microsoft 365' | 'Dynamic'
  privileged: boolean
  purpose: string
}

export interface EntraDevice {
  deviceId: string
  displayName: string
  os: string
  trustType: 'Entra Joined' | 'Hybrid Entra Joined' | 'Entra Registered' | 'Unmanaged'
  isCompliant: boolean
  isManaged: boolean
  mdm: string
  lastActivity: string
}

export interface EntraMfaMethod {
  method: string
  state: 'Enabled' | 'Pending' | 'Weak / Legacy'
  isDefault: boolean
  phishingResistant: boolean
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
}

export interface EntraProfile {
  userPrincipalName: string
  displayName: string
  objectId: string
  mail: string
  onPremisesSamAccountName: string
  onPremisesSid: string
  onPremisesSyncEnabled: boolean
  hybridSync: EntraHybridSyncStatus
  employeeId: string
  employeeType: 'Member' | 'Service Account' | 'Privileged Admin' | 'Contractor'
  jobTitle: string
  department: string
  manager: string
  officeLocation: string
  usageLocation: string
  homeGeo: GeoPoint
  accountEnabled: boolean
  createdDateTime: string
  lastPasswordChangeDateTime: string
  passwordPolicies: string
  assignedLicenses: string[]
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
  ts: string
  logTable: 'SigninLogs' | 'AADNonInteractiveUserSignInLogs' | 'IdentityLogonEvents'
  interactive: boolean
  appDisplayName: string
  resourceDisplayName: string
  clientAppUsed: string
  protocol: string
  tokenIssuerType: 'AzureAD' | 'ADFederationServices' | 'ExternalAzureAD'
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
  source: 'SigninLogs' | 'NonInteractive' | 'AuditLogs' | 'RiskEvents' | 'OAuth' | 'OfficeActivity'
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
}

export interface CaSimulationResult {
  policy: string
  baseline: 'pass' | 'block' | 'reportOnly' | 'notApplied'
  simulated: 'pass' | 'block' | 'notApplied'
  reason: string
}

export interface EntraInvestigationDossier {
  simulated: true
  version: 3
  profile: EntraProfile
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

/** Pure Conditional Access What-If policy simulator. */
export function simulateConditionalAccess(
  ev: EntraSignInEvent,
  overrides: CaWhatIfOverrides,
  hasPhishingResistantMfa: boolean,
): CaSimulationResult[] {
  const legacy = /legacy|pop|imap|smtp|basic/i.test(`${ev.clientAppUsed} ${ev.protocol}`)
  const hasDeviceCode = ev.originalTransferMethod === 'deviceCodeFlow'
  const tokenBound = ev.caeStatus === 'evaluated' && ev.deviceCompliant

  return [
    {
      policy: 'CA01 · Require MFA (All Users)',
      baseline: ev.authRequirement === 'multiFactorAuthentication' && ev.errorCode === 0 ? 'pass' : ev.errorCode === 50074 ? 'block' : 'notApplied',
      simulated: ev.authRequirement === 'multiFactorAuthentication' ? 'pass' : 'block',
      reason: ev.authRequirement === 'multiFactorAuthentication' ? 'MFA claim satisfied in session.' : 'Single-factor attempt challenged by CA01.',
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
  ]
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

const DEPARTMENTS = ['Finance Operations', 'Enterprise Sales', 'Platform Engineering', 'IT Operations', 'Customer Support', 'Human Resources', 'Legal & Compliance', 'Marketing'] as const
const TITLES = ['Financial Analyst', 'Account Executive', 'Systems Engineer', 'IT Support Specialist', 'Identity Administrator', 'Security Analyst', 'Operations Manager', 'DevOps Engineer'] as const
const MANAGERS = ['R. Whitfield', 'D. Okafor', 'M. Lindqvist', 'S. Parmenter', 'A. Duval', 'J. Castellanos', 'T. Nakamura'] as const
const LICENSES = ['Microsoft 365 E5', 'Microsoft Entra ID P2', 'Defender Suite', 'Power BI Pro'] as const

export function buildEntraInvestigation(alert: EntraAlertInput): EntraInvestigationDossier {
  const rawUser = (alert.username ?? '').trim() || 'unknown.user'
  const cleanUser = rawUser.includes('@') ? rawUser.split('@')[0]! : rawUser.replace(/[^a-zA-Z0-9._-]/g, '')
  const seed = hashSeed(`entra::${cleanUser.toLowerCase()}::${alert.id}`)
  const userSeed = hashSeed(`entra-user::${cleanUser.toLowerCase()}`)
  const uRng = makeRng(userSeed)
  const rng = makeRng(seed)

  const baseMs = alert.createdAt && !Number.isNaN(Date.parse(alert.createdAt))
    ? Date.parse(alert.createdAt)
    : Date.UTC(2027, 0, 1, 12, 0, 0)

  const idMeta = alert.evidence?.identity ?? null
  const hr = alert.evidence?.corp?.hr ?? null

  const isService = /^(svc[-_]|app[-_]|role[-_]|system$|daemon|bot[-_]|autoreporter|mdm\.)/i.test(cleanUser)
    || /service/i.test(idMeta?.accountType ?? '')
  const isAdmin = /admin|priv|root|secops|domain/i.test(cleanUser)
    || /admin|priv|tier-0/i.test(`${idMeta?.accountType ?? ''} ${idMeta?.privilegeLevel ?? ''}`)

  const homeGeo = pick(OFFICE_GEOS, uRng)
  const dept = hr?.department || (isService ? 'IT Operations (Non-Human)' : pick(DEPARTMENTS, uRng))
  const title = hr?.title || (isService ? 'Workload / Automation Identity' : isAdmin ? 'Privileged Identity Administrator' : pick(TITLES, uRng))
  const manager = hr?.manager || pick(MANAGERS, uRng)
  const displayName = hr?.employee
    || (isService ? `Service: ${cleanUser}` : cleanUser.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))

  const upn = rawUser.includes('@') ? rawUser : `${cleanUser.toLowerCase()}@corp.example`
  const objectId = detUuid(uRng)
  const sam = cleanUser.slice(0, 20).toLowerCase()
  const sidTail = 1100 + Math.floor(uRng() * 8800)
  const createdDaysAgo = 90 + Math.floor(uRng() * 900)
  const pwDaysAgo = isService ? 180 + Math.floor(uRng() * 180) : 12 + Math.floor(uRng() * 75)
  const syncEnabled = !isService || rng() > 0.5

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

  const groups: EntraGroup[] = [
    { name: `SG-${dept.replace(/[^A-Za-z0-9]/g, '').slice(0, 12)}-Users`, type: 'Dynamic', privileged: false, purpose: 'Department SaaS & SharePoint access' },
    { name: 'SG-ConditionalAccess-Baseline', type: 'Security', privileged: false, purpose: 'Enforces MFA & compliant device baseline' },
    ...(isAdmin ? [{ name: 'SG-Tier0-PAM-Admins', type: 'Security' as const, privileged: true, purpose: 'PIM eligible approval group for admin roles' }] : []),
    ...(isService ? [{ name: 'SG-Workload-API-Principals', type: 'Security' as const, privileged: true, purpose: 'Non-interactive service token scope' }] : []),
  ]

  const managedHost = alert.hostname && !/proxy|gw|dc-|fw|api|cloud/i.test(alert.hostname)
    ? alert.hostname
    : `${homeGeo.countryCode}-LT-${100 + Math.floor(uRng() * 890)}`

  const devices: EntraDevice[] = isService
    ? [{ deviceId: detUuid(uRng), displayName: alert.hostname || 'cloud-runner-pool-01', os: 'Linux (Ubuntu 24.04)', trustType: 'Hybrid Entra Joined', isCompliant: true, isManaged: true, mdm: 'Fleet MDM / Ansible', lastActivity: formatIsoOffset(baseMs, -15) }]
    : [
        { deviceId: detUuid(uRng), displayName: managedHost, os: pick(['Windows 11 24H2', 'macOS 15.2'], uRng), trustType: 'Hybrid Entra Joined', isCompliant: true, isManaged: true, mdm: 'Microsoft Intune', lastActivity: formatIsoOffset(baseMs, -30) },
        { deviceId: detUuid(uRng), displayName: `${cleanUser.slice(0, 8)}-mobile`, os: pick(['iOS 18.2', 'Android 15'], uRng), trustType: 'Entra Registered', isCompliant: true, isManaged: true, mdm: 'Intune MAM', lastActivity: formatIsoOffset(baseMs, -195) },
      ]

  const mfaMethods: EntraMfaMethod[] = isService
    ? [{ method: 'Workload Identity Federation (OIDC)', state: 'Enabled', isDefault: true, phishingResistant: true, lastUsed: formatIsoOffset(baseMs, -20) }]
    : [
        { method: isAdmin ? 'FIDO2 Security Key' : 'Microsoft Authenticator (Number Match)', state: 'Enabled', isDefault: true, phishingResistant: isAdmin, lastUsed: formatIsoOffset(baseMs, -45) },
        ...(isAdmin
          ? [{ method: 'Microsoft Authenticator (Number Match)', state: 'Enabled' as const, isDefault: false, phishingResistant: false, lastUsed: formatIsoOffset(baseMs, -4320) }]
          : [{ method: 'SMS Fallback (Legacy Policy Review)', state: 'Weak / Legacy' as const, isDefault: false, phishingResistant: false, lastUsed: formatIsoOffset(baseMs, -28800) }]),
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
  }

  const profile: EntraProfile = {
    userPrincipalName: upn,
    displayName,
    objectId,
    mail: upn,
    onPremisesSamAccountName: sam,
    onPremisesSid: `S-1-5-21-394810224-1109283741-88412093-${sidTail}`,
    onPremisesSyncEnabled: syncEnabled,
    hybridSync,
    employeeId: isService ? `SVC-${sidTail}` : `EMP-${10000 + sidTail}`,
    employeeType: isAdmin ? 'Privileged Admin' : isService ? 'Service Account' : 'Member',
    jobTitle: title,
    department: dept,
    manager,
    officeLocation: `${homeGeo.city}, ${homeGeo.country}`,
    usageLocation: homeGeo.countryCode,
    homeGeo,
    accountEnabled: true,
    createdDateTime: formatIsoOffset(baseMs, -createdDaysAgo * 1440),
    lastPasswordChangeDateTime: idMeta?.passwordChangedAt || formatIsoOffset(baseMs, -pwDaysAgo * 1440),
    passwordPolicies: isService ? 'DisablePasswordExpiration (review key rotation)' : 'Default (Entra Smart Lockout enabled)',
    assignedLicenses: isService ? ['Workload Identity Premium'] : isAdmin ? [...LICENSES] : LICENSES.slice(0, 3),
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
    groups,
    devices,
    mfaMethods,
  }

  // ---------- Sign-In Events ----------
  const homeDevice = devices[0]!
  const signIns: EntraSignInEvent[] = []
  const baseIpPrefix = `10.${10 + Math.floor(uRng() * 120)}.${20 + Math.floor(uRng() * 180)}`
  const baselineOffsets = [-4320, -2880, -1440, -720, -240]
  const baselineApps = ['Microsoft 365', 'Microsoft Teams', 'Outlook Web', 'SharePoint Online', 'Corporate SSO Portal']

  baselineOffsets.forEach((offsetMin, i) => {
    const corr = detUuid(rng)
    const app = baselineApps[i % baselineApps.length]!
    const nonInt = i % 2 === 1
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
      ts: formatIsoOffset(baseMs, offsetMin),
      logTable: nonInt ? 'AADNonInteractiveUserSignInLogs' : 'SigninLogs',
      interactive: !nonInt,
      appDisplayName: app,
      resourceDisplayName: app === 'Corporate SSO Portal' ? 'Corp-Internal-SAML' : 'Microsoft Graph',
      clientAppUsed: nonInt ? 'Mobile Apps and Desktop clients' : 'Browser',
      protocol: nonInt ? 'OAuth2 (Refresh Token)' : 'OIDC / OAuth2',
      tokenIssuerType: 'AzureAD',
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

  const preCorr = detUuid(rng)
  const preError = !alertIsInternal ? 50074 : 50126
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
    ts: formatIsoOffset(baseMs, -18),
    logTable: 'SigninLogs',
    interactive: true,
    appDisplayName: alert.source === 'Email Gateway' ? 'Office 365 Exchange Online' : 'Microsoft 365',
    resourceDisplayName: 'Microsoft Graph',
    clientAppUsed: !alertIsInternal ? 'Browser' : 'Mobile Apps and Desktop clients',
    protocol: 'OAuth2',
    tokenIssuerType: 'AzureAD',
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

  const alertCorr = detUuid(rng)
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
    ts: formatIsoOffset(baseMs, 0),
    logTable: alert.source === 'IAM' || alert.category === 'Identity Security' ? 'SigninLogs' : 'IdentityLogonEvents',
    interactive: true,
    appDisplayName: alert.source === 'Cloud Security' ? 'Azure Portal / Control Plane' : alert.source === 'Email Gateway' ? 'Exchange Online' : 'Microsoft 365 / Corporate SSO',
    resourceDisplayName: alert.source === 'Cloud Security' ? 'Azure Resource Manager' : 'Corporate Tenant',
    clientAppUsed: 'Browser',
    protocol: alert.protocol || 'HTTPS / OIDC',
    tokenIssuerType: 'AzureAD',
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
    caStatus: alertIsInternal ? 'success' : 'failure',
    caPolicies: alertIsInternal
      ? [
          { name: 'CA01-Require-MFA-AllUsers', result: 'success', grantControls: 'MFA', conditionsSatisfied: 'allUsers,allApps', conditionsNotSatisfied: 'none', sessionControls: ['continuousAccessEvaluation'] },
          { name: 'CA02-Require-Compliant-Device', result: 'success', grantControls: 'CompliantDevice', conditionsSatisfied: 'allUsers,devicePlatform', conditionsNotSatisfied: 'none', sessionControls: ['signInFrequency: 24h'] },
        ]
      : [
          { name: 'CA01-Require-MFA-AllUsers', result: 'success', grantControls: 'MFA', conditionsSatisfied: 'allUsers,allApps', conditionsNotSatisfied: 'none', sessionControls: [] },
          { name: 'CA02-Require-Compliant-Device', result: 'failure', grantControls: 'CompliantDevice', conditionsSatisfied: 'allUsers', conditionsNotSatisfied: 'deviceCompliance', sessionControls: ['appEnforcedRestrictions'] },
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

  // ---------- Travel Legs ----------
  const chronological = [...signIns].sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts))
  const travelLegs: TravelLeg[] = []
  for (let i = 1; i < chronological.length; i++) {
    const prev = chronological[i - 1]!
    const curr = chronological[i]!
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

  // ---------- Risk Detections, OAuth Grants, M365 Activity ----------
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

  const oauthGrants: EntraOAuthGrant[] = [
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
          reviewNote: 'Unverified publisher with offline_access — confirm business owner and approval ticket.',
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

  // ---------- Entity Blast-Radius Graph (7 nodes, 6 edges) ----------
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
      source: (s.interactive ? 'SigninLogs' : 'NonInteractive') as UnifiedTimelineEntry['source'],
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

  const investigationChecklist = [
    'Confirm employee role, manager, department, and privilege tier (Tier-0 / service / standard) before sizing risk.',
    'Check HR status / travel / change tickets independently — do NOT assume an unfamiliar city is automatically hostile.',
    'Compare SigninLogs IP, ASN, client app, token transfer method, and device trust against the 30-day baseline.',
    'Inspect Haversine travel velocity: >1,400 km/h may be token replay, corporate VPN egress, or carrier NAT — prove which.',
    'Review OAuth2 grants (publisherVerified, offline_access), AuditLogs, and M365 OfficeActivity within ±24h.',
    'Pin evidence FOR / AGAINST / UNKNOWN and record CorrelationId before classifying TP / BTP / FP.',
  ]

  return {
    simulated: true,
    version: 3,
    profile,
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
