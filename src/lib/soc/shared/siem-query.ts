// ============================================================
// SOC Simulator — bounded SIEM query engine (v22)
// A real, bounded SPL-style query interface over the GENERATED
// alert set. Replaces cosmetic-only terminal behavior: pivots on
// hosts/users/IPs/domains now return the actual matching events,
// so investigations are meaningful and unit-testable.
//
// Design rules (bounded by contract, not by trust):
//   • pure function, zero dependencies, server- or client-safe
//   • explicit allowlist of fields/commands — nothing eval'd
//   • hard caps: query length, pipeline stages, result rows,
//     aggregation groups (see QUERY_LIMITS)
//   • errors are descriptive strings — never throws
//   • only the fields in QueryRow leave the alert; grading meta
//     (groundTruth, why, triageGuide) is structurally unreachable
// ============================================================

export interface QueryableAlert {
  id: string
  severity: string
  status: string
  type: string
  source: string
  category?: string
  srcIP: string
  dstIP: string
  dstPort: number | null
  protocol: string
  hostname?: string
  username?: string
  rawLog: string
  mitreId?: string
  mitreName?: string
  mitreTactic?: string
  chainId?: string
  chainLabel?: string
  classification?: string
  riskScore?: number
  templateKey?: string
  title: string
  createdAt: string
  eventTime?: string
}

export interface QueryRow {
  id: string
  _time: string
  severity: string
  status: string
  type: string
  source: string
  category: string
  host: string
  user: string
  src_ip: string
  dst_ip: string
  dst_port: string
  protocol: string
  mitre_id: string
  mitre_tactic: string
  chain: string
  classification: string
  risk: number
  template: string
  title: string
  rawLog?: string
}

export interface QueryResult {
  ok: boolean
  error?: string
  columns: string[]
  rows: Array<Record<string, string | number>>
  meta: {
    scanned: number
    matched: number
    returned: number
    truncated: boolean
    truncatedGroups?: boolean
    stages: string[]
    elapsedMs: number
  }
}

export const QUERY_LIMITS = {
  maxQueryLength: 500,   // characters
  maxStages: 6,          // pipeline commands after the search expression
  maxRows: 200,          // rows returned
  maxGroups: 50,         // stats groups kept
} as const

/* ---------------- field surface ---------------- */

const FIELD_ALIASES: Record<string, keyof QueryRow> = {
  host: 'host', hostname: 'host',
  user: 'user', username: 'user', account: 'user',
  src: 'src_ip', src_ip: 'src_ip', sourceip: 'src_ip',
  dst: 'dst_ip', dest: 'dst_ip', dest_ip: 'dst_ip', dst_ip: 'dst_ip',
  port: 'dst_port', dst_port: 'dst_port', dest_port: 'dst_port',
  sev: 'severity', severity: 'severity',
  status: 'status',
  type: 'type',
  source: 'source', sensor: 'source',
  category: 'category', cat: 'category',
  proto: 'protocol', protocol: 'protocol',
  mitre: 'mitre_id', mitre_id: 'mitre_id', technique: 'mitre_id', technique_id: 'mitre_id',
  tactic: 'mitre_tactic',
  chain: 'chain', campaign: 'chain',
  class: 'classification', classification: 'classification',
  risk: 'risk', risk_score: 'risk',
  template: 'template', rule: 'template',
  id: 'id', alert_id: 'id',
  title: 'title',
  time: '_time', _time: '_time', created: '_time', event_time: '_time', eventtime: '_time',
}

