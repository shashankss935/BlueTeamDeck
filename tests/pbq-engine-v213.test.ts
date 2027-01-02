// ============================================================
// v213 (C1–C4 + A1) — the PBQ engine + exam shape suite.
//
// Pins:
//   1. partial-credit scoring for all 12 interaction types
//   2. the client-safe view strips rubric AND explanation
//   3. the shape rules: level→PBQ count, no-replacement sampling,
//      the C2 cooldown, the C3 pass rule, the G4 scaled score
//   4. bank integrity: 7 exams × ≥12 PBQs, ids unique, rubrics
//      well-formed, pools legal (A1 floor + C4 1.5× MCQ)
//   5. GET/POST route contract: 60 MCQs + level-count PBQs,
//      answers never ship, deterministic serving, full-credit
//      and partial-credit grading, the cert-mode auth gate
// ============================================================
import { describe, expect, test, beforeAll, afterAll } from 'bun:test'
import { gradePbq, pbqToView, opaquePbqIds } from '../src/lib/soc/pbq/engine'
import type { Pbq } from '../src/lib/soc/pbq/types'
import { PBQ_BANKS } from '../src/lib/soc/pbq'
import {
  paperLevel, pbqCountFor, sampleNoRepeat, cooldownState, passedExam, scaledScoreOf, poolIsLegal,
  MCQ_SERVE, PASS_PCT, PBQ_SECTION_PASS_PCT, CERT_FAILS_BEFORE_COOLDOWN,
} from '../src/lib/soc/pbq/exam-shape'
import { buildServedPaper, mcqWire } from '../src/lib/soc/pbq/serve'
import { attemptOptionOrder, attemptQuestionOrder } from '../src/lib/soc/attempt-order'
import { GET as examGET, POST as examPOST } from '../src/app/api/soc/academy/exam/route'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import { ADMIN_COOKIE, TEST_COOKIE } from './authed'
import { registerUser, mintSession } from '../src/lib/soc/auth'

// ---------------- 1. per-type partial credit ----------------
const basePbq = (over: Partial<Pbq> & Pick<Pbq, 'id' | 'type' | 'points' | 'stem' | 'explain' | 'rubric'>): Pbq => ({
  topic: 'test', ...over,
} as Pbq)

