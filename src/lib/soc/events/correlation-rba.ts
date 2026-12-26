import './server-boundary'

// ============================================================
// 50x-upgrade (Part 4A.2/4A.3) — correlation rules, explainable
// computed-on-read RBA, unified entity timelines, and the
// closed-loop tuning blind-spot trap.
//
// Determinism: all of this is COMPUTED-ON-READ from the shift pool
// (zero background writes — the serverless discipline). The RBA
// accumulator uses a decay function over ingest_ts, never wall
// clock, so the same pool always scores the same.
// ============================================================

import type { NormalizedEvent } from './schema'

// ---------------- correlation ----------------

export interface CorrelationRule {
  id: string
  steps: Array<{ index: string; predicate: (e: NormalizedEvent) => boolean; label: string }>
  windowMs: number
  groupBy: (e: NormalizedEvent) => string
  name: string
  weight: number
}

export interface CorrelationNotable {
  ruleId: string
  group: string
  eventIds: string[]
  score: number
  reason: string
}

/** Sequenced correlation: steps must fire IN ORDER within the window
 *  for one group. Bounded by pool size; returns traceable notables
 *  that enter workflow queues through the normal gates (never bypass). */
export function runCorrelation(rules: CorrelationRule[], pool: NormalizedEvent[]): CorrelationNotable[] {
  const out: CorrelationNotable[] = []
  for (const rule of rules) {
    const byGroup = new Map<string, NormalizedEvent[]>()
    for (const e of pool) {
      const g = rule.groupBy(e)
      if (!byGroup.has(g)) byGroup.set(g, [])
      byGroup.get(g)!.push(e)
    }
    for (const [group, evs] of byGroup) {
      evs.sort((a, b) => a.event_ts.localeCompare(b.event_ts))
      let stepIdx = 0
      let windowStart: number | null = null
      const matched: NormalizedEvent[] = []
      for (const e of evs) {
        const ts = Date.parse(e.event_ts)
        if (rule.steps[stepIdx] && e.index === rule.steps[stepIdx]!.index && rule.steps[stepIdx]!.predicate(e)) {
          if (stepIdx === 0) { windowStart = ts; matched.length = 0 }
          matched.push(e)
          stepIdx++
          if (stepIdx >= rule.steps.length) {
            if (windowStart != null && ts - windowStart <= rule.windowMs) {
              out.push({
                ruleId: rule.id, group,
                eventIds: matched.map((m) => m.event_id),
                score: rule.weight,
                reason: `${rule.name}: ${rule.steps.map((s) => s.label).join(' → ')} within ${Math.round(rule.windowMs / 60000)}m on ${group}`,
              })
            }
            stepIdx = 0
            matched.length = 0
            windowStart = null
          }
        }
      }
    }
  }
  return out
}

// ---------------- explainable computed-on-read RBA ----------------

export type RbaEntityKind = 'user' | 'host' | 'ip' | 'service-account' | 'cloud-identity' | 'resource'

export interface RbaContribution {
  eventId: string
  weight: number
  why: string       // the explainable line: "DR-007 logon failure burst (+40)"
}

export interface RbaScore {
  entity: string
  kind: RbaEntityKind
  score: number
  contributions: RbaContribution[]
  notable: boolean
  halfLife: string
}

const RBA_THRESHOLD = 70
const HALF_LIFE_MS = 24 * 3600 * 1000

/** Per-event risk weights — observable behaviours only. */
function riskWeight(e: NormalizedEvent): number {
  let w = 0
  const raw = `${e.action} ${e.outcome} ${e.mail_oauth ?? ''} ${e.cmd_line ?? ''}`.toLowerCase()
  if (e.outcome === 'failure' && e.action === 'logon') w += 3
  if (e.outcome === 'success' && e.action === 'logon') w += 2
  if (raw.includes('unverified')) w += 25
  if (raw.includes('bulk') || raw.includes('mass')) w += 18
  if (raw.includes('delete shadows')) w += 30
  if (raw.includes('-enc ')) w += 14
  if (raw.includes('lsass')) w += 22
  if (raw.includes('kerberos') && raw.includes('rc4')) w += 16
  if (raw.includes('service-create') || raw.includes('service create')) w += 12
  if (e.parser_status !== 'ok') w += 4
  if (e.action === 'oauth-consent') w += 15
  if (e.action === 'secret-read') w += 28
  if (e.action === 'mfa-method-change') w += 20
  if (e.action === 'credential-reset') w += 8
  if (e.action === 'source-silent') w += 10
  return w
}

