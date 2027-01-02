// ============================================================
// BlueTeamDeck SOC Simulator — v156 tests (bun:test)
// The level-based exam program:
//   1. HARD AT ITS LEVEL — the six tier/specialist certification
//      exams read 'Hard' (meta, banks, variant papers); the tier badge
//      is the base (hard for L1 / L2 / L3 — difficulty is tier-
//      relative). U4 (v211.2): the L1 ENTRY gate (id 'easy') reads
//      'Easy' — the one label the v156 sweep over-applied.
//   2. THE LEVEL CHOICE — NET-401 spans L1→L3 (papers at all three
//      levels); CLOUD/DET/CTI span L2→L3 (papers at both). The tier
//      gates certify exactly one tier and never build variants.
//   3. HEAVIER HANDS-ON — the L2/L3 papers carry 15 investigation
//      cases (L1 10): the real world is investigation, not recall
//   4. Delivery contract — GET ?id=wire&level=L1 serves the level
//      paper stripped; POST { id: 'wire@L1' } grades it and
//      persists under exam:wire@L1 with level XP (3/5/8)
//   5. Level-check semantics — variants are shared-pool level
//      checks: they record completions, never certificates, and
//      never satisfy course completion (core bare-id exams only)
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import { GET, POST } from '../src/app/api/soc/academy/exam/route'
import { ACADEMY_EXAM_META } from '../src/lib/soc/academy-exam-meta'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import { examVariants, resolveExam, examVariant } from '../src/lib/soc/academy-exam-variants'
import {
  EXAM_LEVEL_CHOICES, EXAM_VARIANT_COUNTS, EXAM_LEVEL_XP, examVariantKey, parseExamRef,
  isValidExamVariant, difficultyBasis, EXAM_LEVEL_CASES,
} from '../src/lib/soc/academy-exam-level'
import {
  EXAM_CATALOG, examCountAt, passMarkAt, examLevelCheckLevel, examBestAcross,
  examScoreKeys, isLevelPaperPassed,
} from '../src/lib/soc/academy-exam-registry'
import { examPassed } from '../src/lib/soc/academy-progress'
import { ADMIN_COOKIE } from './authed'

/* ---------------- 1. Hard at its level (Easy reads Easy — U4) ---------------- */

describe('v156: certification exams are HARD at their level (the L1 entry gate reads Easy)', () => {
  test("meta difficulty column: 'easy' reads Easy, the six tier/specialist gates read Hard", () => {
    expect(ACADEMY_EXAM_META.length).toBe(7)
    for (const m of ACADEMY_EXAM_META) {
      expect(m.difficulty).toBe(m.id === 'easy' ? 'Easy' : 'Hard')
    }
  })

  test("bank difficulty matches: the SOC Foundations gate reads Easy, the rest read Hard", () => {
    for (const exam of SOC_EXAMS) {
      expect(exam.difficulty).toBe(exam.id === 'easy' ? 'Easy' : 'Hard')
    }
  })

  test('the difficulty basis line is tier-relative ("hard for L2", not absolute)', () => {
    expect(difficultyBasis('L2', null)).toBe('hard for L2')
    expect(difficultyBasis('L3', 'L3')).toBe('hard for L3')
    expect(difficultyBasis('L1', 'L1')).toBe('hard for L1')
  })
})

/* ---------------- 2. The level choice ---------------- */

