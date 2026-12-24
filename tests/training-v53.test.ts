// ============================================================
// CyberRange SOC — v53 tests (bun:test)
// Coverage:
//   1. Career paths renamed to role-accurate course-path names —
//      PATH-01..07 read as job titles (SOC Analyst Tiers + specialists),
//      the vague "First SOC Job" style is gone, and every path's steps
//      still reference REAL platform assets (courses + exams)
//   2. Certification exams gained the investigation part — case-file
//      questions (scenario + synthetic evidence artifacts) in every exam,
//      well-formed, answer-key-clean, spread across topics
//   3. Delivery contract intact — GET /api/soc/academy/exam strips
//      answers/explanations but SHIPS case files (no grading data in
//      them); POST still grades server-side with the same DTO
//   4. Meta/bank consistency after the count changes (110/45) and the
//      answer key stays balanced (anti "always click B")
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import { CAREER_PATHS } from '../src/lib/soc/academy-paths'
import { SOC_EXAMS, passMark, TOTAL_EXAM_QUESTIONS } from '../src/lib/soc/academy-exams'
import { ACADEMY_EXAM_META } from '../src/lib/soc/academy-exam-meta'
import { GET, POST } from '../src/app/api/soc/academy/exam/route'
import { TEST_COOKIE } from './authed'

/* ---------------- 1. Career path naming ---------------- */

const EXPECTED_NAMES: Record<string, string> = {
  'PATH-01': 'SOC Analyst — Tier 1',
  'PATH-02': 'SOC Analyst — Tier 2',
  'PATH-03': 'SOC Analyst — Tier 3',
  'PATH-04': 'Network Security Monitoring Specialist',
  'PATH-05': 'Cloud & Identity Specialist',
  'PATH-06': 'Detection Engineer',
  'PATH-07': 'Threat Intelligence Analyst',
}

describe('v53: career paths named by their course path', () => {
  test('seven paths with sequential PATH-01..07 codes', () => {
    expect(CAREER_PATHS.length).toBe(7)
    CAREER_PATHS.forEach((p, i) => expect(p.code).toBe(`PATH-0${i + 1}`))
  })

  test('every path carries a role-accurate name (no vague labels)', () => {
    for (const p of CAREER_PATHS) {
      expect(p.name).toBe(EXPECTED_NAMES[p.code])
      expect(p.name.length).toBeGreaterThan(5)
      // the name must read as the target job, not a vague aspiration
      expect(['SOC Analyst', 'Specialist', 'Engineer', 'Analyst'].some((r) => p.name.includes(r))).toBeTrue()
    }
    const allNames = CAREER_PATHS.map((p) => p.name).join(' | ')
    expect(allNames).not.toContain('First SOC Job')
    expect(allNames).not.toContain('Senior Craft')
  })

  test('path steps still reference real assets (course codes + exam ids)', () => {
    const examIds = new Set(SOC_EXAMS.map((e) => e.id))
    for (const p of CAREER_PATHS) {
      expect(p.steps.length).toBeGreaterThanOrEqual(2)
      for (const s of p.steps) {
        if (s.kind === 'exam') expect(examIds.has(s.ref ?? '')).toBeTrue()
        if (s.kind === 'course') expect(s.ref).toMatch(/^(SOC|NET|CLOUD|DET|CTI)-\d{3}$/)
      }
      expect(p.outcomeRoles.length).toBeGreaterThan(0)
      expect(p.skills.length).toBeGreaterThan(0)
    }
  })
})

/* ---------------- 2. The investigation part ---------------- */

const EXPECTED_CASES: Record<string, number> = {
  // v156: the L2/L3 gate papers carry 15 hands-on cases (115 questions);
  // the L1-heavy papers keep 10 on the 110-question blueprint.
  easy: 10, medium: 15, hard: 15, wire: 10, cloud: 10, det: 10, cti: 10,
}

const CASE_KEY_SET = new Set(['scenario', 'artifacts'])
const ARTIFACT_KEY_SET = new Set(['label', 'kind', 'content'])

describe('v53: every certification exam has a hands-on investigation part', () => {
  test('each exam carries its investigation cases (10 per exam, all seven equal)', () => {
    for (const exam of SOC_EXAMS) {
      const cases = exam.questions.filter((q) => q.caseFile)
      expect(cases.length).toBe(EXPECTED_CASES[exam.id])
    }
    // v72 blueprint (5×110) + v156 (medium/hard grew to 115): 770 + 10 = 780
    expect(TOTAL_EXAM_QUESTIONS).toBe(5 * 110 + 2 * 115)
  })

  test('case files are complete: scenario + labeled synthetic evidence', () => {
    for (const exam of SOC_EXAMS) {
      for (const q of exam.questions) {
        if (!q.caseFile) continue
        expect(q.caseFile.scenario.length).toBeGreaterThan(20)
        expect(q.caseFile.artifacts.length).toBeGreaterThanOrEqual(1)
        for (const a of q.caseFile.artifacts) {
          expect(a.label.length).toBeGreaterThan(5)
          expect(a.content.length).toBeGreaterThan(20)
          expect(a.kind).toBeTruthy()
        }
        // investigation topics are explicit for the score breakdown
        expect(q.topic).toMatch(/^Investigation —/)
      }
    }
  })

  test('case files carry NO grading data (keys are exactly scenario/artifacts)', () => {
    for (const exam of SOC_EXAMS) {
      for (const q of exam.questions) {
        if (!q.caseFile) continue
        for (const k of Object.keys(q.caseFile)) expect(CASE_KEY_SET.has(k)).toBeTrue()
        for (const a of q.caseFile.artifacts) {
          for (const k of Object.keys(a)) expect(ARTIFACT_KEY_SET.has(k)).toBeTrue()
        }
      }
    }
  })

  test('investigation questions are scenario-driven: options are distinct, explanations substantive', () => {
    for (const exam of SOC_EXAMS) {
      for (const q of exam.questions.filter((x) => x.caseFile)) {
        expect(new Set(q.options).size).toBe(4)
        expect(q.explain.length).toBeGreaterThan(80)
        expect(q.q.length).toBeGreaterThan(40)
      }
    }
  })
})

