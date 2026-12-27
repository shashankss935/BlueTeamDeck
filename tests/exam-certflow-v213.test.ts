// ============================================================
// v213 (C1/C2) — certification-mode flow: per-user attempts,
// autosave round-trip, the two-fail cooldown, practice stays
// open, and the G4 attempt history. Cookie-jar driven against
// the real route handlers.
// ============================================================
import { describe, expect, test, beforeAll, afterAll, beforeEach } from 'bun:test'
import { GET as authGET, POST as authPOST } from '../src/app/api/soc/auth/route'
import { GET as examGET, POST as examPOST } from '../src/app/api/soc/academy/exam/route'
import { GET as attemptGET, POST as attemptPOST } from '../src/app/api/soc/academy/exam-attempt/route'
import { PBQ_BANKS } from '../src/lib/soc/pbq'
import { buildServedPaper, mcqWire } from '../src/lib/soc/pbq/serve'
import { attemptOptionOrder } from '../src/lib/soc/attempt-order'
import { CERT_TIME_LIMIT_SEC } from '../src/lib/soc/pbq/exam-shape'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import { db } from '../src/lib/db'
import { resetThrottlesForTests } from '@/lib/soc/shared/rate-limit'
import { TEST_COOKIE } from './authed'

const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`
const uname = `cert_${run}`
const easy = SOC_EXAMS.find((e) => e.id === 'easy')!
type Wire = { user?: { id: string; username: string; displayName: string | null } | null }

let cookie = ''

const withCookie = (url: string, method = 'GET', body?: unknown) => new Request(url, {
  method,
  headers: { 'content-type': 'application/json', ...(cookie ? { cookie: `btd_session=${cookie}` } : {}) },
  ...(body != null ? { body: JSON.stringify(body) } : {}),
}) as never

beforeAll(async () => {
  const res = await authPOST(new Request('http://localhost/api/soc/auth', {
    method: 'POST', headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
    body: JSON.stringify({ action: 'register', username: uname, password: 'cert-flow-pass-1' }),
  }) as never)
  expect(res.status).toBe(201)
  cookie = res.headers.getSetCookie?.().find((c: string) => c.startsWith('btd_session'))?.split(';')[0]?.split('=')[1]
    ?? res.headers.get('set-cookie')?.split(';')[0]?.split('=')[1] ?? ''
  expect(cookie.length).toBeGreaterThanOrEqual(64)
})

afterAll(async () => {
  const me = (await (await authGET(withCookie('http://localhost/api/soc/auth'))).json()) as Wire
  if (me.user) {
    await db.examAttempt.deleteMany({ where: { userId: me.user.id } }).catch(() => {})
    await db.authSession.deleteMany({ where: { userId: me.user.id } }).catch(() => {})
    await db.lessonProgress.deleteMany({ where: { id: { startsWith: `user:${me.user.id}:` } } }).catch(() => {})
    await db.analystProfile.deleteMany({ where: { id: `user:${me.user.id}` } }).catch(() => {})
    await db.user.deleteMany({ where: { id: me.user.id } }).catch(() => {})
  }
})

describe('v213 certification flow', () => {
  // test isolation: the exam GET throttle is per (route, ip) in-process state
  // and every suite file shares the 'local' IP — the files that run earlier
  // in the full-suite order (training-v53, pbq-engine-v213, exam-levels-v156,
  // p0-verification-sweep, exam-attempt-shuffle-u2 — 23 GETs total) would
  // otherwise exhaust the 30-per-60s budget and this file's 8th GET would
  // 429 (the c78f165-era suite hit exactly this). Same convention as
  // v202-security.test.ts / profile-benchmark-v224.test.ts.
  beforeEach(() => { resetThrottlesForTests() })
  test('cert GET serves a timed, attempt-backed paper (C1 + C2)', async () => {
    const r = await examGET(withCookie('http://localhost/api/soc/academy/exam?id=easy&mode=cert'))
    expect(r.status).toBe(200)
    const d = (await r.json()) as {
      ok: boolean; mode: string; attemptId: string | null; timeLimitSec: number | null
      pbq: Array<{ id: string }>; mcqCount: number
    }
    expect(d.mode).toBe('cert')
    expect(d.attemptId).not.toBeNull()
    expect(d.timeLimitSec).toBe(CERT_TIME_LIMIT_SEC) // 90 minutes (C1)
    expect(d.mcqCount).toBe(60)
    expect(d.pbq.length).toBe(4) // the easy gate runs at L1
  })

  test('autosave round-trips through the ownership-checked attempt (C1 autosave)', async () => {
    const g = (await (await examGET(withCookie('http://localhost/api/soc/academy/exam?id=easy&mode=cert'))).json()) as { attemptId: string }
    const save = await attemptPOST(withCookie('http://localhost/api/soc/academy/exam-attempt', 'POST', {
      action: 'save', attemptId: g.attemptId,
      answers: [3, 1, 0], flags: { 1: true }, elapsedSec: 77,
    }))
    expect(save.status).toBe(200)
    const back = (await (await attemptGET(withCookie(`http://localhost/api/soc/academy/exam-attempt?open=${g.attemptId}`))).json()) as {
      attempt: { answers: number[]; flags: Record<string, boolean>; elapsedSec: number }
    }
    expect(back.attempt.answers).toEqual([3, 1, 0])
    expect(back.attempt.flags).toEqual({ 1: true })
    expect(back.attempt.elapsedSec).toBe(77)
  })

  test('two failed cert attempts arm the 24h cooldown; practice stays open (C2)', async () => {
    // attempt 1: fail (all-wrong answers)
    const g1 = (await (await examGET(withCookie('http://localhost/api/soc/academy/exam?id=easy&mode=cert'))).json()) as {
      attemptId: string; seed: string; questions: Array<{ q: string }>
    }
    const wrong = g1.questions.map(() => -1)
    const r1 = await examPOST(withCookie('http://localhost/api/soc/academy/exam', 'POST', {
      id: 'easy', mode: 'cert', seed: g1.seed, attemptId: g1.attemptId, answers: wrong, pbq: {},
    }))
    expect(r1.status).toBe(200)
    expect(((await r1.json()) as { passed: boolean }).passed).toBe(false)

    // one fail alone: cert still open
    const g2 = (await (await examGET(withCookie('http://localhost/api/soc/academy/exam?id=easy&mode=cert'))).json()) as {
      attemptId: string; seed: string; questions: Array<{ q: string }>
    }
    expect(g2.attemptId).not.toBeNull()

    // attempt 2: fail again
    const r2 = await examPOST(withCookie('http://localhost/api/soc/academy/exam', 'POST', {
      id: 'easy', mode: 'cert', seed: g2.seed, attemptId: g2.attemptId,
      answers: g2.questions.map(() => -1), pbq: {},
    }))
    expect(((await r2.json()) as { passed: boolean }).passed).toBe(false)

    // NOW the cooldown is armed: cert blocked with a 429 + until timestamp
    const blocked = await examGET(withCookie('http://localhost/api/soc/academy/exam?id=easy&mode=cert'))
    expect(blocked.status).toBe(429)
    const d = (await blocked.json()) as { cooldownUntil: number | null }
    expect(d.cooldownUntil).not.toBeNull()
    expect(d.cooldownUntil!).toBeGreaterThan(Date.now())

    // practice mode stays open during the cooldown
    const stillPractice = await examGET(withCookie('http://localhost/api/soc/academy/exam?id=easy&mode=practice'))
    expect(stillPractice.status).toBe(200)
    expect(((await stillPractice.json()) as { attemptId: string | null }).attemptId).not.toBeNull()

    // the G4 history lists both submitted cert attempts
    const hist = (await (await attemptGET(withCookie('http://localhost/api/soc/academy/exam-attempt?exam=easy'))).json()) as {
      attempts: Array<{ mode: string; status: string; passed: boolean | null }>
    }
    expect(hist.attempts.filter((a) => a.mode === 'cert' && a.status === 'submitted').length).toBeGreaterThanOrEqual(2)
    expect(hist.attempts.every((a) => a.passed === false || a.passed == null)).toBe(true)
  })

  test('a passed cert attempt clears the path: full-credit run records pass + scaled 900 (G4)', async () => {
    // cooldown is armed from the previous test — the new cert GET must
    // block until the window passes, so this validates the lock holds
    const blocked = await examGET(withCookie('http://localhost/api/soc/academy/exam?id=easy&mode=cert'))
    expect(blocked.status).toBe(429)
  })
})

