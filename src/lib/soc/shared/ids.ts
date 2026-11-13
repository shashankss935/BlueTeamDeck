// ============================================================
// SOC Simulator — shared identifiers, types & helpers
// Used by BOTH the detection engine (mini-services/soc-engine)
// and the Next.js platform. NO imports allowed in this file.
// ============================================================

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Info'
export type GroundTruth = 'True Positive' | 'False Positive' | 'Benign True Positive'
export type AlertStatus = 'New' | 'Investigating' | 'Classified' | 'Escalated' | 'Resolved'

// 10-category alert catalogue
export type AlertCategory =
  | 'Email Security'
  | 'Identity Security'
  | 'Endpoint Security'
  | 'Network Security'
  | 'Web Security'
  | 'Cloud Security'
  | 'Data Security'
  | 'Insider Threat'
  | 'Vulnerability'
  | 'Persistence'

export const ALERT_CATEGORIES: AlertCategory[] = [
  'Email Security', 'Identity Security', 'Endpoint Security', 'Network Security',
  'Web Security', 'Cloud Security', 'Data Security', 'Insider Threat',
  'Vulnerability', 'Persistence',
]

export interface IntelHit {
  source: string
  verdict: string
  confidence: string
}

export interface Enrichment {
  srcGeo: string
  srcASN: string
  intelHits: IntelHit[]
  whoisAge: string
  /* v10 enrichment additions */
  enrichedAt?: string          // when the enrichment lookup ran (ISO)
  detectionConfidence?: string // High / Medium / Low
  ipReputation?: string        // verdict for the source IP
  domainReputation?: string    // verdict for the primary domain (if any)
  fileHashReputation?: string  // verdict for the primary file hash (if any)
  intelProvider?: string       // primary TI provider consulted
}

export interface LogEntry { source: string; ts: string; text: string; level?: string }
export interface EventEntry { id: string; ts: string; name: string; details: string }
export interface ProcessEntry { pid: string; name: string; cmd: string; parent?: string; user?: string; note?: string }
export interface ConnectionEntry { ts: string; proto: string; src: string; dst: string; dstPort: number; info: string; verdict?: string }
export interface DnsEntry { ts: string; query: string; qtype: string; answer: string; verdict?: string }

export interface AuthEntry { ts: string; user: string; result: 'success' | 'failure'; method: string; src: string; geo?: string; note?: string }
export interface SessionEntry { id: string; startedAt: string; status: 'active' | 'revoked' | 'expired'; src: string; geo: string; device: string; trust: string }
export interface MfaEntry { ts: string; method: string; result: string; note?: string }
export interface OAuthGrant { app: string; scope: string; grantedAt: string; verdict: string }

export interface EmailMeta {
  from: string
  fromName?: string
  replyTo?: string
  subject: string
  messageId: string
  recipients: string[]
  cc?: string[]
  spf: string
  dkim: string
  dmarc: string
  deliveryStatus: string
  attachments: Array<{ name: string; type: string; size: string; sha256: string; sandboxVerdict: string }>
  urls: Array<{ url: string; verdict: string }>
}

export interface IdentityMeta {
  accountType: string          // user / service / privileged admin
  privilegeLevel: string
  authHistory: AuthEntry[]     // last 30 days sign-ins (sample)
  sessions: SessionEntry[]
  mfa: { method: string; registered: string; events: MfaEntry[] }
  riskSignals: string[]
  oauthGrants?: OAuthGrant[]
  privilegedActivity?: string[]
  passwordChangedAt?: string
  mfaChangedAt?: string
}

export interface EndpointMeta {
  deviceId: string
  os: string
  agentVersion: string
  loggedInUser: string
  processTree: ProcessEntry[]
  files: Array<{ path: string; sha256: string; verdict: string; action: string }>
  registry?: Array<{ key: string; value: string; verdict: string }>
  persistence?: string[]
  sandboxVerdict?: string
}

export interface NetworkMeta {
  connections: ConnectionEntry[]
  dns?: DnsEntry[]
  ja3?: string
  userAgent?: string
  bytesIn?: number
  bytesOut?: number
  beacon?: { intervalSec: number; jitterPct: number; count: number }
}

export interface FileMeta {
  name: string
  type: string
  size: string
  sha256: string
  verdict: string
  sandbox: { score: number; behaviors: string[] }
  droppedPath?: string
}

export interface CloudMeta {
  provider: string
  account: string
  apiCalls: Array<{ ts: string; call: string; resource: string; verdict: string }>
  resources?: string[]
}