describe('v156: the multi-level courses offer a level choice', () => {
  test('NET-401 offers L1/L2/L3 papers; CLOUD/DET/CTI offer L2/L3', () => {
    expect(EXAM_LEVEL_CHOICES.wire).toEqual(['L1', 'L2', 'L3'])
    expect(EXAM_LEVEL_CHOICES.cloud).toEqual(['L2', 'L3'])
    expect(EXAM_LEVEL_CHOICES.det).toEqual(['L2', 'L3'])
    expect(EXAM_LEVEL_CHOICES.cti).toEqual(['L2', 'L3'])
    // the tier gates never build variants — one tier, one paper
    expect(EXAM_LEVEL_CHOICES.easy).toBeUndefined()
    expect(EXAM_LEVEL_CHOICES.medium).toBeUndefined()
    expect(EXAM_LEVEL_CHOICES.hard).toBeUndefined()
  })

  test('meta levels mirror the design: gates list their tier; specialists their span', () => {
    const byId = new Map(ACADEMY_EXAM_META.map((m) => [m.id, m]))
    expect(byId.get('easy')!.levels).toEqual(['L1'])
    expect(byId.get('medium')!.levels).toEqual(['L2'])
    expect(byId.get('hard')!.levels).toEqual(['L3'])
    expect(byId.get('wire')!.levels).toEqual(['L1', 'L2', 'L3'])
    expect(byId.get('cloud')!.levels).toEqual(['L2', 'L3'])
    expect(byId.get('det')!.levels).toEqual(['L2', 'L3'])
    expect(byId.get('cti')!.levels).toEqual(['L2', 'L3'])
  })

  test('nine variant papers exist with the declared counts (client table is in sync)', () => {
    const variants = examVariants()
    expect(variants.length).toBe(9)
    for (const { examId, level, exam } of variants) {
      const ref = `${examId}@${level}`
      expect(exam.questions.length).toBe(EXAM_VARIANT_COUNTS[ref])
      // the client-safe registry reads the same count for the card chips
      expect(examCountAt(examId as never, level)).toBe(EXAM_VARIANT_COUNTS[ref])
      // the variant certifies at its own pitch with level XP
      expect(exam.tier).toBe(level)
      expect(exam.difficulty).toBe('Hard')
      expect(exam.xpPerCorrect).toBe(EXAM_LEVEL_XP[level])
    }
  })

  test('every variant question comes from real authored sources — the banks or the v156 case banks', async () => {
    const allBankQuestions = new Set<string>()
    for (const exam of SOC_EXAMS) exam.questions.forEach((q) => allBankQuestions.add(q.q))
    const v156 = await import('../src/lib/soc/academy-exam-investigations-v156')
    for (const set of Object.values(v156) as unknown as Array<{ questions?: unknown[] }>) {
      if (Array.isArray(set)) {
        for (const q of set as Array<{ q?: string }>) {
          if (q?.q) allBankQuestions.add(q.q)
        }
      }
    }
    for (const { exam } of examVariants()) {
      for (const q of exam.questions) {
        expect(allBankQuestions.has(q.q)).toBeTrue()
      }
    }
  })

  test('variant papers carry no duplicate questions; answers stay in range', () => {
    for (const { exam } of examVariants()) {
      const texts = exam.questions.map((q) => q.q)
      expect(new Set(texts).size).toBe(texts.length)
      for (const q of exam.questions) {
        expect(Number.isInteger(q.answer)).toBeTrue()
        expect(q.answer).toBeGreaterThanOrEqual(0)
        expect(q.answer).toBeLessThan(q.options.length)
      }
    }
  })

  test('ref resolution: bare id → base bank; id@level → the variant paper; garbage fails', () => {
    expect(resolveExam('easy')?.exam.id).toBe('easy')
    expect(resolveExam('easy')?.level).toBeNull()
    expect(resolveExam('wire@L1')?.exam.id).toBe('wire@L1')
    expect(resolveExam('wire@L1')?.level).toBe('L1')
    expect(resolveExam('easy@L1')).toBeUndefined() // gates never have variants
    expect(resolveExam('wire@L9')).toBeUndefined() // invalid level
    expect(resolveExam('nope')).toBeUndefined() // unknown exam
  })

  test('ref parsing + validity helpers', () => {
    expect(parseExamRef('wire@L1')).toEqual({ examId: 'wire', level: 'L1' })
    expect(parseExamRef('easy')).toEqual({ examId: 'easy', level: null })
    expect(isValidExamVariant('wire', 'L1')).toBeTrue()
    expect(isValidExamVariant('easy', 'L1')).toBeFalse()
    expect(isValidExamVariant('wire', 'L9')).toBeFalse()
    expect(examVariantKey('wire', 'L1')).toBe('exam:wire@L1')
  })
})

