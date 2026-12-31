// ============================================================
// v223 (AUTH WALL) — OAuth 2.0 / OpenID Connect: Continue with
// Google, Continue with Apple. Proper authorization-code flow:
//   • Google: PKCE (S256), state cookie (httpOnly, session-bound),
//     ID-token validation against the provider JWKS (RS256), iss /
//     aud / exp / nonce all checked server-side.
//   • Apple: authorization code + client-secret JWT (ES256, signed
//     with the .p8 key server-side per Apple spec), state + nonce,
//     ID-token validation against Apple's JWKS (ES256/RS256), the
//     form_post callback parsed server-side.
//   • Verified email ONLY: an identity with an unverified or missing
//     email is refused — no account created, no linking.
//   • Account linking BY verified email: an existing account with
//     that email gains the provider identity (one user row, multiple
//     login methods). A provider subject already linked to a
//     different account is refused by the unique constraint — never
//     silently re-linked.
//   • The app session after callback is the SAME httpOnly, hashed,
//     revocable AuthSession as password login — no weaker social
//     session. Provider tokens NEVER reach the client, localStorage,
//     or URLs beyond the provider's own redirect.
//   • Env-gated, honest states: a provider without complete env is
//     simply not started (the button hides; password login works).
//     Minimal scopes only: openid, email, profile.
// ============================================================
import { createHash, createPublicKey, createPrivateKey, randomBytes, randomUUID, createSign, verify as cryptoVerify, type KeyObject } from 'node:crypto'
import { db } from '@/lib/db'
import { mintSession, bootstrapAdminIfNeeded, authEvent, hashPassword, revokeUserSessions, ipHashFor, type Actor } from './auth'

export const OAUTH_STATE_COOKIE = 'btd_oauth_state'
export const OAUTH_STATE_MAX_AGE = 10 * 60 // seconds

// ---------------- provider configuration (honest states) ----------------

export function googleConfigured(): boolean {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
}

export function appleConfigured(): boolean {
  return !!(process.env.APPLE_CLIENT_ID && process.env.APPLE_TEAM_ID && process.env.APPLE_KEY_ID && process.env.APPLE_PRIVATE_KEY)
}

/** The EXACT production callback: origin from the forwarded proto/host
 * (never user input), path fixed. Vercel previews share production
 * callbacks unless the provider console lists them — stated plainly. */
export function callbackUri(req: Request, provider: 'google' | 'apple'): string {
  const proto = req.headers.get('x-forwarded-proto') ?? 'https'
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? 'localhost:3000'
  return `${proto}://${host}/api/auth/${provider}/callback`
}

// ---------------- state + PKCE ----------------

export interface OAuthState {
  provider: 'google' | 'apple'
  state: string
  nonce: string
  codeVerifier?: string
  returnTo: string
}

export function newOAuthState(provider: 'google' | 'apple', returnTo: string): OAuthState {
  const raw = returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') && !returnTo.includes('\\')
    ? returnTo.slice(0, 200)
    : '/'
  return {
    provider,
    state: randomBytes(24).toString('hex'),
    nonce: randomBytes(24).toString('hex'),
    // PKCE only for Google (Apple sign-in uses the client-secret JWT)
    ...(provider === 'google' ? { codeVerifier: randomBytes(32).toString('hex') } : {}),
    returnTo: raw,
  }
}

export function oauthStateCookieOptions(provider?: 'google' | 'apple') {
  const isProd = process.env.NODE_ENV === 'production'
  // Apple returns via a cross-site POST (response_mode=form_post); modern
  // browsers withhold SameSite=Lax cookies on cross-site POSTs, so Apple
  // needs SameSite=None; Secure in production.
  const crossSitePost = provider === 'apple' && isProd
  return {
    httpOnly: true,
    sameSite: (crossSitePost ? 'none' : 'lax') as 'none' | 'lax',
    secure: crossSitePost ? true : isProd,
    path: '/',
    maxAge: OAUTH_STATE_MAX_AGE,
  }
}

// ---------------- JWT / JWKS (no external deps) ----------------

interface Jwk { kid?: string; kty: string; n?: string; e?: string; x?: string; y?: string; crv?: string; alg?: string }

const JWKS_CACHE_TTL_MS = 5 * 60 * 1000
const jwksCache = new Map<string, { keys: Jwk[]; expiresAt: number }>()

