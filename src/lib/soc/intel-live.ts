// ============================================================
// SOC Simulator — REAL-TIME threat intelligence engine
// (server-only: fans out to live internet sources)
//
// Live, keyless sources:
//   · ip-api.com            — geo / ASN / ISP / hosting / proxy  (IP)
//   · Shodan InternetDB     — open ports, hostnames, vulns, tags (IP)
//   · Tor Project bulk list — real Tor exit nodes                (IP)
//   · Feodo Tracker         — live abuse.ch C2 IP blocklist      (IP)
//   · FireHOL level-1       — aggregated criminal IP blocklist   (IP)
//   · ipsum aggregate       — ~80 public blocklists in one feed  (IP)
//   · SANS dShield          — attack reports + threat-feed count (IP)
//   · StopForumSpam         — community spam/abuse reports       (IP)
//   · blocklist.de          — fail2ban abuse reports             (IP)
//   · ProxyCheck.io         — proxy/VPN + fraud risk score       (IP)
//   · AlienVault OTX        — community threat-intel pulses      (IP/Domain/URL)
//   · Google DNS (DoH)      — real A / AAAA / MX resolution      (Domain/URL/Email)
//   · RDAP                  — real registration date / registrar (Domain/URL)
//   · crt.sh                — certificate transparency history   (Domain/URL)
//   · OpenPhish community   — live phishing URL feed             (Domain/URL/Email)
//   · CIRCL hashlookup      — known-file datasets (NSRL…)        (Hash)
//   · NVD                   — real CVE records incl. CISA KEV    (CVE)
//   · FIRST EPSS            — real exploitation probability      (CVE)
// Optional (free API key — set via the in-app "API keys" panel or .env):
//   · VirusTotal v3         — VIRUSTOTAL_API_KEY   (IP/Domain/URL/Hash)
//   · AbuseIPDB v2          — ABUSEIPDB_API_KEY    (IP)
//   · GreyNoise community   — GREYNOISE_API_KEY    (IP)
//   · AlienVault OTX        — OTX_API_KEY          (higher rate limit)
//
// VERDICT HONESTY: when a key-required source is NOT configured it is
// shown as "not queried" (never silently skipped), and with zero hits
// on keyless-only coverage the verdict is "No Hits (limited)", never
// "Clean" — absence of evidence is not evidence of absence.
//
// Blocklists & results are cached in memory with TTLs; every provider
// runs under a hard timeout so one slow source never blocks the page.
// The deterministic simulator (intel-enrich.ts) is kept as fallback and
// as the scenario layer for engine-linked hostile indicators — its cards
// are clearly labelled SIM while live data is labelled LIVE.
// ============================================================

import { IOCS, type Ioc } from './intel'
import { EXTERNAL_IPS, MALICIOUS_DOMAINS } from './shared/ids'
import { getIntelKey } from './intel-keys'
import {
  enrichIoc, detectIocKind, isInternalIp, matchesCuratedIoc,
  recommendationsFor, tipFor,
  type EnrichResult, type IocKind, type ProviderResult, type Verdict, type RelatedAlert,
} from './intel-enrich'

// ---------- wire types ----------

export interface LiveProviderResult extends ProviderResult {
  live: boolean
  pill?: 'sim' | 'nokey' // how a non-live card should render (teaching SIM vs unconfigured source)
  raw?: string // truncated raw JSON for the expandable viewer
}

export interface IntelCapabilities {
  virustotal: boolean
  abuseipdb: boolean
  otx: boolean
  greynoise: boolean
  coverage: 'full' | 'partial' | 'keyless' // reputation-key coverage
}

export interface RealGeo {
  city: string; country: string; isp: string; asn: string; org: string
  proxy: boolean; hosting: boolean
}

export interface RealDns { resolved: boolean; a: string[]; aaaa: string[]; mx: string[] }

export interface RealDomainAge {
  created: string | null; registrar: string | null
  ageDays: number | null; statuses: string[]
}

export interface RealShodan { ports: number[]; hostnames: string[]; vulns: string[]; tags: string[] }

export interface RealCve {
  id: string; cvss: number | null; cvssVector: string; severity: string
  published: string; updated: string; kev: boolean; kevAdded: string | null
  epss: number | null; epssPercentile: number | null
  description: string; refs: string[]; cwe: string
}

export interface LookupResult extends Omit<EnrichResult, 'providers' | 'geo'> {
  providers: LiveProviderResult[]
  live: boolean          // at least one live source answered
  degraded: boolean      // live was attempted but every source failed
  elapsedMs: number
  capabilities: IntelCapabilities
  signals: string[]      // human-readable real-world hit reasons
  scoreBreakdown: Array<{ label: string; points: number }>
  coverage: IntelCapabilities['coverage']
  coverageNote: string   // honest statement of what was / wasn't queried
  deepLinks: Array<{ label: string; url: string }>
  geo?: RealGeo
  dns?: RealDns
  domainAge?: RealDomainAge
  shodan?: RealShodan
  cve?: RealCve
}

// ---------- generic helpers ----------

const UA = 'BlueTeamDeck-Academy/1.0 (SOC analyst training platform)'

async function xfetch(url: string, init: RequestInit = {}, timeoutMs = 5500): Promise<Response> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), timeoutMs)
  try {
    return await fetch(url, {
      ...init,
      signal: ctl.signal,
      headers: { 'user-agent': UA, ...(init.headers ?? {}) },
      cache: 'no-store',
    })
  } finally {
    clearTimeout(t)
  }
}

// Bounded TTL/LRU cache — module-level, survives across requests in the server process
const MEM_CACHE_CAP = 500
const mem = new Map<string, { v: unknown; exp: number }>()
function memGet<T>(key: string): T | undefined {
  const hit = mem.get(key)
  if (!hit) return undefined
  if (hit.exp <= Date.now()) {
    mem.delete(key)
    return undefined
  }
  // refresh insertion order for LRU eviction
  mem.delete(key)
  mem.set(key, hit)
  return hit.v as T
}
function memSet(key: string, v: unknown, ttlMs: number): void {
  if (mem.has(key)) mem.delete(key)
  while (mem.size >= MEM_CACHE_CAP) {
    const oldest = mem.keys().next().value
    if (oldest === undefined) break
    mem.delete(oldest)
  }
  mem.set(key, { v, exp: Date.now() + ttlMs })
}
async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const hit = memGet<T>(key)
  if (hit !== undefined) return hit
  const v = await loader()
  memSet(key, v, ttlMs)
  return v
}

// token bucket — keeps us inside each provider's free-tier limits
const buckets = new Map<string, { tokens: number; last: number }>()
function takeToken(key: string, perMin: number): boolean {
  const now = Date.now()
  const b = buckets.get(key) ?? { tokens: perMin, last: now }
  const refilled = Math.min(perMin, b.tokens + ((now - b.last) / 60_000) * perMin)
  if (refilled < 1) { buckets.set(key, { tokens: refilled, last: now }); return false }
  buckets.set(key, { tokens: refilled - 1, last: now })
  return true
}

function hostOf(v: string): string {
  try {
    const u = new URL(v.includes('://') ? v : `http://${v}`)
    return u.hostname.toLowerCase()
  } catch {
    return v.toLowerCase().split('/')[0]
  }
}

function truncateRaw(obj: unknown, max = 2200): string | undefined {
  try {
    const s = JSON.stringify(obj)
    return s.length > max ? s.slice(0, max) + ' …(truncated)' : s
  } catch { return undefined }
}

// ---------- blocklists (cached feeds) ----------

async function getTorExits(): Promise<Set<string>> {
  return cached('bl:tor', 6 * 3600_000, async () => {
    const r = await xfetch('https://check.torproject.org/torbulkexitlist', {}, 8000)
    const txt = await r.text()
    return new Set(txt.split('\n').map((l) => l.trim()).filter((l) => /^\d+\.\d+\.\d+\.\d+$/.test(l)))
  })
}

async function getFeodoC2(): Promise<Map<string, { port: string; malware: string; status: string }>> {
  return cached('bl:feodo', 30 * 60_000, async () => {
    const r = await xfetch('https://feodotracker.abuse.ch/downloads/ipblocklist.json', {}, 8000)
    const arr = (await r.json()) as Array<{ ip_address: string; port: number | string; malware: string; status: string }>
    const m = new Map<string, { port: string; malware: string; status: string }>()
    for (const row of arr) m.set(row.ip_address, { port: String(row.port), malware: row.malware, status: row.status })
    return m
  })
}

// FireHOL level-1 → CIDR ranges as [startInt, endInt]
function ipToInt(ip: string): number {
  const p = ip.split('.').map(Number)
  return ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0
}
async function getFirehol(): Promise<Array<[number, number]>> {
  return cached('bl:firehol', 6 * 3600_000, async () => {
    const r = await xfetch('https://raw.githubusercontent.com/firehol/blocklist-ipsets/master/firehol_level1.netset', {}, 8000)
    const txt = await r.text()
    const out: Array<[number, number]> = []
    for (const line of txt.split('\n')) {
      const l = line.trim()
      if (!l || l.startsWith('#')) continue
      const [base, bits] = l.split('/')
      if (!base || !/^\d+\.\d+\.\d+\.\d+$/.test(base)) continue
      const mask = bits ? parseInt(bits, 10) : 32
      const start = ipToInt(base)
      const size = mask === 0 ? 4294967296 : 2 ** (32 - mask)
      out.push([start, start + size - 1])
    }
    return out
  })
}

