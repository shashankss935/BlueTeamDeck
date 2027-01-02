// ============================================================
// v213 G-series — exam standards suite.
//
// G1 · level-relative pass marks: L1 70% / L2 60% / L3 50%
//      (Security+/CySA+/SC-200 style), with the scaled-score
//      pass line fixed at 750 for every level and the PBQ gate
//      (≥60% of performance points) at every level.
// G2 · distractor balance: every certification bank spreads the
//      correct answer across A–D within ±5pp of 25% (20–30% each),
//      deterministically, content-preserving.
// G6 · server-side prerequisite gates: later modules stay locked
//      until every true prior is complete OR tested out (assessment
//      ≥4/5); the first module is never gated; the assessment IS
//      the test-out door for the next module.
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  PASS_PCT_BY_LEVEL, PASS_PCT, PBQ_SECTION_PASS_PCT, passPctForLevel, paperLevel,
  passedExam, scaledScoreOf, cooldownState,
} from '../src/lib/soc/pbq/exam-shape'
import { answerBandOk, enforceAnswerBand } from '../src/lib/soc/exam-balance'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import { ACADEMY_EXAM_META } from '../src/lib/soc/academy-exam-meta'
import { examPassed, type ProgressView } from '../src/lib/soc/academy-progress'
import { examPassedFromProgress } from '../src/lib/soc/academy-exam-registry'
import { gateLesson, gateModuleAssessment } from '../src/lib/soc/academy-prereq-gate'
import { trackExtras } from '../src/lib/soc/academy-modules'
import { rewindKey } from '../src/lib/soc/academy-quiz-types'
import { ASSESS_PASS } from '../src/lib/soc/academy-progress'
import { completeQuiz } from '../src/lib/soc/store'
import type { Actor } from '../src/lib/soc/auth'
import type { ExamQuestion } from '../src/lib/soc/academy-types'

