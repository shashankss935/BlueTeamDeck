// ============================================================
// v73d — level-aware triage restored (the v58/v59 merge).
//
// v60 P1.1 stripped `levels` from every wire path alongside
// templateKey; the side effect was that Alert Triage's L1/L2/L3
// queues all fell back to ['L1','L2','L3'] and became identical.
// v73d puts levels back on the wire (tier routing, NOT grading
// data) while keeping templateKey + groundTruth gated.
//
// These tests pin the new contract end to end:
//   1. levels survive both wire projections (socket + REST)
//   2. the leak gates stay shut (groundTruth/why/templateKey)
//   3. level-fit coverage: every template maps to ≥1 level and all
//      three lanes (L1/L2/L3) are populated across the catalogue —
//      so each tier's queue can actually fill
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  toPublicAlert, visibilityPolicy,
  type EngineAlert,
} from '../src/lib/soc/shared/ids'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { levelsForKey } from '../src/lib/soc/shared/level-fit'
import { redactAlert, type PlatformAlert } from '../src/lib/soc/store'

function platformFixture(): PlatformAlert {
  const a = buildAlert(ALERT_TEMPLATES[0]) as unknown as PlatformAlert
  a.levels = ['L1', 'L2']
  a.status = 'New'
  a.triageNotes = []
  a.timeline = []
  a.viewedTabs = []
  a.peerOpened = false
  a.checklistDone = []
  a.containment = []
  return a
}

describe('v73d: levels ride both wire projections', () => {
  test('toPublicAlert (socket alert:new path) keeps levels', () => {
    const a = buildAlert(ALERT_TEMPLATES[0])
    a.levels = ['L1', 'L2']
    const pub = toPublicAlert(a, visibilityPolicy('standard'))
    expect(pub.levels).toEqual(['L1', 'L2'])
    // the grading key stays gone
    expect((pub as unknown as Record<string, unknown>).groundTruth).toBeUndefined()
    expect((pub as unknown as Record<string, unknown>).templateKey).toBeUndefined()
  })

  test('redactAlert (REST state path) keeps levels pre- AND post-classification', () => {
    const pre = redactAlert({ ...platformFixture(), classification: undefined })
    expect(pre.levels).toEqual(['L1', 'L2'])
    expect(pre.templateKey).toBeUndefined()
    expect(pre.groundTruth).toBeUndefined()
    const post = redactAlert({ ...platformFixture(), classification: 'False Positive' })
    expect(post.levels).toEqual(['L1', 'L2'])
    expect(post.templateKey).toBeUndefined()
    expect(post.groundTruth).toBe(platformFixture().groundTruth)
  })
})

describe('v73d: level-fit coverage — every lane can fill', () => {
  test('every template maps to at least one analyst level', () => {
    const misses: string[] = []
    for (const t of ALERT_TEMPLATES) {
      const fit = levelsForKey(t.key)
      if (!fit || fit.length === 0) misses.push(t.key)
    }
    expect(misses).toEqual([])
  })

  test('all three lanes (L1/L2/L3) appear across the catalogue', () => {
    const seen = new Set<string>()
    for (const t of ALERT_TEMPLATES) for (const lv of levelsForKey(t.key)) seen.add(lv)
    expect(seen.has('L1')).toBeTrue()
    expect(seen.has('L2')).toBeTrue()
    expect(seen.has('L3')).toBeTrue()
  })

  test('level fit is shared across templates — no per-key fingerprint', () => {
    // the anti-leak property that makes shipping levels safe: each level
    // triple must cover several templates, so the tag alone cannot
    // identify which template (and thus ground truth) produced an alert
    const byTriple = new Map<string, number>()
    for (const t of ALERT_TEMPLATES) {
      const k = levelsForKey(t.key).join(',')
      byTriple.set(k, (byTriple.get(k) ?? 0) + 1)
    }
    const singletonTriples = [...byTriple.entries()].filter(([, n]) => n < 2)
    // a handful of L3-only hunts may be unique — the L1/L2 lanes may not be
    const l12Singletons = singletonTriples.filter(([k]) => k.includes('L1') || k.includes('L2'))
    expect(l12Singletons.length).toBe(0)
  })
})
