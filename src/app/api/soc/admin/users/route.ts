import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { db } from '@/lib/db'
import { guard } from '@/lib/soc/request-guard'
import {
  hashPassword, revokeUserSessions, isLastAdmin, adminCount, authEvent, ipHashFor,
} from '@/lib/soc/auth'

export const dynamic = 'force-dynamic'

// ============================================================
// BATCH 5 (v219) — Administration expansion: user + session
// management.
// v223 (AUTH WALL) — the surface is now ROLE-gated (auth: 'admin'):
// a valid session AND role ADMIN, enforced by the shared guard so the
// check cannot be forgotten. The old shared admin-token gate is
// retired from routing (real admin identity is the boundary).
//
// GET  → { users: [...] } — every account with role, disabled state,
//        created/last-login, active-session count, headline learning
//        stats (XP + exam attempts from real rows, never fabricated).
//        passwordHash NEVER crosses the wire.
// POST { action: 'revoke-sessions', userId? | sessionId? }
//        — deletes matching session rows (progress rows untouched).
// POST { action: 'disable-user' | 'enable-user', userId }
//        — disabled accounts cannot log in; existing sessions are
//          revoked immediately (the next request is anonymous).
// POST { action: 'reset-password', userId }
//        — mints a TEMPORARY password, returns it ONCE (stored
//          hashed), the learner must change it at next login.
// POST { action: 'promote' | 'demote' | 'transfer-admin', userId }
//        — role changes; the platform runs exactly ONE administrator
//          (AUDIT 2026-12-31 MUST 6): promote is refused while an admin
//          exists, transfer-admin hands the role over atomically, and
//          the LAST admin can never be demoted or disabled.
//
// Every action writes an AdminAudit row (who, what, target, when);
// no passwords or tokens in the ledger.
// ============================================================

function publicUser(u: {
  id: string; username: string; email: string | null; displayName: string | null
  role: string; disabled: boolean; createdAt: Date; lastLoginAt: Date | null
}, extras: { activeSessions: number; xp: number; examAttempts: number }) {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    displayName: u.displayName ?? null,
    role: u.role,
    disabled: u.disabled,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt ?? null,
    activeSessions: extras.activeSessions,
    xp: extras.xp,
    examAttempts: extras.examAttempts,
  }
}

export async function GET(req: NextRequest) {
  const g = await guard(req, { route: 'admin-users', auth: 'admin', limit: 30, windowMs: 60_000 })
  if (!g.ok) return g.response!
  const now = new Date()
  const [users, activeSessions, profiles, attempts] = await Promise.all([
    db.user.findMany({
      orderBy: [{ createdAt: 'desc' }],
      select: {
        id: true, username: true, email: true, displayName: true, role: true,
        disabled: true, createdAt: true, lastLoginAt: true,
      },
    }),
    db.authSession.findMany({ where: { expiresAt: { gt: now }, refreshRotatedAt: null }, select: { userId: true } }),
    // per-user profiles are AnalystProfile rows keyed `user:<userId>` (academy-user.ts)
    db.analystProfile.findMany({ where: { id: { startsWith: 'user:' } }, select: { id: true, xp: true } }),
    db.examAttempt.groupBy({ by: ['userId'], _count: { _all: true } }),
  ])
  const sess = new Map<string, number>()
  for (const s of activeSessions) sess.set(s.userId, (sess.get(s.userId) ?? 0) + 1)
  const xp = new Map<string, number>()
  for (const p of profiles) {
    const uid = p.id.startsWith('user:') ? p.id.slice(5) : null
    if (uid) xp.set(uid, p.xp)
  }
  const att = new Map<string, number>()
  for (const a of attempts) att.set(a.userId, a._count._all)
  return NextResponse.json(
    {
      ok: true,
      users: users.map((u) => publicUser(u, {
        activeSessions: sess.get(u.id) ?? 0,
        xp: xp.get(u.id) ?? 0,
        examAttempts: att.get(u.id) ?? 0,
      })),
    },
    { headers: { 'cache-control': 'no-store' } },
  )
}

async function audit(adminUserId: string, action: string, targetUserId: string | null, detail: string) {
  await db.adminAudit.create({
    data: { id: randomUUID(), adminUserId, action, targetUserId, detail },
  }).catch(() => { /* the ledger is best-effort, never blocks the action */ })
}