describe('v213 PBQ engine: the 12 scorers', () => {
  test('triage-matrix — per row: class + escalate', () => {
    const p = basePbq({
      id: 't', type: 'triage-matrix', points: 8, stem: 's', explain: 'e',
      rows: [{ id: 'r1', label: 'a' }, { id: 'r2', label: 'b' }],
      rubric: { triage: { r1: { cls: 'tp', escalate: true }, r2: { cls: 'fp', escalate: false } } },
    })
    // r1 fully right, r2 wrong class right escalate → 3/4 → 6 of 8
    const g = gradePbq(p, { r1: { cls: 'tp', escalate: true }, r2: { cls: 'tp', escalate: false } })
    expect(g.earned).toBe(6)
    expect(g.detail['r1:cls']).toBe(true)
    expect(g.detail['r2:cls']).toBe(false)
  })

  test('order-steps / timeline-build — Kendall-tau pairwise partial credit', () => {
    const p = basePbq({
      id: 't', type: 'order-steps', points: 6, stem: 's', explain: 'e',
      steps: [{ id: 'a', text: '1' }, { id: 'b', text: '2' }, { id: 'c', text: '3' }, { id: 'd', text: '4' }],
      rubric: { order: ['a', 'b', 'c', 'd'] },
    })
    expect(gradePbq(p, ['a', 'b', 'c', 'd']).earned).toBe(6)
    // chance-corrected tau^2: 5/6 pairs → tau 2/3 → (2/3)^2 × 6 = 2.75
    // (raw pairwise credit paid a random permutation 50% — audit §5)
    expect(gradePbq(p, ['a', 'b', 'd', 'c']).earned).toBe(2.75)
    expect(gradePbq(p, ['d', 'c', 'b', 'a']).earned).toBe(0)
    expect(gradePbq(p, null).earned).toBe(0)
  })

  test('ioc-extract / packet-read / email-headers — normalized field match', () => {
    const p = basePbq({
      id: 't', type: 'ioc-extract', points: 6, stem: 's', explain: 'e',
      fields: [{ key: 'ip', label: 'IP' }, { key: 'dom', label: 'Domain' }, { key: 'h', label: 'Hash' }],
      rubric: { fields: { ip: ['10.0.0.1'], dom: ['Example.COM'], h: ['abc123'] } },
    })
    const g = gradePbq(p, { ip: ' 10.0.0.1 ', dom: 'example.com', h: 'wrong' })
    expect(g.earned).toBe(4) // 2/3 fields → 4 of 6
    expect(gradePbq(p, { ip: 'not-ip' }).earned).toBe(0)
  })

  test('siem-query / config-hardening — per-blank picks', () => {
    const p = basePbq({
      id: 't', type: 'siem-query', points: 6, stem: 's', explain: 'e',
      picks: [{ key: 'b1', options: [{ id: 'a', label: 'x' }] }, { key: 'b2', options: [{ id: 'z', label: 'y' }] }, { key: 'b3', options: [{ id: 'c', label: 'w' }] }],
      rubric: { picks: { b1: 'a', b2: 'z', b3: 'c' } },
    })
    expect(gradePbq(p, { b1: 'a', b2: 'wrong', b3: 'c' }).earned).toBe(4)
  })

  test('severity-assign — severity + handling per row', () => {
    const p = basePbq({
      id: 't', type: 'severity-assign', points: 8, stem: 's', explain: 'e',
      rows: [{ id: 'c1', label: 'x' }],
      rubric: { severity: { c1: { sev: 'critical', act: 'escalate' } } },
    })
    expect(gradePbq(p, { c1: { sev: 'critical', act: 'escalate' } }).earned).toBe(8)
    expect(gradePbq(p, { c1: { sev: 'high', act: 'escalate' } }).earned).toBe(4)
  })

  test('contain-decide — partial credit with overreach penalty', () => {
    const p = basePbq({
      id: 't', type: 'contain-decide', points: 6, stem: 's', explain: 'e',
      rows: [{ id: 'actions', label: 'set' }],
      choices: ['A1', 'A2', 'A3', 'A4', 'A5'].map((id) => ({ id, text: id })),
      rubric: { contain: { actions: ['A1', 'A2', 'A3'] } },
    })
    expect(gradePbq(p, { actions: ['A1', 'A2', 'A3'] }).earned).toBe(6)
    expect(gradePbq(p, { actions: ['A1', 'A2'] }).earned).toBe(4) // 2/3 expected
    // extra-selection penalty ≥ 1 credit (want/distractors = 3/2 here):
    // (3 - 1.5)/3 * 6 — the old 0.5 penalty paid select-all 75–90%
    expect(gradePbq(p, { actions: ['A1', 'A2', 'A3', 'A4'] }).earned).toBe(3)
    expect(gradePbq(p, { actions: ['A1', 'A2', 'A3', 'A4', 'A5'] }).earned).toBe(0) // select-all
    expect(gradePbq(p, { actions: [] }).earned).toBe(0)
  })

  test('rule-match — blank-proof TP minus FP scoring', () => {
    const p = basePbq({
      id: 't', type: 'rule-match', points: 6, stem: 's', explain: 'e',
      events: [{ id: 'e1', text: '1' }, { id: 'e2', text: '2' }, { id: 'e3', text: '3' }],
      rubric: { matching: ['e1', 'e2'] },
    })
    expect(gradePbq(p, ['e1', 'e2']).earned).toBe(6)
    expect(gradePbq(p, ['e1']).earned).toBe(3) // 1/2
    expect(gradePbq(p, []).earned).toBe(0) // blank earns 0
    expect(gradePbq(p, ['e1', 'e2', 'e3']).earned).toBe(3) // 1 false positive penalized
  })

  test('report-fields — keyword groups, case-insensitive, per field', () => {
    const p = basePbq({
      id: 't', type: 'report-fields', points: 8, stem: 's', explain: 'e',
      report: [{ key: 'who', label: 'WHO' }, { key: 'next', label: 'NEXT' }],
      rubric: { report: { who: [['svc_backup']], next: [['isolate', 'block'], ['credential']] } },
    })
    expect(gradePbq(p, { who: 'The SVC_BACKUP account', next: 'Isolate the host and rotate the credential' }).earned).toBe(8)
    expect(gradePbq(p, { who: 'unknown user', next: 'isolate the box' }).earned).toBe(0) // next missing group 2
    expect(gradePbq(p, { who: 'svc_backup', next: 'rotate credential' }).earned).toBe(4)
  })

  test('wrong-shape answers never throw and score zero', () => {
    for (const type of ['triage-matrix', 'order-steps', 'ioc-extract', 'email-headers', 'siem-query', 'packet-read', 'timeline-build', 'severity-assign', 'contain-decide', 'rule-match', 'config-hardening', 'report-fields'] as const) {
      const p = basePbq({ id: 'x', type, points: 6, stem: 's', explain: 'e', rubric: {} })
      expect(gradePbq(p, 'garbage').earned).toBe(0)
      expect(gradePbq(p, { weird: true }).earned).toBe(0)
    }
  })
})