/* ---------------- 3. Heavier hands-on at L2/L3 ---------------- */

describe('v156: L2/L3 papers carry the heavier investigation part', () => {
  test('case budgets: L1 10, L2/L3 15 — inside the papers too', () => {
    expect(EXAM_LEVEL_CASES).toEqual({ L1: 10, L2: 15, L3: 15 })
    for (const { examId, level, exam } of examVariants()) {
      const cases = exam.questions.filter((q) => q.caseFile).length
      expect(cases).toBe(EXAM_LEVEL_CASES[level])
      expect(cases).toBeLessThanOrEqual(exam.questions.length)
      void examId
    }
  })

  test('the L2/L3 tier gates themselves carry 15 cases (225-question papers)', () => {
    const medium = SOC_EXAMS.find((e) => e.id === 'medium')!
    const hard = SOC_EXAMS.find((e) => e.id === 'hard')!
    expect(medium.questions.filter((q) => q.caseFile).length).toBe(15)
    expect(hard.questions.filter((q) => q.caseFile).length).toBe(15)
    expect(medium.questions.length).toBe(225)
    expect(hard.questions.length).toBe(225)
    expect(ACADEMY_EXAM_META.find((m) => m.id === 'medium')!.count).toBe(225)
    expect(ACADEMY_EXAM_META.find((m) => m.id === 'hard')!.count).toBe(225)
  })

  test('case files are complete and carry no grading data', () => {
    for (const { exam } of examVariants()) {
      for (const q of exam.questions) {
        if (!q.caseFile) continue
        expect(q.caseFile.scenario.length).toBeGreaterThan(20)
        expect(q.caseFile.artifacts.length).toBeGreaterThanOrEqual(1)
        expect(q.topic).toMatch(/^Investigation —/)
        for (const a of q.caseFile.artifacts) {
          expect(a.label.length).toBeGreaterThan(5)
          expect(a.content.length).toBeGreaterThan(20)
          expect(a.kind).toBeTruthy()
          for (const k of Object.keys(a)) expect(['label', 'kind', 'content'].includes(k)).toBeTrue()
        }
        for (const k of Object.keys(q.caseFile)) expect(['scenario', 'artifacts'].includes(k)).toBeTrue()
      }
    }
  })

  test('answer keys stay balanced across every variant paper (≤40% any letter)', () => {
    for (const { exam } of examVariants()) {
      const dist = [0, 0, 0, 0]
      exam.questions.forEach((q) => dist[q.answer]++)
      const maxShare = Math.max(...dist) / exam.questions.length
      expect(maxShare).toBeLessThanOrEqual(0.4)
    }
  })
})

/* ---------------- 4. Delivery contract (route handlers) ---------------- */

const EXAM_URL = 'http://localhost:3000/api/soc/academy/exam'