// ---------------- G1: level-relative pass marks ----------------
describe('G1: level-relative pass marks', () => {
  test('the bands: L1 70% (65–75), L2 60% (55–65), L3 50% (45–60)', () => {
    expect(PASS_PCT_BY_LEVEL.L1).toBe(0.70)
    expect(PASS_PCT_BY_LEVEL.L1).toBeGreaterThanOrEqual(0.65)
    expect(PASS_PCT_BY_LEVEL.L1).toBeLessThanOrEqual(0.75)
    expect(PASS_PCT_BY_LEVEL.L2).toBe(0.60)
    expect(PASS_PCT_BY_LEVEL.L2).toBeGreaterThanOrEqual(0.55)
    expect(PASS_PCT_BY_LEVEL.L2).toBeLessThanOrEqual(0.65)
    expect(PASS_PCT_BY_LEVEL.L3).toBe(0.50)
    expect(PASS_PCT_BY_LEVEL.L3).toBeGreaterThanOrEqual(0.45)
    expect(PASS_PCT_BY_LEVEL.L3).toBeLessThanOrEqual(0.60)
    expect(passPctForLevel('L2')).toBe(0.6)
    // the tier gates sit at their own tier
    expect(paperLevel('L1', null)).toBe('L1')
    expect(paperLevel('L2', null)).toBe('L2')
    expect(paperLevel('L3', null)).toBe('L3')
    // an explicit paper level wins over the tier
    expect(paperLevel('L2', 'L1')).toBe('L1')
    expect(PASS_PCT).toBe(0.7) // the L1 default / legacy line
  })

  test('the PBQ gate holds at every level', () => {
    expect(PBQ_SECTION_PASS_PCT).toBe(0.6)
    // L3: 52% overall passes the L3 line… but a failed PBQ section fails it
    expect(passedExam({ earned: 52, possible: 100 }, { earned: 8, possible: 16 }, 0.5)).toBe(false)
    expect(passedExam({ earned: 52, possible: 100 }, { earned: 10, possible: 16 }, 0.5)).toBe(true)
    // L2: 60% line
    expect(passedExam({ earned: 61, possible: 100 }, null, 0.6)).toBe(true)
    expect(passedExam({ earned: 59, possible: 100 }, null, 0.6)).toBe(false)
    // L1 default stays 70
    expect(passedExam({ earned: 70, possible: 100 }, null)).toBe(true)
    expect(passedExam({ earned: 69.9, possible: 100 }, null)).toBe(false)
  })

  test('G4 scaling: 750 = the pass line at EVERY level', () => {
    // L1
    expect(scaledScoreOf(70, 100, 0.7)).toBe(750)
    expect(scaledScoreOf(100, 100, 0.7)).toBe(900)
    expect(scaledScoreOf(0, 100, 0.7)).toBe(100)
    // L2 — the same 60% raw now reads 750
    expect(scaledScoreOf(60, 100, 0.6)).toBe(750)
    expect(scaledScoreOf(100, 100, 0.6)).toBe(900)
    expect(scaledScoreOf(0, 100, 0.6)).toBe(100)
    // L3 — 50% raw reads 750
    expect(scaledScoreOf(50, 100, 0.5)).toBe(750)
    expect(scaledScoreOf(100, 100, 0.5)).toBe(900)
    // a fixed raw % reads HIGHER at higher levels (industrial realism)
    expect(scaledScoreOf(55, 100, 0.5)).toBeGreaterThan(scaledScoreOf(55, 100, 0.7))
  })

  test('the pass evaluators are level-aware on the v2 raw percentage', () => {
    // medium = the L2 gate → 60 passes
    const l2: ProgressView = { lessonsDone: [], quizScores: { 'exam:medium:v2': 60 } }
    expect(examPassed('medium', l2)).toBe(true)
    expect(examPassed('medium', { lessonsDone: [], quizScores: { 'exam:medium:v2': 59 } })).toBe(false)
    // hard = the L3 gate → 50 passes
    expect(examPassed('hard', { lessonsDone: [], quizScores: { 'exam:hard:v2': 50 } })).toBe(true)
    expect(examPassed('hard', { lessonsDone: [], quizScores: { 'exam:hard:v2': 49 } })).toBe(false)
    // easy stays L1 → 70
    expect(examPassed('easy', { lessonsDone: [], quizScores: { 'exam:easy:v2': 70 } })).toBe(true)
    expect(examPassed('easy', { lessonsDone: [], quizScores: { 'exam:easy:v2': 60 } })).toBe(false)
    // cloud/det/cti tier L3 → 50
    expect(examPassedFromProgress('cloud', { 'exam:cloud:v2': 50 })).toBe(true)
    expect(examPassedFromProgress('cti', { 'exam:cti:v2': 49 })).toBe(false)
    // wire tier L2 base → 60
    expect(examPassedFromProgress('wire', { 'exam:wire:v2': 60 })).toBe(true)
    // wire L1 PAPER (variant key) is a shared-pool LEVEL CHECK, not a
    // certification — even a perfect variant score never passes the exam
    const wireL1: ProgressView = { lessonsDone: [], quizScores: { 'exam:wire@L1:v2': 70 } }
    expect(examPassed('wire', wireL1)).toBe(false)
    expect(examPassed('wire', { lessonsDone: [], quizScores: { 'exam:wire@L1:v2': 100 } })).toBe(false)
    // legacy raw-count fallbacks unchanged
    expect(examPassedFromProgress('easy', { 'exam:easy': 77 })).toBe(true)
  })

  test('the cooldown rule is untouched by G1 (C2 regression)', () => {
    const now = Date.now(), h = 3600_000
    expect(cooldownState([
      { passed: false, startedAtMs: now - 1 * h },
      { passed: false, startedAtMs: now - 2 * h },
    ]).blocked).toBe(true)
    expect(cooldownState([{ passed: false, startedAtMs: now - 1 * h }]).blocked).toBe(false)
  })
})

// ---------------- G2: distractor balance ----------------
describe('G2: distractor balance ±5pp across A–D', () => {
  test('every certification bank is in the 20–30% band', () => {
    for (const exam of SOC_EXAMS) {
      const c = [0, 0, 0, 0]
      for (const q of exam.questions) c[q.answer]++
      const n = exam.questions.length
      expect(answerBandOk(c, n)).toBe(true)
      for (let l = 0; l < 4; l++) {
        const pct = c[l] / n
        expect(pct).toBeGreaterThanOrEqual(0.2 - 1e-9)
        expect(pct).toBeLessThanOrEqual(0.3 + 1e-9)
      }
    }
  })

  test('enforceAnswerBand is deterministic, idempotent, content-preserving', () => {
    // build a deliberately skewed 40-question bank: 60% A, 5% B
    const mk = (i: number, answer: number): ExamQuestion => ({
      topic: 't', q: `q${i}`, options: ['w1', 'w2', 'w3', 'w4'], answer,
      explain: 'e'.repeat(30),
    })
    const skewed: ExamQuestion[] = []
    for (let i = 0; i < 40; i++) skewed.push(mk(i, i % 20 === 0 ? 1 : i % 20 === 5 ? 2 : i % 20 === 10 ? 3 : 0))
    const fixed = enforceAnswerBand(skewed)
    const counts = [0, 0, 0, 0]
    for (const q of fixed) counts[q.answer]++
    expect(answerBandOk(counts, 40)).toBe(true)
    // deterministic
    expect(enforceAnswerBand(skewed)).toEqual(fixed)
    // idempotent
    expect(enforceAnswerBand(fixed)).toEqual(fixed)
    // content-preserving: same question texts, same option SETS (as multisets)
    for (let i = 0; i < 40; i++) {
      expect(fixed[i]!.q).toBe(skewed[i]!.q)
      expect([...fixed[i]!.options].sort()).toEqual([...skewed[i]!.options].sort())
      expect(fixed[i]!.options[fixed[i]!.answer]).toBe(skewed[i]!.options[skewed[i]!.answer]) // the correct OPTION TEXT survived the move
    }
  })

  test('the meta blurbs state the honest level pass lines (U4 discipline)', () => {
    for (const meta of ACADEMY_EXAM_META) {
      if (meta.id === 'easy') expect(meta.blurb).toContain('70% overall (L1 paper)')
      if (meta.id === 'medium') expect(meta.blurb).toContain('60% overall (L2 paper)')
      if (meta.id === 'hard') expect(meta.blurb).toContain('50% overall (L3 paper)')
      if (['wire', 'cloud', 'det', 'cti'].includes(meta.id)) {
        expect(meta.blurb).toContain('70% at L1, 60% at L2, 50% at L3')
      }
    }
  })
})

