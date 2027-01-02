// ============================================================
// BlueTeamDeck SOC Academy — Interactive Live Examples Types
// Pure schema + matching/grading helpers + per-course lazy loader.
// All artifacts are strictly SIMULATED (RFC 5737 / RFC 1918 / .example).
// Zero exam answers live here; Hunt challenge grading is client-side
// in-lesson practice only (no XP, no cert credit).
// ============================================================
import type { SocView } from '@/store/soc-client'

export type LiveExampleFormat =
  | 'log'
  | 'kql'
  | 'spl'
  | 'eml'
  | 'pcap'
  | 'sigma'
  | 'yara'
  | 'json'
  | 'cli'
  | 'zeek'
  | 'http'
  | 'stix'
  | 'yaml'
  | 'table'

export type SpotTone = 'signal' | 'pivot' | 'normal' | 'context'

export type PivotDialect = 'KQL' | 'SPL' | 'CLI' | 'Wireshark' | 'Sigma' | 'Audit'

export interface LiveExampleSpot {
  /** Short field/label displayed in chips and cards */
  field: string
  /** Exact substring (or matchable token) appearing in `artifact` */
  value: string
  /** Analytical role in triage */
  tone: SpotTone
  /** Plain-English explanation of what this field means */
  why: string
}

export interface LiveExamplePivot {
  dialect: PivotDialect
  label: string
  query: string
}

export interface LiveExampleTrap {
  /** Common mistake / myth analysts fall for */
  myth: string
  /** What the evidence actually supports */
  reality: string
}

export interface LiveExampleTry {
  view: Exclude<SocView, 'investigations'>
  label: string
}

export interface LiveExample {
  title: string
  format: LiveExampleFormat
  source: string
  tier: 'L1' | 'L2' | 'L3' | 'Specialist'
  /** ATT&CK technique/tactic tags (register baseline v20; never retired T1562.*) */
  attck?: string[]
  artifact: string
  spots: LiveExampleSpot[]
  steps: string[]
  baseline: string
  pivotQuery: LiveExamplePivot
  trap: LiveExampleTrap
  takeaway: string
  tryView?: LiveExampleTry
}

export type LiveExampleMap = Record<string, LiveExample>

export type ChallengeConfidence = 'low' | 'medium' | 'high'

export interface ChallengeScore {
  precision: number
  recall: number
  hits: number
  missed: number
  falseAlarms: number
  totalActionable: number
  calibration: 'well-calibrated' | 'underconfident' | 'overconfident' | 'developing'
  feedback: string
}

export function tierForTrack(trackCode: string): 'L1' | 'L2' | 'L3' | 'Specialist' {
  switch (trackCode) {
    case 'SOC-101':
      return 'L1'
    case 'SOC-201':
      return 'L2'
    case 'SOC-301':
      return 'L3'
    default:
      return 'Specialist'
  }
}

/**
 * Returns 0-based line indices inside `artifact` that match a spot's `value`
 * or (as fallback) its `field` token. Deduplicated and sorted ascending.
 */
export function matchingLineIndices(artifact: string, spot: LiveExampleSpot): number[] {
  const lines = artifact.split('\n')
  const val = spot.value.trim().toLowerCase()
  const fld = spot.field.trim().toLowerCase()
  const hits: number[] = []

  if (val.length >= 2) {
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase().includes(val)) hits.push(i)
    }
    if (hits.length > 0) return hits
  }

  // Token fallback when a spot summarises a value (e.g. "60s ± 2s" or "Event 4624")
  const tokens = val
    .split(/[^a-z0-9._:/-]+/)
    .filter((t) => t.length >= 4 && !/^(with|from|into|that|this|none|only|zero|true|false)$/.test(t))
  if (tokens.length > 0) {
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i].toLowerCase()
      if (tokens.some((tok) => l.includes(tok))) hits.push(i)
    }
    if (hits.length > 0) return hits
  }

  if (fld.length >= 3) {
    const fToks = fld.split(/[^a-z0-9._-]+/).filter((t) => t.length >= 3)
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i].toLowerCase()
      if (fToks.some((t) => l.includes(t))) hits.push(i)
    }
  }
  return hits
}

