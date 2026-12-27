// ============================================================
// v602 — AUTOMATIC THREAT-PATTERN INGESTION & DEDUP ENGINE.
//
// The one contract for "new attack patterns researched from the
// internet enter the alert catalogue WITHOUT duplicating what the
// catalogue already teaches". Every new candidate pattern — from a
// threat report, a vendor blog, a CISSP-style intel feed or this
// repo's own research wave — passes through screenPattern() before
// a template is authored:
//
//   screenPattern(candidate, digests)
//     → 'DUPLICATE'      already covered (do NOT author a template)
//     → 'NEAR_DUPLICATE' covered angle detected — the candidate only
//                        survives with an explicit differentiator
//                        (different detection story, sensor, MITRE
//                        technique or entity mix)
//     → 'NEW'            genuinely uncovered — safe to author
//
// Signals (weighted, then normalised to 0..1):
//   key tokens        — kebab-case key words overlap (fastest signal)
//   title tokens      — candidate title vs every built title variant
//   MITRE technique  — exact technique ID match (T1555.003 etc.)
//   category          — KEY_META category agreement
//   type              — alert type string agreement
//   source sensor     — SIEM/EDR/NDR/… sensor agreement
//   entity kinds      — the asset/account/zone mix the story touches
//
// Dependency-free pure module (same contract as guide-modes.ts):
// the engine never imports the catalogue — callers map
// ALERT_TEMPLATES → PatternDigest[] at the call site, so the engine
// stays usable from scripts, tests, CI and the mini-services engine.
// ============================================================

/* ---------------- the candidate & digest shapes ---------------- */

/** A threat pattern researched from the internet, in the shape the
 *  screener compares. Authored alongside intelRefs — the URLs of the
 *  reports/blogs the pattern came from (the audit trail). */
export interface ThreatPatternCandidate {
  key: string
  title: string
  /** KEY_META-style category, e.g. 'Endpoint Security' */
  category: string
  /** alert type the detection would carry, e.g. 'SEO Poisoning' */
  type: string
  /** sensor that fires, e.g. 'EDR' / 'Proxy' / 'SIEM' */
  source: string
  /** MITRE ATT&CK technique id(s), zero-padded, e.g. 'T1204.004' */
  mitre: string[]
  /** entity kinds the story touches: user, host, session, key, domain… */
  entities: string[]
  /** discriminating keywords for the story (lowercase) */
  keywords: string[]
  /** one-line summary of the attack pattern */
  summary: string
  /** source URLs — the internet research trail */
  intelRefs?: string[]
}

/** What an EXISTING template looks like to the screener — the caller
 *  derives this from ALERT_TEMPLATES (+ KEY_META + buildAlert titles). */
export interface PatternDigest {
  key: string
  /** every title variant the template can render (built via gen()) */
  titles: string[]
  category: string
  type: string
  source: string
  mitre: string[]
  entities: string[]
  groundTruth: string
}

export type ScreenVerdict = 'NEW' | 'NEAR_DUPLICATE' | 'DUPLICATE'

export interface ScreenResult {
  key: string
  verdict: ScreenVerdict
  /** 0..1 similarity against the closest existing pattern */
  score: number
  /** the closest existing template key (null when nothing is close) */
  closest: string | null
  /** which signals fired and how hard, for the report */
  reasons: string[]
}

/* ---------------- normalisation ---------------- */

const STOPWORDS = new Set([
  'the', 'a', 'an', 'of', 'to', 'in', 'on', 'for', 'from', 'with', 'and', 'or',
  'new', 'via', 'by', 'at', 'is', 'was', 'be', 'after', 'before', 'into', 'over',
  'alert', 'alerts', 'detected', 'detection', 'possible', 'suspected', 'suspicious',
  'multiple', 'attempt', 'attempts', 'activity', 'event', 'events', 'flagged',
  'unusual', 'unknown', 'logged', 'observed', 'found', 'against', 'using',
])

/** kebab/snake/camel → lowercase token set with stopwords removed. */
export function patternTokens(text: string): Set<string> {
  const norm = text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9.]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t))
  return new Set(norm)
}

