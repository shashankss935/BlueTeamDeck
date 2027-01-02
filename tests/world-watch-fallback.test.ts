// World Watch fallback: ZAI_BASE_URL missing must not kill the scan.
// (CI re-run after main moved under this PR.)
// Covers the exact production gap (GLM_API_KEY present, no base URL),
// the key-free public feed parsers, and deterministic no-AI findings.

import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import {
  describeZaiConfigGap,
  glmWebSearch,
  GlmWebSearchError,
  GLM_SEARCH_MCP_URL,
  DEFAULT_ZAI_BASE_URL,
  ZaiNotConfiguredError,
  setZaiConfigPathsForTest,
  resetZaiForTest,
} from '../src/lib/soc/zai'
import { parseRssItems, parseKevItems, fetchFallbackHits } from '../src/lib/soc/world-watch-feeds'
import { deterministicFindings } from '../src/lib/soc/world-watch'

const ENV_KEYS = ['ZAI_API_KEY', 'ZAI_BASE_URL', 'GLM_API_KEY', 'GLM_BASE_URL'] as const
let savedEnv: Record<string, string | undefined>

beforeEach(() => {
  savedEnv = {}
  for (const k of ENV_KEYS) {
    savedEnv[k] = process.env[k]
    delete process.env[k]
  }
  resetZaiForTest()
  setZaiConfigPathsForTest(['/nonexistent/.z-ai-config'])
})

afterEach(() => {
  setZaiConfigPathsForTest(null)
  resetZaiForTest()
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k]
    else process.env[k] = savedEnv[k]
  }
})

