import { NextRequest, NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import { appleConfigured, appleStartUrl, newOAuthState, OAUTH_STATE_COOKIE, oauthStateCookieOptions, callbackUri } from '@/lib/soc/oauth'

export const dynamic = 'force-dynamic'

// ============================================================
// v223 (AUTH WALL) — Continue with Apple: START.
// state + nonce server-side, short-lived httpOnly cookie. Apple uses
// the client-secret JWT at token time (not PKCE). Minimal scopes.
// Unconfigured env never starts (button hidden by the same flag).
// ============================================================

export async function GET(req: NextRequest) {
  const g = await guard(req, { route: 'oauth-apple-start', auth: 'public', limit: 10, windowMs: 60_000 })
  if (!g.ok) return g.response!
  if (!appleConfigured()) {
    return NextResponse.json({ ok: false, message: 'Continue with Apple is not configured on this deployment.' }, { status: 503 })
  }
  const returnTo = req.nextUrl.searchParams.get('returnTo') ?? '/'
  const st = newOAuthState('apple', returnTo)
  const res = NextResponse.redirect(appleStartUrl(process.env.APPLE_CLIENT_ID!, callbackUri(req, 'apple'), st))
  res.cookies.set(OAUTH_STATE_COOKIE, JSON.stringify(st), oauthStateCookieOptions('apple'))
  return res
}
