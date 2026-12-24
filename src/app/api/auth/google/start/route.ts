import { NextRequest, NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import { googleConfigured, googleStartUrl, newOAuthState, OAUTH_STATE_COOKIE, oauthStateCookieOptions, callbackUri } from '@/lib/soc/oauth'

export const dynamic = 'force-dynamic'

// ============================================================
// v223 (AUTH WALL) — Continue with Google: START.
// state + PKCE generated server-side, stored in a short-lived
// httpOnly cookie (CSRF defence for the OAuth flow itself). The
// provider env is checked FIRST: an unconfigured provider never
// starts (the button is hidden by the same flag). Minimal scopes.
// ============================================================

export async function GET(req: NextRequest) {
  const g = await guard(req, { route: 'oauth-google-start', auth: 'public', limit: 10, windowMs: 60_000 })
  if (!g.ok) return g.response!
  if (!googleConfigured()) {
    return NextResponse.json({ ok: false, message: 'Continue with Google is not configured on this deployment.' }, { status: 503 })
  }
  const returnTo = req.nextUrl.searchParams.get('returnTo') ?? '/'
  const st = newOAuthState('google', returnTo)
  const res = NextResponse.redirect(googleStartUrl(process.env.GOOGLE_CLIENT_ID!, callbackUri(req, 'google'), st))
  res.cookies.set(OAUTH_STATE_COOKIE, JSON.stringify(st), oauthStateCookieOptions())
  return res
}
