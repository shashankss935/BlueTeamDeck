// ============================================================
// v169 (P4) — SIEM fill-in-the-blank drill tests: grading accepts
// alternates, rejects wrong fills WITHOUT leaking the answer, and a
// completed drill assembles into a query that actually runs.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { SIEM_DRILLS, gradeBlank, gradeDrill, assembleQuery, type SiemDrill, type QueryableAlert } from '../src/lib/soc/siem-drill'
import { runSiemQuery } from '../src/lib/soc/shared/siem-query'

function pool(): QueryableAlert[] {
  return [
    { id: 'A1', type: 'auth', source: 'auth', severity: 'Critical', status: 'Failed', srcIP: '10.0.0.5', dstIP: '10.0.0.1', hostname: 'wks-1', username: 'jdoe', rawLog: 'auth failed login jdoe', createdAt: '2026-12-04T02:00:00Z' },
    { id: 'A2', type: 'net', source: 'net', severity: 'High', status: 'OK', srcIP: '10.0.0.9', dstIP: '198.51.100.23', hostname: 'wks-2', username: 'asmith', rawLog: 'beacon 60s', createdAt: '2026-12-04T02:05:00Z' },
    { id: 'A3', type: 'auth', source: 'auth', severity: 'Medium', status: 'OK', srcIP: '10.0.0.5', dstIP: '10.0.0.2', hostname: 'wks-1', username: 'jdoe', rawLog: 'login ok', createdAt: '2026-12-04T02:10:00Z' },
  ] as unknown as QueryableAlert[]
}

const drill = (id: string): SiemDrill => SIEM_DRILLS.find((d) => d.id === id)!

describe('SIEM drill grading', () => {
  test('five drills across L1→L3 with goals, templates and hints', () => {
    expect(SIEM_DRILLS.length).toBe(5)
    for (const d of SIEM_DRILLS) {
      expect(d.goal.length).toBeGreaterThan(20)
      expect(d.template).toContain('___')
      expect(d.blanks.length).toBeGreaterThanOrEqual(1)
      for (const b of d.blanks) expect(b.hint.length).toBeGreaterThan(5)
    }
    expect(new Set(SIEM_DRILLS.map((d) => d.level))).toEqual(new Set(['L1', 'L2', 'L3']))
  })

  test('correct fill passes; alternates accepted; wrong fill NEVER reveals the answer', () => {
    const b = drill('drill-sev-count').blanks[0]!
    expect(gradeBlank(b, 'count').correct).toBe(true)
    expect(gradeBlank(b, '  COUNT  ').correct).toBe(true) // case/padding canonicalized
    const wrong = gradeBlank(b, 'sum')
    expect(wrong.correct).toBe(false)
    // hint says the concept WITHOUT the literal answer word
    expect(wrong.feedback).toContain('aggregation')
    expect(wrong.feedback).not.toMatch(/\\bcount\\b/i)
  })

  test('alternates list: severity vs sev both grade correct', () => {
    const b = drill('drill-critical-only').blanks[0]!
    expect(gradeBlank(b, 'severity').correct).toBe(true)
    expect(gradeBlank(b, 'sev').correct).toBe(true)
    expect(gradeBlank(b, 'host').correct).toBe(false)
  })

  test('a fully-correct drill assembles into a query that RUNS on the pool', () => {
    const d = drill('drill-sev-count')
    const g = gradeDrill(d, ['count', 'severity'], pool())
    expect(g.allCorrect).toBe(true)
    expect(g.assembled).toBe('index=* | stats count by severity')
    expect(g.runs).toBe(true)
    expect(g.matched).toBeGreaterThanOrEqual(1)
  })

  test('any wrong blank blocks the run (no partial assembly)', () => {
    const d = drill('drill-sev-count')
    const g = gradeDrill(d, ['count', 'host'], pool())
    expect(g.allCorrect).toBe(false)
    expect(g.runs).toBe(false)
    expect(g.blanks[1]!.correct).toBe(false)
  })

  test('assembleQuery fills in order; gradeDrill checks the behavioral effect', () => {
    expect(assembleQuery('query a=___ b=___', ['x', 'y'])).toBe('query a=x b=y')
    const d = drill('drill-top-hosts')
    const g = gradeDrill(d, ['count'], pool())
    expect(g.allCorrect).toBe(true)
    // sort by -count actually orders the stats table
    const r = runSiemQuery(pool(), g.assembled)
    expect(r.ok).toBe(true)
  })
})