// index= is the SIEM index metaphor — mapped onto the alert SOURCE (one or more exact source strings)
const INDEX_ALIASES: Record<string, string | string[]> = {
  edr: 'EDR', endpoint: 'EDR', defender: 'EDR', mde: 'EDR', sysmon: 'EDR', crowdstrike: 'EDR',
  ndr: 'NDR', network: 'NDR', ids: ['NDR', 'IDS/IPS'], ips: ['NDR', 'IDS/IPS'], 'ids/ips': 'IDS/IPS',
  firewall: 'Firewall', fw: 'Firewall',
  vpn: ['VPN', 'VPN Gateway'],
  wifi: 'Wireless LAN', wlan: 'Wireless LAN',
  dns: 'DNS Security',
  email: ['Email Gateway', 'Email GW', 'Mail Transport'], mail: ['Email Gateway', 'Email GW', 'Mail Transport'], seg: 'Email Gateway',
  iam: 'IAM', identity: 'IAM', idp: 'IAM', entra: 'IAM', azuread: 'IAM', aad: 'IAM', okta: 'IAM', scim: 'SCIM/Directory Sync',
  proxy: ['Web Proxy', 'Proxy'], web: ['Web Proxy', 'Proxy'],
  siem: 'SIEM', auth: 'SIEM', sentinel: 'SIEM', splunk: 'SIEM',
  cloud: ['CloudTrail', 'Cloud Security'], cloudtrail: 'CloudTrail', gcp: 'Cloud Security', azure: 'Cloud Security',
  dlp: 'DLP', purview: 'DLP', data: ['Data Security', 'Data Warehouse'],
  waf: 'WAF', appsec: 'AppSec/RASP', rasp: 'AppSec/RASP',
  api: 'API Gateway',
  ai: ['AI Gateway', 'AI GW'],
  k8s: 'K8s Audit', kubernetes: 'K8s Audit',
  ueba: 'UEBA',
  cspm: 'CSPM',
  sca: 'SCA',
  collab: 'Collaboration', m365: ['Collaboration', 'Email Gateway'], o365: ['Collaboration', 'Email Gateway'],
  saas: ['SaaS', 'SaaS Security'],
  pam: 'PAM Vault', vault: ['PAM Vault', 'Secrets Vault'],
  backup: 'Backup Platform',
  db: ['Database Audit', 'Data Warehouse'],
  ot: ['OT/Historian', 'BMS/BAS'],
  vuln: 'Vulnerability Management', patch: 'Patch Management',
  pki: 'Internal PKI',
  code: 'Code Hosting', github: 'Code Hosting',
  ti: ['Threat Intel', 'AbuseIPDB', 'AlienVault OTX', 'GreyNoise', 'EmergingThreats'],
  banking: 'Core Banking', payment: 'Payment/HSM',
  voip: 'VoIP/PSTN', pstn: 'VoIP/PSTN',
  print: 'Print Server',
  physical: ['Physical Security', 'Access Control'],
  itsm: 'ITSM/Ticketing',
  featureflags: 'Feature Flags',
  esign: 'E-Signature',
  ediscovery: 'E-Discovery',
  timesync: 'Time Sync', ntp: 'Time Sync',
  iot: 'IoT Telemetry',
  dr: 'DR/Replication',
  auditboard: 'Audit Board', grc: 'Audit Board',
  bms: 'BMS/BAS', bas: 'BMS/BAS',
  fleet: 'Fleet Telematics',
  medical: 'Medical Devices',
  hris: 'HRIS/Payroll', payroll: 'HRIS/Payroll',
}

const NUMERIC_FIELDS = new Set<keyof QueryRow>(['risk', 'dst_port'])
void NUMERIC_FIELDS

function rowOf(a: QueryableAlert): QueryRow {
  const row: QueryRow = {
    id: a.id,
    _time: a.createdAt,
    severity: a.severity,
    status: a.status,
    type: a.type,
    source: a.source,
    category: a.category ?? '',
    host: a.hostname ?? '',
    user: a.username ?? '',
    src_ip: a.srcIP ?? '',
    dst_ip: a.dstIP ?? '',
    dst_port: a.dstPort == null ? '' : String(a.dstPort),
    protocol: a.protocol ?? '',
    mitre_id: a.mitreId ?? '',
    mitre_tactic: a.mitreTactic ?? '',
    chain: a.chainLabel ?? a.chainId ?? '',
    classification: a.classification ?? '',
    risk: a.riskScore ?? 0,
    template: a.templateKey ?? '',
    title: a.title,
  }
  if (a.rawLog) row.rawLog = a.rawLog
  return row
}

/* ---------------- search expression ---------------- */

interface Term { field?: keyof QueryRow; op: '=' | '!=' | '>' | '<' | '>=' | '<='; value: string; raw: string }

/** tokenize on whitespace but keep "quoted phrases" intact */
function tokenize(expr: string): string[] {
  const out: string[] = []
  let cur = ''
  let quoted = false
  for (const ch of expr) {
    if (ch === '"') { quoted = !quoted; continue }
    if (/\s/.test(ch) && !quoted) {
      if (cur) { out.push(cur); cur = '' }
      continue
    }
    cur += ch
  }
  if (cur) out.push(cur)
  if (quoted) throw new Error('unbalanced quotes in search expression')
  return out
}

