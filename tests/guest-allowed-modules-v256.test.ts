// ============================================================
// tests/guest-allowed-modules-v256.test.ts — A6/F16: GuestLink
// allowedModules enforcement.
//
//   • DEFAULT: a guest link with no allowlist grants FULL learner
//     access to every module (check all things) — the admin must
//     explicitly limit a specific link for any restriction to exist.
//   • When limited: server-side enforcement per request — guard-mapped
//     module routes 403 outside the allowlist, the shared action
//     surface 403s outside the allowlist, cross-module infra
//     (state/auth/profile) keeps working for the guest.
//   • The allowlist is re-read from the link row on EVERY request
//     (same contract as revoke/expiry), carried on the Actor, and
//     surfaced by the auth route + guest banner honestly.
// ============================================================
import { afterAll, describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { db } from '@/lib/db'
import { SESSION_COOKIE, userForRequest, registerWithEmail } from '@/lib/soc/auth'
import {
  createGuestLink, redeemGuestLink, listGuestLinks,
  GUEST_LIMITABLE_MODULES, normalizeGuestAllowedModules, parseGuestAllowedModules,
} from '@/lib/soc/guest'
import { guard, guestModuleAllowed, guestActionModule, GUEST_MODULE_OF_ROUTE } from '@/lib/soc/request-guard'
import { ASSISTANT_VIEWS } from '@/lib/soc/assistant-router'

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

const createdUserIds: string[] = []
const createdLinkIds: string[] = []
const guestSessionTokens: string[] = []

function cookieReq(url: string, token: string) {
  return new NextRequest(url, { method: 'GET', headers: { cookie: `${SESSION_COOKIE}=${token}`, 'x-forwarded-for': '198.51.100.77' } })
}

async function makeTempAdmin() {
  const email = `galmod.${randomUUID().slice(0, 8)}@example.test`
  const r = await registerWithEmail(email, 'CorrectHorseBattery99!', 'Admin Galmod')
  if (!('user' in r)) throw new Error('makeTempAdmin failed')
  createdUserIds.push(r.user.id)
  await db.user.update({ where: { id: r.user.id }, data: { role: 'ADMIN' } })
  return r.user.id
}

async function redeemToSession(token: string) {
  const r = await redeemGuestLink(token, '198.51.100.78')
  if (!r.ok) throw new Error('redeem failed')
  createdUserIds.push(r.user.id)
  guestSessionTokens.push(r.token)
  return r
}

afterAll(async () => {
  await db.authSession.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {})
  await db.user.deleteMany({ where: { id: { in: createdUserIds }, email: null } }).catch(() => {})
  await db.user.deleteMany({ where: { id: { in: createdUserIds } } }).catch(() => {})
  await db.guestLink.deleteMany({ where: { id: { in: createdLinkIds } } }).catch(() => {})
})

describe('v256 guest module allowlist — normalization + defaults', () => {
  test('default is FULL access: empty/unknown/invalid input normalizes to null', () => {
    expect(normalizeGuestAllowedModules(undefined)).toBeNull()
    expect(normalizeGuestAllowedModules(null)).toBeNull()
    expect(normalizeGuestAllowedModules('')).toBeNull()
    expect(normalizeGuestAllowedModules([])).toBeNull()
    expect(normalizeGuestAllowedModules(['nonsense', 'admin', 'profile', 'home'])).toBeNull()
    expect(normalizeGuestAllowedModules('academy, triage')).toBe('academy,triage')
    expect(normalizeGuestAllowedModules(['SIGMA', 'hunt'])).toBe('hunt,sigma')
  })

  test('limitable modules stay in sync with the 22 assistant modules minus home/admin/profile', () => {
    expect(GUEST_LIMITABLE_MODULES.length).toBe(ASSISTANT_VIEWS.length - 3)
    for (const id of GUEST_LIMITABLE_MODULES) expect(ASSISTANT_VIEWS).toContain(id)
    expect(GUEST_LIMITABLE_MODULES).not.toContain('admin')
    expect(GUEST_LIMITABLE_MODULES).not.toContain('profile')
    expect(GUEST_LIMITABLE_MODULES).not.toContain('home')
  })

  test('parse round-trips the stored comma form', () => {
    expect(parseGuestAllowedModules(null)).toBeNull()
    expect(parseGuestAllowedModules('academy,triage')).toEqual(['academy', 'triage'])
  })
})

