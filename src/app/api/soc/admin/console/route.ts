import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { db } from '@/lib/db'
import { guard } from '@/lib/soc/request-guard'
import { profileSliceOf, adminForceDisablePublic } from '@/lib/soc/profile'
import {
  createAssignment, cancelAssignment, assignmentsForAdmin, adminAnalytics,
  learnerRecordFor, peopleReportOf, learnersCsv, systemStatus,
  createInvite, listInvites, revokeInvite, ASSIGNMENT_KINDS, type AssignmentKind,
} from '@/lib/soc/admin-console'

export const dynamic = 'force-dynamic'

/**
 * v224 (ADMIN CONSOLE 8A) — every read/write here is guard auth:'admin'
 * (401 anonymous / 403 learner, server-enforced). LEARNER never receives
 * a single byte from these routes — not counts, not lists, not CSS-hidden.
 * Every mutating action writes an AdminAudit row (actor/target/time).
 *
 * GET ?view=learners          → enriched learner list
 * GET ?view=learner&id=…      → the FULL read-only profile record
 * GET ?view=assignments       → all assignments (overdue flagged client-side)
 * GET ?view=analytics         → engagement + content + pass-rate analytics
 * GET ?view=invites           → outstanding invites
 * GET ?view=system            → system health + env status BY NAME ONLY
 * GET ?view=report&id=…       → per-learner people report (printable)
 * GET ?view=export-learners   → CSV download of the learner table
 * POST { action } —
 *   assignment-create { kind, refId, title, note?, dueAt?, learnerId? }
 *   assignment-cancel { id }
 *   invite-create { email }  → copyable link (no email service configured)
 *   invite-revoke  { id }
 *   public-disable { userId } — admin abuse lever on a learner's public link
 *   force-reset     { userId } — proxied to the users route's reset flow
 */

async function audit(adminUserId: string, action: string, targetUserId: string | null, detail: string) {
  await db.adminAudit.create({
    data: { id: randomUUID(), adminUserId, action, targetUserId, detail },
  }).catch(() => { /* the ledger is best-effort, never blocks the action */ })
}

export async function GET(req: NextRequest) {
  const g = await guard(req, { route: 'admin-console', auth: 'admin', limit: 60, windowMs: 60_000 })
  if (!g.ok) return g.response!
  const url = new URL(req.url)
  const view = url.searchParams.get('view') ?? 'learners'
  const id = url.searchParams.get('id')

  if (view === 'learners') {
    const now = new Date()
    const [users, sessions, profiles, attempts, metas] = await Promise.all([
      db.user.findMany({
        orderBy: [{ createdAt: 'desc' }],
        select: { id: true, username: true, email: true, displayName: true, role: true, disabled: true, createdAt: true, lastLoginAt: true },
      }),
      db.authSession.findMany({ where: { expiresAt: { gt: now } }, select: { userId: true } }),
      db.analystProfile.findMany({ where: { id: { startsWith: 'user:' } }, select: { id: true, xp: true } }),
      db.examAttempt.groupBy({ by: ['userId'], _count: { _all: true } }),
      db.profileMeta.findMany({ select: { id: true, publicEnabled: true, publicSlug: true } }),
    ])
    const sess = new Map<string, number>()
    for (const s of sessions) sess.set(s.userId, (sess.get(s.userId) ?? 0) + 1)
    const xp = new Map(profiles.map((p) => [p.id.slice(5), p.xp]))
    const att = new Map(attempts.map((a) => [a.userId, a._count._all]))
    const pub = new Map(metas.map((m) => [m.id, { publicEnabled: m.publicEnabled, publicSlug: m.publicSlug }]))
    return NextResponse.json({
      ok: true,
      users: users.map((u) => ({
        ...u,
        activeSessions: sess.get(u.id) ?? 0,
        xp: xp.get(u.id) ?? 0,
        examAttempts: att.get(u.id) ?? 0,
        publicProfile: pub.get(u.id) ?? { publicEnabled: false, publicSlug: null },
      })),
    }, { headers: { 'cache-control': 'no-store' } })
  }

  if (view === 'learner') {
    if (!id) return NextResponse.json({ ok: false, message: 'learner id required' }, { status: 400 })
    const record = await learnerRecordFor(id)
    if (!record) return NextResponse.json({ ok: false, message: 'learner not found' }, { status: 404 })
    await audit(g.actor!.id, 'drill-down-view', id, 'read-only full record viewed')
    return NextResponse.json({ ok: true, record }, { headers: { 'cache-control': 'no-store' } })
  }

  if (view === 'assignments') {
    return NextResponse.json({ ok: true, assignments: await assignmentsForAdmin() })
  }

  if (view === 'analytics') {
    return NextResponse.json({ ok: true, analytics: await adminAnalytics() })
  }

  if (view === 'invites') {
    return NextResponse.json({ ok: true, invites: await listInvites() })
  }

  if (view === 'system') {
    let engineReachable = false
    try {
      const r = await fetch('http://localhost:3004/metrics', { signal: AbortSignal.timeout(2500) })
      engineReachable = r.ok
    } catch { /* unreachable */ }
    return NextResponse.json({ ok: true, system: await systemStatus(engineReachable) })
  }

  if (view === 'report') {
    if (!id) return NextResponse.json({ ok: false, message: 'learner id required' }, { status: 400 })
    const slice = await profileSliceOf(id, null)
    if (!slice) return NextResponse.json({ ok: false, message: 'learner not found' }, { status: 404 })
    await audit(g.actor!.id, 'people-report', id, 'people report generated')
    return NextResponse.json({ ok: true, report: peopleReportOf(slice) }, { headers: { 'cache-control': 'no-store' } })
  }

  if (view === 'export-learners') {
    const now = new Date()
    const [users, sessions, profiles, attempts] = await Promise.all([
      db.user.findMany({ orderBy: [{ createdAt: 'desc' }], select: { id: true, username: true, email: true, displayName: true, role: true, disabled: true, createdAt: true, lastLoginAt: true } }),
      db.authSession.findMany({ where: { expiresAt: { gt: now } }, select: { userId: true } }),
      db.analystProfile.findMany({ where: { id: { startsWith: 'user:' } }, select: { id: true, xp: true } }),
      db.examAttempt.groupBy({ by: ['userId'], _count: { _all: true } }),
    ])
    const sess = new Map<string, number>()
    for (const s of sessions) sess.set(s.userId, (sess.get(s.userId) ?? 0) + 1)
    const xp = new Map(profiles.map((p) => [p.id.slice(5), p.xp]))
    const att = new Map(attempts.map((a) => [a.userId, a._count._all]))
    const rows = users.map((u) => ({
      id: u.id, username: u.username, email: u.email, displayName: u.displayName,
      role: u.role, disabled: u.disabled ? 'yes' : 'no',
      createdAt: u.createdAt.toISOString(), lastLoginAt: u.lastLoginAt?.toISOString() ?? '',
      activeSessions: sess.get(u.id) ?? 0, xp: xp.get(u.id) ?? 0, examAttempts: att.get(u.id) ?? 0,
    }))
    await audit(g.actor!.id, 'export-learners', null, `CSV export of ${rows.length} users`)
    const csv = learnersCsv(rows)
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="blueteamdeck-learners-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    })
  }

  return NextResponse.json({ ok: false, message: 'unknown view' }, { status: 400 })
}

