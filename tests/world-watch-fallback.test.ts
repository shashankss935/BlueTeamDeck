// World Watch fallback: ZAI_BASE_URL missing must not kill the scan.
// (CI re-run after main moved under this PR.)
// Covers the exact production gap (GLM_API_KEY present, no base URL),
// the key-free public feed parsers, and deterministic no-AI findings.

import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import {
  describeZaiConfigGap,
  getZai,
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
  test('production gap: GLM_API_KEY present, ZAI_BASE_URL missing', async () => {
    process.env.GLM_API_KEY = 'test-key'
    const gap = describeZaiConfigGap()
    expect(gap.keyPresent).toBe(true)
    expect(gap.keySource).toBe('GLM_API_KEY')
    expect(gap.baseUrlPresent).toBe(false)
    expect(gap.missing).toEqual(['ZAI_BASE_URL (or GLM_BASE_URL)'])
    expect(gap.message).toContain('ZAI_BASE_URL is missing')
    expect(gap.message).toContain('Vercel')
    expect(gap.message).not.toContain('test-key')

    let caught: unknown = null
    try { await getZai() } catch (e) { caught = e }
    expect(caught instanceof ZaiNotConfiguredError).toBe(true)
    expect((caught as Error).message).toContain('ZAI_BASE_URL is missing')
    expect((caught as ZaiNotConfiguredError).gap.missing).toEqual(['ZAI_BASE_URL (or GLM_BASE_URL)'])
  })

  test('both missing names both; both present names none', () => {
    expect(describeZaiConfigGap().missing.length).toBe(2)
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