describe('v256 guest module allowlist — link rows + actor carry', () => {
  test('createGuestLink default stores no allowlist; a limited link stores the normalized set; list surfaces both', async () => {
    const adminId = await makeTempAdmin()
    const full = await createGuestLink(adminId, { label: 'full-access', maxUses: 1 })
    if (!full.ok) throw new Error('full link failed')
    createdLinkIds.push(full.id)
    expect(full.allowedModules).toBeNull()

    const limited = await createGuestLink(adminId, { label: 'academy-only', maxUses: 5, allowedModules: ['academy', 'triage', 'bogus'] })
    if (!limited.ok) throw new Error('limited link failed')
    createdLinkIds.push(limited.id)
    expect(limited.allowedModules).toBe('academy,triage')

    const links = await listGuestLinks()
    const fullRow = links.find((l) => l.id === full.id)
    const limitedRow = links.find((l) => l.id === limited.id)
    expect(fullRow?.allowedModules).toBeNull()
    expect(limitedRow?.allowedModules).toEqual(['academy', 'triage'])
  })

  test('redemption + userForRequest carry the allowlist (default link → null = full access)', async () => {
    const adminId = await makeTempAdmin()
    const full = await createGuestLink(adminId, { label: 'carry-full', maxUses: 1 })
    const limited = await createGuestLink(adminId, { label: 'carry-limited', maxUses: 1, allowedModules: ['academy'] })
    if (!full.ok || !limited.ok) throw new Error('link creation failed')
    createdLinkIds.push(full.id, limited.id)

    const fullUrl = full.url // /api/soc/guest?token=<hex>
    const limitedUrl = limited.url
    const fullToken = new URLSearchParams(fullUrl.split('?')[1]).get('token')!
    const limitedToken = new URLSearchParams(limitedUrl.split('?')[1]).get('token')!

    const gFull = await redeemToSession(fullToken)
    const gLimited = await redeemToSession(limitedToken)

    const actorFull = await userForRequest(cookieReq('http://x/api/soc/state', gFull.token))
    const actorLimited = await userForRequest(cookieReq('http://x/api/soc/state', gLimited.token))
    expect(actorFull?.isGuest).toBeTrue()
    expect(actorFull?.guestAllowedModules ?? null).toBeNull() // default: nothing restricted
    expect(actorLimited?.isGuest).toBeTrue()
    expect(actorLimited?.guestAllowedModules).toEqual(['academy'])
  })
})

