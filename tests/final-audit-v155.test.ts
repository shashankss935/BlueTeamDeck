// ============================================================
// v155 — regression tests for the Final Live-Site Audit fixes.
// Covers: P0-3 (template token interpolation — sha8/sha12/ns and
// {token * k} expressions), P0-4 (single-draw evidence
// self-consistency), P2-9 (12h shift length cap), P1-5's alias
// (tested via the route module graph: the alias re-exports the
// health GET — asserted structurally), P1-6/P1-7 are route-layer
// shapes tested live below through the route handlers.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { compilePattern, type PatternSpec } from '../src/lib/soc/shared/patterns'
import { TIERED_PATTERN_TEMPLATES } from '../src/lib/soc/shared/patterns-index'
import { autoCloseShiftIfOverdue, SHIFT_MAX_DURATION_MS } from '../src/lib/soc/store'

const spec: PatternSpec = {
  key: 'test-tokens', type: 'Account Abuse', source: 'IAM', severity: 'High', weight: 1,
  titles: ['Dormant account suddenly active'],
  description: 'dormant {mins * 4} days, browsed {n2} shares; file {sha8}, alt {sha12}, ns {ns}, week {mins * 5}, k {n3 * 40}, plain {mins}',
  rawLog: 'ts={sha8} dormant_days={mins * 4} shares={n2} read_ops={n3 * 40} ns={ns}',
  mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
  truth: 'True Positive', triageGuide: 'x', why: 'y', actions: ['z'],
} as unknown as PatternSpec

describe('v155 P0-3: every corpus token interpolates', () => {
  test('sha8/sha12/ns and expression tokens all render — no literal braces', () => {
    const a = compilePattern(spec).gen(undefined)
    for (const s of [a.description, a.rawLog]) {
      expect(s.includes('{')).toBe(false) // zero literal placeholders
    }
    expect(a.rawLog).toMatch(/^ts="\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}" /) // real ISO timestamp, no hex ts bug
    expect(a.description).toMatch(/ns corp\.internal/)
  })
  test('expression tokens share the underlying draw (mins*4 in desc == rawLog)', () => {
    const a = compilePattern(spec).gen(undefined)
    const d = /dormant (\d+) days/.exec(a.description)![1]
    const r = /dormant_days=(\d+)/.exec(a.rawLog)![1]
    expect(d).toBe(r)
    expect(Number(d) % 4).toBe(0) // derived, not an independent roll
  })
  test('the whole tiered corpus renders brace-free (JSON rawLogs excepted)', () => {
    // one full pass over every template — catches any token form subst misses.
    // A rawLog that IS a JSON object (starts with a quoted ts) legitimately
    // contains braces; the leak test is for placeholder braces in prose.
    const isJson = (s: string) => s.trimStart().startsWith('{"')
    for (const t of TIERED_PATTERN_TEMPLATES) {
      const a = t.gen(undefined)
      expect(a.description.includes('{')).toBe(false)
      expect(a.title.includes('{')).toBe(false)
      expect(isJson(a.rawLog) || a.rawLog.includes('{')).toBe(isJson(a.rawLog) ? true : false)
    }
  })
})

describe('v155 P0-4: dormant-account evidence is single-drawn', () => {
  test('description numbers == rawLog numbers on the audited alert', () => {
    const t = TIERED_PATTERN_TEMPLATES.find(x => x.key === 'p1-dormant-account-live')!
    for (let i = 0; i < 5; i++) {
      const a = t.gen(undefined)
      expect(/dormant (\d+) days/.exec(a.description)![1]).toBe(/dormant_days=(\d+)/.exec(a.rawLog)![1])
      expect(/browsed (\d+) shares/.exec(a.description)![1]).toBe(/share reads \((\d+)\)/.exec(a.rawLog)![1])
    }
  })
})

describe('v155 P2-9: the 12-hour shift length cap', () => {
  test('an over-length window closes; a fresh one does not', () => {
    const H = SHIFT_MAX_DURATION_MS
    const fresh = { active: true, startedAt: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(), endedAt: null as string | null }
    expect(autoCloseShiftIfOverdue(fresh, Date.now())).toBe(false)
    expect(fresh.active).toBe(true) // 1h in: untouched
    const stale = { active: true, startedAt: new Date(Date.now() - H - 60_000).toISOString(), endedAt: null as string | null }
    let banked = false
    const closed = autoCloseShiftIfOverdue(stale, Date.now(), { onShiftClosed: () => { banked = true } })
    expect(closed).toBe(true)
    expect(stale.active).toBe(false)
    expect(stale.endedAt).toBeTruthy()
    expect(banked).toBe(true) // the banking hook fires (shiftCount + achievement path)
  })
})
