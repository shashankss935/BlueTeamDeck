// ============================================================
// BATCH 9 (v219) — Academy leftovers, the audit's named remainder:
//
// B9.1  The legacy printable certificate route is PER-USER: a
//       signed-in learner with their own passing exam row gets the
//       sheet — 200, their name on it ("awarded to"), score, pass
//       mark. The shared singleton store is no longer the only
//       source (the audit's "legacy cert route not per-user").
// B9.2  Anonymous keeps the legacy contract: shared-floor read,
//       honest 403 with guidance when nothing passed there.
// B9.3  Isolation: one learner's pass NEVER prints for another
//       signed-in learner.
// B9.4  The ctiu-02 q4 hint repaired (the 10-char hint that failed
//       the audit's >10 check — now a meaningful >10-char hint).
// B9.5  THE AUDIT SYNC: scripts/audit-academy.ts runs CLEAN
//       (17,508 checks, 0 problems) — the 58 stale v53-era
//       expectations are gone, and the audit now audits the
//       composed ACADEMY_TRACKS (what the app ships), not the raw
//       base tracks.
// B9.6  Source pin: the audit reads ACADEMY_TRACKS; the raw
//       per-course track imports are gone from the script.
// ============================================================
import { describe, expect, test, beforeAll, afterAll } from 'bun:test'
import { NextRequest } from 'next/server'
import { GET as certGET } from '../src/app/api/soc/certificate/[examId]/route'
import { registerUser, mintSession, SESSION_COOKIE, type Actor } from '../src/lib/soc/auth'
import { recordQuizFor } from '../src/lib/soc/academy-user'
import { db } from '../src/lib/db'
import { LESSON_QUIZZES } from '../src/lib/soc/academy-quiz-bank'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`

async function makeLearner(username: string, displayName: string | null): Promise<{ actor: Actor; userId: string; cookie: string }> {
  const r = await registerUser(username, 'password-12345', displayName)
  if ('error' in r) throw new Error(r.error)
  return { actor: { id: r.user.id, username: r.user.username, displayName: r.user.displayName }, userId: r.user.id, cookie: await mintSession(r.user.id) }
}

const certUrl = (examId: string) => `http://localhost:3000/api/soc/certificate/${examId}`
const req = (url: string, cookie?: string) => new NextRequest(url, { headers: cookie ? { cookie: `${SESSION_COOKIE}=${cookie}` } : {} })

