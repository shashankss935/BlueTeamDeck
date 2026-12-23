import { NextRequest, NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import {
  SESSION_COOKIE, sessionCookieOptions, mintSession, destroySession, userForRequest,
  registerUser, loginUser, type Actor,
} from '@/lib/soc/auth'

export const dynamic = 'force-dynamic'

/**
 * v213 (MULTIUSER) — learner account surface.
 *
 * POST { action: 'register' | 'login', username, password, displayName? }
 *      → creates/mints an httpOnly session cookie (30 days).
 * POST { action: 'logout' } → destroys the session row + clears the cookie.
 * GET  → { user } — the current actor or null (anonymous). The client
 *      boots the academy with this; anonymous behavior is unchanged.
 *
 * Platform guard on every POST (throttle + body cap). Register/login are
 * deliberately tight (10/min per IP) — brute-force shaping, not a
 * human-pace limit.
 */

function actorView(u: Actor) {
  return { id: u.id, username: u.username, displayName: u.displayName ?? null }
}

export async function GET(req: NextRequest) {
  const user = await userForRequest(req)
  return NextResponse.json({ ok: true, user: user ? actorView(user) : null })
}

export async function POST(req: NextRequest) {
  const gate = await guard(req, { route: 'auth', limit: 10, windowMs: 60_000, maxBodyBytes: 4096 })
  if (!gate.ok) return gate.response!
  const b = (gate.body ?? {}) as Record<string, unknown>
  const action = typeof b.action === 'string' ? b.action : ''

  if (action === 'register') {
    const r = await registerUser(b.username, b.password, b.displayName)
    if ('error' in r) return NextResponse.json({ ok: false, message: r.error }, { status: r.status })
    const token = await mintSession(r.user.id)
    const res = NextResponse.json({ ok: true, user: actorView(r.user), message: `Welcome, ${r.user.username} — your Academy progress is now saved to your account.` }, { status: 201 })
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions())
    return res
  }

  if (action === 'login') {
    const r = await loginUser(b.username, b.password)
    if ('error' in r) return NextResponse.json({ ok: false, message: r.error }, { status: r.status })
    const token = await mintSession(r.user.id)
    const res = NextResponse.json({ ok: true, user: actorView(r.user), message: `Signed in as ${r.user.username}.` })
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions())
    return res
  }

  if (action === 'logout') {
    const cookieHeader = req.headers.get('cookie') ?? ''
    for (const part of cookieHeader.split(';')) {
      const [k, ...v] = part.trim().split('=')
      if (k === SESSION_COOKIE) { await destroySession(v.join('=')).catch(() => {}) }
    }
    const res = NextResponse.json({ ok: true, user: null, message: 'Signed out.' })
    res.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions(), expires: new Date(0) })
    return res
  }

  return NextResponse.json({ ok: false, message: 'unknown action' }, { status: 400 })
}
