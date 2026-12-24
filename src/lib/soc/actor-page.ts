// ============================================================
// v223 (AUTH WALL) — server-side page boundary.
//
// The shared wall logic for Next.js server components: resolve the
// actor from the session cookie (hashed lookup, fresh role read —
// demotion/disable takes effect on the very next request). The same
// rules as userForRequest(), but from a server component (cookies()
// from next/headers instead of a Request object).
// ============================================================
import { cookies } from 'next/headers'
import { createHash } from 'node:crypto'
import { db } from '@/lib/db'
import { SESSION_COOKIE, type Actor } from '@/lib/soc/auth'

const sha256Hex = (s: string) => createHash('sha256').update(s).digest('hex')

/** Resolve the actor inside a server component (page-level wall). */
export async function actorFromCookies(): Promise<Actor | null> {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (!token || token.length < 32) return null
  const session = await db.authSession.findUnique({ where: { id: sha256Hex(token) } })
  if (!session || session.expiresAt.getTime() < Date.now()) return null
  const user = await db.user.findUnique({ where: { id: session.userId } })
  if (!user || user.disabled) return null
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    role: user.role === 'ADMIN' ? 'ADMIN' : 'LEARNER',
  }
}
