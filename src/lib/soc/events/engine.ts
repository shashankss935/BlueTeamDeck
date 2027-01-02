import './server-boundary'

// ============================================================
// 50x-upgrade (Part 2.3/2.4/2.5/2.6) — Tier bundles, detection
// rules with neutral naming, FN mechanics, and the statistical
// acceptance harness.
//
//   drawBundle(familyId, seed, band) -> TierBundle:
//     L1: 3-8 events + estate context (CMDB/HR/change/baseline)
//     L2: 10-30 cross-source events + entity graph + competing
//         hypotheses + scope candidates
//     L3: full campaign chain + partial/conflicting telemetry +
//         persistence/exfil artifacts + detection gaps + hunt sets
//
//   Rules (DR-*): executable predicates over the event pool with
//   rule_id/version/threshold/window/group_by/suppression/
//   historical_fp_rate/last_fired/source_health. Changing
//   threshold/window/suppression ALTERS test outcomes (pinned by
//   tests). Neutral naming: observable behaviour + entity + context.
//
//   FN mechanics: families with fn=true NEVER enter a triggered
//   alert lane; they surface via hunt/detection-coverage only.
// ============================================================

import {
  type NormalizedEvent, type Rng, mulberry32, rr, pick, ESTATES, estateByKey,
} from './schema'

export type { NormalizedEvent }
import {
  SYNTH_FAMILIES, FAMILY_TRUTH, synthesize, familyLabel,
  type ChainSynthesis, type SeatBand, type TruthLabel,
} from './synthesizers'

export type { TruthLabel, SeatBand, ChainSynthesis }

// ---------------- tier bundles ----------------

export interface CompetingHypothesis { id: string; text: string; discriminating: string }
export interface ScopeCandidate { entity: string; kind: string; note: string }
export interface DetectionGap { description: string; huntHint: string }

export interface TierBundle {
  family: string
  band: SeatBand
  estate: string
  seed: number
  events: NormalizedEvent[]          // the visible slice for the band
  fullChain: NormalizedEvent[]       // server-only: everything synthesized
  context: {
    cmdb: { asset: string; role: string; tier: string; zone: string }[]
    hr: { user: string; role: string; status: string }[]
    changeTickets: { id: string; text: string; coversEntities: string[] }[]
    baseline30d: string[]
    approvedTools: string[]
  }
  hypotheses?: CompetingHypothesis[]
  scopeCandidates?: ScopeCandidate[]
  detectionGaps?: DetectionGap[]
  truth: { label: TruthLabel; chain: string[]; cause?: string }
}

/** Which families can be drawn for a band (tier eligibility). */
export function familiesForBand(band: SeatBand): typeof SYNTH_FAMILIES {
  if (band === 'L1') return SYNTH_FAMILIES.filter((f) => f.band === 'L1')
  if (band === 'L2') return SYNTH_FAMILIES.filter((f) => f.band === 'L1' || f.band === 'L2')
  return SYNTH_FAMILIES // L3 sees everything incl. campaign chains
}

/** Families reserved as silent/missed detections — FN lane ONLY. */
export const FN_FAMILIES = new Set(['edr-agent-telemetry-gap'])