// ---------------- G6: server-side prerequisite gates ----------------
describe('G6: server-side prerequisite gates (test-out path)', () => {
  const modules = trackExtras('SOC-101')?.modules ?? []
  const m0 = modules[0]!
  const mid = modules[5]!
  const last = modules[modules.length - 1]!
  const midLesson = mid.lessonIds[0]!
  const lastLesson = last.lessonIds[0]!
  // v218 (post-recycle determinism fix): the state-machine tests below
  // used the ANONYMOUS path (actor null → the shared singleton snapshot),
  // which made them order-dependent — any earlier test file in the same
  // bun process that credits priors via completeQuiz(…, null) (e.g.
  // exam-attempt-shuffle-u2's beforeAll) pre-populated the shared
  // snapshot and "empty progress" stopped being empty. The same gate,
  // the same real earning path, now run against a DEDICATED per-user
  // actor: a fresh slice is guaranteed regardless of file order, and
  // the credits accumulate in the actor's own namespace. The id is
  // unique PER RUN (pid + timestamp): the credits persist in the db
  // across the run's own tests but never leak into the next run.
  const G6_ACTOR: Actor = { id: `g6-gate-${process.pid}-${Date.now()}`, username: 'g6-gate-actor' }

  test('empty progress: a later module lesson is LOCKED with the honest why + test-out message', async () => {
    const v = await gateLesson(midLesson, G6_ACTOR)
    expect(v.ok).toBe(false)
    expect(v.message).toContain('is locked')
    expect(v.message).toContain(m0.title) // names the module that comes first
    expect(v.message).toContain(`≥${ASSESS_PASS}/5`) // states the test-out bar
  })

  test('the FIRST module\'s lessons are never gated (nothing precedes them)', async () => {
    const v = await gateLesson(m0.lessonIds[0]!, null)
    expect(v.ok).toBe(true)
  })

  test('unknown lesson ids fall through ungated (the route 404 owns them)', async () => {
    expect((await gateLesson('no-such-lesson-404', null)).ok).toBe(true)
  })

  test('test-out credit (completeQuiz assessment 5/5) for the true priors opens the mid lesson', async () => {
    for (let i = 0; i < 5; i++) await completeQuiz(rewindKey(modules[i]!.id), 5, 5, 0, G6_ACTOR)
    const v = await gateLesson(midLesson, G6_ACTOR)
    expect(v.ok).toBe(true)
  })

  test('a module assessment IS the test-out door: attemptable once ITS priors are credited', async () => {
    // mid's own module need not be complete — its assessment is how you
    // test out of it INTO the next module.
    expect((await gateModuleAssessment(mid.id, G6_ACTOR)).ok).toBe(true)
    // but the LAST module's assessment stays locked (mid..prior uncredited)
    const v = await gateModuleAssessment(last.id, G6_ACTOR)
    expect(v.ok).toBe(false)
    expect(v.message).toContain('is locked')
  })

  test('the last module opens once every earlier module is tested out', async () => {
    for (let i = 5; i < modules.length - 1; i++) await completeQuiz(rewindKey(modules[i]!.id), 5, 5, 0, G6_ACTOR)
    expect((await gateLesson(lastLesson, G6_ACTOR)).ok).toBe(true)
    expect((await gateModuleAssessment(last.id, G6_ACTOR)).ok).toBe(true)
  })
})