// ---------------- 2. the view strips grading truth ----------------
describe('v213 PBQ view: rubric + explain never ship', () => {
  test('pbqToView removes rubric and explain; JSON scan is clean', () => {
    const p = PBQ_BANKS.easy[0]!
    const v = pbqToView(p)
    expect((v as Record<string, unknown>).rubric).toBeUndefined()
    expect((v as Record<string, unknown>).explain).toBeUndefined()
    const wire = JSON.stringify(v)
    expect(wire).not.toContain('rubric')
    // a distinctive slice of the rubric/explain must not be on the wire
    expect(wire).not.toContain(p.explain.slice(0, 25))
  })
})

// ---------------- 3. the shape rules ----------------
describe('v213 exam shape rules', () => {
  test('paperLevel: explicit level wins; tier gates fall back to their tier', () => {
    expect(paperLevel('L2', 'L1')).toBe('L1')
    expect(paperLevel('L1', null)).toBe('L1')
    expect(paperLevel('L2', null)).toBe('L2')
    expect(paperLevel('weird', null)).toBe('L1')
  })
  test('PBQ count by level: L1→4, L2→5, L3→6 (C1)', () => {
    expect(pbqCountFor('L1')).toBe(4)
    expect(pbqCountFor('L2')).toBe(5)
    expect(pbqCountFor('L3')).toBe(6)
  })
  test('sampleNoRepeat prefers unseen items (C4)', () => {
    const pool = [1, 2, 3, 4, 5, 6].map((n) => ({ id: `q${n}`, n }))
    const prev = ['q1', 'q2', 'q3']
    const out = sampleNoRepeat(pool, 3, (t) => t.id, prev)
    expect(out.map((t) => t.id)).toEqual(['q4', 'q5', 'q6'])
    // not enough unseen → fill from the seen tail
    const out2 = sampleNoRepeat(pool, 5, (t) => t.id, prev)
    expect(out2.map((t) => t.id)).toEqual(['q4', 'q5', 'q6', 'q1', 'q2'])
    // no previous → straight take
    expect(sampleNoRepeat(pool, 2, (t) => t.id, null).map((t) => t.n)).toEqual([1, 2])
  })
  test('cooldown: 2 consecutive cert fails lock 24h; pass/expire/1-fail do not (C2)', () => {
    const now = Date.now()
    const h = 3600_000
    expect(cooldownState([
      { passed: false, startedAtMs: now - 1 * h },
      { passed: false, startedAtMs: now - 2 * h },
    ])).toEqual({ blocked: true, untilMs: now - 1 * h + 24 * h })
    // a pass inside the window cancels the streak
    expect(cooldownState([
      { passed: true, startedAtMs: now - 1 * h },
      { passed: false, startedAtMs: now - 2 * h },
    ]).blocked).toBe(false)
    // one fail alone: no lock
    expect(cooldownState([{ passed: false, startedAtMs: now - 1 * h }]).blocked).toBe(false)
    // expired lock: free
    expect(cooldownState([
      { passed: false, startedAtMs: now - 25 * h },
      { passed: false, startedAtMs: now - 26 * h },
    ]).blocked).toBe(false)
    expect(CERT_FAILS_BEFORE_COOLDOWN).toBe(2)
  })
  test('C3 pass rule: ≥70% overall AND ≥60% of PBQ points', () => {
    // 70% overall, PBQ strong → pass
    expect(passedExam({ earned: 60, possible: 84 }, { earned: 20, possible: 24 })).toBe(true)
    // 83% overall but PBQ at 25% → FAIL (the gate)
    expect(passedExam({ earned: 60, possible: 60 }, { earned: 6, possible: 24 })).toBe(false)
    // PBQ exactly at the 60% gate but total below the line → fail
    expect(passedExam({ earned: 43.8, possible: 60 }, { earned: 14.4, possible: 24 })).toBe(false)
    // no PBQ section: pure percentage
    expect(passedExam({ earned: 42, possible: 60 }, null)).toBe(true)
    expect(passedExam({ earned: 41, possible: 60 }, null)).toBe(false)
    expect(PBQ_SECTION_PASS_PCT).toBe(0.6)
    expect(PASS_PCT).toBe(0.7)
  })
  test('G4 scaled score: 100 at 0, 750 at the 70% line, 900 at perfect', () => {
    expect(scaledScoreOf(0, 84)).toBe(100)
    expect(scaledScoreOf(0, 1)).toBe(100)
    expect(scaledScoreOf(70, 100)).toBe(750) // exactly the pass line
    expect(scaledScoreOf(84, 84)).toBe(900)
    expect(scaledScoreOf(42, 84)).toBeLessThan(750)
    expect(scaledScoreOf(70.1, 100)).toBeGreaterThan(750)
  })
})