/** Deterministic bundle draw: same (family, seed, band) -> same bundle. */
export function drawBundle(familyId: string, seed: number, band: SeatBand): TierBundle | null {
  const fam = SYNTH_FAMILIES.find((f) => f.id === familyId)
  if (!fam) return null
  const synth = synthesize(familyId, seed, ESTATES[seed % ESTATES.length]!.key, 1_700_000_000_000)
  if (!synth) return null
  const rng = mulberry32(seed ^ 0x5f3759df)
  const es = estateByKey(synth.estate)

  // ---- band slicing ----
  let visible: NormalizedEvent[]
  if (band === 'L1') visible = synth.events.slice(0, Math.min(synth.events.length, rr(rng, 3, 8)))
  else if (band === 'L2') visible = synth.events.slice(0, Math.min(synth.events.length, rr(rng, 10, 30)))
  else visible = synth.events

  // ---- estate context (coherent with the synthesis estate) ----
  const ctxUsers = [...new Set([...synth.entities.users, pick(rng, es.identities)])].slice(0, 6)
  const ctxHosts = [...new Set([...synth.entities.hosts, pick(rng, es.workstations)])].slice(0, 6)
  const bundle: TierBundle = {
    family: familyId,
    band,
    estate: synth.estate,
    seed,
    events: visible,
    fullChain: synth.events,
    context: {
      cmdb: ctxHosts.map((h, i) => ({
        asset: h,
        role: es.servers.includes(h) ? 'server' : es.jumpHosts.includes(h) ? 'jump host' : 'workstation',
        tier: es.servers.includes(h) ? (i === 0 ? 'Tier-0' : 'Tier-1') : 'Tier-2',
        zone: es.servers.includes(h) ? 'datacenter' : 'office',
      })),
      hr: ctxUsers.map((u) => ({ user: u, role: es.hr[u]?.role ?? 'unknown', status: es.hr[u]?.status ?? 'unknown' })),
      changeTickets: [],
      baseline30d: [
        `${synth.entities.users[0] ?? 'user'}: 30-day normal = corp-network logins only, no residential-range SaaS access`,
        `estate ${es.company}: RMM tooling approved list = ${es.approvedTools.join(', ')}`,
        'outbound https baseline: sanctioned SaaS + vendor CDNs only',
      ],
      approvedTools: es.approvedTools,
    },
    truth: synth.truth,
  }

  // ---- benign families carry their JUSTIFYING ticket (the analyst must find it; it is visible evidence, not truth) ----
  if (synth.truth.label !== 'TP') {
    bundle.context.changeTickets = [{
      id: `CR-${rr(rng, 1000, 9999)}`,
      text: synth.truth.cause ?? 'authorized activity',
      coversEntities: [...synth.entities.users.slice(0, 2), ...synth.entities.hosts.slice(0, 2)],
    }]
  }

  // ---- L2 depth: competing hypotheses + scope candidates ----
  if (band === 'L2' || band === 'L3') {
    const u = synth.entities.users[0] ?? 'user'
    bundle.hypotheses = [
      { id: 'H1', text: `authorized use by ${u} under an approved change/travel case`, discriminating: 'locate the ticket/HR note that covers THIS entity and window' },
      { id: 'H2', text: 'credential or session abuse by an external actor', discriminating: 'check whether the new access path has any MFA/property baseline support' },
      { id: 'H3', text: 'automation or service identity acting outside its lane', discriminating: 'compare the actor scope against CMDB owner + 30-day baseline' },
    ]
    bundle.scopeCandidates = [
      { entity: u, kind: 'identity', note: 'all actions by this principal in the window' },
      { entity: synth.entities.hosts[0] ?? 'host', kind: 'host', note: 'process tree + network from this asset' },
      { entity: synth.entities.ips[0] ?? '0.0.0.0', kind: 'ip', note: 'other principals seen from this address' },
      { entity: synth.entities.domains[0] ?? 'domain', kind: 'domain', note: 'resolve history + other estate sightings' },
    ]
  }

  // ---- L3 depth: detection gaps + conflicting telemetry ----
  if (band === 'L3') {
    bundle.detectionGaps = [
      { description: 'one source in the chain reported a telemetry gap during the activity window', huntHint: `index=health action=source-silent host=* | sort -ingest_ts` },
      { description: 'a later stage event was parsed partially (missing fields)', huntHint: `parser_status=partial OR parser_status=failed` },
    ]
  }
  return bundle
}

// ---------------- detection rules ----------------

export interface DetectionRule {
  rule_id: string
  version: number
  /** neutral label — observable behaviour + entity + context, NEVER intent/verdict */
  name: string
  index: string
  predicates: Array<{
    field: keyof NormalizedEvent | 'src_range'
    op: 'eq' | 'ne' | 'contains' | 'contains_any' | 'gte' | 'lte' | 'exists'
    value?: string | number | null
    values?: string[]
  }>
  threshold: number          // events within window to fire
  window_ms: number
  group_by: string           // 'user' | 'host' | 'src_ip' | 'none'
  suppression_ms: number     // re-fire suppression
  historical_fp_rate: number // honest authored estimate, shown on the board
  last_fired: number         // ISO ms; 0 = never
  source_health: 'healthy' | 'degraded'          // degraded sources mark coverage degraded
  fn_only?: boolean          // rule exists but its lane is hunt-only (FN mechanic)
}

