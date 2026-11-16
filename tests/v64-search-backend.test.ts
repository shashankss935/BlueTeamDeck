// ============================================================
// v64-E — SEARCH/STORAGE BACKEND tests: opensearch query DSL,
// fallback semantics, index-document no-leak, postgres url/backend.
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  memorySearch, opensearchBody, searchAlerts, indexDocument,
  postgresUrl, storageBackend, type SearchHit,
} from '../src/lib/soc/search-backend'

const ALERTS: SearchHit[] = [
  { id: 'a1', title: 'Adversary-in-the-middle phishing stole a session token', severity: 'Critical', source: 'SIEM', eventKind: 'single', createdAt: '2026-11-14T05:00:00Z' },
  { id: 'a2', title: 'VPN reconnect burst after gateway maintenance', severity: 'Medium', source: 'IAM', eventKind: 'single', createdAt: '2026-11-14T05:10:00Z' },
  { id: 'a3', title: 'SSRF from the report server', severity: 'High', source: 'WAF', eventKind: 'campaign', createdAt: '2026-11-14T05:20:00Z' },
]

describe('v64-E: memory search (default backend)', () => {
  test('text + severity filters, limit', () => {
    const r = memorySearch(ALERTS, { text: 'phishing', severity: undefined, limit: 10 })
    expect(r.total).toBe(1)
    expect(r.hits[0]!.id).toBe('a1')
    expect(r.backend).toBe('memory')
    expect(r.degraded).toBe(false)
    const r2 = memorySearch(ALERTS, { text: '', severity: 'High', limit: 1 })
    expect(r2.total).toBe(1)
    expect(r2.hits.length).toBe(1)
    const r3 = memorySearch(ALERTS, { text: 'vpn', severity: undefined, limit: 10 })
    expect(r3.hits[0]!.id).toBe('a2')
  })
})

describe('v64-E: opensearch query DSL', () => {
  test('multi_match body with boosted title + severity term + capped size', () => {
    const body = opensearchBody({ text: 'token', severity: 'Critical', limit: 500 })
    expect(body.size).toBe(200) // capped
    const mm = (body.query as { bool: { must: Array<Record<string, unknown>> } }).bool.must.find((m) => 'multi_match' in m)!.multi_match as Record<string, unknown>
    expect(mm.fields).toEqual(['title^2', 'source', 'severity'])
    expect(mm.fuzziness).toBe('AUTO')
    const term = (body.query as { bool: { must: Array<Record<string, unknown>> } }).bool.must.find((m) => 'term' in m)!.term as Record<string, unknown>
    expect(term.severity).toBe('Critical')
    expect(body._source).toEqual(['id', 'title', 'severity', 'source', 'eventKind', 'createdAt'])
  })

  test('empty query degrades to match_all', () => {
    const body = opensearchBody({ text: '', severity: undefined, limit: 10 })
    expect((body.query as { bool: { must: Array<Record<string, unknown>> } }).bool.must[0]).toEqual({ match_all: {} })
  })
})

describe('v64-E: backend selection + graceful fallback', () => {
  test('memory backend short-circuits (no fetch attempted)', async () => {
    let fetched = false
    const r = await searchAlerts({ text: 'x', severity: undefined, limit: 10 }, ALERTS, {
      backend: 'memory',
      fetchImpl: (async () => { fetched = true; return new Response('{}') }) as never,
    })
    expect(fetched).toBe(false)
    expect(r.backend).toBe('memory')
  })

  test('opensearch backend searches when reachable', async () => {
    const r = await searchAlerts({ text: 'token', severity: undefined, limit: 10 }, ALERTS, {
      backend: 'opensearch',
      url: 'http://os:9200',
      index: 'soc-alerts',
      fetchImpl: (async () => new Response(JSON.stringify({
        hits: { hits: [{ _source: ALERTS[0] }] },
      }))) as never,
    })
    expect(r.backend).toBe('opensearch')
    expect(r.degraded).toBe(false)
    expect(r.hits[0]!.id).toBe('a1')
  })

  test('unreachable opensearch FALLS BACK to memory with degraded:true + error', async () => {
    const r = await searchAlerts({ text: 'vpn', severity: undefined, limit: 10 }, ALERTS, {
      backend: 'opensearch',
      url: 'http://os:9200',
      fetchImpl: (async () => { throw new Error('connect ECONNREFUSED') }) as never,
      timeoutMs: 500,
    })
    expect(r.backend).toBe('memory')
    expect(r.degraded).toBe(true)
    expect(r.error).toContain('ECONNREFUSED')
    expect(r.hits[0]!.id).toBe('a2') // same answer as the memory path
  })

  test('non-200 opensearch response also falls back', async () => {
    const r = await searchAlerts({ text: 'x', severity: undefined, limit: 10 }, ALERTS, {
      backend: 'opensearch',
      url: 'http://os:9200',
      fetchImpl: (async () => new Response('{"error":"index_closed"}', { status: 503 })) as never,
    })
    expect(r.degraded).toBe(true)
    expect(r.error).toBe('opensearch 503')
  })
})

describe('v64-E: index document no-leak', () => {
  test('indexDocument carries exactly the public fields', () => {
    const doc = indexDocument(ALERTS[0]!)
    expect(Object.keys(doc).sort()).toEqual(['createdAt', 'eventKind', 'id', 'severity', 'source', 'title'])
    const json = JSON.stringify(doc)
    for (const forbidden of ['groundTruth', 'triageGuide', 'variantTell', 'templateKey', 'levels']) {
      expect(json.includes(forbidden)).toBe(false)
    }
  })
})

describe('v64-E: postgres path helpers', () => {
  test('url composition + backend detection', () => {
    expect(postgresUrl({})).toBe('postgresql://soc:soc@db:5432/soc')
    expect(postgresUrl({ user: 'soc', password: 'pw', host: 'pg', port: 5433, db: 'socprod' })).toBe('postgresql://soc:pw@pg:5433/socprod')
    expect(storageBackend('file:./db/custom.db')).toBe('sqlite')
    expect(storageBackend('postgresql://soc:soc@db:5432/soc')).toBe('postgres')
    expect(storageBackend(undefined)).toBe('sqlite')
  })
})
