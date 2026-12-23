import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { adminGateOk, adminTokenConfigured } from '@/lib/soc/admin-gate'

export const dynamic = 'force-dynamic'

// ============================================================
// BATCH 5 (v219) — Administration expansion: user + session
// management, the surface the audit called the only PARTIAL
// module's biggest hole.
//
// GET  → { adminTokenRequired, users: [...] } — every registered
//        learner with their active-session count (expiresAt in the
//        future). passwordHash NEVER crosses the wire.
// POST { action: 'revoke-sessions', userId? | sessionId? } →
//        deletes the matching AuthSession rows (idempotent — the
//        learner's next request is anonymous; data rows stay).
//
// Writes AND reads are admin-gated when SOC_ADMIN_TOKEN is
// configured (timing-safe compare, same gate as /action reset and
// /intel/keys). Without a token the local-only training default
// applies — consistent with the platform's documented posture.
// The revocation is honest about scope: sessions die, progress rows
// (quiz scores, XP, exam attempts, certificates) are NOT touched —
// an operator should be able to sign a learner out without
// destroying the learner's record.
// ============================================================

export async function GET(req: NextRequest) {
  const gate = adminGateOk(req)
  if (!gate.ok) {
    return NextResponse.json({ error: gate.reason ?? 'admin token required' }, { status: 403 })
  }
  const now = new Date()
  const [users, activeSessions] = await Promise.all([
    db.user.findMany({ orderBy: { createdAt: 'desc' }, select: { id: true, username: true, displayName: true, createdAt: true, lastLoginAt: true } }),
    db.authSession.findMany({ where: { expiresAt: { gt: now } }, select: { userId: true, createdAt: true, lastSeenAt: true, expiresAt: true } }),
  ])
  const byUser = new Map<string, { count: number; lastSeen: Date | null; expires: Date | null }>()
  for (const s of activeSessions) {
    const cur = byUser.get(s.userId) ?? { count: 0, lastSeen: null, expires: null }
    cur.count += 1
    if (!cur.lastSeen || s.lastSeenAt > cur.lastSeen) cur.lastSeen = s.lastSeenAt
    if (!cur.expires || s.expiresAt > cur.expires) cur.expires = s.expiresAt
    byUser.set(s.userId, cur)
  }
  return NextResponse.json(
    {
      adminTokenRequired: !!adminTokenConfigured(),
      users: users.map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName ?? null,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt ?? null,
        activeSessions: byUser.get(u.id)?.count ?? 0,
        lastSessionSeen: byUser.get(u.id)?.lastSeen ?? null,
      })),
    },
    { headers: { 'cache-control': 'no-store' } },
  )
}

export async function POST(req: NextRequest) {
  const gate = adminGateOk(req)
  if (!gate.ok) {
    return NextResponse.json({ error: gate.reason ?? 'admin token required' }, { status: 403 })
  }
  const body = (await req.json().catch(() => null)) as { action?: string; userId?: string; sessionId?: string } | null
  if (body?.action !== 'revoke-sessions') {
    return NextResponse.json({ error: 'unknown action' }, { status: 400 })
  }
  if (typeof body.sessionId === 'string' && body.sessionId) {
    const r = await db.authSession.deleteMany({ where: { id: body.sessionId } })
    return NextResponse.json({ ok: true, revoked: r.count, scope: 'session' })
  }
  if (typeof body.userId === 'string' && body.userId) {
    const r = await db.authSession.deleteMany({ where: { userId: body.userId } })
    return NextResponse.json({ ok: true, revoked: r.count, scope: 'user' })
  }
  return NextResponse.json({ error: 'userId or sessionId is required' }, { status: 400 })
}
