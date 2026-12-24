// ============================================================
// tests/authed.ts — v223 (AUTH WALL) test fixture.
//
// The route wall (guard auth:'user'/'admin') requires a valid session
// cookie. This module mints one SYNCHRONOUSLY at import time against
// the SAME live sqlite database the routes use (src/lib/db copies the
// seed to a temp file and points DATABASE_URL at it — we resolve that
// path and write straight into the live copy).
//
// Fixtures use reserved-domain fakes ONLY (admin@example.test /
// learner@example.test, fixture passwords) — never a real credential.
//
// Exports:
//   TEST_COOKIE        — a LEARNER session cookie header value
//   ADMIN_COOKIE       — an ADMIN session cookie header value
//   fixtureUserId(role)— the stable fixture user id
//   LEARNER_PW / ADMIN_PW — the fixture passwords (for login-path tests)
// ============================================================
import { Database } from 'bun:sqlite'
import { createHash, randomUUID, randomBytes } from 'node:crypto'

// hashPassword lives in auth.ts, which imports db.ts — importing it here
// ALSO guarantees DATABASE_URL is resolved before we open the live file.
import { hashPassword } from '../src/lib/soc/auth'

const sha256Hex = (s: string) => createHash('sha256').update(s).digest('hex')

export const LEARNER_PW = 'fixture-learner-pass-123'
export const ADMIN_PW = 'fixture-admin-pass-12345'

interface Fixture {
  email: string
  username: string
  role: 'ADMIN' | 'LEARNER'
  password: string
}

const FIXTURES: Record<'learner' | 'admin', Fixture> = {
  learner: { email: 'learner@example.test', username: 'learner_fixture', role: 'LEARNER', password: LEARNER_PW },
  admin: { email: 'admin@example.test', username: 'admin_fixture', role: 'ADMIN', password: ADMIN_PW },
}

function liveDbPath(): string {
  const url = process.env.DATABASE_URL ?? ''
  if (url.startsWith('file:')) return url.replace(/^file:/, '').replace(/^\/\//, '/')
  // no env (direct route imports in some unit tests pre-copy?) — fall
  // back to the repo seed path the seed-guard maintains
  return 'db/custom.db'
}

const ids = new Map<'learner' | 'admin', string>()

export function fixtureUserId(which: 'learner' | 'admin' = 'learner'): string {
  return ids.get(which) ?? 'fixture-user-not-created'
}

function ensureFixture(which: 'learner' | 'admin'): string {
  const f = FIXTURES[which]
  const db = new Database(liveDbPath())
  try {
    const row = db.query("SELECT id FROM User WHERE email = ?").get(f.email) as { id: string } | null
    if (!row) {
      const id = randomUUID()
      db.run(
        'INSERT INTO User (id, username, email, passwordHash, displayName, role, disabled, createdAt) VALUES (?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP)',
        [id, f.username + '_' + sha256Hex(f.email).slice(0, 6), f.email, hashPassword(f.password), f.role === 'ADMIN' ? 'Admin Fixture' : 'Learner Fixture', f.role],
      )
      ids.set(which, id)
      db.close()
      return id
    }
    // fixture exists — keep its id fresh and its role/disabled state true
    db.run('UPDATE User SET role = ?, disabled = 0 WHERE email = ?', [f.role, f.email])
    ids.set(which, row.id)
    db.close()
    return row.id
  } catch {
    db.close()
    throw new Error('authed fixture: could not open the live test database')
  }
}

function mintCookie(which: 'learner' | 'admin'): string {
  const userId = ensureFixture(which)
  const token = randomBytes(32).toString('hex')
  const db = new Database(liveDbPath())
  try {
    db.run(
      'INSERT INTO AuthSession (id, userId, createdAt, expiresAt, lastSeenAt) VALUES (?, ?, CURRENT_TIMESTAMP, ?, CURRENT_TIMESTAMP)',
      [sha256Hex(token), userId, new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()],
    )
  } finally {
    db.close()
  }
  return `btd_session=${token}`
}

/** ONE session per role per test process — cheap and stable. */
const cache = new Map<'learner' | 'admin', string>()

export function authedCookie(which: 'learner' | 'admin' = 'learner'): string {
  if (!cache.has(which)) cache.set(which, mintCookie(which))
  return cache.get(which)!
}

export const TEST_COOKIE = authedCookie('learner')
export const ADMIN_COOKIE = authedCookie('admin')