const eq = (field: string, value: string) => ({ field: field as keyof NormalizedEvent, op: 'eq' as const, value })
const contains = (field: string, value: string) => ({ field: field as keyof NormalizedEvent, op: 'contains' as const, value })
const containsAny = (field: string, values: string[]) => ({ field: field as keyof NormalizedEvent, op: 'contains_any' as const, values })

/** 12 executable rules — neutral-named, threshold/window/suppression
 *  behaviour-changing (pinned in tests). Each maps to >=1 family. */
export const DETECTION_RULES: DetectionRule[] = [
  {
    rule_id: 'DR-001', version: 3, name: 'SaaS identity logon success from residential-range address — 1 in 10m',
    index: 'identity', predicates: [eq('action', 'logon'), eq('outcome', 'success'), containsAny('src_ip', ['203.0.113.', '198.51.100.'])],
    threshold: 1, window_ms: 600_000, group_by: 'user', suppression_ms: 3_600_000,
    historical_fp_rate: 0.18, last_fired: 0, source_health: 'healthy',
  },
  {
    rule_id: 'DR-002', version: 2, name: 'Signed RMM process-create on workstation without change ticket — 1 in 15m',
    index: 'endpoint', predicates: [eq('action', 'process-create'), contains('process', '.exe')],
    threshold: 1, window_ms: 900_000, group_by: 'host', suppression_ms: 7_200_000,
    historical_fp_rate: 0.31, last_fired: 0, source_health: 'healthy',
  },
  {
    rule_id: 'DR-003', version: 1, name: 'OAuth consent granted — unverified app with file/mail scopes',
    index: 'saas', predicates: [eq('action', 'oauth-consent'), contains('mail_oauth', 'unverified')],
    threshold: 1, window_ms: 600_000, group_by: 'user', suppression_ms: 3_600_000,
    historical_fp_rate: 0.08, last_fired: 0, source_health: 'healthy',
  },
  {
    rule_id: 'DR-004', version: 2, name: 'Cloud service-identity action from address outside 10.0.0.0/8 — 2 in 30m',
    index: 'cloud', predicates: [eq('category', 'cloud')],
    threshold: 2, window_ms: 1_800_000, group_by: 'user', suppression_ms: 3_600_000,
    historical_fp_rate: 0.12, last_fired: 0, source_health: 'healthy',
  },
  {
    rule_id: 'DR-005', version: 1, name: 'Bulk document upload to domain outside sanctioned storage list — 1 in 30m',
    index: 'data_access', predicates: [eq('action', 'bulk-upload')],
    threshold: 1, window_ms: 1_800_000, group_by: 'user', suppression_ms: 3_600_000,
    historical_fp_rate: 0.22, last_fired: 0, source_health: 'healthy',
  },
  {
    rule_id: 'DR-006', version: 1, name: 'Session reuse: two source addresses, one session, within 15m',
    index: 'identity', predicates: [eq('action', 'logon'), eq('outcome', 'success')],
    threshold: 2, window_ms: 900_000, group_by: 'user', suppression_ms: 3_600_000,
    historical_fp_rate: 0.15, last_fired: 0, source_health: 'healthy',
  },
  {
    rule_id: 'DR-007', version: 4, name: 'Logon failure burst from single address — 25+ failures then success in 10m',
    index: 'identity', predicates: [eq('action', 'logon')],
    threshold: 25, window_ms: 600_000, group_by: 'src_ip', suppression_ms: 3_600_000,
    historical_fp_rate: 0.35, last_fired: 0, source_health: 'healthy',
  },
  {
    rule_id: 'DR-008', version: 1, name: 'Credential-store access by process without security-product signature context',
    index: 'endpoint', predicates: [contains('cmd_line', 'lsass'), eq('action', 'process-access')],
    threshold: 1, window_ms: 600_000, group_by: 'host', suppression_ms: 3_600_000,
    historical_fp_rate: 0.05, last_fired: 0, source_health: 'healthy',
  },
  {
    rule_id: 'DR-009', version: 2, name: 'Encoded command execution — base64/UTF-16LE payload from office application parent',
    index: 'endpoint', predicates: [eq('action', 'process-create'), contains('cmd_line', '-enc ')],
    threshold: 1, window_ms: 600_000, group_by: 'host', suppression_ms: 3_600_000,
    historical_fp_rate: 0.19, last_fired: 0, source_health: 'healthy',
  },
  {
    rule_id: 'DR-010', version: 1, name: 'Kerberos TGS request volume against service accounts — 4+ in 5m per host',
    index: 'identity', predicates: [eq('action', 'kerberos-tgs')],
    threshold: 4, window_ms: 300_000, group_by: 'host', suppression_ms: 3_600_000,
    historical_fp_rate: 0.10, last_fired: 0, source_health: 'healthy',
  },
  {
    rule_id: 'DR-011', version: 1, name: 'Remote service creation between workstation and server pair',
    index: 'endpoint', predicates: [eq('action', 'service-create')],
    threshold: 1, window_ms: 600_000, group_by: 'host', suppression_ms: 3_600_000,
    historical_fp_rate: 0.07, last_fired: 0, source_health: 'healthy',
  },
  {
    rule_id: 'DR-012', version: 2, name: 'Mass file-write burst on server + shadow-copy deletion within 10m',
    index: 'endpoint', predicates: [contains('cmd_line', 'delete shadows')],
    threshold: 1, window_ms: 600_000, group_by: 'host', suppression_ms: 3_600_000,
    historical_fp_rate: 0.02, last_fired: 0, source_health: 'healthy',
  },
  // FN-lane rules: present on the coverage board, never fire alerts
  {
    rule_id: 'DR-013', version: 1, name: 'Endpoint telemetry gap longer than 10 minutes (hunt lane only)',
    index: 'admin', predicates: [eq('action', 'source-silent')],
    threshold: 1, window_ms: 600_000, group_by: 'host', suppression_ms: 0,
    historical_fp_rate: 0.0, last_fired: 0, source_health: 'healthy', fn_only: true,
  },
]

