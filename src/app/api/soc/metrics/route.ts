// v122 — platform metrics endpoint (the v63 "metrics endpoint" core-subset).
// Prometheus text format over the server store + the analyst profile + the
// investigation case databases, including the v62 recovery/eradication
// validation telemetry. GET-only, counts only, no secrets. The engine's own
// generation/outbox counters live on the ENGINE's :3004 /metrics and are
// never duplicated here — this route only reports engine reachability.
//
// Resilience contract: a scrape must never 500. The store/profile are core;
// the case tables are optional telemetry (an environment whose DB predates
// the investigation models gets zeros, not an outage — a dead scrape takes
// whatever dashboard polls it down too).
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { storeMetrics } from '@/lib/soc/store'
import { userProfileRowId } from '@/lib/soc/academy-user'
import { renderPlatformMetrics, type PlatformMetricsData } from '@/lib/soc/platform-metrics'
import { guard } from '@/lib/soc/request-guard'

export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'metrics', auth: 'user' })
  if (!g.ok) return g.response!

  try {
    const ENGINE_URL = process.env.SOC_ENGINE_URL || 'http://127.0.0.1:3004'
    const profileId = g.actor?.id ? userProfileRowId(g.actor.id) : 'singleton'
    const [store, profile, engineReachable, caseRows, actionRows, scoreRows] = await Promise.all([
      storeMetrics(),
      db.analystProfile.findUnique({ where: { id: profileId } }),
      fetch(`${ENGINE_URL}/metrics`, { signal: AbortSignal.timeout(1500), cache: 'no-store' })
        .then((r) => (r.ok ? 1 : 0))
        .catch(() => 0),
      db.case.findMany({ select: { status: true } }).catch(() => null),
      db.actionRecord.findMany({ select: { kind: true, status: true } }).catch(() => null),
      db.scoreRecord.findMany({ select: { kind: true, earned: true, max: true } }).catch(() => null),
    ])

    const CONTAINMENT_KINDS = new Set(['isolate-host', 'block-ip', 'reset-account', 'disable-account'])
    const containmentByStatus: Record<string, number> = {}
    for (const a of actionRows ?? []) {
      if (!CONTAINMENT_KINDS.has(a.kind)) continue
      containmentByStatus[a.status] = (containmentByStatus[a.status] ?? 0) + 1
    }
    const scoresByKind: Record<string, number> = {}
    let recoverySubmissions = 0, recoveryEarned = 0, recoveryMax = 0, scoreEarned = 0, scoreMax = 0
    for (const s of scoreRows ?? []) {
      scoresByKind[s.kind] = (scoresByKind[s.kind] ?? 0) + 1
      scoreEarned += s.earned
      scoreMax += s.max
      if (s.kind === 'recovery') {
        recoverySubmissions += 1
        recoveryEarned += s.earned
        recoveryMax += s.max
      }
    }
    const byStatus: Record<string, number> = {}
    for (const c of caseRows ?? []) byStatus[c.status] = (byStatus[c.status] ?? 0) + 1

    const data: PlatformMetricsData = {
      store,
      analyst: {
        xp: profile?.xp ?? 0,
        totalTriages: profile?.totalTriages ?? 0,
        correctTriages: profile?.correctTriages ?? 0,
        escalations: profile?.escalations ?? 0,
      },
      cases: {
        total: caseRows?.length ?? 0,
        byStatus,
        containmentByStatus,
        recoverySubmissions, recoveryEarned, recoveryMax,
        scoresByKind, scoreEarned, scoreMax,
      },
      engineReachable: engineReachable as 0 | 1,
    }
    return new Response(renderPlatformMetrics(data), {
      headers: { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8', 'Cache-Control': 'no-store' },
    })
  } catch (e) {
    console.error('[api/soc/metrics]', e)
    return NextResponse.json({ error: 'metrics unavailable' }, { status: 500 })
  }
}
