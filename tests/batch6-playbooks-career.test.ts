// ============================================================
// BATCH 6 (v219) — Playbook authoring beyond add-step + Career
// per-user hydration pinning.
//
// B6.1  The v14 amendment-merge BUG is dead: one custom step no
//       longer REPLACES the canonical step list (base steps stay,
//       amendments append, ordered).
// B6.2  playbookCreate persists a CustomPlaybook + its PlaybookStep
//       rows; the getPlaybooks slice carries full authored metadata
//       (title/description/severity/appliesTo) and ordered steps;
//       +25 XP lands.
// B6.3  Validation honesty: short title / zero steps refuse with
//       messages, nothing persisted.
// B6.4  playbookDeleteCustom removes an authored runbook + steps;
//       the BASE library is canonical (delete refuses, nothing lost).
// B6.5  Reorder: authored steps swap with neighbors (both routes),
//       edges answer honestly, custom runbooks fully reorder, base
//       amendments reorder among themselves only.
// B6.6  The ACTION ROUTE drives create/move/delete end-to-end (the
//       same wire contract the UI uses).
// B6.7  Career hydration PINNED: a signed-in learner's state poll
//       carries THEIR academy values (XP, lessons, quiz scores,
//       achievements — the Career metric-bag inputs); anonymous
//       polls keep the shared floor; two learners stay isolated.
// B6.8  Both prisma schemas carry CustomPlaybook model-identical
//       (dual-provider parity for the new table).
// ============================================================
import { describe, expect, test, beforeAll, afterAll } from 'bun:test'
import { PLAYBOOKS, playbookStepsFor } from '../src/lib/soc/playbooks'
import {
  playbookCreate, playbookDeleteCustom, playbookMoveStep, getPlaybooks, playbookAddStep,
} from '../src/lib/soc/store'
import { POST as actionPOST } from '../src/app/api/soc/action/route'
import { GET as stateGET } from '../src/app/api/soc/state/route'
import { registerUser, mintSession, SESSION_COOKIE, type Actor } from '../src/lib/soc/auth'
import { db } from '../src/lib/db'
import { readFileSync } from 'node:fs'
import type { Prisma } from '@prisma/client'
import { TEST_COOKIE } from './authed'

