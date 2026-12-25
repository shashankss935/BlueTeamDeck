// ============================================================
// tests/profile-isolation-multiactor-v256.test.ts — A.1/A.3:
// "Add tests with admin + two learners + guest proving
//  profile/progress/workspace isolation and account-switch
//  cache safety."
//
// Four REAL actors against the live sqlite DB:
//   admin — owns nothing personal beyond their own row
//   learner-1 — works: verdicts bank, a lesson completes, XP moves
//   learner-2 — fresh account: everything must read zero
//   guest — redeemed from a real guest link: isolated temporary row
//
// Proves, per account: the profile ROUTE is session-scoped (the
// served identity is the actor's own), workspace counters bank to the
// actor's row only, Academy progress is per-user, admin data never
// appears as learner/guest personal data, and switching accounts in
// one browser clears the previous account's caches.
// ============================================================
import { afterAll, describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import { db } from '@/lib/db'
import { SESSION_COOKIE, mintSessionPair, registerWithEmail } from '@/lib/soc/auth'
import { profileSliceOf } from '@/lib/soc/profile'
import { academySliceOf, recordWorkspaceOutcomeFor } from '@/lib/soc/academy-user'
import { createGuestLink, redeemGuestLink } from '@/lib/soc/guest'
import { bindAccountBrowserCache, type AccountStorage } from '@/lib/soc/account-scope'
import { GET as profileRouteGet } from '@/app/api/soc/profile/route'
import { GET as adminConsoleGet } from '@/app/api/soc/admin/console/route'

const createdUserIds: string[] = []
const createdLinkIds: string[] = []

function fakeStorage(initial: Record<string, string> = {}): AccountStorage {
  const map = new Map(Object.entries(initial))
  return {
    get length() { return map.size },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v) },
    removeItem: (k: string) => { map.delete(k) },
  }
}

async function newUser(label: string, role: 'ADMIN' | 'LEARNER') {
  const email = `${label}.${randomUUID().slice(0, 8)}@isol.example.net`
  const r = await registerWithEmail(email, 'CorrectHorseBattery99!', label)
  if (!('user' in r)) throw new Error(`newUser(${label}) failed`)
  createdUserIds.push(r.user.id)
  if (role === 'ADMIN') await db.user.update({ where: { id: r.user.id }, data: { role: 'ADMIN' } })
  const pair = await mintSessionPair(r.user.id)
  return { id: r.user.id, email, role, token: pair.token, cookie: `${SESSION_COOKIE}=${pair.token}` }
}

function get(url: string, cookie: string) {
  return new NextRequest(url, { method: 'GET', headers: { cookie, 'x-forwarded-for': '198.51.100.90' } })
}

afterAll(async () => {
  for (const uid of createdUserIds) {
    const prefix = `user:${uid}:`
    await db.lessonProgress.deleteMany({ where: { id: { startsWith: prefix } } }).catch(() => {})
    await db.analystProfile.deleteMany({ where: { id: `user:${uid}` } }).catch(() => {})
  }
  await db.authSession.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {})
  await db.user.deleteMany({ where: { id: { in: createdUserIds } } }).catch(() => {})
  await db.guestLink.deleteMany({ where: { id: { in: createdLinkIds } } }).catch(() => {})
})

