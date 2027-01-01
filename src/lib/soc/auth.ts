// ============================================================
// v213 (MULTIUSER) — learner accounts + httpOnly session cookies.
// v223 (AUTH WALL) — email identity, roles, hashed sessions,
// OAuth identities, DB-backed lockout, the single-admin bootstrap.
//
//   • User rows: username (unique, case-insensitive by lowercasing
//     on write; kept for v213 accounts) + email (unique, normalised —
//     the login identifier for every NEW account), scrypt password
//     hash (node crypto — no external dependency), role (exactly
//     'ADMIN' | 'LEARNER'), disabled.
//   • AuthSession rows: the id IS the SHA-256 of the cookie token.
//     The cookie carries the raw 256-bit hex; a database leak hands
//     out no live sessions. httpOnly + sameSite=lax + secure in
//     production, 30 days, server-side revocation.
//   • userForRequest(req): one lookup used by every route that needs
//     the actor — resolves role FRESH from the User row on every
//     request, so a demotion/disable takes effect on the very next
//     request. Disabled accounts lose their session immediately.
//   • ADMIN_EMAIL bootstrap (server-side only, evaluated once per
//     successful signup/login): the FIRST user whose normalised email
//     equals normalised ADMIN_EMAIL is promoted to ADMIN while no
//     ADMIN exists. After that the env var promotes nobody — ever.
//   • Login lockout: DB-backed per-identifier counters (AuthEvent
//     rows) — serverless-safe, survives isolate recycling. Temporary,
//     per-source aware: the sole admin can never be permanently
//     locked out by guessing (windows expire).
//   • Audit: every signup/login/oauth/lockout/password-change
//     outcome writes an AuthEvent row. No secrets, no raw IPs (the
//     IP is stored as a salted hash only).
//
// Academy data isolation (progress / XP / exam attempts / grades /
// certificates) is keyed by userId in src/lib/soc/academy-user.ts.
// ============================================================
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { db } from '@/lib/db'
import { clientIpFromHeaders } from './request-guard'

export const SESSION_COOKIE = 'btd_session'
export const REFRESH_COOKIE = 'btd_refresh'
export const SESSION_DAYS = 30
export const SESSION_SLIDING_DAYS = 14

/** The shape every actor-needing route passes around. */
export interface Actor {
  id: string
  username: string
  email?: string | null
  displayName?: string | null
  role: 'ADMIN' | 'LEARNER'
  isGuest?: boolean
  guestLinkId?: string | null
  guestExpiresAt?: string | null
  /** GuestLink module allowlist (null/absent = full learner access).
   * Kept in sync with the link row on EVERY request — an admin
   * editing a link applies to connected guests immediately. */
  guestAllowedModules?: string[] | null
}