async function getOpenPhish(): Promise<{ urls: Set<string>; hosts: Set<string> }> {
  return cached('bl:openphish', 6 * 3600_000, async () => {
    const r = await xfetch('https://openphish.com/feed.txt', {}, 9000)
    const txt = await r.text()
    const urls = new Set<string>()
    const hosts = new Set<string>()
    for (const line of txt.split('\n')) {
      const u = line.trim()
      if (!u || !u.startsWith('http')) continue
      urls.add(u)
      try { hosts.add(new URL(u).hostname.toLowerCase()) } catch { /* skip */ }
    }
    return { urls, hosts }
  })
}

function inFirehol(ranges: Array<[number, number]>, ip: string): boolean {
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return false
  const n = ipToInt(ip)
  for (const [a, b] of ranges) if (n >= a && n <= b) return true
  return false
}

// ipsum — ~140k IPs currently listed on 1-10+ of ~80 public blocklists
async function getIpsum(): Promise<Map<string, number>> {
  return cached('bl:ipsum', 6 * 3600_000, async () => {
    const r = await xfetch('https://raw.githubusercontent.com/stamparm/ipsum/master/ipsum.txt', {}, 15000)
    const txt = await r.text()
    const m = new Map<string, number>()
    for (const line of txt.split('\n')) {
      const l = line.trim()
      if (!l || l.startsWith('#')) continue
      const tab = l.indexOf('\t')
      if (tab < 1) continue
      const ip = l.slice(0, tab)
      const n = Number(l.slice(tab + 1).trim())
      if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) m.set(ip, Number.isFinite(n) ? n : 0)
    }
    return m
  })
}

// ---------- provider fetchers (each returns a card or null on failure) ----------

async function pIpApi(ip: string): Promise<LiveProviderResult | null> {
  if (!takeToken('ip-api', 40)) return null
  try {
    // Note: ip-api.com's free tier is HTTP-only (HTTPS requires a paid Pro plan).
    const r = await xfetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,message,country,city,isp,org,as,asnum,proxy,hosting`)
    const j = await r.json()
    if (j.status !== 'success') return null
    return {
      provider: 'ip-api GeoIP & ASN', live: true, status: 'info',
      summary: `${j.city ?? '—'}, ${j.country ?? '—'} — ${j.isp ?? 'unknown ISP'}${j.hosting ? ' · datacenter/hosting' : ''}${j.proxy ? ' · anonymizer/proxy flag' : ''}`,
      details: [
        { k: 'Country / city', v: `${j.country ?? '—'} / ${j.city ?? '—'}` },
        { k: 'ASN', v: j.as ? `${j.as}` : String(j.asnum ?? '—') },
        { k: 'ISP / org', v: `${j.isp ?? '—'} / ${j.org ?? '—'}` },
        { k: 'Flags', v: `hosting: ${j.hosting ? 'yes' : 'no'} · proxy: ${j.proxy ? 'yes' : 'no'}` },
      ],
      latencyMs: 0, raw: truncateRaw(j),
    }
  } catch { return null }
}

async function pShodan(ip: string): Promise<{ card: LiveProviderResult; data: RealShodan } | null> {
  try {
    const r = await xfetch(`https://internetdb.shodan.io/${encodeURIComponent(ip)}`, {}, 6000)
    if (r.status === 404) {
      return { card: { provider: 'Shodan InternetDB', live: true, status: 'info', summary: 'No Shodan scan data for this address (not an internet-facing host, or not yet scanned)', details: [{ k: 'Coverage', v: 'none' }], latencyMs: 0 }, data: { ports: [], hostnames: [], vulns: [], tags: [] } }
    }
    const j = await r.json()
    const data: RealShodan = {
      ports: (j.ports ?? []).slice(0, 15),
      hostnames: (j.hostnames ?? []).slice(0, 8),
      vulns: (j.vulns ?? []).slice(0, 12),
      tags: j.tags ?? [],
    }
    const bits = [
      data.ports.length ? `open ports ${data.ports.join(', ')}` : 'no open ports seen',
      data.vulns.length ? `${data.vulns.length} published CVEs on the banner` : null,
      data.tags.length ? `tags: ${data.tags.join(', ')}` : null,
    ].filter(Boolean)
    return {
      card: {
        provider: 'Shodan InternetDB', live: true, status: data.vulns.length >= 3 ? 'suspicious' : 'info',
        summary: bits.length ? bits.join(' — ') : 'Scanned by Shodan but minimal exposed surface',
        details: [
          { k: 'Open ports', v: data.ports.length ? data.ports.join(', ') : '—' },
          { k: 'Hostnames', v: data.hostnames.length ? data.hostnames.join(', ') : '—' },
          { k: 'Software CVEs', v: data.vulns.length ? data.vulns.join(', ') : '—' },
          ...(data.tags.length ? [{ k: 'Tags', v: data.tags.join(', ') }] : []),
        ],
        latencyMs: 0, raw: truncateRaw(j),
      },
      data,
    }
  } catch { return null }
}

async function pTor(ip: string): Promise<LiveProviderResult | null> {
  try {
    const set = await getTorExits()
    const is = set.has(ip)
    if (!is) return null
    return {
      provider: 'Tor Exit List (torproject.org)', live: true, status: 'suspicious',
      summary: 'Confirmed Tor exit node — traffic may come from ANY anonymous user, not a single actor',
      details: [
        { k: 'Listed', v: 'yes — official Tor bulk exit list' },
        { k: 'Meaning', v: 'anonymity infrastructure; combine with behaviour before judging' },
      ],
      latencyMs: 0,
    }
  } catch { return null }
}

async function pFeodo(ip: string): Promise<LiveProviderResult | null> {
  try {
    const m = await getFeodoC2()
    const hit = m.get(ip)
    if (!hit) return null
    return {
      provider: 'Feodo Tracker (abuse.ch)', live: true, status: 'malicious',
      summary: `Live botnet C2 — ${hit.malware || 'botnet'} on port ${hit.port}, currently ${hit.status}`,
      details: [
        { k: 'Malware family', v: hit.malware || 'botnet C2' },
        { k: 'C2 port', v: hit.port },
        { k: 'Status', v: hit.status },
        { k: 'Feed', v: 'feodotracker.abuse.ch recommended blocklist' },
      ],
      latencyMs: 0,
    }
  } catch { return null }
}

async function pFirehol(ip: string): Promise<LiveProviderResult | null> {
  try {
    const ranges = await getFirehol()
    if (!inFirehol(ranges, ip)) return null
    return {
      provider: 'FireHOL Level-1', live: true, status: 'malicious',
      summary: 'IP is on the FireHOL level-1 criminal blocklist (aggregates Spamhaus DROP/EDROP, DShield, malware C2s)',
      details: [
        { k: 'List', v: 'firehol_level1 (attack/criminal sources, near-zero false positives)' },
        { k: 'Advice', v: 'block at perimeter; any contact FROM it is likely hostile' },
      ],
      latencyMs: 0,
    }
  } catch { return null }
}

async function pIpsum(ip: string): Promise<LiveProviderResult | null> {
  try {
    const m = await getIpsum()
    const lvl = m.get(ip) ?? 0
    if (!lvl) return null
    return {
      provider: 'ipsum (blocklist aggregate)', live: true,
      status: lvl >= 3 ? 'malicious' : lvl === 2 ? 'suspicious' : 'info',
      summary: `Currently seen on ${lvl} public blocklist${lvl === 1 ? '' : 's'} (ipsum aggregates ~80 community feeds)`,
      details: [
        { k: 'Blocklists', v: `${lvl} of ~80` },
        { k: 'Reading', v: lvl >= 3 ? 'level 3+ is treated as malicious by the feed author' : 'low level — weak signal, verify with behaviour' },
      ],
      latencyMs: 0,
    }
  } catch { return null }
}

async function pDshield(ip: string): Promise<LiveProviderResult | null> {
  if (!takeToken('dshield', 25)) return null
  try {
    const r = await xfetch(`https://isc.sans.edu/api/ip/${encodeURIComponent(ip)}?json`, {}, 6500)
    if (!r.ok) return null
    const j = await r.json()
    const d = j?.ip
    if (!d) return null
    const attacks = Number(d.attacks ?? 0) || 0
    const feeds = Number(d.count ?? 0) || 0
    return {
      provider: 'SANS dShield (ISC)', live: true,
      status: feeds >= 1 || attacks >= 100 ? 'suspicious' : attacks >= 1 ? 'info' : 'clean',
      summary: feeds || attacks
        ? `${attacks} attack event${attacks === 1 ? '' : 's'} recorded by ISC sensors · listed on ${feeds} threat feed${feeds === 1 ? '' : 's'}`
        : 'No attack reports or threat-feed listings in the dShield community dataset',
      details: [
        { k: 'Attack events', v: String(attacks) },
        { k: 'Threat feeds', v: String(feeds) },
        ...(d.network ? [{ k: 'Network', v: String(d.network) }] : []),
        ...(d.cloud ? [{ k: 'Cloud provider', v: String(d.cloud) }] : []),
        ...(d.asabusecontact ? [{ k: 'Abuse contact', v: String(d.asabusecontact) }] : []),
      ],
      latencyMs: 0,
    }
  } catch { return null }
}

