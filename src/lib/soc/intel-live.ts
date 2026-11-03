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
//   · Google DNS (DoH)      — real A / AAAA / MX resolution      (Domain/URL/Email)
//   · RDAP                  — real registration date / registrar (Domain/URL)
//   · crt.sh                — certificate transparency history   (Domain/URL)
//   · OpenPhish community   — live phishing URL feed             (Domain/URL/Email)
//   · NVD                   — real CVE records incl. CISA KEV    (CVE)
//   · FIRST EPSS            — real exploitation probability      (CVE)
// Optional (API key in .env):
//   · VirusTotal v3         — VIRUSTOTAL_API_KEY   (IP/Domain/URL/Hash)
//   · AbuseIPDB v2          — ABUSEIPDB_API_KEY    (IP)
//
// Blocklists & results are cached in memory with TTLs; every provider
// runs under a hard timeout so one slow source never blocks the page.
// The deterministic simulator (intel-enrich.ts) is kept as fallback and
// as the scenario layer for engine-linked hostile indicators — its cards
// are clearly labelled SIM while live data is labelled LIVE.
// ============================================================

import { IOCS, type Ioc } from './intel'
import { EXTERNAL_IPS, MALICIOUS_DOMAINS } from './shared/ids'
import {
  enrichIoc, detectIocKind, isInternalIp,
  recommendationsFor, tipFor,
  type EnrichResult, type IocKind, type ProviderResult, type Verdict, type RelatedAlert,
} from './intel-enrich'

// ---------- wire types ----------

export interface LiveProviderResult extends ProviderResult {
  live: boolean
  raw?: string // truncated raw JSON for the expandable viewer
}

export interface IntelCapabilities {
  virustotal: boolean
  abuseipdb: boolean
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
  geo?: RealGeo
  dns?: RealDns
  domainAge?: RealDomainAge
  shodan?: RealShodan
  cve?: RealCve
}

// ---------- generic helpers ----------

const UA = 'CyberRange-SOC-Academy/1.0 (SOC analyst training platform)'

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

// TTL cache — module-level, survives across requests in the server process
const mem = new Map<string, { v: unknown; exp: number }>()
async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const hit = mem.get(key)
  if (hit && hit.exp > Date.now()) return hit.v as T
  const v = await loader()
  mem.set(key, { v, exp: Date.now() + ttlMs })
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

// ---------- provider fetchers (each returns a card or null on failure) ----------

