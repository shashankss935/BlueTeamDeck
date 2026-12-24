import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guard } from '@/lib/soc/request-guard'
import {
  SESSION_COOKIE, sessionCookieOptions, mintSession, destroySession, userForRequest,
  registerUser, registerWithEmail, loginByIdentifier, changePassword, listSessions,
  revokeUserSessions, authEvent, ipHashFor, type Actor,
} from '@/lib/soc/auth'

export const dynamic = 'force-dynamic'

/**
 * v213 (MULTIUSER) — learner account surface.
 * v223 (AUTH WALL) — email signup, email-or-username login, lockout,
 * password change, own-session management, provider status. POST stays
 * auth: 'public' (it is how you get a session); the self-service
 * actions resolve the actor themselves and 401 without one.
 *
 * POST { action: 'register', identifier, password, displayName? }
 *      — email signup when the identifier is an email (min 10 chars),
 *        legacy username signup otherwise (v213 Academy compat).
 *        Duplicate-email responses are indistinguishable from success.
 * POST { action: 'login', identifier, password } — email or username,
 *        generic errors, dummy-hash timing, temporary lockout.
 * POST { action: 'logout' } → destroys the session row + clears the cookie.
 * POST { action: 'change-password', current, next } — revokes all OTHER sessions.
 * POST { action: 'sessions' } → the actor's active sessions (device hints).
 * POST { action: 'revoke-other-sessions' } → keep this one, kill the rest.
 * GET  → { user, role, providers } — the current actor or null, plus the
 *        honest OAuth provider configuration state for the login UI.
 *
 * Platform guard on every POST (throttle + body cap). Register/login are
 * deliberately tight (10/min per IP) — brute-force shaping, not a
 * human-pace limit. The DB-backed lockout layer sits on top.
 */

function actorView(u: Actor) {
  return { id: u.id, username: u.username, email: u.email ?? null, displayName: u.displayName ?? null, role: u.role }
}

/** Honest provider states for the login UI: a provider is offered only
 * when its env is fully configured; otherwise the button hides and the
 * app still boots (password login always works). */
function providerStatus() {
  const google = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
  const apple = !!(process.env.APPLE_CLIENT_ID && process.env.APPLE_TEAM_ID && process.env.APPLE_KEY_ID && process.env.APPLE_PRIVATE_KEY)
  return { google, apple }
}

export async function GET(req: NextRequest) {
  const user = await userForRequest(req)
  return NextResponse.json({ ok: true, user: user ? actorView(user) : null, providers: providerStatus() })
}

function sessionTokenFrom(req: NextRequest): string | null {
  const cookieHeader = req.headers.get('cookie') ?? ''
  for (const part of cookieHeader.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === SESSION_COOKIE) return v.join('=')
  }
  return null
}