async function pStopForumSpam(ip: string): Promise<LiveProviderResult | null> {
  if (!takeToken('sfs', 30)) return null
  try {
    const r = await xfetch(`https://api.stopforumspam.org/api?ip=${encodeURIComponent(ip)}&json`, {}, 6000)
    if (!r.ok) return null
    const j = await r.json()
    const d = j?.ip
    if (!d) return null
    const appears = !!d.appears
    const freq = Number(d.frequency ?? 0) || 0
    const conf = Number(d.confidence ?? 0) || 0
    return {
      provider: 'StopForumSpam', live: true,
      status: freq >= 25 ? 'suspicious' : appears ? 'info' : 'clean',
      summary: appears
        ? `Reported ${freq} time${freq === 1 ? '' : 's'} for spam/abuse by the SFS community${conf ? ` (confidence ${(conf * 100).toFixed(0)}%)` : ''}`
        : 'Never reported for spam/abuse by the StopForumSpam community',
      details: [
        { k: 'Reports', v: String(freq) },
        ...(conf ? [{ k: 'Confidence', v: `${(conf * 100).toFixed(0)}%` }] : []),
        ...(d.asn ? [{ k: 'ASN', v: `AS${d.asn}` }] : []),
      ],
      latencyMs: 0,
    }
  } catch { return null }
}

async function pBlocklistDe(ip: string): Promise<LiveProviderResult | null> {
  if (!takeToken('blocklistde', 30)) return null
  try {
    const r = await xfetch(`https://api.blocklist.de/api.php?ip=${encodeURIComponent(ip)}`, {}, 6000)
    if (!r.ok) return null
    const txt = await r.text()
    const attacks = Number(/attacks:\s*(\d+)/.exec(txt)?.[1] ?? 0)
    const reports = Number(/reports:\s*(\d+)/.exec(txt)?.[1] ?? 0)
    return {
      provider: 'blocklist.de', live: true, status: reports > 0 ? 'suspicious' : 'clean',
      summary: reports || attacks
        ? `${reports} abuse report${reports === 1 ? '' : 's'} · ${attacks} recorded attack${attacks === 1 ? '' : 's'} from fail2ban reporters worldwide`
        : 'No abuse reports from the fail2ban community for this address',
      details: [
        { k: 'Reports', v: String(reports) },
        { k: 'Attacks', v: String(attacks) },
      ],
      latencyMs: 0,
    }
  } catch { return null }
}

async function pProxyCheck(ip: string): Promise<LiveProviderResult | null> {
  if (!takeToken('proxycheck', 20)) return null
  try {
    const r = await xfetch(`https://proxycheck.io/v2/${encodeURIComponent(ip)}?risk=1&vpn=1&asn=1&seen=1`, {}, 6500)
    if (!r.ok) return null
    const j = await r.json()
    const d = j?.[ip]
    if (!d || j.status !== 'ok') return null
    const risk = Number(d.risk ?? 0) || 0
    const proxy = d.proxy === 'yes'
    return {
      provider: 'ProxyCheck.io', live: true,
      status: risk >= 66 || proxy ? 'suspicious' : risk >= 34 ? 'info' : 'clean',
      summary: proxy
        ? `Active ${d.type ?? 'proxy/VPN'} endpoint detected — fraud risk ${risk}/100`
        : risk > 0
          ? `Fraud risk score ${risk}/100 (0 = clean, 100 = botnet C2)`
          : 'Not a proxy/VPN — no fraud-risk signal (risk 0)',
      details: [
        { k: 'Risk score', v: `${risk}/100` },
        { k: 'Proxy / VPN', v: proxy ? `yes — ${d.type ?? 'unknown type'}` : 'no' },
        ...(d.provider ? [{ k: 'Provider', v: String(d.provider) }] : []),
        ...(d.seen ? [{ k: 'Last seen active', v: String(d.seen).slice(0, 10) }] : []),
      ],
      latencyMs: 0,
    }
  } catch { return null }
}

// AlienVault OTX — pulse counts work keyless (rate-limited); a key raises limits
async function pOtx(kind: 'IP' | 'Domain' | 'URL', value: string): Promise<LiveProviderResult | null> {
  const key = getIntelKey('otx')
  if (!takeToken('otx', key ? 60 : 25)) return null
  try {
    const type = kind === 'IP' ? 'IPv4' : kind === 'Domain' ? 'domain' : 'url'
    const headers: Record<string, string> = key ? { 'X-OTX-API-KEY': key } : {}
    const r = await xfetch(`https://otx.alienvault.com/api/v1/indicators/${type}/${encodeURIComponent(value)}/general`, { headers }, 7000)
    if (!r.ok) return null
    const j = await r.json()
    const pulseInfo = j?.pulse_info ?? {}
    const pulses = Number(pulseInfo.count ?? 0) || 0
    const rep = typeof j?.reputation === 'number' ? j.reputation : null
    const names = ((pulseInfo.pulses ?? []) as Array<{ name?: string; adversary?: string }>)
      .slice(0, 3)
      .map((p) => (p.adversary ? `${p.name} (${p.adversary})` : p.name))
      .filter(Boolean) as string[]
    const fams = Object.keys(j?.malware_families ?? {}).slice(0, 4)
    return {
      provider: 'AlienVault OTX', live: true,
      status: pulses >= 3 || (rep !== null && rep < 0) ? 'malicious' : pulses >= 1 ? 'suspicious' : 'clean',
      summary: pulses
        ? `Referenced in ${pulses} community threat-intel pulse${pulses > 1 ? 's' : ''}${names.length ? ` — e.g. "${names[0]}"` : ''}`
        : `No community pulses reference this ${kind.toLowerCase()} in OTX`,
      details: [
        { k: 'Pulses', v: String(pulses) },
        ...(names.length ? [{ k: 'Pulse names', v: names.join(' · ') }] : []),
        ...(fams.length ? [{ k: 'Malware families', v: fams.join(', ') }] : []),
        ...(rep !== null ? [{ k: 'OTX reputation', v: String(rep) }] : []),
      ],
      latencyMs: 0,
      raw: truncateRaw({ pulses, reputation: rep, names }),
    }
  } catch { return null }
}

async function pGreyNoise(ip: string, key: string): Promise<LiveProviderResult | null> {
  // Community endpoint is keyless (limited/day); key header raises limits.
  try {
    const r = await xfetch(`https://api.greynoise.io/v3/community/${encodeURIComponent(ip)}`, key ? { headers: { key } } : {}, 6000)
    if (!r.ok) return null
    const j = await r.json()
    const cls = j?.classification as string | undefined
    if (!cls || cls === 'unknown') return null
    return {
      provider: 'GreyNoise', live: true, status: cls === 'malicious' ? 'malicious' : 'info',
      summary: cls === 'malicious'
        ? `KNOWN MALICIOUS internet-wide scanner — ${j.name ?? j.actor ?? 'unclassified actor'}${j.last_seen ? `, last seen ${String(j.last_seen).slice(0, 10)}` : ''}`
        : `Common benign business service (${j.name ?? j.actor ?? 'known-good'}) — its scan noise can be safely deprioritised`,
      details: [
        { k: 'Classification', v: cls },
        ...(j.name ? [{ k: 'Name', v: String(j.name) }] : []),
        ...(j.actor ? [{ k: 'Actor', v: String(j.actor) }] : []),
        ...(j.last_seen ? [{ k: 'Last seen', v: String(j.last_seen) }] : []),
      ],
      latencyMs: 0,
    }
  } catch { return null }
}

// CIRCL hashlookup — known-file datasets (NSRL, trusted installers); keyless
async function pHashLookup(hash: string): Promise<LiveProviderResult | null> {
  try {
    const algo = hash.length === 32 ? 'md5' : hash.length === 40 ? 'sha1' : hash.length === 64 ? 'sha256' : null
    if (!algo) return null
    const r = await xfetch(`https://hashlookup.circl.lu/lookup/${algo}/${encodeURIComponent(hash.toLowerCase())}`, {}, 6500)
    if (r.status === 404) {
      return {
        provider: 'CIRCL hashlookup', live: true, status: 'info',
        summary: 'Not in the CIRCL known-file datasets (NSRL + trusted installers) — an unknown file, not necessarily malware',
        details: [{ k: 'Known file', v: 'no record' }], latencyMs: 0,
      }
    }
    if (!r.ok) return null
    const j = await r.json()
    const knownBad = j?.KnownMalicious
    return {
      provider: 'CIRCL hashlookup', live: true, status: knownBad ? 'malicious' : 'clean',
      summary: knownBad
        ? `Known-MALICIOUS file — flagged by ${knownBad}`
        : 'Known file in trusted reference datasets (part of legitimate software/installers)',
      details: [
        { k: 'Known malicious', v: knownBad ? String(knownBad) : 'no' },
        ...(j?.FileName ? [{ k: 'File name', v: String(j.FileName) }] : []),
        ...(j?.ProductCode?.ApplicationType ? [{ k: 'Application type', v: String(j.ProductCode.ApplicationType) }] : []),
      ],
      latencyMs: 0,
    }
  } catch { return null }
}

