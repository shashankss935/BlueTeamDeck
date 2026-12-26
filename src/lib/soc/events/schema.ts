import './server-boundary'

// ============================================================
// 50x-upgrade (Part 2.1) — Canonical Normalized Event Schema
// ECS/CIM/OCSF-lite: ONE shape every synthesizer emits, every tier
// bundle slices, and every SIEM search (Part 4A) queries.
//
// Design contracts (programme file):
//   - Real ISO timestamps (event_ts <= ingest_ts; bounded clock_skew)
//   - RFC documentation ranges for IPs (203.0.113/24, 198.51.100/24,
//     192.0.2/24) — plus internal 10.x estate ranges
//   - Coherent entity graphs: every event's host/user/ip comes from
//     ONE estate profile for the whole shift (no cross-estate bleed)
//   - Fixed-seed reproducibility: mulberry32(seed) — same seed, same
//     shift pool, byte-identical
//   - Capped pool: <=5,000 normalized events per shift (EVENT_POOL_CAP)
//   - parser_status + missing_fields: honest source-health metadata
//   - SERVER-ONLY: this module never enters a client bundle
// ============================================================

/** Deterministic PRNG — identical output for identical seeds. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Rng = () => number
export const rr = (rng: Rng, lo: number, hi: number): number => lo + Math.floor(rng() * (hi - lo + 1))
export const pick = <T,>(rng: Rng, arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)]!
export const pickN = <T,>(rng: Rng, arr: readonly T[], n: number): T[] => {
  const pool = [...arr]
  const out: T[] = []
  for (let i = 0; i < n && pool.length; i++) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]!)
  return out
}

// ---------------- the schema ----------------

export type EventCategory =
  | 'identity' | 'endpoint' | 'network' | 'cloud' | 'email' | 'web'
  | 'data_access' | 'admin' | 'saas' | 'voice'

export type SourceHealth =
  | 'healthy' | 'delayed' | 'malformed' | 'partial-loss' | 'silent' | 'recovered'

export interface NormalizedEvent {
  event_id: string                  // deterministic EVT-<seed><seq>
  event_ts: string                  // ISO-8601 UTC — the ACTOR's clock
  ingest_ts: string                 // ISO-8601 UTC — the sensor's arrival
  index: string                    // 'identity' | 'endpoint' | 'network' | ...
  sourcetype: string               // e.g. 'EntraID:SignIn', 'Sysmon:1'
  category: EventCategory
  action: string                    // 'logon' | 'process-create' | ...
  outcome: 'success' | 'failure' | 'unknown'
  host: string | null
  user: string | null
  src_ip: string | null
  dst_ip: string | null
  port: number | null
  protocol: string | null
  process: string | null
  parent_process: string | null
  cmd_line: string | null
  file_hash: string | null
  domain: string | null
  url: string | null
  cloud_account: string | null
  auth_result: string | null        // 'success' | 'mfa_satisfied' | 'failure'
  mail_oauth: string | null         // 'oauth consent granted' | 'mail read' | ...
  raw_log: string                   // verbatim source-format line
  parser_status: 'ok' | 'partial' | 'failed'
  missing_fields: string[]         // fields the parser could not populate
  clock_skew_ms: number            // ingest_ts - event_ts (>= 0)
}

/** Hard pool cap — no shift may exceed this many normalized events. */
export const EVENT_POOL_CAP = 5000

// ---------------- estate coherence ----------------

export interface EstateProfile {
  key: string
  company: string
  domain: string
  mailDomain: string
  subnet: string                    // '10.20.' — internal RFC1918 prefix
  servers: string[]
  workstations: string[]
  jumpHosts: string[]
  identities: string[]
  admins: string[]
  serviceAccounts: string[]
  /** HR directory: username -> role/status — the baseline the analyst
   *  checks to separate travel/PTO/pentest from compromise. */
  hr: Record<string, { role: string; status: string }>
  /** Approved admin/RMM tools (dual-use traps need an allowlist). */
  approvedTools: string[]
}