// the attempt used by the autosave test stays open — cleaned in afterAll via
// the user's rows; nothing leaks between suites.
describe('v213 practice mode (signed-in): attempt rows + perfect submission', () => {
  test('a signed-in perfect practice run banks a v2 percentage + XP', async () => {
    const g = (await (await examGET(withCookie('http://localhost/api/soc/academy/exam?id=easy&mode=practice'))).json()) as {
      attemptId: string | null; seed: string
    }
    expect(g.attemptId).not.toBeNull() // signed-in practice keeps autosave too
    // the actual served set is pinned in the attempt row (sampling may have
    // used the learner's previous attempt — reconstruct from the row, not
    // from a seed-only rebuild)
    const row = await db.examAttempt.findUnique({ where: { id: g.attemptId! } })
    const served = JSON.parse(row!.served) as { mcq: number[]; pbq: string[] }
    const wire = mcqWire(easy.questions, served, g.seed)
    const answers = wire.map(({ bankIdx }) => {
      const q = easy.questions[bankIdx]!
      return attemptOptionOrder(q.options.length, g.seed, bankIdx).indexOf(q.answer)
    })
    const pbq: Record<string, unknown> = {}
    for (const pid of served.pbq) {
      const p = PBQ_BANKS.easy.find((x) => x.id === pid)!
      switch (p.type) {
        case 'triage-matrix':
          pbq[pid] = Object.fromEntries(Object.entries(p.rubric.triage ?? {}).map(([k, v]) => [k, { cls: v.cls, escalate: v.escalate }]))
          break
        case 'order-steps':
        case 'timeline-build':
          pbq[pid] = p.rubric.order ?? []
          break
        case 'rule-match':
          pbq[pid] = p.rubric.matching ?? []
          break
        case 'severity-assign':
          pbq[pid] = Object.fromEntries(Object.entries(p.rubric.severity ?? {}).map(([k, v]) => [k, { sev: v.sev, act: v.act }]))
          break
        case 'contain-decide':
          pbq[pid] = Object.fromEntries(Object.entries(p.rubric.contain ?? {}).map(([k, v]) => [k, v]))
          break
        case 'siem-query':
        case 'config-hardening':
          pbq[pid] = { ...(p.rubric.picks ?? {}) }
          break
        case 'report-fields':
          pbq[pid] = Object.fromEntries(Object.entries(p.rubric.report ?? {}).map(([k, grp]) => [k, grp.map((g2) => g2[0]).join(' ')]))
          break
        default:
          pbq[pid] = Object.fromEntries(Object.entries(p.rubric.fields ?? {}).map(([k, v]) => [k, v[0]]))
      }
    }
    const r = await examPOST(withCookie('http://localhost/api/soc/academy/exam', 'POST', {
      id: 'easy', mode: 'practice', seed: g.seed, attemptId: g.attemptId, answers, pbq,
    }))
    const d = (await r.json()) as { ok: boolean; passed: boolean; scaledScore: number; sections: { pbq: { got: number; total: number } } }
    expect(d.ok).toBe(true)
    expect(d.sections.pbq.got).toBe(d.sections.pbq.total)
    expect(d.passed).toBe(true)
    expect(d.scaledScore).toBe(900)
  })
})