describe('v256 guest module allowlist — guard + action enforcement', () => {
  test('a limited guest: allowed module routes pass, blocked module routes 403, infra stays open; the default guest passes everything', async () => {
    const adminId = await makeTempAdmin()
    const limited = await createGuestLink(adminId, { label: 'enforce', maxUses: 2, allowedModules: ['academy', 'triage'] })
    const full = await createGuestLink(adminId, { label: 'enforce-full', maxUses: 1 })
    if (!limited.ok || !full.ok) throw new Error('links failed')
    createdLinkIds.push(limited.id, full.id)
    const limitedToken = new URLSearchParams(limited.url.split('?')[1]).get('token')!
    const fullToken = new URLSearchParams(full.url.split('?')[1]).get('token')!
    const gLimited = await redeemToSession(limitedToken)
    const gFull = await redeemToSession(fullToken)

    const reqLimited = (route: string) => cookieReq(`http://x/api/soc/${route}`, gLimited.token)
    const reqFull = (route: string) => cookieReq(`http://x/api/soc/${route}`, gFull.token)

    // allowed module route (quiz → academy)
    const okQuiz = await guard(reqLimited('quiz'), { route: 'quiz' })
    expect(okQuiz.ok).toBeTrue()
    // blocked module route (sigma) — 403 naming the limit
    const blocked = await guard(reqLimited('sigma'), { route: 'sigma' })
    expect(blocked.ok).toBeFalse()
    expect(blocked.response!.status).toBe(403)
    const body = (await blocked.response!.json()) as { error: string }
    expect(body.error).toContain('limited to: academy, triage')
    // cross-module infra (state) stays open for the SAME limited guest
    const stateOk = await guard(reqLimited('state'), { route: 'state' })
    expect(stateOk.ok).toBeTrue()
    // the default guest passes the same sigma route — full access by design
    const sigmaFull = await guard(reqFull('sigma'), { route: 'sigma' })
    expect(sigmaFull.ok).toBeTrue()
  })

  test('guestModuleAllowed + guestActionModule unit contracts', () => {
    const learner = { id: 'l', username: 'l', role: 'LEARNER' } as const
    expect(guestModuleAllowed(learner as never, 'sigma')).toBeTrue()
    const guestOpen = { id: 'g', username: 'g', role: 'LEARNER', isGuest: true, guestAllowedModules: null } as const
    expect(guestModuleAllowed(guestOpen as never, 'sigma')).toBeTrue()
    const guestLimited = { id: 'g', username: 'g', role: 'LEARNER', isGuest: true, guestAllowedModules: ['academy'] } as const
    expect(guestModuleAllowed(guestLimited as never, 'academy')).toBeTrue()
    expect(guestModuleAllowed(guestLimited as never, 'sigma')).toBeFalse()

    expect(guestActionModule('classify')).toBe('triage')
    expect(guestActionModule('incident-close')).toBe('incidents')
    expect(guestActionModule('campaign-incident')).toBe('incidents')
    expect(guestActionModule('contain')).toBe('incidents')
    expect(guestActionModule('playbook-step')).toBe('playbooks')
    expect(guestActionModule('vm-status')).toBe('vulns')
    expect(guestActionModule('mail-gw')).toBe('mail')
    expect(guestActionModule('set-goal-track')).toBe('career')
    expect(guestActionModule('lesson-complete')).toBe('training')
  })

  test('the shared action route 403s a blocked module BEFORE any store work', async () => {
    const adminId = await makeTempAdmin()
    const limited = await createGuestLink(adminId, { label: 'action-enforce', maxUses: 1, allowedModules: ['triage'] })
    if (!limited.ok) throw new Error('link failed')
    createdLinkIds.push(limited.id)
    const token = new URLSearchParams(limited.url.split('?')[1]).get('token')!
    const g = await redeemToSession(token)

    // POST with Origin header (CSRF check needs it for cookie sessions)
    const req = new NextRequest('http://x/api/soc/action', {
      method: 'POST',
      headers: {
        cookie: `${SESSION_COOKIE}=${g.token}`,
        'content-type': 'application/json',
        origin: 'http://x',
        'x-forwarded-for': '198.51.100.79',
      },
      body: JSON.stringify({ type: 'vm-status', findingId: 'none', status: 'queued' }),
    })
    const { POST } = await import('@/app/api/soc/action/route')
    const res = await POST(req as never)
    expect(res.status).toBe(403)
    const j = (await res.json()) as { message: string }
    expect(j.message).toContain('limited to: triage')
  })
})

describe('v256 guest module allowlist — surface wiring (source pins)', () => {
  test('the admin console exposes the limit input and per-link limits; the banner is honest when limited', () => {
    const consoleUi = src('src/components/soc/admin-console.tsx')
    expect(consoleUi).toContain('Limit modules (optional')
    expect(consoleUi).toContain('empty = ALL modules')
    expect(consoleUi).toContain('Limited modules:')

    const banner = src('src/components/soc/soc-app.tsx')
    expect(banner).toContain('Full learner access to check all modules') // default stays full
    expect(banner).toContain('This link is limited to:')

    const authRoute = src('src/app/api/soc/auth/route.ts')
    expect(authRoute).toContain('guestAllowedModules: u.guestAllowedModules ?? null')

    const guardSrc = src('src/lib/soc/request-guard.ts')
    expect(guardSrc).toContain('GUEST_MODULE_OF_ROUTE')
    expect(guardSrc).toContain('this guest link is limited to:')

    const actionSrc = src('src/app/api/soc/action/route.ts')
    expect(actionSrc).toContain('guestModuleAllowed(actor, guestActionModule')
  })

  test('guard route map covers every limitable module that owns an API route', () => {
    const mapped = new Set(Object.values(GUEST_MODULE_OF_ROUTE))
    // every mapped module id must be a real limitable module
    for (const m of mapped) expect(GUEST_LIMITABLE_MODULES).toContain(m)
  })
})