export const ESTATES: EstateProfile[] = [
  {
    key: 'corp-finserv',
    company: 'Northwind Securities',
    domain: 'northwind-sec.example.com',
    mailDomain: 'northwind-sec.example.com',
    subnet: '10.20.',
    servers: ['FIN-DC-01', 'FIN-SRV-SQL01', 'FIN-SRV-JMP01'],
    workstations: ['FIN-WS-101', 'FIN-WS-102', 'FIN-WS-103', 'FIN-WS-201', 'FIN-WS-202'],
    jumpHosts: ['FIN-SRV-JMP01'],
    identities: ['m.okafor', 'j.taylor', 'r.patel', 's.mensah', 'a.kowalski', 'l.chen', 'd.garcia', 'p.novak'],
    admins: ['a.kowalski', 'd.garcia'],
    serviceAccounts: ['svc-backup', 'svc-reporting', 'svc-jenkins', 'svc-monitor'],
    hr: {
      'm.okafor': { role: 'Portfolio Analyst', status: 'Active' },
      'j.taylor': { role: 'Compliance Officer', status: 'Active' },
      'r.patel': { role: 'Trading Desk Lead', status: 'Active' },
      's.mensah': { role: 'Ops Associate', status: 'Active' },
      'a.kowalski': { role: 'IT Administrator', status: 'Active' },
      'l.chen': { role: 'Quant Researcher', status: 'Active' },
      'd.garcia': { role: 'SOC Lead', status: 'Active' },
      'p.novak': { role: 'Sales Director', status: 'Active — travel: Singapore, approved' },
    },
    approvedTools: ['ScreenConnect (Remote Support)', 'AnyDesk', 'QuickAssist'],
  },
  {
    key: 'health-hospital',
    company: 'Meridian Health',
    domain: 'meridian-health.example.org',
    mailDomain: 'meridian-health.example.org',
    subnet: '10.30.',
    servers: ['MED-DC-01', 'MED-SRV-EHR01', 'MED-SRV-JMP01'],
    workstations: ['MED-WS-301', 'MED-WS-302', 'MED-WS-303', 'MED-WS-401', 'MED-WS-402'],
    jumpHosts: ['MED-SRV-JMP01'],
    identities: ['e.ramos', 't.nielsen', 'b.osei', 'h.watanabe', 'c.dubois', 'f.rossi', 'g.singh', 'k.johnson'],
    admins: ['f.rossi', 'k.johnson'],
    serviceAccounts: ['svc-pacs', 'svc-lab', 'svc-print', 'svc-nurse-call'],
    hr: {
      'e.ramos': { role: 'ER Nurse', status: 'Active' },
      't.nielsen': { role: 'Radiology Tech', status: 'Active' },
      'b.osei': { role: 'Patient Accounts', status: 'Active' },
      'h.watanabe': { role: 'Pharmacy Lead', status: 'Active' },
      'c.dubois': { role: 'Compliance', status: 'Active' },
      'f.rossi': { role: 'IT Administrator', status: 'Active' },
      'g.singh': { role: 'Physician', status: 'Active' },
      'k.johnson': { role: 'SOC Lead', status: 'Active' },
    },
    approvedTools: ['AnyDesk', 'TeamViewer (IT pool)'],
  },
  {
    key: 'tech-saas',
    company: 'Aperture Analytics',
    domain: 'aperture-analytics.example.io',
    mailDomain: 'aperture-analytics.example.io',
    subnet: '10.40.',
    servers: ['SaaS-DC-01', 'SaaS-SRV-BUILD01', 'SaaS-SRV-JMP01'],
    workstations: ['SaaS-WS-501', 'SaaS-WS-502', 'SaaS-WS-601', 'SaaS-WS-602'],
    jumpHosts: ['SaaS-SRV-JMP01'],
    identities: ['n.brooks', 'o.yilmaz', 'q.zhao', 'v.silva', 'w.hoffmann', 'x.murphy', 'y.ambrose', 'z.khan'],
    admins: ['x.murphy', 'z.khan'],
    serviceAccounts: ['svc-ci', 'svc-deploy', 'svc-warehouse', 'svc-webhook'],
    hr: {
      'n.brooks': { role: 'Data Engineer', status: 'Active' },
      'o.yilmaz': { role: 'Product Manager', status: 'Active' },
      'q.zhao': { role: 'ML Engineer', status: 'Active' },
      'v.silva': { role: 'Customer Success', status: 'Active' },
      'w.hoffmann': { role: 'Platform Engineer', status: 'Active — travel: Berlin, approved' },
      'x.murphy': { role: 'IT Administrator', status: 'Active' },
      'y.ambrose': { role: 'Account Exec', status: 'Active' },
      'z.khan': { role: 'SOC Lead', status: 'Active' },
    },
    approvedTools: ['ScreenConnect (Remote Support)', 'QuickAssist'],
  },
]

export function estateByKey(key: string): EstateProfile {
  return ESTATES.find((e) => e.key === key) ?? ESTATES[0]!
}

// ---------------- shared field helpers ----------------

/** RFC 5737 documentation ranges (the ONLY external IPs used). */
export const DOC_EXTS = ['203.0.113.', '198.51.100.', '192.0.2.']
export const extIp = (rng: Rng): string => `${pick(rng, DOC_EXTS)}${rr(rng, 2, 254)}`
/** Residential-proxy style ranges (also documentation-safe). */
export const proxyIp = (rng: Rng): string => `${pick(rng, ['203.0.113.', '198.51.100.'])}${rr(rng, 2, 254)}`
export const intIp = (rng: Rng, estate: EstateProfile): string => `${estate.subnet}${rr(rng, 2, 250)}.${rr(rng, 2, 254)}`

/** ISO timestamp helper — everything is UTC, seconds precision. */
export const iso = (ms: number): string => new Date(ms).toISOString()

/** SHA256-style hex hash — deterministic fake (never a real malware hash). */
export const fakeHash = (rng: Rng): string => {
  let h = ''
  for (let i = 0; i < 64; i++) h += '0123456789abcdef'[Math.floor(rng() * 16)]
  return h
}

/** Build a raw log line from the normalized fields (source-format
 *  verbatim rendering — what a search hit actually shows). */
export function rawLogOf(e: Omit<NormalizedEvent, 'raw_log' | 'parser_status' | 'missing_fields' | 'clock_skew_ms'>): string {
  const bits: string[] = [`${e.event_ts} ${e.sourcetype}`]
  if (e.user) bits.push(`user=${e.user}`)
  if (e.host) bits.push(`host=${e.host}`)
  if (e.src_ip) bits.push(`src=${e.src_ip}`)
  if (e.dst_ip) bits.push(`dst=${e.dst_ip}`)
  if (e.port != null) bits.push(`port=${e.port}`)
  if (e.process) bits.push(`proc=${e.process}`)
  if (e.cmd_line) bits.push(`cmdline="${e.cmd_line}"`)
  if (e.domain) bits.push(`domain=${e.domain}`)
  if (e.url) bits.push(`url=${e.url}`)
  if (e.file_hash) bits.push(`sha256=${e.file_hash}`)
  if (e.auth_result) bits.push(`auth=${e.auth_result}`)
  if (e.mail_oauth) bits.push(`op=${e.mail_oauth}`)
  if (e.cloud_account) bits.push(`acct=${e.cloud_account}`)
  bits.push(`action=${e.action} outcome=${e.outcome}`)
  return bits.join(' ')
}
