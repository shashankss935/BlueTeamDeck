// ============================================================
// sigma-ops.ts — v202: Sigma rules against the LIVE alert stream.
//
// The Sigma Lab (v25) teaches the YAML against canned events. This
// module promotes the same discipline to the live board: a rule the
// analyst authors is compiled by the SAME parser (sigma-rule.ts) and
// fired against the current alert window — the exact loop a detection
// engineer runs on their first day: write, fire, tune, repeat.
//
//   runSigmaRule(rule, alerts) → per-alert fired/silent + why
//   sigmaCoverage(sigmaRules)  → ATT&CK matrix join: which techniques
//                                are covered by IOA rules, by the
//                                analyst's Sigma rules, by the template
//                                catalog — and which are GAPS.
//
// Pure, bounded, never throws — same contract as siem-query.ts.
// Server + client safe (no window, no store import).
// ============================================================

import { matchSelection, evalCondition, type SigmaRule } from './sigma-rule'
import { coverageForTechnique, type IoaRule } from './ioa'
import { ATTACK_TECHNIQUES } from './frameworks'
import { catalogTechniques, TACTIC_ORDER } from './attack-map'

/* ---------------- event projection ---------------- */

/** The minimum an alert must carry to be Sigma-matchable (structural —
 *  both the server store's PlatformAlert and the client's AlertView fit). */
export interface SigmaEventSource {
  id: string
  title: string
  type: string
  source: string
  severity: string
  status?: string
  srcIP: string
  dstIP: string
  dstPort?: number | null
  protocol: string
  hostname?: string
  username?: string
  rawLog: string
  mitreId?: string
  mitreName?: string
  mitreTactic?: string
  category?: string
  classification?: string
  riskScore?: number
  chainLabel?: string
  createdAt: string
}

/** Project one alert into a flat, Sigma-addressable event record.
 *  Ships BOTH naming families (snake_case log fields + the platform's
 *  own names as aliases) so hand-written rules work with either
 *  convention — `Image|endswith` style Windows fields don't exist on
 *  platform alerts, but `raw_log|re:`, `mitre_id|startswith: T1110`,
 *  `title|contains: powershell` all do. Numbers stay numbers so the
 *  |gt / |lte modifiers work. */
export function sigmaEventOf(a: SigmaEventSource): Record<string, string | number> {
  const ev: Record<string, string | number> = {
    id: a.id,
    _time: a.createdAt,
    title: a.title,
    type: a.type,
    source: a.source,
    severity: a.severity,
    status: a.status ?? '',
    src_ip: a.srcIP,
    src: a.srcIP,
    dst_ip: a.dstIP,
    dest_ip: a.dstIP,
    dst: a.dstIP,
    dest: a.dstIP,
    dst_port: typeof a.dstPort === 'number' ? a.dstPort : 0,
    dest_port: typeof a.dstPort === 'number' ? a.dstPort : 0,
    port: typeof a.dstPort === 'number' ? a.dstPort : 0,
    protocol: a.protocol,
    host: a.hostname ?? '',
    hostname: a.hostname ?? '',
    user: a.username ?? '',
    username: a.username ?? '',
    mitre_id: a.mitreId ?? '',
    technique: a.mitreId ?? '',
    mitre_name: a.mitreName ?? '',
    mitre_tactic: a.mitreTactic ?? '',
    tactic: a.mitreTactic ?? '',
    category: a.category ?? '',
    classification: a.classification ?? '',
    raw_log: a.rawLog,
    message: a.rawLog,
    chain: a.chainLabel ?? '',
    campaign: a.chainLabel ?? '',
  }
  if (typeof a.riskScore === 'number') ev.risk = a.riskScore
  return ev
}

/* ---------------- rule execution ---------------- */

export interface SigmaHit {
  alert: SigmaEventSource
  /** human trace: which selections matched, which fields inside them */
  why: string[]
}

export interface SigmaRunResult {
  fired: SigmaHit[]
  silent: SigmaEventSource[]
  /** set when the condition itself is malformed — the run is still
   *  returned so the analyst sees which rows WOULD fire */
  condError?: string
  evaluatedAt: string
}

/** Compile once, match every event, evaluate the condition per event.
 *  Mirrors the Lab's runner exactly — same parser, same matchers. */