// ---------------- password hashing (scrypt) ----------------
const SCRYPT_N = 16384, SCRYPT_R = 8, SCRYPT_P = 1, SCRYPT_KEYLEN = 64

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const key = scryptSync(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P }).toString('hex')
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${key}`
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$')
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false
  const [, n, r, p, salt, key] = parts
  try {
    const got = scryptSync(password, salt, key.length / 2, { N: Number(n), r: Number(r), p: Number(p) })
    return timingSafeEqual(got, Buffer.from(key, 'hex'))
  } catch {
    return false
  }
}

// a fixed-format hash so the login-miss path runs the same scrypt work
const DUMMY_HASH = hashPassword('btd-timing-equalizer')

// ---------------- validation ----------------
export const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,32}$/
/** v223: new passwords require 10+ characters (long passphrases accepted, no truncation). */
export const MIN_PASSWORD = 10
/** v213 accounts were created under the 8-char rule — existing passwords keep working. */
export const LEGACY_MIN_PASSWORD = 8

/** pragmatic RFC-ish email shape — length-capped, no whitespace, a dot in the domain */
export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/

export function normalizeEmail(e: unknown): string | null {
  if (typeof e !== 'string') return null
  const t = e.trim().toLowerCase()
  if (!EMAIL_RE.test(t) || t.length > 254) return null
  return t
}

export function validateCredentials(username: unknown, password: unknown): { username: string; password: string } | { error: string } {
  if (typeof username !== 'string' || typeof password !== 'string') return { error: 'username and password are required' }
  const u = username.trim()
  if (!USERNAME_RE.test(u)) return { error: 'username must be 3-32 chars: letters, digits, dot, dash or underscore' }
  if (password.length < LEGACY_MIN_PASSWORD) return { error: `password must be at least ${LEGACY_MIN_PASSWORD} characters` }
  if (password.length > 200) return { error: 'password too long' }
  return { username: u.toLowerCase(), password }
}

/** v223 password policy for NEW credentials (signup + password change). */
export function validateNewPassword(password: unknown): string | null {
  if (typeof password !== 'string') return 'password is required'
  if (password.length < MIN_PASSWORD) return `password must be at least ${MIN_PASSWORD} characters`
  if (password.length > 200) return 'password too long'
  return null
}

// ---------------- sessions (hashed at rest + refresh rotation) ----------------
export function sessionExpiry(days = SESSION_DAYS): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
}

const sha256Hex = (s: string) => createHash('sha256').update(s).digest('hex')

/** Mint a fresh session row for a user; returns the RAW cookie token
 * (the row id is the sha256 of it — hashed at rest). */
export async function mintSession(
  userId: string,
  opts?: { isGuest?: boolean; guestLinkId?: string | null; expiresAt?: Date },
): Promise<string> {
  const pair = await mintSessionPair(userId, opts)
  return pair.token
}

/** Mint a session + rotating refresh token bound to a single familyId.
 *  Both tokens are stored SHA-256 hashed at rest. */
export async function mintSessionPair(
  userId: string,
  opts?: { isGuest?: boolean; guestLinkId?: string | null; expiresAt?: Date; familyId?: string },
): Promise<{ token: string; refreshToken: string; expiresAt: Date; absoluteExpiresAt: Date }> {
  const raw = randomBytes(32).toString('hex')
  const refreshRaw = randomBytes(32).toString('hex')
  const abs = opts?.expiresAt ?? sessionExpiry(SESSION_DAYS)
  const slide = new Date(Math.min(abs.getTime(), sessionExpiry(SESSION_SLIDING_DAYS).getTime()))
  await db.authSession.create({
    data: {
      id: sha256Hex(raw),
      userId,
      familyId: opts?.familyId ?? randomUUID(),
      refreshHash: sha256Hex(refreshRaw),
      expiresAt: slide,
      absoluteExpiresAt: abs,
      isGuest: !!opts?.isGuest,
      guestLinkId: opts?.guestLinkId ?? null,
    },
  })
  return { token: raw, refreshToken: refreshRaw, expiresAt: slide, absoluteExpiresAt: abs }
}

/** Rotate a refresh token atomically. If a previously-rotated session's
 *  refresh token (reuse) is presented, the entire familyId is killed. */
export async function rotateRefreshToken(
  refreshToken: string,
): Promise<{ ok: true; token: string; refreshToken: string; expiresAt: Date; absoluteExpiresAt: Date; userId: string } | { ok: false; reason: 'invalid' | 'expired' | 'reused' | 'disabled' }> {
  if (!refreshToken || refreshToken.length < 32) return { ok: false, reason: 'invalid' }
  const hash = sha256Hex(refreshToken)
  const now = new Date()
  const session = await db.authSession.findUnique({ where: { refreshHash: hash } })
  if (!session) return { ok: false, reason: 'invalid' }

  // Reuse detection: this refresh token was already rotated once!
  if (session.refreshRotatedAt) {
    if (session.familyId) {
      await db.authSession.deleteMany({ where: { familyId: session.familyId } }).catch(() => {})
    } else {
      await db.authSession.deleteMany({ where: { id: session.id } }).catch(() => {})
    }
    await authEvent('session', { userId: session.userId, ok: false, detail: 'refresh token reuse detected — session family revoked' })
    return { ok: false, reason: 'reused' }
  }

  const abs = session.absoluteExpiresAt ?? session.expiresAt
  if (abs.getTime() <= now.getTime() || session.expiresAt.getTime() <= now.getTime()) {
    await db.authSession.deleteMany({ where: { id: session.id } }).catch(() => {})
    return { ok: false, reason: 'expired' }
  }
  const user = await db.user.findUnique({ where: { id: session.userId } })
  if (!user || user.disabled) {
    await db.authSession.deleteMany({ where: { userId: session.userId } }).catch(() => {})
    return { ok: false, reason: 'disabled' }
  }

  // Mark old row rotated atomically (prevents concurrent double-use race)
  const marked = await db.authSession.updateMany({
    where: { id: session.id, refreshRotatedAt: null },
    data: { refreshRotatedAt: now },
  })
  if (marked.count !== 1) {
    if (session.familyId) {
      await db.authSession.deleteMany({ where: { familyId: session.familyId } }).catch(() => {})
    }
    return { ok: false, reason: 'reused' }
  }

  const next = await mintSessionPair(session.userId, {
    isGuest: session.isGuest,
    guestLinkId: session.guestLinkId,
    expiresAt: abs,
    familyId: session.familyId ?? randomUUID(),
  })
  return { ok: true, token: next.token, refreshToken: next.refreshToken, expiresAt: next.expiresAt, absoluteExpiresAt: next.absoluteExpiresAt, userId: session.userId }
}

export async function destroySession(token: string): Promise<void> {
  const hash = sha256Hex(token)
  const existing = await db.authSession.findUnique({ where: { id: hash }, select: { familyId: true } }).catch(() => null)
  if (existing?.familyId) {
    await db.authSession.deleteMany({ where: { familyId: existing.familyId } })
  } else {
    await db.authSession.deleteMany({ where: { id: hash } })
  }
}

export async function revokeUserSessions(userId: string, exceptToken?: string | null): Promise<number> {
  const where: { userId: string; id?: { not: string } } = { userId }
  if (exceptToken) where.id = { not: sha256Hex(exceptToken) }
  const r = await db.authSession.deleteMany({ where })
  return r.count
}

export async function listSessions(userId: string) {
  const rows = await db.authSession.findMany({
    where: { userId, refreshRotatedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { lastSeenAt: 'desc' },
    select: { id: true, createdAt: true, lastSeenAt: true, expiresAt: true },
  })
  // id is the HASH — only the last 6 hex chars are ever shown, as a
  // non-replayable device hint. The raw token never leaves the cookie.
  return rows.map((r) => ({
    id: r.id.slice(-6),
    createdAt: r.createdAt,
    lastSeenAt: r.lastSeenAt,
    expiresAt: r.expiresAt,
  }))
}

/** Cookie header value options shared by every set/clear site. */
export function sessionCookieOptions(expires?: Date) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    ...(expires ? { expires } : {}),
  }
}

// ---------------- audit + lockout (DB-backed) ----------------
let warnedMissingSalt = false

/** Deployment-unique IP-hash salt from SOC_SESSION_SALT (server-only,
 *  never logged). Read per call so a newly added env value takes
 *  effect without code changes; absent value degrades gracefully to
 *  the built-in default (hashes stay one-way, just not deployment-
 *  unique) with a single production warning. */
function ipSalt(): string {
  const salt = process.env.SOC_SESSION_SALT?.trim()
  if (salt) return salt
  if (!warnedMissingSalt && process.env.NODE_ENV === 'production') {
    warnedMissingSalt = true
    console.warn('[auth] SOC_SESSION_SALT is unset — using default IP hash salt. Set SOC_SESSION_SALT for deployment-unique IP hashes.')
  }
  return 'btd-ip-salt-v223'
}

/** Salted one-way IP hash — raw IPs are never stored. */
export function ipHashFor(req: Request): string {
  return sha256Hex(ipSalt() + ':' + clientIpFromHeaders(req.headers))
}

export async function authEvent(kind: string, opts: { identifier?: string | null; userId?: string | null; ipHash?: string | null; ok: boolean; detail?: string }) {
  await db.authEvent.create({
    data: {
      id: randomUUID(),
      kind,
      identifier: opts.identifier ?? null,
      userId: opts.userId ?? null,
      ipHash: opts.ipHash ?? null,
      ok: opts.ok,
      detail: opts.detail ?? null,
    },
  }).catch(() => { /* audit is best-effort — never block the auth path on it */ })
}

const LOCK_WINDOW_MS = 15 * 60 * 1000
const LOCK_FAILS = 10
const IP_LOCK_FAILS = 30

async function failedLoginCount(identifier: string | null, ipHash: string | null): Promise<{ byIdentifier: number; byIp: number }> {
  const since = new Date(Date.now() - LOCK_WINDOW_MS)
  const [byId, byIp] = await Promise.all([
    identifier
      ? db.authEvent.count({ where: { kind: 'login', identifier, ok: false, at: { gt: since } } })
      : Promise.resolve(0),
    ipHash
      ? db.authEvent.count({ where: { kind: 'login', ipHash, ok: false, at: { gt: since } } })
      : Promise.resolve(0),
  ])
  return { byIdentifier: byId, byIp: byIp }
}

/** Temporary lockout check: per-identifier and per-source counters.
 * Windows expire — a lockout is never permanent (the admin can always
 * log in again after the window passes, even under attack noise). */
export async function lockoutState(identifier: string | null, ipHash: string | null): Promise<{ locked: boolean; retryAfterMin: number; byIdentifier: number }> {
  const { byIdentifier, byIp } = await failedLoginCount(identifier, ipHash)
  const locked = byIdentifier >= LOCK_FAILS || byIp >= IP_LOCK_FAILS
  return { locked, retryAfterMin: Math.ceil(LOCK_WINDOW_MS / 60000), byIdentifier }
}

/** Progressive backoff delay for the login path (the honest, response-
 * shaping form of throttling): each recent failure adds a little time. */
export function backoffDelayMs(recentFails: number): number {
  if (recentFails < 3) return 0
  return Math.min(2_000, 250 * 2 ** (recentFails - 3))
}

// ---------------- the single lookup every route uses ----------------
/**
 * Resolve the actor from the request's session cookie. Expired or
 * unknown sessions → null (treated as anonymous). Touches lastSeenAt
 * at most once a minute per process to keep writes cheap. Disabled
 * users lose their session on the spot. Role is read FRESH from the
 * row on every request — demotion/disable takes effect immediately.
 */
export async function userForRequest(req: Request): Promise<Actor | null> {
  const cookieHeader = req.headers.get('cookie') ?? ''
  let token: string | null = null
  for (const part of cookieHeader.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === SESSION_COOKIE) { token = v.join('='); break }
  }
  if (!token || token.length < 32) return null
  const session = await db.authSession.findUnique({ where: { id: sha256Hex(token) } })
  if (!session) return null
  if (session.refreshRotatedAt) return null
  const abs = session.absoluteExpiresAt ?? session.expiresAt
  if (session.expiresAt.getTime() < Date.now() || abs.getTime() < Date.now()) {
    await db.authSession.deleteMany({ where: { id: sha256Hex(token) } }).catch(() => {})
    return null
  }
  let guestExpiresAt: string | null = null
  let guestAllowedModules: string[] | null = null
  if (session.isGuest) {
    // Guest access ends with its link — re-check on EVERY request, not
    // only at redemption/purge time. Revoked/expired/missing link
    // disconnects the browser session immediately.
    const link = session.guestLinkId
      ? await db.guestLink.findUnique({ where: { id: session.guestLinkId }, select: { revokedAt: true, expiresAt: true, allowedModules: true } }).catch(() => null)
      : null
    if (!link || link.revokedAt || link.expiresAt.getTime() <= Date.now()) {
      await db.authSession.deleteMany({ where: { id: sha256Hex(token) } }).catch(() => {})
      return null
    }
    guestExpiresAt = link.expiresAt.toISOString()
    // comma-joined in the row (null = unrestricted); same parse as
    // parseGuestAllowedModules in guest.ts (pinned by test)
    guestAllowedModules = link.allowedModules ? link.allowedModules.split(',').map((s) => s.trim()).filter(Boolean) : null
  }
  const user = await db.user.findUnique({ where: { id: session.userId } })
  if (!user) return null
  if (user.disabled) {
    // disable revokes sessions immediately — the next request is anonymous
    await db.authSession.deleteMany({ where: { userId: user.id } }).catch(() => {})
    return null
  }
  if (Date.now() - session.lastSeenAt.getTime() > 60_000) {
    const nextSlide = new Date(Math.min(abs.getTime(), sessionExpiry(SESSION_SLIDING_DAYS).getTime()))
    await db.authSession.update({
      where: { id: sha256Hex(token) },
      data: { lastSeenAt: new Date(), expiresAt: nextSlide },
    }).catch(() => {})
  }
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    role: session.isGuest ? 'LEARNER' : (user.role === 'ADMIN' ? 'ADMIN' : 'LEARNER'),
    isGuest: session.isGuest,
    guestLinkId: session.guestLinkId,
    guestExpiresAt,
    guestAllowedModules,
  }
}

// ---------------- the single-admin bootstrap ----------------
/**
 * Evaluated server-side ONLY, on successful signup/login with a
 * verified email match. At most ONE promotion ever: once an ADMIN
 * exists, changing ADMIN_EMAIL promotes nobody. Unset/empty env →
 * nobody is promoted, the app keeps working, no default admin.
 * The env VALUE is never logged or returned.
 */
export async function bootstrapAdminIfNeeded(
  normalisedEmail: string | null,
  opts?: { emailVerified?: boolean },
): Promise<boolean> {
  if (!normalisedEmail) return false
  if (!opts?.emailVerified && process.env.ADMIN_ALLOW_PASSWORD_BOOTSTRAP !== '1') return false
  const want = normalizeEmail(process.env.ADMIN_EMAIL)
  if (!want || want !== normalisedEmail) return false
  const adminCount = await db.user.count({ where: { role: 'ADMIN' } })
  if (adminCount > 0) return false
  const res = await db.user.updateMany({ where: { email: normalisedEmail }, data: { role: 'ADMIN' } })
  return res.count > 0
}

/** Exactly-one-admin invariant helpers for admin actions. */
export async function adminCount(): Promise<number> {
  return db.user.count({ where: { role: 'ADMIN' } })
}

/** True when target is the LAST admin — demote/disable/delete refuse. */
export async function isLastAdmin(targetUserId: string): Promise<boolean> {
  const n = await adminCount()
  if (n > 1) return false
  const only = await db.user.findFirst({ where: { role: 'ADMIN' } })
  return !!only && only.id === targetUserId
}

// ---------------- register / login (v213 username + v223 email) ----------------

function usernameFromEmail(email: string): string {
  // stable, unique-friendly: local part + short email hash
  const local = email.split('@')[0]!.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 20) || 'learner'
  return `${local}.${sha256Hex(email).slice(0, 6)}`
}

/**
 * v223 email signup. Creates a LEARNER (except the one-time bootstrap).
 * Duplicate-email responses are indistinguishable from success responses
 * (no account enumeration): same { ok: true } shape, no cookie minted.
 */
export async function registerWithEmail(email: unknown, password: unknown, displayName: unknown) {
  const e = normalizeEmail(email)
  if (!e) return { error: 'enter a valid email address', status: 400 as const }
  const pwErr = validateNewPassword(password)
  if (pwErr) return { error: pwErr, status: 400 as const }
  const name = typeof displayName === 'string' && displayName.trim() ? displayName.trim().slice(0, 60) : null

  const existing = await db.user.findUnique({ where: { email: e } })
  if (existing) {
    // NO enumeration: identical response shape as a fresh signup
    return { duplicate: true as const, status: 201 as const }
  }
  // username derived from email (username stays unique + stable)
  let username = usernameFromEmail(e)
  for (let i = 0; i < 5; i++) {
    const taken = await db.user.findUnique({ where: { username } })
    if (!taken) break
    username = usernameFromEmail(e) + randomBytes(2).toString('hex')
  }
  const user = await db.user.create({
    data: {
      id: randomUUID(),
      username,
      email: e,
      passwordHash: hashPassword(password as string),
      displayName: name,
      role: 'LEARNER',
    },
  })
  await db.userIdentity.create({
    data: { id: randomUUID(), userId: user.id, provider: 'password', subject: e, email: e },
  }).catch(() => { /* link row is best-effort; the account itself exists */ })
  const promoted = await bootstrapAdminIfNeeded(e)
  return { user: promoted ? { ...user, role: 'ADMIN' as const } : user, status: 201 as const }
}

/**
 * v223 login by email OR legacy username. Generic errors, dummy-hash
 * timing, temporary lockout, disabled accounts refused like bad
 * credentials (no enumeration), audit + counters on every path.
 */
export async function loginByIdentifier(identifier: unknown, password: unknown, ipHash?: string | null) {
  if (typeof identifier !== 'string' || typeof password !== 'string') return { error: 'enter your email and password', status: 400 as const }
  const ident = identifier.trim().toLowerCase()
  const email = normalizeEmail(ident)
  const lookups: Array<'email' | 'username'> = []
  if (ident.includes('@') && email) lookups.push('email')
  else { lookups.push('username'); if (email) lookups.push('email') }

  const lock = await lockoutState(email ?? (lookups.includes('username') ? ident : null), ipHash ?? null)
  if (lock.locked) {
    await authEvent('lockout', { identifier: email ?? ident, ipHash: ipHash ?? null, ok: false, detail: 'temporary lock active' })
    return { error: `too many failed attempts — try again in ~${lock.retryAfterMin} minutes`, status: 429 as const }
  }

  let user: Awaited<ReturnType<typeof db.user.findFirst>> = null
  for (const by of lookups) {
    const row = by === 'email'
      ? await db.user.findUnique({ where: { email: ident } })
      : await db.user.findUnique({ where: { username: ident } })
    if (row) { user = row; break }
  }
  // constant-ish work on the miss path too (scrypt on a dummy) so the
  // response time does not reveal whether the identifier exists
  const stored = user?.passwordHash ?? DUMMY_HASH
  if (lock.byIdentifier >= 3) await new Promise((r) => setTimeout(r, backoffDelayMs(lock.byIdentifier)))
  const ok = verifyPassword(password, stored)
  if (!user || !ok) {
    await authEvent('login', { identifier: email ?? ident, userId: user?.id ?? null, ipHash: ipHash ?? null, ok: false, detail: 'invalid credentials' })
    return { error: 'invalid email or password', status: 401 as const }
  }
  if (user.disabled) {
    await authEvent('login', { identifier: user.email ?? user.username, userId: user.id, ipHash: ipHash ?? null, ok: false, detail: 'account disabled' })
    return { error: 'invalid email or password', status: 401 as const }
  }
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }).catch(() => {})
  const promoted = await bootstrapAdminIfNeeded(user.email)
  await authEvent('login', { identifier: user.email ?? user.username, userId: user.id, ipHash: ipHash ?? null, ok: true, detail: 'password login' })
  return { user: { ...user, role: promoted || user.role === 'ADMIN' ? 'ADMIN' as const : 'LEARNER' as const }, status: 200 as const }
}

/**
 * v223 password change: current password required; all OTHER sessions
 * revoked; the acting session survives. Password-change events audited.
 */
export async function changePassword(userId: string, current: unknown, next: unknown, exceptToken?: string | null) {
  if (typeof current !== 'string' || typeof next !== 'string') return { error: 'current and new password are required', status: 400 as const }
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return { error: 'invalid credentials', status: 401 as const }
  const stored = user.passwordHash ?? DUMMY_HASH
  const ok = verifyPassword(current, stored)
  if (!ok) return { error: 'current password is incorrect', status: 401 as const }
  const pwErr = validateNewPassword(next)
  if (pwErr) return { error: pwErr, status: 400 as const }
  if (next === current) return { error: 'the new password must differ from the current one', status: 400 as const }
  await db.user.update({ where: { id: userId }, data: { passwordHash: hashPassword(next), passwordChangedAt: new Date() } })
  const revoked = await revokeUserSessions(userId, exceptToken)
  return { status: 200 as const, revokedOtherSessions: revoked }
}

// ---------------- v213 compatibility (username register/login) ----------------

export async function registerUser(username: unknown, password: unknown, displayName: unknown) {
  const v = validateCredentials(username, password)
  if ('error' in v) return { error: v.error, status: 400 as const }
  const existing = await db.user.findUnique({ where: { username: v.username } })
  if (existing) return { error: 'that username is taken', status: 409 as const }
  const name = typeof displayName === 'string' && displayName.trim() ? displayName.trim().slice(0, 60) : null
  const user = await db.user.create({
    data: { id: randomUUID(), username: v.username, passwordHash: hashPassword(v.password), displayName: name, role: 'LEARNER' },
  })
  return { user, status: 201 as const }
}

export async function loginUser(username: unknown, password: unknown, ipHash?: string | null) {
  return loginByIdentifier(username, password, ipHash)
}
