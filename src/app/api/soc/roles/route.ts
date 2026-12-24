// v64-C — role permission matrix route (was library-only).
// Read-only: returns the effective permission list for a role the caller
// names, plus the team-visibility flags. The instructor/observer/team
// roles are training-side; the SOC admin token is accepted but changes
// nothing here (this route exposes no secrets — it is reference data).
import { NextRequest, NextResponse } from 'next/server'
import { ROLE_PERMISSIONS, roleCan, teamVisibility, type SessionRole } from '@/lib/soc/investigation/expansion'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

const ROLES: SessionRole[] = ['analyst', 'instructor', 'observer', 'team-lead', 'team-member']

export async function GET(req: NextRequest) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'roles', auth: 'user' })
  if (!g.ok) return g.response!

  const url = new URL(req.url ?? 'http://local/api/soc/roles')
  const role = url.searchParams.get('role')
  const permission = url.searchParams.get('can')
  if (role && !ROLES.includes(role as SessionRole)) {
    return NextResponse.json({ error: `unknown role "${role}"`, roles: ROLES }, { status: 400 })
  }
  if (role && permission) {
    return NextResponse.json({ role, permission, allowed: roleCan(role as SessionRole, permission) })
  }
  return NextResponse.json({
    roles: ROLES,
    matrix: ROLE_PERMISSIONS,
    visibility: Object.fromEntries(ROLES.map((r) => [r, teamVisibility(r, r === 'team-lead')])),
  })
}

export async function POST(req: NextRequest) {
  // POST parity with GET (same query contract)
  return GET(req)
}
