// ============================================================
// v64-A — KQL/SPL subset over the investigation world: tests.
// Bounded behavior, exact semantics, and the no-leak guarantee.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { parseKql, runKql, kqlTouchesGradingField, KQL_MAX_QUERY } from '../src/lib/soc/investigation/kql'
import { deriveWorld } from '../src/lib/soc/investigation'
import type { SimWorldEvent } from '../src/lib/soc/investigation'

const WORLD: SimWorldEvent[] = [
  { key: 'e1', tsOffsetSec: 10, source: 'edr', host: 'ws-a', user: 'jdoe', ip: '10.0.0.1', fields: { proc: 'powershell.exe', action: 'run' } },
  { key: 'e2', tsOffsetSec: 20, source: 'edr', host: 'ws-a', user: 'jdoe', ip: '10.0.0.1', fields: { proc: 'cmd.exe', action: 'run' } },
  { key: 'e3', tsOffsetSec: 30, source: 'proxy', host: 'ws-b', user: 'asmith', ip: '10.0.0.2', fields: { action: 'denied', url: 'evil.example' } },
  { key: 'e4', tsOffsetSec: 40, source: 'proxy', host: 'ws-b', user: 'asmith', ip: '10.0.0.2', fields: { action: 'allowed', url: 'docs.example' } },
  { key: 'e5', tsOffsetSec: 50, source: 'iam', host: 'dc-1', user: 'jdoe', ip: '10.0.0.9', fields: { event: 'signin', result: 'success' } },
]

describe('v64-A: kql parsing', () => {
  test('simple filters', () => {
    const q = parseKql('source=edr host=ws-a')
    expect('error' in q).toBe(false) // success shape carries no error
    if ('filters' in q) {
      expect(q.filters.map((f) => f.field)).toEqual(['source', 'host'])
      expect(q.filters[1]!.value).toBe('ws-a')
    }
  })

  test('quoted values parse as exact-match', () => {
    const q = parseKql('host="ws-a"')
    expect('filters' in q).toBe(true)
    if ('filters' in q) expect(q.filters[0]!.quoted).toBe(true)
  })

  test('pipeline stages parse', () => {
    const q = parseKql('source=proxy | where action=denied | sort -ts | head 5')
    expect('where' in q && q.where.length).toBe(1)
    if ('where' in q && 'sortBy' in q && 'head' in q) {
      expect(q.where[0]!.field).toBe('action')
      expect(q.sortBy).toEqual({ field: 'ts', dir: 'desc' })
      expect(q.head).toBe(5)
    }
  })

  test('stats count/dc with by and as', () => {
    const q = parseKql('source=edr | stats count by user as events')
    if ('stats' in q && q.stats) {
      expect(q.stats.op).toBe('count')
      expect(q.stats.by).toBe('user')
      expect(q.stats.as).toBe('events')
    } else throw new Error('stats missing')
    const q2 = parseKql('| stats dc')
    if ('stats' in q2 && q2.stats) expect(q2.stats.op).toBe('dc')
    else throw new Error('stats missing')
  })

  test('descriptive errors with positions', () => {
    expect(parseKql('')).toMatchObject({ ok: false, error: 'empty query' })
    expect(parseKql('host=')).toMatchObject({ ok: false })
    expect(parseKql('"unterminated')).toMatchObject({ ok: false })
    expect(parseKql('source=edr | frobnicate')).toMatchObject({ ok: false, error: expect.stringContaining('frobnicate') })
    expect(parseKql('source=edr | head 99999')).toMatchObject({ ok: false })
    expect(parseKql('a'.repeat(KQL_MAX_QUERY + 1))).toMatchObject({ ok: false, error: expect.stringContaining('too long') })
    // stats without an op
    expect(parseKql('source=edr | stats')).toMatchObject({ ok: false, error: expect.stringContaining('count or dc') })
    // stats twice
    expect(parseKql('| stats count | stats count')).toMatchObject({ ok: false, error: expect.stringContaining('only once') })
  })
})