describe('describeZaiConfigGap — exact missing piece, by name only', () => {
  test('production gap fixed: GLM_API_KEY present, ZAI_BASE_URL missing uses official default', async () => {
    process.env.GLM_API_KEY = 'test-key'
    const gap = describeZaiConfigGap()
    expect(gap.keyPresent).toBe(true)
    expect(gap.keySource).toBe('GLM_API_KEY')
    expect(gap.baseUrlPresent).toBe(true)
    expect(gap.baseUrlSource).toBe('default')
    expect(gap.baseUrl).toBe(DEFAULT_ZAI_BASE_URL)
    expect(gap.missing).toEqual([])
    expect(gap.message).not.toContain('test-key')
    // Coding Plan MCP is tried first (plan quota), REST second.
    const methods: string[] = []
    const fakeFetch = async (url: string, init: any) => {
      expect(url).toBe(GLM_SEARCH_MCP_URL)
      expect(init.headers.Authorization).toBe('Bearer test-key')
      const body = JSON.parse(init.body)
      methods.push(body.method)
      if (body.method === 'initialize') {
        return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { protocolVersion: '2025-03-26' } }), { status: 200, headers: { 'mcp-session-id': 'sess-1' } })
      }
      if (body.method === 'notifications/initialized') return new Response(null, { status: 202 })
      if (body.method === 'tools/list') {
        expect(init.headers['Mcp-Session-Id']).toBe('sess-1')
        return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { tools: [{ name: 'webSearchPrime' }] } }), { status: 200 })
      }
      expect(body.method).toBe('tools/call')
      expect(body.params.name).toBe('webSearchPrime')
      expect(body.params.arguments.search_query).toBe('critical CVE exploited')
      expect(body.params.arguments.location).toBe('us')
      const rows = [{ title: 'CVE exploited', link: 'https://example.com/a', media: 'example.com', publish_date: '2027-01-02', content: 'Fresh.' }]
      // SSE frame + double-encoded JSON text, as the live server may send
      const frame = { jsonrpc: '2.0', id: body.id, result: { content: [{ type: 'text', text: JSON.stringify(rows) }] } }
      return new Response(`event: message\ndata: ${JSON.stringify(frame)}\n\n`, { status: 200, headers: { 'content-type': 'text/event-stream' } })
    }
    const hits = await glmWebSearch('critical CVE exploited', 5, fakeFetch as never)
    expect(methods).toEqual(['initialize', 'notifications/initialized', 'tools/list', 'tools/call'])
    expect(hits).toEqual([{ title: 'CVE exploited', url: 'https://example.com/a', host: 'example.com', date: '2027-01-02', snippet: 'Fresh.' }])
  })

  test('MCP empty + REST 1113 surfaces the real balance error, not "no results"', async () => {
    process.env.GLM_API_KEY = 'test-key'
    const fakeFetch = async (url: string, init: any) => {
      if (url === GLM_SEARCH_MCP_URL) {
        const body = JSON.parse(init.body)
        if (body.method === 'tools/call') {
          return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { content: [{ type: 'text', text: '[]' }] } }), { status: 200 })
        }
        if (body.method === 'tools/list') {
          return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { tools: [{ name: 'web_search_prime' }] } }), { status: 200 })
        }
        return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id ?? null, result: {} }), { status: 200 })
      }
      expect(url).toBe(`${DEFAULT_ZAI_BASE_URL}/web_search`)
      // minimal documented body: no count/recency (search_pro_jina-only)
      expect(JSON.parse(init.body)).toEqual({ search_engine: 'search-prime', search_query: 'ransomware campaign' })
      return new Response(JSON.stringify({ error: { code: '1113', message: 'Insufficient balance or no resource package. Please recharge.' } }), { status: 429 })
    }
    const err = await glmWebSearch('ransomware campaign', 5, fakeFetch as never).catch((e) => e)
    expect(err).toBeInstanceOf(GlmWebSearchError)
    expect(err.fatal).toBe(true)
    expect(err.message).toContain('1113')
    expect(err.message).toContain('Insufficient balance')
    expect(err.message).not.toContain('test-key')
  })

  test('REST fallback answers when MCP auth fails; pure empty stays empty', async () => {
    process.env.GLM_API_KEY = 'test-key'
    const fakeFetch = async (url: string) => {
      if (url === GLM_SEARCH_MCP_URL) {
        return new Response(JSON.stringify({ error: { code: '1000', message: 'Authentication Failed' } }), { status: 401 })
      }
      return new Response(JSON.stringify({ search_result: [{ title: 'Phishing wave', link: 'https://example.com/p', media: 'example.com', publish_date: '2027-01-02', content: 'Kit.' }] }), { status: 200 })
    }
    const hits = await glmWebSearch('phishing wave', 5, fakeFetch as never)
    expect(hits.length).toBe(1)
    expect(hits[0].title).toBe('Phishing wave')

    const emptyFetch = async (url: string, init: any) => {
      if (url === GLM_SEARCH_MCP_URL) {
        const body = JSON.parse(init.body)
        if (body.method === 'tools/call') return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { content: [{ type: 'text', text: '[]' }] } }), { status: 200 })
        if (body.method === 'tools/list') return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { tools: [{ name: 'webSearchPrime' }] } }), { status: 200 })
        return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id ?? null, result: {} }), { status: 200 })
      }
      return new Response(JSON.stringify({ search_result: [] }), { status: 200 })
    }
    expect(await glmWebSearch('nothing matches this', 5, emptyFetch as never)).toEqual([])
  })

  test('both missing names both; both present names none', () => {
    expect(describeZaiConfigGap().missing).toEqual(['ZAI_API_KEY (or GLM_API_KEY)'])
    process.env.ZAI_API_KEY = 'k'
    process.env.ZAI_BASE_URL = 'https://ai.example.com/v1'
    const gap = describeZaiConfigGap()
    expect(gap.missing).toEqual([])
    expect(gap.keySource).toBe('ZAI_API_KEY')
    expect(gap.baseUrlPresent).toBe(true)
  })
})