function entityOf(e: NormalizedEvent, kind: RbaEntityKind): string | null {
  switch (kind) {
    case 'user': return e.user
    case 'host': return e.host
    case 'ip': return e.src_ip
    case 'service-account': return e.user?.startsWith('svc-') ? e.user : null
    case 'cloud-identity': return e.cloud_account ? `${e.cloud_account}:${e.user ?? '-'}` : null
    case 'resource': return e.domain ?? e.url ?? null
    default: return null
  }
}

/** Compute-on-read RBA: accumulate weighted risk per entity with
 *  exp-decay over ingest time. Fully explainable: every score lists
 *  its contributions. Deterministic for a fixed pool. */
export function computeRba(pool: NormalizedEvent[], kinds: RbaEntityKind[] = ['user', 'host', 'ip', 'service-account']): RbaScore[] {
  const latest = pool.length ? Date.parse(pool[pool.length - 1]!.ingest_ts) : Date.now()
  const per = new Map<string, RbaScore>()
  for (const e of pool) {
    for (const kind of kinds) {
      const ent = entityOf(e, kind)
      if (!ent) continue
      const key = `${kind}:${ent}`
      let rec = per.get(key)
      if (!rec) {
        rec = { entity: ent, kind, score: 0, contributions: [], notable: false, halfLife: '24h (computed on read)' }
        per.set(key, rec)
      }
      const w = riskWeight(e)
      if (w === 0) continue
      const age = latest - Date.parse(e.ingest_ts)
      const decayed = w * Math.pow(0.5, age / HALF_LIFE_MS)
      rec.score += decayed
      if (rec.contributions.length < 12) {
        rec.contributions.push({
          eventId: e.event_id,
          weight: Math.round(decayed * 10) / 10,
          why: `${e.index}:${e.action} (${e.outcome})${e.mail_oauth ? ' — ' + e.mail_oauth : ''}`,
        })
      }
    }
  }
  const all = [...per.values()]
  for (const r of all) {
    r.score = Math.round(r.score)
    r.notable = r.score >= RBA_THRESHOLD
  }
  return all.sort((a, b) => b.score - a.score).slice(0, 50)
}

// ---------------- unified entity timelines ----------------

export interface TimelineEntry {
  at: string
  source: string       // identity | endpoint | network | cloud | email | web | saas | admin | data_access | voice
  text: string
  eventId: string
  risk: number
}

export interface EntityProfile {
  entity: string
  kind: RbaEntityKind | 'domain'
  firstSeen: string | null
  lastSeen: string | null
  rbaScore: number
  timeline: TimelineEntry[]
  relatedAlerts: string[]
  intelSightings: number
}

/** Cross-source unified timeline for one entity, computed on read. */
export function entityTimeline(entity: string, pool: NormalizedEvent[]): EntityProfile {
  const timeline: TimelineEntry[] = []
  let kind: EntityProfile['kind'] = 'user'
  let intelSightings = 0
  for (const e of pool) {
    const hit = e.user === entity || e.host === entity || e.src_ip === entity || e.dst_ip === entity
      || e.domain === entity || (e.cloud_account ?? '').includes(entity)
    if (!hit) continue
    if (e.user === entity) kind = e.user?.startsWith('svc-') ? 'service-account' : 'user'
    else if (e.host === entity) kind = 'host'
    else if (e.src_ip === entity || e.dst_ip === entity) kind = 'ip'
    else if (e.domain === entity) kind = 'domain'
    if (e.sourcetype.startsWith('Intel:')) intelSightings++
    timeline.push({
      at: e.event_ts, source: e.index,
      text: `${e.action} ${e.outcome}${e.domain && e.domain !== entity ? ' → ' + e.domain : ''}${e.mail_oauth ? ' — ' + e.mail_oauth : ''}${e.cmd_line ? ' — ' + e.cmd_line.slice(0, 80) : ''}`,
      eventId: e.event_id, risk: riskWeight(e),
    })
  }
  timeline.sort((a, b) => a.at.localeCompare(b.at))
  const scores = computeRba(pool)
  const mine = scores.find((s) => s.entity === entity)
  return {
    entity, kind,
    firstSeen: timeline[0]?.at ?? null,
    lastSeen: timeline[timeline.length - 1]?.at ?? null,
    rbaScore: mine?.score ?? 0,
    timeline: timeline.slice(-100),
    relatedAlerts: [],
    intelSightings,
  }
}