function splitPipeline(input: string): string[] {
  const parts: string[] = []
  let cur = ''
  let quote: '"' | "'" | null = null
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!
    if (quote) {
      cur += ch
      if (ch === quote && input[i - 1] !== '\\') quote = null
      continue
    }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue }
    if (ch === '|') {
      const trimmed = cur.trim()
      if (trimmed) parts.push(trimmed)
      cur = ''
      continue
    }
    cur += ch
  }
  const tail = cur.trim()
  if (tail) parts.push(tail)
  return parts
}

function parseTerm(tok: string, allowDynamicFields?: Set<string>): Term {
  const m = /^([a-zA-Z_]+)(!=|>=|<=|=|>|<)(.*)$/.exec(tok)
  if (m) {
    const fieldRaw = m[1].toLowerCase()
    if (fieldRaw === 'index') return { op: m[2] === '!=' ? '!=' : '=', value: m[3], raw: tok } // special-cased in match
    if (FIELD_ALIASES[fieldRaw]) return { field: FIELD_ALIASES[fieldRaw], op: m[2] as Term['op'], value: m[3], raw: tok }
    if (allowDynamicFields && allowDynamicFields.has(fieldRaw)) {
      return { field: fieldRaw as keyof QueryRow, op: m[2] as Term['op'], value: m[3], raw: tok }
    }
    // looks like field=value but the field is unknown — fail loudly (bounded,
    // teachable) instead of silently keyword-matching
    throw new Error(`unknown field "${m[1]}" — run "query" without arguments for the field list`)
  }
  return { op: '=', value: tok, raw: tok } // keyword term (rawLog/title scan)
}

function splitOrGroups(rawTokens: string[]): string[][] {
  const groups: string[][] = [[]]
  for (const tok of rawTokens) {
    if (tok.toUpperCase() === 'OR') {
      if (groups[groups.length - 1]!.length > 0) groups.push([])
    } else {
      groups[groups.length - 1]!.push(tok)
    }
  }
  return groups.filter((g) => g.length > 0)
}

function cmp(a: number, b: number, op: Term['op']): boolean {
  switch (op) {
    case '>': return a > b
    case '<': return a < b
    case '>=': return a >= b
    case '<=': return a <= b
    default: return false
  }
}

/** ReDoS-safe linear-time wildcard glob matcher (* and ?, case-insensitive). */
function wildcardMatch(text: string, pattern: string): boolean {
  const s = text.toLowerCase()
  const p = pattern.toLowerCase()
  let si = 0, pi = 0, star = -1, match = 0
  while (si < s.length) {
    if (pi < p.length && (p[pi] === '?' || p[pi] === s[si])) { si++; pi++ }
    else if (pi < p.length && p[pi] === '*') { star = pi++; match = si }
    else if (star !== -1) { pi = star + 1; si = ++match }
    else return false
  }
  while (pi < p.length && p[pi] === '*') pi++
  return pi === p.length
}

function matchTerm(r: Row, logText: string, t: Term): boolean {
  if (t.raw.toLowerCase().startsWith('index=') || t.raw.toLowerCase().startsWith('index!=')) {
    const neg = t.raw.toLowerCase().startsWith('index!=')
    const want = t.raw.slice(neg ? 7 : 6).toLowerCase()
    if (want === '*') return !neg
    const mapped = INDEX_ALIASES[want]
    if (!mapped) return false // unknown index matches nothing (documented)
    const src = String(r.source ?? '')
    const matched = Array.isArray(mapped) ? mapped.includes(src) : src === mapped
    return neg ? !matched : matched
  }
  if (!t.field) {
    // keyword: scan machine-readable surfaces of the generated event
    const hay = `${r.title ?? ''} ${r.type ?? ''} ${r.host ?? ''} ${r.user ?? ''} ${r.src_ip ?? ''} ${r.dst_ip ?? ''} ${r.template ?? ''} ${r.chain ?? ''} ${logText}`.toLowerCase()
    return hay.includes(t.value.toLowerCase())
  }
  const actual = r[t.field] !== undefined ? r[t.field] : Object.entries(r).find(([k]) => k.toLowerCase() === String(t.field).toLowerCase())?.[1]
  const actualStr = actual == null ? '' : String(actual)
  if (t.op === '=') {
    if (t.value === '*') return actualStr.length > 0
    if (t.value.includes('*') || t.value.includes('?')) return wildcardMatch(actualStr, t.value)
    return actualStr.toLowerCase() === t.value.toLowerCase()
  }
  if (t.op === '!=') {
    if (t.value.includes('*') || t.value.includes('?')) return !wildcardMatch(actualStr, t.value)
    return actualStr.toLowerCase() !== t.value.toLowerCase()
  }
  const an = Number(actual), bn = Number(t.value)
  if (actualStr === '' || Number.isNaN(an) || Number.isNaN(bn)) return false
  return cmp(an, bn, t.op)
}

