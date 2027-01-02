// ============================================================
// Honest distinctness reporting (2027-01-02 audit §1).
// "1,000+ distinct types" overstated behavioural distinctness:
// by behaviour fingerprint the bank had 1,033 distinct, and
// dropping the free-text `type` label collapsed it to 804.
// Both numbers are now computed from the live bank and
// reported together wherever distinctness is claimed:
//   fingerprint  = source|mitreId|type|truthClass
//   behavioural  = source|mitreId|truthClass (type dropped)
// (audit measured 1,033 / 804 on the 1,135 bank by this method)
// ============================================================
import { ALERT_TEMPLATES } from './templates'

export interface DistinctCounts {
  templates: number
  /** distinct behaviour fingerprints (with free-text type) */
  fingerprintDistinct: number
  /** distinct behavioural slots (type label dropped) */
  behaviouralDistinct: number
}

let _cache: DistinctCounts | null = null

export function distinctCounts(): DistinctCounts {
  if (_cache) return _cache
  const fp = new Set<string>()
  const beh = new Set<string>()
  for (const t of ALERT_TEMPLATES) {
    const g = t.gen(undefined)
    const truth = g.groundTruth === 'True Positive' ? 'TP' : 'benign'
    const base = [t.source, g.mitreId ?? '', truth].join('|')
    beh.add(base)
    fp.add(`${base}|${t.type}`)
  }
  _cache = {
    templates: ALERT_TEMPLATES.length,
    fingerprintDistinct: fp.size,
    behaviouralDistinct: beh.size,
  }
  return _cache
}
