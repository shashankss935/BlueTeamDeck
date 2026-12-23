// ============================================================
// v172 (P5) — competency matrix tests: levels derive ONLY from real
// completion data, evidence cites records, no-assessed stays 0.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { buildCompetencyMatrix, matrixSummary, LEVEL_LABELS } from '../src/lib/soc/competency'
import type { Progress } from '../src/lib/soc/store'

const progress = (quizScores: Record<string, number> = {}): Progress => ({
  xp: 0, totalTriages: 0, correctTriages: 0, escalations: 0, incidentsClosed: 0,
  playbooksUsed: 0, shiftCount: 0, guidedMode: true, streak: 0, bestStreak: 0,
  achievements: [], lessonsDone: [], quizScores,
}) as unknown as Progress

describe('v172 competency matrix', () => {
  test('a fresh learner reads all "not assessed" — nothing invented', () => {
    const m = buildCompetencyMatrix({ progress: progress(), labScores: {}, attempts: [], hunts: [], activity: { incidentsClosed: 0, totalTriages: 0, correctTriages: 0 } })
    expect(m.length).toBeGreaterThanOrEqual(6)
    for (const d of m) {
      expect([d.l1.level, d.l2.level, d.l3.level]).toEqual([0, 0, 0])
      // evidence exists but no fake records
      for (const c of [d.l1, d.l2, d.l3]) expect(c.evidence.every((e) => !/\d+/.test(e) || /0/.test(e))).toBe(true)
    }
  })

  test('triage level 3 requires 20+ verdicts at 70%+ accuracy', () => {
    const good = { progress: progress(), labScores: {}, attempts: [], hunts: [], activity: { incidentsClosed: 0, totalTriages: 25, correctTriages: 20 } } // 80%
    const triage = buildCompetencyMatrix(good)[0]!
    expect(triage.l1.level).toBe(3)
    expect(triage.l1.evidence.join(' ')).toContain('80% accuracy')
    const lowAcc = { ...good, activity: { incidentsClosed: 0, totalTriages: 25, correctTriages: 10 } } // 40%
    expect(buildCompetencyMatrix(lowAcc)[0]!.l1.level).toBe(2) // volume earns guided, not independent
  })

  test('5+ live verdicts earn guided (2); awareness (1) from the lesson', () => {
    const few = { progress: progress(), labScores: {}, attempts: [], hunts: [], activity: { incidentsClosed: 0, totalTriages: 6, correctTriages: 3 } }
    expect(buildCompetencyMatrix(few)[0]!.l1.level).toBe(2)
    const onlyLesson = { progress: progress({ 'soc101-m1-01': 5 }), labScores: {}, attempts: [], hunts: [], activity: { incidentsClosed: 0, totalTriages: 0, correctTriages: 0 } }
    expect(buildCompetencyMatrix(onlyLesson)[0]!.l1.level).toBe(1)
  })

  test('hunt L3 needs ≥1 TP AND ≥3 closed hunts (executed plans count via close gating)', () => {
    const strong = { progress: progress(), labScores: {}, attempts: [], hunts: [{ outcome: 'tp' }, { outcome: 'bp' }, { outcome: 'gap' }], activity: { incidentsClosed: 0, totalTriages: 0, correctTriages: 0 } }
    const hunt = buildCompetencyMatrix(strong).find((d) => d.skill.startsWith('Threat hunting'))!
    expect(hunt.l3.level).toBe(3)
    const oneTp = { ...strong, hunts: [{ outcome: 'tp' }] }
    expect(buildCompetencyMatrix(oneTp).find((d) => d.skill.startsWith('Threat hunting'))!.l3.level).toBe(2)
  })

  test('L2 incident handling: closed incidents ladder 1 → 2 → 3', () => {
    const mk = (n: number) => ({ progress: progress(), labScores: {}, attempts: [], hunts: [], activity: { incidentsClosed: n, totalTriages: 0, correctTriages: 0 } })
    const incident = (m: ReturnType<typeof mk>) => buildCompetencyMatrix(m).find((d) => d.skill.startsWith('Incident handling'))!
    expect(incident(mk(0)).l2.level).toBe(0)
    expect(incident(mk(1)).l2.level).toBe(2)
    expect(incident(mk(4)).l2.level).toBe(3)
  })

  test('detection engineering: attempts ladder by pass-rate', () => {
    const mk = (attempts: Array<{ mode: string; score: number; maxScore: number }>) => ({ progress: progress(), labScores: {}, attempts, hunts: [], activity: { incidentsClosed: 0, totalTriages: 0, correctTriages: 0 } })
    const det = (m: ReturnType<typeof mk>) => buildCompetencyMatrix(m).find((d) => d.skill.startsWith('Detection engineering'))!
    expect(det(mk([])).l3.level).toBe(0)
    expect(det(mk([{ mode: 'detection', score: 50, maxScore: 100 }])).l2.level).toBe(2)
    expect(det(mk([{ mode: 'detection', score: 80, maxScore: 100 }, { mode: 'detection', score: 85, maxScore: 100 }])).l3.level).toBe(3)
  })

  test('summary columns + weakest domain track the cells', () => {
    const m = buildCompetencyMatrix({ progress: progress(), labScores: {}, attempts: [], hunts: [], activity: { incidentsClosed: 0, totalTriages: 6, correctTriages: 3 } })
    const s = matrixSummary(m)
    expect(s.l1Avg).toBeGreaterThan(0)
    expect(LEVEL_LABELS.length).toBe(4)
    expect(LEVEL_LABELS[3]).toBe('independent')
    // all-zero matrix → no weakest
    const z = buildCompetencyMatrix({ progress: progress(), labScores: {}, attempts: [], hunts: [], activity: { incidentsClosed: 0, totalTriages: 0, correctTriages: 0 } })
    expect(matrixSummary(z).weakest).toBeNull()
  })
})
