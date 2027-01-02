// ============================================================
// CyberRange SOC — v30 feature tests (bun:test)
// #5 Daily Challenge · #10 Calibration · #11 Cold Cases
// #12 ATT&CK coverage · #6 Interview Grill
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'

/* ---------------- #5: Daily Challenge ---------------- */

import { dailySpec, dailySelection, streakOf, bestStreakOf, shareText, poolValid, type DailyRunLite } from '../src/lib/soc/daily'
import { dayNumberOf, localDateStr, computeCalibration, type CalibrationEntry } from '../src/lib/soc/insights'

describe('#5 Daily Challenge', () => {
  test('deterministic: same date → same scenario, across repeated calls', () => {
    const a = dailySpec('2026-11-06')
    for (let i = 0; i < 20; i++) {
      const b = dailySpec('2026-11-06')
      expect(b.key).toBe(a.key)
      expect(b.level).toBe(a.level)
      expect(b.mode).toBe(a.mode)
    }
  })

  test('different dates can differ (seed sanity across a week)', () => {
    const picks = new Set<string>()
    for (let d = 1; d <= 14; d++) {
      const ds = `2026-11-${String(d).padStart(2, '0')}`
      picks.add(dailySpec(ds).key)
    }
    expect(picks.size).toBeGreaterThan(1)
  })

  test('dayNumber: epoch day is #1, counts up', () => {
    expect(dayNumberOf('2026-11-06')).toBe(1)
    expect(dayNumberOf('2026-11-07')).toBe(2)
    expect(dayNumberOf('2026-12-06')).toBe(31)
    expect(dayNumberOf('2026-11-05')).toBe(1) // pre-epoch clamps to 1
  })

  test('selection carries the pin + the daily date', () => {
    const spec = dailySpec('2026-11-08')
    const sel = dailySelection(spec)
    expect(sel.templateKey).toBe(spec.key)
    expect(sel.daily).toBe('2026-11-08')
    expect(['standard', 'intermediate', 'advanced']).toContain(sel.difficulty)
  })

  test('curated pool is fully valid (keys, levels, modes, lengths)', () => {
    expect(poolValid()).toEqual([])
  })

  test('streak: consecutive days count, gap breaks, yesterday grace', () => {
    const mk = (date: string): DailyRunLite => ({ date, pct: 80, score: 80, maxScore: 100, hintsUsed: 0, durationSec: 300, scenarioKey: 'x', level: 'L1', mode: 'guided', dayNumber: 1 })
    // today done
    expect(streakOf([mk('2026-11-06')], '2026-11-06')).toBe(1)
    // three in a row ending today
    expect(streakOf([mk('2026-11-04'), mk('2026-11-05'), mk('2026-11-06')], '2026-11-06')).toBe(3)
    // today NOT done but yesterday was → streak survives (grace)
    expect(streakOf([mk('2026-11-05')], '2026-11-06')).toBe(1)
    // missed a full day → dead
    expect(streakOf([mk('2026-11-04')], '2026-11-06')).toBe(0)
    // nothing at all
    expect(streakOf([], '2026-11-06')).toBe(0)
    // gap in the middle counts only the tail
    expect(streakOf([mk('2026-11-02'), mk('2026-11-05'), mk('2026-11-06')], '2026-11-06')).toBe(2)
  })

  test('best streak over history', () => {
    const mk = (date: string): DailyRunLite => ({ date, pct: 80, score: 80, maxScore: 100, hintsUsed: 0, durationSec: 300, scenarioKey: 'x', level: 'L1', mode: 'guided', dayNumber: 1 })
    expect(bestStreakOf([mk('2026-11-01'), mk('2026-11-02'), mk('2026-11-03'), mk('2026-11-06')])).toBe(3)
    expect(bestStreakOf([])).toBe(0)
  })

  test('share card is a compact multi-line text with medal + streak', () => {
    const spec = dailySpec('2026-11-06')
    const txt = shareText(spec, { date: spec.date, pct: 94, score: 94, maxScore: 100, hintsUsed: 2, durationSec: 512, scenarioKey: spec.key, level: spec.level, mode: spec.mode, dayNumber: spec.dayNumber }, 5)
    const lines = txt.split('\n')
    expect(lines.length).toBe(4)
    expect(lines[0]).toContain('BlueTeamDeck Daily #') // v209 rebrand
    expect(lines[2]).toContain('94%')
    expect(lines[3]).toContain('5-day streak')
  })

  test('localDateStr shape', () => {
    expect(localDateStr(new Date(2026, 10, 6))).toBe('2026-11-06')
    expect(localDateStr(new Date(2026, 0, 3))).toBe('2026-01-03')
  })
})

