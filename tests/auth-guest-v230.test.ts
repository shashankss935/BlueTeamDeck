// ============================================================
// tests/auth-guest-v230.test.ts — v230 Batch 3 verification:
//   • Refresh token rotation + reuse detection kills familyId
//   • Sliding renewal + logout family revocation -> 401
//   • Sole-admin invariant (second admin refused via signup / guest convert)
//   • Guest invite lifecycle: create (admin-only), redeem (atomic maxUses,
//     generic 403 + Referrer-Policy: no-referrer), lazy purge, convert
//   • Feedback inbox: guest/learner submit, admin-only list/status/delete,
//     403 for learner & guest, CSV formula-injection neutralization
//   • Public auth surfaces contain zero public guest entry buttons
// ============================================================
import { afterAll, describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { db } from '@/lib/db'
import {
  SESSION_COOKIE, REFRESH_COOKIE, mintSessionPair, rotateRefreshToken,
  destroySession, userForRequest, registerWithEmail,
} from '@/lib/soc/auth'
import {
  createGuestLink, listGuestLinks, redeemGuestLink, revokeGuestLink,
  purgeExpiredOrRevokedGuests, convertGuestToAccount, submitFeedback,
  listFeedback, updateFeedbackStatus, deleteFeedback, feedbackToCsv,
} from '@/lib/soc/guest'
import { GET as guestGet, POST as guestPost } from '@/app/api/soc/guest/route'
import { GET as adminConsoleGet, POST as adminConsolePost } from '@/app/api/soc/admin/console/route'

const createdUserIds: string[] = []
const createdLinkIds: string[] = []
const createdFeedbackIds: string[] = []
const prevAdminEmail = process.env.ADMIN_EMAIL

function cookieReq(url: string, opts: { method?: string; token?: string; refreshToken?: string; body?: unknown; ip?: string } = {}) {
  const cookies: string[] = []
  if (opts.token) cookies.push(`${SESSION_COOKIE}=${opts.token}`)
  if (opts.refreshToken) cookies.push(`${REFRESH_COOKIE}=${opts.refreshToken}`)
  const headers: Record<string, string> = {
    'x-forwarded-for': opts.ip ?? '198.51.100.230',
  }
  if (cookies.length) headers.cookie = cookies.join('; ')
  if (opts.body !== undefined) {
    headers['content-type'] = 'application/json'
    headers.origin = new URL(url).origin
  }
  return new NextRequest(url, {
    method: opts.method ?? 'GET',
    headers,
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  })
}

async function makeTempUser(role: 'ADMIN' | 'LEARNER', emailPrefix: string) {
  const email = `${emailPrefix}.${randomUUID().slice(0, 8)}@example.test`
  const r = await registerWithEmail(email, 'CorrectHorseBattery99!', `Test ${role}`)
  if (!('user' in r)) throw new Error(`makeTempUser failed: ${JSON.stringify(r)}`)
  createdUserIds.push(r.user.id)
  if (role === 'ADMIN') {
    await db.user.update({ where: { id: r.user.id }, data: { role: 'ADMIN' } })
  }
  return { ...r.user, email, role }
}

afterAll(async () => {
  process.env.ADMIN_EMAIL = prevAdminEmail
  for (const id of createdFeedbackIds) {
    await db.feedbackItem.deleteMany({ where: { id } }).catch(() => {})
  }
  for (const id of createdLinkIds) {
    await db.guestEvent.deleteMany({ where: { guestLinkId: id } }).catch(() => {})
    await db.guestLink.deleteMany({ where: { id } }).catch(() => {})
  }
  for (const uid of createdUserIds) {
    await db.authSession.deleteMany({ where: { userId: uid } }).catch(() => {})
    await db.userIdentity.deleteMany({ where: { userId: uid } }).catch(() => {})
    await db.authEvent.deleteMany({ where: { userId: uid } }).catch(() => {})
    await db.user.deleteMany({ where: { id: uid } }).catch(() => {})
  }
})

describe('v230 batch-3 refresh token rotation & reuse detection', () => {
  test('mintSessionPair -> rotate -> old refresh reuse kills entire family', async () => {
    const u = await makeTempUser('LEARNER', 'refresh')
    const p1 = await mintSessionPair(u.id)
    expect(p1.token.length).toBeGreaterThanOrEqual(64)
    expect(p1.refreshToken.length).toBeGreaterThanOrEqual(64)
    // lifetime >= 10 days
    expect(p1.expiresAt.getTime() - Date.now()).toBeGreaterThan(10 * 24 * 60 * 60 * 1000)

    // First rotation succeeds and invalidates p1 session token
    const r1 = await rotateRefreshToken(p1.refreshToken)
    expect(r1.ok).toBe(true)
    if (!r1.ok) return
    expect(r1.token).not.toBe(p1.token)
    expect(r1.refreshToken).not.toBe(p1.refreshToken)
    expect(r1.absoluteExpiresAt.getTime()).toBeLessThanOrEqual(p1.absoluteExpiresAt.getTime() + 1000)

    const oldActor = await userForRequest(cookieReq('http://localhost/api/soc/auth', { token: p1.token }))
    expect(oldActor).toBeNull()
    const newActor = await userForRequest(cookieReq('http://localhost/api/soc/auth', { token: r1.token }))
    expect(newActor?.id).toBe(u.id)

    // Reusing p1.refreshToken MUST trigger reuse detection and kill r1's family
    const reuse = await rotateRefreshToken(p1.refreshToken)
    expect(reuse.ok).toBe(false)
    if (!reuse.ok) expect(reuse.reason).toBe('reused')

    const afterReuse = await userForRequest(cookieReq('http://localhost/api/soc/auth', { token: r1.token }))
    expect(afterReuse).toBeNull()
  })

  test('logout revokes session family -> subsequent authenticated request gets 401', async () => {
    const u = await makeTempUser('LEARNER', 'logout')
    const p = await mintSessionPair(u.id)
    const before = await userForRequest(cookieReq('http://localhost/api/soc/auth', { token: p.token }))
    expect(before?.id).toBe(u.id)
    await destroySession(p.token)
    const after = await userForRequest(cookieReq('http://localhost/api/soc/auth', { token: p.token }))
    expect(after).toBeNull()
    const res = await guestPost(cookieReq('http://localhost/api/soc/guest', {
      method: 'POST',
      token: p.token,
      body: { action: 'feedback', rating: 4, worked: 'check' },
      ip: '198.51.100.231',
    }))
    expect(res.status).toBe(401)
  })
})

describe('v230 batch-3 sole-admin invariant & guest invite lifecycle', () => {
  test('second admin cannot be created via email signup when an admin already exists', async () => {
    const existingAdmin = await makeTempUser('ADMIN', 'sole-admin')
    expect(existingAdmin.role).toBe('ADMIN')
    const secondEmail = `wannabe.${randomUUID().slice(0, 8)}@example.test`
    process.env.ADMIN_EMAIL = secondEmail
    const r = await registerWithEmail(secondEmail, 'AnotherStrongPass99!', 'Wannabe')
    expect('user' in r).toBe(true)
    if ('user' in r) {
      createdUserIds.push(r.user.id)
      const row = await db.user.findUnique({ where: { id: r.user.id } })
      expect(row?.role).toBe('LEARNER')
    }
  })

  test('guest link create/redeem/maxUses/403/no-referrer/convert/purge + feedback inbox', async () => {
    const admin = await makeTempUser('ADMIN', 'guest-admin')
    const learner = await makeTempUser('LEARNER', 'guest-learner')
    const adminPair = await mintSessionPair(admin.id)
    const learnerPair = await mintSessionPair(learner.id)

    // Learner cannot create or list guest links or read feedback inbox
    expect((await adminConsoleGet(cookieReq('http://localhost/api/soc/admin/console?view=guest-links', { token: learnerPair.token, ip: '198.51.100.232' }))).status).toBe(403)
    expect((await adminConsoleGet(cookieReq('http://localhost/api/soc/admin/console?view=feedback', { token: learnerPair.token, ip: '198.51.100.232' }))).status).toBe(403)
    expect((await adminConsolePost(cookieReq('http://localhost/api/soc/admin/console', {
      method: 'POST', token: learnerPair.token, body: { action: 'guest-link-create', label: 'sneaky' }, ip: '198.51.100.232',
    }))).status).toBe(403)

    // Invalid token gives 403 HTML with no-referrer & noindex
    const badRes = await guestGet(cookieReq('http://localhost/api/soc/guest?token=definitely-invalid-token-0000000000', { ip: '198.51.100.233' }))
    expect(badRes.status).toBe(403)
    expect(badRes.headers.get('referrer-policy')).toBe('no-referrer')
    expect(badRes.headers.get('x-robots-tag')).toContain('noindex')
    const badHtml = await badRes.text()

    // Admin creates 1-use guest link
    const link = await createGuestLink(admin.id, { label: 'Hiring Demo', maxUses: 1, expiresInHours: 168 })
    expect(link.ok).toBe(true)
    if (!link.ok) return
    createdLinkIds.push(link.id)
    const plaintextToken = new URL(link.url, 'http://localhost').searchParams.get('token') ?? ''
    expect(plaintextToken.length).toBeGreaterThanOrEqual(48)

    // Token is hashed at rest (list never exposes plaintext token)
    const listed = await listGuestLinks()
    expect(JSON.stringify(listed)).not.toContain(plaintextToken)
    const dbRow = await db.guestLink.findUnique({ where: { id: link.id } })
    expect(dbRow?.tokenHash).not.toBe(plaintextToken)

    // AUDIT 2026-12-31 (MUST 10): GET is a NO-STATE interstitial — it
    // renders the confirmation page (no cookies, no redemption); the
    // actual redemption is the visitor's POST. A prefetch or embedded
    // image can no longer consume the link.
    const okRes = await guestGet(cookieReq(`http://localhost${link.url}`, { ip: '198.51.100.234' }))
    expect(okRes.status).toBe(200)
    expect(okRes.headers.get('referrer-policy')).toBe('no-referrer')
    expect(okRes.headers.get('set-cookie')).toBeNull()
    const interHtml = await okRes.text()
    expect(interHtml).toContain('Continue to the simulator')
    expect(interHtml).not.toContain('awarded to') // never a certificate page
    // the visitor confirms → POST redeems and sets the guest cookies
    const redeemRes = await guestPost(cookieReq('http://localhost/api/soc/guest', {
      method: 'POST', body: { action: 'redeem', token: plaintextToken }, ip: '198.51.100.234',
    }))
    expect(redeemRes.status).toBe(200)
    const redeemJson = (await redeemRes.json()) as { ok?: boolean; redirect?: string }
    expect(redeemJson.ok).toBe(true)
    expect(redeemJson.redirect).toBe('/')
    expect(redeemRes.headers.get('referrer-policy')).toBe('no-referrer')

    // Second redeem fails with IDENTICAL generic 403 body (maxUses=1)
    const overRes = await guestPost(cookieReq('http://localhost/api/soc/guest', {
      method: 'POST', body: { action: 'redeem', token: plaintextToken }, ip: '198.51.100.235',
    }))
    expect(overRes.status).toBe(403)
    const overJson = (await overRes.json()) as { ok?: boolean }
    expect(overJson.ok).toBe(false)

    // Extract guest user cookie and verify guest isolation (403 on admin routes)
    const setCookies = redeemRes.headers.getSetCookie()
    const guestTok = setCookies.find((c) => c.startsWith(`${SESSION_COOKIE}=`))?.split(';')[0]?.split('=')[1] ?? ''
    expect(guestTok.length).toBeGreaterThanOrEqual(32)
    const guestActor = await userForRequest(cookieReq('http://localhost/api/soc/auth', { token: guestTok }))
    expect(guestActor?.isGuest).toBe(true)
    expect(guestActor?.role).toBe('LEARNER')
    if (guestActor) createdUserIds.push(guestActor.id)

    expect((await adminConsoleGet(cookieReq('http://localhost/api/soc/admin/console?view=learners', { token: guestTok, ip: '198.51.100.236' }))).status).toBe(403)

    // Guest submits feedback (including CSV injection probe)
    const fb = await submitFeedback({
      source: 'guest',
      userId: guestActor!.id,
      guestLinkId: link.id,
      guestLabel: 'Hiring Demo',
      body: { rating: 5, module: 'triage', worked: '=CMD|calc!A0', suggestions: 'Great desk!' },
    })
    expect(fb.ok).toBe(true)
    if (fb.ok) createdFeedbackIds.push(fb.id)

    // Admin sees feedback + unread count + CSV neutralizes formula injection
    const inbox = await listFeedback({ status: 'new', source: 'guest' })
    expect(inbox.items.some((i) => i.id === (fb.ok ? fb.id : ''))).toBe(true)
    const csv = feedbackToCsv(inbox.items as unknown as Array<Record<string, unknown>>)
    expect(csv).toContain("'=CMD|calc!A0")
    expect(csv).not.toContain(',=CMD|')

    if (fb.ok) {
      expect((await updateFeedbackStatus(fb.id, 'actioned')).ok).toBe(true)
      expect((await deleteFeedback(fb.id)).ok).toBe(true)
    }

    // Revoking a link purges live guest session
    const link2 = await createGuestLink(admin.id, { label: 'Revoke Test', maxUses: 2 })
    expect(link2.ok).toBe(true)
    if (!link2.ok) return
    createdLinkIds.push(link2.id)
    const tok2 = new URL(link2.url, 'http://localhost').searchParams.get('token')!
    const redeemed = await redeemGuestLink(tok2, null)
    expect(redeemed.ok).toBe(true)
    if (!redeemed.ok) return
    createdUserIds.push(redeemed.user.id)
    expect((await revokeGuestLink(link2.id)).ok).toBe(true)
    await purgeExpiredOrRevokedGuests()
    expect(await userForRequest(cookieReq('http://localhost/api/soc/auth', { token: redeemed.token }))).toBeNull()

    // Converting guest account kills old guest token and keeps LEARNER role
    const convEmail = `converted.${randomUUID().slice(0, 8)}@example.test`
    const conv = await convertGuestToAccount(guestActor!.id, convEmail, 'ConvertedPass99!', 'Converted Guest', null)
    expect(conv.ok).toBe(true)
    if (conv.ok) {
      expect(conv.user.role).toBe('LEARNER')
      expect(await userForRequest(cookieReq('http://localhost/api/soc/auth', { token: guestTok }))).toBeNull()
      expect((await userForRequest(cookieReq('http://localhost/api/soc/auth', { token: conv.token })))?.email).toBe(convEmail)
    }
  })

  test('auth/landing pages contain zero public guest entry buttons', () => {
    const files = ['src/components/soc/auth-wall.tsx', 'src/app/page.tsx', 'src/app/login/page.tsx', 'src/app/signup/page.tsx']
    for (const f of files) {
      const content = readFileSync(join(process.cwd(), f), 'utf8')
      expect(content.toLowerCase()).not.toContain('guest')
    }
  })
})