// honest "not queried" card — shown when a key-required source is skipped
function noKeyCard(provider: string, what: string, previewUrl: string | null): LiveProviderResult {
  return {
    provider, live: false, pill: 'nokey', status: 'info',
    summary: `Not queried — no API key configured yet. This source is SKIPPED, so treat the overall verdict as limited, not clean.`,
    details: [
      { k: 'What you are missing', v: what },
      { k: 'How to enable', v: `set ${provider === 'VirusTotal' ? 'VIRUSTOTAL_API_KEY' : provider === 'AbuseIPDB' ? 'ABUSEIPDB_API_KEY' : 'the provider API key'} in Vercel Production + Preview and redeploy, or click "API keys" above the results → paste a free key → re-run` },
      ...(previewUrl ? [{ k: 'Manual check', v: previewUrl }] : []),
    ],
    latencyMs: 0,
  }
}

async function pAbuseIpdb(ip: string, key: string): Promise<LiveProviderResult | null> {
  if (!key || !takeToken('abuseipdb', 40)) return null
  try {
    const r = await xfetch(`https://api.abuseipdb.com/api/v2/check?ipAddress=${encodeURIComponent(ip)}&maxAgeInDays=90`, { headers: { Key: key, Accept: 'application/json' } })
    if (r.status === 401 || r.status === 403) return { provider: 'AbuseIPDB', live: false, status: 'info', summary: 'API key rejected — re-check the AbuseIPDB key in the "API keys" panel', details: [], latencyMs: 0 }
    if (r.status === 429) return { provider: 'AbuseIPDB', live: false, status: 'info', summary: 'AbuseIPDB rate limit reached (free tier: 1,000/day) — retry later', details: [], latencyMs: 0 }
    if (!r.ok) return null
    const j = await r.json()
    const d = j?.data
    if (!d) return null
    const conf = d.abuseConfidenceScore ?? 0
    return {
      provider: 'AbuseIPDB', live: true, status: conf >= 55 ? 'malicious' : conf >= 25 ? 'suspicious' : conf >= 1 ? 'info' : 'clean',
      summary: conf >= 55
        ? `High abuse confidence (${conf}/100) from ${d.totalReports ?? 0} community reports`
        : conf >= 25
          ? `Moderate abuse reports (${conf}/100) — verify before trusting`
          : conf >= 1
            ? `Low abuse confidence (${conf}/100) from ${d.totalReports ?? 0} report${d.totalReports === 1 ? '' : 's'} — a caution, not a verdict`
            : `No abuse reported (${conf}/100) by the AbuseIPDB community`,
      details: [
        { k: 'Abuse confidence', v: `${conf}/100${conf >= 55 ? ' — HIGH' : conf >= 25 ? ' — caution' : ''}` },
        { k: 'Reports (90d)', v: String(d.totalReports ?? 0) },
        { k: 'Distinct reporters', v: String(d.numDistinctUsers ?? '—') },
        { k: 'Usage type', v: d.usageType ?? '—' },
        { k: 'ISP / domain', v: `${d.isp ?? '—'}${d.domain ? ` · ${d.domain}` : ''}` },
        { k: 'Location', v: `${d.city ?? '—'}, ${d.countryName ?? d.countryCode ?? '—'}` },
        { k: 'Last reported', v: d.lastReportedAt ?? '—' },
      ],
      latencyMs: 0, raw: truncateRaw(d),
    }
  } catch { return null }
}

async function pDns(host: string): Promise<{ card: LiveProviderResult; data: RealDns } | null> {
  try {
    const grab = async (type: string) => {
      const r = await xfetch(`https://dns.google/resolve?name=${encodeURIComponent(host)}&type=${type}`, {}, 4500)
      const j = await r.json()
      return ((j.Answer ?? []) as Array<{ type: number; data: string }>).map((x) => x.data)
    }
    const [a, aaaa, mx] = await Promise.all([grab('A'), grab('AAAA'), grab('MX')])
    const data: RealDns = { resolved: a.length > 0 || aaaa.length > 0, a: a.slice(0, 6), aaaa: aaaa.slice(0, 3), mx: mx.slice(0, 4) }
    return {
      card: {
        provider: 'Google DNS (DoH)', live: true, status: data.resolved ? 'info' : 'suspicious',
        summary: data.resolved
          ? `Resolves${data.a.length ? ` to ${data.a.join(', ')}` : ''}${data.mx.length ? ` — mail via ${data.mx.length} MX record${data.mx.length > 1 ? 's' : ''}` : ''}`
          : 'Does not resolve (NXDOMAIN / dead) — common for sinkholed, expired or rotated infrastructure',
        details: [
          { k: 'A', v: data.a.length ? data.a.join(', ') : '—' },
          { k: 'AAAA', v: data.aaaa.length ? data.aaaa.join(', ') : '—' },
          { k: 'MX', v: data.mx.length ? data.mx.join(' · ') : '—' },
        ],
        latencyMs: 0,
      },
      data,
    }
  } catch { return null }
}

async function pRdap(host: string): Promise<{ card: LiveProviderResult; data: RealDomainAge } | null> {
  try {
    // .com/.net via Verisign RDAP; everything else via the rdap.org bootstrap redirect
    const lowerHost = host.toLowerCase()
    const url = /\.com$|\.net$/.test(lowerHost)
      ? `https://rdap.verisign.com/${lowerHost.endsWith('.com') ? 'com' : 'net'}/v1/domain/${encodeURIComponent(lowerHost)}`
      : `https://rdap.org/domain/${encodeURIComponent(lowerHost)}`
    const r = await xfetch(url, {}, 7000)
    if (r.status === 404) return { card: { provider: 'RDAP (WHOIS)', live: true, status: 'suspicious', summary: 'Domain is NOT registered (or was just dropped) — no authoritative registration record', details: [{ k: 'Registered', v: 'no record found' }], latencyMs: 0 }, data: { created: null, registrar: null, ageDays: null, statuses: ['not found'] } }
    if (!r.ok) return null
    const j = await r.json()
    const created = Array.isArray(j.events) ? j.events.find((e: { eventAction: string }) => e.eventAction === 'registration')?.eventDate ?? null : null
    const registrar = Array.isArray(j.entities)
      ? j.entities.find((e: { roles: string[] }) => e.roles?.includes('registrar'))?.vcardArray?.[1]?.find((f: string[]) => f[0] === 'fn')?.[3] ?? null
      : null
    const ageDays = created ? Math.floor((Date.now() - new Date(created).getTime()) / 86_400_000) : null
    const data: RealDomainAge = { created, registrar, ageDays, statuses: (j.status ?? []).slice(0, 5) }
    const status: ProviderResult['status'] = ageDays !== null && ageDays <= 30 ? 'suspicious' : ageDays !== null && ageDays <= 120 ? 'info' : 'info'
    return {
      card: {
        provider: 'RDAP (WHOIS)', live: true, status,
        summary: ageDays === null
          ? `Registration data present (created ${created ?? 'unknown'})`
          : ageDays <= 30
            ? `Registered only ${ageDays} days ago — FRESH infrastructure, the classic phishing/malware signal`
            : ageDays <= 400
              ? `Domain age ${ageDays} days — relatively young; check history before trusting`
              : `Long-lived domain (${Math.floor(ageDays / 365)}y ${Math.floor((ageDays % 365) / 30)}mo) — age lends credibility`,
        details: [
          { k: 'Created', v: created ?? '—' },
          { k: 'Age', v: ageDays !== null ? `${ageDays} days` : '—' },
          { k: 'Registrar', v: registrar ?? '—' },
          { k: 'Status flags', v: data.statuses.length ? data.statuses.join(', ') : '—' },
        ],
        latencyMs: 0, raw: truncateRaw({ created, registrar, statuses: j.status }),
      },
      data,
    }
  } catch { return null }
}