// ---------------- 4. bank integrity ----------------
describe('v213 PBQ banks: the A1 floor + rubric well-formedness', () => {
  const ids = new Set<string>()
  for (const [examId, bank] of Object.entries(PBQ_BANKS)) {
    test(`${examId}: ≥12 PBQs, unique ids, sane points, all 12 types present`, () => {
      expect(bank.length).toBeGreaterThanOrEqual(12)
      const types = new Set(bank.map((p) => p.type))
      expect(types.size).toBe(12)
      for (const p of bank) {
        expect(ids.has(p.id)).toBe(false)
        ids.add(p.id)
        expect(p.points).toBeGreaterThanOrEqual(4)
        expect(p.explain.length).toBeGreaterThan(20)
        expect(Object.keys(p.rubric).length).toBeGreaterThan(0)
        // interaction payload must match the rubric shape
        if (p.type === 'triage-matrix' || p.type === 'severity-assign' || p.type === 'contain-decide') {
          expect((p.rows ?? []).length).toBeGreaterThanOrEqual(1)
        }
        if (p.type === 'order-steps' || p.type === 'timeline-build') {
          expect((p.steps ?? []).length).toBeGreaterThanOrEqual(4)
          expect(p.rubric.order?.length).toBe(p.steps!.length)
        }
        if (p.type === 'rule-match') {
          expect((p.events ?? []).length).toBeGreaterThanOrEqual(4)
          expect((p.rubric.matching ?? []).length).toBeGreaterThan(0)
        }
        if (p.type === 'ioc-extract' || p.type === 'packet-read' || p.type === 'email-headers') {
          expect(Object.keys(p.rubric.fields ?? {}).length).toBe((p.fields ?? []).length)
        }
        if (p.type === 'siem-query' || p.type === 'config-hardening') {
          expect(Object.keys(p.rubric.picks ?? {}).length).toBe((p.picks ?? []).length)
        }
        if (p.type === 'report-fields') {
          expect(Object.keys(p.rubric.report ?? {}).length).toBe((p.report ?? []).length)
        }
        // a perfect answer always scores the full points
        expect(gradePbq(p, perfectAnswer(p)).earned).toBe(p.points)
      }
    })
  }
  test('every exam pool is legal (A1 PBQ floor + C4 1.5× MCQ)', () => {
    for (const exam of SOC_EXAMS) {
      const pbqPool = PBQ_BANKS[exam.id as keyof typeof PBQ_BANKS]!.length
      const { ok, problems } = poolIsLegal(pbqPool, exam.questions.length)
      expect(problems).toEqual([])
      expect(ok).toBe(true)
      expect(exam.questions.length).toBeGreaterThanOrEqual(Math.ceil(MCQ_SERVE * 1.5))
    }
  })
})

