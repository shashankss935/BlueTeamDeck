// v147c (audit P0-3) → v211: health check for supervision/monitors.
// 200 + JSON when the app answers; the engine leg is best-effort and
// never fails the overall 200 — the WEB server being alive is what a
// 502 watchdog needs to know.
//
// v211 ENGINE HONESTY: on serverless hosts the companion engine cannot
// exist (nothing listens on loopback inside a Vercel function), so the
// old loopback probe reported engine:"down" on every healthy
// deployment — reading exactly like "the core SOC engine is broken"
// while the deterministic auto feed was generating the queue the whole
// time. The engine leg now reports what is ACTUALLY running: a
// companion engine when SOC_ENGINE_URL is set, otherwise the
// platform's serverless auto feed (engine:"up" while the feed is
// enabled, with mode + telemetry attached for monitors).
import { NextResponse } from 'next/server'
import { feedStatus } from '@/lib/soc/serverless-feed'
import { netFeedActive } from '@/lib/soc/serverless-net-feed'
import { guard } from '@/lib/soc/request-guard'
import { db } from '@/lib/db'

/** 50x Part 4C.3: the DB leg — one cheap round-trip proving Prisma
 *  connectivity; the pool config stays name-only (never a credential). */
async function dbLeg(): Promise<{ db: 'up' | 'down'; latencyMs: number }> {
  const t0 = Date.now()
  try {
    await db.$queryRaw`SELECT 1`
    return { db: 'up', latencyMs: Date.now() - t0 }
  } catch {
    return { db: 'down', latencyMs: Date.now() - t0 }
  }
}

/** The 50x Part 4C security-header set — applied to EVERY response from
 *  this route and asserted by the CI matrix. */
const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()',
}

export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'health', auth: 'public' })
  if (!g.ok) return g.response!

  const now = Date.now()

  const SOC_ENGINE_URL = process.env.SOC_ENGINE_URL
  if (SOC_ENGINE_URL) {
    // companion-engine host: probe it as before
    let engine: 'up' | 'down' = 'down'
    try {
      const r = await fetch(SOC_ENGINE_URL, { signal: AbortSignal.timeout(1500) })
      engine = r.ok || r.status < 500 ? 'up' : 'down'
    } catch { engine = 'down' }
    const dbState = await dbLeg()
    return NextResponse.json({
      status: 'ok',
      uptimeSec: Math.round(process.uptime()),
      engine,
      mode: 'companion',
      db: dbState.db,
      dbLatencyMs: dbState.latencyMs,
      checkedAt: new Date(now).toISOString(),
    }, { headers: SECURITY_HEADERS })
  }

  // serverless host: the deterministic auto feed IS the detection engine.
  // feedStatus() reports active whenever the feed is enabled on this
  // host (VERCEL without SOC_ENGINE_URL); the queue materializes on the
  // first state/stream request and re-derives deterministically per
  // wall-clock slot on every isolate.
  const feed = feedStatus()
  const dbState = await dbLeg()
  return NextResponse.json({
    status: 'ok',
    uptimeSec: Math.round(process.uptime()),
    engine: feed?.active ? 'up' : 'down',
    mode: 'serverless-auto-feed',
    db: dbState.db,
    dbLatencyMs: dbState.latencyMs,
    feed: feed ? { active: feed.active, generated: feed.generated, intensity: feed.intensity } : null,
    netFeed: netFeedActive(),
    checkedAt: new Date(now).toISOString(),
  }, { headers: SECURITY_HEADERS })
}