async function pCrtsh(host: string): Promise<LiveProviderResult | null> {
  try {
    const r = await xfetch(`https://crt.sh/?q=%25.${encodeURIComponent(host)}&output=json`, {}, 5000)
    if (!r.ok) return null
    const arr = await r.json()
    if (!Array.isArray(arr)) return null
    const dates = arr.map((c: { entry_timestamp: string }) => c.entry_timestamp).sort()
    const first = dates[0]
    const issuers = Array.from(new Set(arr.slice(-40).map((c: { issuer_name: string }) => String(c.issuer_name).match(/O=([^,]+)/)?.[1] ?? 'unknown'))).slice(0, 4)
    const ageDays = first ? Math.floor((Date.now() - new Date(first).getTime()) / 86_400_000) : null
    return {
      provider: 'crt.sh Certificate History', live: true, status: 'info',
      summary: `${arr.length} certificate${arr.length === 1 ? '' : 's'} logged — first seen ${first ? `${ageDays} days ago (${first.slice(0, 10)})` : '—'}`,
      details: [
        { k: 'Certificates', v: String(arr.length) },
        { k: 'First cert', v: first ? first.slice(0, 10) : '—' },
        { k: 'Recent issuers', v: issuers.join(' · ') || '—' },
      ],
      latencyMs: 0,
    }
  } catch { return null }
}

async function pOpenPhish(indicator: string, host: string): Promise<LiveProviderResult | null> {
  try {
    const feed = await getOpenPhish()
    const urlHit = indicator.startsWith('http') && feed.urls.has(indicator)
    const hostHit = feed.hosts.has(host)
    if (!urlHit && !hostHit) return null
    return {
      provider: 'OpenPhish', live: true, status: 'malicious',
      summary: urlHit
        ? 'URL is on the live OpenPhish phishing feed (active phishing page right now)'
        : 'Host appears on the live OpenPhish phishing feed — currently hosting phishing content',
      details: [
        { k: 'Feed', v: 'openphish.com community feed (real-time)' },
        { k: 'Match', v: urlHit ? 'exact URL' : 'hostname' },
        { k: 'Advice', v: 'block + purge mail + reset any credentials entered on it' },
      ],
      latencyMs: 0,
    }
  } catch { return null }
}

// ---------- VirusTotal (optional key) ----------

function vtStatsCard(provider: string, stats: Record<string, number>, kindLabel: string, extra: Array<{ k: string; v: string }>, raw: unknown): LiveProviderResult {
  const mal = stats.malicious ?? 0
  const sus = stats.suspicious ?? 0
  const total = mal + sus + (stats.harmless ?? 0) + (stats.undetected ?? 0)
  const status: ProviderResult['status'] = mal >= 5 ? 'malicious' : mal + sus >= 1 ? 'suspicious' : 'clean'
  return {
    provider, live: true, status,
    summary: total
      ? mal >= 5
        ? `${mal}/${total} engines flag this ${kindLabel} as malicious`
        : mal + sus >= 1
          ? `Only ${mal + sus}/${total} engines flag it — weak / mixed signal`
          : `0/${total} detections — not flagged by any engine`
      : 'No analysis statistics returned',
    details: [
      { k: 'Detections', v: `${mal} malicious · ${sus} suspicious / ${total}` },
      ...extra,
    ],
    latencyMs: 0, raw: truncateRaw(raw),
  }
}

async function pVt(kind: IocKind, value: string, key: string): Promise<LiveProviderResult | null> {
  if (!key || !takeToken('vt', 4)) return null
  try {
    let path = ''
    let label = kind.toLowerCase()
    if (kind === 'IP') path = `ip_addresses/${value}`
    else if (kind === 'Domain') path = `domains/${value}`
    else if (kind === 'Hash') path = `files/${value}`
    else if (kind === 'URL') {
      const id = Buffer.from(value).toString('base64').replace(/=+$/, '')
      path = `urls/${id}`
      label = 'url'
    } else return null
    const r = await xfetch(`https://www.virustotal.com/api/v3/${path}`, { headers: { 'x-apikey': key } }, 7000)
    if (!r.ok) {
      if (r.status === 404) return { provider: 'VirusTotal', live: true, status: 'clean', summary: 'Not in the VirusTotal corpus (never submitted / fresh indicator)', details: [{ k: 'Note', v: 'absence of data ≠ safe — fresh infrastructure is common' }], latencyMs: 0 }
      if (r.status === 401 || r.status === 403) return { provider: 'VirusTotal', live: false, status: 'info', summary: 'API key rejected — re-check the VirusTotal key in the "API keys" panel', details: [], latencyMs: 0 }
      if (r.status === 429) return { provider: 'VirusTotal', live: false, status: 'info', summary: 'VirusTotal free-tier rate limit reached (4 lookups/min) — retry in about a minute', details: [], latencyMs: 0 }
      return null
    }
    const j = await r.json()
    const attrs = j?.data?.attributes ?? {}
    const stats = attrs.last_analysis_stats ?? {}
    const extra: Array<{ k: string; v: string }> = [{ k: 'Last scanned', v: attrs.last_analysis_date ? new Date(attrs.last_analysis_date * 1000).toISOString().slice(0, 10) : '—' }]
    if (kind === 'Hash') {
      const cls = attrs.popular_threat_classification?.suggested_threat_label
      if (cls) extra.push({ k: 'Family label', v: cls })
      const names = (attrs.names ?? []).slice(0, 3)
      if (names.length) extra.push({ k: 'Also known as', v: names.join(', ') })
    }
    if (kind === 'IP' && attrs.country) extra.push({ k: 'VT country', v: attrs.country })
    if (kind === 'IP' && typeof attrs.reputation === 'number') extra.push({ k: 'VT reputation', v: String(attrs.reputation) })
    if (kind === 'Domain' && attrs.categories) extra.push({ k: 'Categories', v: Object.values(attrs.categories).slice(0, 3).join(', ') })
    return vtStatsCard('VirusTotal', stats, label, extra, { stats, id: j?.data?.id, label: attrs.popular_threat_classification?.suggested_threat_label })
  } catch { return null }
}

// ---------- NVD / EPSS (CVE) ----------

function cvssSeverity(score: number | null): string {
  if (score === null) return '—'
  if (score >= 9) return 'Critical'
  if (score >= 7) return 'High'
  if (score >= 4) return 'Medium'
  return 'Low'
}

async function pNvd(cve: string): Promise<{ card: LiveProviderResult; data: RealCve } | null> {
  if (!takeToken('nvd', 4)) return null
  try {
    const r = await xfetch(`https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${encodeURIComponent(cve)}`, {}, 9000)
    if (!r.ok) return null
    const j = await r.json()
    const v = j?.vulnerabilities?.[0]?.cve
    if (!v) return { card: { provider: 'NVD (NIST)', live: true, status: 'info', summary: 'CVE id exists in syntax but has no NVD record (rejected/reserved)', details: [{ k: 'Record', v: 'not published' }], latencyMs: 0 }, data: { id: cve, cvss: null, cvssVector: '', severity: '—', published: '', updated: '', kev: false, kevAdded: null, epss: null, epssPercentile: null, description: 'No published NVD record for this identifier.', refs: [], cwe: '' } }
    const desc = (v.descriptions ?? []).find((d: { lang: string }) => d.lang === 'en')?.value ?? ''
    const v31 = (v.metrics?.cvssMetricV31 ?? v.metrics?.cvssMetricV30 ?? [])[0]?.cvssData
    const v2 = (v.metrics?.cvssMetricV2 ?? [])[0]?.cvssData
    const cvss = v31?.baseScore ?? v2?.baseScore ?? null
    const kev = !!v.cisaExploitAdd
    const data: RealCve = {
      id: v.id, cvss, cvssVector: v31?.vectorString ?? v2?.vectorString ?? '',
      severity: cvssSeverity(cvss),
      published: v.published?.slice(0, 10) ?? '', updated: v.lastModified?.slice(0, 10) ?? '',
      kev, kevAdded: v.cisaExploitAdd?.slice(0, 10) ?? null,
      epss: null, epssPercentile: null,
      description: desc.length > 600 ? desc.slice(0, 600) + ' …' : desc,
      refs: (v.references ?? []).map((x: { url: string }) => x.url).slice(0, 5),
      cwe: (v.weaknesses ?? [])[0]?.description?.[0]?.value ?? '—',
    }
    return {
      card: {
        provider: 'NVD (NIST)', live: true, status: kev ? 'malicious' : (cvss ?? 0) >= 9 ? 'suspicious' : 'info',
        summary: `${data.severity} (CVSS ${cvss ?? '—'}) — ${kev ? 'ON the CISA Known Exploited Vulnerabilities catalog — exploited IN THE WILD' : desc.slice(0, 110)}`,
        details: [
          { k: 'CVSS v3.1', v: `${cvss ?? '—'} ${data.cvssVector ?? ''}` },
          { k: 'CISA KEV', v: kev ? `LISTED — added ${data.kevAdded}` : 'not listed' },
          { k: 'CWE', v: data.cwe },
          { k: 'Published / updated', v: `${data.published} / ${data.updated}` },
        ],
        latencyMs: 0, raw: truncateRaw(v, 1800),
      },
      data,
    }
  } catch { return null }
}

