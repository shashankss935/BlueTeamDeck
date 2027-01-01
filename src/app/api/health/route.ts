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
// enabled). AUDIT 2027-01-02: the public payload is trimmed to
// status/engine/mode/db/checkedAt — uptime, db latency and feed
// telemetry are internal detail an unauthenticated monitor does
// not need. `mode` stays: the signed-in client probes it to tell
// an engineless serverless host from a down companion engine.
import { NextResponse } from 'next/server'
import { feedStatus } from '@/lib/soc/serverless-feed'
import { guard } from '@/lib/soc/request-guard'
import { db } from '@/lib/db'

/** DB leg — one cheap round-trip proving Prisma connectivity. */
async function dbLeg(): Promise<'up' | 'down'> {
  try {
    await db.$queryRaw`SELECT 1`
    return 'up'
  } catch {
    return 'down'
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
    return NextResponse.json({
      status: 'ok',
      engine,
      mode: 'companion',
      db: await dbLeg(),
      checkedAt: new Date(now).toISOString(),
    }, { headers: SECURITY_HEADERS })
  }

  // serverless host: the deterministic auto feed IS the detection engine.
  // feedStatus() reports active whenever the feed is enabled on this
  // host (VERCEL without SOC_ENGINE_URL); the queue materializes on the
  // first state/stream request and re-derives deterministically per
  // wall-clock slot on every isolate.
  const feed = feedStatus()
  return NextResponse.json({
    status: 'ok',
    engine: feed?.active ? 'up' : 'down',
    mode: 'serverless-auto-feed',
    db: await dbLeg(),
    checkedAt: new Date(now).toISOString(),
  }, { headers: SECURITY_HEADERS })
}