describe('v64-A: kql execution semantics', () => {
  test('bare-token filters are substring, quoted are exact', () => {
    const sub = runKql('host=ws-', WORLD)
    expect(sub.ok).toBe(true)
    if (sub.ok) expect(sub.total).toBe(4) // substring: ws-a x2 + ws-b x2 both match 'ws-'
    const exact = runKql('host="ws-a"', WORLD)
    if (exact.ok) expect(exact.total).toBe(2)
    const noMatch = runKql('host="ws-"', WORLD)
    if (noMatch.ok) expect(noMatch.total).toBe(0)
  })

  test('field filters include envelope + fields payload', () => {
    const r = runKql('source=proxy action=denied', WORLD)
    if (r.ok) {
      expect(r.total).toBe(1)
      expect(r.rows[0]!.url).toBe('evil.example')
    }
    const r2 = runKql('user=jdoe', WORLD)
    if (r2.ok) expect(r2.total).toBe(3)
  })

  test('where + sort + head compose', () => {
    const r = runKql('source=proxy | where action=denied | sort -ts | head 1', WORLD)
    if (r.ok) {
      expect(r.total).toBe(1)
      expect(r.rows[0]!.action).toBe('denied')
    }
    const r2 = runKql('user=jdoe | sort -ts | head 2', WORLD)
    if (r2.ok) {
      expect(r2.rows.length).toBe(2)
      expect(Number(r2.rows[0]!.ts)).toBe(50) // newest first
      expect(Number(r2.rows[1]!.ts)).toBe(20)
    }
  })

  test('stats count by groups correctly', () => {
    const r = runKql('source=edr | stats count by user', WORLD)
    if (r.ok && r.statsGroups) {
      expect(r.statsGroups.length).toBe(1)
      expect(r.statsGroups[0]!.user).toBe('jdoe')
      expect(r.statsGroups[0]!.count).toBe(2)
    } else throw new Error('expected stats result')
    const r2 = runKql('| stats count by source', WORLD)
    if (r2.ok && r2.statsGroups) {
      const bySrc = Object.fromEntries(r2.statsGroups.map((g) => [g.source, g.count]))
      expect(bySrc.edr).toBe(2)
      expect(bySrc.proxy).toBe(2)
      expect(bySrc.iam).toBe(1)
    } else throw new Error('expected stats result')
  })

  test('stats dc counts distinct full rows', () => {
    const r = runKql('user=jdoe | stats dc', WORLD)
    if (r.ok && r.statsGroups) {
      // 3 distinct events for jdoe (all differ)
      expect(r.statsGroups[0]!.dc).toBe(3)
    } else throw new Error('expected stats result')
  })

  test('bounds: head caps rows, groups capped', () => {
    const big: SimWorldEvent[] = Array.from({ length: 500 }, (_, i) => ({
      key: `k${i}`, tsOffsetSec: i, source: 'edr', fields: { n: i },
    }))
    const r = runKql('source=edr | head 200', big)
    if (r.ok) { expect(r.rows.length).toBe(200); expect(r.truncated).toBe(true) }
    const g = runKql('source=edr | stats count by n', big)
    if (g.ok) { expect((g.statsGroups ?? []).length).toBeLessThanOrEqual(50) }
  })
})

describe('v64-A: no-leak guarantee over the real worlds', () => {
  test('grading fields (__stage, isDecoy) never appear in results for any scenario', () => {
    for (const key of ['phish-to-c2', 'brute-success', 'impossible-travel', 'vpn-geo-fp', 'backup-lookalike-fp']) {
      const world = deriveWorld(key, 424242)!
      // decoys ARE in the world (that is the point of decoys) but their
      // MARKERS are not queryable: matching on __stage matches nothing
      const r = runKql('__stage=phish', world)
      if (r.ok) expect(r.total, `${key}: __stage should match nothing`).toBe(0)
      const r2 = runKql('isDecoy=true', world)
      if (r2.ok) expect(r2.total, `${key}: isDecoy should match nothing`).toBe(0)
      // and the returned views carry no marker columns
      const r3 = runKql('source=edr', world)
      if (r3.ok) {
        for (const row of r3.rows) {
          for (const col of Object.keys(row)) expect(col.startsWith('__')).toBe(false)
        }
      }
    }
  })

  test('kqlTouchesGradingField flags grading-only names', () => {
    expect(kqlTouchesGradingField(parseKql('__stage=x') as never)).toBe(true)
    expect(kqlTouchesGradingField(parseKql('source=edr | stats count by verdict') as never)).toBe(true)
    expect(kqlTouchesGradingField(parseKql('source=edr host=a') as never)).toBe(false)
  })

  test('queries over the real world return sane projections', () => {
    const world = deriveWorld('phish-to-c2', 424242)!
    const r = runKql('| stats count by source', world)
    if (r.ok && r.statsGroups) {
      expect(r.statsGroups.length).toBeGreaterThan(0)
      expect(r.statsGroups.reduce((s, g) => s + g.count, 0)).toBe(world.length)
    } else throw new Error('expected stats result')
  })
})