export function runSigmaRule(rule: SigmaRule, alerts: SigmaEventSource[]): SigmaRunResult {
  const fired: SigmaHit[] = []
  const silent: SigmaEventSource[] = []
  let condError: string | undefined
  for (const a of alerts) {
    const ev = sigmaEventOf(a)
    const perEvent: Record<string, boolean> = {}
    const perEventFields: Record<string, string[]> = {}
    for (const [name, sel] of Object.entries(rule.detection.selections)) {
      const r = matchSelection(sel, ev)
      perEvent[name] = r.hit
      perEventFields[name] = r.fields
    }
    const cond = evalCondition(rule.detection.condition, perEvent)
    if (cond.error && !condError) condError = cond.error
    if (cond.hit) {
      fired.push({
        alert: a,
        why: Object.entries(perEventFields)
          .filter(([, f]) => f.length > 0)
          .map(([n, f]) => `${n} (${f.join(', ')})`),
      })
    } else silent.push(a)
  }
  return { fired, silent, condError, evaluatedAt: new Date().toISOString() }
}

/* ---------------- ATT&CK coverage join ---------------- */

/** Sigma convention: `attack.t1059.001` tags. Extract the technique id. */
export function techniqueOfTag(tag: string): string | null {
  const m = /^attack\.(t\d{4}(?:\.\d{3})?)$/i.exec(tag.trim())
  return m ? m[1]!.toUpperCase() : null
}

/** A technique is covered by a rule set when a rule targets the exact
 *  id OR a parent of it (T1110 covers T1110.001) — the same prefix
 *  family logic coverageForTechnique() applies to IOA rules. A rule on
 *  a sub-technique also counts as partial coverage of its parent (it
 *  closes the zero-coverage gap without claiming full breadth). */
function coveredByTag(techniqueId: string, tags: string[]): boolean {
  return tags.some((t) => {
    const id = techniqueOfTag(t)
    if (!id) return false
    return id === techniqueId
      || techniqueId.startsWith(`${id}.`)   // parent rule covers this sub-technique
      || id.startsWith(`${techniqueId}.`)  // sub-technique rule partially covers the parent
  })
}

export interface SigmaRuleSummary {
  title: string
  level?: string
  tags: string[]
}

export interface CoverageTechnique {
  id: string
  name: string
  tactic: string
  /** IOA rules covering this technique (prefix family) */
  ioa: number
  /** analyst Sigma rules covering it (attack.* tags) */
  sigma: number
  /** template catalog can exercise it (the sim will show it) */
  catalog: number
  /** ioa === 0 && sigma === 0 — a detection gap */
  gap: boolean
}

export interface CoverageReport {
  techniques: CoverageTechnique[]
  totalTechniques: number
  coveredCount: number
  gapCount: number
  /** the gap rows the UI drills into first */
  gaps: CoverageTechnique[]
}

/** Pure join: ATTACK_TECHNIQUES × (IOA_RULES via coverageForTechnique,
 *  analyst Sigma rules via attack.* tags, template catalog). A technique
 *  with zero IOA and zero Sigma coverage is the actionable gap — the
 *  catalog column says whether the sim can even exercise it. */
export function sigmaCoverage(sigmaRules: SigmaRuleSummary[]): CoverageReport {
  const catalog = catalogTechniques()
  const catalogIds = [...catalog.keys()]
  const sigmaTagLists = sigmaRules.map((r) => r.tags.filter((t) => techniqueOfTag(t)))
  const rows: CoverageTechnique[] = ATTACK_TECHNIQUES.map((t) => {
    const ioa = coverageForTechnique(t.id).length
    const sigma = sigmaTagLists.filter((tags) => coveredByTag(t.id, tags)).length
    const catalogHits = catalogIds.filter((k) => k === t.id || k.startsWith(`${t.id}.`) || t.id.startsWith(`${k}.`)).length
    return { id: t.id, name: t.name, tactic: t.tactic, ioa, sigma, catalog: catalogHits, gap: ioa === 0 && sigma === 0 }
  })
  const gaps = rows.filter((r) => r.gap)
  return {
    techniques: rows,
    totalTechniques: rows.length,
    coveredCount: rows.length - gaps.length,
    gapCount: gaps.length,
    gaps,
  }
}

/** Tactic display order shared with the attack map (kill-chain order). */
export const COVERAGE_TACTIC_ORDER = TACTIC_ORDER

/** Convenience for the API: summarize a parsed rule for the client. */
export function ruleSummary(rule: SigmaRule): SigmaRuleSummary {
  return { title: rule.title, level: rule.level, tags: rule.tags ?? [] }
}

/** re-export so route/UI tests can build IoaRule-shaped stubs if needed */
export type { IoaRule }