/* ---------------- pipeline commands ---------------- */

type Row = Record<string, string | number>

const AGGS = ['count', 'dc', 'sum', 'avg', 'min', 'max', 'values'] as const
type Agg = (typeof AGGS)[number]

interface StatsSpec { agg: Agg; field?: string; as: string; by: string[] }

function parseStatsAgg(spec: string, by: string[]): StatsSpec {
  const m = /^(count|dc|sum|avg|min|max|values)(?:\s*\(\s*([a-zA-Z_]+|\*)?\s*\))?(?:\s+as\s+([a-zA-Z_0-9]+))?$/i.exec(spec.trim())
  if (!m) throw new Error(`stats: expected count/dc/sum/avg/min/max/values(field) [as alias] in "${spec.trim()}"`)
  const agg = m[1].toLowerCase() as Agg
  const rawField = m[2] && m[2] !== '*' ? m[2].toLowerCase() : undefined
  let field: string | undefined
  if (rawField) {
    if (!(rawField in FIELD_ALIASES)) throw new Error(`stats: unknown field "${rawField}"`)
    field = String(FIELD_ALIASES[rawField])
  }
  if (agg !== 'count' && !field) throw new Error(`stats: ${agg}() needs a field`)
  const as = m[3] ?? (agg === 'count' && !field ? 'count' : `${agg}_${field ?? 'all'}`)
  return { agg, field, as, by }
}

function parseStats(args: string): { specs: StatsSpec[]; by: string[] } {
  const [aggPart, byPart] = args.split(/\s+by\s+/i)
  const by = (byPart ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).map((f) => {
    if (!(f in FIELD_ALIASES) && f !== 'index') throw new Error(`stats: unknown field "${f}"`)
    return f === 'index' ? 'source' : String(FIELD_ALIASES[f])
  })
  const specs = aggPart.split(',').map((s) => s.trim()).filter(Boolean).map((s) => parseStatsAgg(s, by))
  if (!specs.length) throw new Error('stats: needs at least one aggregation')
  return { specs, by }
}

function computeStats(rows: Row[], specs: StatsSpec[], by: string[]): { rows: Row[]; truncatedGroups: boolean } {
  const groups = new Map<string, { g: Row; n: number; vals: Map<string, Array<string | number>> }>()
  let truncatedGroups = false
  for (const r of rows) {
    const key = by.length ? by.map((f) => String(r[f] ?? '')).join(' § ') : '__all__'
    if (!groups.has(key) && groups.size >= QUERY_LIMITS.maxGroups) {
      truncatedGroups = true
      continue // bounded groups
    }
    const e = groups.get(key) ?? { g: Object.fromEntries(by.map((f) => [f, String(r[f] ?? '')])) as Row, n: 0, vals: new Map() }
    e.n += 1
    for (const spec of specs) {
      if (spec.field) {
        const arr = e.vals.get(spec.as) ?? []
        arr.push(r[spec.field]) // raw values — dc/values need strings, sums need numbers
        e.vals.set(spec.as, arr)
      }
    }
    groups.set(key, e)
  }
  const outRows = [...groups.values()].map(({ g, n, vals }) => {
    const out: Row = { ...g }
    for (const spec of specs) {
      let v: string | number = n
      if (spec.agg !== 'count') {
        const raw = spec.field ? vals.get(spec.as) ?? [] : []
        if (spec.agg === 'dc') v = new Set(raw.map((x) => String(x))).size
        else if (spec.agg === 'values') {
          const uniq = [...new Set(raw.map((x) => String(x)).filter(Boolean))].sort()
          v = uniq.length > 10 ? `${uniq.slice(0, 10).join(', ')} (+${uniq.length - 10})` : uniq.join(', ')
        } else {
          const arr = raw.map((x) => Number(x)).filter((x) => !Number.isNaN(x))
          if (spec.agg === 'sum') v = arr.reduce((s, x) => s + x, 0)
          else if (spec.agg === 'avg') v = arr.length ? Math.round((arr.reduce((s, x) => s + x, 0) / arr.length) * 10) / 10 : 0
          else if (spec.agg === 'min') v = arr.length ? Math.min(...arr) : 0
          else if (spec.agg === 'max') v = arr.length ? Math.max(...arr) : 0
        }
      }
      out[spec.as] = v
    }
    return out
  })
  return { rows: outRows, truncatedGroups }
}