/* ---------------- #10: Calibration ---------------- */

describe('#10 Calibration', () => {
  const e = (correct: boolean, confidence: number, category = 'Email Security'): CalibrationEntry =>
    ({ t: new Date().toISOString(), category, technique: 'T1566', correct, confidence })

  test('empty log → zeroed report', () => {
    const r = computeCalibration([])
    expect(r.n).toBe(0)
    expect(r.bias).toBe(0)
    expect(r.bands).toEqual([])
  })

  test('perfectly calibrated: 80% confident, 80% right → bias 0', () => {
    const entries = [
      ...Array.from({ length: 8 }, () => e(true, 80)),
      ...Array.from({ length: 2 }, () => e(false, 80)),
    ]
    const r = computeCalibration(entries)
    expect(r.n).toBe(10)
    expect(r.accuracy).toBe(80)
    expect(r.meanConfidence).toBe(80)
    expect(r.bias).toBe(0)
  })

  test('overconfidence detected: 95% confident, 50% right → bias +45', () => {
    const entries = [
      ...Array.from({ length: 5 }, () => e(true, 95)),
      ...Array.from({ length: 5 }, () => e(false, 95)),
    ]
    const r = computeCalibration(entries)
    expect(r.accuracy).toBe(50)
    expect(r.bias).toBe(45)
    expect(r.brier).toBeGreaterThan(0.2) // badly miscalibrated
  })

  test('confidence is clamped to [50,100] and junk-safe', () => {
    const r = computeCalibration([e(true, 250), e(false, 1), e(true, NaN)])
    expect(r.meanConfidence).toBeGreaterThanOrEqual(50)
    expect(r.meanConfidence).toBeLessThanOrEqual(100)
  })

  test('bands bucket by stated confidence and report actual accuracy', () => {
    const entries = [
      ...Array.from({ length: 3 }, () => e(true, 55)),   // 50-59 band, 100% acc
      ...Array.from({ length: 2 }, () => e(false, 85)),  // 80-89 band, 0% acc
    ]
    const r = computeCalibration(entries)
    const b55 = r.bands.find((b) => b.label === '50-59')!
    const b85 = r.bands.find((b) => b.label === '80-89')!
    expect(b55.n).toBe(3)
    expect(b55.acc).toBe(100)
    expect(b85.n).toBe(2)
    expect(b85.acc).toBe(0)
  })

  test('per-category bias surfaces the overconfident category', () => {
    const entries = [
      ...Array.from({ length: 4 }, () => e(false, 90, 'Identity Security')), // over by ~90
      ...Array.from({ length: 4 }, () => e(true, 55, 'Network Security')),  // roughly fine
    ]
    const r = computeCalibration(entries)
    const id = r.byCategory.find((c) => c.category === 'Identity Security')!
    expect(id.bias).toBeGreaterThanOrEqual(80)
  })
})

/* ---------------- #11: Cold Cases ---------------- */

