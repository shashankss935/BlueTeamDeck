// v202 — Sigma rule console API.
//
// POST /api/soc/sigma  { yaml }
//   compile a Sigma rule and fire it against the LIVE alert window:
//   { ok, fired: [{alert: <public fields>, why}], silentCount, condError? }
//   parse failures return 400 { ok: false, errors } — readable, like the Lab.
//
// GET /api/soc/sigma
//   the ATT&CK coverage join. The stock matrix (IOA rules + template
//   catalog) needs no request state; the client layers its OWN saved
//   Sigma rule tags on top locally for the personalized view.
//
// Guarded from birth: 64 KiB body cap + per-IP throttle (request-guard),
// the framework v199 built for exactly this class of route.
import { NextRequest, NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import { getAlertPool } from '@/lib/soc/sigma-pool'
import { parseSigmaYaml } from '@/lib/soc/sigma-rule'
import { runSigmaRule, sigmaCoverage, type SigmaEventSource } from '@/lib/soc/sigma-ops'

export const dynamic = 'force-dynamic'

/** the alert fields a client may see in a fired row (no grading truth,
 *  no evidence blob — the same diet /api/soc/state ships). */
function publicOf(a: SigmaEventSource) {
  return {
    id: a.id, title: a.title, type: a.type, source: a.source, severity: a.severity,
    srcIP: a.srcIP, dstIP: a.dstIP, dstPort: a.dstPort ?? null, protocol: a.protocol,
    hostname: a.hostname, username: a.username,
    category: a.category, riskScore: a.riskScore,
    rawLog: typeof a.rawLog === 'string' ? a.rawLog.slice(0, 240) : '',
    mitreId: a.mitreId, mitreName: a.mitreName, createdAt: a.createdAt,
  }
}

export async function POST(req: NextRequest) {
  const g = await guard(req, {
    route: 'sigma',
    limit: 20, windowMs: 60_000, maxBodyBytes: 64 * 1024,
    fields: { yaml: { kind: 'string', max: 32_768 } },
  })
  if (!g.ok) return g.response ?? new Response('guard rejected', { status: 400 })

  const yaml = (g.body?.yaml as string | undefined) ?? ''
  const parsed = parseSigmaYaml(yaml)
  if (!parsed.ok || !parsed.rule) {
    return NextResponse.json({ ok: false, errors: parsed.errors }, { status: 400 })
  }

  const pool = await getAlertPool()
  const run = runSigmaRule(parsed.rule, pool)
  return NextResponse.json({
    ok: true,
    rule: { title: parsed.rule.title, level: parsed.rule.level ?? 'unspecified' },
    fired: run.fired.slice(0, 50).map((h) => ({ alert: publicOf(h.alert), why: h.why })),
    firedCount: run.fired.length,
    truncated: run.fired.length > 50,
    silentCount: run.silent.length,
    condError: run.condError,
    evaluatedAt: run.evaluatedAt,
  })
}

export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'sigma' })
  if (!g.ok) return g.response!
  // Stock matrix: IOA_RULES + template catalog against ATTACK_TECHNIQUES.
  // The analyst's own saved Sigma rules live in localStorage; the client
  // overlays them on this matrix locally (the server stays stateless —
  // v199's no-session philosophy).
  const coverage = sigmaCoverage([])
  return NextResponse.json({
    ok: true,
    coverage: {
      techniques: coverage.techniques.map((t) => ({ id: t.id, name: t.name, tactic: t.tactic, ioa: t.ioa, sigma: t.sigma, catalog: t.catalog, gap: t.gap })),
      totalTechniques: coverage.totalTechniques,
      coveredCount: coverage.coveredCount,
      gapCount: coverage.gapCount,
    },
  })
}

// v215 (A6, Batch 1 exception): the coverage overlay moved SERVER-side.
// The client used to import sigmaCoverage directly, which transitively
// bundled the whole ALERT_TEMPLATES catalogue (ground truths included)
// into client JS. The console now PUTs its saved-rule tags here (POST
// runs rules) and renders the returned matrix — nothing from the
// catalogue reaches the browser.
export async function PUT(req: NextRequest) {
  // v50x P0 fix: this handler used to read req.json() directly with NO
  // guard — no throttle, no body cap, no session wall (while POST/GET
  // were fully guarded). Same route, same protections: throttle 30/min,
  // 64 KiB cap, JSON-object shape, session wall (auth 'user' default).
  const g = await guard(req, {
    route: 'sigma',
    limit: 30, windowMs: 60_000, maxBodyBytes: 64 * 1024,
  })
  if (!g.ok) return g.response ?? new Response('guard rejected', { status: 400 })
  try {
    const body = (g.body ?? {}) as { rules?: Array<{ title?: string; tags?: string[] }> }
    const rawRules = Array.isArray(body.rules) ? body.rules : []
    const rules = rawRules
      .slice(0, 100)
      .filter((r): r is { title?: string; tags?: string[] } => !!r && typeof r === 'object')
      .map((r) => ({ title: String(r.title ?? 'saved rule').slice(0, 120), tags: Array.isArray(r.tags) ? r.tags.filter((t) => typeof t === 'string').slice(0, 40) : [] }))
    const coverage = sigmaCoverage(rules)
    return NextResponse.json({
      ok: true,
      coverage: {
        techniques: coverage.techniques.map((t) => ({ id: t.id, name: t.name, tactic: t.tactic, ioa: t.ioa, sigma: t.sigma, catalog: t.catalog, gap: t.gap })),
        totalTechniques: coverage.totalTechniques,
        coveredCount: coverage.coveredCount,
        gapCount: coverage.gapCount,
      },
    })
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