/** Derive the perfect answer for a PBQ from its rubric (test-side helper). */
function perfectAnswer(p: Pbq): Record<string, unknown> | string[] {
  switch (p.type) {
    case 'triage-matrix': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.triage ?? {})) out[k] = { cls: v.cls, escalate: v.escalate }
      return out
    }
    case 'order-steps':
    case 'timeline-build':
      return p.rubric.order ?? []
    case 'ioc-extract':
    case 'packet-read':
    case 'email-headers': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.fields ?? {})) out[k] = v[0]
      return out
    }
    case 'siem-query':
    case 'config-hardening': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.picks ?? {})) out[k] = v
      return out
    }
    case 'severity-assign': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.severity ?? {})) out[k] = { sev: v.sev, act: v.act }
      return out
    }
    case 'contain-decide': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.contain ?? {})) out[k] = v
      return out
    }
    case 'rule-match':
      return p.rubric.matching ?? []
    case 'report-fields': {
      const out: Record<string, unknown> = {}
      for (const [k, groups] of Object.entries(p.rubric.report ?? {})) out[k] = groups.map((g) => g[0]).join(' ')
      return out
    }
  }
  return {}
}

// ---------------- 5. serving determinism ----------------
describe('v213 serving: deterministic papers + no-repeat (C4)', () => {
  const easy = SOC_EXAMS.find((e) => e.id === 'easy')!
  test('same seed + same previous → the same served set', () => {
    const a = buildServedPaper(easy.questions, PBQ_BANKS.easy, 'L1', null, 'seed-abc', null)
    const b = buildServedPaper(easy.questions, PBQ_BANKS.easy, 'L1', null, 'seed-abc', null)
    expect(a).toEqual(b)
    expect(a.mcq.length).toBe(MCQ_SERVE)
    expect(a.pbq.length).toBe(4) // L1
    const c = buildServedPaper(easy.questions, PBQ_BANKS.easy, 'L1', null, 'seed-xyz', null)
    expect(c.mcq).not.toEqual(a.mcq) // different seed → different paper
  })
  test('previous attempt pushes its questions to the back', () => {
    const first = buildServedPaper(easy.questions, PBQ_BANKS.easy, 'L1', null, 's1', null)
    const second = buildServedPaper(easy.questions, PBQ_BANKS.easy, 'L1', null, 's2', first)
    const overlap = second.mcq.filter((i) => first.mcq.includes(i)).length
    // 110-bank, 60 served: at least 60-50=10 must be new… bank 110 → unseen = 50 → second serves
    // 50 unseen + 10 seen → overlap ≤ 10
    expect(overlap).toBeLessThanOrEqual(10)
    // PBQs: 12 pool, 4 served → second attempt serves 8 unseen + ... = overlap 0
    const pbqOverlap = second.pbq.filter((id) => first.pbq.includes(id)).length
    expect(pbqOverlap).toBe(0)
  })
})