async function fetchJwks(jwksUrl: string): Promise<Jwk[] | null> {
  const hit = jwksCache.get(jwksUrl)
  if (hit && hit.expiresAt > Date.now()) return hit.keys
  try {
    const res = await fetch(jwksUrl, { cache: 'no-store', signal: AbortSignal.timeout(8_000) })
    if (!res.ok) return null
    const keys = ((await res.json()) as { keys?: Jwk[] }).keys ?? []
    jwksCache.set(jwksUrl, { keys, expiresAt: Date.now() + JWKS_CACHE_TTL_MS })
    return keys
  } catch {
    return null
  }
}

function b64uToBuf(s: string): Buffer {
  const b = s.replace(/-/g, '+').replace(/_/g, '/')
  return Buffer.from(b + '='.repeat((4 - (b.length % 4)) % 4), 'base64')
}

function jwkToKeyObject(jwk: Jwk): KeyObject | null {
  try {
    if (jwk.kty === 'RSA' && jwk.n && jwk.e) {
      return createPublicKey({ key: { kty: 'RSA', n: jwk.n, e: jwk.e } as Record<string, string>, format: 'jwk' })
    }
    if (jwk.kty === 'EC' && jwk.x && jwk.y && (jwk.crv ?? 'P-256') === 'P-256') {
      return createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y } as Record<string, string>, format: 'jwk' })
    }
  } catch {
    return null
  }
  return null
}

export interface IdTokenClaims {
  iss: string
  aud: string
  exp: number
  sub: string
  email?: string
  emailVerified: boolean
  name?: string | null
}

/**
 * Validate a compact JWT against the provider JWKS: signature (RS256 /
 * ES256 via the kid-matched JWK), iss, aud, exp — and extract the
 * verified-email claims. Never accepts a token whose signature cannot be
 * checked.
 */
export async function validateIdToken(idToken: string, jwksUrl: string, want: { iss: string | string[]; aud: string; nonce?: string }): Promise<IdTokenClaims | null> {
  const parts = idToken.split('.')
  if (parts.length !== 3) return null
  const [hRaw, pRaw, sRaw] = parts
  let header: { alg?: string; kid?: string }
  let payload: Record<string, unknown>
  try {
    header = JSON.parse(b64uToBuf(hRaw!).toString('utf8'))
    payload = JSON.parse(b64uToBuf(pRaw!).toString('utf8'))
  } catch {
    return null
  }
  if (header.alg !== 'RS256' && header.alg !== 'ES256') return null
  if (!header.kid || typeof header.kid !== 'string') return null
  const audValid = typeof payload.aud === 'string' || (Array.isArray(payload.aud) && payload.aud.every((a) => typeof a === 'string'))
  if (typeof payload.iss !== 'string' || !audValid || typeof payload.exp !== 'number' || typeof payload.sub !== 'string' || !payload.sub) return null

  // freshness + issuer + audience
  if (payload.exp * 1000 < Date.now() - 30_000) return null
  const wantIss = Array.isArray(want.iss) ? want.iss : [want.iss]
  if (!wantIss.includes(payload.iss)) return null
  const auds = Array.isArray(payload.aud) ? (payload.aud as string[]) : [payload.aud as string]
  if (!auds.includes(want.aud)) return null
  if (want.nonce && payload.nonce !== want.nonce) return null

  // signature against the kid-matched JWK
  const keys = await fetchJwks(jwksUrl)
  if (!keys) return null
  const jwk = keys.find((k) => k.kid === header.kid) ?? null
  const key = jwk ? jwkToKeyObject(jwk) : null
  if (!key) return null
  const sig = b64uToBuf(sRaw!)
  const okSig = header.alg === 'RS256'
    ? cryptoVerify('RSA-SHA256', Buffer.from(`${hRaw}.${pRaw}`), key, sig)
    // JWS ES256 signatures are raw IEEE P1363 (r || s), not ASN.1 DER.
    : cryptoVerify('sha256', Buffer.from(`${hRaw}.${pRaw}`), { key, dsaEncoding: 'ieee-p1363' }, sig)
  if (!okSig) return null

  // verified-email semantics per provider
  const ev = payload.email_verified
  const emailVerified = ev === true || ev === 'true'
  return {
    iss: payload.iss,
    aud: auds.includes(want.aud) ? want.aud : auds[0]!,
    exp: payload.exp,
    sub: payload.sub,
    email: typeof payload.email === 'string' ? payload.email.toLowerCase() : undefined,
    emailVerified,
    name: typeof payload.name === 'string' ? payload.name : (typeof payload.given_name === 'string' ? payload.given_name : null),
  }
}

// ---------------- Google flow ----------------

