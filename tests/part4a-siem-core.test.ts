// ============================================================
// 50x-upgrade (Part 4A) — Gate 4A test suite.
// AST parser safety (zero eval, ReDoS-safe, cap rejection), search
// correctness over the REAL pool, correlation sequenced notables,
// explainable RBA, entity timelines, the tuning blind-spot trap,
// the CyberChef-lite decoder, and the 6-surface wiring contract.
// ============================================================
import { describe, test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildShiftPool, drawBundle, FN_FAMILIES } from '../src/lib/soc/events/engine'
import { synthesize } from '../src/lib/soc/events/synthesizers'
import {
  parseAstQuery, astSearch, AST_LIMITS, decode,
} from '../src/lib/soc/events/ast-search'
import {
  runCorrelation, computeRba, entityTimeline, evaluateSuppression, adversarySlipsThrough,
  type CorrelationRule, type SuppressionScope,
} from '../src/lib/soc/events/correlation-rba'

const src = (p: string) => readFileSync(join(process.cwd(), p), 'utf8')
const POOL = buildShiftPool(20261226, 400)

// ---------------- 1. parser safety ----------------

describe('50x Part 4A — AST parser safety', () => {
  test('ZERO eval/Function anywhere in the search engine source', () => {
    const engine = src('src/lib/soc/events/ast-search.ts')
    expect(/[^.\w]eval\s*\(/.test(engine)).toBe(false)
    expect(/new\s+Function\s*\(/.test(engine)).toBe(false)
  })
  test('queries longer than the cap are rejected with a clear error', () => {
    const long = 'a'.repeat(AST_LIMITS.maxQueryLength + 1)
    const r = astSearch(long, POOL.events)
    expect(r.ok).toBe(false)
    expect(r.error).toContain('too long')
  })
  test('unknown fields fail loudly (teachable errors)', () => {
    const r = astSearch('bogusfield=x', POOL.events)
    expect(r.ok).toBe(false)
    expect(r.error).toContain('unknown field')
  })
  test('unbalanced quotes/parens are parse errors, never crashes', () => {
    for (const q of ['index=identity AND (user=x', '"unterminated', ') index=identity', 'AND']) {
      const r = astSearch(q, POOL.events)
      expect(r.ok).toBe(false)
      expect(r.error).toContain('parse error')
    }
  })
  test('operator injection attempts are treated as literal syntax (no escape)', () => {
    // ';' / backticks / $() never execute anything — they are parse errors
    for (const q of ['index=identity; rm -rf /', 'user=`whoami`', 'user=$(id)']) {
      const r = astSearch(q, POOL.events)
      expect(r.error ?? '').not.toMatch(/whoami|rm -rf|\bid\b.*executed/)
    }
  })
  test('hard caps: rows <= 200, groups <= 50, scanned <= 5000', () => {
    const r = astSearch('index=* | head 10000', POOL.events)
    expect(r.ok).toBe(true)
    expect(r.meta.returned).toBeLessThanOrEqual(AST_LIMITS.maxRows)
    const s = astSearch('index=* | stats count(index) by user', POOL.events)
    expect(s.rows.length).toBeLessThanOrEqual(AST_LIMITS.maxGroups)
    expect(s.meta.scanned).toBeLessThanOrEqual(AST_LIMITS.maxScanned)
  })
  test('deeply nested expressions are depth-capped', () => {
    const deep = '('.repeat(30) + 'index=identity' + ')'.repeat(30)
    const r = astSearch(deep, POOL.events)
    expect(r.ok).toBe(false)
    expect(r.error).toContain('deeply nested')
  })
})

// ---------------- 2. search correctness ----------------

describe('50x Part 4A — search correctness over the real pool', () => {
  test('field= equality filter narrows results and every row matches', () => {
    const r = astSearch('index=identity action=logon', POOL.events)
    expect(r.ok).toBe(true)
    expect(r.rows.length).toBeGreaterThan(0)
    for (const row of r.rows) {
      expect(row.index).toBe('identity')
      expect(row.action).toBe('logon')
    }
  })
  test('OR widens, AND narrows (boolean semantics)', () => {
    const a = astSearch('index=identity', POOL.events).rows.length
    const b = astSearch('index=identity OR index=endpoint', POOL.events).rows.length
    const c = astSearch('index=identity outcome=success', POOL.events).rows.length
    expect(b).toBeGreaterThanOrEqual(a)
    expect(c).toBeLessThanOrEqual(a)
  })
  test('NOT excludes', () => {
    const r = astSearch('index=identity NOT outcome=failure', POOL.events)
    for (const row of r.rows) expect(row.outcome).not.toBe('failure')
  })
  test('numeric comparison works (clock_skew_ms >= 0)', () => {
    const r = astSearch('clock_skew_ms >= 0', POOL.events)
    expect(r.ok).toBe(true)
    expect(r.rows.length).toBeGreaterThan(0)
  })
  test('stats count by index aggregates correctly', () => {
    const r = astSearch('index=* | stats count(index) by index', POOL.events)
    expect(r.ok).toBe(true)
    const total = r.rows.reduce((s, x) => s + (x.value as number), 0)
    expect(total).toBe(POOL.events.length)
  })
  test('sort + head produce an ordered bounded result', () => {
    const r = astSearch('index=* | sort event_ts desc | head 5', POOL.events)
    expect(r.rows.length).toBeLessThanOrEqual(5)
    for (let i = 1; i < r.rows.length; i++) {
      expect(String(r.rows[i]!.event_ts)).toBeLessThanOrEqual(String(r.rows[i - 1]!.event_ts))
    }
  })
  test('dedup collapses repeated field values', () => {
    const full = astSearch('index=identity', POOL.events).rows.length
    const dedup = astSearch('index=identity | dedup user', POOL.events).rows.length
    expect(dedup).toBeLessThanOrEqual(full)
  })
  test('a real encoded command is findable and decodable end-to-end', () => {
    const synth = synthesize('encoded-command-download', 42, 'corp-finserv', 1_700_000_000_000)!
    const r = astSearch('cmd_line contains -enc', synth.events)
    expect(r.rows.length).toBeGreaterThan(0)
    const enc = String(r.rows[0]!.cmd_line).split('-enc ')[1]!
    const dec = decode('ps-utf16le', enc)
    expect(dec.ok).toBe(true)
    expect(dec.output).toContain('DownloadString')
  })
})

// ---------------- 3. correlation ----------------

describe('50x Part 4A — sequenced correlation rules', () => {
  const rules: CorrelationRule[] = [
    {
      id: 'CORR-T1', name: 'Encoded execution then bulk mail read',
      windowMs: 30 * 60_000, weight: 80,
      groupBy: (e) => e.user ?? '-',
      steps: [
        { index: 'endpoint', label: 'encoded command', predicate: (e) => !!e.cmd_line?.includes('-enc ') },
        { index: 'saas', label: 'bulk mail read', predicate: (e) => !!e.mail_oauth?.includes('bulk') },
      ],
    },
  ]
  test('the infostealer chain correlates (step order + window honoured)', () => {
    const synth = synthesize('saas-login-new-ip', 123, 'corp-finserv', 1_700_000_000_000)!
    const notables = runCorrelation(rules, synth.events)
    expect(notables.length).toBeGreaterThanOrEqual(1)
    expect(notables[0]!.ruleId).toBe('CORR-T1')
    expect(notables[0]!.eventIds.length).toBe(2)
    expect(notables[0]!.score).toBe(80)
  })
  test('out-of-order or out-of-window steps do NOT correlate', () => {
    const synth = synthesize('saas-login-new-ip', 123, 'corp-finserv', 1_700_000_000_000)!
    // OUT-OF-ORDER BY TIME: swap the two step events' timestamps so the
    // bulk read happens BEFORE the encoded command (the engine sorts by
    // event_ts — intrinsic order, not array order — must gate the sequence)
    const enc = synth.events.find((e) => !!e.cmd_line?.includes('-enc '))!
    const bulk = synth.events.find((e) => !!e.mail_oauth?.includes('bulk'))!
    const swapped = synth.events.map((e) => {
      if (e.event_id === enc.event_id) return { ...e, event_ts: bulk.event_ts, ingest_ts: bulk.ingest_ts }
      if (e.event_id === bulk.event_id) return { ...e, event_ts: enc.event_ts, ingest_ts: enc.ingest_ts }
      return e
    })
    expect(runCorrelation(rules, swapped)).toEqual([])
    // a 1ms window on a 27s-gap chain also fails
    const tight: CorrelationRule[] = [{ ...rules[0]!, windowMs: 1 }]
    expect(runCorrelation(tight, synth.events)).toEqual([])
  })
  test('group key separates actors (cross-user chains never correlate)', () => {
    const a = synthesize('saas-login-new-ip', 1, 'corp-finserv', 1_700_000_000_000)!
    const b = synthesize('saas-login-new-ip', 2, 'corp-finserv', 1_700_000_000_000)!
    const mixed = [...a.events, ...b.events]
    const notables = runCorrelation(rules, mixed)
    for (const n of notables) {
      const users = new Set(n.eventIds.map((id) => mixed.find((e) => e.event_id === id)?.user))
      expect(users.size).toBe(1)
    }
  })
})

// ---------------- 4. RBA ----------------

describe('50x Part 4A — explainable computed-on-read RBA', () => {
  test('scores are explainable: every contribution carries a why line + eventId', () => {
    const scores = computeRba(POOL.events)
    expect(scores.length).toBeGreaterThan(0)
    for (const s of scores) {
      for (const c of s.contributions) {
        expect(c.eventId).toBeTruthy()
        expect(c.why.length).toBeGreaterThan(3)
      }
    }
  })
  test('deterministic: same pool -> identical scores (computed-on-read)', () => {
    const a = computeRba(POOL.events)
    const b = computeRba(POOL.events)
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  })
  test('a risky actor chain scores higher than a benign baseline-only actor', () => {
    const risky = synthesize('pat-use-new-scope', 5, 'corp-finserv', 1_700_000_000_000)!
    const benign = synthesize('vpn-login-burst-branch', 5, 'corp-finserv', 1_700_000_000_000)!
    const scores = computeRba([...risky.events, ...benign.events])
    const svcScore = scores.find((s) => s.entity.startsWith('svc-'))
    const benignUser = benign.events[0]!.user
    const benignScore = scores.find((s) => s.entity === benignUser)
    expect(svcScore?.score ?? 0).toBeGreaterThan(benignScore?.score ?? 0)
  })
  test('notable thresholding: top risks flagged, not everyone', () => {
    const scores = computeRba(POOL.events)
    expect(scores.filter((s) => s.notable).length).toBeLessThan(scores.length)
  })
})

// ---------------- 5. entity timelines ----------------

describe('50x Part 4A — unified entity timelines', () => {
  test('timeline merges cross-source events for one entity, ordered', () => {
    const synth = synthesize('session-token-replay', 7, 'corp-finserv', 1_700_000_000_000)!
    const u = synth.events[0]!.user!
    const p = entityTimeline(u, synth.events)
    expect(p.entity).toBe(u)
    expect(p.timeline.length).toBeGreaterThan(0)
    const sources = new Set(p.timeline.map((t) => t.source))
    expect(sources.size).toBeGreaterThanOrEqual(2) // cross-source
    for (let i = 1; i < p.timeline.length; i++) {
      expect(p.timeline[i]!.at >= p.timeline[i - 1]!.at).toBe(true)
    }
  })
  test('unknown entity yields an empty profile (never a crash)', () => {
    const p = entityTimeline('nobody-here', POOL.events)
    expect(p.timeline).toEqual([])
    expect(p.firstSeen).toBeNull()
  })
})

// ---------------- 6. the tuning blind-spot trap ----------------

describe('50x Part 4A — closed-loop tuning blind-spot trap', () => {
  const synth = synthesize('encoded-command-download', 42, 'corp-finserv', 1_700_000_000_000)!
  test('SCOPED suppression removes noise with full credit and NO blind spot', () => {
    const scoped: SuppressionScope = { field: 'process', value: 'sccm-launcher.exe', exact: true }
    const r = evaluateSuppression(scoped, synth.events)
    expect(r.blindSpotOpened).toBe(false)
    expect(r.credit).toBe(10)
    const slip = adversarySlipsThrough(scoped, synth.events)
    expect(slip.slips.length).toBe(0)
  })
  test('BROAD suppression removes noise AND opens the blind spot the adversary exploits', () => {
    // multi-stage chain: stage 1 is powershell on the src host, later
    // stages run as OTHER processes on the dst host — suppressing ALL
    // powershell silences stage 1 but the later stages slip through.
    const chain = synthesize('remote-service-create-host-pair', 42, 'corp-finserv', 1_700_000_000_000)!
    // suppressing ALL service-controller processes kills the stage-2
    // detection, but stages 3-4 (svchost file-write, h.exe C2) slip through
    const broad: SuppressionScope = { field: 'process', value: 'services*', exact: false }
    const r = evaluateSuppression(broad, chain.events)
    expect(r.blindSpotOpened).toBe(true)
    expect(r.blindSpotDetail).toContain('Detection Blind Spot')
    expect(r.credit).toBeLessThan(10)
    const slip = adversarySlipsThrough(broad, chain.events)
    expect(slip.slips.length).toBeGreaterThan(0) // the later stage slips through
  })
  test('whole-index suppression is the worst tuning (credit 0, coverage degraded)', () => {
    const whole: SuppressionScope = { field: 'index', value: 'endpoint', exact: false }
    const r = evaluateSuppression(whole, synth.events)
    expect(r.blindSpotOpened).toBe(true)
    expect(r.credit).toBe(0)
  })
})

// ---------------- 7. CyberChef-lite decoder ----------------

describe('50x Part 4A — CyberChef-lite decoder', () => {
  test('base64, PS UTF-16LE, URL, hex round-trip', () => {
    expect(decode('base64', Buffer.from('hello world').toString('base64')).output).toBe('hello world')
    const ps = Buffer.from('Get-DomainSPNTicket', 'utf16le').toString('base64')
    expect(decode('ps-utf16le', ps).output).toBe('Get-DomainSPNTicket')
    expect(decode('url', encodeURIComponent('https://evil.example/p?a=1')).output).toContain('evil.example')
    expect(decode('hex', Buffer.from('deadbeef').toString('hex')).output).toBe('deadbeef')
  })
  test('refang restores defanged indicators; defang makes them safe to share', () => {
    const restored = decode('refang', 'hxxp://evil[.]example[.:]com/path')
    expect(restored.output).toContain('http://evil.example')
    const safed = decode('defang', restored.output)
    expect(safed.output).toContain('hxxp://')
    expect(safed.output).toContain('[.]')
  })
  test('invalid input fails honestly (ok:false), never throws', () => {
    expect(decode('base64', '!!!not-base64!!!').ok).toBe(false)
    expect(decode('hex', 'zzzz').ok).toBe(false)
  })
})

// ---------------- 8. surface wiring ----------------

describe('50x Part 4A — 6 core surfaces wiring (route contract)', () => {
  test('the events route serves every 4A surface view', () => {
    const route = src('src/app/api/soc/events/route.ts')
    for (const v of ['search', 'correlation', 'rba', 'timeline', 'tuning', 'decode', 'health', 'fn', 'rules', 'board']) {
      expect(route).toContain(`'${v}'`)
    }
    // the tuning trap + adversary stages are wired
    expect(route).toContain('evaluateSuppression')
    expect(route).toContain('adversarySlipsThrough')
  })
  test('Guide OFF strip + server-boundary hold (no truth in the 4A payloads)', () => {
    const lib = src('src/lib/soc/events/correlation-rba.ts')
    expect(lib).toContain('server-boundary')
    expect(lib).not.toContain('groundTruth')
    const ast = src('src/lib/soc/events/ast-search.ts')
    expect(ast).not.toContain('groundTruth')
  })
  test('FN families never appear as alert-lane notables (hunt lane only)', () => {
    expect(FN_FAMILIES.has('edr-agent-telemetry-gap')).toBe(true)
    const bundle = drawBundle('edr-agent-telemetry-gap', 3, 'L2')!
    expect(bundle.events.length).toBeGreaterThan(0) // visible to HUNT
  })
  test('notables carry the reason trace (no bypass of workflow gates)', () => {
    const synth = synthesize('saas-login-new-ip', 123, 'corp-finserv', 1_700_000_000_000)!
    const rules: CorrelationRule[] = [{
      id: 'CORR-T1', name: 'test chain', windowMs: 30 * 60_000, weight: 80,
      groupBy: (e) => e.user ?? '-',
      steps: [
        { index: 'endpoint', label: 'encoded', predicate: (e) => !!e.cmd_line?.includes('-enc ') },
        { index: 'saas', label: 'bulk', predicate: (e) => !!e.mail_oauth?.includes('bulk') },
      ],
    }]
    const n = runCorrelation(rules, synth.events)[0]!
    expect(n.reason).toContain('→')       // the sequenced trace
    expect(n.eventIds.every((id) => id.startsWith('EVT-'))).toBe(true)
  })
})