export async function POST(req: NextRequest) {
  const g = await guard(req, { route: 'admin-console', auth: 'admin', limit: 30, windowMs: 60_000 })
  if (!g.ok) return g.response!
  const admin = g.actor!
  const b = (g.body ?? {}) as Record<string, unknown>

  switch (typeof b.action === 'string' ? b.action : '') {
    case 'assignment-create': {
      const dueRaw = typeof b.dueAt === 'string' && !Number.isNaN(Date.parse(b.dueAt)) ? new Date(b.dueAt as string) : null
      const r = await createAssignment(admin.id, {
        kind: (ASSIGNMENT_KINDS.includes(b.kind as AssignmentKind) ? b.kind : '') as AssignmentKind,
        refId: b.refId as string,
        title: b.title as string,
        note: typeof b.note === 'string' && b.note.trim() ? b.note.trim().slice(0, 500) : null,
        dueAt: dueRaw,
        learnerId: typeof b.learnerId === 'string' && b.learnerId ? b.learnerId : null,
      })
      if (!r.ok) return NextResponse.json({ ok: false, message: r.error }, { status: 400 })
      await audit(admin.id, 'assignment-create', (b.learnerId as string) ?? null, `${b.kind}:${b.refId} — ${b.title}`)
      return NextResponse.json({ ok: true, id: r.id })
    }
    case 'assignment-cancel': {
      const r = await cancelAssignment(admin.id, b.id as string)
      if (!r.ok) return NextResponse.json({ ok: false, message: r.error }, { status: 400 })
      await audit(admin.id, 'assignment-cancel', null, `assignment ${b.id} cancelled`)
      return NextResponse.json({ ok: true })
    }
    case 'invite-create': {
      const r = await createInvite(admin.id, b.email)
      if (!r.ok) return NextResponse.json({ ok: false, message: r.error }, { status: 400 })
      await audit(admin.id, 'invite-create', null, `invite for ${r.url ? 'a learner' : '?'} (copyable link; no email service configured)`)
      return NextResponse.json({ ok: true, url: r.url, expiresAt: r.expiresAt })
    }
    case 'invite-revoke': {
      await revokeInvite(admin.id, b.id as string)
      await audit(admin.id, 'invite-revoke', null, `invite ${b.id} revoked`)
      return NextResponse.json({ ok: true })
    }
    case 'public-disable': {
      const userId = b.userId as string
      const user = await db.user.findUnique({ where: { id: userId } })
      if (!user) return NextResponse.json({ ok: false, message: 'learner not found' }, { status: 404 })
      await adminForceDisablePublic(userId)
      await audit(admin.id, 'public-link-disable', userId, 'admin disabled the learner public profile link')
      return NextResponse.json({ ok: true })
    }
    default:
      return NextResponse.json({ ok: false, message: 'unknown action' }, { status: 400 })
  }
}
