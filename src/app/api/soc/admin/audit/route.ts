import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// ============================================================
// v223 (AUTH WALL) — the admin action ledger view.
// Admin-only (guard auth: 'admin'). Newest 200 entries, capped so a
// large ledger can never hang the page. No secrets by construction:
// the ledger rows carry admin user id, action, target, detail, when.
// ============================================================

export async function GET(req: NextRequest) {
  const g = await guard(req, { route: 'admin-audit', auth: 'admin', limit: 30, windowMs: 60_000 })
  if (!g.ok) return g.response!
  const rows = await db.adminAudit.findMany({
    orderBy: { at: 'desc' },
    take: 200,
    select: { id: true, adminUserId: true, action: true, targetUserId: true, detail: true, at: true },
  })
  // resolve actor usernames for readability (never emails of OTHER users)
  const ids = [...new Set(rows.flatMap((r) => [r.adminUserId, r.targetUserId]).filter((x): x is string => !!x))]
  const users = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, username: true } })
  const name = new Map(users.map((u) => [u.id, u.username]))
  return NextResponse.json(
    {
      ok: true,
      entries: rows.map((r) => ({
        id: r.id,
        admin: name.get(r.adminUserId) ?? r.adminUserId.slice(0, 8),
        action: r.action,
        target: r.targetUserId ? (name.get(r.targetUserId) ?? r.targetUserId.slice(0, 8)) : null,
        detail: r.detail,
        at: r.at,
      })),
    },
    { headers: { 'cache-control': 'no-store' } },
)
}