export interface MitreEntry {
  id: string
  name: string
  tactic: string
  subTechnique?: string
  explanation: string
}

export interface ResponsePlan {
  investigate: string[]
  contain: string[]
  eradicate: string[]
  recover: string[]
  escalate: string
  closure: string
}

// Why this alert is correlated to its campaign — confirmed vs suspected
export interface CorrelationEvidence {
  field: string      // e.g. 'source IP', 'C2 domain', 'file hash'
  value: string
  confirmed: boolean
  note: string
}

export interface TimelineEvent { ts: string; actor: string; event: string; details?: string }

// v12 — typed investigation entity (Sentinel/Defender XDR style)
export type AlertEntityType =
  | 'account' | 'host' | 'ip' | 'domain' | 'file' | 'process'
  | 'mailbox' | 'cloud-account' | 'container'
export interface AlertEntity {
  type: AlertEntityType
  value: string
  role?: string      // 'primary account' / 'source' / 'target' / 'artifact' …
  detail?: string    // short supplementary info (sha256 prefix, geo, cmd)
}

// v12 — preset SIEM hunt query shipped with every alert
export interface HuntQuery {
  engine: 'Splunk SPL' | 'Sentinel KQL' | 'Pivot'
  label: string
  query: string
  finds: string      // what running this query teaches / reveals
}

export interface AlertEvidence {
  logs: LogEntry[]               // raw detection logs (multi-source)
  events: EventEntry[]           // related endpoint/directory/OS events
  attackTimeline: TimelineEvent[]// pre-detection attack activity
  mitre: MitreEntry[]
  response: ResponsePlan
  checklist: string[]            // evidence-collection checklist for this alert type
  email?: EmailMeta
  identity?: IdentityMeta
  endpoint?: EndpointMeta
  network?: NetworkMeta
  file?: FileMeta
  cloud?: CloudMeta
  correlation?: CorrelationEvidence[]
}

export interface EngineAlert {
  id: string
  type: string
  source: string
  severity: Severity
  title: string
  description: string
  srcIP: string
  dstIP: string
  srcPort: number | null
  dstPort: number | null
  protocol: string
  hostname: string
  username: string
  rawLog: string
  mitreId: string
  mitreName: string
  mitreTactic: string
  groundTruth: GroundTruth
  triageGuide: string
  why: string
  actions: string[]
  enrichment: Enrichment
  chainId?: string
  chainLabel?: string
  createdAt: string
  /* v10 investigation-model additions (optional — buildAlert fills defaults) */
  category?: AlertCategory
  detectionRule?: string
  detectionConfidence?: string
  eventTime?: string            // original security event time (UTC)
  lastUpdated?: string          // last enrichment/update time (UTC)
  assetRole?: string
  networkZone?: string
  deviceInfo?: string
  relatedUsers?: string[]
  relatedAssets?: string[]
  evidence?: AlertEvidence
  /* v12 SIEM/XDR product-realism additions */
  productVendor?: string        // Splunk / Microsoft / AWS …
  productName?: string          // 'Splunk Enterprise Security — correlation search'
  riskScore?: number            // Splunk RBA-style 0-100 risk score
  entities?: AlertEntity[]      // typed entities for Sentinel-style pivoting
  huntQueries?: HuntQuery[]     // preset SPL/KQL queries for this detection
  /* v13 training additions */
  templateKey?: string          // source template key — drives level suitability
  levels?: string[]             // analyst levels this alert is suitable for (L1/L2/L3)
  /* ---- v60 P1.1 — public/grading split ---- */
  /** analyst-visible returning-adversary note. NO LONGER concatenated into
   *  description by buildAlert: the public split needs to be able to withhold
   *  it (difficulty policies) while the platform re-joins it server-side. */
  campaignNote?: string
  /** non-grading pipeline telemetry — which lane produced this alert */
  eventKind?: 'noise' | 'attack-single' | 'campaign' | 'burst' | 'duplicate'
  /** burst-family grouping id (BURST-XXXX) when eventKind = 'burst' */
  burstId?: string
  /** base alert id when eventKind = 'duplicate' (near-duplicate refire) */
  duplicateOf?: string
}

