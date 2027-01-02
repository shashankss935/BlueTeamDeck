// v64-C — CEF / NDJSON export route (was library-only).
// Exports CASE-WORLd events for a closed case (debrief material is
// post-investigation; the raw world mid-case would leak stage truths).
// Ownership: the case analyst or admin, same as the replay debrief.
import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { db } from '@/lib/db'
import { deriveWorld } from '@/lib/soc/investigation'
import { ownsCase, type SessionRole } from '@/lib/soc/investigation/access'
import { toCef, toNdjson, type ExportEvent } from '@/lib/soc/investigation/expansion'
import type { Tier } from '@/lib/soc/investigation'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

function tokenEq(a: string | null, b: string | undefined): boolean {
  if (!a || !b) return false
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

function caller(req: NextRequest, actorRole?: 'ADMIN' | 'LEARNER'): { role: SessionRole; analystToken: string | null } {
  const isAdmin = actorRole === 'ADMIN' || tokenEq(req.headers.get('x-soc-admin-token'), process.env.SOC_ADMIN_TOKEN)
  const role: SessionRole = isAdmin ? 'admin' : 'analyst'
  return { role, analystToken: req.headers.get('x-soc-analyst-token') }
}

export async function POST(req: NextRequest) {
  try {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'export', auth: 'user' })
  if (!g.ok) return g.response!
    const body = (g.body ?? {}) as { caseId?: string; format?: string; seed?: number }
    const { role, analystToken } = caller(req, g.actor?.role)
    if (!body.caseId) return NextResponse.json({ error: 'caseId required' }, { status: 400 })
    const row = await db.case.findUnique({ where: { id: String(body.caseId) } })
    if (!row) return NextResponse.json({ error: 'case not found' }, { status: 404 })
    if (role !== 'admin' && !ownsCase(analystToken, row.analyst, row.id)) {
      return NextResponse.json({ error: 'not your case' }, { status: 403 })
    }
    if (row.status !== 'closed') {
      return NextResponse.json({ error: 'export is a closed-case debrief — finish the investigation first' }, { status: 403 })
    }
    // v67: export the world THAT WAS INVESTIGATED — the stored blueprint's
    // seed, not a caller-supplied one (a different seed exports a different
    // incident than the case the analyst actually worked)
    const bpRow = await db.scenarioBlueprint.findUnique({ where: { id: row.blueprintId } })
    if (!bpRow) return NextResponse.json({ error: 'blueprint missing' }, { status: 500 })
    const exportSeed = (JSON.parse(bpRow.payload) as { seed?: number }).seed ?? bpRow.seed
    const world = deriveWorld(row.scenarioKey, exportSeed) ?? []
    // ExportEvent projection: public fields only (decoy flags and stage
    // markers stripped — the debrief view of the case)
    const baseMs = row.openedAt.getTime()
    const events: ExportEvent[] = world.map((e) => ({
      ts: new Date(baseMs + e.tsOffsetSec * 1000).toISOString(),
      source: e.source,
      host: e.host ?? '',
      action: String(e.fields.action ?? e.fields.event ?? 'event'),
      outcome: String(e.fields.result ?? e.fields.action ?? ''),
      name: e.key,
    }))
    const format = body.format === 'cef' ? 'cef' : 'ndjson'
    const payload = format === 'cef'
      ? events.map((e) => toCef(e)).join('\n')
      : toNdjson(events)
    return NextResponse.json({ format, count: events.length, payload })
  } catch (e) {
    console.error('[api/soc/export]', e)
    return NextResponse.json({ error: 'export failed' }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'export', auth: 'user' })
  if (!g.ok) return g.response!

  void req
  return NextResponse.json({ formats: ['ndjson', 'cef'], note: 'POST { caseId, format } — closed cases only' })
}