async function pIpApi(ip: string): Promise<LiveProviderResult | null> {
  if (!takeToken('ip-api', 40)) return null
  try {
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

async function pAbuseIpdb(ip: string, key: string): Promise<LiveProviderResult | null> {
  if (!key || !takeToken('abuseipdb', 40)) return null
  try {
    const r = await xfetch(`https://api.abuseipdb.com/api/v2/check?ipAddress=${encodeURIComponent(ip)}&maxAgeInDays=90`, { headers: { Key: key, Accept: 'application/json' } })
    if (!r.ok) return null
    const j = await r.json()
    const d = j?.data
    if (!d) return null
    const conf = d.abuseConfidenceScore ?? 0
    return {
      provider: 'AbuseIPDB', live: true, status: conf >= 55 ? 'malicious' : conf >= 25 ? 'suspicious' : 'clean',
      summary: conf >= 55
        ? `High abuse confidence (${conf}/100) from ${d.totalReports ?? 0} community reports`
        : conf >= 25
          ? `Moderate abuse reports (${conf}/100) — verify before trusting`
          : `Little or no abuse reported (${conf}/100)`,
      details: [
        { k: 'Abuse confidence', v: `${conf}/100` },
        { k: 'Reports (90d)', v: String(d.totalReports ?? 0) },
        { k: 'Usage type', v: d.usageType ?? '—' },
        { k: 'Tor exit', v: d.isTor ? 'yes' : 'no' },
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
    const url = /\.com$|\.net$/i.test(host)
      ? `https://rdap.verisign.com/${host.endsWith('.com') ? 'com' : 'net'}/v1/domain/${encodeURIComponent(host)}`
      : `https://rdap.org/domain/${encodeURIComponent(host)}`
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
      if (r.status === 401 || r.status === 403) return { provider: 'VirusTotal', live: false, status: 'info', summary: 'API key rejected — check VIRUSTOTAL_API_KEY', details: [], latencyMs: 0 }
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

async function pEpss(cve: string): Promise<{ card: LiveProviderResult; epss: number | null; pct: number | null }> {
  try {
    const r = await xfetch(`https://api.first.org/data/v1/epss?cve=${encodeURIComponent(cve)}`, {}, 6000)
    const j = await r.json()
    const d = j?.data?.[0]
    const epss = d ? Number(d.epss) : null
    const pct = d ? Number(d.percentile) : null
    if (epss === null || Number.isNaN(epss)) return { card: null as unknown as LiveProviderResult, epss: null, pct: null }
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
  } catch { return { card: null as unknown as LiveProviderResult, epss: null, pct: null } }
}

// ---------- live orchestration ----------

export function intelCapabilities(): IntelCapabilities {
  return {
    virustotal: !!process.env.VIRUSTOTAL_API_KEY,
    abuseipdb: !!process.env.ABUSEIPDB_API_KEY,
  }
}

interface LiveCore {
  score: number
  signals: string[]
  providers: LiveProviderResult[]
  geo?: RealGeo
  dns?: RealDns
  domainAge?: RealDomainAge
  shodan?: RealShodan
  cve?: RealCve
  anyLive: boolean
}

async function runLive(query: string, kind: IocKind, caps: IntelCapabilities): Promise<LiveCore> {
  const providers: LiveProviderResult[] = []
  const signals: string[] = []
  let score = 0
  const out: LiveCore = { score: 0, signals, providers, anyLive: false }

  const host = kind === 'URL' ? hostOf(query) : kind === 'Email' ? (query.split('@')[1] ?? '') : query

  const push = (p: LiveProviderResult | null) => { if (p) providers.push(p) }

  if (kind === 'IP' || kind === 'IPv6') {
    const [geo, shodan, tor, feodo, firehol, abuse, vt] = await Promise.allSettled([
      pIpApi(query),
      kind === 'IP' ? pShodan(query) : Promise.resolve(null),
      kind === 'IP' ? pTor(query) : Promise.resolve(null),
      kind === 'IP' ? pFeodo(query) : Promise.resolve(null),
      kind === 'IP' ? pFirehol(query) : Promise.resolve(null),
      caps.abuseipdb ? pAbuseIpdb(query, process.env.ABUSEIPDB_API_KEY ?? '') : Promise.resolve(null),
      caps.virustotal ? pVt(kind, query, process.env.VIRUSTOTAL_API_KEY ?? '') : Promise.resolve(null),
    ])
    if (geo.status === 'fulfilled' && geo.value) {
      push(geo.value)
      try { const raw = JSON.parse(geo.value.raw ?? '{}'); out.geo = { city: raw.city ?? '—', country: raw.country ?? '—', isp: raw.isp ?? '—', asn: raw.as ?? '—', org: raw.org ?? '—', proxy: !!raw.proxy, hosting: !!raw.hosting } } catch { /* raw truncation edge */ }
    }
    if (shodan.status === 'fulfilled' && shodan.value) { push(shodan.value.card); out.shodan = shodan.value.data; if (shodan.value.data.vulns.length) { signals.push(`Exposed software with ${shodan.value.data.vulns.length} published CVEs`); score += Math.min(20, shodan.value.data.vulns.length * 7) } }
    if (tor.status === 'fulfilled' && tor.value) { push(tor.value); signals.push('Tor exit node (official Tor Project list)'); score += 22 }
    if (feodo.status === 'fulfilled' && feodo.value) { push(feodo.value); signals.push('Live botnet C2 (Feodo Tracker)'); score += 72 }
    if (firehol.status === 'fulfilled' && firehol.value) { push(firehol.value); signals.push('Criminal blocklist (FireHOL level-1)'); score += 62 }
    if (abuse.status === 'fulfilled' && abuse.value) { push(abuse.value); if (abuse.value.status === 'malicious') { score += 35; signals.push('High AbuseIPDB abuse confidence') } else if (abuse.value.status === 'suspicious') score += 12 }
    if (vt.status === 'fulfilled' && vt.value) { push(vt.value); const m = /(\d+)\/\d+ engines/.exec(vt.value.summary); if (m && vt.value.status === 'malicious') { score += 45; signals.push('VirusTotal engine consensus: malicious') } else if (m && vt.value.status === 'suspicious') score += 10 }
  } else if (kind === 'Domain' || kind === 'URL' || kind === 'Email') {
    const target = kind === 'Email' ? host : query
    const [dns, rdap, crt, phish, vt] = await Promise.allSettled([
      kind === 'Email' ? Promise.resolve(null) : pDns(host),
      kind === 'Email' ? Promise.resolve(null) : pRdap(host),
      kind === 'Email' ? Promise.resolve(null) : pCrtsh(host),
      pOpenPhish(target, host),
      caps.virustotal ? pVt(kind === 'Email' ? 'Domain' : kind, kind === 'Email' ? host : query, process.env.VIRUSTOTAL_API_KEY ?? '') : Promise.resolve(null),
    ])
    if (dns.status === 'fulfilled' && dns.value) { push(dns.value.card); out.dns = dns.value.data; if (!dns.value.data.resolved) { score += 14; signals.push('Domain no longer resolves (dead/sinkholed)') } }
    if (rdap.status === 'fulfilled' && rdap.value) {
      push(rdap.value.card); out.domainAge = rdap.value.data
      const age = rdap.value.data.ageDays
      if (age !== null && age <= 30) { score += 30; signals.push(`Domain registered only ${age} days ago (fresh infrastructure)`) }
      else if (age !== null && age <= 120) { score += 12; signals.push(`Young domain (${age} days)`) }
    }
    if (crt.status === 'fulfilled' && crt.value) {
      push(crt.value)
      const m = /first seen (\d+) days ago/.exec(crt.value.summary)
      if (m && Number(m[1]) <= 30) { score += 12; signals.push(`First certificate issued only ${m[1]} days ago`) }
    }
    if (phish.status === 'fulfilled' && phish.value) { push(phish.value); signals.push('Listed on the live OpenPhish feed'); score += 70 }
    if (vt.status === 'fulfilled' && vt.value) { push(vt.value); if (vt.value.status === 'malicious') { score += 45; signals.push('VirusTotal engine consensus: malicious') } else if (vt.value.status === 'suspicious') score += 10 }
  } else if (kind === 'Hash') {
    const vt = await pVt('Hash', query, process.env.VIRUSTOTAL_API_KEY ?? '').catch(() => null)
    if (vt) {
      push(vt)
      if (vt.status === 'malicious') { score += 70; signals.push('VirusTotal: malware detection consensus') }
      else if (vt.status === 'clean') signals.push('Hash known to VirusTotal with 0 detections')
      const label = vt.details.find((d) => d.k === 'Family label')?.v
      if (label) signals.push(`Family: ${label}`)
    } else if (!caps.virustotal) {
      push({
        provider: 'VirusTotal', live: false, status: 'info',
        summary: 'VirusTotal API key not configured — file hash reputation requires a key',
        details: [
          { k: 'How to enable', v: 'add VIRUSTOTAL_API_KEY=… to the project .env (free tier: 4 lookups/min)' },
          { k: 'Meanwhile', v: 'scenario (SIM) cards below still provide the teaching verdict' },
        ],
        latencyMs: 0,
      })
    }
  } else if (kind === 'CVE') {
    const [nvd, epss] = await Promise.allSettled([pNvd(query), pEpss(query)])
    if (nvd.status === 'fulfilled' && nvd.value) { push(nvd.value.card); out.cve = { ...nvd.value.data } }
    if (epss.status === 'fulfilled' && epss.value.card) { push(epss.value.card); if (out.cve) { out.cve.epss = epss.value.epss; out.cve.epssPercentile = epss.value.pct } }
    if (out.cve) {
      if (out.cve.kev) { signals.push('CISA KEV — known exploited in the wild'); score += 60 }
      if (out.cve.epss !== null && out.cve.epss >= 0.5) { score += 30; signals.push(`EPSS ≥ 50% (${Math.round(out.cve.epss * 1000) / 10}%)`) }
      else if (out.cve.epss !== null && out.cve.epss >= 0.15) { score += 12; signals.push(`EPSS ${Math.round(out.cve.epss * 1000) / 10}%`) }
      else if (out.cve.epss === 0) signals.push('EPSS ~0% — no observed exploitation')
    }
  }

  out.anyLive = providers.some((p) => p.live)
  out.score = Math.max(0, Math.min(100, Math.round(score)))
  return out
}

// ---------- curated / scenario merge ----------

function curatedHits(query: string): Ioc[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return IOCS.filter((i) => {
    const v = i.value.toLowerCase()
    return v === q || v.includes(q) || q.includes(v)
  })
}

const ENGINE_BAD_IPS = new Set<string>(EXTERNAL_IPS)
const ENGINE_BAD_DOMAINS = new Set<string>(MALICIOUS_DOMAINS)

function verdictFromScore(score: number): Verdict {
  if (score >= 70) return 'Malicious'
  if (score >= 35) return 'Suspicious'
  return 'Clean'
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
  const simProviders: LiveProviderResult[] = sim.providers.map((p) => ({ ...p, live: false }))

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
      relatedAlerts: relatedAlerts.length ? relatedAlerts : sim.relatedAlerts,
    }
  }

  let live: LiveCore
  try {
    live = await runLive(query, kind, caps)
  } catch {
    live = { score: 0, signals: [], providers: [], anyLive: false }
  }

  const degraded = !live.anyLive

  // ---- combined verdict ----
  let score = live.score
  const signals = [...live.signals]
  if (hits.length > 0 && hits[0].confidence === 'High') {
    // platform intel ground truth (scenario campaigns) — authoritative
    score = Math.max(score, 88)
    signals.push('Platform intel feed: high-confidence hostile indicator')
  } else if (hits.length > 0 && hits[0].confidence === 'Medium') {
    score = Math.max(score, 58)
    signals.push('Platform intel feed: medium-confidence match')
  }
  // scenario coherence: engine-linked hostile infra stays at least Suspicious
  if ((hostile || hits.length > 0) && score < 45 && kind !== 'CVE') {
    score = 45
    signals.push('Engine scenario flags this indicator as hostile infrastructure')
  }
  const verdict: Verdict = kind === 'CVE'
    ? (live.cve?.kev ? 'Malicious' : (live.cve?.epss ?? 0) >= 0.3 || (live.cve?.cvss ?? 0) >= 9 ? 'Suspicious' : 'Clean')
    : verdictFromScore(score)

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
  }
}