function computeTopRare(rows: Row[], args: string, mode: 'top' | 'rare'): Row[] {
  const m = /^(?:limit=(\d+)\s+|(\d+)\s+)?([a-zA-Z_]+)$/i.exec(args.trim())
  if (!m) throw new Error(`${mode}: expected "${mode} [limit] <field>"`)
  const limit = Math.max(1, Math.min(QUERY_LIMITS.maxGroups, parseInt(m[1] ?? m[2] ?? '10', 10) || 10))
  const rawField = m[3]!.toLowerCase()
  const field = rawField === 'index' ? 'source' : FIELD_ALIASES[rawField] ? String(FIELD_ALIASES[rawField]) : null
  if (!field) throw new Error(`${mode}: unknown field "${rawField}"`)
  const counts = new Map<string, number>()
  let total = 0
  for (const r of rows) {
    const val = String(r[field] ?? '')
    counts.set(val, (counts.get(val) ?? 0) + 1)
    total += 1
  }
  const sorted = [...counts.entries()].sort((a, b) => mode === 'top' ? b[1] - a[1] : a[1] - b[1])
  return sorted.slice(0, limit).map(([val, count]) => ({
    [field]: val,
    count,
    percent: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
  }))
}

/* ---------------- main entry ---------------- */

export function runSiemQuery(alerts: QueryableAlert[], rawQuery: string): QueryResult {
  const t0 = Date.now()
  const scanned = alerts.length
  const fail = (error: string): QueryResult => ({ ok: false, error, columns: [], rows: [], meta: { scanned, matched: 0, returned: 0, truncated: false, stages: [], elapsedMs: Date.now() - t0 } })

  const query = (rawQuery ?? '').trim()
  if (!query) return fail('empty query — try: query index=* | stats count by severity')
  if (query.length > QUERY_LIMITS.maxQueryLength) return fail(`query too long (${query.length} chars, max ${QUERY_LIMITS.maxQueryLength})`)

  const parts = splitPipeline(query)
  const [searchExpr, ...commands] = parts
  if (commands.length > QUERY_LIMITS.maxStages) return fail(`too many pipeline stages (${commands.length}, max ${QUERY_LIMITS.maxStages})`)

  let termGroups: Term[][]
  try {
    const rawTokens = tokenize(searchExpr)
    termGroups = splitOrGroups(rawTokens).map((g) => g.map((tok) => parseTerm(tok)))
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'invalid search expression')
  }

  // map alerts to rows once; keep rawLog aside for keyword matching
  const withLogs = alerts.map((a) => ({ row: rowOf(a), log: a.rawLog ?? '' }))
  let rows: Row[] = withLogs
    .filter(({ row, log }) => termGroups.length === 0 || termGroups.some((g) => g.every((t) => matchTerm(row as unknown as Row, log, t))))
    .map(({ row }) => row as unknown as Row)
  const matched = rows.length
  const stages: string[] = [`search (${matched} matches)`]
  let truncatedGroups = false

  try {
    for (const cmd of commands) {
      const sp = cmd.indexOf(' ')
      const name = (sp === -1 ? cmd : cmd.slice(0, sp)).toLowerCase()
      const args = sp === -1 ? '' : cmd.slice(sp + 1).trim()
      stages.push(name)

      switch (name) {
        case 'stats': {
          const { specs, by } = parseStats(args)
          const res = computeStats(rows, specs, by)
          rows = res.rows
          if (res.truncatedGroups) truncatedGroups = true
          break
        }
        case 'top':
        case 'rare': {
          rows = computeTopRare(rows, args, name)
          break
        }
        case 'where': {
          const dynamicCols = new Set<string>(rows.flatMap((r) => Object.keys(r).map((k) => k.toLowerCase())))
          const rawTokens = tokenize(args)
          const groups = splitOrGroups(rawTokens).map((g) => g.map((tok) => parseTerm(tok, dynamicCols)))
          rows = rows.filter((r) => groups.length === 0 || groups.some((g) => g.every((t) => matchTerm(r, String(r.rawLog ?? ''), t))))
          break
        }
        case 'sort': {
          const keys = args.split(',').map((s) => s.trim()).filter(Boolean).map((k) => {
            const desc = k.startsWith('-')
            const f = desc ? k.slice(1).trim().toLowerCase() : k.replace(/^\+/, '').trim().toLowerCase()
            const hasRowKey = rows.length > 0 && Object.keys(rows[0]!).some((rk) => rk.toLowerCase() === f)
            const matchedRowKey = hasRowKey ? Object.keys(rows[0]!).find((rk) => rk.toLowerCase() === f)! : null
            const field = matchedRowKey
              ? matchedRowKey
              : f === 'count' || f.startsWith('count_')
              ? f
              : FIELD_ALIASES[f]
              ? String(FIELD_ALIASES[f])
              : f
            if (!field) throw new Error(`sort: unknown field "${f}"`)
            return { field, desc }
          })
          if (!keys.length) throw new Error('sort: needs at least one field')
          rows = [...rows].sort((a, b) => {
            for (const { field, desc } of keys) {
              const av = a[field], bv = b[field]
              const an = Number(av), bn = Number(bv)
              const c = av !== '' && bv !== '' && !Number.isNaN(an) && !Number.isNaN(bn)
                ? an - bn
                : String(av ?? '').localeCompare(String(bv ?? ''))
              if (c !== 0) return desc ? -c : c
            }
            return 0
          })
          break
        }
        case 'head':
        case 'tail': {
          const n = Math.max(1, Math.min(QUERY_LIMITS.maxRows, parseInt(args, 10) || 10))
          rows = name === 'head' ? rows.slice(0, n) : rows.slice(-n)
          break
        }
        case 'dedup': {
          const fs = args.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).map((f) => {
            if (!(f in FIELD_ALIASES)) throw new Error(`dedup: unknown field "${f}"`)
            return String(FIELD_ALIASES[f])
          })
          if (!fs.length) throw new Error('dedup: needs at least one field')
          const seen = new Set<string>()
          rows = rows.filter((r) => {
            const k = fs.map((f) => String(r[f] ?? '')).join(' § ')
            if (seen.has(k)) return false
            seen.add(k)
            return true
          })
          break
        }
        case 'table':
        case 'fields': {
          const fs = args.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
          if (!fs.length) throw new Error(`${name}: needs at least one field`)
          rows = rows.map((r) => {
            const out: Row = {}
            for (const f of fs) {
              if (f in r) { out[f] = r[f]; continue }
              if (f === 'index') { out[f] = r.source; continue }
              if (f in FIELD_ALIASES) { out[String(FIELD_ALIASES[f])] = r[String(FIELD_ALIASES[f])]; continue }
              throw new Error(`${name}: unknown field "${f}"`)
            }
            return out
          })
          break
        }
        default:
          throw new Error(`unknown command "| ${name}" — allowed: stats, top, rare, where, sort, head, tail, dedup, table, fields`)
      }
    }
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'pipeline error')
  }

  const truncated = rows.length > QUERY_LIMITS.maxRows
  const outRows = rows.slice(0, QUERY_LIMITS.maxRows)
  const columns = outRows.length ? [...new Set(outRows.flatMap((r) => Object.keys(r)))] : []
  const meta: QueryResult['meta'] = {
    scanned, matched, returned: outRows.length, truncated, stages, elapsedMs: Date.now() - t0,
  }
  if (truncatedGroups) meta.truncatedGroups = true
  return {
    ok: true,
    columns,
    rows: outRows,
    meta,
  }
}

