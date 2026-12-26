import { NextRequest, NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import {
  buildShiftPool, DETECTION_RULES, runRule, FN_FAMILIES, familiesForBand,
  type NormalizedEvent,
} from '@/lib/soc/events/engine'
import { ESTATES } from '@/lib/soc/events/schema'
import { astSearch, decode, type DecodeKind } from '@/lib/soc/events/ast-search'
import {
  runCorrelation, computeRba, entityTimeline, evaluateSuppression, adversarySlipsThrough,
  type CorrelationRule, type SuppressionScope,
} from '@/lib/soc/events/correlation-rba'

export const dynamic = 'force-dynamic'

// ============================================================
// 50x-upgrade (Part 2.5/2.6) — the normalized-event SIEM surface.
// READ-ONLY: the shift event pool, detection rule board, source
// health, and FN/hunt findings — served to the SIEM Terminal,
// Threat Hunt and Detection Coverage views. Ground truth NEVER
// ships: rules/labels are neutral, FN findings describe the GAP
// (observable), not the answer.
// ============================================================

interface CacheRow { at: number; pool: ReturnType<typeof buildShiftPool>; ruleBoard: ReturnType<typeof ruleBoardOf> }
const g = globalThis as unknown as { __btdEventSurface?: CacheRow }
const TTL_MS = 60_000 // computed-on-read, memoized per minute

function ruleBoardOf(pool: ReturnType<typeof buildShiftPool>) {
  return DETECTION_RULES.map((r) => {
    const firings = runRule(r, pool.events)
    const matched = firings.reduce((s, f) => s + f.event_ids.length, 0)
    return {
      rule_id: r.rule_id, version: r.version, name: r.name, index: r.index,
      threshold: r.threshold, window_ms: r.window_ms, group_by: r.group_by,
      suppression_ms: r.suppression_ms, historical_fp_rate: r.historical_fp_rate,
      source_health: r.source_health, fn_only: r.fn_only ?? false,
      last_fired: firings.some((f) => f.fired) ? pool.events[pool.events.length - 1]?.event_ts ?? null : null,
      fires: firings.filter((f) => f.fired).length,
      huntFindings: firings.filter((f) => !f.fired).length,
      matched_events: matched,
    }
  })
}

/** Memoized pool accessor (60s TTL). */
function poolOf(now: number): ReturnType<typeof buildShiftPool> {
  if (g.__btdEventSurface && now - g.__btdEventSurface.at < TTL_MS) return g.__btdEventSurface.pool
  const pool = buildShiftPool(20261226, 400)
  g.__btdEventSurface = { at: now, pool, ruleBoard: ruleBoardOf(pool) }
  return pool
}

export async function GET(req: NextRequest) {
  const g2 = await guard(req, { route: 'events', auth: 'user' })
  if (!g2.ok) return g2.response!
  try {
    const url = new URL(req.url)
    const view = url.searchParams.get('view') ?? 'board'
    const now = Date.now()

    if (view === 'rules') {
      const row = g.__btdEventSurface && now - g.__btdEventSurface.at < TTL_MS
        ? g.__btdEventSurface
        : (() => {
            const pool = buildShiftPool(20261226, 400)
            const row: CacheRow = { at: now, pool, ruleBoard: ruleBoardOf(pool) }
            g.__btdEventSurface = row
            return row
          })()
      return NextResponse.json({ ok: true, rules: row.ruleBoard }, { headers: { 'Cache-Control': 'no-store' } })
    }

    if (view === 'health') {
      const pool = g.__btdEventSurface && now - g.__btdEventSurface.at < TTL_MS
        ? g.__btdEventSurface.pool
        : buildShiftPool(20261226, 400)
      return NextResponse.json({ ok: true, estate: pool.estate, sourceHealth: pool.sourceHealth }, { headers: { 'Cache-Control': 'no-store' } })
    }

    if (view === 'fn') {
      // FN findings: the observable GAPS a hunt surfaces (silent source,
      // degraded rule coverage), never the hidden verdict.
      const pool = g.__btdEventSurface && now - g.__btdEventSurface.at < TTL_MS
        ? g.__btdEventSurface.pool
        : buildShiftPool(20261226, 400)
      const findings = pool.families
        .filter((f) => FN_FAMILIES.has(f))
        .map((f) => ({ family: f, lane: 'hunt-only', note: 'telemetry gap observable in source health; not a triggered alert' }))
      return NextResponse.json({ ok: true, findings }, { headers: { 'Cache-Control': 'no-store' } })
    }

    if (view === 'search') {
      // Part 4A: the FULL AST engine over the normalized pool
      const q = (url.searchParams.get('q') ?? '').slice(0, 500)
      const r = astSearch(q, poolOf(now).events)
      return NextResponse.json({ ok: r.ok, error: r.error, columns: r.columns, rows: r.rows, meta: r.meta }, { headers: { 'Cache-Control': 'no-store' } })
    }

    if (view === 'correlation') {
      const rules: CorrelationRule[] = [
        {
          id: 'CORR-001', name: 'Credential access then SaaS mail read',
          windowMs: 30 * 60_000, weight: 80,
          groupBy: (e) => e.user ?? '-',
          steps: [
            { index: 'endpoint', label: 'encoded command execution', predicate: (e) => !!e.cmd_line?.includes('-enc ') },
            { index: 'saas', label: 'bulk mail read', predicate: (e) => !!e.mail_oauth?.includes('bulk') },
          ],
        },
        {
          id: 'CORR-002', name: 'Reset then new MFA method from new address',
          windowMs: 60 * 60_000, weight: 75,
          groupBy: (e) => e.user ?? '-',
          steps: [
            { index: 'identity', label: 'credential reset', predicate: (e) => e.action === 'credential-reset' },
            { index: 'admin', label: 'MFA method added', predicate: (e) => e.action === 'mfa-method-change' },
          ],
        },
        {
          id: 'CORR-003', name: 'Service ticket harvest then encoded staging',
          windowMs: 15 * 60_000, weight: 85,
          groupBy: (e) => e.host ?? '-',
          steps: [
            { index: 'identity', label: 'RC4 TGS requests', predicate: (e) => e.action === 'kerberos-tgs' },
            { index: 'endpoint', label: 'encoded staging command', predicate: (e) => !!e.cmd_line?.includes('-enc ') },
          ],
        },
      ]
      const notables = runCorrelation(rules, poolOf(now).events)
      return NextResponse.json({ ok: true, notables }, { headers: { 'Cache-Control': 'no-store' } })
    }

    if (view === 'rba') {
      const scores = computeRba(poolOf(now).events)
      return NextResponse.json({ ok: true, scores }, { headers: { 'Cache-Control': 'no-store' } })
    }

    if (view === 'timeline') {
      const entity = (url.searchParams.get('entity') ?? '').slice(0, 120)
      if (!entity) return NextResponse.json({ ok: false, message: 'entity required' }, { status: 400 })
      const profile = entityTimeline(entity, poolOf(now).events)
      return NextResponse.json({ ok: true, profile }, { headers: { 'Cache-Control': 'no-store' } })
    }

    if (view === 'tuning') {
      // closed-loop tuning with the blind-spot trap
      const scope = {
        field: (url.searchParams.get('field') ?? 'process') as SuppressionScope['field'],
        value: (url.searchParams.get('value') ?? '').slice(0, 120),
        exact: url.searchParams.get('exact') === '1',
      }
      const outcome = evaluateSuppression(scope, poolOf(now).events)
      const slip = outcome.blindSpotOpened ? adversarySlipsThrough(scope, poolOf(now).events) : null
      return NextResponse.json({ ok: true, outcome, slip: slip?.slips ?? [] }, { headers: { 'Cache-Control': 'no-store' } })
    }

    if (view === 'decode') {
      const kind = (url.searchParams.get('kind') ?? 'base64') as DecodeKind
      const input = url.searchParams.get('input') ?? ''
      const r = decode(kind, input)
      return NextResponse.json({ ok: r.ok, output: r.output, note: r.note }, { headers: { 'Cache-Control': 'no-store' } })
    }

    // default 'board': the compact detection + source summary
    const pool = buildShiftPool(20261226, 400)
    return NextResponse.json({
      ok: true,
      estate: pool.estate,
      eventCount: pool.events.length,
      indices: [...new Set(pool.events.map((e) => e.index))],
      sourceHealth: pool.sourceHealth,
      rules: ruleBoardOf(pool).slice(0, 13),
      familiesPerBand: {
        L1: familiesForBand('L1').length,
        L2: familiesForBand('L2').length,
        L3: familiesForBand('L3').length,
      },
      estates: ESTATES.map((e) => e.key),
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('[api/soc/events GET]', e)
    return NextResponse.json({ ok: false, message: 'event surface unavailable' }, { status: 500 })
  }
}
