import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { throttleOk } from '@/lib/soc/shared/rate-limit'
import { clientIpFromHeaders } from '@/lib/soc/request-guard'
import {
  appleConfigured, appleExchangeCode, validateIdToken, linkOrCreate,
  OAUTH_STATE_COOKIE, callbackUri, oauthStateCookieOptions, type OAuthState,
} from '@/lib/soc/oauth'
import { SESSION_COOKIE, sessionCookieOptions, sessionExpiry, ipHashFor } from '@/lib/soc/auth'

export const dynamic = 'force-dynamic'

// ============================================================
// v223 (AUTH WALL) — Continue with Apple: CALLBACK.
// Apple answers with a form_post (x-www-form-urlencoded code +
// id_token), so this route parses the form itself (the shared guard's
// JSON body reader is deliberately not used for the body; the
// per-IP throttle runs first). State cookie verified, code exchanged
// against the Apple client-secret JWT (ES256, signed with the .p8
// key server-side), ID token validated against Apple's JWKS
// (iss + aud + exp + nonce), VERIFIED email required — Apple
// private-relay addresses are verified and treated like any other.
// Same httpOnly hashed AuthSession as password login.
// ============================================================

function stateMatches(got: string | undefined, want: string | undefined): boolean {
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
    'not-configured': 'Continue with Apple is not configured on this deployment',
  }[reason]
  return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(msg)}`, base(req)))
}

export async function POST(req: NextRequest) {
  if (!throttleOk('oauth-apple-callback', clientIpFromHeaders(req.headers), 10, 60_000)) {
    return NextResponse.json({ ok: false, message: 'too many attempts' }, { status: 429 })
  }
  if (!appleConfigured()) return fail(req, 'not-configured')

  const form = {} as Record<string, string>
  try {
    const fd = await req.formData()
    for (const [k, v] of fd.entries()) if (typeof v === 'string') form[k] = v
  } catch { return fail(req, 'state') }

  let st: OAuthState | null = null
  try {
    st = JSON.parse(req.cookies.get(OAUTH_STATE_COOKIE)?.value ?? 'null') as OAuthState | null
  } catch { st = null }
  if (!st || st.provider !== 'apple' || !stateMatches(form.state, st.state)) return fail(req, 'state')

  const ip = ipHashFor(req)
  // id_token arrives with the form_post (response_type=code id_token);
  // the code exchange corroborates it server-side
  let idToken = form.id_token ?? ''
  if (form.code) {
    const exchange = await appleExchangeCode(form.code, callbackUri(req, 'apple'), Date.now())
    if (exchange.id_token) idToken = exchange.id_token
  }
  if (!idToken) return fail(req, 'token')
  const claims = await validateIdToken(idToken, 'https://appleid.apple.com/auth/keys', {
    iss: 'https://appleid.apple.com',
    aud: process.env.APPLE_CLIENT_ID!,
    nonce: st.nonce,
  })
  if (!claims) return fail(req, 'token')

  const link = await linkOrCreate('apple', claims, ip)
  if (!link.ok) {
    const why = link.reason === 'unverified-email' ? 'unverified'
      : link.reason === 'disabled' ? 'disabled'
        : link.reason === 'subject-conflict' ? 'conflict'
          : 'token'
    return fail(req, why)
  }

  const res = NextResponse.redirect(new URL(st.returnTo, base(req)))
  res.cookies.set(SESSION_COOKIE, link.token!, sessionCookieOptions(sessionExpiry()))
  res.cookies.set(OAUTH_STATE_COOKIE, '', { ...oauthStateCookieOptions('apple'), maxAge: 0 })
  return res
}