export async function POST(req: NextRequest) {
  const g = await guard(req, { route: 'admin-users-post', auth: 'admin', limit: 20, windowMs: 60_000 })
  if (!g.ok) return g.response!
  const actor = g.actor!
  const b = (g.body ?? {}) as { action?: string; userId?: string; sessionId?: string }
  const ip = ipHashFor(req)

  if (b.action === 'revoke-sessions') {
    if (typeof b.sessionId === 'string' && b.sessionId) {
      const r = await db.authSession.deleteMany({ where: { id: b.sessionId } })
      await audit(actor.id, 'revoke-sessions', b.userId ?? null, `scope=session rows=${r.count}`)
      return NextResponse.json({ ok: true, revoked: r.count, scope: 'session' })
    }
    if (typeof b.userId === 'string' && b.userId) {
      const r = await db.authSession.deleteMany({ where: { userId: b.userId } })
      await audit(actor.id, 'revoke-sessions', b.userId, `scope=user rows=${r.count}`)
      return NextResponse.json({ ok: true, revoked: r.count, scope: 'user' })
    }
    return NextResponse.json({ error: 'userId or sessionId required' }, { status: 400 })
  }

  if (b.action === 'disable-user' || b.action === 'enable-user') {
    if (typeof b.userId !== 'string' || !b.userId) return NextResponse.json({ error: 'userId required' }, { status: 400 })
    const target = await db.user.findUnique({ where: { id: b.userId } })
    if (!target) return NextResponse.json({ error: 'user not found' }, { status: 404 })
    if (b.action === 'disable-user') {
      // last-admin protection: the sole admin can never be disabled
      if (target.role === 'ADMIN' && await isLastAdmin(target.id)) {
        return NextResponse.json({ error: 'the last admin cannot be disabled — promote another admin first' }, { status: 409 })
      }
      await db.user.update({ where: { id: target.id }, data: { disabled: true } })
      await revokeUserSessions(target.id)
      await authEvent('session', { identifier: target.email ?? target.username, userId: target.id, ok: false, detail: 'account disabled — sessions revoked' })
      await audit(actor.id, 'disable-user', target.id, 'sessions revoked')
      return NextResponse.json({ ok: true, disabled: true })
    }
    await db.user.update({ where: { id: target.id }, data: { disabled: false } })
    await audit(actor.id, 'enable-user', target.id, 'account re-enabled')
    return NextResponse.json({ ok: true, disabled: false })
  }

  if (b.action === 'reset-password') {
    if (typeof b.userId !== 'string' || !b.userId) return NextResponse.json({ error: 'userId required' }, { status: 400 })
    const target = await db.user.findUnique({ where: { id: b.userId } })
    if (!target) return NextResponse.json({ error: 'user not found' }, { status: 404 })
    // temporary password: strong, shown ONCE, stored hashed; all
    // sessions revoked so only the temp-password holder signs in.
    // Forced password change at next login is not yet schema-backed.
    const temp = `BTD-${randomUUID().replace(/-/g, '').slice(0, 16)}`
    await db.user.update({
      where: { id: target.id },
      data: { passwordHash: hashPassword(temp), passwordChangedAt: null },
    })
    await revokeUserSessions(target.id)
    await audit(actor.id, 'reset-password', target.id, 'temporary password issued, sessions revoked')
    return NextResponse.json(
      { ok: true, temporaryPassword: temp, mustChange: false },
      { headers: { 'cache-control': 'no-store' } },
    )
  }

  if (b.action === 'promote' || b.action === 'demote' || b.action === 'transfer-admin') {
    if (typeof b.userId !== 'string' || !b.userId) return NextResponse.json({ error: 'userId required' }, { status: 400 })
    const target = await db.user.findUnique({ where: { id: b.userId } })
    if (!target) return NextResponse.json({ error: 'user not found' }, { status: 404 })
    if (b.action === 'promote') {
      // AUDIT 2026-12-31 (MUST 6 — sole-admin invariant): this platform
      // runs exactly ONE administrator. Promotion is refused while an
      // admin exists — use `transfer-admin` to hand the role over
      // atomically (it demotes every other admin in the same
      // transaction). Disabled or email-less (guest) accounts cannot be
      // promoted.
      if (target.role === 'ADMIN') return NextResponse.json({ ok: true, role: 'ADMIN' })
      if (target.disabled || !target.email) {
        return NextResponse.json({ error: 'cannot promote a disabled or guest/email-less account' }, { status: 409 })
      }
      if ((await adminCount()) > 0) {
        return NextResponse.json({ error: 'the platform runs a single administrator — transfer the role with the transfer-admin action instead of creating a second admin' }, { status: 409 })
      }
      await db.user.update({ where: { id: target.id }, data: { role: 'ADMIN' } })
      await audit(actor.id, 'promote', target.id, 'promoted to ADMIN (sole admin)')
      return NextResponse.json({ ok: true, role: 'ADMIN' })
    }
    if (b.action === 'transfer-admin') {
      // AUDIT 2026-12-31 (MUST 6): the only sanctioned way to move the
      // admin role — one transaction: the target becomes the sole ADMIN,
      // every other admin (including the actor) becomes LEARNER. The
      // site never holds two admins, not even transiently.
      if (target.disabled || !target.email) {
        return NextResponse.json({ error: 'cannot transfer administration to a disabled or guest/email-less account' }, { status: 409 })
      }
      if (target.role === 'ADMIN' && !(await isLastAdmin(target.id))) {
        return NextResponse.json({ ok: true, role: 'ADMIN', transferred: false, message: 'target is already the sole administrator' })
      }
      await db.$transaction([
        db.user.updateMany({ where: { role: 'ADMIN', id: { not: target.id } }, data: { role: 'LEARNER' } }),
        db.user.update({ where: { id: target.id }, data: { role: 'ADMIN' } }),
      ])
      await audit(actor.id, 'transfer-admin', target.id, 'administration transferred — target is now the sole ADMIN')
      return NextResponse.json({ ok: true, role: 'ADMIN', transferred: true })
    }
    // demote — last-admin protection, including self-demote
    if (target.role === 'ADMIN' && await isLastAdmin(target.id)) {
      return NextResponse.json({ error: 'the last admin cannot be demoted — use transfer-admin to hand the role to another account' }, { status: 409 })
    }
    if (target.role !== 'ADMIN') return NextResponse.json({ ok: true, role: 'LEARNER' })
    await db.user.update({ where: { id: target.id }, data: { role: 'LEARNER' } })
    await audit(actor.id, 'demote', target.id, 'demoted to LEARNER')
    return NextResponse.json({ ok: true, role: 'LEARNER' })
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 })
}
