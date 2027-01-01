// ============================================================
// Microsoft Sentinel / Entra ID & Cross-SIEM Entity Investigation
// Pure, deterministic, 100% SPOILER-FREE builder.
//
// SECURITY CONTRACT:
//   Reads ONLY public alert fields (id, username, hostname, srcIP,
//   dstIP, createdAt, severity, source, category, mitreId, protocol,
//   enrichment.srcGeo/srcASN, evidence.identity, evidence.corp.hr).
//   NEVER reads groundTruth, why, triageGuide, actions, or verdict.
//   All generated directory, sign-in, audit, and UEBA rows are
//   clearly labeled SIMULATED and teach investigative workflow
//   without leaking whether an alert is TP, BTP, or FP.
// ============================================================

import type { CorpContext, IdentityMeta } from './ids'

export interface EntraErrorCodeInfo {
  code: number
  short: string
  category: 'success' | 'credential' | 'mfa' | 'ca' | 'account' | 'session'
  meaning: string
  analystCheck: string
}

export const ENTRA_ERROR_CODES: readonly EntraErrorCodeInfo[] = [
  { code: 0, short: 'Success', category: 'success', meaning: 'Sign-in succeeded; authentication and Conditional Access requirements were satisfied.', analystCheck: 'Verify whether the device, ASN, location, and client app match the employee baseline.' },
  { code: 50126, short: 'Invalid credentials', category: 'credential', meaning: 'Invalid username or password (or wrong password sent against a valid account).', analystCheck: 'Compare failure volume across distinct usernames (spray) vs one user (brute force / stale client).' },
  { code: 50074, short: 'Strong auth required', category: 'mfa', meaning: 'Password passed; MFA challenge was required by policy and not yet satisfied.', analystCheck: 'Valid password guess confirmed — check if a subsequent 0 or 500121 occurred right after.' },
  { code: 50076, short: 'MFA required (policy)', category: 'mfa', meaning: 'Conditional Access or risk policy forced fresh MFA due to location, device, or session change.', analystCheck: 'Pivot to AuditLogs and MFA events: verify whether user approved, denied, or reported fraud.' },
  { code: 500121, short: 'MFA failed / denied', category: 'mfa', meaning: 'User denied the MFA prompt, timed out, or failed verification.', analystCheck: 'Repeated 500121 followed by 0 strongly suggests MFA fatigue or push-approval hijacking.' },
  { code: 53003, short: 'Blocked by CA', category: 'ca', meaning: 'Access blocked by a Conditional Access policy (location, unmanaged device, legacy auth, or risk).', analystCheck: 'Confirm which policy fired and whether the user retried via a compliant device or different app.' },
  { code: 50053, short: 'Smart Lockout', category: 'account', meaning: 'Account temporarily locked out due to too many failed attempts from unfamiliar or repeated sources.', analystCheck: 'Correlate source IPs to separate external attack pressure from a stale cached mobile/VPN password.' },
  { code: 50057, short: 'Account disabled', category: 'account', meaning: 'Sign-in attempted against a disabled Entra ID account.', analystCheck: 'Verify HR termination date; check for valid password tests or legacy service tokens still running.' },
  { code: 70044, short: 'Session expired / revoked', category: 'session', meaning: 'Refresh token expired or was revoked due to password reset, CA sign-in frequency, or IR action.', analystCheck: 'Normal after revocation; confirm no fresh session issued from the suspicious ASN afterward.' },
  { code: 50072, short: 'MFA registration required', category: 'mfa', meaning: 'User must enroll an MFA method before access is granted.', analystCheck: 'High-value check: verify the enrollment originates from a known corporate IP/device (not an attacker).' },
  { code: 50158, short: 'External challenge unsatisfied', category: 'ca', meaning: 'External security challenge (e.g., third-party IdP or custom control) did not complete.', analystCheck: 'Check federation/IdP logs for corresponding assertions or device posture failures.' },
  { code: 50034, short: 'Account does not exist', category: 'account', meaning: 'Target UPN was not found in the tenant directory.', analystCheck: 'Classic indicator of user-enumeration or uncalibrated password-spray wordlists.' },
] as const