async function pEpss(cve: string): Promise<{ card: LiveProviderResult | null; epss: number | null; pct: number | null }> {
  try {
    const r = await xfetch(`https://api.first.org/data/v1/epss?cve=${encodeURIComponent(cve)}`, {}, 6000)
    const j = await r.json()
    const d = j?.data?.[0]
    const epss = d ? Number(d.epss) : null
    const pct = d ? Number(d.percentile) : null
    if (epss === null || Number.isNaN(epss)) return { card: null, epss: null, pct: null }
    const p = Math.round(epss * 1000) / 10
    const card: LiveProviderResult = {
      provider: 'FIRST EPSS', live: true, status: p >= 30 ? 'malicious' : p >= 10 ? 'suspicious' : 'info',
      summary: `${p}% probability of exploitation in the next 30 days (percentile ${pct !== null && !Number.isNaN(pct) ? Math.round(pct * 100) : '—'})`,
      details: [
        { k: 'EPSS score', v: `${epss}` },
        { k: 'Percentile', v: pct !== null && !Number.isNaN(pct) ? `${Math.round(pct * 100)}% of all CVEs score lower` : '—' },
        { k: 'Model', v: 'FIRST.org — machine-learned from real-world exploit telemetry' },
      ],
      latencyMs: 0,
    }
    return { card, epss, pct }
  } catch { return { card: null, epss: null, pct: null } }
}

// ---------- live orchestration ----------

export function intelCapabilities(): IntelCapabilities {
  const virustotal = !!getIntelKey('virustotal')
  const abuseipdb = !!getIntelKey('abuseipdb')
  return {
    virustotal, abuseipdb,
    otx: true, // keyless live; OTX_API_KEY only raises rate limits
    greynoise: true, // community endpoint keyless; key raises limits
    coverage: virustotal && abuseipdb ? 'full' : virustotal || abuseipdb ? 'partial' : 'keyless',
  }
}

interface LiveCore {
  score: number
  signals: string[]
  breakdown: Array<{ label: string; points: number }>
  providers: LiveProviderResult[]
  geo?: RealGeo
  dns?: RealDns
  domainAge?: RealDomainAge
  shodan?: RealShodan
  cve?: RealCve
  anyLive: boolean
}

// parse the "X malicious · Y suspicious / Z" detail line off a VT card
function vtDetections(card: LiveProviderResult): { mal: number; sus: number; total: number } {
  const m = /(\d+) malicious · (\d+) suspicious \/ (\d+)/.exec(card.details.find((d) => d.k === 'Detections')?.v ?? '')
  return m ? { mal: Number(m[1]), sus: Number(m[2]), total: Number(m[3]) } : { mal: 0, sus: 0, total: 0 }
}