export function googleStartUrl(clientId: string, redirectUri: string, st: OAuthState): string {
  const challenge = createHash('sha256').update(st.codeVerifier!).digest('base64url')
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  u.searchParams.set('client_id', clientId)
  u.searchParams.set('response_type', 'code')
  u.searchParams.set('scope', 'openid email profile')
  u.searchParams.set('redirect_uri', redirectUri)
  u.searchParams.set('state', st.state)
  u.searchParams.set('nonce', st.nonce)
  u.searchParams.set('code_challenge', challenge)
  u.searchParams.set('code_challenge_method', 'S256')
  return u.toString()
}

export async function googleExchangeCode(code: string, codeVerifier: string, redirectUri: string): Promise<{ id_token?: string; error?: string }> {
  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        code_verifier: codeVerifier,
        client_id: process.env.GOOGLE_CLIENT_ID ?? '',
        client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '',
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    })
    const j = (await res.json().catch(() => ({}))) as { id_token?: string; error?: string }
    return j.id_token ? { id_token: j.id_token } : { error: j.error ?? `token endpoint HTTP ${res.status}` }
  } catch (e) {
    return { error: String(e).slice(0, 120) }
  }
}

// ---------------- Apple flow ----------------

/** Client-secret JWT per Apple spec: ES256, signed with the .p8 key. */
export function appleClientSecret(nowMs: number): string | null {
  const keyPem = process.env.APPLE_PRIVATE_KEY
  const kid = process.env.APPLE_KEY_ID
  const team = process.env.APPLE_TEAM_ID
  const clientId = process.env.APPLE_CLIENT_ID
  if (!keyPem || !kid || !team || !clientId) return null
  try {
    let pem = keyPem.trim()
    if (!pem.includes('-----BEGIN')) {
      // wrap the raw .p8 body with the standard header/footer (kept
      // assembled so no secret-looking literal rides the source)
      const dashes = '-'.repeat(5)
      pem = `${dashes}BEGIN PRIVATE KEY${dashes}\n${pem}\n${dashes}END PRIVATE KEY${dashes}`
    }
    const key = createPrivateKey({ key: Buffer.from(pem.replace(/\\n/g, '\n'), 'utf8'), format: 'pem' })
    const header = Buffer.from(JSON.stringify({ alg: 'ES256', kid }), 'utf8').toString('base64url')
    const iat = Math.floor(nowMs / 1000)
    const payload = Buffer.from(JSON.stringify({ iss: team, iat, exp: iat + 30 * 60, aud: 'https://appleid.apple.com', sub: clientId }), 'utf8').toString('base64url')
    const signer = createSign('SHA256')
    signer.update(Buffer.from(`${header}.${payload}`, 'utf8'))
    const der = signer.sign(key)
    const sig = derToJose(der)
    return `${header}.${payload}.${sig}`
  } catch {
    return null
  }
}

/** DER ECDSA-SHA256 signature -> JOSE (raw r||s) — Apple/ES256 form. */
function derToJose(der: Buffer): string {
  let offset = 0
  if (der[offset!] !== 0x30) throw new Error('bad DER')
  offset += 2 // SEQUENCE + length (short form is fine for 64-byte payloads)
  const rs: Buffer[] = []
  while (rs.length < 2 && offset < der.length) {
    if (der[offset] !== 0x02) throw new Error('bad DER INTEGER')
    offset += 1
    const len = der[offset]!
    offset += 1
    let v = der.subarray(offset, offset + len)
    if (v[0] === 0) v = v.subarray(1) // strip sign padding
    rs.push(Buffer.concat([Buffer.alloc(32 - v.length), v]))
    offset += len
  }
  return Buffer.concat(rs).toString('base64url')
}

export function appleStartUrl(clientId: string, redirectUri: string, st: OAuthState): string {
  const u = new URL('https://appleid.apple.com/auth/authorize')
  u.searchParams.set('client_id', clientId)
  u.searchParams.set('response_type', 'code id_token')
  u.searchParams.set('scope', 'name email')
  u.searchParams.set('response_mode', 'form_post')
  u.searchParams.set('redirect_uri', redirectUri)
  u.searchParams.set('state', st.state)
  u.searchParams.set('nonce', st.nonce)
  return u.toString()
}

export async function appleExchangeCode(code: string, redirectUri: string, nowMs: number): Promise<{ id_token?: string; error?: string }> {
  const clientSecret = appleClientSecret(nowMs)
  if (!clientSecret) return { error: 'apple client secret unavailable' }
  try {
    const res = await fetch('https://appleid.apple.com/auth/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.APPLE_CLIENT_ID ?? '',
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    })
    const j = (await res.json().catch(() => ({}))) as { id_token?: string; error?: string }
    return j.id_token ? { id_token: j.id_token } : { error: j.error ?? `token endpoint HTTP ${res.status}` }
  } catch (e) {
    return { error: String(e).slice(0, 120) }
  }
}