export function decodeEntraError(code: number): EntraErrorCodeInfo {
  return ENTRA_ERROR_CODES.find((e) => e.code === code) ?? {
    code,
    short: `AADSTS${code}`,
    category: 'credential',
    meaning: 'Entra ID authentication status code returned during sign-in processing.',
    analystCheck: 'Look up AADSTS code in Microsoft Entra sign-in error reference and pivot by CorrelationId.',
  }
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

export interface EntraProfile {
  userPrincipalName: string
  displayName: string
  objectId: string
  mail: string
  onPremisesSamAccountName: string
  onPremisesSid: string
  onPremisesSyncEnabled: boolean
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
  // Sentinel UEBA + CrowdStrike IDP + Splunk ES Asset & Identity fields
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
}

export interface EntraSignInEvent {
  id: string
  correlationId: string
  sessionId: string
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

export interface SiemPivotBlock {
  platformId: 'sentinel' | 'splunk' | 'secops' | 'crowdstrike' | 'elastic'
  platform: string
  language: string
  workflowSummary: string
  checks: string[]
  query: string
}

export interface EntraInvestigationDossier {
  simulated: true
  profile: EntraProfile
  signIns: EntraSignInEvent[]
  travelLegs: TravelLeg[]
  auditLogs: EntraAuditEvent[]
  ueba: UebaSummary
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

// ---------- deterministic PRNG (FNV-1a + mulberry32) ----------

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

// ---------- geo catalog & Haversine ----------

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

function resolveGeo(geoHint: string | null | undefined, asnHint: string | null | undefined, fallback: GeoPoint, rng: () => number): GeoPoint {
  const raw = (geoHint ?? '').trim()
  const asnParts = (asnHint ?? '').trim().split(/\s+/)
  const asnCode = /^AS\d+$/i.test(asnParts[0] ?? '') ? asnParts[0]!.toUpperCase() : fallback.asn
  const asnOrg = asnParts.length > 1 ? asnParts.slice(1).join(' ') : (asnHint?.trim() || fallback.org)

  if (!raw || /internal|corp|rfc\s*1918|private|unknown|—/i.test(raw)) {
    return { ...fallback, asn: asnHint?.trim() ? asnCode : fallback.asn, org: asnHint?.trim() ? asnOrg : fallback.org }
  }
  for (const row of ALT_GEO_LOOKUP) {
    if (row.re.test(raw)) {
      return { ...row.pt, asn: asnCode, org: asnOrg }
    }
  }
  // Pick a distinct geo consistently if unknown external label provided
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

// ---------- main pure builder ----------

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

  const privilegeTier: EntraProfile['privilegeTier'] = isAdmin ? 'Tier-0' : isService ? 'Service' : /finance|hr|legal|exec|security/i.test(dept) ? 'Tier-1' : 'Standard'

  // Determine alert geo cleanly from PUBLIC enrichment + IP only (no verdict!)
  const alertIp = (alert.srcIP ?? '').trim() || '198.51.100.42'
  const alertIsInternal = isPrivateIp(alertIp)
  const alertGeo = alertIsInternal
    ? { ...homeGeo, org: 'Corporate Internal Subnet', asn: homeGeo.asn }
    : resolveGeo(alert.enrichment?.srcGeo, alert.enrichment?.srcASN, homeGeo, rng)

  const alertGeoMismatch = alertGeo.city !== homeGeo.city || alertGeo.countryCode !== homeGeo.countryCode
  const sev = (alert.severity ?? 'Medium').toLowerCase()

  // Neutral additive Risk-Based Alerting (RBA) score breakdown (public signals only)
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
  if (idMeta?.riskSignals?.length) rbaFactors.push({ label: `${idMeta.riskSignals.length} identity risk signal(s) on alert`, points: Math.min(20, idMeta.riskSignals.length * 5) })

  const rbaRiskScore = Math.min(100, rbaFactors.reduce((s, f) => s + f.points, 0))
  const blastRadius: EntraProfile['blastRadius'] =
    privilegeTier === 'Tier-0' ? 'Critical' : privilegeTier === 'Tier-1' ? 'High' : isService ? 'High' : 'Low'

  const blastRadiusFactors: string[] = [
    privilegeTier === 'Tier-0' ? 'Directory role scope reaches tenant-wide identity or security settings' : `Scoped primarily to ${dept} resources`,
    isService ? 'Automated credentials may hold broad non-interactive API permissions' : `Reports to ${manager} (${homeGeo.city} office)`,
    alert.hostname ? `Associated host observed: ${alert.hostname}` : 'No bound endpoint hostname in alert payload',
  ]

  const roles: EntraDirectoryRole[] = isAdmin
    ? [
        { roleName: 'Security Reader', assignmentType: 'Active', scope: '/', privileged: true, lastActivated: formatIsoOffset(baseMs, -1800) },
        { roleName: 'Privileged Role Administrator', assignmentType: 'Eligible (PIM)', scope: '/', privileged: true, lastActivated: formatIsoOffset(baseMs, -10080) },
        { roleName: 'Conditional Access Administrator', assignmentType: 'Eligible (PIM)', scope: '/', privileged: true, lastActivated: formatIsoOffset(baseMs, -21600) },
      ]
    : isService
      ? [
          { roleName: 'Application Read/Write (Scoped)', assignmentType: 'Active', scope: '/applications', privileged: true, lastActivated: formatIsoOffset(baseMs, -720) },
        ]
      : [
          { roleName: 'Directory Reader (Inherited)', assignmentType: 'Active', scope: '/', privileged: false, lastActivated: formatIsoOffset(baseMs, -createdDaysAgo * 1440) },
        ]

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
    ? [
        { deviceId: detUuid(uRng), displayName: alert.hostname || 'cloud-runner-pool-01', os: 'Linux (Ubuntu 24.04)', trustType: 'Hybrid Entra Joined', isCompliant: true, isManaged: true, mdm: 'Fleet MDM / Ansible', lastActivity: formatIsoOffset(baseMs, -15) },
      ]
    : [
        { deviceId: detUuid(uRng), displayName: managedHost, os: pick(['Windows 11 24H2', 'macOS 15.2'], uRng), trustType: 'Hybrid Entra Joined', isCompliant: true, isManaged: true, mdm: 'Microsoft Intune', lastActivity: formatIsoOffset(baseMs, -30) },
        { deviceId: detUuid(uRng), displayName: `${cleanUser.slice(0, 8)}-mobile`, os: pick(['iOS 18.2', 'Android 15'], uRng), trustType: 'Entra Registered', isCompliant: true, isManaged: true, mdm: 'Intune MAM', lastActivity: formatIsoOffset(baseMs, -195) },
      ]

  const mfaMethods: EntraMfaMethod[] = isService
    ? [{ method: 'Workload Identity Federation (OIDC)', state: 'Enabled', isDefault: true, phishingResistant: true, lastUsed: formatIsoOffset(baseMs, -20) }]
    : [
        { method: isAdmin ? 'FIDO2 Security Key' : 'Microsoft Authenticator (Number Match)', state: 'Enabled', isDefault: true, phishingResistant: isAdmin, lastUsed: formatIsoOffset(baseMs, -45) },
        ...(isAdmin ? [{ method: 'Microsoft Authenticator (Number Match)', state: 'Enabled' as const, isDefault: false, phishingResistant: false, lastUsed: formatIsoOffset(baseMs, -4320) }] : [{ method: 'SMS Fallback (Legacy Policy Review)', state: 'Weak / Legacy' as const, isDefault: false, phishingResistant: false, lastUsed: formatIsoOffset(baseMs, -28800) }]),
      ]

  const profile: EntraProfile = {
    userPrincipalName: upn,
    displayName,
    objectId,
    mail: upn,
    onPremisesSamAccountName: sam,
    onPremisesSid: `S-1-5-21-394810224-1109283741-88412093-${sidTail}`,
    onPremisesSyncEnabled: !isService || rng() > 0.5,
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
    blastRadiusFactors,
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

  // ---------- sign-in timeline (baseline + non-interactive + alert event) ----------
  const homeDevice = devices[0]!
  const signIns: EntraSignInEvent[] = []
  const baseIpPrefix = `10.${10 + Math.floor(uRng() * 120)}.${20 + Math.floor(uRng() * 180)}`

  // 1) Normal baseline sign-ins over prior days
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
        { name: 'CA01-Require-MFA-AllUsers', result: 'success', grantControls: 'MFA' },
        { name: 'CA02-Require-Compliant-Device', result: 'success', grantControls: 'CompliantDevice' },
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

  // 2) Pre-alert MFA / credential signal row (if alert has external IP or identity category)
  const preCorr = detUuid(rng)
  const preError = !alertIsInternal ? 50074 : 50126
  signIns.push({
    id: 'si-pre-alert',
    correlationId: preCorr,
    sessionId: `sess-${preCorr.slice(0, 8)}`,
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
      { name: 'CA01-Require-MFA-AllUsers', result: 'notApplied', grantControls: 'MFA' },
      { name: 'CA04-Block-Legacy-Auth', result: 'notApplied', grantControls: 'Block' },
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

  // 3) Current alert event row (neutral telemetry — no TP/FP/BTP conclusion!)
  const alertCorr = detUuid(rng)
  signIns.push({
    id: 'si-current-alert',
    correlationId: alertCorr,
    sessionId: `sess-${alertCorr.slice(0, 8)}`,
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
    mfaDetail: alertIsInternal ? 'Satisfied via registered device / PRT' : 'Check MFA event log & token replay evidence',
    caStatus: alertIsInternal ? 'success' : 'failure',
    caPolicies: alertIsInternal
      ? [
          { name: 'CA01-Require-MFA-AllUsers', result: 'success', grantControls: 'MFA' },
          { name: 'CA02-Require-Compliant-Device', result: 'success', grantControls: 'CompliantDevice' },
        ]
      : [
          { name: 'CA01-Require-MFA-AllUsers', result: 'success', grantControls: 'MFA' },
          { name: 'CA02-Require-Compliant-Device', result: 'failure', grantControls: 'CompliantDevice (verify exception/bypass)' },
          { name: 'CA07-Risk-Based-SignIn', result: 'reportOnly', grantControls: 'RequirePasswordChange + MFA' },
        ],
    deviceDisplayName: alertIsInternal ? homeDevice.displayName : 'unknown-device',
    deviceOs: alertIsInternal ? homeDevice.os : 'Unknown / Spoofable UA',
    deviceBrowser: 'Chrome 131',
    deviceTrust: alertIsInternal ? homeDevice.trustType : 'Unmanaged',
    deviceCompliant: alertIsInternal,
    deviceManaged: alertIsInternal,
    riskLevelDuringSignIn: alertGeoMismatch ? 'high' : !alertIsInternal ? 'medium' : 'low',
    riskEventTypes: alertGeoMismatch
      ? ['impossibleTravel', 'unfamiliarFeatures']
      : !alertIsInternal
        ? ['unfamiliarFeatures']
        : [],
    isCurrentAlert: true,
  })

  // Sort oldest → newest for velocity math, then return newest-first for UI table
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

  // ---------- Sentinel UEBA (BehaviorAnalytics) ----------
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
      { metric: 'Authentication flow', peerBaseline: 'Modern Auth + MFA (PRT)', observed: !alertIsInternal ? 'MFA + CA Review Needed' : 'Modern Auth + MFA', status: !alertIsInternal ? 'verify' : 'normal' },
      { metric: 'Privilege / Blast radius', peerBaseline: `${dept} peer average: Standard`, observed: `${privilegeTier} · ${blastRadius}`, status: privilegeTier === 'Tier-0' ? 'verify' : 'normal' },
    ],
  }

  // ---------- Cross-SIEM Pivot Queries (5 real platforms) ----------
  const safeIp = alertIp.replace(/"/g, '')
  const safeUpn = upn.replace(/"/g, '')
  const safeSam = sam.replace(/"/g, '')
  const siemPlaybooks: SiemPivotBlock[] = [
    {
      platformId: 'sentinel',
      platform: 'Microsoft Sentinel / Defender XDR',
      language: 'KQL',
      workflowSummary: 'Open User Entity Page → inspect SigninLogs + NonInteractive + AuditLogs + BehaviorAnalytics within ±24h.',
      checks: ['Verify ConditionalAccessPolicies evaluated & ErrorCode', 'Join CorrelationId against AuditLogs & OfficeActivity', 'Check BehaviorAnalytics UsersInsights / ActivityInsights'],
      query: `let targetUpn = "${safeUpn}";
let lookback = 7d;
SigninLogs
| where TimeGenerated > ago(lookback)
| where UserPrincipalName =~ targetUpn or IPAddress == "${safeIp}"
| project TimeGenerated, UserPrincipalName, IPAddress, Location, AppDisplayName,
          ClientAppUsed, ResultType, ResultDescription, ConditionalAccessStatus,
          DeviceDetail.isCompliant, DeviceDetail.trustType, CorrelationId, RiskLevelDuringSignIn
| order by TimeGenerated desc`,
    },
    {
      platformId: 'splunk',
      platform: 'Splunk Enterprise Security',
      language: 'SPL',
      workflowSummary: 'Enrich via Asset & Identity lookup, then inspect Risk-Based Alerting (RBA) risk score accumulation.',
      checks: ['Confirm identity priority, bunit, managedBy & watch_list', 'Inspect risk_object contributors over 24h in index=risk', 'Pivot src_ip across firewall/proxy/email indexes'],
      query: `index=entra OR index=risk (user="${safeSam}" OR user="${safeUpn}" OR src_ip="${safeIp}") earliest=-7d
| lookup identity_lookup_expanded identity AS user OUTPUT priority bunit managedBy watch_list
| stats count values(risk_message) AS risk_signals values(src_country) AS countries sum(risk_score) AS total_rba by user priority bunit
| sort - total_rba`,
    },
    {
      platformId: 'secops',
      platform: 'Google SecOps (Chronicle)',
      language: 'UDM / YARA-L',
      workflowSummary: 'Use the Entity Context Graph to check first-seen prevalence, related alerts, and UDM timeline pivots.',
      checks: ['Inspect principal.user entity graph edges (hosts, IPs, OAuth apps)', 'Compare ASN prevalence across the tenant (rare vs common)', 'Review linked UDM USER_LOGIN & RESOURCE_ACCESS events'],
      query: `metadata.event_type = "USER_LOGIN"
AND (principal.user.email_addresses = "${safeUpn}" OR principal.ip = "${safeIp}")
// Entity Graph pivot: check target.location.country_or_region,
// security_result.action, and network.tls.ja3 prevalence (30d).`,
    },
    {
      platformId: 'crowdstrike',
      platform: 'CrowdStrike Falcon Identity Protection',
      language: 'CQL',
      workflowSummary: 'Verify privilege tier, auth protocol hygiene (NTLM/Kerberos/OIDC), and potential lateral movement paths.',
      checks: ['Check privileged account flags & active directory group changes', 'Review risk score factor weights & abnormal geo alerts', 'Confirm endpoint sensor health on associated host'],
      query: `#event_simpleName=UserLogon
| (UserName="${safeSam}" OR RemoteAddressIP4="${safeIp}")
| groupBy([UserName, RemoteAddressIP4, LogonType, AuthenticationPackage], function=[count(), max(@timestamp)])
| sort(_count, order=desc)`,
    },
    {
      platformId: 'elastic',
      platform: 'Elastic Security / IBM QRadar',
      language: 'EQL / AQL',
      workflowSummary: 'Pivot user entity timeline across authentication, endpoint, and proxy events for correlated anomalies.',
      checks: ['Correlate sequence: auth failure/MFA -> successful login -> sensitive action', 'Compare source geo ASN against 30-day user baseline', 'Attach CorrelationId and IP hashes to the case record'],
      query: `// Elastic EQL (user sequence check)
sequence by user.name with maxspan=15m
  [authentication where event.outcome == "failure" and user.name == "${safeSam}"]
  [authentication where event.outcome == "success" and source.ip == "${safeIp}"]

-- QRadar AQL equivalent
SELECT UTF8(payload), sourceip, destinationip, QIDNAME(qid)
FROM events
WHERE username = '${safeSam}' OR sourceip = '${safeIp}'
LAST 7 DAYS`,
    },
  ]

  const investigationChecklist = [
    'Confirm employee role, manager, department, and privilege tier (Tier-0 / service / standard) before sizing risk.',
    'Check HR status / travel / change tickets independently — do NOT assume an unfamiliar city is automatically hostile.',
    'Compare SigninLogs IP, ASN, client app, and device trust against the 30-day baseline (non-interactive token refreshes too).',
    'Inspect Haversine travel velocity: >1,400 km/h may be token replay, corporate VPN egress, or carrier NAT — prove which.',
    'Check AuditLogs within ±24h for MFA registration changes, group additions, PIM activations, or inbox forwarding rules.',
    'Record CorrelationId, SessionId, and evidence FOR and AGAINST compromise before classifying TP / BTP / FP.',
  ]

  return {
    simulated: true,
    profile,
    signIns: [...signIns].sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts)),
    travelLegs,
    auditLogs: [...auditLogs].sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts)),
    ueba,
    siemPlaybooks,
    investigationChecklist,
  }
}