// ============================================================
// v105 — exportQuerySyntax: translate one SOC IR-Shell query into
// the three dialects a real analyst pastes into their own tools.
// Splunk SPL is the platform's native tongue (identity); Sentinel
// KQL and Elastic ES|QL are honest translations — where a stage
// has no direct equivalent, the marker stays VISIBLE instead of
// being silently dropped.
// ============================================================
export interface QueryDialectVariant {
  engine: string
  code: string
  note?: string
}

function translateWhereClause(expr: string, dialect: 'kql' | 'esql'): string {
  const opMap: Record<string, string> = { '=': '==', '!=': '!=', '>=': '>=', '<=': '<=', '>': '>', '<': '<' }
  const re = /([A-Za-z_][\w.-]*)\s*(>=|<=|!=|==|=|>|<)\s*("[^"]*"|'[^']*'|[^\s]+)|\b(AND|OR)\b/gi
  const parts: string[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(expr)) !== null) {
    if (m[1] && m[2] && m[3]) {
      const k = m[1]
      const op = opMap[m[2]] ?? m[2]
      const rawV = m[3].replace(/^["']|["']$/g, '')
      const isNum = /^\d+(?:\.\d+)?$/.test(rawV)
      const val = isNum ? rawV : `"${rawV}"`
      parts.push(`${k} ${op} ${val}`)
    } else if (m[4]) {
      const conn = m[4].toUpperCase()
      parts.push(dialect === 'kql' ? conn.toLowerCase() : conn)
    }
  }
  if (!parts.length) return expr
  // insert implicit AND/and between adjacent comparison predicates
  const joined: string[] = []
  for (let i = 0; i < parts.length; i++) {
    const cur = parts[i]!
    const prev = parts[i - 1]
    const isConn = (s: string) => s === 'and' || s === 'or' || s === 'AND' || s === 'OR'
    if (i > 0 && prev && !isConn(prev) && !isConn(cur)) {
      joined.push(dialect === 'kql' ? 'and' : 'AND')
    }
    joined.push(cur)
  }
  return joined.join(' ')
}

function translateStatsAggs(aggRaw: string, dialect: 'kql' | 'esql'): string {
  const items = aggRaw.split(',').map((s) => s.trim()).filter(Boolean)
  if (!items.length) return 'count()'
  const out = items.map((item) => {
    const m = /^(count|dc|sum|avg|min|max|values)(?:\s*\(\s*([a-zA-Z_][\w.-]*|\*)?\s*\))?(?:\s+as\s+([a-zA-Z_0-9]+))?$/i.exec(item)
    if (!m) return item
    const fn = m[1]!.toLowerCase()
    const field = m[2] && m[2] !== '*' ? m[2] : ''
    const alias = m[3]
    let expr: string
    if (dialect === 'kql') {
      const map: Record<string, string> = {
        count: field ? `count(${field})` : 'count()',
        dc: `dcount(${field})`,
        sum: `sum(${field})`,
        avg: `avg(${field})`,
        min: `min(${field})`,
        max: `max(${field})`,
        values: `make_set(${field})`,
      }
      expr = map[fn] ?? item
    } else {
      const map: Record<string, string> = {
        count: field ? `COUNT(${field})` : 'count()',
        dc: `COUNT_DISTINCT(${field})`,
        sum: `SUM(${field})`,
        avg: `AVG(${field})`,
        min: `MIN(${field})`,
        max: `MAX(${field})`,
        values: `VALUES(${field})`,
      }
      expr = map[fn] ?? item
    }
    return alias ? `${alias} = ${expr}` : expr
  })
  return out.join(', ')
}

export function exportQuerySyntax(raw: string): { ok: true; variants: QueryDialectVariant[] } | { ok: false; error: string } {
  const q = (raw ?? '').trim()
  if (!q) return { ok: false, error: 'empty query — nothing to export' }

  // ---- split base search + pipeline stages (quote-aware) ----
  const segments = splitPipeline(q)
  const base = (segments[0] ?? '').trim()
  const stages = segments.slice(1)

  // ---- base terms: index=, index!=, key=value, key>=value, "free text" ----
  const terms: Array<{ k: string; op: string; v: string } | { phrase: string }> = []
  let index = '*'
  let negIndex: string | null = null
  const baseRe = /(index!=\S+)|(index=\S+)|([A-Za-z_][\w.-]*\s*(?:>=|<=|!=|=|>|<)\s*"[^"]*"|[A-Za-z_][\w.-]*\s*(?:>=|<=|!=|=|>|<)\s*[^\s]+)|("[^"]*")/g
  for (const m of base.matchAll(baseRe)) {
    if (m[1]) negIndex = m[1].slice('index!='.length)
    else if (m[2]) index = m[2].slice('index='.length)
    else if (m[3]) {
      const kv = m[3].match(/^([A-Za-z_][\w.-]*)\s*(>=|<=|!=|=|>|<)\s*"?([^"]*)"?\s*$/)
      if (kv) terms.push({ k: kv[1]!, op: kv[2]!, v: kv[3]! })
    } else if (m[4]) terms.push({ phrase: m[4]!.slice(1, -1) })
  }

  // ---- table name per dialect ----
  const table = index === '*' ? 'soc-*' : `${index}_CL`

  // ---- KQL where-chain from the base terms ----
  const whereParts: string[] = []
  const phrases: string[] = []
  if (negIndex) whereParts.push(`source != "${negIndex}"`)
  for (const t of terms) {
    if ('phrase' in t) { phrases.push(t.phrase); continue }
    const opMap: Record<string, string> = { '=': '==', '!=': '!=', '>=': '>=', '<=': '<=', '>': '>', '<': '<' }
    const ko = opMap[t.op] ?? '=='
    const isNum = /^\d+(?:\.\d+)?$/.test(t.v)
    const quoted = !isNum && (t.op === '=' || t.op === '!=' || t.op === '>=' || t.op === '<=') ? `"${t.v}"` : t.v
    whereParts.push(`${t.k} ${ko} ${quoted}`)
  }

  // ---- translate pipeline stages ----
  const kqlLines: string[] = []
  const esLines: string[] = []
  for (const st of stages) {
    const name = st.split(/\s+/)[0]!.toLowerCase()
    const rest = st.slice(name.length).trim()
    if (name === 'stats') {
      const by = /\bby\s+(.+)$/i.exec(rest)?.[1]?.trim() ?? ''
      const agg = rest.replace(/\s*\bby\s+.+$/i, '').trim() || 'count()'
      kqlLines.push(`| summarize ${translateStatsAggs(agg, 'kql')}${by ? ` by ${by}` : ''}`)
      esLines.push(`| STATS ${translateStatsAggs(agg, 'esql')}${by ? ` BY ${by}` : ''}`)
    } else if (name === 'top' || name === 'rare') {
      const m = /^(?:limit=(\d+)\s+|(\d+)\s+)?([a-zA-Z_]+)$/i.exec(rest)
      const n = m?.[1] ?? m?.[2] ?? '10'
      const field = m?.[3] ?? rest
      const dir = name === 'top' ? 'desc' : 'asc'
      kqlLines.push(`| summarize count() by ${field} | order by count_ ${dir} | limit ${n}`)
      esLines.push(`| STATS count = COUNT(*) BY ${field} | SORT count ${dir.toUpperCase()} | LIMIT ${n}`)
    } else if (name === 'sort') {
      const desc = rest.startsWith('-')
      const field = rest.replace(/^[-+]/, '').trim()
      kqlLines.push(`| order by ${field} ${desc ? 'desc' : 'asc'}`)
      esLines.push(`| SORT ${field} ${desc ? 'DESC' : 'ASC'}`)
    } else if (name === 'head') {
      kqlLines.push(`| limit ${rest || '10'}`)
      esLines.push(`| LIMIT ${rest || '10'}`)
    } else if (name === 'tail') {
      kqlLines.push(`| tail ${rest || '10'} (no direct KQL equivalent — sort desc + limit instead)`)
      esLines.push(`| (no direct ES|QL equivalent — SORT DESC + LIMIT instead)`)
    } else if (name === 'dedup') {
      const field = rest || 'host'
      kqlLines.push(`| summarize arg_max(TimeGenerated, *) by ${field}  // distinct ${field}: dedup keeps the newest row, summarize arg_max keeps every column of it`)
      esLines.push(`| STATS ... BY ${field}  // dedup keeps the newest row — ES|QL needs LIMIT BY + SORT`)
    } else if (name === 'table' || name === 'fields') {
      const cols = rest.split(/[\s,]+/).filter(Boolean).join(', ')
      kqlLines.push(`| project ${cols}`)
      esLines.push(`| KEEP ${cols}`)
    } else if (name === 'where') {
      kqlLines.push(`| where ${translateWhereClause(rest, 'kql')}`)
      esLines.push(`| WHERE ${translateWhereClause(rest, 'esql')}`)
    } else {
      kqlLines.push(`| ${st}   // no direct KQL equivalent`)
      esLines.push(`| ${st}   // no direct ES|QL equivalent`)
    }
  }

  // ---- assemble the three variants ----
  const spl = q
  const kql = [
    `${table}`,
    ...phrases.map((p) => `| search "${p}"`),
    ...(whereParts.length ? [`| where ${whereParts.join(' and ')}`] : []),
    ...kqlLines,
  ].join('\n')
  let esql = [
    `FROM ${table}`,
    ...(whereParts.length ? [`| WHERE ${whereParts.join(' AND ')}`] : []),
    ...esLines,
  ].join('\n')
  if (phrases.length) {
    esql += `\n  // free-text terms (${phrases.map((p) => `"${p}"`).join(', ')}): run from the KQL search bar or MATCH() — ES|QL has no bare-phrase WHERE`
  }

  return {
    ok: true,
    variants: [
      { engine: 'Splunk SPL', code: spl, note: 'native — runs as-is' },
      { engine: 'Microsoft Sentinel KQL', code: kql },
      { engine: 'Elastic ES|QL', code: esql },
    ],
  }
}
