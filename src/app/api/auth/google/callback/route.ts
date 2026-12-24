import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { guard } from '@/lib/soc/request-guard'
import {
  googleConfigured, googleExchangeCode, validateIdToken, linkOrCreate,
  OAUTH_STATE_COOKIE, callbackUri, oauthStateCookieOptions, type OAuthState,
} from '@/lib/soc/oauth'
import { SESSION_COOKIE, sessionCookieOptions, sessionExpiry, ipHashFor } from '@/lib/soc/auth'

export const dynamic = 'force-dynamic'

// ============================================================
// v223 (AUTH WALL) — Continue with Google: CALLBACK.
// Server-side only. Verifies the state cookie (CSRF), exchanges the
// authorization code with PKCE, validates the ID token against the
// Google JWKS (signature + iss + aud + exp + nonce), requires a
// VERIFIED email, links/creates the account, then mints the SAME
// httpOnly hashed AuthSession as password login. Provider tokens
// never reach the client. Failures redirect to /login with a generic
// error (no account enumeration, no internals).
// ============================================================

function stateMatches(got: string | null, want: string | undefined): boolean {
  if (!got || !want) return false
  const a = Buffer.from(got)
  const b = Buffer.from(want)
  return a.length === b.length && timingSafeEqual(a, b)
}

function base(req: NextRequest): URL {
  const proto = req.headers.get('x-forwarded-proto') ?? 'https'
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? 'localhost:3000'
  return new URL(`${proto}://${host}`)
}

function fail(req: NextRequest, reason: 'state' | 'token' | 'unverified' | 'disabled' | 'conflict' | 'not-configured') {
  const msg = {
    'state': 'oauth session expired — try again',
    'token': 'the provider did not confirm the sign-in — try again',
    'unverified': 'the provider email is not verified — verify it with the provider first',
    'disabled': 'this account is disabled — contact the administrator',
    'conflict': 'this provider account is already linked to another sign-in',
    'not-configured': 'Continue with Google is not configured on this deployment',
  }[reason]
  return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(msg)}`, base(req)))
}

export async function GET(req: NextRequest) {
  const g = await guard(req, { route: 'oauth-google-callback', auth: 'public', limit: 10, windowMs: 60_000 })
  if (!g.ok) return g.response!
  if (!googleConfigured()) return fail(req, 'not-configured')

  // state cookie must match the provider round-trip state
  let st: OAuthState | null = null
  try {
    st = JSON.parse(req.cookies.get(OAUTH_STATE_COOKIE)?.value ?? 'null') as OAuthState | null
  } catch { st = null }
  const urlState = req.nextUrl.searchParams.get('state')
  const code = req.nextUrl.searchParams.get('code')
  if (!st || st.provider !== 'google' || !stateMatches(urlState, st.state) || !code) return fail(req, 'state')

  const ip = ipHashFor(req)
  const exchange = await googleExchangeCode(code, st.codeVerifier!, callbackUri(req, 'google'))
  if (!exchange.id_token) return fail(req, 'token')
  const claims = await validateIdToken(exchange.id_token, 'https://www.googleapis.com/oauth2/v3/certs', {
    iss: ['https://accounts.google.com', 'accounts.google.com'],
    aud: process.env.GOOGLE_CLIENT_ID!,
    nonce: st.nonce,
  })
  if (!claims) return fail(req, 'token')

  const link = await linkOrCreate('google', claims, ip)
  if (!link.ok) {
    const why = link.reason === 'unverified-email' ? 'unverified'
      : link.reason === 'disabled' ? 'disabled'
        : link.reason === 'subject-conflict' ? 'conflict'
          : 'token'
    return fail(req, why)
  }

  const res = NextResponse.redirect(new URL(st.returnTo, base(req)))
  res.cookies.set(SESSION_COOKIE, link.token!, sessionCookieOptions(sessionExpiry()))
  res.cookies.set(OAUTH_STATE_COOKIE, '', { ...oauthStateCookieOptions('google'), maxAge: 0 })
  return res
}