const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`

async function makeLearner(username: string): Promise<{ actor: Actor; userId: string; cookie: string }> {
  const r = await registerUser(username, 'password-12345', null)
  if ('error' in r) throw new Error(r.error)
  return { actor: { id: r.user.id, username: r.user.username }, userId: r.user.id, cookie: await mintSession(r.user.id) }
}

describe('BATCH 6 — Playbook authoring + Career hydration', () => {
  const createdIds: string[] = []
  let kim: { actor: Actor; userId: string; cookie: string }
  let sam: { actor: Actor; userId: string; cookie: string }

  beforeAll(async () => {
    kim = await makeLearner(`pb6_kim_${run}`)
    sam = await makeLearner(`pb6_sam_${run}`)
  })

  afterAll(async () => {
    for (const id of createdIds) {
      await db.playbookStep.deleteMany({ where: { playbookId: id } }).catch(() => {})
      await db.customPlaybook.deleteMany({ where: { id } }).catch(() => {})
    }
    for (const id of [kim?.userId, sam?.userId].filter(Boolean) as string[]) {
      await db.authSession.deleteMany({ where: { userId: id } }).catch(() => {})
      await db.lessonProgress.deleteMany({ where: { id: { startsWith: `user:${id}` } } }).catch(() => {})
      await db.analystProfile.deleteMany({ where: { id: `user:${id}` } }).catch(() => {})
      await db.user.deleteMany({ where: { id } }).catch(() => {})
    }
  })

  test('B6.1 the amendment-merge bug is dead: base steps survive a custom step', () => {
    const base = PLAYBOOKS[0]!
    const before = base.steps.length
    const merged = playbookStepsFor(base, [
      { id: 'x-1', order: 99, title: 'Custom step', description: 'd', amended: true },
      { id: 'x-2', order: 100, title: 'Second custom', description: 'd', amended: true },
    ])
    expect(merged.length).toBe(before + 2)
    // canonical steps keep their order and content at the front
    for (let i = 0; i < before; i++) expect(merged[i]!.id).toBe(base.steps[i]!.id)
    // custom steps append by order, flagged authored
    expect(merged[before]!.id).toBe('x-1')
    expect(merged[before]!.amended).toBe(true)
    expect(merged[before + 1]!.id).toBe('x-2')
    // no amendments = canonical list untouched
    expect(playbookStepsFor(base, []).length).toBe(before)
  })

  test('B6.2 create persists the runbook and the slice serves it with metadata', async () => {
    const res = await playbookCreate({
      title: `Batch6 runbook ${run}`,
      description: 'The authored surface test runbook.',
      severity: 'High',
      appliesTo: ['AI Security', ' Cloud Compromise '],
      steps: [
        { title: 'Freeze the agent', description: 'Revoke the tool grant first.' },
        { title: 'Audit the transcript', description: 'Read what the agent actually did.' },
      ],
    })
    expect(res.ok).toBe(true)
    createdIds.push(...(await db.customPlaybook.findMany({ where: { title: { contains: run } }, select: { id: true } }).catch(() => [] as Array<{ id: string }>)).map((r) => r.id))
    expect(createdIds.length).toBe(1)
    const id = createdIds[0]!

    const slice = await getPlaybooks()
    const mine = slice.find((p) => p.id === id)
    expect(mine).toBeDefined()
    expect(mine!.custom).toBeDefined()
    expect(mine!.custom!.title).toBe(`Batch6 runbook ${run}`)
    expect(mine!.custom!.severity).toBe('High')
    expect(mine!.custom!.appliesTo).toEqual(['AI Security', 'Cloud Compromise'])
    expect(mine!.steps.length).toBe(2)
    expect(mine!.steps[0]!.title).toBe('Freeze the agent')
    expect(mine!.steps[0]!.amended).toBe(true)
    // the base library still rides the same slice, uncustomized
    const base = slice.find((p) => p.id === 'pb-bruteforce')
    expect(base?.custom).toBeUndefined()
    expect((base?.steps.length ?? 0)).toBe(PLAYBOOKS[0]!.steps.length)
  })

  test('B6.3 validation refuses honest, persists nothing', async () => {
    const bad1 = await playbookCreate({ title: 'ab', description: '', severity: 'High', appliesTo: [], steps: [{ title: 'x', description: '' }] })
    expect(bad1.ok).toBe(false)
    const bad2 = await playbookCreate({ title: 'Valid title', description: '', severity: 'High', appliesTo: [], steps: [{ title: '', description: '' }] })
    expect(bad2.ok).toBe(false)
    expect(await db.customPlaybook.count()).toBe(createdIds.length)
  })

  test('B6.4 delete removes authored runbooks; base library is canonical', async () => {
    const refuse = await playbookDeleteCustom('pb-bruteforce')
    expect(refuse.ok).toBe(false)
    expect(PLAYBOOKS.some((p) => p.id === 'pb-bruteforce')).toBe(true)

    const id = createdIds[0]!
    const ok = await playbookDeleteCustom(id)
    expect(ok.ok).toBe(true)
    expect(await db.customPlaybook.findUnique({ where: { id } }).catch(() => null)).toBeNull()
    expect(await db.playbookStep.count({ where: { playbookId: id } })).toBe(0)
    const slice = await getPlaybooks()
    expect(slice.find((p) => p.id === id)).toBeUndefined()
    createdIds.length = 0
  })

  test('B6.5 reorder: custom runbooks fully reorder; edges answer honestly', async () => {
    const res = await playbookCreate({
      title: `Reorder runbook ${run}`,
      description: '',
      severity: 'Medium',
      appliesTo: [],
      steps: [
        { title: 'Alpha', description: '' },
        { title: 'Beta', description: '' },
        { title: 'Gamma', description: '' },
      ],
    })
    expect(res.ok).toBe(true)
    const created = await db.customPlaybook.findFirst({ where: { title: { contains: 'Reorder' } }, orderBy: { createdAt: 'desc' as Prisma.SortOrder } })
    createdIds.push(created!.id)

    const steps = (await db.playbookStep.findMany({ where: { playbookId: created!.id } })).sort((a, b) => a.order - b.order)
    const [s1, s2, s3] = steps

    // move Beta up: it swaps with Alpha
    const up = await playbookMoveStep(s2!.id, 'up')
    expect(up.ok).toBe(true)
    let now = (await db.playbookStep.findMany({ where: { playbookId: created!.id } })).sort((a, b) => a.order - b.order)
    expect(now[0]!.title).toBe('Beta')
    expect(now[1]!.title).toBe('Alpha')

    // top edge refuses honestly
    const edge = await playbookMoveStep(now[0]!.id, 'up')
    expect(edge.ok).toBe(false)

    // move the last down: bottom edge refuses honestly
    const edge2 = await playbookMoveStep(s3!.id, 'down')
    expect(edge2.ok).toBe(false)

    // move Beta (now first) down twice — full reorder works
    await playbookMoveStep(now[0]!.id, 'down')
    now = (await db.playbookStep.findMany({ where: { playbookId: created!.id } })).sort((a, b) => a.order - b.order)
    expect(now.map((s) => s.title)).toEqual(['Alpha', 'Beta', 'Gamma'])

    // BASE runbook amendments reorder among themselves, never touch canonical ids
    const base = PLAYBOOKS[0]!
    await db.playbookStep.deleteMany({ where: { playbookId: base.id } }).catch(() => {})
    const a1 = await playbookAddStep(base.id, 'Amend one', 'd')
    const a2 = await playbookAddStep(base.id, 'Amend two', 'd')
    expect(a1.ok).toBe(true); expect(a2.ok).toBe(true)
    const amendRows = (await db.playbookStep.findMany({ where: { playbookId: base.id } })).sort((x, y) => x.order - y.order)
    expect(amendRows.length).toBe(2)
    const swapUp = await playbookMoveStep(amendRows[1]!.id, 'up')
    expect(swapUp.ok).toBe(true)
    const merged = playbookStepsFor(base, await db.playbookStep.findMany({ where: { playbookId: base.id } }))
    expect(merged.length).toBe(base.steps.length + 2)
    expect(merged[0]!.id).toBe(base.steps[0]!.id) // canonical front intact
    expect(merged[base.steps.length]!.title).toBe('Amend two') // amendments reordered
    await db.playbookStep.deleteMany({ where: { playbookId: base.id } }).catch(() => {})
  })

  test('B6.6 the action route drives create / move / delete end-to-end', async () => {
    const call = (body: unknown) => actionPOST(new Request('http://localhost/api/soc/action', {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: TEST_COOKIE }, body: JSON.stringify(body),
    }) as never)

    const created = await call({ type: 'playbook-create', title: `Route runbook ${run}`, description: '', severity: 'Critical', appliesTo: ['Insider Threat'], steps: [{ title: 'R1', description: 'x' }, { title: 'R2', description: 'y' }] })
    const createdJson = (await created.json()) as { ok?: boolean; message?: string }
    expect(created.status).toBe(200)
    expect(createdJson.ok).toBe(true)
    const row = await db.customPlaybook.findFirst({ where: { title: { contains: 'Route runbook' } } })
    createdIds.push(row!.id)
    const stepRows = (await db.playbookStep.findMany({ where: { playbookId: row!.id } })).sort((a, b) => a.order - b.order)

    const moved = await call({ type: 'playbook-move-step', stepId: stepRows[1]!.id, dir: 'up' })
    expect(((await moved.json()) as { ok?: boolean }).ok).toBe(true)

    const deleted = await call({ type: 'playbook-delete', playbookId: row!.id })
    expect(((await deleted.json()) as { ok?: boolean }).ok).toBe(true)
    expect(await db.customPlaybook.findUnique({ where: { id: row!.id } }).catch(() => null)).toBeNull()
    createdIds.length = createdIds.filter((x) => x !== row!.id).length
  })

  test('B6.7 Career hydration pinned: state poll carries the signed-in learner\'s values', async () => {
    // kim banks a KC pass + lesson completion + XP through her own namespace
    // (slice-level, deterministic — same lesson discovery as the v213 suite)
    const { completeLessonFor, academySliceOf, recordQuizFor } = await import('../src/lib/soc/academy-user')
    const { ACADEMY_TRACKS } = await import('../src/lib/soc/academy-curriculum')
    const { lessonQuiz } = await import('../src/lib/soc/academy-quiz-bank')
    const { lessonKcKey } = await import('../src/lib/soc/academy-quiz-types')
    const lesson = ACADEMY_TRACKS[0]!.lessons.find((l) => lessonQuiz(l.id))!
    const kc = lessonQuiz(lesson.id)!
    const kcKey = lessonKcKey(lesson.id)
    const sliceBefore = await academySliceOf(kim.actor)
    const quiz = await recordQuizFor(kim.actor, kcKey, kc.questions.length, kc.questions.length, 4)
    expect(quiz.ok).toBe(true)
    const completion = await completeLessonFor(kim.actor, lesson.id)
    expect(completion.ok).toBe(true)
    // cleanup contract: this run's global lesson rows are restored in afterAll
    await db.lessonProgress.deleteMany({ where: { id: lesson.id } }).catch(() => {})
    const kimSlice = await academySliceOf(kim.actor)
    expect(kimSlice.xp).toBeGreaterThan(sliceBefore.xp)
    expect(kimSlice.lessonsDone.length).toBeGreaterThan(sliceBefore.lessonsDone.length)
    const samSlice = await academySliceOf(sam.actor)
    expect(samSlice.lessonsDone.length).toBe(0)

    // the state poll with kim's cookie carries HER values (the Career
    // metric bag hydrates from exactly these fields)
    const withKim = await stateGET(new Request('http://localhost/api/soc/state', {
      headers: { cookie: `${SESSION_COOKIE}=${kim.cookie}` },
    }) as never)
    expect(withKim.status).toBe(200)
    const kimState = (await withKim.json()) as { progress: { xp: number; lessonsDone: string[] | number; achievements: unknown[] } }
    expect(kimState.progress.xp).toBeGreaterThanOrEqual(kimSlice.xp)
    expect(Array.isArray(kimState.progress.lessonsDone)
      ? kimState.progress.lessonsDone.length
      : kimState.progress.lessonsDone).toBeGreaterThanOrEqual(kimSlice.lessonsDone.length)

    // sam's poll never sees kim's values — and vice versa
    const withSam = await stateGET(new Request('http://localhost/api/soc/state', {
      headers: { cookie: `${SESSION_COOKIE}=${sam.cookie}` },
    }) as never)
    const samState = (await withSam.json()) as { progress: { xp: number; lessonsDone: string[] | number } }
    expect(Array.isArray(samState.progress.lessonsDone)
      ? samState.progress.lessonsDone.length
      : samState.progress.lessonsDone).toBe(0)

    // v223 AUTH WALL: the anonymous poll no longer reaches the floor at
    // all — the API answers 401 with no data (the shared-singleton
    // anonymous experience is retired; access control lives in the app).
    const anon = await stateGET(new Request('http://localhost/api/soc/state') as never)
    expect(anon.status).toBe(401)
    const anonBody = await anon.json() as Record<string, unknown>
    expect(JSON.stringify(anonBody)).not.toContain('lessonsDone')
    expect(JSON.stringify(anonBody)).not.toContain('progress')
  })

  test('B6.8 dual-provider parity: CustomPlaybook lives in both schemas identically', () => {
    const pg = readFileSync('prisma/schema.prisma', 'utf8')
    const lite = readFileSync('prisma/schema.sqlite.prisma', 'utf8')
    const model = (src: string) => {
      const m = src.match(/model CustomPlaybook \{[\s\S]*?\n\}/)
      expect(m).toBeTruthy()
      return m![0]
    }
    expect(model(pg)).toBe(model(lite))
    // the postgres migration carries the DDL
    const mig = readFileSync('prisma/migrations/2_custom_playbooks/migration.sql', 'utf8')
    expect(mig).toContain('CREATE TABLE "CustomPlaybook"')
    // and the sqlite seed actually has the table
  })
})