describe('v256 A.1/A.3 — profile/progress/workspace isolation across admin + two learners + guest', () => {
  test('learner-1 works; learner-2/admin/guest stay at their own zeros; nothing leaks across accounts', async () => {
    const admin = await newUser('iso-admin', 'ADMIN')
    const learner1 = await newUser('iso-learner-one', 'LEARNER')
    const learner2 = await newUser('iso-learner-two', 'LEARNER')

    const actor1 = { id: learner1.id, username: learner1.email, role: 'LEARNER' } as const
    // learner-1 works: two correct verdicts + one wrong (streak resets), a
    // lesson completion row, XP banks through the workspace outcome.
    await recordWorkspaceOutcomeFor(actor1 as never, { kind: 'classify', correct: true, xpDelta: 12 })
    await recordWorkspaceOutcomeFor(actor1 as never, { kind: 'classify', correct: true, xpDelta: 8 })
    await recordWorkspaceOutcomeFor(actor1 as never, { kind: 'classify', correct: false, xpDelta: 2 })
    await recordWorkspaceOutcomeFor(actor1 as never, { kind: 'incident-close', xpDelta: 5 })
    await db.lessonProgress.create({ data: { id: `user:${learner1.id}:soc-101-intro` } }).catch(() => {})

    const s1 = await academySliceOf(actor1 as never)
    const p1 = await profileSliceOf(learner1.id, null)
    expect(s1.workspace.totalTriages).toBe(3)
    expect(s1.workspace.correctTriages).toBe(2)
    expect(s1.workspace.accuracy).toBe(67)
    expect(s1.workspace.incidentsClosed).toBe(1)
    expect(s1.workspace.streak).toBe(0) // the wrong verdict reset it
    expect(s1.workspace.bestStreak).toBe(2)
    expect(s1.lessonsDone).toContain('soc-101-intro')
    expect(s1.xp).toBeGreaterThan(0)
    expect(p1.identity.id).toBe(learner1.id)
    expect(p1.workspace.totalTriages).toBe(3)

    // learner-2: brand new account — every personal field is zero and
    // learner-1's work is NOT visible through it
    const actor2 = { id: learner2.id, username: learner2.email, role: 'LEARNER' } as const
    const s2 = await academySliceOf(actor2 as never)
    expect(s2.workspace.totalTriages).toBe(0)
    expect(s2.workspace.correctTriages).toBe(0)
    expect(s2.workspace.accuracy).toBe(0)
    expect(s2.workspace.incidentsClosed).toBe(0)
    expect(s2.workspace.streak).toBe(0)
    expect(s2.lessonsDone).toEqual([])
    expect(s2.xp).toBe(0)
    expect(s2.quizScores).toEqual({})

    // admin: their own profile shows THEIR zeros — no learner data appears
    // as admin personal data
    const actorAdmin = { id: admin.id, username: admin.email, role: 'ADMIN' } as const
    const sAdmin = await academySliceOf(actorAdmin as never)
    expect(sAdmin.workspace.totalTriages).toBe(0)
    expect(sAdmin.xp).toBe(0)
    expect(sAdmin.lessonsDone).toEqual([])
  })

  test('the profile ROUTE is session-scoped: each cookie sees only its own identity and record', async () => {
    const admin = await newUser('iso-route-admin', 'ADMIN')
    const learner1 = await newUser('iso-route-one', 'LEARNER')
    const learner2 = await newUser('iso-route-two', 'LEARNER')

    const actor1 = { id: learner1.id, username: learner1.email, role: 'LEARNER' } as const
    await recordWorkspaceOutcomeFor(actor1 as never, { kind: 'classify', correct: true, xpDelta: 10 })

    const res1 = await profileRouteGet(get('http://x/api/soc/profile', learner1.cookie))
    const j1 = (await res1.json()) as { profile: { identity: { id: string; username: string }; workspace: { totalTriages: number }; academy: { xp: number } } }
    expect(res1.status).toBe(200)
    expect(j1.profile.identity.id).toBe(learner1.id)
    expect(j1.profile.workspace.totalTriages).toBe(1)

    const res2 = await profileRouteGet(get('http://x/api/soc/profile', learner2.cookie))
    const j2 = (await res2.json()) as { profile: { identity: { id: string }; workspace: { totalTriages: number }; academy: { xp: number } } }
    expect(j2.profile.identity.id).toBe(learner2.id)
    expect(j2.profile.workspace.totalTriages).toBe(0)
    expect(j2.profile.academy.xp).toBe(0)

    const resAdmin = await profileRouteGet(get('http://x/api/soc/profile', admin.cookie))
    const jAdmin = (await resAdmin.json()) as { profile: { identity: { id: string; role: string }; workspace: { totalTriages: number } } }
    expect(jAdmin.profile.identity.id).toBe(admin.id)
    expect(jAdmin.profile.identity.role).toBe('ADMIN')
    expect(jAdmin.profile.workspace.totalTriages).toBe(0)

    // a learner hitting the ADMIN console sees 403 — admin data only
    // through admin console endpoints, with an admin session
    const res403 = await adminConsoleGet(get('http://x/api/soc/admin/console?view=learners', learner1.cookie))
    expect(res403.status).toBe(403)
    const resAdminOk = await adminConsoleGet(get('http://x/api/soc/admin/console?view=learners', admin.cookie))
    expect(resAdminOk.status).toBe(200)
  })

  test('guest: isolated temporary profile — zeroed, session-scoped, never admin', async () => {
    const admin = await newUser('iso-guest-admin', 'ADMIN')
    const limited = await createGuestLink(admin.id, { label: 'iso-guest', maxUses: 1 })
    if (!limited.ok) throw new Error('guest link failed')
    createdLinkIds.push(limited.id)
    const token = new URLSearchParams(limited.url.split('?')[1]).get('token')!
    const g = await redeemGuestLink(token, '198.51.100.91')
    if (!g.ok) throw new Error('redeem failed')
    createdUserIds.push(g.user.id)
    const guestCookie = `${SESSION_COOKIE}=${g.token}`

    const guestActor = { id: g.user.id, username: g.user.username, role: 'LEARNER', isGuest: true } as const
    const gs = await academySliceOf(guestActor as never)
    expect(gs.workspace.totalTriages).toBe(0)
    expect(gs.xp).toBe(0)

    const res = await profileRouteGet(get('http://x/api/soc/profile', guestCookie))
    const j = (await res.json()) as { profile: { identity: { id: string }; workspace: { totalTriages: number } } }
    expect(j.profile.identity.id).toBe(g.user.id)
    expect(j.profile.workspace.totalTriages).toBe(0)

    // the guest CANNOT reach the admin console even with the session
    const res403 = await adminConsoleGet(get('http://x/api/soc/admin/console?view=learners', guestCookie))
    expect(res403.status).toBe(403)
  })

  test('account-switch cache safety between the two learners in one browser', () => {
    const l1Id = 'iso-learner-one', l2Id = 'iso-learner-two'
    const local = fakeStorage({
      'btd-account-owner-v1': l1Id,
      [`soc-lab-lesson-progress-v1:${l1Id}`]: '{"xp":120}',
      [`btd-assistant-history-v1:${l1Id}`]: '[{"role":"user","content":"hi"}]',
      [`btd-last-view:${l1Id}`]: 'triage',
      'btd-seat-mode': 'L1_60_40',
      'btd-guide-mode': 'solo',
      'theme': 'light',
    })
    const session = fakeStorage({ 'btd-auth-return': '/profile' })

    // learner-2 signs in on the same browser: learner-1's caches die
    expect(bindAccountBrowserCache(l2Id, local, session)).toBeTrue()
    expect(local.getItem(`soc-lab-lesson-progress-v1:${l1Id}`)).toBeNull()
    expect(local.getItem(`btd-assistant-history-v1:${l1Id}`)).toBeNull()
    expect(local.getItem(`btd-last-view:${l1Id}`)).toBeNull()
    expect(local.getItem('btd-seat-mode')).toBeNull()
    expect(local.getItem('btd-guide-mode')).toBeNull()
    expect(local.getItem('btd-account-owner-v1')).toBe(l2Id)
    expect(local.getItem('theme')).toBe('light') // theme is not account data
    expect(session.getItem('btd-auth-return')).toBeNull()

    // same account again: nothing clears
    expect(bindAccountBrowserCache(l2Id, local, session)).toBeFalse()
    // logout: the owner marker + any new account keys clear
    expect(bindAccountBrowserCache(null, local, session)).toBeTrue()
    expect(local.getItem('btd-account-owner-v1')).toBeNull()
  })
})