describe('public feed parsers (key-free search fallback)', () => {
  test('RSS: CDATA, entities, dates, bad items skipped', () => {
    const xml = `<?xml version="1.0"?><rss><channel>
      <item><title><![CDATA[Ransomware gang hits hospital &amp; clinic]]></title>
        <link>https://www.bleepingcomputer.com/news/security/ransomware-hospital/</link>
        <pubDate>Sat, 02 Jan 2027 10:00:00 GMT</pubDate>
        <description>Double &lt;extortion&gt; campaign.</description></item>
      <item><title>No link item</title><description>skip me</description></item>
    </channel></rss>`
    const hits = parseRssItems(xml, 'bleepingcomputer.com')
    expect(hits.length).toBe(1)
    expect(hits[0].title).toContain('Ransomware gang hits hospital & clinic')
    expect(hits[0].host).toBe('bleepingcomputer.com')
    // entity-encoded angle brackets decode, then tag-strip cleans them
    expect(hits[0].snippet).toContain('Double')
    expect(hits[0].snippet).toContain('campaign.')
  })

  test('KEV: freshest first, CVE title, ransomware flag in snippet', () => {
    const json = JSON.stringify({
      vulnerabilities: [
        { cveID: 'CVE-2026-1111', vendorProject: 'Acme', product: 'VPN', vulnerabilityName: 'Auth Bypass', dateAdded: '2026-12-01', shortDescription: 'Old one.', knownRansomwareCampaignUse: 'Unknown' },
        { cveID: 'CVE-2027-2222', vendorProject: 'Globex', product: 'Gateway', vulnerabilityName: 'RCE', dateAdded: '2027-01-02', shortDescription: 'Actively exploited.', knownRansomwareCampaignUse: 'Known' },
      ],
    })
    const hits = parseKevItems(json)
    expect(hits.length).toBe(2)
    expect(hits[0].title).toContain('CVE-2027-2222')
    expect(hits[0].snippet).toContain('Known ransomware campaign use')
    expect(hits[0].host).toBe('cisa.gov')
    expect(parseKevItems('not json')).toEqual([])
  })

  test('fetchFallbackHits: one dead feed does not kill the rest', async () => {
    const fakeFetch = async (url: string) => {
      if (url.includes('cisa.gov')) {
        return new Response(JSON.stringify({ vulnerabilities: [
          { cveID: 'CVE-2027-3333', vendorProject: 'Initech', product: 'Mail', vulnerabilityName: 'RCE', dateAdded: '2027-01-02', shortDescription: 'Exploited.' },
        ] }), { status: 200 })
      }
      if (url.includes('bleepingcomputer')) throw new Error('network down')
      return new Response('<rss><channel><item><title>Phishing wave targets banks</title><link>https://thehackernews.com/2027/01/phishing.html</link><description>Credential harvesting.</description></item></channel></rss>', { status: 200 })
    }
    const r = await fetchFallbackHits(fakeFetch as never)
    expect(r.hits.length).toBe(2)
    expect(r.feedsOk).toContain('cisa-kev')
    expect(r.feedsOk).toContain('thehackernews')
    expect(r.feedsFailed).toEqual(['bleepingcomputer'])
  })
})

describe('deterministicFindings — no-AI path stays grounded in sources', () => {
  test('maps kinds/templates, extracts only literal CVE ids, dedupes', () => {
    const hits = [
      { title: 'CVE-2027-4444: Gateway RCE exploited in the wild', url: 'https://cisa.gov/x', host: 'cisa.gov', date: '2027-01-02', snippet: 'Actively exploited vulnerability.' },
      { title: 'CVE-2027-4444: Gateway RCE exploited in the wild', url: 'https://cisa.gov/y', host: 'cisa.gov', date: '2027-01-02', snippet: 'Duplicate story.' },
      { title: 'Ransomware group leaks hospital data', url: 'https://example.com/r', host: 'example.com', date: '', snippet: 'Double extortion.' },
    ]
    const out = deterministicFindings(hits, 3)
    expect(out.length).toBe(2)
    expect(out[0].kind).toBe('CVE')
    expect(out[0].indicators).toEqual(['CVE-2027-4444'])
    expect(out[0].sourceIndexes).toEqual([1])
    expect(out[1].kind).toBe('Ransomware')
    expect(out[1].templateKey).toBe('ransomware')
    expect(out[1].severity).toBe('Critical')
  })
})