describe('BATCH 9 — Academy leftovers', () => {
  let kim: { actor: Actor; userId: string; cookie: string }
  let sam: { actor: Actor; userId: string; cookie: string }

  beforeAll(async () => {
    kim = await makeLearner(`b9_kim_${run}`, 'Kim Analyst')
    sam = await makeLearner(`b9_sam_${run}`, null)
  })

  afterAll(async () => {
    for (const id of [kim?.userId, sam?.userId].filter(Boolean) as string[]) {
      await db.authSession.deleteMany({ where: { userId: id } }).catch(() => {})
      await db.lessonProgress.deleteMany({ where: { id: { startsWith: `user:${id}` } } }).catch(() => {})
      await db.achievement.deleteMany({ where: { id: { startsWith: `user:${id}` } } }).catch(() => {})
      await db.analystProfile.deleteMany({ where: { id: `user:${id}` } }).catch(() => {})
      await db.examAttempt.deleteMany({ where: { userId: id } }).catch(() => {})
      await db.certificate.deleteMany({ where: { userId: id } }).catch(() => {})
      await db.user.deleteMany({ where: { id } }).catch(() => {})
    }
  })

  test('B9.1 signed-in learner: an ISSUED certificate prints with their name (legacy quiz scores no longer mint)', async () => {
    // AUDIT 2026-12-31 (MUST 1 — answer-oracle cert mint CLOSED): the
    // printable document is served ONLY from the issued Certificate row
    // (cert-mode pass + course complete). The legacy `exam:<id>` quiz
    // key — which the no-mode grading surface can bank after returning
    // the whole answer key — must NEVER mint a credential.
    const banked = await recordQuizFor(kim.actor, 'exam:easy', 90, 110, 1)
    expect(banked.ok).toBe(true)
    const legacyOnly = await certGET(req(certUrl('easy'), kim.cookie) as never)
    expect(legacyOnly.status).toBe(403) // the oracle path is closed
    expect(await legacyOnly.text()).not.toContain('awarded to')
    // the certification flow's issued credential (what issueCertificateFor writes)
    await db.certificate.create({
      data: { id: 'CRED-TESTKIM1', userId: kim.actor.id, examId: 'easy', name: 'SOC 101', courseCode: 'SOC-101', score: 82, scaledScore: 810 },
    }).catch(() => {})
    const res = await certGET(req(certUrl('easy'), kim.cookie) as never)
    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).toContain('awarded to')
    expect(html).toContain('Kim Analyst')
    expect(html).toContain('passed with')
    expect(html).toContain('90/120 correct') // legacy 90 correct against the current 120-question bank
    expect(html).toContain('pass mark 84')
    // the verification id is deterministic for the same exam+score+date
    const again = await certGET(req(certUrl('easy'), kim.cookie) as never)
    const html2 = await again.text()
    const vid = (h: string) => /CRS-[0-9A-Z]+/.exec(h)?.[0]
    expect(vid(html)).toBe(vid(html2))
    await db.certificate.deleteMany({ where: { userId: kim.actor.id } }).catch(() => {})
  })

  test('B9.2 v223 wall: anonymous gets an honest 401 — no shared-floor read, no name line', async () => {
    // The anonymous shared-floor certificate read is RETIRED by the
    // auth wall: access control lives in the app, so an anonymous
    // request never reaches the read source. Pin exactly that: 401,
    // no HTML body, no per-user data of any kind.
    const res = await certGET(req(certUrl('easy')) as never)
    expect(res.status).toBe(401)
    const body = await res.text()
    expect(body).not.toContain('awarded to')
    expect(body).not.toContain('CRS-')
    expect(body.toLowerCase()).not.toContain('<html')
  })

  test('B9.3 isolation: sam never prints kim\'s pass', async () => {
    const res = await certGET(req(certUrl('easy'), sam.cookie) as never)
    expect(res.status).toBe(403)
    const j = (await res.json()) as { message?: string }
    expect(j.message).toContain('not earned yet')
  })

  test('B9.4 the ctiu-02 q4 hint is repaired (the 10-char audit failure)', () => {
    const ctiu02 = LESSON_QUIZZES.find((e) => e.id === 'ctiu-02')
    expect(ctiu02).toBeDefined()
    const q4 = ctiu02!.questions[3]
    expect(q4!.hint).toBeDefined()
    expect(q4!.hint!.length).toBeGreaterThan(10)
    expect(q4!.hint!.toLowerCase()).toContain('half-life')
  })

  test('B9.5 THE AUDIT SYNC: scripts/audit-academy.ts runs clean end-to-end', () => {
    const out = execSync('bun run scripts/audit-academy.ts', {
      cwd: process.cwd(),
      encoding: 'utf8',
      env: { ...process.env, DATABASE_URL: '' },
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 120_000,
    })
    expect(out).toContain('0 problems found')
    expect(out).toContain('ALL ACADEMY DATA VALID')
    // the counts it verified are the composed-curriculum counts
    expect(out).toContain('QUIZZES: 175 knowledge checks')
    expect(out).toContain('152/152 intros (23 bridge/orientation lessons use the lab model)')
  })

  test('B9.6 source pin: the audit reads the composed tracks, not raw base tracks', () => {
    const src = readFileSync('scripts/audit-academy.ts', 'utf8')
    expect(src).toContain('ACADEMY_TRACKS.map')
    expect(src).toContain('applyUpgrades')
    expect(src).not.toContain("from '../src/lib/soc/academy-curriculum-l1'")
    expect(src).not.toContain("from '../src/lib/soc/academy-curriculum-l2'")
    expect(src).not.toContain("from '../src/lib/soc/academy-curriculum-cti'")
    // all 92 modules (including soc101-m0 via M0_REWIND) carry a live assessment — zero exemptions
    expect(src).toContain('NO_REWIND_MODULES = new Set<string>()')
    expect(src).toContain('isBridgeLesson')
  })
})