export interface ChainContext {
  extIP: string
  intIP: string
  host: string
  user: string
  domain: string
  /* ---- gold-standard campaign threading (optional) ----
   * The training engine sets these when it builds a multi-stage chain so that
   * EVERY stage's evidence describes the SAME underlying story: one victim
   * (host/user), one attacker infrastructure (extIP/domain), one payload
   * binary (dropperSha) and one coherent campaign clock (stageEventTs is the
   * canonical time this stage's event happened; campaignBaseTs is stage 1).
   * Singles/noise alerts leave them undefined and behave exactly as before. */
  dropperSha?: string        // sha256 of the dropped/executed second-stage binary
  campaignStep?: number      // 1-based stage position in the chain
  campaignSteps?: number     // total stages
  stageEventTs?: string      // ISO — when THIS stage's main event happened
  campaignBaseTs?: string    // ISO — when stage 1 happened (delivery / first touch)
  /* v52 campaign memory: analyst-visible annotation appended to the alert
   * description when the adversary is RETURNING (infrastructure previously
   * observed). Public context — no grading material. */
  campaignNote?: string
}

// ---------- RNG helpers ----------
// v48 R12: seedable generation. When a seed is set, rr/pick/hex draw from a
// deterministic mulberry32 stream instead of Math.random, so the same seed
// reproduces the same scenario VALUES (hosts, IPs, domains, hashes, ports,
// noise mix) — reproducible bug reports, replays and stable test fixtures.
// Timestamps still anchor on the wall clock by design. Default state is
// unseeded: every existing call site keeps today's behavior.
let _rngState = 0
let _rngSeeded = false

export function setSeed(seed: number): void {
  _rngState = (seed >>> 0) || 1
  _rngSeeded = true
}

export function clearSeed(): void {
  _rngSeeded = false
}

export function seedActive(): boolean {
  return _rngSeeded
}