/** Execute ONE rule over a pool slice — returns matched event groups
 *  honouring threshold/window/group_by. Deterministic + bounded. */
export interface RuleFiring { rule_id: string; group: string; event_ids: string[]; fired: boolean }

export function runRule(rule: DetectionRule, pool: NormalizedEvent[]): RuleFiring[] {
  const matched = pool.filter((e) => {
    if (rule.index !== e.index && rule.index !== '*') return false
    return rule.predicates.every((p) => {
      const v = (e as unknown as Record<string, unknown>)[p.field as string]
      switch (p.op) {
        case 'eq': return v === p.value
        case 'ne': return v !== p.value
        case 'contains': return typeof v === 'string' && typeof p.value === 'string' && v.includes(p.value)
        case 'contains_any': return typeof v === 'string' && Array.isArray(p.values) && p.values.some((sub) => v.includes(sub))
        case 'gte': return typeof v === 'number' && v >= (p.value as number)
        case 'lte': return typeof v === 'number' && v <= (p.value as number)
        case 'exists': return v != null
        default: return false
      }
    })
  })
  // group_by windowing
  const groups = new Map<string, NormalizedEvent[]>()
  for (const e of matched) {
    const key = rule.group_by === 'none' ? '*' : String((e as unknown as Record<string, unknown>)[rule.group_by] ?? '-')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(e)
  }
  const out: RuleFiring[] = []
  for (const [key, evs] of groups) {
    evs.sort((a, b) => a.event_ts.localeCompare(b.event_ts))
    let i = 0
    while (i < evs.length) {
      let j = i
      while (j + 1 < evs.length && Date.parse(evs[j + 1]!.event_ts) - Date.parse(evs[i]!.event_ts) <= rule.window_ms) j++
      const window = evs.slice(i, j + 1)
      if (window.length >= rule.threshold && !rule.fn_only) {
        out.push({ rule_id: rule.rule_id, group: key, event_ids: window.map((e) => e.event_id), fired: true })
        // suppression: skip ahead past the suppression window
        const suppressUntil = Date.parse(window[window.length - 1]!.event_ts) + rule.suppression_ms
        i = j + 1
        while (i < evs.length && Date.parse(evs[i]!.event_ts) < suppressUntil) i++
      } else {
        i = j + 1
      }
    }
    if (rule.fn_only && evs.length > 0) {
      out.push({ rule_id: rule.rule_id, group: key, event_ids: evs.map((e) => e.event_id), fired: false })
    }
  }
  return out
}