async function runLive(query: string, kind: IocKind, caps: IntelCapabilities): Promise<LiveCore> {
  const providers: LiveProviderResult[] = []
  const signals: string[] = []
  const breakdown: Array<{ label: string; points: number }> = []
  let score = 0
  const out: LiveCore = { score: 0, signals, breakdown, providers, anyLive: false }
  const addScore = (label: string, points: number) => {
    if (points > 0) { score += points; breakdown.push({ label, points }) }
  }

  const host = kind === 'URL' ? hostOf(query) : kind === 'Email' ? (query.split('@')[1] ?? '') : query

  const push = (p: LiveProviderResult | null) => { if (p) providers.push(p) }

  if (kind === 'IP' || kind === 'IPv6') {
    const isV4 = kind === 'IP'
    const [geo, shodan, tor, feodo, firehol, ipsum, dshield, sfs, blde, proxychk, abuse, vt, otx, gn] = await Promise.allSettled([
      pIpApi(query),
      isV4 ? pShodan(query) : Promise.resolve(null),
      isV4 ? pTor(query) : Promise.resolve(null),
      isV4 ? pFeodo(query) : Promise.resolve(null),
      isV4 ? pFirehol(query) : Promise.resolve(null),
      isV4 ? pIpsum(query) : Promise.resolve(null),
      isV4 ? pDshield(query) : Promise.resolve(null),
      isV4 ? pStopForumSpam(query) : Promise.resolve(null),
      isV4 ? pBlocklistDe(query) : Promise.resolve(null),
      isV4 ? pProxyCheck(query) : Promise.resolve(null),
      caps.abuseipdb ? pAbuseIpdb(query, getIntelKey('abuseipdb') ?? '') : Promise.resolve(null),
      caps.virustotal ? pVt(kind, query, getIntelKey('virustotal') ?? '') : Promise.resolve(null),
      isV4 ? pOtx('IP', query) : Promise.resolve(null),
      isV4 ? pGreyNoise(query, getIntelKey('greynoise') ?? '') : Promise.resolve(null),
    ])
    if (geo.status === 'fulfilled' && geo.value) {
      push(geo.value)
      try { const raw = JSON.parse(geo.value.raw ?? '{}'); out.geo = { city: raw.city ?? '—', country: raw.country ?? '—', isp: raw.isp ?? '—', asn: raw.as ?? '—', org: raw.org ?? '—', proxy: !!raw.proxy, hosting: !!raw.hosting } } catch { /* raw truncation edge */ }
    }
    if (shodan.status === 'fulfilled' && shodan.value) {
      push(shodan.value.card); out.shodan = shodan.value.data
      if (shodan.value.data.vulns.length) { addScore(`${shodan.value.data.vulns.length} CVEs exposed on the host`, Math.min(20, shodan.value.data.vulns.length * 7)) }
    }
    if (tor.status === 'fulfilled' && tor.value) { push(tor.value); signals.push('Tor exit node (official Tor Project list)'); addScore('Tor exit node', 22) }
    if (feodo.status === 'fulfilled' && feodo.value) { push(feodo.value); signals.push('Live botnet C2 (Feodo Tracker)'); addScore('Live botnet C2 (Feodo Tracker)', 72) }
    if (firehol.status === 'fulfilled' && firehol.value) { push(firehol.value); signals.push('Criminal blocklist (FireHOL level-1)'); addScore('Criminal blocklist (FireHOL L1)', 62) }
    if (ipsum.status === 'fulfilled' && ipsum.value) {
      push(ipsum.value)
      const lvl = Number(/on (\d+) public blocklists?/.exec(ipsum.value.summary)?.[1] ?? 1)
      const pts = lvl >= 5 ? 70 : lvl === 4 ? 55 : lvl === 3 ? 40 : lvl === 2 ? 18 : 8
      signals.push(`On ${lvl} public blocklist${lvl === 1 ? '' : 's'} (ipsum aggregate)`)
      addScore(`ipsum: ${lvl} blocklists`, pts)
    }
    if (dshield.status === 'fulfilled' && dshield.value) {
      push(dshield.value)
      const feeds = Number(dshield.value.details.find((d) => d.k === 'Threat feeds')?.v ?? 0)
      const attacks = Number(dshield.value.details.find((d) => d.k === 'Attack events')?.v ?? 0)
      if (feeds >= 1) addScore(`dShield: ${feeds} threat feed${feeds > 1 ? 's' : ''}`, Math.min(32, feeds * 8))
      if (attacks >= 100) addScore(`dShield: ${attacks} attack events`, 15)
    }
    if (sfs.status === 'fulfilled' && sfs.value) {
      push(sfs.value)
      const freq = Number(sfs.value.details.find((d) => d.k === 'Reports')?.v ?? 0)
      if (freq >= 25) addScore(`StopForumSpam: ${freq} reports`, 25)
      else if (freq >= 5) addScore(`StopForumSpam: ${freq} reports`, 12)
      else if (freq >= 1) addScore('StopForumSpam: listed', 6)
    }
    if (blde.status === 'fulfilled' && blde.value) {
      push(blde.value)
      const reports = Number(blde.value.details.find((d) => d.k === 'Reports')?.v ?? 0)
      if (reports > 0) { addScore(`blocklist.de: ${reports} abuse reports`, 14); signals.push(`Abuse reports on blocklist.de (${reports})`) }
    }
    if (proxychk.status === 'fulfilled' && proxychk.value) {
      push(proxychk.value)
      const risk = Number(proxychk.value.details.find((d) => d.k === 'Risk score')?.v ?? '0/100') || 0
      const proxy = /yes/.test(proxychk.value.details.find((d) => d.k === 'Proxy / VPN')?.v ?? 'no')
      if (risk >= 66) addScore(`ProxyCheck risk ${risk}/100`, 30)
      else if (risk >= 34) addScore(`ProxyCheck risk ${risk}/100`, 15)
      else if (risk > 0) addScore(`ProxyCheck risk ${risk}/100`, 6)
      if (proxy) addScore('Active proxy/VPN endpoint', 8)
    }
    if (abuse.status === 'fulfilled' && abuse.value) {
      push(abuse.value)
      const conf = Number(/(\d+)\/100/.exec(abuse.value.details.find((d) => d.k === 'Abuse confidence')?.v ?? '')?.[1] ?? 0)
      if (conf >= 55) { addScore(`AbuseIPDB confidence ${conf}/100`, 35); signals.push('High AbuseIPDB abuse confidence') }
      else if (conf >= 25) { addScore(`AbuseIPDB confidence ${conf}/100`, 12); signals.push(`AbuseIPDB abuse confidence ${conf}%`) }
      else if (conf >= 1) { addScore(`AbuseIPDB low confidence ${conf}/100`, 5); signals.push(`AbuseIPDB: ${conf}% abuse confidence — a caution, not a verdict`) }
    }
    if (vt.status === 'fulfilled' && vt.value) {
      push(vt.value)
      const { mal, sus } = vtDetections(vt.value)
      if (mal >= 5) { addScore(`VirusTotal: ${mal} engines malicious`, 45 + Math.min(20, mal)); signals.push(`VirusTotal: ${mal} engines flag this as malicious`) }
      else if (mal >= 1) { addScore(`VirusTotal: ${mal} engine${mal > 1 ? 's' : ''} flagged`, 18); signals.push(`VirusTotal: ${mal} engine${mal > 1 ? 's' : ''} flag this as malicious`) }
      else if (sus >= 1) addScore('VirusTotal: suspicious-only votes', 8)
    }
    if (otx.status === 'fulfilled' && otx.value) {
      push(otx.value)
      const pulses = Number(otx.value.details.find((d) => d.k === 'Pulses')?.v ?? 0)
      if (pulses >= 3) { addScore(`OTX: ${pulses} community pulses`, 40); signals.push(`Referenced in ${pulses} AlienVault OTX pulses`) }
      else if (pulses >= 1) { addScore(`OTX: ${pulses} community pulse${pulses > 1 ? 's' : ''}`, 18); signals.push(`Referenced in ${pulses} AlienVault OTX pulse${pulses > 1 ? 's' : ''}`) }
    }
    if (gn.status === 'fulfilled' && gn.value) {
      push(gn.value)
      if (gn.value.status === 'malicious') { addScore('GreyNoise: known malicious scanner', 35); signals.push('GreyNoise: confirmed malicious internet scanner') }
    }
    // honesty: never silently skip the flagship reputation sources
    if (!caps.virustotal) push(noKeyCard('VirusTotal', '92-engine verdict, community score, last-scan date — the industry-standard first check', `https://www.virustotal.com/gui/ip-address/${query}`))
    if (!caps.abuseipdb && isV4) push(noKeyCard('AbuseIPDB', 'abuse confidence score + recent community reports (e.g. "11% · 6 reports"), usage type, ISP', `https://www.abuseipdb.com/check/${query}`))
    if (!caps.greynoise && isV4) push(noKeyCard('GreyNoise', 'separates benign internet-wide scanners from targeted or known-malicious hosts', `https://viz.greynoise.io/ip/${query}`))
  } else if (kind === 'Domain' || kind === 'URL' || kind === 'Email') {
    const target = kind === 'Email' ? host : query
    const [dns, rdap, crt, phish, otx, vt] = await Promise.allSettled([
      kind === 'Email' ? Promise.resolve(null) : pDns(host),
      kind === 'Email' ? Promise.resolve(null) : pRdap(host),
      kind === 'Email' ? Promise.resolve(null) : pCrtsh(host),
      pOpenPhish(target, host),
      pOtx(kind === 'Email' ? 'Domain' : kind === 'URL' ? 'URL' : 'Domain', kind === 'Email' ? host : query),
      caps.virustotal ? pVt(kind === 'Email' ? 'Domain' : kind, kind === 'Email' ? host : query, getIntelKey('virustotal') ?? '') : Promise.resolve(null),
    ])
    if (dns.status === 'fulfilled' && dns.value) { push(dns.value.card); out.dns = dns.value.data; if (!dns.value.data.resolved) { addScore('Domain no longer resolves (dead/sinkholed)', 14); signals.push('Domain no longer resolves (dead/sinkholed)') } }
    if (rdap.status === 'fulfilled' && rdap.value) {
      push(rdap.value.card); out.domainAge = rdap.value.data
      const age = rdap.value.data.ageDays
      if (age !== null && age <= 30) { addScore(`Fresh domain — registered ${age} days ago`, 30); signals.push(`Domain registered only ${age} days ago (fresh infrastructure)`) }
      else if (age !== null && age <= 120) addScore(`Young domain (${age} days)`, 12)
    }
    if (crt.status === 'fulfilled' && crt.value) {
      push(crt.value)
      const m = /first seen (\d+) days ago/.exec(crt.value.summary)
      if (m && Number(m[1]) <= 30) { addScore(`First certificate only ${m[1]} days old`, 12); signals.push(`First certificate issued only ${m[1]} days ago`) }
    }
    if (phish.status === 'fulfilled' && phish.value) { push(phish.value); signals.push('Listed on the live OpenPhish feed'); addScore('Live phishing feed (OpenPhish)', 70) }
    if (otx.status === 'fulfilled' && otx.value) {
      push(otx.value)
      const pulses = Number(otx.value.details.find((d) => d.k === 'Pulses')?.v ?? 0)
      if (pulses >= 3) { addScore(`OTX: ${pulses} community pulses`, 40); signals.push(`Referenced in ${pulses} AlienVault OTX pulses`) }
      else if (pulses >= 1) { addScore(`OTX: ${pulses} community pulse${pulses > 1 ? 's' : ''}`, 18); signals.push(`Referenced in ${pulses} AlienVault OTX pulse${pulses > 1 ? 's' : ''}`) }
    }
    if (vt.status === 'fulfilled' && vt.value) {
      push(vt.value)
      const { mal, sus } = vtDetections(vt.value)
      if (mal >= 5) { addScore(`VirusTotal: ${mal} engines malicious`, 45 + Math.min(20, mal)); signals.push(`VirusTotal: ${mal} engines flag this as malicious`) }
      else if (mal >= 1) { addScore(`VirusTotal: ${mal} engine${mal > 1 ? 's' : ''} flagged`, 18); signals.push(`VirusTotal: ${mal} engine${mal > 1 ? 's' : ''} flag this as malicious`) }
      else if (sus >= 1) addScore('VirusTotal: suspicious-only votes', 8)
    }
    if (!caps.virustotal) push(noKeyCard('VirusTotal', '92-engine verdict, categories, DNS history, subdomains', `https://www.virustotal.com/gui/${kind === 'URL' ? `search/${encodeURIComponent(query)}` : `domain/${host}`}`))
  } else if (kind === 'Hash') {
    const [hl, vt] = await Promise.allSettled([
      pHashLookup(query),
      caps.virustotal ? pVt('Hash', query, getIntelKey('virustotal') ?? '') : Promise.resolve(null),
    ])
    if (hl.status === 'fulfilled' && hl.value) {
      push(hl.value)
      if (hl.value.status === 'malicious') { addScore('Known-malicious file (CIRCL datasets)', 60); signals.push('Known-malicious per CIRCL hashlookup') }
      else if (hl.value.status === 'clean') signals.push('Known-good file (NSRL / trusted installers)')
    }
    if (vt.status === 'fulfilled' && vt.value) {
      push(vt.value)
      const { mal } = vtDetections(vt.value)
      if (mal >= 2) { addScore(`VirusTotal: ${mal} engines detect malware`, 70); signals.push('VirusTotal: malware detection consensus') }
      else if (mal === 1) { addScore('VirusTotal: 1 engine flagged', 25); signals.push('VirusTotal: single-engine detection — often a generic heuristic') }
      else signals.push('Hash known to VirusTotal with 0 detections')
      const label = vt.value.details.find((d) => d.k === 'Family label')?.v
      if (label) signals.push(`Family: ${label}`)
    } else if (!caps.virustotal) {
      push(noKeyCard('VirusTotal', 'engine detections, malware family labels, first/last submission', `https://www.virustotal.com/gui/file/${query}`))
    }
  } else if (kind === 'CVE') {
    const [nvd, epss] = await Promise.allSettled([pNvd(query), pEpss(query)])
    if (nvd.status === 'fulfilled' && nvd.value) { push(nvd.value.card); out.cve = { ...nvd.value.data } }
    if (epss.status === 'fulfilled' && epss.value.card) { push(epss.value.card); if (out.cve) { out.cve.epss = epss.value.epss; out.cve.epssPercentile = epss.value.pct } }
    if (out.cve) {
      if (out.cve.kev) { addScore('CISA KEV — exploited in the wild', 60); signals.push('CISA KEV — known exploited in the wild') }
      if (out.cve.epss !== null && out.cve.epss >= 0.5) { addScore(`EPSS ≥ 50% (${Math.round(out.cve.epss * 1000) / 10}%)`, 30); signals.push(`EPSS ≥ 50% (${Math.round(out.cve.epss * 1000) / 10}%)`) }
      else if (out.cve.epss !== null && out.cve.epss >= 0.15) addScore(`EPSS ${Math.round(out.cve.epss * 1000) / 10}%`, 12)
      else if (out.cve.epss === 0) signals.push('EPSS ~0% — no observed exploitation')
    }
  }

  out.anyLive = providers.some((p) => p.live)
  out.score = Math.max(0, Math.min(100, Math.round(score)))
  return out
}

