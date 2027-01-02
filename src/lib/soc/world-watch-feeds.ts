// ============================================================
// World Watch fallback sources — public, key-free threat feeds.
//
// WHY: World Watch originally depended solely on the ZAI SDK
// web_search function, which needs BOTH a key AND ZAI_BASE_URL.
// Production has GLM/NVIDIA/Kimi/MiniMax keys but no
// ZAI_BASE_URL, so every scan failed with "AI is not
// configured" and injected nothing — even though other AI
// providers were working.
//
// These feeds need no key and no base URL:
//   · CISA Known Exploited Vulnerabilities (official JSON)
//   · BleepingComputer RSS
//   · The Hacker News RSS
// They are only a SEARCH fallback: analysis still runs through
// the multi-provider AI ladder (NVIDIA → ZAI/GLM → Kimi →
// MiniMax), and if every provider is down the caller builds
// deterministic findings straight from the feed items.
// Server-only. Parsers are pure and unit-tested.
// ============================================================

export interface FeedHit {
  title: string
  url: string
  host: string
  date: string
  snippet: string
}

export const WORLD_WATCH_FEEDS = [
  {
    id: 'cisa-kev',
    host: 'cisa.gov',
    url: 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json',
    kind: 'kev' as const,
  },
  {
    id: 'bleepingcomputer',
    host: 'bleepingcomputer.com',
    url: 'https://www.bleepingcomputer.com/feed/',
    kind: 'rss' as const,
  },
  {
    id: 'thehackernews',
    host: 'thehackernews.com',
    url: 'https://feeds.feedburner.com/TheHackersNews',
    kind: 'rss' as const,
  },
]

function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tagText(block: string, tag: string): string {
  const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i').exec(block)
  return m ? decodeEntities(m[1]) : ''
}

/** Parse RSS/Atom items into feed hits (pure; tolerant of CDATA/entities). */
export function parseRssItems(xml: string, host: string, limit = 15): FeedHit[] {
  const hits: FeedHit[] = []
  const itemRe = /<(?:item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/(?:item|entry)>/gi
  let m: RegExpExecArray | null
  while ((m = itemRe.exec(xml)) !== null && hits.length < limit) {
    const block = m[1]
    const title = tagText(block, 'title').slice(0, 220)
    let url = tagText(block, 'link')
    if (!url) {
      const href = /<link[^>]*href="([^"]+)"/i.exec(block)
      url = href ? href[1] : ''
    }
    if (!title || !/^https?:\/\//i.test(url)) continue
    let hitHost = host
    try { hitHost = new URL(url).hostname.replace(/^www\./, '') } catch { /* keep feed host */ }
    hits.push({
      title,
      url,
      host: hitHost,
      date: tagText(block, 'pubDate') || tagText(block, 'published') || tagText(block, 'updated'),
      snippet: (tagText(block, 'description') || tagText(block, 'summary')).slice(0, 400),
    })
  }
  return hits
}

interface KevEntry {
  cveID?: string
  vendorProject?: string
  product?: string
  vulnerabilityName?: string
  dateAdded?: string
  shortDescription?: string
  knownRansomwareCampaignUse?: string
}

/** Parse the CISA KEV JSON catalog, freshest additions first (pure). */
export function parseKevItems(jsonText: string, limit = 12): FeedHit[] {
  let parsed: { vulnerabilities?: KevEntry[] }
  try {
    parsed = JSON.parse(jsonText) as { vulnerabilities?: KevEntry[] }
  } catch {
    return []
  }
  const vulns = Array.isArray(parsed.vulnerabilities) ? [...parsed.vulnerabilities] : []
  vulns.sort((a, b) => String(b.dateAdded ?? '').localeCompare(String(a.dateAdded ?? '')))
  const hits: FeedHit[] = []
  for (const v of vulns) {
    if (hits.length >= limit) break
    if (!v.cveID || !v.vulnerabilityName) continue
    const ransomware = /known/i.test(v.knownRansomwareCampaignUse ?? '')
      ? ' Known ransomware campaign use.'
      : ''
    hits.push({
      title: `${v.cveID}: ${v.vendorProject ?? ''} ${v.product ?? ''} — ${v.vulnerabilityName}`.replace(/\s+/g, ' ').trim().slice(0, 220),
      url: `https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext=${encodeURIComponent(v.cveID)}`,
      host: 'cisa.gov',
      date: v.dateAdded ?? '',
      snippet: `${v.shortDescription ?? 'Actively exploited vulnerability in the CISA KEV catalog.'}${ransomware}`.slice(0, 400),
    })
  }
  return hits
}

export interface FallbackFeedResult {
  hits: FeedHit[]
  /** feed ids that answered with at least one hit */
  feedsOk: string[]
  /** feed ids that failed / returned nothing usable */
  feedsFailed: string[]
}

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>

/**
 * Fetch every fallback feed in parallel with a hard per-feed timeout.
 * Never throws: a dead feed is reported in feedsFailed, the rest carry on.
 */
export async function fetchFallbackHits(
  fetchFn: FetchFn = fetch,
  timeoutMs = 12_000,
): Promise<FallbackFeedResult> {
  const settled = await Promise.allSettled(
    WORLD_WATCH_FEEDS.map(async (feed) => {
      const res = await fetchFn(feed.url, {
        headers: {
          accept: feed.kind === 'kev' ? 'application/json' : 'application/rss+xml, application/xml, text/xml',
          'user-agent': 'BlueTeamDeck-WorldWatch/1.0 (+https://blueteamdeck.vercel.app)',
        },
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const text = await res.text()
      const hits = feed.kind === 'kev' ? parseKevItems(text) : parseRssItems(text, feed.host)
      if (!hits.length) throw new Error('no items parsed')
      return { id: feed.id, hits }
    }),
  )
  const hits: FeedHit[] = []
  const feedsOk: string[] = []
  const feedsFailed: string[] = []
  const seen = new Set<string>()
  settled.forEach((r, i) => {
    const feed = WORLD_WATCH_FEEDS[i]
    if (r.status === 'fulfilled') {
      feedsOk.push(feed.id)
      for (const h of r.value.hits) {
        if (seen.has(h.url)) continue
        seen.add(h.url)
        hits.push(h)
      }
    } else {
      feedsFailed.push(feed.id)
    }
  })
  return { hits, feedsOk, feedsFailed }
}