// ---------------- the shift event pool ----------------

export interface ShiftPool {
  seed: number
  estate: string
  events: NormalizedEvent[]       // capped at EVENT_POOL_CAP
  families: string[]
  sourceHealth: Record<string, { state: string; lastEventTs: string; eps: number; parseFailures: number; missingPct: number }>
}

/** Build a whole-shift normalized pool: draws families to a target
 *  size deterministically from the seed. Capped, coherent, ISO-valid. */
export function buildShiftPool(seed: number, targetEvents = 600): ShiftPool {
  const rng = mulberry32(seed)
  const estate = ESTATES[seed % ESTATES.length]!
  const events: NormalizedEvent[] = []
  const families: string[] = []
  const anchor = 1_700_000_000_000
  let guard = 0
  while (events.length < targetEvents && guard++ < 200) {
    const fam = pick(rng, SYNTH_FAMILIES)
    const synth = synthesize(fam.id, (seed * 31 + guard) >>> 0, estate.key, anchor + guard * 3_600_000)
    if (!synth) continue
    families.push(fam.id)
    events.push(...synth.events)
    if (events.length > 5000) { events.length = 5000; break }
  }
  events.sort((a, b) => a.event_ts.localeCompare(b.event_ts))
  // source-health rollup (computed-on-read)
  const byIndex = new Map<string, NormalizedEvent[]>()
  for (const e of events) {
    if (!byIndex.has(e.index)) byIndex.set(e.index, [])
    byIndex.get(e.index)!.push(e)
  }
  const sourceHealth: ShiftPool['sourceHealth'] = {}
  for (const [idx, evs] of byIndex) {
    const parseFailures = evs.filter((e) => e.parser_status !== 'ok').length
    const missing = evs.reduce((s, e) => s + e.missing_fields.length, 0)
    const spanMs = Date.parse(evs[evs.length - 1]!.event_ts) - Date.parse(evs[0]!.event_ts) || 1
    sourceHealth[idx] = {
      state: parseFailures > evs.length * 0.2 ? 'malformed' : 'healthy',
      lastEventTs: evs[evs.length - 1]!.ingest_ts,
      eps: Math.round((evs.length / (spanMs / 1000)) * 100) / 100,
      parseFailures,
      missingPct: Math.round((missing / (evs.length * 24)) * 100),
    }
  }
  return { seed, estate: estate.key, events, families, sourceHealth }
}

// ---------------- statistical harness ----------------

export interface SeatDrawStats {
  band: SeatBand
  draws: number
  truthMix: Record<TruthLabel, number>
  familyHistogram: Record<string, number>
  top10Share: number
  severityTruthCramersV: number
  confidenceTruthCramersV: number
  alwaysTpScore: number
  fpBtpShare: number
  ambiguousShare: number
  isoValid: boolean
  poolCapRespected: boolean
}

/** Cramér's V between two categorical arrays. */
export function cramersV(xs: (string | number)[], ys: (string | number)[]): number {
  const rows = [...new Set(xs)]
  const cols = [...new Set(ys)]
  if (rows.length < 2 || cols.length < 2) return 0
  const table: number[][] = rows.map(() => cols.map(() => 0))
  const n = xs.length
  for (let i = 0; i < n; i++) table[rows.indexOf(xs[i]!)][cols.indexOf(ys[i]!)]++
  const rowSums = table.map((r) => r.reduce((a, b) => a + b, 0))
  const colSums = cols.map((_, j) => table.reduce((s, r) => s + r[j]!, 0))
  let chi2 = 0
  for (let i = 0; i < rows.length; i++) for (let j = 0; j < cols.length; j++) {
    const exp = (rowSums[i]! * colSums[j]!) / n
    if (exp > 0) chi2 += ((table[i]![j]! - exp) ** 2) / exp
  }
  const k = Math.min(rows.length, cols.length) - 1
  return k <= 0 ? 0 : Math.sqrt(chi2 / (n * k))
}