import { sealCandidates, rankForSeal, reopenTransform, alertToSnapshot, COLD_CASE_CAP } from '../src/lib/soc/coldcase'
import { buildAlert, ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'

describe('#11 Cold Cases', () => {
  const tpl = (key: string) => ALERT_TEMPLATES.find((t) => t.key === key)!

  test('unclassified alerts with a templateKey are sealed — MIXED verdicts (v216 BATCH 4): TP, BTP and FP all seal', () => {
    const tp = { ...buildAlert(tpl('c2-beacon')), templateKey: 'c2-beacon' } as never as Record<string, unknown>
    const fp = { ...buildAlert(tpl('batch-logins')), templateKey: 'batch-logins' } as never as Record<string, unknown>
    const classified = { ...tp, classification: 'True Positive' }
    const keyless = { ...tp, templateKey: undefined }
    const out = sealCandidates([tp, fp, classified, keyless] as never)
    // the drawer is mixed-verdict by design: both the TP and the FP seal
    expect(out.length).toBe(2)
    expect((out[0] as unknown as Record<string, unknown>).templateKey).toBe('c2-beacon')
    expect((out[1] as unknown as Record<string, unknown>).templateKey).toBe('batch-logins')
  })

  test('Critical outranks Medium at seal time; older first within a tier', () => {
    const crit = { id: 'a', title: 't', severity: 'Critical', groundTruth: 'True Positive', createdAt: '2026-11-06T10:00:00Z' }
    const med = { id: 'b', title: 't', severity: 'Medium', groundTruth: 'True Positive', createdAt: '2026-11-05T10:00:00Z' }
    const medOlder = { id: 'c', title: 't', severity: 'Medium', groundTruth: 'True Positive', createdAt: '2026-11-04T10:00:00Z' }
    const ranked = [med, crit, medOlder].sort((x, y) => rankForSeal(x) - rankForSeal(y))
    expect(ranked[0]!.id).toBe('crit' === 'crit' ? 'a' : 'a')
    expect(ranked[1]!.id).toBe('c') // older Medium before newer
  })

  test('reopen transform: new id, prefixed title, retro intel hit attached', () => {
    const snap = alertToSnapshot({ ...buildAlert(tpl('c2-beacon')), status: 'New', triageNotes: [], timeline: [], viewedTabs: [], peerOpened: false, checklistDone: [], containment: [] } as never)
    expect((snap as unknown as Record<string, unknown>).status).toBeUndefined() // queue state stripped
    const fresh = reopenTransform(snap)
    expect(fresh.id).not.toBe(snap.id)
    expect(fresh.id.startsWith('COLD-')).toBe(true)
    expect(fresh.title).toBe(`Cold case reopened: ${snap.title}`)
    const retro = fresh.enrichment.intelHits.find((h) => h.source.includes('retro'))
    expect(retro).toBeTruthy()
    expect(retro!.verdict).toContain('retrospective')
    expect(retro!.confidence).toBe('Medium')
  })

  test('archive is capped', () => {
    expect(COLD_CASE_CAP).toBeLessThanOrEqual(12)
  })
})

/* ---------------- #12: ATT&CK coverage ---------------- */

import { buildAttackMap, drillTargetFor } from '../src/lib/soc/attack-map'
import { ALERT_TEMPLATES as TPLS } from '../src/lib/soc/shared/templates'

describe('#12 ATT&CK coverage map', () => {
  test('every catalog technique appears in the matrix', () => {
    const map = buildAttackMap({})
    const inMap = new Set(map.columns.flatMap((c) => c.cells.map((x) => x.mitreId)))
    const inCatalog = new Set(TPLS.map((t) => t.gen().mitreId))
    for (const id of inCatalog) expect(inMap.has(id)).toBe(true)
    expect(map.techniqueCount).toBe(inCatalog.size)
  })

  test('counts come from the log; touched/total computed', () => {
    const someId = TPLS[0]!.gen().mitreId
    const map = buildAttackMap({ [someId]: 7 })
    expect(map.touchedCount).toBe(1)
    expect(map.totalEvents).toBe(7)
    const cell = map.columns.flatMap((c) => c.cells).find((x) => x.mitreId === someId)!
    expect(cell.count).toBe(7)
  })

  test('cells carry drillable template keys', () => {
    const map = buildAttackMap({})
    for (const cell of map.columns.flatMap((c) => c.cells)) {
      expect(cell.templates.length).toBeGreaterThan(0)
      const target = drillTargetFor(cell)
      expect(target).toBeTruthy()
      // the drill target must be a real template key (chains not required)
      expect(TPLS.some((t) => t.key === target)).toBe(true)
    }
  })

  test('tactics are in kill-chain display order', () => {
    const map = buildAttackMap({})
    const tactics = map.columns.map((c) => c.tactic)
    const ORDER = ['Reconnaissance', 'Resource Development', 'Initial Access', 'Execution', 'Persistence', 'Privilege Escalation', 'Stealth', 'Defense Impairment', 'Credential Access', 'Discovery', 'Lateral Movement', 'Collection', 'Command and Control', 'Exfiltration', 'Impact', 'Inhibit Response Function', 'Impair Process Control']
    const idx = tactics.map((t) => ORDER.indexOf(t))
    for (const i of idx) expect(i).toBeGreaterThanOrEqual(0) // every tactic known
    for (let i = 1; i < idx.length; i++) expect(idx[i]!).toBeGreaterThanOrEqual(idx[i - 1]!)
  })
})

/* ---------------- #6: Interview Grill ---------------- */

import { buildQuestions, fallbackScore, interviewVerdict, type InterviewAttemptCtx } from '../src/lib/soc/interview'

describe('#6 Interview Grill', () => {
  const ctx = {
    attempts: [
      {
        id: 'a1', scenarioKey: 'phish-to-c2', title: 'Phish To C2', level: 'L2', mode: 'ir', pct: 61, hintsUsed: 2,
        decisions: [
          { id: 'd1', kind: 'classify', verdict: 'incorrect', earned: 0, max: 10 },
          { id: 'd2', kind: 'timeline-order', verdict: 'partial', earned: 4, max: 8 },
          { id: 'd3', kind: 'summary', verdict: 'correct', earned: 9, max: 10 },
        ],
      } as InterviewAttemptCtx[],
    ],
    weakestSkill: 'timeline',
  }

  test('defend-a-call questions anchor to REAL graded misses', () => {
    const qs = buildQuestions(ctx)
    const defends = qs.filter((q) => q.kind === 'defend-call')
    expect(defends.length).toBe(2)
    expect(defends[0]!.prompt).toContain('Phish To C2')
    expect(defends[0]!.prompt).toContain('disposition call')
    expect(defends[0]!.prompt).toContain('incorrect')
  })

  test('weak-skill probe names the actual weakest skill', () => {
    const qs = buildQuestions(ctx)
    const weak = qs.find((q) => q.kind === 'weak-skill')
    expect(weak).toBeTruthy()
    expect(weak!.prompt.toLowerCase()).toContain('timeline')
  })

  test('session has 5 questions with ids, rubrics and points', () => {
    const qs = buildQuestions(ctx)
    expect(qs.length).toBe(5)
    expect(new Set(qs.map((q) => q.id)).size).toBe(5)
    for (const q of qs) {
      expect(q.rubric.length).toBeGreaterThan(3)
      expect(q.points).toBeGreaterThan(0)
      expect(q.goodAnswer.length).toBeGreaterThan(40)
    }
  })

  test('no attempts → still a full session (unanchored questions)', () => {
    const qs = buildQuestions({ attempts: [], weakestSkill: null })
    expect(qs.length).toBeGreaterThanOrEqual(4)
    expect(qs.some((q) => q.kind === 'defend-call')).toBe(false)
  })

  test('fallback scorer: one-liner floors, rubric hits lift', () => {
    const q = buildQuestions(ctx)[0]!
    const thin = fallbackScore(q, 'escalate it')
    expect(thin.score).toBeLessThanOrEqual(20)
    const rich = fallbackScore(q, 'I weighed the raw log evidence on the endpoint tab, and because the hash was unknown I would now check the intel tab too — the artifact I missed was the domain.')
    expect(rich.score).toBeGreaterThan(thin.score)
    expect(rich.score).toBeGreaterThan(50)
  })

  test('verdict tiers', () => {
    expect(interviewVerdict(90, 5, 5).tone).toBe('good')
    expect(interviewVerdict(75, 5, 5).tone).toBe('ok')
    expect(interviewVerdict(55, 5, 5).tone).toBe('warn')
    expect(interviewVerdict(30, 5, 5).tone).toBe('bad')
    expect(interviewVerdict(90, 2, 5).line).toContain('still in session')
  })
})
