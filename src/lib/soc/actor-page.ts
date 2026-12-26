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
  if (!session || session.refreshRotatedAt) return null
  const abs = session.absoluteExpiresAt ?? session.expiresAt
  if (session.expiresAt.getTime() < Date.now() || abs.getTime() < Date.now()) return null
  let guestAllowedModules: string[] | null = null
  if (session.isGuest) {
    const link = session.guestLinkId
      ? await db.guestLink.findUnique({ where: { id: session.guestLinkId }, select: { revokedAt: true, expiresAt: true, allowedModules: true } }).catch(() => null)
      : null
    if (!link || link.revokedAt || link.expiresAt.getTime() <= Date.now()) return null
    guestAllowedModules = link.allowedModules ? link.allowedModules.split(',').map((s) => s.trim()).filter(Boolean) : null
  }
  const user = await db.user.findUnique({ where: { id: session.userId } })
  if (!user || user.disabled) return null
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    role: session.isGuest ? 'LEARNER' : (user.role === 'ADMIN' ? 'ADMIN' : 'LEARNER'),
    isGuest: session.isGuest,
    guestLinkId: session.guestLinkId,
    guestAllowedModules,
  }
}
