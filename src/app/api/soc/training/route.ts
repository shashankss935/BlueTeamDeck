import { NextRequest, NextResponse } from 'next/server'
import type { TrainingSelection, AnalystLevel, LearningMode, ScenarioLength } from '@/lib/soc/training/types'
import { scenarioCatalogSummaryWire } from '@/lib/soc/training/catalog-summary'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// ============================================================
// v214 — Training Lab cold-start diet + honest service contract.
//
// What changed and why (owner symptom: "The training service did not
// answer… retry fails identically", mobile, 2026-12-22):
//
//   1. PROBE — the old ?view=state answered bare `null` when no
//      scenario was active; the client treated that 200-null as a
//      dead service and showed the "cold start" warning forever.
//      Contract now: every 200 is an OBJECT — { active: null,
//      report: null } means "healthy, nothing running".
//   2. PING — ?view=ping answers { ok, ts } and imports NOTHING
//      heavy (no engine, no Prisma, no db-ensure, no catalogue);
//      cold or warm it is milliseconds. The Lab probe uses it.
//   3. CATALOG — the 0.61 MB full-spec bank is gone from the wire:
//      ?view=catalog now serves the DB-free summary row
//      (key/kind/title/levels/severity/categories) from a module
//      whose import chain is prisma-free, with CDN + browser
//      caching (deploy-immutable). Scenario detail still ships on
//      `start`, which returns the instance + decision DTOs.
//   4. DIET — the engine (Prisma → db-ensure) loads ONLY for the
//      views/actions that need it, so a cold ping/catalog/state
//      probe pays neither the seed DB nor the schema guard until a
//      real action runs. next.config.ts no longer traces the 2.86 MB
//      SQLite seed into /api bundles at all (Postgres production
//      never uses it).
//   5. INSTRUMENTATION — every request logs view/action, status,
//      duration, payload bytes and a cold/warm flag, so a slow hit
//      is diagnosable from the runtime log instead of guessed at.
// ============================================================

type Body =
  | { type: 'start'; selection: TrainingSelection }
  | { type: 'start-alert'; alertId: string; level: AnalystLevel; mode?: LearningMode; difficulty?: TrainingSelection['difficulty']; length?: ScenarioLength }
  | { type: 'decide'; decisionId: string; answer: unknown }
  | { type: 'hint'; decisionId: string }
  | { type: 'complete' }
  | { type: 'abandon' }

/** first request this lambda instance ever served → cold=true in the log */
let coldInstance = true

function logHit(kind: string, status: number, t0: number, bytes?: number) {
  const cold = coldInstance
  coldInstance = false
  const ms = Date.now() - t0
  console.log(`[training] ${kind} status=${status} ms=${ms}${bytes != null ? ` bytes=${bytes}` : ''} cold=${cold}`)
}

/** the engine is heavy (Prisma + store + db-ensure on init) — load it
 *  only inside the views/actions that actually need it */
async function engine() {
  return await import('@/lib/soc/training/engine')
}

/** Bundle every redacted alert in the scenario queue on the same response
 *  so the client renders evidence immediately (0ms) and avoids cross-lambda
 *  404s when a serverless instance does not share in-memory store().alerts. */
async function hydrateQueueAlerts(instance: { primaryAlertId?: string; queue?: Array<{ alertId: string }> } | null | undefined) {
  if (!instance) return {}
  const { getAlertRaw, redactAlert } = await import('@/lib/soc/store')
  const ids = new Set<string>()
  if (instance.primaryAlertId) ids.add(instance.primaryAlertId)
  for (const q of instance.queue ?? []) if (q.alertId) ids.add(q.alertId)
  const out: Record<string, ReturnType<typeof redactAlert>> = {}
  for (const id of ids) {
    const raw = getAlertRaw(id)
    if (raw) out[id] = redactAlert(raw)
  }
  return out
}

