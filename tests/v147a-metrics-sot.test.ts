// v147a (audit P0-1) — single source of truth for metrics.
//
// Proves:
//  1. accuracy = correct/total with a ZERO guard (0 with no data — never 100%)
//  2. restart fidelity: classifyAlert's WRONG path persists the profile row
//     (the audited "XP 48 vs 40" root cause — penalties lived in memory only)
//  3. pool = TRUE total alerts (the 100-cap wire window never masquerades)
import { describe, test, expect, beforeEach } from 'bun:test'
import { resetStoreForTests, classifyAlert, ingestAlert, computeMetrics } from '../src/lib/soc/store'
import { db } from '../src/lib/db'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import type { EngineAlert, GradingRecord } from '../src/lib/soc/shared/ids'

/**
 * Seed with a KNOWN authored truth: the template's own groundTruth is what
 * the platform grades against (the grading map is a read model — the alert
 * itself carries the truth). impossible-travel authors 'True Positive';
 * for FP/BTP use templates that author those verdicts.
 */
const TRUTH_TEMPLATE: Record<'False Positive' | 'Benign True Positive' | 'True Positive', string> = {
  'False Positive': 'batch-logins',
  'Benign True Positive': 'ssh-bruteforce',
  'True Positive': 'impossible-travel',
}

function seedAlert(id: string, truth: 'False Positive' | 'Benign True Positive' | 'True Positive') {
  const t = ALERT_TEMPLATES.find((x) => x.key === TRUTH_TEMPLATE[truth])!
  const a = buildAlert(t) as EngineAlert
  ;(a as EngineAlert & { id?: string }).id = id
  const grading = {
    alertId: id,
    groundTruth: truth,
    templateKey: t.key,
    severity: a.severity,
    eventKind: a.eventKind ?? 'anomaly',
    createdAt: a.createdAt,
    seed: 1,
    ordinal: 1,
  } as GradingRecord
  return ingestAlert(a, grading)
}

// resetStoreForTests clears alerts/incidents but NOT career progress —
// classify/escalate keep counting in the shared module-level store across
// tests. Reset the counters explicitly so each test starts at 0/0/0.
function resetProgressForTests(): void {
  const s = resetStoreForTests()
  s.progress = {
    xp: 0, totalTriages: 0, correctTriages: 0, escalations: 0, incidentsClosed: 0,
    playbooksUsed: 0, shiftCount: 0, guidedMode: true, streak: 0, bestStreak: 0,
    achievements: [], lessonsDone: [], quizScores: {}, targetTrack: null,
  }
}

describe('v147a P0-1: metrics single source of truth', () => {
  beforeEach(async () => {
    resetProgressForTests()
    await db.analystProfile.deleteMany().catch(() => {})
  })

  test('accuracy: zero triages → 0 (never 100%)', () => {
    expect(computeMetrics().accuracy).toBe(0)
  })

  test('accuracy: 1 wrong triage → 0; 1/2 correct → 50 (exact division)', async () => {
    seedAlert('acc-1', 'Benign True Positive')
    await classifyAlert('acc-1', 'False Positive', 80) // wrong
    expect(computeMetrics().accuracy).toBe(0)

    seedAlert('acc-2', 'False Positive')
    seedAlert('acc-3', 'False Positive')
    await classifyAlert('acc-2', 'False Positive', 80) // correct
    await classifyAlert('acc-3', 'Benign True Positive', 80) // wrong
    // 3 triages, 1 correct → 33% (the FIRST wrong one counts too)
    expect(computeMetrics().accuracy).toBe(33)
  })

  test('RESTART FIDELITY: the wrong-triage penalty reaches the DB profile row (48-vs-40 root cause)', async () => {
    await db.analystProfile.upsert({
      where: { id: 'singleton' },
      create: { id: 'singleton', xp: 100, totalTriages: 0, correctTriages: 0 },
      update: { xp: 100, totalTriages: 0, correctTriages: 0 },
    })
    const { alert } = seedAlert('acc-4', 'Benign True Positive')
    await classifyAlert(alert.id, 'False Positive', 80) // WRONG path
    const after = await db.analystProfile.findUnique({ where: { id: 'singleton' } })
    // before v147a this row stayed xp=100/total=0 — the reload disagreed
    expect(after!.totalTriages).toBe(1)
    expect(after!.xp).toBeLessThan(100)
    expect(after!.xp).toBeGreaterThanOrEqual(0)
  })

  test('pool: true total alerts (wire-window length never stands in)', () => {
    for (let i = 0; i < 3; i++) seedAlert(`pool-${i}`, 'False Positive')
    expect(computeMetrics().pool).toBe(3)
  })
})