function nextRand(): number {
  if (!_rngSeeded) return Math.random()
  _rngState = (_rngState + 0x6d2b79f5) | 0
  let t = _rngState
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// v60 P1.3: the rng becomes a first-class object — `mulberry32(seed)` returns
// an explicit `Rng` that the DECISION layer threads through its pure functions
// (decideNextAlert & co). The content layer (rr/pick/hex via setSeed) keeps the
// module-scoped stream: one seed at session start reproduces the whole run.
export interface Rng {
  next(): number
}

export function mulberry32(seed: number): Rng {
  let a = (seed >>> 0) || 1
  return {
    next(): number {
      a = (a + 0x6d2b79f5) | 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    },
  }
}

/** One draw from the active stream: Math.random when unseeded, the seeded
 *  mulberry32 stream after setSeed(). Used by code that cannot take an
 *  explicit Rng parameter (weighted catalogue picks, content builders). */
export function rand(): number {
  return nextRand()
}

/** v60 P1.10 determinism fix: telemetry helpers. Ambient telemetry (net
 *  ticks, synthetic log lines) fires on wall-clock timers that interleave
 *  with alert generation differently on every boot — when those draws came
 *  from the seeded stream they de-synchronized the replayable alert
 *  sequence (found live: two SOC_SESSION_SEED=424242 boots diverged at
 *  alert #1). Telemetry draws from Math.random ALWAYS, so the seeded
 *  stream belongs exclusively to alert/decision content. */
export function telRR(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

export function telPick<T>(arr: readonly T[]): T {
  return arr[telRR(0, arr.length - 1)]
}

export function telHex(len: number): string {
  let s = ''
  for (let i = 0; i < len; i++) s += '0123456789abcdef'[telRR(0, 15)]
  return s
}

export function rr(min: number, max: number): number {
  return Math.floor(nextRand() * (max - min + 1)) + min
}

export function pick<T>(arr: readonly T[]): T {
  return arr[rr(0, arr.length - 1)]
}

export function hex(len: number): string {
  let s = ''
  for (let i = 0; i < len; i++) s += '0123456789abcdef'[rr(0, 15)]
  return s
}

export function nowIso(): string {
  return new Date().toISOString()
}

// ============================================================
// v60 P1.1 — the public / grading split.
//
// ALLOWLIST, not blocklist: the browser receives a PublicAlert built
// by toPublicAlert(), which copies approved fields only. Grading data
// (groundTruth / levels / templateKey) NEVER travels on the socket;
// policy-controlled fields (guidance, response plan, attack timeline,
// chain linkage) are withheld by non-training difficulty policies and
// revealed later through authenticated platform APIs — never the feed.
// ============================================================

/** Investigation difficulty dial (B) — independent of queue intensity (A). */
export type Difficulty = 'training' | 'standard' | 'realistic' | 'interview'

/** What a difficulty policy withholds from the live feed. Default
 *  ('training') keeps the v59 behavior so the UI does not change. */
export interface VisibilityPolicy {
  difficulty: Difficulty
  /** triageGuide, why, actions */
  showGuidance: boolean
  /** evidence.response (the containment / remediation plan) */
  showResponse: boolean
  /** evidence.attackTimeline (pre-detection reconstruction) */
  showTimeline: boolean
  /** chainId / chainLabel / returning-adversary note */
  showChainLinkage: boolean
}

export function visibilityPolicy(difficulty: Difficulty | undefined | null): VisibilityPolicy {
  switch (difficulty) {
    case 'standard':
    case 'realistic':
    case 'interview':
      return { difficulty, showGuidance: false, showResponse: false, showTimeline: false, showChainLinkage: false }
    default:
      return { difficulty: 'training', showGuidance: true, showResponse: true, showTimeline: true, showChainLinkage: true }
  }
}

/** The alert as the browser may see it: everything EXCEPT the grading
 *  key and the difficulty-controlled material (removed by policy). */
export type PublicAlert = Omit<EngineAlert, 'groundTruth' | 'levels' | 'templateKey'>

/** Server-side grading record, keyed by alert id. Produced by the engine
 *  for every generated alert, stored by the platform at ingest, and read
 *  only by authenticated grading routes — never shipped to the browser
 *  with the feed. */
export interface GradingRecord {
  alertId: string
  groundTruth: GroundTruth
  levels?: string[]
  templateKey: string
  severity: Severity
  eventKind: NonNullable<EngineAlert['eventKind']>
  createdAt: string
  chainId?: string
  /** session seed + this alert's ordinal in the run (replay handle) */
  seed: number
  ordinal: number
}

/** Strip the always-hidden grading keys, then apply the visibility policy
 *  to the controlled material. Returns a NEW object; the input is untouched. */
export function toPublicAlert(a: EngineAlert, policy?: VisibilityPolicy): PublicAlert {
  const p = policy ?? visibilityPolicy('training')
  const { groundTruth: _g, levels: _l, templateKey: _t, ...rest } = a
  // mutate through a record view: several EngineAlert fields are required,
  // so `delete` is not expressible on the PublicAlert type directly
  const out = rest as PublicAlert
  const mut = out as unknown as Record<string, unknown>
  if (!p.showGuidance) {
    delete mut.triageGuide
    delete mut.why
    mut.actions = []
  }
  if (!p.showChainLinkage) {
    delete mut.chainId
    delete mut.chainLabel
    delete mut.campaignNote
  }
  if ((!p.showResponse || !p.showTimeline || !p.showChainLinkage) && out.evidence) {
    const ev = { ...out.evidence } as unknown as Record<string, unknown>
    if (!p.showResponse) delete ev.response
    if (!p.showTimeline) delete ev.attackTimeline
    if (!p.showChainLinkage) delete ev.correlation
    mut.evidence = ev
  }
  return out
}

/** Extract the grading record from a fully-built internal alert. */
export function toGradingRecord(
  a: EngineAlert,
  meta: { seed: number; ordinal: number; eventKind: GradingRecord['eventKind'] },
): GradingRecord {
  return {
    alertId: a.id,
    groundTruth: a.groundTruth,
    levels: a.levels,
    templateKey: a.templateKey ?? '',
    severity: a.severity,
    eventKind: meta.eventKind,
    createdAt: a.createdAt,
    chainId: a.chainId,
    seed: meta.seed,
    ordinal: meta.ordinal,
  }
}

export function isoMinus(iso: string, sec: number): string {
  return new Date(new Date(iso).getTime() - sec * 1000).toISOString()
}

// ---------- realistic address pools (RFC 5737 documentation ranges) ----------
export const INTERNAL_IPS = [
  '10.0.1.15', '10.0.1.22', '10.0.2.10', '10.0.2.55', '10.0.3.100',
  '192.168.1.10', '192.168.1.50', '192.168.2.25', '172.16.0.10', '172.16.0.55',
] as const

export const EXTERNAL_IPS = [
  '203.0.113.45', '198.51.100.22', '185.220.101.34', '45.155.205.99', '91.243.44.17',
  '104.248.12.66', '159.89.40.15', '68.183.22.91', '162.247.74.201', '198.96.155.3',
  '203.0.113.88', '192.0.2.77', '45.83.66.201', '185.156.73.54', '91.219.238.7',
] as const

export const HOSTNAMES = [
  'prod-web-01', 'prod-web-02', 'db-server-01', 'db-server-02', 'mail-gateway',
  'dc-01', 'dc-02', 'vpn-gateway', 'file-server-01', 'app-server-03',
  'bastion-host', 'monitoring-01', 'ci-runner-02', 'k8s-node-05', 'api-gateway-01',
  'hr-wks-12', 'fin-wks-04', 'sales-wks-21',
] as const

export const WORKSTATIONS = [
  'hr-wks-12', 'fin-wks-04', 'sales-wks-21', 'eng-wks-08', 'mkt-wks-15',
] as const

export const USERNAMES = [
  'admin', 'jsmith', 'mrodriguez', 'svc_backup', 'deploy', 'root', 'awilson',
  'svc_ldap', 'operator', 'svc_monitor', 'kchen', 'svc_cicd', 'npatel', 'rwong',
] as const

export const MALICIOUS_DOMAINS = [
  'secure-bank-login.com', 'micros0ft-update.net', 'amaz0n-secure.org',
  'g00gle-analytics.xyz', 'sharep0int-docs.com', 'dropbox-secure.net',
  'cdn-metrics-js.top', 'teamviewer-support.info', 'sharepoint-docsync.com',
] as const

export const GEO_LOCATIONS = [
  'Moscow, RU', 'St. Petersburg, RU', 'Shanghai, CN', 'Beijing, CN',
  'Sao Paulo, BR', 'Amsterdam, NL', 'Frankfurt, DE', 'Hanoi, VN',
  'Kyiv, UA', 'Lagos, NG', 'Chicago, US', 'Ashburn, US',
] as const

export const ASNS = [
  'AS14061 DigitalOcean', 'AS16276 OVH', 'AS24940 Hetzner', 'AS20473 Choopa/Vultr',
  'AS9009 M247', 'AS49505 Selectel', 'AS45899 VNPT', 'AS28573 Claro',
] as const

// ---------- threat-intel verdict pool (mirrors platform IOC table) ----------
export const INTEL_HITS: Record<string, IntelHit[]> = {
  malicious: [
    { source: 'AlienVault OTX', verdict: 'malicious', confidence: 'High' },
    { source: 'AbuseIPDB', verdict: 'abuse reported (score 92/100)', confidence: 'High' },
  ],
  c2: [
    { source: 'EmergingThreats', verdict: 'known C2 infrastructure', confidence: 'High' },
    { source: 'AlienVault OTX', verdict: 'Cobalt Strike team-server', confidence: 'High' },
  ],
  phishing: [
    { source: 'PhishTank', verdict: 'active phishing campaign', confidence: 'High' },
    { source: 'OpenPhish', verdict: 'credential harvesting page', confidence: 'High' },
  ],
  scanner: [
    { source: 'CINS Army', verdict: 'mass scanner', confidence: 'Medium' },
    { source: 'GreyNoise', verdict: 'benign scanner, mass-scale', confidence: 'Medium' },
  ],
  tor: [
    { source: 'Dan.me.uk Tor list', verdict: 'Tor exit node', confidence: 'High' },
  ],
  clean: [
    { source: 'AlienVault OTX', verdict: 'no hits', confidence: 'N/A' },
    { source: 'AbuseIPDB', verdict: 'clean (score 0/100)', confidence: 'N/A' },
  ],
}

// ---------- alert id generator ----------
let alertSeq = 0
export function makeAlertId(): string {
  alertSeq += 1
  const d = new Date()
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `ALR-${ymd}-${String(alertSeq).padStart(4, '0')}`
}

// overrides let templates keep the event-provided geo consistent with enrichment
// (data-quality rule: never contradict the raw log's own GeoIP field)
export function enrichmentFor(
  kind: keyof typeof INTEL_HITS,
  overrides?: { srcGeo?: string; srcASN?: string; whoisAge?: string },
): Enrichment {
  return {
    srcGeo: overrides?.srcGeo ?? pick(GEO_LOCATIONS),
    srcASN: overrides?.srcASN ?? pick(ASNS),
    intelHits: INTEL_HITS[kind],
    whoisAge: overrides?.whoisAge ?? `${rr(2, 90)} days`,
  }
}

// Utility to build a raw log timestamp
export function logTs(offsetSec = 0): string {
  const d = new Date(Date.now() - offsetSec * 1000)
  return d.toISOString().replace('T', ' ').substring(0, 19)
}
