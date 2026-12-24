import { NextRequest, NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import {
  SESSION_COOKIE, REFRESH_COOKIE, sessionCookieOptions, destroySession, ipHashFor,
} from '@/lib/soc/auth'
import { redeemGuestLink, submitFeedback, convertGuestToAccount } from '@/lib/soc/guest'
import { prismaErrorCode, getLastEnsureDiag } from '@/lib/db-ensure'

export const dynamic = 'force-dynamic'

// ============================================================
// /api/soc/guest — v230 consolidated Guest Link, Feedback &
// Account Conversion surface (keeps Vercel function count minimal).
//
// GET  ?token=…  → redeems an admin-generated guest link, strips
//                  the token from the URL via 302 redirect to /,
//                  sets httpOnly session+refresh cookies, sends
//                  Referrer-Policy: no-referrer & X-Robots-Tag: noindex.
//                  Invalid/expired/revoked/maxed tokens return an
//                  identical generic error page (anti-enumeration).
// POST { action: 'feedback' | 'convert' | 'logout' }
//   • feedback — guests & learners submit to the admin Feedback Inbox
//   • convert  — guest converts sandbox account to a LEARNER account
//   • logout   — destroys session family and clears cookies
// ============================================================

const NO_LEAK_HEADERS = {
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
}

function cookieValue(req: NextRequest, name: string): string | null {
  const header = req.headers.get('cookie') ?? ''
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return v.join('=')
  }
  return null
}

function invalidLinkHtml(): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Invite link unavailable — BlueTeamDeck</title></head><body style="font-family:system-ui,sans-serif;background:#12110F;color:#F5EFE3;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px"><main style="max-width:440px;border:1px solid #383229;border-radius:12px;padding:28px;background:#1B1815"><h1>This invite link is no longer valid</h1><p style="color:#CFC7B8;line-height:1.5">It may have expired, been revoked, or reached its use limit. Ask the administrator for a fresh link, or sign in with an existing account.</p><p style="margin-top:18px"><a href="/login" style="color:#9DB8FF;margin-right:16px">Log in</a><a href="/signup" style="color:#FF8A3D">Create account</a></p></main></body></html>`
}

export async function GET(req: NextRequest) {
  const g = await guard(req, { route: 'guest-redeem', auth: 'public', limit: 15, windowMs: 60_000 })
  if (!g.ok) return g.response!
  const token = req.nextUrl.searchParams.get('token') ?? ''
  let result: Awaited<ReturnType<typeof redeemGuestLink>>
  try {
    result = await redeemGuestLink(token, ipHashFor(req))
  } catch (e) {
    const code = prismaErrorCode(e)
    const ensure = getLastEnsureDiag()
    console.error(`[guest] redeemGuestLink failed code=${code} ensure=${ensure}`)
    return new NextResponse('Service temporarily unavailable', {
      status: 503,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'X-BTD-Error-Code': code,
        'X-BTD-Ensure': ensure,
        ...NO_LEAK_HEADERS,
      },
    })
  }
  if (!result.ok) {
    return new NextResponse(invalidLinkHtml(), {
      status: 403,
      headers: { 'content-type': 'text/html; charset=utf-8', ...NO_LEAK_HEADERS },
    })
  }
  const dest = new URL('/', req.url)
  const res = NextResponse.redirect(dest, { status: 302, headers: NO_LEAK_HEADERS })
  res.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions(result.expiresAt))
  res.cookies.set(REFRESH_COOKIE, result.refreshToken, sessionCookieOptions(result.absoluteExpiresAt))
  return res
}

export async function POST(req: NextRequest) {
  const g = await guard(req, { route: 'guest-post', auth: 'user', limit: 20, windowMs: 60_000, maxBodyBytes: 8192 })
  if (!g.ok) return g.response!
  const actor = g.actor!
  const b = (g.body ?? {}) as Record<string, unknown>
  const action = typeof b.action === 'string' ? b.action : ''

  if (action === 'feedback') {
    const r = await submitFeedback({
      source: actor.isGuest ? 'guest' : 'learner',
      userId: actor.id,
      guestLinkId: actor.guestLinkId ?? null,
      guestLabel: actor.isGuest ? (actor.displayName ?? actor.username) : null,
      body: b,
    })
    if (!r.ok) return NextResponse.json({ ok: false, message: r.error }, { status: 400 })
    return NextResponse.json({ ok: true, id: r.id }, { status: 201, headers: NO_LEAK_HEADERS })
  }

  if (action === 'convert') {
    if (!actor.isGuest) {
      return NextResponse.json({ ok: false, message: 'already a full account' }, { status: 400 })
    }
    const r = await convertGuestToAccount(actor.id, b.email, b.password, b.displayName, ipHashFor(req))
    if (!r.ok) return NextResponse.json({ ok: false, message: r.error }, { status: r.status })
    const res = NextResponse.json(
      { ok: true, user: { id: r.user.id, username: r.user.username, email: r.user.email, role: 'LEARNER' } },
      { headers: NO_LEAK_HEADERS },
    )
    res.cookies.set(SESSION_COOKIE, r.token, sessionCookieOptions(r.expiresAt))
    res.cookies.set(REFRESH_COOKIE, r.refreshToken, sessionCookieOptions(r.absoluteExpiresAt))
    return res
  }

  if (action === 'logout') {
    const tok = cookieValue(req, SESSION_COOKIE)
    if (tok) await destroySession(tok).catch(() => {})
    const res = NextResponse.json({ ok: true }, { headers: NO_LEAK_HEADERS })
    res.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions(), expires: new Date(0) })
    res.cookies.set(REFRESH_COOKIE, '', { ...sessionCookieOptions(), expires: new Date(0) })
    return res
  }

  return NextResponse.json({ ok: false, message: 'unknown action' }, { status: 400 })
}
