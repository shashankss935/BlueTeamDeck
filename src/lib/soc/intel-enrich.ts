// ============================================================
// SOC Simulator — IOC enrichment engine (platform-side, simulated)
//
// Deterministic multi-provider reputation lookup:
//   · the SAME indicator always produces the SAME reputation
//     profile (FNV-1a seeded PRNG) — so a trainee enriching an
//     indicator twice gets a consistent answer, like a real TI cache
//   · curated IOCS, the engine's EXTERNAL_IPS pool and
//     MALICIOUS_DOMAINS are hard-linked to hostile profiles
//   · RFC1918 / link-local addresses short-circuit to an
//     "internal address" teaching moment (classic junior mistake)
//   · everything else gets a plausible internet-noise profile
//
// No network calls. All verdicts are synthetic teaching data.
// ============================================================

import { IOCS, type Ioc } from './intel'
import { EXTERNAL_IPS, MALICIOUS_DOMAINS } from './shared/ids'
import type { Severity } from './shared/ids'

// ---------- public types ----------

export type IocKind = 'IP' | 'IPv6' | 'Domain' | 'URL' | 'Hash' | 'Email' | 'CVE' | 'Unknown'
export type ProviderStatus = 'malicious' | 'suspicious' | 'clean' | 'info'
export type Verdict = 'Malicious' | 'Suspicious' | 'Low Risk' | 'No Hits' | 'Clean' | 'Unknown'

export interface ProviderResult {
  provider: string
  status: ProviderStatus
  summary: string
  details: Array<{ k: string; v: string }>
  latencyMs: number
}

export interface GeoProfile {
  country: string
  city: string
  asn: string
  org: string
  usage: string // Data Center / Residential / Business / Hosting
}

export interface RelatedAlert {
  id: string
  title: string
  severity: Severity
  createdAt: string
}

export interface EnrichResult {
  query: string
  kind: IocKind
  verdict: Verdict
  score: number // 0-100 threat score
  known: boolean // hit in the curated intel feed
  curatedHits: Ioc[] // every curated record that matched
  internal?: boolean // RFC1918 / loopback / link-local
  geo?: GeoProfile
  providers: ProviderResult[]
  recommendations: string[]
  relatedAlerts: RelatedAlert[]
  tip: string
}

// ---------- indicator type detection ----------

const RE_IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/
const RE_IPV6 = /^[0-9a-f]{0,4}(:[0-9a-f]{0,4}){2,7}$/i
const RE_DOMAIN = /^(?!-)[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63}){1,}$/i
const RE_URL = /^https?:\/\//i
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const RE_HEX = /^[a-f0-9]+$/i
const RE_CVE = /^CVE-\d{4}-\d{4,7}$/i
const RE_TECHNIQUE_ID = /^T\d{4}(\.\d{3})?$/i // MITRE technique ids are NOT domains

export function detectIocKind(raw: string): IocKind {
  const v = raw.trim()
  if (!v) return 'Unknown'
  if (RE_URL.test(v)) return 'URL'
  if (RE_CVE.test(v.toUpperCase())) return 'CVE'
  if (RE_EMAIL.test(v)) return 'Email'
  if (RE_TECHNIQUE_ID.test(v)) return 'Unknown' // copied from the ATT&CK panel — not an enrichable indicator
  if (RE_IPV4.test(v)) {
    const parts = v.split('.').map(Number)
    return parts.every((p) => p <= 255) ? 'IP' : 'Unknown'
  }
  if (v.includes(':') && RE_IPV6.test(v)) return 'IPv6'
  if (RE_HEX.test(v) && v.length >= 16 && v.length <= 64) return 'Hash'
  if (RE_DOMAIN.test(v)) return 'Domain'
  return 'Unknown'
}

export function isInternalIp(v: string): boolean {
  if (!RE_IPV4.test(v)) return false
  const [a, b] = v.split('.').map(Number)
  if (a === 10 || a === 127) return true
  if (a === 192 && b === 168) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 169 && b === 254) return true
  return false
}