/**
 * Client-side in-lesson signal-hunting grader.
 * Actionable spots are those with tone === 'signal' or 'pivot'.
 */
export function scoreSignalChallenge(
  spots: LiveExampleSpot[],
  selectedIndices: number[],
  confidence: ChallengeConfidence,
): ChallengeScore {
  const actionable = new Set<number>()
  spots.forEach((s, idx) => {
    if (s.tone === 'signal' || s.tone === 'pivot') actionable.add(idx)
  })
  const picked = new Set(selectedIndices.filter((i) => i >= 0 && i < spots.length))

  let hits = 0
  let falseAlarms = 0
  for (const idx of picked) {
    if (actionable.has(idx)) hits++
    else falseAlarms++
  }
  const totalActionable = actionable.size
  const missed = Math.max(0, totalActionable - hits)

  const precision = picked.size === 0 ? (totalActionable === 0 ? 100 : 0) : Math.round((hits / picked.size) * 100)
  const recall = totalActionable === 0 ? 100 : Math.round((hits / totalActionable) * 100)
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall)

  let calibration: ChallengeScore['calibration']
  let feedback: string

  if (f1 >= 80 && confidence === 'high') {
    calibration = 'well-calibrated'
    feedback = 'Strong read and matching confidence — you separated actionable clues from baseline noise cleanly.'
  } else if (f1 >= 80 && confidence === 'low') {
    calibration = 'underconfident'
    feedback = 'Your picks were accurate — trust the concrete field evidence when it lines up across the artifact.'
  } else if (f1 >= 80) {
    calibration = 'well-calibrated'
    feedback = 'Accurate triage — verify one more independent plane before raising confidence to high.'
  } else if (f1 < 55 && confidence === 'high') {
    calibration = 'overconfident'
    feedback = 'High confidence outpaced the evidence — separate baseline/context lines from true signals before escalating.'
  } else {
    calibration = 'developing'
    feedback = 'Good practice rep — compare every missed Signal/Pivot against the normal baseline below.'
  }

  return {
    precision,
    recall,
    hits,
    missed,
    falseAlarms,
    totalActionable,
    calibration,
    feedback,
  }
}

/**
 * Lazy-load ONLY the requested course's Live Examples shard so zero
 * lesson-example weight lands in the initial app shell or other tracks.
 */
export async function loadLiveExample(trackCode: string, lessonId: string): Promise<LiveExample | null> {
  // Wired ghost lessons (2027-01-02) and Batch B depth lessons
  // carry their own live-example shards.
  const wired = await import('./content-wired')
  if (wired.WIRED_LIVE_EXAMPLES[lessonId]) return wired.WIRED_LIVE_EXAMPLES[lessonId]
  const depth = await import('./content-depth')
  if (depth.DEPTH_LIVE_EXAMPLES[lessonId]) return depth.DEPTH_LIVE_EXAMPLES[lessonId]
  let mod: { LIVE_EXAMPLES: LiveExampleMap } | null = null
  switch (trackCode) {
    case 'SOC-101':
      mod = await import('./soc-101')
      break
    case 'SOC-201':
      mod = await import('./soc-201')
      break
    case 'SOC-301':
      mod = await import('./soc-301')
      break
    case 'NET-401':
      mod = await import('./net-401')
      break
    case 'CLOUD-401':
      mod = await import('./cloud-401')
      break
    case 'DET-401':
      mod = await import('./det-401')
      break
    case 'CTI-401':
      mod = await import('./cti-401')
      break
    default:
      return null
  }
  return mod.LIVE_EXAMPLES[lessonId] ?? null
}