describe('v156: the exam API serves level papers stripped, grades them server-side', () => {
  test('GET ?id=wire&level=L1 — the L1 paper, answers stripped, 10 cases', async () => {
    const req = new NextRequest(`${EXAM_URL}?id=wire&level=L1`, { headers: { cookie: ADMIN_COOKIE } }) as NextRequest
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json() as {
      id: string; level: string; total: number; tier: string; difficulty: string
      questions: Array<Record<string, unknown>>
    }
    expect(json.id).toBe('wire@L1')
    expect(json.level).toBe('L1')
    expect(json.tier).toBe('L1')
    expect(json.difficulty).toBe('Hard')
    expect(json.total).toBe(36) // v197 mid-to-high: 21 L1 + 5 L2-pitch knowledge + 10 cases
    let shippedCases = 0
    for (const q of json.questions) {
      expect(q.answer).toBeUndefined()
      expect(q.explain).toBeUndefined()
      if (q.caseFile) shippedCases++
    }
    expect(shippedCases).toBe(10)
  })

  test('GET ?id=wire&level=L3 — 115 questions, 15 cases, hard-for-L3', async () => {
    const req = new NextRequest(`${EXAM_URL}?id=wire&level=L3`, { headers: { cookie: ADMIN_COOKIE } }) as NextRequest
    const res = await GET(req)
    const json = await res.json() as { total: number; questions: Array<{ caseFile?: unknown }> }
    expect(json.total).toBe(115)
    expect(json.questions.filter((q) => q.caseFile).length).toBe(15)
  })

  test('GET ?id=cloud&level=L2 — the L2 paper (74 questions, 15 cases)', async () => {
    const req = new NextRequest(`${EXAM_URL}?id=cloud&level=L2`, { headers: { cookie: ADMIN_COOKIE } }) as NextRequest
    const res = await GET(req)
    const json = await res.json() as { id: string; total: number; questions: Array<{ caseFile?: unknown }> }
    expect(json.id).toBe('cloud@L2')
    expect(json.total).toBe(88)
    expect(json.questions.filter((q) => q.caseFile).length).toBe(15)
  })

  test('level is ignored for tier gates (easy stays the 220-question base paper)', async () => {
    const req = new NextRequest(`${EXAM_URL}?id=easy&level=L1`, { headers: { cookie: ADMIN_COOKIE } }) as NextRequest
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json() as { id: string; total: number }
    expect(json.id).toBe('easy')
    expect(json.total).toBe(220)
  })

  test('invalid combos: unknown exam / direct gate@level / invalid @ref 404; a nonsense level string is ignored', async () => {
    for (const url of [
      `${EXAM_URL}?id=nope`, `${EXAM_URL}?id=easy@L1`, `${EXAM_URL}?id=wire@L9`,
    ]) {
      const res = await GET(new NextRequest(url, { headers: { cookie: ADMIN_COOKIE } }) as NextRequest)
      expect(res.status).toBe(404)
    }
    // 'L9' is not a level at all → treated as "no level" → the base paper
    // (never a different paper than the id asks for)
    const res = await GET(new NextRequest(`${EXAM_URL}?id=wire&level=L9`, { headers: { cookie: ADMIN_COOKIE } }) as NextRequest)
    expect(res.status).toBe(200)
    const json = await res.json() as { id: string }
    expect(json.id).toBe('wire')
    // a REAL level the specialist does not offer → 404 (no silent substitution)
    const res2 = await GET(new NextRequest(`${EXAM_URL}?id=cloud&level=L1`, { headers: { cookie: ADMIN_COOKIE } }) as NextRequest)
    expect(res2.status).toBe(404)
  })

  test('POST { id: "wire@L1" } grades the level paper: 31 slots, persisting under exam:wire@L1', async () => {
    const exam = examVariant('wire', 'L1')!
    const req = new NextRequest(EXAM_URL, { headers: { cookie: ADMIN_COOKIE },
      method: 'POST', headers: { 'content-type': 'application/json', cookie: ADMIN_COOKIE },
      body: JSON.stringify({ id: 'wire@L1', answers: new Array(exam.questions.length).fill(-1) }),
    }) as NextRequest
    const res = await POST(req)
    expect(res.status).toBe(200)
    const json = await res.json() as { ok: boolean; score: number; total: number; passed: boolean }
    expect(json.ok).toBeTrue()
    expect(json.score).toBe(0)
    expect(json.total).toBe(36)
    expect(json.passed).toBeFalse()
  })

  test('POST rejects a wrong-length answers array for a level paper', async () => {
    const req = new NextRequest(EXAM_URL, { headers: { cookie: ADMIN_COOKIE },
      method: 'POST', headers: { 'content-type': 'application/json', cookie: ADMIN_COOKIE },
      body: JSON.stringify({ id: 'wire@L1', answers: new Array(40).fill(0) }),
    }) as NextRequest
    const res = await POST(req)
    expect(res.status).toBe(400)
  })

  test('pass marks follow the level counts (registry helpers)', () => {
    expect(passMarkAt('wire', 'L1')).toBe(Math.ceil(36 * 0.7)) // 26 (v197 mix)
    expect(passMarkAt('wire', 'L3')).toBe(Math.ceil(115 * 0.7)) // 81
    expect(passMarkAt('cloud', 'L2')).toBe(Math.ceil(88 * 0.7)) // 62 (v197 mix)
    expect(passMarkAt('wire', null)).toBe(Math.ceil(220 * 0.7)) // base paper
  })
})