// GET ?view=ping|state|catalog|history|profile|readiness|recommend
export async function GET(req: NextRequest) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'training', auth: 'user' })
  if (!g.ok) return g.response!

  const t0 = Date.now()
  const view = req.nextUrl.searchParams.get('view') ?? 'state'
  try {
    switch (view) {
      case 'ping': {
        // the liveness probe: nothing but the clock
        const res = NextResponse.json({ ok: true, ts: Date.now() })
        logHit('GET ping', 200, t0)
        return res
      }
      case 'catalog': {
        // deploy-immutable summary — CDN + browser cache repeat loads.
        // Positional wire rows keep the 626-entry bank at ~73 KB raw
        // (~20 KB gzipped) — schema pinned in catalog-summary.ts + tests.
        const catalog = scenarioCatalogSummaryWire()
        const body = JSON.stringify({ catalog })
        const res = new NextResponse(body, {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'cache-control': 'public, s-maxage=3600, stale-while-revalidate=86400',
          },
        })
        logHit('GET catalog', 200, t0, body.length)
        return res
      }
      case 'state': {
        const { getScenarioState } = await engine()
        const st = getScenarioState(g.actor!.id)
        const alerts = await hydrateQueueAlerts(st?.instance ?? null)
        // OBJECT contract: healthy + nothing running is { active: null,
        // report: null } — never bare null (the old shape read as
        // "service dead" on the client)
        const res = NextResponse.json({ active: st?.instance ?? null, report: st?.report ?? null, alerts })
        logHit('GET state', 200, t0)
        return res
      }
      case 'history': {
        const { history } = await engine()
        const res = NextResponse.json({ history: await history(20, g.actor!.id) })
        logHit('GET history', 200, t0)
        return res
      }
      case 'profile': {
        const { skillProfile } = await engine()
        const res = NextResponse.json(await skillProfile(g.actor!.id))
        logHit('GET profile', 200, t0)
        return res
      }
      case 'readiness': {
        const { readiness } = await engine()
        const res = NextResponse.json({ readiness: await readiness(g.actor!.id) })
        logHit('GET readiness', 200, t0)
        return res
      }
      case 'recommend': {
        const { recommendNext } = await engine()
        const res = NextResponse.json({ recommendations: await recommendNext(undefined, undefined, g.actor!.id) })
        logHit('GET recommend', 200, t0)
        return res
      }
      default: {
        const res = NextResponse.json({ error: 'unknown view' }, { status: 400 })
        logHit(`GET ${view}`, 400, t0)
        return res
      }
    }
  } catch (e) {
    console.error('[api/soc/training GET]', e)
    logHit(`GET ${view}`, 500, t0)
    return NextResponse.json({ error: 'training data unavailable' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const t0 = Date.now()
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'training-post' })
  if (!g.ok) return g.response!
  let body: Body
  try {
    body = g.body as Body
  } catch {
    logHit('POST invalid-json', 400, t0)
    return NextResponse.json({ ok: false, message: 'invalid JSON' }, { status: 400 })
  }
  const userId = g.actor!.id
  try {
    switch (body.type) {
      case 'start': {
        if (!body.selection?.level || !body.selection?.mode) {
          logHit('POST start', 400, t0)
          return NextResponse.json({ ok: false, message: 'level and mode are required' }, { status: 400 })
        }
        const { startScenario } = await engine()
        const r = startScenario(body.selection, userId)
        const alerts = await hydrateQueueAlerts(r.instance)
        const res = NextResponse.json({ ok: true, instance: r.instance, decisions: r.decisions, alerts })
        logHit('POST start', 200, t0)
        return res
      }
      case 'start-alert': {
        const { startFromAlert } = await engine()
        const r = startFromAlert(
          body.alertId,
          body.level ?? 'L1',
          body.mode ?? 'guided',
          body.difficulty, // undefined → per-tier default (L1 standard / L2 intermediate / L3 advanced)
          body.length ?? 'standard',
          userId,
        )
        const alerts = await hydrateQueueAlerts(r.instance)
        const res = NextResponse.json({ ok: true, instance: r.instance, decisions: r.decisions, alerts })
        logHit('POST start-alert', 200, t0)
        return res
      }
      case 'decide': {
        const { decide, getScenarioState } = await engine()
        const r = decide(body.decisionId, body.answer, userId)
        const state = getScenarioState(userId)
        const allAnswered = state?.instance.decisions.every((d) => d.answered) ?? false
        const res = NextResponse.json({ ...r, allAnswered })
        logHit('POST decide', 200, t0)
        return res
      }
      case 'hint': {
        const { requestHint } = await engine()
        const res = NextResponse.json(requestHint(body.decisionId, userId))
        logHit('POST hint', 200, t0)
        return res
      }
      case 'complete': {
        const { completeScenario } = await engine()
        const res = NextResponse.json(await completeScenario(userId))
        logHit('POST complete', 200, t0)
        return res
      }
      case 'abandon': {
        const { abandonScenario } = await engine()
        const res = NextResponse.json(abandonScenario(userId))
        logHit('POST abandon', 200, t0)
        return res
      }
      default: {
        const res = NextResponse.json({ ok: false, message: 'unknown action' }, { status: 400 })
        logHit(`POST ${String((body as { type?: unknown }).type)}`, 400, t0)
        return res
      }
    }
  } catch (e) {
    console.error('[api/soc/training POST]', e)
    const msg = e instanceof Error ? e.message : 'action failed'
    logHit(`POST ${String((body as { type?: unknown }).type)}`, 500, t0)
    return NextResponse.json({ ok: false, message: msg }, { status: 500 })
  }
}
