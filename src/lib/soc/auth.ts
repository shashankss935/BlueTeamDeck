// ============================================================
// v213 (MULTIUSER) — learner accounts + httpOnly session cookies.
//
// PRODUCT_MODE=MULTIUSER identity layer:
//   • User rows: username (unique, case-insensitive by lowercasing
//     on write), scrypt password hash (node crypto — no external
//     dependency, works in every runtime the platform ships).
//   • AuthSession rows: the cookie token IS the row id (random
//     256-bit hex). httpOnly + sameSite=lax + secure in production.
//   • userForRequest(req): one lookup used by every route that
//     needs the actor. Anonymous requests → null (the shared
//     singleton experience keeps working exactly as before).
//
// Academy data isolation (progress / XP / exam attempts / grades /
// certificates) is keyed by userId in src/lib/soc/academy-user.ts.
// ============================================================
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { db } from '@/lib/db'

export const SESSION_COOKIE = 'btd_session'
export const SESSION_DAYS = 30

/** The shape every actor-needing route passes around. */
export interface Actor {
  id: string
  username: string
  displayName?: string | null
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

// ---------------- validation ----------------
export const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,32}$/
export const MIN_PASSWORD = 8

export function validateCredentials(username: unknown, password: unknown): { username: string; password: string } | { error: string } {
  if (typeof username !== 'string' || typeof password !== 'string') return { error: 'username and password are required' }
  const u = username.trim()
  if (!USERNAME_RE.test(u)) return { error: 'username must be 3-32 chars: letters, digits, dot, dash or underscore' }
  if (password.length < MIN_PASSWORD) return { error: `password must be at least ${MIN_PASSWORD} characters` }
  if (password.length > 200) return { error: 'password too long' }
  return { username: u.toLowerCase(), password }
}

// ---------------- sessions ----------------
export function sessionExpiry(): Date {
  return new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)
}

/** Mint a fresh session row for a user; returns the cookie token. */
export async function mintSession(userId: string): Promise<string> {
  const id = randomBytes(32).toString('hex')
  await db.authSession.create({ data: { id, userId, expiresAt: sessionExpiry() } })
  return id
}

export async function destroySession(token: string): Promise<void> {
  await db.authSession.deleteMany({ where: { id: token } })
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

// ---------------- the single lookup every route uses ----------------
/**
 * Resolve the actor from the request's session cookie. Expired or
 * unknown sessions → null (treated as anonymous). Touches
 * lastSeenAt at most once a minute per process to keep writes cheap.
 */
export async function userForRequest(req: Request): Promise<Actor | null> {
  const cookieHeader = req.headers.get('cookie') ?? ''
  let token: string | null = null
  for (const part of cookieHeader.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === SESSION_COOKIE) { token = v.join('='); break }
  }
  if (!token || token.length < 32) return null
  const session = await db.authSession.findUnique({ where: { id: token } })
  if (!session) return null
  if (session.expiresAt.getTime() < Date.now()) {
    await db.authSession.deleteMany({ where: { id: token } }).catch(() => {})
    return null
  }
  const user = await db.user.findUnique({ where: { id: session.userId } })
  if (!user) return null
  if (Date.now() - session.lastSeenAt.getTime() > 60_000) {
    await db.authSession.update({ where: { id: token }, data: { lastSeenAt: new Date() } }).catch(() => {})
  }
  return { id: user.id, username: user.username, displayName: user.displayName }
}

// ---------------- register / login ----------------
export async function registerUser(username: unknown, password: unknown, displayName: unknown) {
  const v = validateCredentials(username, password)
  if ('error' in v) return { error: v.error, status: 400 as const }
  const existing = await db.user.findUnique({ where: { username: v.username } })
  if (existing) return { error: 'that username is taken', status: 409 as const }
  const name = typeof displayName === 'string' && displayName.trim() ? displayName.trim().slice(0, 60) : null
  const user = await db.user.create({
    data: { id: randomUUID(), username: v.username, passwordHash: hashPassword(v.password), displayName: name },
  })
  return { user, status: 201 as const }
}

export async function loginUser(username: unknown, password: unknown) {
  if (typeof username !== 'string' || typeof password !== 'string') return { error: 'username and password are required', status: 400 as const }
  const u = username.trim().toLowerCase()
  const user = await db.user.findUnique({ where: { username: u } })
  // constant-ish work on the miss path too (scrypt on a dummy) so the
  // response time does not reveal whether the username exists
  const stored = user?.passwordHash ?? DUMMY_HASH
  const ok = verifyPassword(password, stored)
  if (!user || !ok) return { error: 'wrong username or password', status: 401 as const }
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }).catch(() => {})
  return { user, status: 200 as const }
}

// a fixed-format hash so the login-miss path runs the same scrypt work
const DUMMY_HASH = hashPassword('btd-timing-equalizer')