// ---------- curated / scenario merge ----------

function curatedHits(query: string): Ioc[] {
  const q = query.trim()
  if (!q) return []
  return IOCS.filter((i) => matchesCuratedIoc(q, i))
}

const ENGINE_BAD_IPS = new Set<string>(EXTERNAL_IPS)
const ENGINE_BAD_DOMAINS = new Set<string>(MALICIOUS_DOMAINS)

function verdictFromScore(score: number): Verdict {
  if (score >= 70) return 'Malicious'
  if (score >= 35) return 'Suspicious'
  if (score >= 12) return 'Low Risk'
  return 'No Hits'
}

function deepLinksFor(kind: IocKind, query: string): Array<{ label: string; url: string }> {
  const vt = 'https://www.virustotal.com/gui/'
  switch (kind) {
    case 'IP':
    case 'IPv6':
      return [
        { label: 'VirusTotal', url: `${vt}ip-address/${query}` },
        { label: 'AbuseIPDB', url: `https://www.abuseipdb.com/check/${query}` },
        { label: 'Shodan', url: `https://www.shodan.io/host/${query}` },
        { label: 'OTX', url: `https://otx.alienvault.com/indicator/ip/${query}` },
      ]
    case 'Domain':
    case 'Email': {
      const d = kind === 'Email' ? query.split('@')[1] ?? '' : query
      return [
        { label: 'VirusTotal', url: `${vt}domain/${d}` },
        { label: 'OTX', url: `https://otx.alienvault.com/indicator/domain/${d}` },
        { label: 'urlscan.io', url: `https://urlscan.io/domain/${d}` },
      ]
    }
    case 'URL':
      return [
        { label: 'VirusTotal', url: `${vt}search/${encodeURIComponent(query)}` },
        { label: 'urlscan.io', url: `https://urlscan.io/search/#${encodeURIComponent(query)}` },
      ]
    case 'Hash': {
      const algo = query.length === 64 ? 'sha256' : query.length === 40 ? 'sha1' : 'md5'
      return [
        { label: 'VirusTotal', url: `${vt}file/${query}` },
        { label: 'MalwareBazaar', url: `https://bazaar.abuse.ch/browse.php?search=${algo}:${query}` },
      ]
    }
    case 'CVE':
      return [
        { label: 'NVD', url: `https://nvd.nist.gov/vuln/detail/${query}` },
        { label: 'CISA KEV', url: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog' },
      ]
    default:
      return []
  }
}

// ---------- main entry ----------

export async function lookupIntel(rawQuery: string, relatedAlerts: RelatedAlert[]): Promise<LookupResult> {
  const t0 = Date.now()
  const query = rawQuery.trim()
  const kind = detectIocKind(query)
  const caps = intelCapabilities()
  const hits = curatedHits(query)
  const hostile =
    (kind === 'IP' && ENGINE_BAD_IPS.has(query)) ||
    ((kind === 'Domain' || kind === 'URL' || kind === 'Email') && ENGINE_BAD_DOMAINS.has(hostOf(kind === 'Email' ? `http://${query.split('@')[1] ?? query}` : query)))

  const sim = enrichIoc(query, [])
  const simProviders: LiveProviderResult[] = sim.providers.map((p) => ({ ...p, live: false, pill: 'sim' }))

  // unparseable / internal — the simulator already handles both as teaching moments
  if (kind === 'Unknown' || (kind === 'IP' && isInternalIp(query))) {
    return {
      ...sim,
      geo: undefined,
      providers: simProviders,
      live: false, degraded: false,
      elapsedMs: Date.now() - t0,
      capabilities: caps,
      signals: [],
      scoreBreakdown: [],
      coverage: caps.coverage,
      coverageNote: kind === 'Unknown' ? 'Input could not be parsed as an indicator type.' : 'Internal RFC 1918 space — external reputation lookups do not apply.',
      deepLinks: [],
      relatedAlerts: relatedAlerts.length ? relatedAlerts : sim.relatedAlerts,
    }
  }

  const capsKey = `${+caps.virustotal}${+caps.abuseipdb}${+caps.otx}${+caps.greynoise}`
  const liveCacheKey = `live:${kind}:${query.toLowerCase()}:${capsKey}`
  let live: LiveCore
  try {
    const hit = memGet<LiveCore>(liveCacheKey)
    if (hit) {
      live = hit
    } else {
      live = await runLive(query, kind, caps)
      if (live.anyLive) memSet(liveCacheKey, live, 5 * 60_000)
    }
  } catch {
    live = { score: 0, signals: [], breakdown: [], providers: [], anyLive: false }
  }

  const degraded = !live.anyLive

  // ---- combined verdict ----
  const scoreBreakdown = live.breakdown.map((b) => ({ ...b }))
  const rawLiveSum = scoreBreakdown.reduce((sum, b) => sum + b.points, 0)
  let score = live.score
  if (rawLiveSum > score) {
    scoreBreakdown.push({ label: 'Score cap (max 100)', points: score - rawLiveSum })
  }
  const signals = [...live.signals]
  if (hits.length > 0 && hits[0].confidence === 'High') {
    // platform intel ground truth (scenario campaigns) — authoritative
    if (score < 88) {
      scoreBreakdown.push({ label: 'Platform intel feed floor (High)', points: 88 - score })
      score = 88
    }
    signals.push('Platform intel feed: high-confidence hostile indicator')
  } else if (hits.length > 0 && hits[0].confidence === 'Medium') {
    if (score < 58) {
      scoreBreakdown.push({ label: 'Platform intel feed floor (Medium)', points: 58 - score })
      score = 58
    }
    signals.push('Platform intel feed: medium-confidence match')
  }
  // scenario coherence: engine-linked hostile infra stays at least Suspicious
  if ((hostile || hits.length > 0) && score < 45 && kind !== 'CVE') {
    scoreBreakdown.push({ label: 'Engine scenario hostile floor', points: 45 - score })
    score = 45
    signals.push('Engine scenario flags this indicator as hostile infrastructure')
  }
  const verdict: Verdict = kind === 'CVE'
    ? (live.cve?.kev ? 'Malicious' : (live.cve?.epss ?? 0) >= 0.3 || (live.cve?.cvss ?? 0) >= 9 ? 'Suspicious' : 'Low Risk')
    : verdictFromScore(score)

  // ---- honest coverage statement: which key-required sources were NOT queried ----
  const missing: string[] = []
  if (!caps.virustotal) missing.push('VirusTotal')
  if (!caps.abuseipdb && (kind === 'IP' || kind === 'IPv6')) missing.push('AbuseIPDB')
  const coverageNote = missing.length === 0
    ? 'Full reputation coverage — VirusTotal, AbuseIPDB, OTX and GreyNoise all queried live.'
    : `LIMITED coverage — ${missing.join(' + ')} not queried (no key; set ${missing.map((m) => m === 'VirusTotal' ? 'VIRUSTOTAL_API_KEY' : 'ABUSEIPDB_API_KEY').join(' / ')} in Vercel or API keys panel). OTX + GreyNoise queried keyless. Score uses keyless feeds only${verdict === 'No Hits' ? '; this indicator may still be flagged on the sources below' : ''}.`

  // ---- providers: live first, then SIM cards when they add scenario context ----
  const providers: LiveProviderResult[] = [...live.providers]
  if (hits.length > 0 || hostile || degraded || kind === 'Email') providers.push(...simProviders)

  // ---- recommendations & tip ----
  let recommendations = recommendationsFor(verdict, kind)
  if (kind === 'CVE') {
    recommendations = live.cve?.kev
      ? [
          'KEV-listed: patch within the CISA deadline — this is exploited NOW, not theoretically',
          'Check your attack surface: is any asset running the affected version? (Shodan / EASM scan)',
          'Apply vendor mitigations immediately if patching cannot happen today',
        ]
      : [
          'Cross-check EPSS: high probability = prioritise, low = schedule normally despite scary CVSS',
          'Verify the affected component actually exists in your estate before alarming anyone',
          'Track vendor advisories — CVSS alone never sets patch priority',
        ]
  }
  const tip = kind === 'CVE'
    ? 'Teaching point: CVSS measures impact in the abstract, EPSS measures exploitation in reality, KEV means it is happening NOW. Priority = KEV > EPSS > CVSS — never patch purely by CVSS order.'
    : tipFor(verdict, kind)

  return {
    query, kind, verdict, score,
    known: hits.length > 0,
    curatedHits: hits,
    internal: false,
    geo: live.geo,
    dns: live.dns,
    domainAge: live.domainAge,
    shodan: live.shodan,
    cve: live.cve,
    providers,
    recommendations,
    relatedAlerts: relatedAlerts,
    tip,
    live: live.anyLive,
    degraded,
    elapsedMs: Date.now() - t0,
    capabilities: caps,
    signals,
    scoreBreakdown,
    coverage: caps.coverage,
    coverageNote,
    deepLinks: deepLinksFor(kind, kind === 'Email' ? query.split('@')[1] ?? query : query),
  }
}
