// ============================================================
// Regression suite for BlueTeamDeck Academy Complete Testing
// audit (2027-01-02) P0/P1/P2 fixes:
//   1. Legacy no-mode exam GET/POST closed for non-admins (oracle fix)
//   2. Variant separation truth (core true, variants false)
//   3. All 86 lab starters execute AND return rows > 0
//   4. Sigma transpiler honors logsource instead of hardcoding process_creation
//   5. Live timed capstone forces serverGuideGate off=true + single-use token
//      + replay rejection + server-derived certGate + cooldown
//   6. SOC_SESSION_SALT fail-closed in production (no hardcoded literal)
//   7. PBQ seeded shuffle + opaque IDs + zero blank credit across all 168 PBQs
//   8. SHA-256 hex length === 64 in separation-*.ts PBQ banks
//   9. Career path counts match actual catalogue + Exam-Readiness on its anchor lesson
//      + Sysmon 7045/1 typo fixed
// ============================================================
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { GET as examGET, POST as examPOST } from '../src/app/api/soc/academy/exam/route'
import { POST as labsPOST } from '../src/app/api/soc/academy/labs/route'
import { ACADEMY_LABS } from '../src/lib/soc/academy-labs/catalog'
import { convertSigmaToQuery, runLabTool } from '../src/lib/soc/academy-labs/engine'
import { issueCapstoneAttempt } from '../src/lib/soc/academy-labs/server'
import { serverGuideGate } from '../src/lib/soc/server-guide-gate'
import { PBQ_BANKS } from '../src/lib/soc/pbq'
import { canonicalizePbqAnswer, gradePbq, opaquePbqIds, pbqToView } from '../src/lib/soc/pbq/engine'
import { CAREER_PATHS } from '../src/lib/soc/academy-paths'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { trackExtras } from '../src/lib/soc/academy-modules'
import { db } from '../src/lib/db'
import { mintSession, registerUser } from '../src/lib/soc/auth'
import { ADMIN_COOKIE, TEST_COOKIE } from './authed'

describe('P0: Legacy no-mode exam oracle closed & variant honesty', () => {
  test('non-admin GET and POST without mode return 403', async () => {
    const gLearner = await examGET(new Request('http://localhost/api/soc/academy/exam?id=easy', {
      headers: { cookie: TEST_COOKIE },
    }) as never)
    expect(gLearner.status).toBe(403)
    const gj = (await gLearner.json()) as { code?: string }
    expect(gj.code).toBe('mode-required')

    const pLearner = await examPOST(new Request('http://localhost/api/soc/academy/exam', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
      body: JSON.stringify({ id: 'easy', answers: new Array(220).fill(0) }),
    }) as never)
    expect(pLearner.status).toBe(403)
    const pj = (await pLearner.json()) as { code?: string }
    expect(pj.code).toBe('mode-required')

    const gAdmin = await examGET(new Request('http://localhost/api/soc/academy/exam?id=easy', {
      headers: { cookie: ADMIN_COOKIE },
    }) as never)
    expect(gAdmin.status).toBe(200)
  })

  test('core exam reports modeSeparated={mcq:true,pbq:true}; specialist variant reports mcq:false', async () => {
    const core = (await (await examGET(new Request('http://localhost/api/soc/academy/exam?id=wire&mode=practice', {
      headers: { cookie: TEST_COOKIE },
    }) as never)).json()) as { modeSeparated: { mcq: boolean; pbq: boolean }; mcqCount: number }
    expect(core.modeSeparated).toEqual({ mcq: true, pbq: true })
    expect(core.mcqCount).toBe(60)

    const variant = (await (await examGET(new Request('http://localhost/api/soc/academy/exam?id=wire@L2&mode=practice', {
      headers: { cookie: TEST_COOKIE },
    }) as never)).json()) as { modeSeparated: { mcq: boolean; pbq: boolean }; mcqCount: number }
    expect(variant.modeSeparated.mcq).toBe(false)
    expect(variant.mcqCount).toBe(60)
  })
})

describe('P0: All 86 lab starters return non-empty rows & Sigma logsource honored', () => {
  test('every lab starter executes with ok=true and rows.length > 0', () => {
    expect(ACADEMY_LABS.length).toBe(86)
    const empties: string[] = []
    for (const lab of ACADEMY_LABS) {
      const r = runLabTool(lab.tool, lab.starter, lab.datasetId)
      if (!r.ok || r.rows.length === 0) empties.push(`${lab.id}: ok=${r.ok} rows=${r.rows.length} err=${r.error ?? ''}`)
    }
    expect(empties).toEqual([])
  })

  test('Sigma transpiler honors logsource service/category', () => {
    const adcsRule = [
      'title: ADCS ESC1 Request',
      'logsource:',
      '    product: windows',
      '    service: adcs',
      'detection:',
      '    selection:',
      '        right|contains: "ENROLLEE_SUPPLIES_SUBJECT"',
      '    condition: selection',
    ].join('\n')
    const spl = convertSigmaToQuery(adcsRule, 'spl')
    expect(spl.ok).toBe(true)
    if (spl.ok) expect(spl.query).toContain('sourcetype="WinEventLog:Security"')
    const kql = convertSigmaToQuery(adcsRule, 'kql')
    expect(kql.ok).toBe(true)
    if (kql.ok) expect(kql.query).toContain('SecurityEvent')
  })
})

