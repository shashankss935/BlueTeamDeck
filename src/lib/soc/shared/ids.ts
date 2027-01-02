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
  // v215 (A6): the catalogue's AI/agentic, app/API and detection-
  // engineering stories get real homes instead of squatting in
  // Vulnerability / Web Security.
  | 'AI Security'
  | 'Application & API Security'
  | 'Detection & Hunting'

export const ALERT_CATEGORIES: AlertCategory[] = [
  'Email Security', 'Identity Security', 'Endpoint Security', 'Network Security',
  'Web Security', 'Cloud Security', 'Data Security', 'Insider Threat',
  'Vulnerability', 'Persistence',
  'AI Security', 'Application & API Security', 'Detection & Hunting',
]

export interface IntelHit {
  source: string
  verdict: string
  confidence: string
  /** v109: STIX observable type of the hit (url / ip-addr / domain-name …) */
  type?: string
  /** v109: numeric feed confidence 0–100 (0 = no statement, e.g. clean feeds) */
  feedConfidence?: number
  /** v109: sighting window in ISO dates — undefined on clean "no hits" rows */
  firstSeen?: string
  lastSeen?: string
  /** v109: STIX 2.1 type when the feed publishes one (null = not stated) */
  stixType?: string | null
}

export interface PassiveDnsHit {
  domain: string
  firstSeen: string
  lastSeen: string
  verdict: 'related staging' | 'unrelated' | 'parked'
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
  /** v109: the indicator this enrichment is ABOUT (an IP or domain drawn
   *  deterministically per story kind) + its STIX observable type. */
  indicator?: string
  indicatorType?: 'ipv4-addr' | 'domain-name' | 'url'
  /** v109: WHOIS registrar of the indicator's registrable domain. */
  registrar?: string
  /** v109: passive-DNS neighbors seen on the same IP / resolving the domain. */
  passiveDns?: PassiveDnsHit[]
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
  /** v164/RFC 9989: the RFC5321.MailFrom envelope identity (Return-Path)
   *  when a story seeds a third-party relay — undefined otherwise (the
   *  evaluator then defaults the envelope to the visible From identity). */
  envelopeFrom?: string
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
  files: Array<{ path: string; sha256?: string; verdict: string; action: string }>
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

// ============================================================
// v77 — corporate-context layer: the records a real analyst at a
// real company pivots through alongside the security telemetry.
// HR context, change tickets, asset inventory and prior activity
// on the same entities. Built per template family so the records
// AGREE or DISAGREE with the activity exactly the way company
// records do in a live SOC — authorization evidence lives here.
// ============================================================

/** HR record for the involved user (or the asset's primary user). */
export interface HrContext {
  employee: string            // display name
  title: string               // job title
  department: string
  manager: string
  site: string                // 'HQ — Ashburn, US'
  hireDate: string            // ISO date
  /** travel / leave status RIGHT NOW — the classic authorization pivot */
  status: 'active — on site' | 'active — remote' | 'active — approved travel' | 'active — PTO this week' | 'remote — other region'
  /** HR flags an analyst may see (with SOC-manager/HR gate notes) */
  flags: string[]             // e.g. 'notice period ends in 2 weeks (insider signal — route via SOC manager)'
  /** What the HR record says about the observed geo/hours, or null */
  travelNote?: string         // e.g. 'approved travel: Frankfurt DE, Mon–Thu this week'
}

/** One change/ticket record that may or may not cover this activity. */
export interface ChangeRecord {
  id: string                  // CHG-4021
  title: string
  window: string              // 'Mon 02:00–04:00 UTC (approved)'
  requester: string
  approver: string
  /** does this ticket actually cover the alert's activity? */
  covers: boolean
  note: string                // what it covers / why it does not
}

/** CMDB-style asset inventory record. */
export interface AssetContext {
  name: string
  role: string
  criticality: 'Tier-0' | 'Tier-1' | 'Tier-2' | 'Tier-3'   // DC/Tier-0 → dev sandbox/Tier-3
  businessOwner: string
  itOwner: string
  dataClassification: 'Public' | 'Internal' | 'Confidential' | 'Restricted (PII/PCI/PHI)'
  environment: 'Production' | 'Staging' | 'Development'
  exposure: string            // 'internet-facing (DMZ)' / 'internal only'
  patchedWithin: string       // 'patch cycle: monthly, last 9 days ago'
  notes: string[]
}

/** Prior SOC activity on the same entities — the "have we seen this before" pivot. */
export interface PriorActivity {
  when: string                // '3 weeks ago' / 'yesterday'
  what: string
  outcome: string             // 'closed benign (authorized pen test)' etc.
  sameEntity: string          // which entity matched
}

/** The full corporate-context bundle attached to an alert's evidence. */
export interface CorpContext {
  hr: HrContext
  /** open/closed change records touching the asset or user (may be empty) */
  changes: ChangeRecord[]
  asset: AssetContext
  /** prior alerts/incidents sharing user/host/infra */
  priors: PriorActivity[]
  /** Department peers who plausibly generate the same activity — the
   *  "is this normal for the team" comparison a real analyst makes. */
  peerBaseline?: string       // e.g. '3 of 6 finance analysts run bulk exports at quarter close'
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
  /* v77 — the corporate records a real analyst pivots through:
   * HR status, change tickets, asset inventory, prior activity. */
  corp?: CorpContext
}

// ---------- v215 BATCH 1: the investigation packet (A1) ----------
// Verdict-safe by construction: built server-side from the alert's
// own entities + estate profile; the discriminating QUESTION ships,
// the answer never does (grading stays in the GradingRecord).
export interface PacketIntake {
  rule: string                 // detection rule name/ID
  source: string               // authentic source label
  product: string               // product label (estate-aware)
  eventTime: string            // when the event fired (ISO)
  estate: string               // company estate label
  assetRole: string            // CMDB role
  criticality: string           // Tier-0/1/2/3 (asset + user + app)
  zone: string                 // network zone
}

export interface PacketBaseline {
  role: string                  // who/what the actor is
  normal30d: string             // the estate's 30-day-normal line
  changeCheck: string          // CR ticket + window + approver, OR the explicit "No matching change ticket / maintenance window found"
  changeTicket?: string         // CR id when one exists (the ticket's WINDOW/HOST text is what the analyst verifies — never a covers boolean)
}

export interface PacketPivot {
  sensor: string               // adjacent sensor that produced the log
  summary: string              // what the correlated record shows
  log: string                  // raw-ish log line (mono rendering)
}

export interface PacketTierActions {
  L1: string[]
  L2: string[]
  L3: string[]
}

export interface InvestigationPacket {
  intake: PacketIntake
  baseline: PacketBaseline
  pivots: PacketPivot[]         // 2–3 correlated adjacent-sensor records
  enrichment: string[]         // human-readable enrichment lines
  tension: string              // the evidence-vs-severity framing question
  tierActions: PacketTierActions
  falsification: string         // what would DISPROVE the obvious read
}

export interface EngineAlert {
  /** v120: the resolver's investigation-type union hit (non-grading,
   *  public) — rides the alert so triage lanes can badge it. */
  investigationType?: string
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
  /* v215 BATCH 1 additions — public, non-grading */
  /** company estate this alert was generated against (A3) */
  companyEstate?: string
  /** tier band used for seat sampling (A2) — difficulty, never verdict */
  tierBand?: 'L1' | 'L2' | 'L3_BASIC' | 'L3_DEEP'
  /** the A1 investigation packet — verdict-safe, rides the public wire */
  packet?: InvestigationPacket
  /* v121: public difficulty stamp (template-difficulty ladder) — read by the
   *  Triage queue's Easy/Medium/Hard selector; non-grading, ships in the wire diet. */
  difficulty?: 'easy' | 'medium' | 'hard'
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
  /** v60.1 P1B: variant applied to the built alert (grading-side only —
   *  stripped by toPublicAlert like templateKey; the UI never needs it) */
  variantKey?: string
  /** v60.1 P1B: variant tell marker — the defensible indicator (TP) or the
   *  benign tell (FP) that the evidence must support; grading-side only */
  variantTell?: string
}

export interface ChainContext {
  extIP: string
  intIP: string
  host: string
  user: string
  domain: string
  /* v215 BATCH 1: the estate this alert's story lives in. The feed
   * pins it per slot (all_rotating rotates); buildAlert copies it to
   * the alert and the packet/product layers read it. */
  estate?: string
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
  // v66: a new seed is a new run — the anti-repeat title bags hold strings
  // interpolated under the PREVIOUS run's facts; serving them would break
  // title/body agreement and replay determinism
  resetTitleBags()
}

export function clearSeed(): void {
  _rngSeeded = false
  resetTitleBags()
}

export function seedActive(): boolean {
  return _rngSeeded
}

/** v215: splitmix32-style finalizer shared by the seat sampler and the
 * serverless feed's slot derivation — cheap, avalanche-good, seed-
 * friendly. Pure: identical inputs → identical hash on every isolate. */
export function hash32(seed: number, x: number): number {
  let h = (seed ^ Math.imul(x, 0x9E3779B1)) >>> 0
  h ^= h >>> 16
  h = Math.imul(h, 0x85EBCA6B) >>> 0
  h ^= h >>> 13
  h = Math.imul(h, 0xC2B2AE35) >>> 0
  h ^= h >>> 16
  return h >>> 0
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

// ============================================================
// v66 — ANTI-REPEAT SHUFFLE BAG (title variety).
// The alert FACTS already vary per alert (counts, users, hosts, hashes),
// but headlines were one hardcoded string per template, so the queue read
// as the same alert firing forever ("Phishing email with macro attachment
// delivered to users" x N). Titles now come from per-template POOLS drawn
// through a shuffle bag: full-pool coverage before any reuse, and the
// same phrasing can NEVER appear twice in a row — while every draw stays
// on the session-seeded stream, so a replayed session replays the same
// title sequence (v60 P1.10 determinism preserved: picks happen at
// build/scheduling time in build order).
// ============================================================
const BAGS = new Map<string, number[]>()
const BAG_LAST = new Map<string, number>()
const BAG_POOL_LEN = new Map<string, number>()

/** v66: reset the title bags (called by setSeed/clearSeed — new run). */
export function resetTitleBags(): void {
  BAGS.clear()
  BAG_LAST.clear()
  BAG_POOL_LEN.clear()
}

function reshuffle<T>(pool: readonly T[]): T[] {
  const out = [...pool]
  for (let i = out.length - 1; i > 0; i--) {
    const j = rr(0, i)
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/** Draw the next entry for `key` from its pool. Pool size 1 returns the
 *  entry unchanged. Deterministic under the seeded stream; consecutive
 *  draws for the same key are always different ENTRIES.
 *
 *  v66b: the bag shuffles INDICES, not entries. Pool phrasings may embed the
 *  CURRENT call's facts (recipient counts, geo) — a bag that stored strings
 *  would replay whatever call refilled it, contradicting the fresh alert body
 *  on later draws. An index resolves through the pool passed to THIS call, so
 *  title/body agreement is structural; the anti-repeat and full-coverage
 *  bag semantics are unchanged (index identity == entry identity while the
 *  pool array is stable, which every call site guarantees). */
export function pickBag<T>(key: string, pool: readonly T[]): T {
  if (pool.length <= 1) return pool[0] as T
  let bag = BAGS.get(key)
  const poolChanged = bag !== undefined && BAG_POOL_LEN.get(key) !== pool.length
  if (!bag || !bag.length || poolChanged) {
    bag = reshuffle(pool.map((_, i) => i))
    // reshuffle boundary: if the first card equals the last served one,
    // swap it to the end so the anti-repeat guarantee holds across refills
    const prev = BAG_LAST.get(key)
    if (prev !== undefined && bag[0] === prev && bag.length > 1) {
      ;[bag[0], bag[bag.length - 1]] = [bag[bag.length - 1]!, bag[0]!]
    }
    BAGS.set(key, bag)
    BAG_POOL_LEN.set(key, pool.length)
  }
  const idx = bag.shift() as number
  BAG_LAST.set(key, idx)
  return pool[idx] as T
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
 *  key and the difficulty-controlled material (removed by policy).
 *  v73d: `levels` (L1/L2/L3 tier routing) rides the wire again — the
 *  v58/v59 behavior. It is NOT grading material: the same level triple
 *  is shared by many templates, noise templates map to L1/L2 too, and
 *  it never answers "is this a true positive?". Alert Triage's L1/L2/L3
 *  queues need it; hiding it (v60 P1.1) flattened every queue to all
 *  levels. templateKey stays hidden (that one + the catalogue WOULD
 *  fingerprint ground truth). */
export type PublicAlert = Omit<EngineAlert, 'groundTruth' | 'templateKey'>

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
  /** v60.1 P1B: the variant applied (variant system key), if any — the
   *  blueprint derives from (templateKey, variantKey, seed, ordinal) */
  variantKey?: string
}

/** Shared pre-verdict scrubber: strips verdict/confidence fields across
 *  rawLog, structured evidence, enrichment, and packet without mutating input. */
export function scrubRawLogSpoilersShared(text: string): string {
  return text
    .replace(/\s*\b(?:sandbox_verdict|feed_verdict|verdict)=(?:"[^"]*"|'[^']*'|\S+)/gi, '')
    .replace(/\s*\bdisposition=(?:"[^"]*"|'[^']*'|\S+)/gi, '')
    .replace(/\s*\bbenign=(?:true|false)\b/gi, '')
    .replace(/\s*\bgroundTruth=(?:"[^"]*"|'[^']*'|\S+)/gi, '')
    .replace(/\s*\btool_hint=(?:"[^"]*"|'[^']*'|\S+)/gi, '')
    .replace(/\s*\bconfidence=feed_stale\b/gi, '')
    // Strip editorialized conclusion / approval fields so learners verify in HR/CMDB
    .replace(/,?\s*"?\b(?:approvals?|signoff|dr_calendar|principle|design|drill_ref|inspection_ref|ticket_status)\b"?\s*[:=]\s*(?:"[^"]*"|'[^']*'|\S+)/gi, '')
    .replace(/\s*\b[a-z_]*ticket=none\b/gi, '')
    .replace(/\s*\(approved window\)/gi, '')
    .replace(/,?\s*"history"\s*:\s*"identical \d+ prior[^"]*"/gi, '')
    .replace(/,\s*}/g, '}')
    .replace(/\{\s*,/g, '{')
    .replace(/\s*\|\s*\|/g, ' |')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .trim()
}


/** Quality-fix Pass 1 (alerts): neutralise verdict-bearing ticket text in
 *  pre-verdict card/log fields. Presence of a CHG- id was ~100% benign and
 *  "no ticket" ~99% TP in the 2027-01-02 audit — the analyst must search
 *  the change system, not read the answer off the card. Sentences that
 *  assert ticket coverage/absence are dropped; raw-log change= tokens and
 *  CHG-/CR- ids are removed. Post-verdict text is untouched (classified). */
const TICKET_ASSERTION = /\b(?:CHG|CR)-\d+\b|\bno (?:matching )?(?:change )?(?:ticket|change record)\b|\bchange (?:ticket|record)\b[^.]*\bcovers\b|\bcovers this (?:window|event|activity)\b|\bwindow=active\b/i
export function scrubTicketVerdictText(text: string): string {
  const kept = text.split(/(?<=[.!?])\s+/).filter((sent) => !TICKET_ASSERTION.test(sent))
  const joined = kept.join(' ').trim()
  return joined || 'Activity detected — search change records for this host, account and time window before classifying.'
}
export function scrubTicketVerdictLog(text: string): string {
  return text
    .replace(/"?\bchange"?\s*[:=]\s*(?:"[^"]*"|'[^']*'|\S+(?:\s+"[^"]*")?)/gi, '')
    .replace(/"?\bwindow"?\s*[:=]\s*(?:"approved[^"]*"|'approved[^']*'|active\b)/gi, '')
    .replace(/\b(?:CHG|CR)-\d+\b/g, 'change-ref-withheld')
    .replace(/\bno (?:matching )?(?:change )?ticket(?: [A-Za-z*-]+){0,3} found\b/gi, 'change-record search required')
    .replace(/,\s*,/g, ',').replace(/[ \t]{2,}/g, ' ').trim()
}
/** Corp priors must read as history to investigate, not as the verdict:
 *  "attacker infra" / "closed benign" / "closed FP" are neutralised on
 *  the wire (generation keeps the story for post-verdict debrief). */
export function neutralisePriorText(text: string): string {
  return text
    .replace(/attacker infra(?:structure)?/gi, 'external IP')
    .replace(/closed benign\s*[—-]\s*matched the change record/gi, 'closed — prior disposition withheld until you classify')
    .replace(/closed benign\s*[—-]\s*travel verified(?: \(check before assuming\))?/gi, 'closed — prior disposition withheld until you classify')
    .replace(/closed FP\b[^.;]*/gi, 'closed — prior disposition withheld until you classify')
    .replace(/same campaign family \([^)]*\)/gi, 'same entity seen before')
    .replace(/authorization confirmed/gi, 'verify scope, window and host in the change system')
}

/** Wave-10 title neutralisation: titles must state observations,
 * not outcomes. Threat-word titles were ~90% TP and benign-word
 * titles ~88% benign in the 2027-01-02 audit — the headline
 * decided the verdict. Outcome words are rewritten to neutral
 * observation words pre-verdict (both directions); the authored
 * title returns post-verdict for debrief. */
// Both directions map to the SAME token ('recorded'): mapping
// threat words to one token and benign words to another would
// just rename the tell (measured: 'recorded' alone was 4% TP).
const TITLE_OUTCOME_WORDS: Array<[RegExp, string]> = [
  [/\bfalse positives?\b/gi, 'alerts'],
  [/\b(malicious|benign|legitimate|authorized|authorised|approved|scheduled|expected|routine|planned|confirmed|compromised|weaponized|stolen|hijacked|ticketed)\b/gi, 'recorded'],
  [/\b(pentest|red[- ]team|purple[- ]team)\b/gi, 'security-activity'],
  [/\b(DR[- ]drill|drill|load[- ]test|disaster-recovery test|test[- ]bucket)\b/gi, 'activity'],
  [/\bremediation verification\b/gi, 'review'],
  [/\bcompromise\b/gi, 'access'],
  [/\bhijack\b/gi, 'redirect'],
  [/\bbackdoor\b/gi, 'remote-access tool'],
  [/\bransomware\b/gi, 'encryption'],
  [/\bexfiltration\b/gi, 'data movement'],
  [/\bexfiltrated\b/gi, 'moved'],
  [/\bbreach\b/gi, 'access'],
  [/\battack(?!-surface)\b/gi, 'operation'],
  [/\bmaintenance\b/gi, 'service'],
  [/\bnormal\b/gi, 'baseline'],
  // severity adjectives + simulation markers in titles leaked
  // class directly (high-impact 20/20 TP, test 0/18 TP)
  [/\b(high-impact|critical|severe)\b/gi, ''],
  [/\b(test|simulation|simulated)\b/gi, ''],
]
export function neutraliseTitle(title: string): string {
  let out = title
  for (const [re, rep] of TITLE_OUTCOME_WORDS) out = out.replace(re, rep)
  out = out.replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').replace(/[—–-]\s*$/, '').trim()
  return out
}

/** Intel feed names whose presence/shape leaked verdict class
 * pre-verdict (malicious/phishing/c2 kinds ~99.5% TP). */
const INTEL_SOURCE_NAMES = /AlienVault OTX|AbuseIPDB|EmergingThreats|PhishTank|OpenPhish|CINS Army|GreyNoise|Dan\.me\.uk Tor list/gi

export function scrubPreVerdictAlert<T extends Record<string, unknown>>(a: T, classified: boolean): T {
  const out = { ...a } as Record<string, unknown>
  if (!classified) {
    if (typeof out.rawLog === 'string') out.rawLog = scrubTicketVerdictLog(scrubRawLogSpoilersShared(out.rawLog))
    if (typeof out.title === 'string') out.title = neutraliseTitle(scrubTicketVerdictText(out.title))
    if (typeof out.description === 'string') out.description = scrubTicketVerdictText(out.description)
    // type:'Operations' was 45/45 benign — a pure tell. Display-only
    // pre-verdict remap to source-family types that also carry TPs;
    // the authored type returns post-verdict. Proper fix (benign/TP
    // twins sharing one type) is tracked in the quality report.
    if (out.type === 'Operations') {
      const bySource: Record<string, string> = {
        EDR: 'Execution', NDR: 'Reconnaissance', IAM: 'Credential Access',
        WAF: 'Web Attack', 'Cloud Security': 'Cloud Access', SIEM: 'Detection Engineering', DLP: 'Data Loss',
      }
      out.type = bySource[String(out.source ?? '')] ?? 'Execution'
    }
    // Wave-10: level-fit + risk coarsening. Exact levels leaked
    // hardest (L2/L3-fit was 100% TP, L1-only 24.8% TP) and
    // riskScore is computed from intel verdict + confidence.
    // Pre-verdict the wire carries only a coarse routing bucket
    // (L1-routable vs L2+-routable); tierBand/difficulty/risk
    // return post-verdict for debrief.
    if (Array.isArray(out.levels)) {
      out.levels = (out.levels as string[]).includes('L1') ? ['L1', 'L2'] : ['L2', 'L3']
    }
    delete out.tierBand
    delete out.difficulty
    delete out.riskScore
  }
  const evIn = out.evidence as Record<string, unknown> | undefined
  if (evIn) {
    const ev = { ...evIn }
    if (ev.corp && typeof ev.corp === 'object') {
      const corp = { ...(ev.corp as Record<string, unknown>) }
      if (Array.isArray(corp.changes)) {
        corp.changes = corp.changes.map((ch) => {
          const c: Record<string, unknown> = { ...(ch as Record<string, unknown>), covers: undefined }
          if (!classified && typeof c.note === 'string') c.note = 'Verify this record\'s scope, window, host and approver in the change system — coverage is yours to establish.'
          return c
        })
      }
      if (!classified && corp.hr && typeof corp.hr === 'object') {
        const hr = { ...(corp.hr as Record<string, unknown>) }
        if (typeof hr.travelNote === 'string') {
          hr.travelNote = hr.travelNote
            .replace(/NO approved travel/gi, 'no travel entry')
            .replace(/approved travel:/gi, 'travel record:')
            .replace(/— filed and approved/gi, '— filed')
        }
        corp.hr = hr
      }
      if (!classified && Array.isArray(corp.priors)) {
        corp.priors = corp.priors.map((pr) => {
          const p = { ...(pr as Record<string, unknown>) }
          for (const k of ['sameEntity', 'outcome', 'what'] as const) {
            if (typeof p[k] === 'string') p[k] = neutralisePriorText(p[k] as string)
          }
          return p
        })
      }
      ev.corp = corp
    }
    if (!classified) {
      if (Array.isArray(ev.logs)) {
        ev.logs = ev.logs.map((l) => {
          if (l && typeof l === 'object' && typeof (l as Record<string, unknown>).text === 'string') {
            return { ...(l as Record<string, unknown>), text: scrubTicketVerdictLog(scrubRawLogSpoilersShared(String((l as Record<string, unknown>).text))) }
          }
          return l
        })
      }
      if (Array.isArray(ev.attackTimeline)) {
        ev.attackTimeline = ev.attackTimeline.map((step) => {
          const st = { ...(step as Record<string, unknown>) }
          if (typeof st.actor === 'string' && /\b(attacker|insider|adversary|threat actor)\b/i.test(st.actor)) {
            st.actor = 'unattributed'
          }
          return st
        })
      }
      if (ev.network && typeof ev.network === 'object') {
        const net = { ...(ev.network as Record<string, unknown>) }
        if (Array.isArray(net.connections)) net.connections = net.connections.map((c) => ({ ...(c as Record<string, unknown>), verdict: undefined }))
        if (Array.isArray(net.dns)) net.dns = net.dns.map((d) => ({ ...(d as Record<string, unknown>), verdict: undefined }))
        ev.network = net
      }
      if (ev.email && typeof ev.email === 'object') {
        const em = { ...(ev.email as Record<string, unknown>) }
        if (Array.isArray(em.urls)) em.urls = em.urls.map((u) => ({ ...(u as Record<string, unknown>), verdict: undefined }))
        if (Array.isArray(em.attachments)) em.attachments = em.attachments.map((at) => ({ ...(at as Record<string, unknown>), sandboxVerdict: undefined }))
        ev.email = em
      }
      if (ev.endpoint && typeof ev.endpoint === 'object') {
        const ep = { ...(ev.endpoint as Record<string, unknown>) }
        delete ep.sandboxVerdict
        if (Array.isArray(ep.files)) ep.files = ep.files.map((f) => ({ ...(f as Record<string, unknown>), verdict: undefined }))
        if (Array.isArray(ep.registry)) ep.registry = ep.registry.map((r) => ({ ...(r as Record<string, unknown>), verdict: undefined }))
        ev.endpoint = ep
      }
      if (ev.cloud && typeof ev.cloud === 'object') {
        const cl = { ...(ev.cloud as Record<string, unknown>) }
        if (Array.isArray(cl.apiCalls)) cl.apiCalls = cl.apiCalls.map((c) => ({ ...(c as Record<string, unknown>), verdict: undefined }))
        ev.cloud = cl
      }
      if (ev.identity && typeof ev.identity === 'object') {
        const id = { ...(ev.identity as Record<string, unknown>) }
        if (Array.isArray(id.oauthGrants)) id.oauthGrants = id.oauthGrants.map((g) => ({ ...(g as Record<string, unknown>), verdict: undefined }))
        ev.identity = id
      }
      if (ev.file && typeof ev.file === 'object') {
        const fl = { ...(ev.file as Record<string, unknown>) }
        delete fl.verdict
        ev.file = fl
      }
    }
    out.evidence = ev
  }
  if (!classified) {
    delete out.detectionConfidence
    if (out.enrichment && typeof out.enrichment === 'object') {
      const en = { ...(out.enrichment as Record<string, unknown>) }
      delete en.detectionConfidence
      if (Array.isArray(en.intelHits)) {
        // Wave-10: strip feed source names + sighting dates too —
        // source identity and first/last-seen windows predicted
        // the verdict class after verdict fields were removed.
        en.intelHits = en.intelHits.map((h) => ({
          ...(h as Record<string, unknown>),
          source: 'External feed',
          verdict: undefined,
          confidence: undefined,
          feedConfidence: undefined,
          firstSeen: undefined,
          lastSeen: undefined,
          stixType: undefined,
        }))
      }
      // Passive-DNS shape leaked (clean = empty, flagged =
      // staging+parked neighbours): withhold the whole block
      // pre-verdict; the analyst searches the indicator instead.
      delete en.passiveDns
      delete en.intelProvider
      out.enrichment = en
    }
    if (out.packet && typeof out.packet === 'object') {
      const pk = { ...(out.packet as Record<string, unknown>) }
      if (Array.isArray(pk.pivots)) {
        pk.pivots = pk.pivots.map((pv) => {
          const p = { ...(pv as Record<string, unknown>) }
          if (typeof p.log === 'string') p.log = scrubTicketVerdictLog(scrubRawLogSpoilersShared(p.log))
          return p
        })
      }
      // Deep upgrade: packet prose must not re-introduce what redactAlert
      // stripped — intel verdicts, change-ticket coverage, template actions.
      if (Array.isArray(pk.enrichment)) {
        pk.enrichment = pk.enrichment.map((e) => typeof e === 'string'
          ? e.replace(INTEL_SOURCE_NAMES, 'External feed')
            .replace(/:\s*(malicious|clean|benign|suspicious|phishing)\b[^)]*(\)|$)/gi, ': verdict hidden until you classify — search the indicator yourself')
          : e)
      }
      if (pk.baseline && typeof pk.baseline === 'object') {
        const bl = { ...(pk.baseline as Record<string, unknown>) }
        if (typeof bl.changeCheck === 'string') bl.changeCheck = 'Search change records for this host, account and time window — does an approved ticket cover this activity? Record the ticket ID you find, or that none covers it.'
        delete bl.changeTicket
        pk.baseline = bl
      }
      // falsification ships as a STRING (packet.ts) — the old scrubber
      // only handled arrays, so its covers/does-not-cover branch leaked
      // the verdict. Replace with a branch-free prompt pre-verdict.
      if (typeof pk.falsification === 'string' || Array.isArray(pk.falsification)) {
        pk.falsification = 'State what evidence would disprove your current read, then check it: change-record coverage for this exact host/account/window, and whether the 30-day baseline already shows this pattern at this volume.'
      }
      if (pk.tierActions && typeof pk.tierActions === 'object') {
        const ta = { ...(pk.tierActions as Record<string, unknown>) }
        for (const k of Object.keys(ta)) {
          if (Array.isArray(ta[k])) ta[k] = (ta[k] as unknown[]).filter((x) => !(typeof x === 'string' && /proportionate first step/i.test(x)))
        }
        pk.tierActions = ta
      }
      out.packet = pk
    }
  }
  return out as T
}

/** Strip the always-hidden grading keys, then apply the visibility policy
 *  to the controlled material. Returns a NEW object; the input is untouched. */
/** Guide OFF (solo/certification/global-off): zero help on the wire —
 *  no triageGuide/why/actions, no packet tier actions/falsification/
 *  tension, no response plan or attack timeline. Used by the local
 *  engine socket per-connection (REST redactAlert already strips
 *  guide/why/actions pre-verdict for every mode). */
export function stripGuideMaterial<T extends Record<string, unknown>>(out: T): T {
  const mut = out as Record<string, unknown>
  delete mut.triageGuide
  delete mut.why
  mut.actions = []
  if (mut.packet && typeof mut.packet === 'object') {
    const pk = { ...(mut.packet as Record<string, unknown>) }
    delete pk.tierActions
    delete pk.falsification
    delete pk.tension
    mut.packet = pk
  }
  if (mut.evidence && typeof mut.evidence === 'object') {
    const ev = { ...(mut.evidence as Record<string, unknown>) }
    delete ev.response
    delete ev.attackTimeline
    mut.evidence = ev
  }
  return out
}

export function toPublicAlert(a: EngineAlert, policy?: VisibilityPolicy, opts?: { guideOff?: boolean }): PublicAlert {
  const p = policy ?? visibilityPolicy('training')
  const { groundTruth: _g, templateKey: _t, variantKey: _vk, variantTell: _vt, eventKind: _ek, ...rest } = a
  const scrubbed = scrubPreVerdictAlert(rest as unknown as Record<string, unknown>, false)
  // mutate through a record view: several EngineAlert fields are required,
  // so `delete` is not expressible on the PublicAlert type directly
  const out = scrubbed as unknown as PublicAlert
  const mut = out as unknown as Record<string, unknown>
  if (!p.showGuidance || opts?.guideOff) stripGuideMaterial(mut)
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
    variantKey: a.variantKey,
  }
}

export function isoMinus(iso: string, sec: number): string {
  return new Date(new Date(iso).getTime() - sec * 1000).toISOString()
}

// ---------- realistic address pools (strictly RFC 5737 documentation ranges) ----------
export const INTERNAL_IPS = [
  '10.0.1.15', '10.0.1.22', '10.0.1.48', '10.0.1.87', '10.0.2.10', '10.0.2.55',
  '10.0.2.114', '10.0.3.100', '10.0.3.142', '10.0.4.19', '10.0.4.63', '10.10.1.12',
  '10.10.2.34', '10.10.5.78', '10.20.1.10', '10.20.2.21', '10.20.4.5', '10.20.8.13',
  '10.30.2.4', '10.30.3.12', '10.40.1.11', '10.40.1.12', '10.50.1.44', '10.50.2.88',
  '192.168.1.10', '192.168.1.50', '192.168.2.25', '192.168.10.14', '172.16.0.10', '172.16.0.55',
] as const

export const EXTERNAL_IPS = [
  '203.0.113.45', '198.51.100.22', '192.0.2.34', '203.0.113.99', '198.51.100.17',
  '192.0.2.66', '203.0.113.15', '198.51.100.91', '192.0.2.201', '203.0.113.103',
  '203.0.113.88', '192.0.2.77', '198.51.100.201', '203.0.113.54', '192.0.2.107',
  '203.0.113.12', '203.0.113.28', '203.0.113.67', '203.0.113.118', '203.0.113.144',
  '203.0.113.176', '203.0.113.209', '198.51.100.8', '198.51.100.41', '198.51.100.63',
  '198.51.100.119', '198.51.100.148', '198.51.100.174', '198.51.100.233', '192.0.2.19',
  '192.0.2.52', '192.0.2.89', '192.0.2.131', '192.0.2.164', '192.0.2.188', '192.0.2.240',
] as const

export const HOSTNAMES = [
  'prod-web-01', 'prod-web-02', 'db-server-01', 'db-server-02', 'mail-gateway',
  'dc-01', 'dc-02', 'vpn-gateway', 'file-server-01', 'app-server-03',
  'bastion-host', 'monitoring-01', 'ci-runner-02', 'k8s-node-05', 'api-gateway-01',
  'ai-inference-01', 'k8s-api-01', 'idp-proxy-01', 'backup-vault-01', 'siem-hf-02',
  'pay-switch-01', 'ot-hmi-02', 'branch-fw-02', 'proxy-01', 'hr-wks-12', 'fin-wks-04',
  'sales-wks-21', 'eng-wks-08', 'mkt-wks-15', 'sec-wks-03', 'ops-mbp-19', 'dev-mbp-42',
  'treasury-wks-07', 'ap-wks-11', 'exec-mbp-02', 'helpdesk-wks-09',
] as const

export const WORKSTATIONS = [
  'hr-wks-12', 'fin-wks-04', 'sales-wks-21', 'eng-wks-08', 'mkt-wks-15',
  'sec-wks-03', 'ops-mbp-19', 'dev-mbp-42', 'treasury-wks-07', 'ap-wks-11',
  'exec-mbp-02', 'helpdesk-wks-09', 'legal-wks-05', 'proc-wks-14', 'data-lnx-06',
  'qa-wks-18', 'soc-wks-01', 'branch-teller-04', 'branch-teller-11', 'ux-mbp-27',
  'support-wks-31', 'payroll-wks-02', 'audit-wks-06', 'cloud-mbp-16',
] as const

export const USERNAMES = [
  'admin', 'jsmith', 'mrodriguez', 'svc_backup', 'deploy', 'root', 'awilson',
  'svc_ldap', 'operator', 'svc_monitor', 'kchen', 'svc_cicd', 'npatel', 'rwong',
  'psharma', 'ekowalski', 'dnguyen', 'hbennett', 'alopez', 'tsato', 'mgarcia',
  'cokafor', 'vdesai', 'ljohnson', 'bkim', 'sfischer', 'rfernandez', 'jbrooks',
  'svc_siem', 'svc_payroll', 'svc_idp_sync', 'svc_mcp_gw', 'svc_deploy_ro', 'svc_scan',
] as const

export const MALICIOUS_DOMAINS = [
  'secure-bank-login.com', 'micros0ft-update.net', 'amaz0n-secure.org',
  'g00gle-analytics.xyz', 'sharep0int-docs.com', 'dropbox-secure.net',
  'cdn-metrics-js.top', 'teamviewer-support.info', 'sharepoint-docsync.com',
  'okta-verify-sso.xyz', 'login-m365-portal.top', 'd0cusign-envelope.net',
  'payroll-direct-update.info', 'cloudflare-human-check.click', 'teams-call-join.org',
  'github-actions-cache.top', 'invoices-remittance.biz', 'corp-vpn-renew.net',
  'adp-benefits-confirm.info', 'api-telemetry-sync.xyz', 'sso-device-code.live',
  'pdf-viewer-cdn.top', 'helpdesk-session-id.net', 'ai-copilot-plugin.click',
] as const

/** Fictional corporate/vendor/SaaS domains for benign (BTP/FP) templates
 *  so non-malicious alerts never embed phishing/typosquat domains. */
export const BENIGN_DOMAINS = [
  'northstar-logistics.example', 'arrow-freight.example', 'meridian-payroll.example',
  'vendor-portal.example', 'status.cloudops.example', 'updates.corp-saas.example',
  'releases.buildkit.example', 'docs.partner-hub.example', 'billing.acme-supply.example',
  'cdn.internal-assets.example', 'telemetry.monitoring.example', 'auth.corp-sso.example',
  'digest.techweekly.example', 'esign.contractflow.example', 'reports.dmarc-agg.example',
  'portal.supplier-onboarding.example', 'api.partner-sync.example', 'helpdesk.corp-it.example',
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
// v109: ISO date helper — N days ago as YYYY-MM-DD (sighting windows).
export function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)
}
// v109: standard TI shape — every hit carries its STIX observable type, a
// numeric feed confidence and (for real sightings) a first/last-seen window
// in ISO dates. Clean "no hits" rows carry NO window and confidence 0 —
// that's what "clean" means: nothing ever sighted, nothing to state.
export const INTEL_HITS: Record<string, IntelHit[]> = {
  malicious: [
    { source: 'AlienVault OTX', verdict: 'malicious', confidence: 'High', type: 'ip-addr', feedConfidence: 92, firstSeen: isoDaysAgo(41), lastSeen: isoDaysAgo(1), stixType: 'indicator' },
    { source: 'AbuseIPDB', verdict: 'abuse reported (score 92/100)', confidence: 'High', type: 'ip-addr', feedConfidence: 92, firstSeen: isoDaysAgo(38), lastSeen: isoDaysAgo(2), stixType: 'indicator' },
  ],
  c2: [
    { source: 'EmergingThreats', verdict: 'known C2 infrastructure', confidence: 'High', type: 'ip-addr', feedConfidence: 95, firstSeen: isoDaysAgo(60), lastSeen: isoDaysAgo(1), stixType: 'indicator' },
    { source: 'AlienVault OTX', verdict: 'Cobalt Strike team-server', confidence: 'High', type: 'ip-addr', feedConfidence: 90, firstSeen: isoDaysAgo(55), lastSeen: isoDaysAgo(3), stixType: 'indicator' },
  ],
  phishing: [
    { source: 'PhishTank', verdict: 'active phishing campaign', confidence: 'High', type: 'url', feedConfidence: 96, firstSeen: isoDaysAgo(12), lastSeen: isoDaysAgo(1), stixType: 'indicator' },
    { source: 'OpenPhish', verdict: 'credential harvesting page', confidence: 'High', type: 'url', feedConfidence: 94, firstSeen: isoDaysAgo(10), lastSeen: isoDaysAgo(2), stixType: 'indicator' },
  ],
  scanner: [
    { source: 'CINS Army', verdict: 'mass scanner', confidence: 'Medium', type: 'ip-addr', feedConfidence: 70, firstSeen: isoDaysAgo(90), lastSeen: isoDaysAgo(5), stixType: 'indicator' },
    { source: 'GreyNoise', verdict: 'benign scanner, mass-scale', confidence: 'Medium', type: 'ip-addr', feedConfidence: 65, firstSeen: isoDaysAgo(85), lastSeen: isoDaysAgo(7), stixType: 'indicator' },
  ],
  tor: [
    { source: 'Dan.me.uk Tor list', verdict: 'Tor exit node', confidence: 'High', type: 'ip-addr', feedConfidence: 88, firstSeen: isoDaysAgo(120), lastSeen: isoDaysAgo(1), stixType: 'indicator' },
  ],
  clean: [
    { source: 'AlienVault OTX', verdict: 'no hits', confidence: 'N/A', type: 'ip-addr', feedConfidence: 0, stixType: null },
    { source: 'AbuseIPDB', verdict: 'clean (score 0/100)', confidence: 'N/A', type: 'ip-addr', feedConfidence: 0, stixType: null },
  ],
}

// ---------- alert id generator ----------
// v67 restart-collision fix: the sequence used to restart at 0 in every
// process, so a same-day engine restart re-minted ids the platform had
// already ingested — and the idempotent ingest then silently dropped the
// NEW alerts as duplicates. A per-process random base spreads each boot
// across the day's 4-digit sequence space; within one process uniqueness
// is unchanged (the counter still strictly increases). Deliberately NOT
// drawn from the seeded stream: ids must differ across replays of the
// same session seed (that replay was exactly the collision case).
let alertSeq = Math.floor(Math.random() * 10_000)
export function makeAlertId(): string {
  alertSeq += 1
  const d = new Date()
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `ALR-${ymd}-${String(alertSeq).padStart(4, '0')}`
}

// overrides let templates keep the event-provided geo consistent with enrichment
// (data-quality rule: never contradict the raw log's own GeoIP field)
// v109: the enrichment now carries the INDICATOR itself (IP for network
// kinds, a malicious domain for phishing), its registrar, and passive-DNS
// neighbors — the standard TI panel fields. Overrides can pin all three.
export function enrichmentFor(
  kind: keyof typeof INTEL_HITS,
  overrides?: { srcGeo?: string; srcASN?: string; whoisAge?: string; indicator?: string; indicatorType?: Enrichment['indicatorType'] },
): Enrichment {
  const isPhish = kind === 'phishing'
  const indicator = overrides?.indicator ?? (isPhish ? pick(MALICIOUS_DOMAINS) : pick(EXTERNAL_IPS))
  const indicatorType = overrides?.indicatorType ?? (isPhish ? 'domain-name' : 'ipv4-addr')
  const registrar = pick(['NameCheap Inc.', 'GoDaddy LLC', 'Porkbun LLC', 'Gandi SAS', 'Alibaba Cloud'])
  // passive DNS: the staging domain resolved most recently; unrelated parked
  // domains are older (the sighting windows tell the story)
  const staging = { domain: indicator, firstSeen: isoDaysAgo(isPhish ? 10 : 20), lastSeen: isoDaysAgo(1), verdict: 'related staging' as const }
  const parked = (n: number): PassiveDnsHit[] => Array.from({ length: n }, () => ({
    domain: `parked-${hex(6)}.example`, firstSeen: isoDaysAgo(rr(200, 400)), lastSeen: isoDaysAgo(rr(100, 190)), verdict: 'parked' as const,
  }))
  const unrelated = (n: number): PassiveDnsHit[] => Array.from({ length: n }, () => ({
    domain: `unrelated-${hex(6)}.net`, firstSeen: isoDaysAgo(rr(150, 300)), lastSeen: isoDaysAgo(rr(90, 140)), verdict: 'unrelated' as const,
  }))
  const passiveDns: PassiveDnsHit[] = kind === 'clean' ? [] : [staging, ...unrelated(1), ...parked(2)]
  return {
    srcGeo: overrides?.srcGeo ?? pick(GEO_LOCATIONS),
    srcASN: overrides?.srcASN ?? pick(ASNS),
    intelHits: INTEL_HITS[kind],
    whoisAge: overrides?.whoisAge ?? `${rr(2, 90)} days`,
    indicator,
    indicatorType,
    registrar,
    passiveDns,
  }
}

// ============================================================
// v111 — the TI benchmark layer: aggregate risk score, verdict-
// mapped response playbook, and IoC handoff (copy text + export).
// ============================================================

export interface TiRiskResult {
  score: number         // 0–100
  band: 'clean' | 'suspicious' | 'malicious'
  driver: string        // which feed drove the score (or 'no feed hits')
}

/** Aggregate TI risk: the WORST feed drives, corroboration (a second
 *  agreeing feed within 5 points) adds +5, clean stays 0. Legacy hits
 *  without numeric confidence fall back to their label (High=85,
 *  Medium=60, Low=35). Benign scanner verdicts cap at 'suspicious'. */
export function tiRiskScore(en: Pick<Enrichment, 'intelHits' | 'ipReputation' | 'domainReputation'>): TiRiskResult {
  const labelNum = (c: string) => /high/i.test(c) ? 85 : /medium/i.test(c) ? 60 : /low/i.test(c) ? 35 : 0
  const hits = en.intelHits.filter((h) => h.verdict !== 'no hits' && !/clean/i.test(h.verdict))
  if (!hits.length) return { score: 0, band: 'clean', driver: 'no feed hits' }
  const scored = hits.map((h) => ({ h, n: h.feedConfidence ?? labelNum(h.confidence) }))
  scored.sort((a, b) => b.n - a.n)
  const top = scored[0]!
  let score = top.n
  const agreeing = scored.slice(1).filter((x) => top.n - x.n <= 5)
  if (agreeing.length) score = Math.min(100, score + 5)
  const benignOnly = hits.every((h) => /benign|scanner|mass-scale/i.test(h.verdict))
  const band: TiRiskResult['band'] = benignOnly || score < 70 ? (score >= 40 ? 'suspicious' : 'clean') : 'malicious'
  if (benignOnly) score = Math.min(score, 65)
  return { score, band, driver: top.h.source }
}

export interface ResponsePlaybook {
  title: string
  steps: string[]
  handoff: string
}

/** Verdict-mapped response playbook — every FLAGGED kind maps to one;
 *  clean indicators map to null (no response theater). */
export function responsePlaybook(en: Enrichment): ResponsePlaybook | null {
  const risk = tiRiskScore(en)
  if (risk.band === 'clean') return null
  const ind = en.indicator ?? 'the indicator'
  const byVerdict = (re: RegExp) => en.intelHits.some((h) => re.test(h.verdict))
  let title: string
  let steps: string[]
  if (byVerdict(/phishing|credential harvesting/i)) {
    title = 'Phishing infrastructure response'
    steps = [
      `Block the domain ${ind} at the DNS/filter layer and purge matching mail`,
      'Hunt mail logs for recipients of the lure and reset any credentials entered',
      'Add the URL pattern to the web-filter blocklist and monitor for variants',
    ]
  } else if (byVerdict(/C2|team-server/i)) {
    title = 'C2 infrastructure response'
    steps = [
      `Block ${ind} at the egress firewall and sinkhole the domain where possible`,
      'Hunt endpoint telemetry for beacons to this indicator (regular-interval flows)',
      'Isolate any host with confirmed callbacks; collect volatile memory before rebuild',
    ]
  } else if (byVerdict(/Tor/i)) {
    title = 'Tor exit node exposure response'
    steps = [
      `Identify internal hosts talking to ${ind} (the Tor exit) and check business justification`,
      'If unjustified, review the client software and block Tor protocol at the proxy',
      'Watch for follow-on exfil channels — Tor use is often the delivery, not the goal',
    ]
  } else if (byVerdict(/scanner|mass-scale/i)) {
    title = 'Exposure reduction (internet-facing scanning)'
    steps = [
      `Rate-limit or block ${ind} at the edge — the scan itself is usually benign reconnaissance`,
      'Confirm the scanned services are patched and intentionally exposed',
      'Log the source in the watchlist; escalate only on successful auth events',
    ]
  } else {
    title = 'Malicious indicator response'
    steps = [
      `Block ${ind} at every control point that can enforce (firewall, proxy, EDR)`,
      'Hunt retroactively for the indicator across the retention window',
      'Preserve the sighting context and feed the indicator to the detection backlog',
    ]
  }
  return { title, steps, handoff: `Indicator ${ind} — TI risk ${risk.score}/100 (${risk.band}), driven by ${risk.driver}. Hand to detection engineering with the sighting windows; block first, tune after.` }
}

/** IoC handoff — plain-text copy block (analyst clipboard). */
export function buildIocCopyText(en: Enrichment): string {
  const risk = tiRiskScore(en)
  const lines: string[] = [
    `IoC: ${en.indicator ?? 'unknown'}`,
    `Type: ${en.indicatorType ?? '—'} · Registrar: ${en.registrar ?? '—'} (whois age ${en.whoisAge})`,
    `TI risk: ${risk.score}/100 (${risk.band}) — ${risk.driver}`,
    'Feeds:',
    ...en.intelHits.map((h) => `  · ${h.source}: ${h.verdict}${h.lastSeen ? ` (last seen ${h.lastSeen})` : ''}`),
  ]
  if (en.passiveDns?.length) {
    lines.push('Passive DNS (same IP):')
    for (const p of en.passiveDns) lines.push(`  · ${p.domain} [${p.verdict}] first ${p.firstSeen} · last ${p.lastSeen}`)
  }
  return lines.join('\n')
}

/** IoC handoff — serializable export payload (JSON, versioned). */
export function buildIocExport(en: Enrichment): Record<string, unknown> {
  const risk = tiRiskScore(en)
  return {
    exportedAt: new Date().toISOString(),
    indicator: en.indicator,
    indicatorType: en.indicatorType,
    registrar: en.registrar ?? null,
    whoisAge: en.whoisAge,
    risk,
    feeds: en.intelHits.map((h) => ({ source: h.source, verdict: h.verdict, confidence: h.confidence, stixType: h.stixType ?? null })),
    whois: { registrar: en.registrar ?? null, ageDays: en.whoisAge },
    passiveDns: en.passiveDns ?? [],
  }
}

// Utility to build a raw log timestamp
export function logTs(offsetSec = 0): string {
  const safeOffset = Number.isFinite(offsetSec) ? Math.max(0, offsetSec) : 0
  const d = new Date(Date.now() - safeOffset * 1000)
  return d.toISOString().replace('T', ' ').substring(0, 19)
}