// ---------- deterministic RNG ----------

function fnv1a(str: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

function rngFor(seed: string): () => number {
  let a = fnv1a(seed.toLowerCase())
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pickT<T>(r: () => number, arr: readonly T[]): T {
  return arr[Math.floor(r() * arr.length)]
}

function intT(r: () => number, min: number, max: number): number {
  return min + Math.floor(r() * (max - min + 1))
}

function takeUnique<T>(r: () => number, arr: readonly T[], n: number): T[] {
  const pool = [...arr]
  const out: T[] = []
  while (out.length < n && pool.length) out.push(...pool.splice(Math.floor(r() * pool.length), 1))
  return out
}

// ---------- synthetic data pools ----------

const COUNTRIES: Array<[string, string, string]> = [
  // [country, city, flag-ish code]
  ['Russia', 'Moscow', 'RU'], ['Russia', 'St. Petersburg', 'RU'],
  ['China', 'Shanghai', 'CN'], ['China', 'Hangzhou', 'CN'],
  ['Netherlands', 'Amsterdam', 'NL'], ['Germany', 'Frankfurt', 'DE'],
  ['United States', 'Ashburn, VA', 'US'], ['Brazil', 'São Paulo', 'BR'],
  ['Vietnam', 'Hanoi', 'VN'], ['Romania', 'Bucharest', 'RO'],
  ['Ukraine', 'Kyiv', 'UA'], ['Seychelles', 'Victoria', 'SC'],
]

const ASNS: Array<[string, string]> = [
  // [asn, org]
  ['AS14061', 'DigitalOcean, LLC'], ['AS16276', 'OVH SAS'], ['AS24940', 'Hetzner Online'],
  ['AS20473', 'The Constant Company (Vultr)'], ['AS9009', 'M247 Europe'], ['AS49505', 'Selectel'],
  ['AS16509', 'Amazon.com (AWS)'], ['AS13335', 'Cloudflare'], ['AS45899', 'VNPT-AS-VN'],
  ['AS39798', 'MivoCloud'], ['AS208284', 'BeonGmbH'], ['AS197540', 'netcup GmbH'],
]

const USAGES = ['Data Center / Web Hosting', 'Residential / Mobile ISP', 'Business ISP', 'Dedicated Server Hosting']

const VT_ENGINES = [
  'ESET-NOD32', 'Kaspersky', 'Fortinet', 'BitDefender', 'CrowdStrike Falcon', 'SentinelOne',
  'Microsoft', 'Sophos', 'Palo Alto Cortex', 'Trend Micro', 'Emsisoft', 'DrWeb', 'Avast', 'GData',
]

const MALWARE_LABELS = [
  'Trojan.CobaltStrike/Beacon', 'HEUR:Trojan.Win32.Emotet', 'Ransom.LockBit', 'Backdoor.Bumblebee',
  'Trojan-Dropper.Win32.Agent', 'Trojan.Phish.Loader', 'Backdoor.NetWire', 'Trojan.AgentTesla',
  'Riskware.PS1.Downloader', 'Trojan.MSIL.Loader',
]

const MB_SIGNATURES = ['LockBit', 'CobaltStrike', 'Emotet', 'BumbleBee', 'AgentTesla', 'Formbook', 'AsyncRAT']
const MB_FILETYPES = ['exe', 'dll', 'docm', 'ps1', 'zip', 'iso', 'vbs']
const MB_TAGS = ['ransomware', 'loader', 'stealer', 'dropper', 'beacon', 'credential-harvester', 'backdoor']
const MB_DELIVERY = ['email attachment', 'web download', 'malvertising', 'phishing link', 'SMS lure']

const GREYNOISE_BAD = ['bruteforcer', 'mass-scanner', 'tor-exit-node', 'c2-infrastructure', 'residential-proxy', 'exploit-attempts']
const GREYNOISE_OK = ['benign-checker', 'search-engine-crawler', 'monitoring-service', 'cdn-probe']

const REGISTRARS = ['NameSilo, LLC', 'Namecheap Inc.', 'Porkbun LLC', 'GoDaddy.com, LLC', 'Tucows Domains Inc.', 'Hosting Concepts B.V.']

// ---------- curated lookup ----------

function ipv4ToUint(ip: string): number | null {
  if (!RE_IPV4.test(ip)) return null
  const parts = ip.split('.').map(Number)
  if (parts.some((p) => p < 0 || p > 255)) return null
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0
}

function ipInCidr(ip: string, cidr: string): boolean {
  const slash = cidr.indexOf('/')
  if (slash === -1) return false
  const base = cidr.slice(0, slash)
  const bits = Number(cidr.slice(slash + 1))
  if (!Number.isInteger(bits) || bits < 0 || bits > 32) return false
  const ipNum = ipv4ToUint(ip)
  const baseNum = ipv4ToUint(base)
  if (ipNum === null || baseNum === null) return false
  if (bits === 0) return true
  const mask = (~0 << (32 - bits)) >>> 0
  return (ipNum & mask) === (baseNum & mask)
}

export function matchesCuratedIoc(query: string, ioc: Ioc): boolean {
  const q = query.trim().toLowerCase()
  const v = ioc.value.trim().toLowerCase()
  if (!q || !v) return false
  if (v === q) return true

  if (ioc.type === 'IP') {
    if (v.includes('/')) return ipInCidr(q, v)
    return false
  }

  if (ioc.type === 'Domain') {
    const qHost = RE_URL.test(q) ? hostOf(q) : RE_EMAIL.test(q) ? (q.split('@')[1] ?? '') : q
    if (!qHost || !RE_DOMAIN.test(qHost)) return false
    return qHost === v || qHost.endsWith(`.${v}`)
  }

  if (ioc.type === 'URL') {
    if (!RE_URL.test(q)) return false
    try {
      const qu = new URL(q)
      const vu = new URL(v)
      return (
        qu.hostname.toLowerCase() === vu.hostname.toLowerCase() &&
        (qu.pathname === vu.pathname || (vu.pathname !== '/' && qu.pathname.startsWith(`${vu.pathname}/`)))
      )
    } catch {
      return false
    }
  }

  // Hash / Email require exact match (already checked above)
  return false
}

function curatedHits(query: string): Ioc[] {
  const q = query.trim()
  if (!q) return []
  return IOCS.filter((i) => matchesCuratedIoc(q, i))
}

// Engine infrastructure pools — hard-linked so enriching an indicator
// taken from a live alert reliably produces a hostile profile.
const ENGINE_BAD_IPS = new Set<string>(EXTERNAL_IPS)
const ENGINE_BAD_DOMAINS = new Set<string>(MALICIOUS_DOMAINS)

// ---------- score & helpers ----------

function scoreToVerdict(score: number): Verdict {
  if (score >= 70) return 'Malicious'
  if (score >= 35) return 'Suspicious'
  return 'Clean'
}

function daysAgoStr(r: () => number, min: number, max: number): string {
  const d = intT(r, min, max)
  return d === 0 ? 'today' : d === 1 ? '1 day ago' : `${d} days ago`
}

function createdDate(r: () => number, ageDays: number): string {
  const d = new Date(Date.now() - ageDays * 86400_000)
  return d.toISOString().slice(0, 10)
}

function vtDetections(r: () => number, score: number, total: number): number {
  const jitter = 0.82 + r() * 0.3
  return Math.min(total, Math.max(0, Math.round((score / 100) * total * jitter)))
}

// ---------- provider builders ----------

function otxProvider(r: () => number, score: number, kind: IocKind, label: string): ProviderResult {
  const malicious = score >= 55
  const pulses = malicious ? intT(r, 3, 26) : score >= 35 ? intT(r, 0, 3) : intT(r, 0, 1)
  return {
    provider: 'AlienVault OTX',
    status: malicious ? 'malicious' : pulses > 0 ? 'suspicious' : 'clean',
    summary: malicious
      ? `Indicator appears in ${pulses} OTX pulses — ${label}`
      : pulses > 0
        ? `Weak signal — ${pulses} low-relevance pulse${pulses > 1 ? 's' : ''} mention${pulses > 1 ? '' : 's'} this ${kind}`
        : 'No pulse coverage — indicator is not yet tracked by the OTX community',
    details: [
      { k: 'Pulse count', v: String(pulses) },
      { k: 'Adversary refs', v: malicious ? pickT(r, ['SCARLET SPARROW', 'CRIMSON HORNET', 'unattributed clusters']) : '—' },
      { k: 'Last pulse activity', v: daysAgoStr(r, 0, 9) },
    ],
    latencyMs: intT(r, 140, 460),
  }
}

function vtProvider(r: () => number, score: number, kind: IocKind): ProviderResult {
  const total = kind === 'Hash' ? 72 : 94
  const det = vtDetections(r, score, total)
  const status: ProviderStatus = det >= 5 ? 'malicious' : det >= 1 ? 'suspicious' : 'clean'
  const engines = takeUnique(r, VT_ENGINES, 3)
  const labels = takeUnique(r, MALWARE_LABELS, 2)
  return {
    provider: 'VirusTotal',
    status,
    summary:
      det >= 5
        ? `${det}/${total} engines flag this ${kind} as malicious`
        : det >= 1
          ? `Only ${det}/${total} engines flag it — weak/mixed signal`
          : `0/${total} detections — not flagged by any engine`,
    details: [
      { k: 'Detections', v: `${det} / ${total}` },
      ...(det >= 1
        ? [{ k: 'Engine verdicts', v: engines.map((e) => `${e}: ${pickT(r, labels)}`).join(' · ') }]
        : [{ k: 'Engine verdicts', v: 'all engines: undetected' }]),
      { k: 'Last scanned', v: daysAgoStr(r, 0, 14) },
    ],
    latencyMs: intT(r, 200, 640),
  }
}

function abuseIpdbProvider(r: () => number, score: number): ProviderResult {
  const abuse = Math.min(100, Math.max(0, Math.round(score * (0.9 + r() * 0.2))))
  const status: ProviderStatus = abuse >= 55 ? 'malicious' : abuse >= 25 ? 'suspicious' : 'clean'
  return {
    provider: 'AbuseIPDB',
    status,
    summary:
      abuse >= 55
        ? `High abuse confidence (${abuse}/100) — ${intT(r, 40, 900)} community reports`
        : abuse >= 25
          ? `Moderate abuse reports (${abuse}/100) — verify before trusting`
          : `Little or no abuse reported (${abuse}/100)`,
    details: [
      { k: 'Abuse confidence', v: `${abuse}/100` },
      { k: 'Reports', v: String(intT(r, abuse >= 55 ? 40 : 0, abuse >= 55 ? 900 : 6)) },
      { k: 'Last report', v: daysAgoStr(r, 0, abuse >= 55 ? 5 : 60) },
      { k: 'Usage type', v: pickT(r, USAGES) },
    ],
    latencyMs: intT(r, 110, 380),
  }
}

function greynoiseProvider(r: () => number, score: number): ProviderResult {
  const malicious = score >= 55
  const classification = malicious ? 'MALICIOUS' : score >= 35 ? 'UNKNOWN' : r() > 0.4 ? 'BENIGN' : 'UNKNOWN'
  return {
    provider: 'GreyNoise',
    status: malicious ? 'malicious' : classification === 'BENIGN' ? 'clean' : 'info',
    summary:
      classification === 'MALICIOUS'
        ? 'Observed mass-scanning or exploiting — NOT unique to your network'
        : classification === 'BENIGN'
          ? 'Benign internet scanner — background noise, low triage priority'
          : 'Not in the GreyNoise corpus — activity may be targeted',
    details: [
      { k: 'Classification', v: classification },
      { k: 'Tags', v: (classification === 'MALICIOUS' ? takeUnique(r, GREYNOISE_BAD, 2) : classification === 'BENIGN' ? takeUnique(r, GREYNOISE_OK, 1) : ['—']).join(', ') },
      { k: 'First seen by GN', v: daysAgoStr(r, 10, 400) },
    ],
    latencyMs: intT(r, 90, 300),
  }
}

function whoisProvider(r: () => number, score: number, host: string): ProviderResult {
  // hostile infrastructure tends to be young
  const ageDays = score >= 55 ? intT(r, 3, 60) : score >= 35 ? intT(r, 20, 500) : intT(r, 200, 4200)
  const status: ProviderStatus = ageDays <= 30 ? 'suspicious' : 'info'
  return {
    provider: 'WHOIS',
    status,
    summary:
      ageDays <= 30
        ? `Domain registered only ${ageDays} days ago — fresh infrastructure is a strong phishing signal`
        : ageDays <= 500
          ? `Domain age ${ageDays} days — no immediate red flag, but check its history`
          : `Long-lived domain (${Math.floor(ageDays / 365)}+ years old) — age lends credibility`,
    details: [
      { k: 'Registrant host', v: host },
      { k: 'Created', v: createdDate(r, ageDays) },
      { k: 'Registrar', v: pickT(r, REGISTRARS) },
      { k: 'Privacy proxy', v: r() > 0.35 ? 'enabled (registrant hidden)' : 'disabled' },
    ],
    latencyMs: intT(r, 240, 700),
  }
}

function passiveDnsProvider(r: () => number, kind: IocKind, score: number): ProviderResult {
  const resolutions = intT(r, score >= 55 ? 1 : 4, score >= 55 ? 6 : 48)
  // safe documentation ranges for resolved records
  const sample = [0, 0].map(() => `203.0.${intT(r, 100, 250)}.${intT(r, 2, 250)}`)
  const unique = Array.from(new Set(sample))
  return {
    provider: 'PassiveDNS',
    status: 'info',
    summary: `${kind === 'IP' ? 'Reverse DNS history' : 'Historic resolution'} — ${resolutions} record${resolutions > 1 ? 's' : ''} in the passive dataset`,
    details: [
      { k: 'Records', v: String(resolutions) },
      { k: 'Sample answers', v: unique.join(', ') },
      { k: 'First / last seen', v: `${daysAgoStr(r, 30, 600)} / ${daysAgoStr(r, 0, 20)}` },
    ],
    latencyMs: intT(r, 160, 420),
  }
}

function malwareBazaarProvider(r: () => number, score: number): ProviderResult {
  if (score < 50) {
    return {
      provider: 'MalwareBazaar',
      status: 'clean',
      summary: 'No sample with this hash in the bazaar database',
      details: [{ k: 'Records', v: '0' }],
      latencyMs: intT(r, 120, 340),
    }
  }
  return {
    provider: 'MalwareBazaar',
    status: 'malicious',
    summary: `Sample known — signature ${pickT(r, MB_SIGNATURES)} family`,
    details: [
      { k: 'Signature', v: pickT(r, MB_SIGNATURES) },
      { k: 'File type', v: pickT(r, MB_FILETYPES) },
      { k: 'Delivery vector', v: pickT(r, MB_DELIVERY) },
      { k: 'Tags', v: takeUnique(r, MB_TAGS, 2).join(', ') },
      { k: 'First seen', v: daysAgoStr(r, 2, 180) },
    ],
    latencyMs: intT(r, 150, 400),
  }
}

function urlhausProvider(r: () => number, score: number): ProviderResult {
  const flagged = score >= 55
  return {
    provider: 'URLhaus',
    status: flagged ? 'malicious' : 'clean',
    summary: flagged
      ? 'URL listed as active malware distribution payload'
      : 'URL not present in the URLhaus database',
    details: [
      { k: 'DB status', v: flagged ? 'listed (payload delivery)' : 'not listed' },
      { k: 'Tags', v: flagged ? takeUnique(r, MB_TAGS, 2).join(', ') : '—' },
    ],
    latencyMs: intT(r, 100, 320),
  }
}

function emailRepProvider(r: () => number, score: number): ProviderResult {
  const listed = score >= 50
  return {
    provider: 'Spamhaus',
    status: listed ? 'malicious' : 'clean',
    summary: listed
      ? 'Sender domain/IP on the Spamhaus block lists (SBL/XBL)'
      : 'Sender infrastructure not block-listed',
    details: [
      { k: 'SBL / XBL', v: listed ? 'LISTED' : 'clear' },
      { k: 'Domain in DBL', v: score >= 70 ? 'LISTED' : 'clear' },
    ],
    latencyMs: intT(r, 130, 360),
  }
}

function formatCheckProvider(kind: IocKind): ProviderResult {
  return {
    provider: 'Format check',
    status: 'info',
    summary: 'Input was not recognised as a supported indicator type',
    details: [
      { k: 'Supported', v: 'IPv4 · IPv6 · domain · URL · MD5/SHA1/SHA256 · email' },
      { k: 'Detected type', v: kind === 'Unknown' ? 'unrecognised' : kind },
    ],
    latencyMs: 42,
  }
}

// ---------- recommendations & tips ----------

export function recommendationsFor(verdict: Verdict, kind: IocKind): string[] {
  if (verdict === 'Malicious') {
    switch (kind) {
      case 'IP':
        return [
          'Block the IP at the perimeter firewall and add it to the SIEM watchlist',
          'Pivot: hunt proxy/NetFlow history for every internal asset that contacted it',
          'If an internal host already talked to it — treat as potential compromise, start scope analysis',
        ]
      case 'Domain':
      case 'URL':
        return [
          'Blackhole or sinkhole the domain on your DNS resolvers',
          'Search email gateway + proxy logs (30 days) for this indicator',
          'Force credential reset for any user who authenticated against it',
        ]
      case 'Hash':
        return [
          'Push a global hash block to all EDR-managed endpoints',
          'Hunt the hash across endpoint telemetry, email attachments and downloads',
          'Capture volatile memory from any host that executed it before reimaging',
        ]
      case 'Email':
        return [
          'Purge the message from all mailboxes (soft delete first)',
          'Check which recipients clicked links or opened attachments',
          'Block the sender domain and report to your ISAC',
        ]
      default:
        return ['Add the indicator to your detection watchlist and hunt across telemetry']
    }
  }
  if (verdict === 'Suspicious') {
    return [
      'Reputation alone is not a verdict — correlate with behaviour on the asset first',
      'Detonate in the sandbox and check for beaconing or credential access',
      'Rate-limit and monitor the indicator; alert on repeated contact attempts',
    ]
  }
  if (verdict === 'Clean' || verdict === 'No Hits') {
    return [
      'Keep monitoring — absence of intel is NOT absence of threat',
      'Validate with context: does the asset pair, port and timing make sense?',
      'Fresh infrastructure often has no reputation history yet — check domain age',
    ]
  }
  if (verdict === 'Low Risk') {
    return [
      'Weak signals only — note the indicator but do not escalate on reputation alone',
      'Check the deep links (VirusTotal / AbuseIPDB pages) for the raw community view',
      'Re-check after any behavioural alert: soft reputation + behaviour = escalate',
    ]
  }
  if (verdict === 'Unknown') {
    return ['Fix the input format and retry the lookup']
  }
  return ['Add the indicator to your detection watchlist and hunt across telemetry']
}

export function tipFor(verdict: Verdict, kind: IocKind): string {
  if (verdict === 'Malicious') {
    return kind === 'Hash'
      ? 'Teaching point: hash reputation is binary — a hit is a hit. But attackers recompile to change hashes, so always pair hash blocks with behavioural detections (YARA, sandbox, EDR).'
      : 'Teaching point: a high-confidence intel hit turns your alert into a probable incident. Attach this context when you classify — it is your strongest escalation evidence.'
  }
  if (verdict === 'Suspicious') return 'Teaching point: mixed reputation signals are where analysts earn their pay. Reputation is probabilistic — behaviour (beaconing, process tree, auth anomalies) is what actually classifies the alert.'
  if (verdict === 'Clean' || verdict === 'No Hits') return 'Teaching point: "no hits" is a data point, not a clean bill of health. Newest C2 infrastructure has zero reputation history — that is WHY threat actors rotate infrastructure.'
  if (verdict === 'Low Risk') return 'Teaching point: low-and-slow indicators (a few abuse reports, one OTX pulse, a datacenter host) are exactly where tunnel vision bites — never round "11% abuse score" up to malicious, nor down to clean.'
  return ''
}

// ---------- related live alerts ----------

interface AlertLike {
  id: string
  title: string
  severity: Severity
  createdAt: string
  srcIP: string
  dstIP: string
  hostname: string
  username: string
  rawLog: string
}

const SEV_RANK: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3, Info: 4 }

export function findRelatedAlerts(query: string, alerts: AlertLike[]): RelatedAlert[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return alerts
    .filter((a) => {
      if ((a.srcIP ?? '').toLowerCase() === q) return true
      if ((a.dstIP ?? '').toLowerCase() === q) return true
      if ((a.hostname ?? '').toLowerCase() === q) return true
      if ((a.username ?? '').toLowerCase() === q) return true
      if ((a.rawLog ?? '').toLowerCase().includes(q)) return true
      return false
    })
    .sort((a, b) => (SEV_RANK[a.severity] ?? 9) - (SEV_RANK[b.severity] ?? 9) || (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, 6)
    .map(({ id, title, severity, createdAt }) => ({ id, title, severity, createdAt }))
}

// ---------- main entry ----------

function geoFor(r: () => number): GeoProfile {
  const [country, city, code] = pickT(r, COUNTRIES)
  const [asn, org] = pickT(r, ASNS)
  return { country: `${country} (${code})`, city, asn, org, usage: pickT(r, USAGES) }
}

export function enrichIoc(rawQuery: string, alerts: AlertLike[] = []): EnrichResult {
  const query = rawQuery.trim()
  const kind = detectIocKind(query)
  const r = rngFor(query)
  const hits = curatedHits(query)

  // not a parseable indicator
  if (kind === 'Unknown') {
    return {
      query, kind, verdict: 'Unknown', score: 0, known: false, curatedHits: [],
      providers: [formatCheckProvider(kind)],
      recommendations: recommendationsFor('Unknown', kind),
      relatedAlerts: [], tip: tipFor('Unknown', kind),
    }
  }

  // internal RFC1918 addresses — classic junior-mistake teaching moment
  if (kind === 'IP' && isInternalIp(query)) {
    return {
      query, kind, verdict: 'Clean', score: 0, known: false, curatedHits: [], internal: true,
      providers: [
        {
          provider: 'Address space check',
          status: 'info',
          summary: 'Private (RFC 1918) address — no external reputation applies',
          details: [
            { k: 'Range', v: query.startsWith('10.') ? '10.0.0.0/8' : query.startsWith('192.168.') ? '192.168.0.0/16' : '172.16.0.0/12' },
            { k: 'Meaning', v: 'internal network — pivot on the HOST, not on reputation' },
          ],
          latencyMs: 38,
        },
      ],
      recommendations: [
        'Internal IPs have no "reputation" — pivot on the host: process tree, auth history, lateral connections',
        'Search alerts by hostname for this asset instead of enriching its address',
      ],
      relatedAlerts: findRelatedAlerts(query, alerts),
      tip: 'Teaching point: enriching a 10.x/192.168.x address is the classic junior-mistake — reputation feeds only cover internet-routable space. For internal assets, pivot on host telemetry and identity data.',
    }
  }

  // ----- threat score -----
  let score: number
  const hostile =
    (kind === 'IP' && ENGINE_BAD_IPS.has(query)) ||
    ((kind === 'Domain' || kind === 'URL' || kind === 'Email') && ENGINE_BAD_DOMAINS.has(hostOf(kind === 'Email' ? `http://${query.split('@')[1] ?? query}` : query)))
  if (hits.length > 0) {
    const conf = hits[0].confidence
    score = conf === 'High' ? intT(r, 86, 98) : conf === 'Medium' ? intT(r, 58, 76) : intT(r, 38, 52)
  } else if (hostile) {
    score = r() < 0.82 ? intT(r, 72, 96) : intT(r, 40, 68)
  } else {
    const roll = r()
    if (roll < 0.55) score = intT(r, 0, 12)
    else if (roll < 0.78) score = intT(r, 14, 32)
    else if (roll < 0.93) score = intT(r, 36, 62)
    else score = intT(r, 72, 94)
  }

  const verdict = hits.length > 0 && hits[0].confidence === 'High' ? 'Malicious' : scoreToVerdict(score)
  const host = kind === 'URL' ? hostOf(query) : kind === 'Email' ? query.split('@')[1] ?? query : query
  const geo = kind === 'IP' || kind === 'IPv6' ? geoFor(r) : undefined

  // ----- providers -----
  const providers: ProviderResult[] = []
  switch (kind) {
    case 'IP':
    case 'IPv6':
      providers.push(otxProvider(r, score, kind, 'shared infrastructure reporting'), vtProvider(r, score, kind), abuseIpdbProvider(r, score), greynoiseProvider(r, score), passiveDnsProvider(r, kind, score))
      break
    case 'Domain':
      providers.push(otxProvider(r, score, kind, 'phishing / C2 infrastructure'), vtProvider(r, score, kind), whoisProvider(r, score, host), passiveDnsProvider(r, kind, score))
      break
    case 'URL':
      providers.push(vtProvider(r, score, 'Domain'), urlhausProvider(r, score), otxProvider(r, score, kind, 'payload delivery infrastructure'), whoisProvider(r, score, host))
      break
    case 'Hash':
      providers.push(vtProvider(r, score, kind), malwareBazaarProvider(r, score), otxProvider(r, score, kind, 'malware sample sharing'))
      break
    case 'Email':
      providers.push(emailRepProvider(r, score), otxProvider(r, score, kind, 'BEC / phishing lures'), vtProvider(r, score, 'Domain'))
      break
    default:
      break
  }

  return {
    query, kind, verdict, score,
    known: hits.length > 0,
    curatedHits: hits,
    geo,
    providers,
    recommendations: recommendationsFor(verdict, kind),
    relatedAlerts: findRelatedAlerts(query, alerts),
    tip: tipFor(verdict, kind),
  }
}

function hostOf(v: string): string {
  try {
    const u = new URL(v.includes('://') ? v : `http://${v}`)
    return u.hostname.toLowerCase()
  } catch {
    return v.toLowerCase().split('/')[0]
  }
}

// ---------- quick-sample chips for the UI ----------

export const LOOKUP_SAMPLES: Array<{ label: string; value: string }> = [
  { label: 'Tor exit node', value: '185.220.101.34' },
  { label: 'Public DNS (clean)', value: '8.8.8.8' },
  { label: 'Big tech domain', value: 'github.com' },
  { label: 'Log4Shell (KEV)', value: 'CVE-2021-44228' },
  { label: 'AiTM phish domain', value: 'secure-bank-login.com' },
  { label: 'Internal asset', value: '10.0.2.55' },
]