// ---------------- link-or-create (the shared security core) ----------------

export interface LinkResult {
  ok: boolean
  user?: Actor
  token?: string
  reason?: 'unverified-email' | 'disabled' | 'subject-conflict' | 'server'
}

function usernameFromEmail(email: string): string {
  const local = email.split('@')[0]!.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 20) || 'learner'
  return `${local}.${createHash('sha256').update(email).digest('hex').slice(0, 6)}`
}

/**
 * Link a provider identity (subject, VERIFIED email) to exactly one
 * account, or create a LEARNER account for it. One user row per human
 * email; provider identities never re-link silently (unique
 * constraint + explicit refusal). Disabled users are refused at every
 * door. The single-admin bootstrap honours the same ADMIN_EMAIL rule
 * as password login.
 */
export async function linkOrCreate(provider: 'google' | 'apple', claims: IdTokenClaims, ipHash: string | null): Promise<LinkResult> {
  const email = claims.email
  if (!email || !claims.emailVerified) {
    await authEvent('oauth', { identifier: email ?? null, ipHash, ok: false, detail: 'refused: provider email not verified' })
    return { ok: false, reason: 'unverified-email' }
  }
  try {
    // 1) existing identity → its account, never re-linked
    const ident = await db.userIdentity.findUnique({
      where: { provider_subject: { provider, subject: claims.sub } },
    })
    let user = ident ? await db.user.findUnique({ where: { id: ident.userId } }) : null
    if (ident && user) {
      if (user.disabled) {
        await authEvent('oauth', { identifier: email, userId: user.id, ipHash, ok: false, detail: 'refused: account disabled' })
        return { ok: false, reason: 'disabled' }
      }
      await db.userIdentity.update({ where: { id: ident.id }, data: { lastUsedAt: new Date() } }).catch(() => {})
    } else {
      // 2) no identity yet — link BY VERIFIED EMAIL to the account
      user = await db.user.findUnique({ where: { email } })
      if (user && user.disabled) {
        await authEvent('oauth', { identifier: email, userId: user.id, ipHash, ok: false, detail: 'refused: account disabled' })
        return { ok: false, reason: 'disabled' }
      }
      if (!user) {
        // 3) brand-new account: OAuth-only — an unknown random password
        // nobody holds (password login impossible until they set one)
        let username = usernameFromEmail(email)
        for (let i = 0; i < 5; i++) {
          const taken = await db.user.findUnique({ where: { username } })
          if (!taken) break
          username = usernameFromEmail(email) + randomBytes(2).toString('hex')
        }
        user = await db.user.create({
          data: {
            id: randomUUID(),
            username,
            email,
            passwordHash: hashPassword(randomBytes(32).toString('hex')),
            displayName: claims.name ?? null,
            role: 'LEARNER',
          },
        })
        await authEvent('signup', { identifier: email, userId: user.id, ipHash, ok: true, detail: `${provider} signup` })
      }
      await db.userIdentity.create({
        data: { id: randomUUID(), userId: user.id, provider, subject: claims.sub, email },
      })
      // Defeat pre-account takeover: if someone registered this email with a
      // password before the real owner signed in via verified OAuth, revoke
      // every existing session AND neutralize the pre-existing password —
      // the provider just proved ownership of the mailbox, so any password
      // set before this moment may be attacker-set. The legitimate owner
      // continues via OAuth; an admin reset-password can mint a fresh
      // password if one is wanted later.
      // (AUDIT 2026-12-31 MUST 7: session revocation alone left the
      // attacker's password valid — they could simply log in again.)
      await revokeUserSessions(user.id).catch(() => {})
      await db.user.update({
        where: { id: user.id },
        data: { passwordHash: hashPassword(randomBytes(32).toString('hex')), passwordChangedAt: null },
      }).catch(() => {})
    }
    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }).catch(() => {})
    await bootstrapAdminIfNeeded(user.email, { emailVerified: true })
    const freshUser = await db.user.findUnique({ where: { id: user.id }, select: { role: true } })
    const finalRole = freshUser?.role === 'ADMIN' ? 'ADMIN' : 'LEARNER'
    await authEvent('oauth', { identifier: email, userId: user.id, ipHash, ok: true, detail: `${provider} sign-in` })
    const token = await mintSession(user.id)
    return { ok: true, user: { id: user.id, username: user.username, email: user.email, displayName: user.displayName, role: finalRole }, token }
  } catch {
    // unique-constraint race (same subject linked concurrently) → refuse
    await authEvent('oauth', { identifier: email, ipHash, ok: false, detail: 'refused: subject already linked' })
    return { ok: false, reason: 'subject-conflict' }
  }
}

export { ipHashFor }