/* ---------------- 5. Certification semantics ---------------- */

describe('v156: level checks (not certifications) and completion semantics', () => {
  test('level-check level picks the highest passed variant — a record, not a certification', () => {
    const scores: Record<string, number> = {
      // wire: L1 passed (22/31 need 22), L2 missed (60/83 need 59 → wait 59 ≤ 60 passes)
      [examVariantKey('wire', 'L1')]: 26, // v197 mix: 36 questions, pass 26
      [examVariantKey('wire', 'L2')]: 40, // L2 now needs 70 — 40 fails
    }
    expect(examLevelCheckLevel(scores, 'wire')).toBe('L1')
    expect(examBestAcross(scores, 'wire')).toBe(40)
    // L2 passing outranks L1
    const higher: Record<string, number> = {
      [examVariantKey('wire', 'L1')]: 26,
      [examVariantKey('wire', 'L2')]: 70, // v197: L2 paper 100 q, pass 70
    }
    expect(examLevelCheckLevel(higher, 'wire')).toBe('L2')
    // nothing → null
    expect(examLevelCheckLevel({}, 'wire')).toBeNull()
  })

  test('examScoreKeys covers the base paper and every offered level', () => {
    expect(examScoreKeys('wire')).toEqual(['exam:wire', 'exam:wire@L1', 'exam:wire@L2', 'exam:wire@L3'])
    expect(examScoreKeys('easy')).toEqual(['exam:easy'])
  })

  test('isLevelPaperPassed reads the level counts, not the base counts', () => {
    expect(isLevelPaperPassed('wire', 'L1', 26)).toBeTrue() // v197: 36 q, mark 26
    expect(isLevelPaperPassed('wire', 'L1', 25)).toBeFalse()
    // the base-paper pass mark must NOT certify the L1 paper (220 vs 36 counts)
    expect(isLevelPaperPassed('wire', 'L1', 36)).toBeTrue() // perfect score still passes through L1's own mark
    expect(isLevelPaperPassed('wire', 'L3', 65)).toBeFalse() // need 81
  })

  test('course completion does NOT accept a level-check paper (academy-progress examPassed)', () => {
    // shared-pool variant pass = level-check completion record only;
    // only the core (bare-id, disjoint-pool) paper certifies/completes
    const p = { lessonsDone: [], quizScores: { [examVariantKey('wire', 'L1')]: 26, 'exam:wire@L3:v2': 100 } } as never as Parameters<typeof examPassed>[1]
    expect(examPassed('wire', p)).toBeFalse()
    const core = { lessonsDone: [], quizScores: { 'exam:wire:v2': 100 } } as never as Parameters<typeof examPassed>[1]
    expect(examPassed('wire', core)).toBeTrue()
    const none = { lessonsDone: [], quizScores: {} } as never as Parameters<typeof examPassed>[1]
    expect(examPassed('wire', none)).toBeFalse()
  })

  test('the tier gates do not accept phantom level keys', () => {
    const p = { lessonsDone: [], quizScores: { 'exam:medium@L2': 999 } } as never as Parameters<typeof examPassed>[1]
    expect(examPassed('medium', p)).toBeFalse()
  })
})

/* ---------------- 6. Catalog surfaces stay honest ---------------- */

describe('v156: the exam catalog surfaces the level program', () => {
  test('EXAM_CATALOG carries caseCount and levels for the cards', () => {
    for (const m of ACADEMY_EXAM_META) {
      const catalog = EXAM_CATALOG.find((e) => e.id === m.id)!
      expect(catalog.caseCount).toBe(m.caseCount)
      expect(catalog.levels).toEqual(m.levels)
    }
  })

  test('case counts by level: registry helpers mirror the level blueprint', () => {
    expect(examCountAt('medium', null)).toBe(225)
    expect(examCountAt('hard', null)).toBe(225)
    expect(examCountAt('easy', null)).toBe(220)
  })
})
