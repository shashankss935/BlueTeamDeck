import { NextRequest, NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import {
  SESSION_COOKIE, REFRESH_COOKIE, sessionCookieOptions, destroySession, ipHashFor,
} from '@/lib/soc/auth'
import { redeemGuestLink, submitFeedback, convertGuestToAccount, guestLinkPeek } from '@/lib/soc/guest'
import { prismaErrorCode, getLastEnsureDiag } from '@/lib/db-ensure'

export const dynamic = 'force-dynamic'

// ============================================================
// /api/soc/guest — v230 consolidated Guest Link, Feedback &
// Account Conversion surface (keeps Vercel function count minimal).
//
// GET  ?token=…  → AUDIT 2026-12-31 (MUST 10): renders a NO-STATE
//                  confirmation interstitial. Redemption no longer
//                  happens on GET — a prefetch, scanner or embedded
//                  image can no longer consume the token or log a
//                  visitor into a guest session.
// POST { action: 'redeem', token }
//                → the actual redemption: validates the link, sets
//                  httpOnly session+refresh cookies, returns the
//                  redirect target. Invalid/expired/revoked/maxed
//                  tokens return an identical generic error
//                  (anti-enumeration).
// POST { action: 'feedback' | 'convert' | 'logout' } (session required)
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
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Invite link unavailable — BlueTeamDeck</title></head><body style="font-family:system-ui,sans-serif;background:#090D16;color:#F1F5F9;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px"><main style="max-width:440px;border:1px solid #1E293B;border-radius:12px;padding:28px;background:#0F1623"><h1>This invite link is no longer valid</h1><p style="color:#94A3B8;line-height:1.5">It may have expired, been revoked, or reached its use limit. Ask the administrator for a fresh link, or sign in with an existing account.</p><p style="margin-top:18px"><a href="/login" style="color:#818CF8;margin-right:16px">Log in</a><a href="/signup" style="color:#38BDF8">Create account</a></p></main></body></html>`
}

/** AUDIT 2026-12-31 (MUST 10): the no-state confirmation page. The
 *  token is placed in the form by the server; nothing is redeemed until
 *  the visitor presses the button (a POST). */
function redeemInterstitialHtml(token: string): string {
  const safe = token.replace(/[^a-f0-9]/gi, '').slice(0, 64)
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Guest access — BlueTeamDeck</title></head><body style="font-family:system-ui,sans-serif;background:#090D16;color:#F1F5F9;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px"><main style="max-width:440px;border:1px solid #1E293B;border-radius:12px;padding:28px;background:#0F1623"><h1>Guest access to BlueTeamDeck</h1><p style="color:#94A3B8;line-height:1.5">You are entering through a time-limited guest link. Guest progress is temporary and the session ends when the link expires or is revoked.</p><button id="go" style="margin-top:18px;border:0;border-radius:8px;background:#4F46E5;color:#fff;font-weight:700;padding:12px 22px;font-size:14px;cursor:pointer">Continue to the simulator</button><p id="err" style="color:#F87171;margin-top:14px;display:none">This invite link is no longer valid — ask the administrator for a fresh link.</p><p style="margin-top:18px"><a href="/login" style="color:#818CF8;margin-right:16px">Log in</a><a href="/signup" style="color:#38BDF8">Create account</a></p></main><script>(function(){var b=document.getElementById('go'),e=document.getElementById('err');b.addEventListener('click',function(){b.disabled=true;b.textContent='Opening…';fetch('/api/soc/guest',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'redeem',token:'${safe}'})}).then(function(r){return r.json().catch(function(){return {}})}).then(function(j){if(j&&j.ok&&j.redirect){location.replace(j.redirect)}else{b.disabled=false;b.textContent='Continue to the simulator';e.style.display='block'}}).catch(function(){b.disabled=false;b.textContent='Continue to the simulator';e.style.display='block'})})})()</script></body></html>`
}

export async function GET(req: NextRequest) {
  const g = await guard(req, { route: 'guest-redeem', auth: 'public', limit: 15, windowMs: 60_000 })
  if (!g.ok) return g.response!
  const token = req.nextUrl.searchParams.get('token') ?? ''
  // AUDIT 2026-12-31 (MUST 10): NO state change on GET — but the link is
  // validated READ-ONLY (hash lookup; no use consumed) so an invalid,
  // expired, revoked or maxed link still gets the honest generic page,
  // and a valid one renders the confirmation interstitial.
  const valid = await guestLinkPeek(token)
  if (!valid) {
    return new NextResponse(invalidLinkHtml(), {
      status: 403,
      headers: { 'content-type': 'text/html; charset=utf-8', ...NO_LEAK_HEADERS },
    })
  }
  return new NextResponse(redeemInterstitialHtml(token), {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8', ...NO_LEAK_HEADERS },
  })
}

export async function POST(req: NextRequest) {
  // AUDIT 2026-12-31 (MUST 10): the guard is public so the redeem action
  // can run without a session; every other action enforces the session
  // wall explicitly below (same 401 shape as the auth:'user' guard).
  const g = await guard(req, { route: 'guest-post', auth: 'public', limit: 20, windowMs: 60_000, maxBodyBytes: 8192 })
  if (!g.ok) return g.response!
  const b = (g.body ?? {}) as Record<string, unknown>
  const action = typeof b.action === 'string' ? b.action : ''

  if (action === 'redeem') {
    const token = typeof b.token === 'string' ? b.token : ''
    let result: Awaited<ReturnType<typeof redeemGuestLink>>
    try {
      result = await redeemGuestLink(token, ipHashFor(req))
    } catch (e) {
      const code = prismaErrorCode(e)
      const ensure = getLastEnsureDiag()
      console.error(`[guest] redeemGuestLink failed code=${code} ensure=${ensure}`)
      return NextResponse.json({ ok: false }, { status: 503, headers: NO_LEAK_HEADERS })
    }
    if (!result.ok) {
      return NextResponse.json({ ok: false }, { status: 403, headers: NO_LEAK_HEADERS })
    }
    const res = NextResponse.json({ ok: true, redirect: '/' }, { headers: NO_LEAK_HEADERS })
    res.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions(result.expiresAt))
    res.cookies.set(REFRESH_COOKIE, result.refreshToken, sessionCookieOptions(result.absoluteExpiresAt))
    return res
  }

  const actor = g.actor
  if (!actor) return NextResponse.json({ ok: false, message: 'sign in required' }, { status: 401 })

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