// ---------------- closed-loop tuning: the blind-spot trap ----------------

export interface SuppressionScope {
  field: 'process' | 'src_ip' | 'index' | 'user'
  value: string
  exact: boolean // exact = surgically scoped; broad (prefix/whole-class) = risk
}

export interface TuningOutcome {
  noiseRemoved: number
  blindSpotOpened: boolean
  blindSpotDetail: string | null
  credit: number
}

/** Tuning a rule's suppression: a SCOPED suppression (one process, one
 *  /32) removes noise for full credit. An overly BROAD suppression
 *  (all powershell.exe, a whole subnet, an entire index) removes the
 *  noise AND visibly opens a Detection Blind Spot — the subsequent
 *  adversary stage sails through it. */
export function evaluateSuppression(scope: SuppressionScope, pool: NormalizedEvent[]): TuningOutcome {
  let noiseRemoved = 0
  for (const e of pool) {
    const v = (e as unknown as Record<string, unknown>)[scope.field]
    if (v == null) continue
    const hit = scope.exact ? String(v) === scope.value : String(v).startsWith(scope.value.split('*')[0]!)
    if (hit) noiseRemoved++
  }
  let blindSpotOpened = false
  let blindSpotDetail: string | null = null
  let credit = 10
  if (scope.field === 'process' && !scope.exact) {
    blindSpotOpened = true
    blindSpotDetail = `Detection Blind Spot opened: suppressing ALL "${scope.value}" processes silences the credential-theft stage too — the next encoded-command run under ${scope.value} will not fire any rule.`
    credit = 2
  }
  if (scope.field === 'src_ip' && scope.value.includes('/') && !scope.exact) {
    blindSpotOpened = true
    blindSpotDetail = `Suppressing the entire ${scope.value} range hides the stage-2 beacon from that range — a Detection Blind Spot is now open.`
    credit = 2
  }
  if (scope.field === 'index' && !scope.exact) {
    blindSpotOpened = true
    blindSpotDetail = `Suppressing the whole "${scope.value}" index disables every rule depending on that source — coverage is degraded on the health board.`
    credit = 0
  }
  return { noiseRemoved, blindSpotOpened, blindSpotDetail, credit }
}

/** The adversary exploit: after a broad suppression, does a later
 *  stage slip past the rule set? (Tests pin this.) */
export function adversarySlipsThrough(scope: SuppressionScope, pool: NormalizedEvent[]): { slips: string[]; suppressedIds: string[] } {
  const slips: string[][] = []
  void slips
  const suppressedIds: string[] = []
  for (const e of pool) {
    const v = (e as unknown as Record<string, unknown>)[scope.field]
    if (v == null) continue
    const hit = scope.exact ? String(v) === scope.value : String(v).startsWith(scope.value.split('*')[0]!)
    if (hit) suppressedIds.push(e.event_id)
  }
  // a BROAD suppression silences the first stage but the chain's LATER
  // stages (different process, same host) sail through unsuppressed —
  // the visible Detection Blind Spot the next adversary step exploits.
  const slipEvents: string[] = []
  if (!scope.exact) {
    const sup = pool.filter((e) => suppressedIds.includes(e.event_id))
    const hosts = new Set(sup.map((e) => e.host).filter(Boolean))
    const firstSuppressedTs = sup.length ? Math.min(...sup.map((e) => Date.parse(e.event_ts))) : Infinity
    for (const e of pool) {
      if (slipEvents.length >= 20) break
      if (e.host && hosts.has(e.host) && !suppressedIds.includes(e.event_id)
        && Date.parse(e.event_ts) >= firstSuppressedTs) {
        slipEvents.push(e.event_id)
      }
    }
  }
  return { slips: slipEvents, suppressedIds }
}