/** MITRE id normalisation: T1555.003 / T1555 / ta0006 style. */
export function normMitre(id: string): string {
  const m = id.trim().toUpperCase().match(/T\d{4}(?:\.\d{3})?/)
  return m ? m[0] : ''
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0
  let inter = 0
  for (const x of a) if (b.has(x)) inter++
  return inter / (a.size + b.size - inter)
}

/* ---------------- scoring ---------------- */

const WEIGHTS = {
  keyTokens: 3.5,
  title: 3,
  mitre: 2.5,
  type: 2,
  category: 1.5,
  source: 1,
  entities: 1,
} as const

/** ceiling used to normalise the weighted sum to 0..1 — every signal
 *  firing at once scores exactly 1.0 */
const SCORE_CEILING =
  WEIGHTS.keyTokens + WEIGHTS.title + WEIGHTS.mitre + WEIGHTS.type +
  WEIGHTS.category + WEIGHTS.source + WEIGHTS.entities

export const SCREEN_THRESHOLDS = {
  /** ≥ this → the catalogue already teaches this pattern */
  duplicate: 0.72,
  /** ≥ this → covered angle; needs an explicit differentiator to survive */
  nearDuplicate: 0.48,
}

/** Score ONE candidate against ONE existing digest (0..1). */
export function scoreAgainst(candidate: ThreatPatternCandidate, digest: PatternDigest): { score: number; reasons: string[] } {
  const reasons: string[] = []
  let score = 0

  // ① key tokens
  const kt = jaccard(patternTokens(candidate.key), patternTokens(digest.key))
  if (kt > 0) {
    score += WEIGHTS.keyTokens * kt
    if (kt >= 0.5) reasons.push(`key overlap ${(kt * 100).toFixed(0)}%`)
  }

  // ② title — best across every title variant the template renders
  const candTitle = patternTokens(candidate.title)
  let bestTitle = 0
  for (const t of digest.titles) bestTitle = Math.max(bestTitle, jaccard(candTitle, patternTokens(t)))
  if (bestTitle > 0) {
    score += WEIGHTS.title * bestTitle
    if (bestTitle >= 0.5) reasons.push(`title match ${(bestTitle * 100).toFixed(0)}%`)
  }

  // ③ MITRE technique
  const candM = new Set(candidate.mitre.map(normMitre).filter(Boolean))
  const digM = new Set(digest.mitre.map(normMitre).filter(Boolean))
  const mitreHits = [...candM].filter((m) => digM.has(m))
  if (mitreHits.length && candM.size) {
    const share = Math.min(1, mitreHits.length / Math.max(1, Math.min(candM.size, digM.size)))
    score += WEIGHTS.mitre * share
    if (share >= 1) reasons.push(`same MITRE technique (${mitreHits.join(', ')})`)
  }

  // ④ type
  if (candidate.type.toLowerCase() === digest.type.toLowerCase()) {
    score += WEIGHTS.type
    reasons.push(`same alert type "${digest.type}"`)
  } else {
    // partial credit for a shared type token (e.g. "Session Theft" vs "Token Replay")
    const tt = jaccard(patternTokens(candidate.type), patternTokens(digest.type))
    if (tt > 0.34) score += WEIGHTS.type * tt
  }

  // ⑤ category
  if (candidate.category.toLowerCase() === digest.category.toLowerCase()) {
    score += WEIGHTS.category
    reasons.push(`same category "${digest.category}"`)
  }

  // ⑥ source sensor
  if (candidate.source.toLowerCase() === digest.source.toLowerCase()) {
    score += WEIGHTS.source
    reasons.push(`same sensor ${digest.source}`)
  }

  // ⑦ entity kinds
  const ent = jaccard(new Set(candidate.entities.map((e) => e.toLowerCase())), new Set(digest.entities.map((e) => e.toLowerCase())))
  if (ent > 0) score += WEIGHTS.entities * ent

  return { score: score / SCORE_CEILING, reasons }
}

/** Screen ONE candidate against the whole catalogue. Exact key
 *  collision is an instant DUPLICATE regardless of score. */