// ---------------- 6. route contract ----------------
describe('v213 exam route: the learner contract', () => {
  const easy = SOC_EXAMS.find((e) => e.id === 'easy')!
  // v223: a THROWAWAY learner per run — attempt-history isolation. The
  // pinned served sets derive from the learner's previous attempts, so a
  // shared fixture would leak history between runs.
  const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`
  let cookie = ''
  let uid = ''
  beforeAll(async () => {
    const r = await registerUser(`pbq_${run}`, 'password-12345', null)
    if ('error' in r) throw new Error(r.error)
    uid = r.user.id
    cookie = `btd_session=${await mintSession(r.user.id)}`
  })
  afterAll(async () => {
    if (uid) {
      // direct cleanup — the throwaway learner never appears in other suites
      const { db } = await import('../src/lib/db')
      const u = await db.user.findUnique({ where: { username: `pbq_${run}` } })
      if (u) {
        await db.authSession.deleteMany({ where: { userId: u.id } }).catch(() => {})
        await db.examAttempt.deleteMany({ where: { userId: u.id } }).catch(() => {})
        await db.user.deleteMany({ where: { id: u.id } }).catch(() => {})
      }
    }
  })
  const req = (url: string) => new Request(`http://localhost${url}`, { headers: { cookie } }) as never
  const post = (body: unknown) => new Request('http://localhost/api/soc/academy/exam', {
    method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(body),
  }) as never

  test('GET mode=practice serves 60 MCQs + 4 PBQs with NO rubric on the wire', async () => {
    const r = await examGET(req('/api/soc/academy/exam?id=easy&mode=practice'))
    expect(r.status).toBe(200)
    const d = (await r.json()) as {
      ok: boolean; mode: string; timeLimitSec: number | null; mcqCount: number; pbq: Array<Record<string, unknown>>
      questions: Array<Record<string, unknown>>; seed: string; passMark: number; total: number; attemptId: string | null
    }
    expect(d.ok).toBe(true)
    expect(d.mode).toBe('practice')
    expect(d.timeLimitSec).toBeNull() // practice: untimed
    expect(d.mcqCount).toBe(60)
    expect(d.questions.length).toBe(60)
    expect(d.pbq.length).toBe(4) // L1 paper
    // v223: the wall retired anonymous practice — a signed-in learner's
    // practice session carries their per-user attempt row
    expect(typeof d.attemptId).toBe('string')
    const wire = JSON.stringify(d)
    expect(wire).not.toContain('rubric')
    expect(wire).not.toContain('"explain"')
    // 4 PBQs × points 6-8 → total is 60 + points
    expect(d.total).toBe(60 + d.pbq.reduce((s, p) => s + (p.points as number), 0))
  })

  test('v223 wall: cert (and every exam read) requires a signed-in session', async () => {
    // anonymous — no cookie at all: the guard wall answers 401 first
    const r = await examGET(new Request('http://localhost/api/soc/academy/exam?id=easy&mode=cert') as never)
    expect(r.status).toBe(401)
    const d = (await r.json()) as { ok: boolean; error?: string }
    expect(d.ok).toBe(false)
    expect(d.error).toContain('sign in required')
    // signed-in: the cert paper serves with a per-user attempt row
    const r2 = await examGET(req('/api/soc/academy/exam?id=easy&mode=cert'))
    expect(r2.status).toBe(200)
    const d2 = (await r2.json()) as { ok: boolean; mode: string; attemptId: string | null }
    expect(d2.ok).toBe(true)
    expect(d2.mode).toBe('cert')
    expect(typeof d2.attemptId).toBe('string')
  })

  test('full-credit submission grades 100% + scaled 900; answers align to the served order', async () => {
    // the rebuild below passes previous=null — wipe this learner's attempt
    // history first so the GET serves a no-history paper (the earlier tests
    // in this block each minted an attempt row for the same learner)
    const { db } = await import('../src/lib/db')
    await db.examAttempt.deleteMany({ where: { userId: uid } }).catch(() => {})
    const g = (await (await examGET(req('/api/soc/academy/exam?id=easy&mode=practice'))).json()) as {
      seed: string; questions: Array<{ q: string }>; pbq: Array<{ id: string }>; attemptId: string | null
    }
    // rebuild the served set the way the server does (deterministic)
    const served = buildServedPaper(easy.questions, PBQ_BANKS.easy, 'L1', null, g.seed, null)
    const wire = mcqWire(easy.questions, served, g.seed)
    // the displayed index of each correct option
    const answers = wire.map(({ bankIdx }) => {
      const q = easy.questions[bankIdx]!
      return attemptOptionOrder(q.options.length, g.seed, bankIdx).indexOf(q.answer)
    })
    // perfect PBQ answers mapped into the served attempt's opaque IDs
    const servedPbqs = served.pbq.map((pid) => PBQ_BANKS.easy.find((p) => p.id === pid)!)
    const pbq: Record<string, unknown> = {}
    for (const p of servedPbqs) pbq[p.id] = toOpaquePerfect(p, g.seed)

    const r = await examPOST(post({ id: 'easy', mode: 'practice', seed: g.seed, attemptId: g.attemptId, answers, pbq }))
    expect(r.status).toBe(200)
    const d = (await r.json()) as {
      ok: boolean; score: number; total: number; passed: boolean; scaledScore: number
      sections: { mcq: { got: number; total: number }; pbq: { got: number; total: number } }
      pbqGrades: Array<{ earned: number }>
    }
    expect(d.ok).toBe(true)
    expect(d.sections.mcq.got).toBe(60)
    expect(d.sections.pbq.got).toBe(d.sections.pbq.total)
    expect(d.score).toBe(d.total)
    expect(d.passed).toBe(true)
    expect(d.scaledScore).toBe(900)
    expect(d.pbqGrades.every((x) => x.earned > 0)).toBe(true)
  })

  test('C3 gate: 70%+ overall with a failed PBQ section does NOT pass', async () => {
    const { db } = await import('../src/lib/db')
    await db.examAttempt.deleteMany({ where: { userId: uid } }).catch(() => {})
    const g = (await (await examGET(req('/api/soc/academy/exam?id=easy&mode=practice'))).json()) as { seed: string; attemptId?: string | null }
    const served = buildServedPaper(easy.questions, PBQ_BANKS.easy, 'L1', null, g.seed, null)
    const wire = mcqWire(easy.questions, served, g.seed)
    const answers = wire.map(({ bankIdx }) => {
      const q = easy.questions[bankIdx]!
      return attemptOptionOrder(q.options.length, g.seed, bankIdx).indexOf(q.answer)
    })
    const servedPbqs = served.pbq.map((pid) => PBQ_BANKS.easy.find((p) => p.id === pid)!)
    const pbqTotal = servedPbqs.reduce((s, p) => s + (p.points ?? 1), 0)
    const projectedGot = (ans: Record<string, unknown>) =>
      servedPbqs.reduce((s, p) => s + gradePbq(p, (ans[p.id] ?? null) as never).earned, 0)
    let pbq: Record<string, unknown> | null = null
    for (let k = 0; k <= servedPbqs.length; k++) {
      const cand: Record<string, unknown> = {}
      const wireCand: Record<string, unknown> = {}
      servedPbqs.forEach((p, i) => {
        cand[p.id] = i < k ? perfectAnswer(p) : null
        wireCand[p.id] = i < k ? toOpaquePerfect(p, g.seed) : null
      })
      const got = projectedGot(cand)
      if (got / pbqTotal < PBQ_SECTION_PASS_PCT && (60 + got) / (60 + pbqTotal) >= PASS_PCT) {
        pbq = wireCand
        break
      }
    }
    if (!pbq) throw new Error('no deterministic C3 sabotage exists for this serve')

    const r = await examPOST(post({ id: 'easy', mode: 'practice', seed: g.seed, attemptId: g.attemptId, answers, pbq }))
    const d = (await r.json()) as { passed: boolean; score: number; total: number; sections: { pbq: { got: number; total: number } } }
    expect(d.sections.pbq.got / d.sections.pbq.total).toBeLessThan(PBQ_SECTION_PASS_PCT)
    expect(d.score / d.total).toBeGreaterThanOrEqual(PASS_PCT) // overall at/above the line…
    expect(d.passed).toBe(false) // …but the PBQ gate fails it (C3)
  })

  test('legacy contract intact for ADMIN only: full-bank GET/POST unchanged', async () => {
    const adminGet = (url: string) => new Request(`http://localhost${url}`, { headers: { cookie: ADMIN_COOKIE } }) as never
    const adminPost = (body: unknown) => new Request('http://localhost/api/soc/academy/exam', {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: ADMIN_COOKIE }, body: JSON.stringify(body),
    }) as never
    const g = (await (await examGET(adminGet('/api/soc/academy/exam?id=easy'))).json()) as {
      total: number; questions: Array<Record<string, unknown>>; seed: string
    }
    expect(g.total).toBe(easy.questions.length)
    expect(g.questions.length).toBe(easy.questions.length)
    const displayed = attemptQuestionOrder(easy.questions.length, g.seed).map((qi) => {
      const q = easy.questions[qi]!
      return attemptOptionOrder(q.options.length, g.seed, qi).indexOf(q.answer)
    })
    const r = await examPOST(adminPost({ id: 'easy', answers: displayed, seed: g.seed }))
    const d = (await r.json()) as { ok: boolean; score: number; total: number; passed: boolean }
    expect(d.ok).toBe(true)
    expect(d.score).toBe(d.total)
    expect(d.passed).toBe(true)
  })
})

function toOpaquePerfect(p: Pbq, seed: string): Record<string, unknown> | string[] {
  const raw = perfectAnswer(p)
  const map = opaquePbqIds(p, seed)
  if ((p.type === 'order-steps' || p.type === 'timeline-build') && Array.isArray(raw)) {
    return raw.map((id) => map.steps.get(id) ?? id)
  }
  if (p.type === 'rule-match' && Array.isArray(raw)) {
    return raw.map((id) => map.events.get(id) ?? id)
  }
  if ((p.type === 'siem-query' || p.type === 'config-hardening') && !Array.isArray(raw)) {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(raw)) {
      out[k] = typeof v === 'string' ? (map.picks[k]?.get(v) ?? v) : v
    }
    return out
  }
  return raw
}