/* ---------------- 3. Delivery contract (route handlers) ---------------- */

const EXAM_URL = 'http://localhost:3000/api/soc/academy/exam'

describe('v53: exam API ships case files, still strips answers', () => {
  test('GET ?id=easy — no answer/explain anywhere; case files present on investigation items', async () => {
    const req = new NextRequest(`${EXAM_URL}?id=easy`, { headers: { cookie: TEST_COOKIE } }) as NextRequest
    const res = await GET(req)
    expect(res.status).toBe(200)
    const json = await res.json() as { questions: Array<Record<string, unknown>>; total: number; passMark: number }
    expect(json.total).toBe(110)
    expect(json.passMark).toBe(77) // ceil(110 * 0.7)
    let shippedCases = 0
    for (const q of json.questions) {
      expect(q.answer).toBeUndefined()
      expect(q.explain).toBeUndefined()
      expect(Array.isArray(q.options)).toBeTrue()
      if (q.caseFile) {
        shippedCases++
        expect((q.caseFile as Record<string, unknown>).answer).toBeUndefined()
        expect(Object.keys(q.caseFile as Record<string, unknown>).every((k) => CASE_KEY_SET.has(k))).toBeTrue()
      }
    }
    expect(shippedCases).toBe(10)
  })

  test('GET ?id=wire — ships its 10 wire cases stripped too', async () => {
    const req = new NextRequest(`${EXAM_URL}?id=wire`, { headers: { cookie: TEST_COOKIE } }) as NextRequest
    const res = await GET(req)
    const json = await res.json() as { questions: Array<{ caseFile?: unknown }>; total: number }
    expect(json.total).toBe(110)
    expect(json.questions.filter((q) => q.caseFile).length).toBe(10)
  })

  test('POST grading still works with the larger banks (unanswered graded wrong)', async () => {
    const req = new NextRequest(EXAM_URL, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
      body: JSON.stringify({ id: 'easy', answers: new Array(110).fill(-1) }),
    }) as NextRequest
    const res = await POST(req)
    expect(res.status).toBe(200)
    const json = await res.json() as { ok: boolean; score: number; total: number; passed: boolean; results: Array<{ explain: string }> }
    expect(json.ok).toBeTrue()
    expect(json.score).toBe(0)
    expect(json.total).toBe(110)
    expect(json.passed).toBeFalse()
    expect(json.results.length).toBe(110)
    // post-grading: explanations are public
    expect(json.results.every((r) => r.explain.length > 20)).toBeTrue()
  })

  test('POST rejects a wrong-length answers array', async () => {
    const req = new NextRequest(EXAM_URL, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
      body: JSON.stringify({ id: 'easy', answers: new Array(100).fill(0) }),
    }) as NextRequest
    const res = await POST(req)
    expect(res.status).toBe(400)
  })
})

/* ---------------- 4. Meta/bank consistency + key balance ---------------- */

describe('v53: exam meta matches banks; answer key stays balanced', () => {
  test('meta counts + pass marks match the post-v53 banks', () => {
    for (const meta of ACADEMY_EXAM_META) {
      const exam = SOC_EXAMS.find((e) => e.id === meta.id)
      expect(exam).toBeTruthy()
      expect(meta.count).toBe(exam!.questions.length)
      expect(passMark(exam!)).toBe(Math.ceil(meta.count * meta.passPct))
    }
    expect(ACADEMY_EXAM_META.find((m) => m.id === 'easy')?.count).toBe(110)
    expect(ACADEMY_EXAM_META.find((m) => m.id === 'wire')?.count).toBe(110)
  })

  test('meta investigation topics mirror the banks exactly (both directions)', () => {
    for (const meta of ACADEMY_EXAM_META) {
      const exam = SOC_EXAMS.find((e) => e.id === meta.id)!
      const bankInvTopics = new Set(exam.questions.filter((q) => q.caseFile).map((q) => q.topic))
      const metaInvTopics = meta.topics.filter((t) => t.startsWith('Investigation —'))
      // every bank investigation topic is advertised in the meta card
      expect(bankInvTopics.size).toBe(metaInvTopics.length)
      for (const t of metaInvTopics) expect(bankInvTopics.has(t)).toBeTrue()
    }
  })

  test('no answer-key bias after balanceExam (max share of any letter ≤ 40%)', () => {
    for (const exam of SOC_EXAMS) {
      const dist = [0, 0, 0, 0]
      exam.questions.forEach((q) => dist[q.answer]++)
      const maxShare = Math.max(...dist) / exam.questions.length
      expect(maxShare).toBeLessThanOrEqual(0.4)
    }
  })
})