export function screenPattern(
  candidate: ThreatPatternCandidate,
  digests: PatternDigest[],
  opts: { skipKeys?: string[]; thresholds?: typeof SCREEN_THRESHOLDS } = {},
): ScreenResult {
  const th = opts.thresholds ?? SCREEN_THRESHOLDS
  const skip = new Set(opts.skipKeys ?? [])
  let bestScore = 0
  let closest: string | null = null
  let reasons: string[] = []

  for (const d of digests) {
    if (skip.has(d.key)) continue
    if (d.key === candidate.key) {
      return {
        key: candidate.key, verdict: 'DUPLICATE', score: 1,
        closest: d.key, reasons: ['exact key collision — this pattern is already registered'],
      }
    }
    const { score, reasons: why } = scoreAgainst(candidate, d)
    if (score > bestScore) { bestScore = score; closest = d.key; reasons = why }
  }

  const verdict: ScreenVerdict = bestScore >= th.duplicate ? 'DUPLICATE' : bestScore >= th.nearDuplicate ? 'NEAR_DUPLICATE' : 'NEW'
  return { key: candidate.key, verdict, score: Number(bestScore.toFixed(3)), closest, reasons }
}

/** Screen a whole internet-researched feed at once. Candidates whose
 *  key is already registered are reported as DUPLICATE (covered);
 *  the report is the go/no-go artifact for authoring a new wave.
 *  `skipKeys` screens against the catalogue MINUS those keys — used by
 *  the CI gate to pin "what the feed looked like BEFORE its wave was
 *  authored" forever. */
export interface FeedReport {
  screened: number
  newPatterns: ScreenResult[]
  nearDuplicates: ScreenResult[]
  duplicates: ScreenResult[]
}

export function screenFeed(
  candidates: ThreatPatternCandidate[],
  digests: PatternDigest[],
  opts: { thresholds?: typeof SCREEN_THRESHOLDS; skipKeys?: string[] } = {},
): FeedReport {
  const th = opts.thresholds ?? SCREEN_THRESHOLDS
  const report: FeedReport = { screened: candidates.length, newPatterns: [], nearDuplicates: [], duplicates: [] }
  for (const c of candidates) {
    const r = screenPattern(c, digests, { thresholds: th, skipKeys: opts.skipKeys })
    if (r.verdict === 'NEW') report.newPatterns.push(r)
    else if (r.verdict === 'NEAR_DUPLICATE') report.nearDuplicates.push(r)
    else report.duplicates.push(r)
  }
  return report
}

/** Catalogue self-audit: the strongest pair overlap across the whole
 *  catalogue. Pairs ≥ the duplicate threshold are real duplicates —
 *  the authoring gate keeps this at zero as the catalogue grows
 *  (the "it won't be duplicated" guarantee, checked automatically). */
export interface SelfAuditPair {
  a: string
  b: string
  score: number
}

export function selfAudit(
  digests: PatternDigest[],
  opts: { thresholds?: typeof SCREEN_THRESHOLDS; top?: number } = {},
): { maxPair: SelfAuditPair | null; duplicatePairs: SelfAuditPair[]; topPairs: SelfAuditPair[] } {
  const th = opts.thresholds ?? SCREEN_THRESHOLDS
  const pairs: SelfAuditPair[] = []
  for (let i = 0; i < digests.length; i++) {
    for (let j = i + 1; j < digests.length; j++) {
      const a = digests[i]!
      const b = digests[j]!
      const { score } = scoreAgainst(
        { ...candidateFromDigest(a), key: a.key },
        b,
      )
      pairs.push({ a: a.key, b: b.key, score: Number(score.toFixed(3)) })
    }
  }
  pairs.sort((x, y) => y.score - x.score)
  return {
    maxPair: pairs[0] ?? null,
    duplicatePairs: pairs.filter((p) => p.score >= th.duplicate),
    topPairs: pairs.slice(0, opts.top ?? 10),
  }
}

/** digest → candidate view (for the self-audit symmetric compare). */
function candidateFromDigest(d: PatternDigest): ThreatPatternCandidate {
  return {
    key: d.key, title: d.titles[0] ?? d.key, category: d.category, type: d.type,
    source: d.source, mitre: d.mitre, entities: d.entities, keywords: [], summary: '',
  }
}