export async function POST(req: NextRequest) {
  const gate = await guard(req, { route: 'auth', limit: 10, windowMs: 60_000, maxBodyBytes: 4096, auth: 'public' })
  if (!gate.ok) return gate.response!
  const b = (gate.body ?? {}) as Record<string, unknown>
  const action = typeof b.action === 'string' ? b.action : ''
  const ip = ipHashFor(req)

  if (action === 'register') {
    const identifier = b.identifier ?? b.email ?? b.username
    const email = typeof identifier === 'string' && identifier.includes('@')
    // v224 (ADMIN CONSOLE 8A): a valid invite token grants signup
    // permission ONLY — the account is a normal LEARNER signup, admin
    // bootstrap rules untouched. Invalid/expired/consumed tokens are
    // ignored silently (the signup proceeds as a normal public signup).
    if (typeof b.invite === 'string' && b.invite) {
      const { consumeInvite } = await import('@/lib/soc/admin-console')
      await consumeInvite(b.invite)
    }
    if (email) {
      const r = await registerWithEmail(identifier, b.password, b.displayName)
      if ('error' in r) {
        await authEvent('signup', { identifier: String(identifier).toLowerCase(), ipHash: ip, ok: false, detail: r.error })
        return NextResponse.json({ ok: false, message: r.error }, { status: r.status })
      }
      if ('duplicate' in r) {
        // no enumeration: identical body as a fresh signup, no cookie
        await authEvent('signup', { identifier: String(identifier).toLowerCase(), ipHash: ip, ok: false, detail: 'duplicate (silent)' })
        return NextResponse.json({ ok: true, user: null, message: 'If the email is new, the account is ready — continue and sign in with it.' }, { status: 201 })
      }
      await authEvent('signup', { identifier: r.user.email, userId: r.user.id, ipHash: ip, ok: true, detail: 'email signup' })
      const token = await mintSession(r.user.id)
      const res = NextResponse.json({ ok: true, user: actorView({ ...r.user, role: r.user.role === 'ADMIN' ? 'ADMIN' : 'LEARNER' }), message: `Welcome — your progress saves to your account.` }, { status: 201 })
      res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions())
      return res
    }
    // legacy username signup (v213 Academy account-bar compat)
    const r = await registerUser(identifier, b.password, b.displayName)
    if ('error' in r) return NextResponse.json({ ok: false, message: r.error }, { status: r.status })
    await authEvent('signup', { identifier: r.user.username, userId: r.user.id, ipHash: ip, ok: true, detail: 'username signup' })
    const token = await mintSession(r.user.id)
    const res = NextResponse.json({ ok: true, user: actorView({ ...r.user, role: 'LEARNER' }), message: `Welcome, ${r.user.username} — your Academy progress is now saved to your account.` }, { status: 201 })
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions())
    return res
  }

  if (action === 'login') {
    const identifier = b.identifier ?? b.email ?? b.username
    const r = await loginByIdentifier(identifier, b.password, ip)
    if ('error' in r) return NextResponse.json({ ok: false, message: r.error }, { status: r.status })
    const token = await mintSession(r.user.id)
    const res = NextResponse.json({ ok: true, user: actorView({ ...r.user, role: r.user.role }), message: `Signed in as ${r.user.username}.` })
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions())
    return res
  }

  if (action === 'logout') {
    const token = sessionTokenFrom(req)
    if (token) await destroySession(token).catch(() => {})
    const res = NextResponse.json({ ok: true, user: null, message: 'Signed out.' })
    res.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions(), expires: new Date(0) })
    return res
  }

  // ---- self-service actions below: a session is required ----
  const actor = await userForRequest(req)
  if (!actor) return NextResponse.json({ ok: false, message: 'sign in required' }, { status: 401 })
  const token = sessionTokenFrom(req)

  if (action === 'change-password') {
    const r = await changePassword(actor.id, b.current, b.next, token)
    if ('error' in r) return NextResponse.json({ ok: false, message: r.error }, { status: r.status })
    await authEvent('password-change', { userId: actor.id, ipHash: ip, ok: true, detail: `revoked ${r.revokedOtherSessions} other session(s)` })
    return NextResponse.json({ ok: true, message: `Password changed — ${r.revokedOtherSessions} other session(s) signed out.` })
  }

  if (action === 'sessions') {
    return NextResponse.json({ ok: true, sessions: await listSessions(actor.id) })
  }

  if (action === 'revoke-other-sessions') {
    const revoked = await revokeUserSessions(actor.id, token)
    await authEvent('session', { userId: actor.id, ipHash: ip, ok: true, detail: `self-revoked ${revoked} other session(s)` })
    return NextResponse.json({ ok: true, revoked })
  }

  // v224 (PROFILE PAGE): revoke ONE other session by its hashed row id —
  // scoped to the actor (id AND userId), so a session id from another
  // user simply matches nothing.
  if (action === 'revoke-session') {
    if (typeof b.sessionId !== 'string' || !b.sessionId) {
      return NextResponse.json({ ok: false, message: 'session id required' }, { status: 400 })
    }
    const r = await db.authSession.deleteMany({ where: { id: b.sessionId, userId: actor.id } })
    await authEvent('session', { userId: actor.id, ipHash: ip, ok: true, detail: r.count > 0 ? 'one other session revoked' : 'no matching session (already gone or not yours)' })
    return NextResponse.json({ ok: true, revoked: r.count })
  }

  return NextResponse.json({ ok: false, message: 'unknown action' }, { status: 400 })
}