describe('P1: Live capstone Guide OFF, replay protection, cooldown & fail-closed secret', () => {
  const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`
  let cookie = ''
  let actor: { id: string; username: string; role: 'LEARNER' } | null = null

  beforeAll(async () => {
    const r = await registerUser(`cap_${run}`, 'password-12345', null)
    if ('error' in r) throw new Error(r.error)
    actor = { id: r.user.id, username: r.user.username, role: 'LEARNER' }
    cookie = `btd_session=${await mintSession(r.user.id)}`
  })

  afterAll(async () => {
    if (actor) {
      await db.authSession.deleteMany({ where: { userId: actor.id } }).catch(() => {})
      await db.examAttempt.deleteMany({ where: { userId: actor.id } }).catch(() => {})
      await db.user.deleteMany({ where: { id: actor.id } }).catch(() => {})
    }
  })

  test('active timed capstone forces serverGuideGate off, prevents certGate bypass, rejects token replay, and triggers cooldown after 2 fails', async () => {
    // 1. Start timed capstone attempt #1
    const start1Res = await labsPOST(new Request('http://localhost/api/soc/academy/labs', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie, 'x-btd-guide-mode': 'guided' },
      body: JSON.stringify({ action: 'start-capstone', capstoneId: 'capstone-l1-shift' }),
    }))
    expect(start1Res.status).toBe(200)
    const start1 = (await start1Res.json()) as { attemptToken: string }
    expect(start1.attemptToken).toBeTruthy()

    // 2. serverGuideGate MUST report off=true even if client sends 'guided'
    const gate = await serverGuideGate({ clientMode: 'guided', actor })
    expect(gate.off).toBe(true)
    expect(gate.reason).toBe('certification')

    // 3. Hints MUST return 403 while capstone is live
    const hintRes = await labsPOST(new Request('http://localhost/api/soc/academy/labs', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie, 'x-btd-guide-mode': 'guided' },
      body: JSON.stringify({ action: 'hint', labId: 'spl-password-spray', hintIndex: 0 }),
    }))
    expect(hintRes.status).toBe(403)

    // 4. Attempting to bypass certGate by omitting body.certGate MUST fail (requires token)
    const bypassRes = await labsPOST(new Request('http://localhost/api/soc/academy/labs', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie, 'x-btd-guide-mode': 'guided' },
      body: JSON.stringify({ action: 'grade-capstone', capstoneId: 'capstone-l1-shift', report: 'short bypass attempt', aiFeedback: true }),
    }))
    expect(bypassRes.status).toBe(403)

    // 5. Submit attempt #1 (short report -> fail, consumes token)
    const sub1Res = await labsPOST(new Request('http://localhost/api/soc/academy/labs', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie, 'x-btd-guide-mode': 'off' },
      body: JSON.stringify({ action: 'grade-capstone', capstoneId: 'capstone-l1-shift', report: 'Too short.', certGate: true, attemptToken: start1.attemptToken }),
    }))
    expect(sub1Res.status).toBe(200)
    const sub1 = (await sub1Res.json()) as { passed: boolean }
    expect(sub1.passed).toBe(false)

    // 6. Replaying attempt #1 token MUST be rejected with 403
    const replayRes = await labsPOST(new Request('http://localhost/api/soc/academy/labs', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie, 'x-btd-guide-mode': 'off' },
      body: JSON.stringify({ action: 'grade-capstone', capstoneId: 'capstone-l1-shift', report: 'Replay try.', certGate: true, attemptToken: start1.attemptToken }),
    }))
    expect(replayRes.status).toBe(403)

    // 7. Start & fail attempt #2 -> 24h cooldown kicks in for attempt #3
    const start2 = (await (await labsPOST(new Request('http://localhost/api/soc/academy/labs', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ action: 'start-capstone', capstoneId: 'capstone-l1-shift' }),
    }))).json()) as { attemptToken: string }
    const sub2Res = await labsPOST(new Request('http://localhost/api/soc/academy/labs', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ action: 'grade-capstone', capstoneId: 'capstone-l1-shift', report: 'Too short again.', certGate: true, attemptToken: start2.attemptToken }),
    }))
    expect(sub2Res.status).toBe(200)

    const start3Res = await labsPOST(new Request('http://localhost/api/soc/academy/labs', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ action: 'start-capstone', capstoneId: 'capstone-l1-shift' }),
    }))
    expect(start3Res.status).toBe(429)
  })

  test('SOC_SESSION_SALT fails closed in production instead of using a public literal', () => {
    const prevSalt = process.env.SOC_SESSION_SALT
    const prevEnv = process.env.NODE_ENV
    try {
      delete process.env.SOC_SESSION_SALT
      ;(process.env as Record<string, string | undefined>).NODE_ENV = 'production'
      expect(() => issueCapstoneAttempt('u1', 'capstone-l1-shift')).toThrow(/SOC_SESSION_SALT/)
    } finally {
      if (prevSalt !== undefined) process.env.SOC_SESSION_SALT = prevSalt
      else delete process.env.SOC_SESSION_SALT
      ;(process.env as Record<string, string | undefined>).NODE_ENV = prevEnv
    }
  })
})

describe('P1/P2: PBQ opaque shuffling, zero blank credit & SHA-256 validity', () => {
  test('blank submissions earn 0 across all 168 PBQs', () => {
    let total = 0
    for (const bank of Object.values(PBQ_BANKS)) {
      for (const p of bank) {
        total++
        expect(gradePbq(p, null).earned).toBe(0)
        if (p.type === 'rule-match') expect(gradePbq(p, []).earned).toBe(0)
        if (p.type === 'triage-matrix') expect(gradePbq(p, {}).earned).toBe(0)
      }
    }
    expect(total).toBe(168)
  })

  test('seeded pbqToView hides canonical step/event/pick IDs and round-trips via canonicalizePbqAnswer', () => {
    for (const bank of Object.values(PBQ_BANKS)) {
      for (const p of bank) {
        const view = pbqToView(p, 'seed-42')
        if (p.type === 'order-steps' || p.type === 'timeline-build') {
          expect(view.steps?.every((s, i) => s.id === `step_${i}`)).toBe(true)
          const map = opaquePbqIds(p, 'seed-42')
          const ans = (p.rubric.order ?? []).map((id) => map.steps.get(id)!)
          expect(gradePbq(p, canonicalizePbqAnswer(p, 'seed-42', ans)).earned).toBe(p.points)
        }
        if (p.type === 'rule-match') {
          expect(view.events?.every((e, i) => e.id === `ev_${i}`)).toBe(true)
          const map = opaquePbqIds(p, 'seed-42')
          const ans = (p.rubric.matching ?? []).map((id) => map.events.get(id)!)
          expect(gradePbq(p, canonicalizePbqAnswer(p, 'seed-42', ans)).earned).toBe(p.points)
        }
        if (p.type === 'siem-query' || p.type === 'config-hardening') {
          for (const f of view.picks ?? []) {
            expect(f.options.every((o, i) => o.id === `opt_${i}`)).toBe(true)
          }
          const map = opaquePbqIds(p, 'seed-42')
          const ans: Record<string, string> = {}
          for (const [k, v] of Object.entries(p.rubric.picks ?? {})) ans[k] = map.picks[k]!.get(v)!
          expect(gradePbq(p, canonicalizePbqAnswer(p, 'seed-42', ans)).earned).toBe(p.points)
        }
      }
    }
  })

  test('separation-*.ts PBQ banks contain only valid 64-char SHA-256 hex strings', () => {
    const dir = 'src/lib/soc/pbq/banks'
    for (const file of readdirSync(dir).filter((f) => f.startsWith('separation-') && f.endsWith('.ts'))) {
      const content = readFileSync(join(dir, file), 'utf8')
      const matches = content.match(/[0-9a-fA-F]{60,70}/g) ?? []
      for (const m of matches) {
        expect(`${file}:${m.length}`).toBe(`${file}:64`)
      }
    }
  })
})

describe('P1/P2: Career path counts, Exam-Readiness placement & typo fix', () => {
  test('all 7 career paths match actual lesson and module counts', () => {
    for (const path of CAREER_PATHS) {
      const step = path.steps.find((s) => s.kind === 'course')
      expect(step?.ref).toBeTruthy()
      const track = ACADEMY_TRACKS.find((t) => t.code === step!.ref)!
      const modCount = trackExtras(track.code)?.modules.length ?? 0
      expect(step!.detail).toContain(`${track.lessons.length} lessons in ${modCount} modules`)
    }
  })

  test('Exam-Readiness Mastery sits on its designated anchor lesson of every track', async () => {
    // 2027-01-02 counts audit §2: the overlay used to append to the
    // LAST lesson, ignoring entry.lessonId — after the depth lessons
    // landed, that put cert tables on unrelated depth lessons. The
    // pin now holds the anchor contract (exactly one carrier per
    // track, and it is the anchor), which is stricter than the old
    // final-lesson check.
    const { EXAM_READINESS_SECTIONS } = await import('../src/lib/soc/academy-exam-readiness-overlay')
    for (const track of ACADEMY_TRACKS) {
      const entry = EXAM_READINESS_SECTIONS[track.code]!
      expect(entry).toBeDefined()
      const carriers = track.lessons.filter((l) =>
        l.sections.some((s) => s.h.startsWith('Exam-Readiness Mastery:')))
      expect(carriers.map((l) => l.id)).toEqual([entry.lessonId])
    }
  })

  test('Sysmon 7045/1 typo is fixed', () => {
    const src = readFileSync('src/lib/soc/academy-curriculum-l3.ts', 'utf8')
    expect(src).not.toContain('Sysmon 7045/1')
    expect(src).toContain('System 7045 / Sysmon 1')
  })
})