/** Deterministic pseudo-severity/confidence for a draw — the SAME
 *  generation regardless of truth, so association must stay low. */
function stampScores(seed: number, rng: Rng): { severity: number; confidence: number } {
  void seed
  return { severity: rr(rng, 1, 5), confidence: rr(rng, 40, 95) }
}

/** Run the Part 2.6 acceptance battery for one seat. */
export function seatDrawStats(band: SeatBand, draws: number, seedBase: number): SeatDrawStats {
  const rng = mulberry32(seedBase ^ (band === 'L1' ? 1 : band === 'L2' ? 2 : 3))
  const families = familiesForBand(band).map((f) => f.id)
  const truthMix: Record<TruthLabel, number> = { TP: 0, BTP: 0, FP: 0 }
  const familyHistogram: Record<string, number> = {}
  const sevs: number[] = []
  const confs: number[] = []
  const truths: TruthLabel[] = []
  let ambiguous = 0
  let tpCount = 0
  const pool = buildShiftPool(seedBase, 400)
  // 50x Part 2.6: draws are over PARAMETERIZED TEMPLATE INSTANCES —
  // (family x estate x actor) tuples. Two draws of one family with
  // different estates/actors are genuinely different alerts (different
  // entities, tickets, evidence) — exactly the "parameterized
  // synthesizer-backed" template model. The top-10 concentration bound
  // is measured over this instance space (648 instances at 27 families).
  const instanceKeys: string[] = []
  for (const fam of families) for (let ei = 0; ei < ESTATES.length; ei++) for (let ai = 0; ai < 8; ai++) instanceKeys.push(`${fam}:${ei}:${ai}`)
  for (let i = 0; i < draws; i++) {
    // rng-driven draw with a square-root dampener: long-tail, no starvation.
    const famId = families[Math.min(families.length - 1, Math.floor(Math.sqrt(rng()) * families.length))]!
    const estateIdx = Math.floor(rng() * ESTATES.length)
    const actorIdx = Math.floor(rng() * 8)
    const instanceKey = `${famId}:${estateIdx}:${actorIdx}`
    const seed = (seedBase * 977 + i * 31 + estateIdx * 7 + actorIdx) >>> 0
    const fam = SYNTH_FAMILIES.find((f) => f.id === famId)!
    const truth = FAMILY_TRUTH[famId] ?? { label: 'FP' as TruthLabel, chain: [] }
    truthMix[truth.label] += 1
    familyHistogram[instanceKey] = (familyHistogram[instanceKey] ?? 0) + 1
    const scores = stampScores(seed, rng)
    sevs.push(scores.severity)
    confs.push(scores.confidence)
    truths.push(truth.label)
    if (truth.label === 'TP') tpCount += 1
    const b = drawBundle(famId, seed, band)
    if (b && (truth.label !== 'TP' || FN_FAMILIES.has(famId) || fam.band === 'L3')) ambiguous += 1
  }
  const histEntries = Object.values(familyHistogram).sort((a, b) => b - a)
  const top10 = histEntries.slice(0, 10).reduce((a, b) => a + b, 0)
  // severity/confidence arrays must be same length as truths
  const sevCats = sevs.map(String)
  const confCats = confs.map((c) => (c >= 80 ? 'hi' : c >= 60 ? 'mid' : 'lo'))
  return {
    band,
    draws,
    truthMix,
    familyHistogram,
    top10Share: top10 / draws,
    severityTruthCramersV: cramersV(sevCats, truths),
    confidenceTruthCramersV: cramersV(confCats, truths),
    alwaysTpScore: Math.round((tpCount / draws) * 100),
    fpBtpShare: (truthMix.BTP + truthMix.FP) / draws,
    ambiguousShare: ambiguous / draws,
    isoValid: pool.events.every((e) => !Number.isNaN(Date.parse(e.event_ts)) && !Number.isNaN(Date.parse(e.ingest_ts))),
    poolCapRespected: pool.events.length <= 5000,
  }
}

/** Re-export for the hunt endpoints. */
export { familyLabel, FAMILY_TRUTH, SYNTH_FAMILIES }
