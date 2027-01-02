// ============================================================
// Bounded KQL (Microsoft Sentinel / Defender XDR) runner +
// real-world KQL/SPL console telemetry drills.
//
// Compiles safe KQL pipelines onto the bounded runSiemQuery engine
// (pure, zero dependencies, zero eval, zero grading-meta exposure).
// ============================================================
import { runSiemQuery, QUERY_LIMITS, type QueryableAlert, type QueryResult } from './siem-query'

export const KQL_TABLE_MAP: Record<string, string> = {
  securityalert: '*',
  securityevent: 'siem',
  commonsecuritylog: 'firewall',
  deviceprocessevents: 'edr',
  devicefileevents: 'edr',
  deviceregistryevents: 'edr',
  devicenetworkevents: 'ndr',
  signinlogs: 'iam',
  auditlogs: 'iam',
  identitylogonevents: 'iam',
  emailevents: 'email',
  emailurlinfo: 'email',
  emailattachmentinfo: 'email',
  cloudappevents: 'saas',
  azureactivity: 'cloud',
  awscloudtrail: 'cloud',
  containerlog: 'k8s',
}

const KQL_FIELD_MAP: Record<string, string> = {
  timegenerated: '_time',
  timestamp: '_time',
  devicename: 'host',
  computer: 'host',
  hostname: 'host',
  host: 'host',
  accountname: 'user',
  userprincipalname: 'user',
  initiatingprocessaccountname: 'user',
  username: 'user',
  user: 'user',
  remoteip: 'src_ip',
  ipaddress: 'src_ip',
  sourceip: 'src_ip',
  src_ip: 'src_ip',
  destinationip: 'dst_ip',
  dst_ip: 'dst_ip',
  remoteport: 'dst_port',
  dst_port: 'dst_port',
  alertseverity: 'severity',
  severity: 'severity',
  alertname: 'title',
  title: 'title',
  tactic: 'mitre_tactic',
  mitre_tactic: 'mitre_tactic',
  techniqueid: 'mitre_id',
  mitre_id: 'mitre_id',
  actiontype: 'type',
  alerttype: 'type',
  type: 'type',
  category: 'category',
  source: 'source',
  status: 'status',
  protocol: 'protocol',
  riskscore: 'risk',
  risk: 'risk',
  count_: 'count',
}

function mapField(raw: string): string {
  const k = raw.trim().toLowerCase()
  return KQL_FIELD_MAP[k] ?? k
}

function mapWhereClause(expr: string): string {
  const re = /\b([A-Za-z_][A-Za-z0-9_]*)\s*(==|=~|!=|!~|>=|<=|>|<)\s*("[^"]*"|'[^']*'|\S+)|\b([A-Za-z_][A-Za-z0-9_]*)\s+(contains|has|startswith|endswith)\s+("[^"]*"|'[^']*'|\S+)|\b(and|or)\b/gi
  const tokens: string[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(expr)) !== null) {
    if (m[1] && m[2] && m[3]) {
      const f = mapField(m[1])
      const rawOp = m[2]
      const clean = m[3].replace(/^['"]|['"]$/g, '')
      const op = rawOp === '==' || rawOp === '=~' ? '=' : rawOp === '!=' || rawOp === '!~' ? '!=' : rawOp
      const val = /\s/.test(clean) ? `"${clean}"` : clean
      tokens.push(`${f}${op}${val}`)
    } else if (m[4] && m[5] && m[6]) {
      const f = mapField(m[4])
      const kind = m[5].toLowerCase()
      const clean = m[6].replace(/^['"]|['"]$/g, '')
      const pat = kind === 'startswith' ? `${clean}*` : kind === 'endswith' ? `*${clean}` : `*${clean}*`
      const val = /\s/.test(pat) ? `"${pat}"` : pat
      tokens.push(`${f}=${val}`)
    } else if (m[7]) {
      if (m[7].toLowerCase() === 'or') tokens.push('OR')
      // implicit AND between adjacent terms
    }
  }
  return tokens.join(' ').trim()
}

function splitKqlPipeline(input: string): string[] {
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
      if (cur.trim()) parts.push(cur.trim())
      cur = ''
      continue
    }
    cur += ch
  }
  if (cur.trim()) parts.push(cur.trim())
  return parts
}

export interface KqlCompileResult {
  ok: boolean
  table?: string
  spl?: string
  error?: string
}

/** Transpile a bounded KQL query (Sentinel / Defender XDR) into the safe SPL pipeline. */
export function compileKqlToSpl(rawKql: string): KqlCompileResult {
  const kql = rawKql.trim()
  if (!kql) return { ok: false, error: 'empty KQL query — start with a table such as SecurityAlert, DeviceProcessEvents, SigninLogs, or EmailEvents' }
  if (kql.length > QUERY_LIMITS.maxQueryLength) return { ok: false, error: `query exceeds ${QUERY_LIMITS.maxQueryLength} chars` }

  const parts = splitKqlPipeline(kql)
  const tableRaw = parts[0]!.split(/\s+/)[0]!.toLowerCase()
  const idx = KQL_TABLE_MAP[tableRaw]
  if (!idx) {
    return {
      ok: false,
      error: `unknown KQL table "${parts[0]}". Try: SecurityAlert, DeviceProcessEvents, DeviceNetworkEvents, SigninLogs, EmailEvents, CloudAppEvents, AWSCloudTrail, AzureActivity`,
    }
  }

  const baseTerms: string[] = idx === '*' ? ['index=*'] : [`index=${idx}`]
  const stages: string[] = []

  for (const st of parts.slice(1)) {
    const lower = st.toLowerCase()
    if (lower.startsWith('where ')) {
      const clause = mapWhereClause(st.slice(6))
      if (clause) stages.push(`where ${clause}`)
    } else if (lower.startsWith('search ')) {
      const term = st.slice(7).trim().replace(/^['"]|['"]$/g, '')
      if (term) baseTerms.push(term.includes(' ') ? `"${term}"` : term)
    } else if (lower.startsWith('project ')) {
      const cols = st.slice(8).split(',').map((c) => mapField(c.split('=')[0]!.trim())).filter(Boolean)
      if (cols.length) stages.push(`table ${cols.join(',')}`)
    } else if (lower.startsWith('summarize ')) {
      const rest = st.slice(10).trim()
      const bySplit = rest.split(/\s+by\s+/i)
      const aggExpr = bySplit[0]!.trim()
      const byCols = (bySplit[1] ?? '').split(',').map((c) => mapField(c)).filter(Boolean)
      let splAgg = 'count'
      const dcnt = /dcount\(\s*([A-Za-z_][A-Za-z0-9_]*)\s*\)/i.exec(aggExpr)
      const sumM = /sum\(\s*([A-Za-z_][A-Za-z0-9_]*)\s*\)/i.exec(aggExpr)
      const avgM = /avg\(\s*([A-Za-z_][A-Za-z0-9_]*)\s*\)/i.exec(aggExpr)
      const minM = /min\(\s*([A-Za-z_][A-Za-z0-9_]*)\s*\)/i.exec(aggExpr)
      const maxM = /max\(\s*([A-Za-z_][A-Za-z0-9_]*)\s*\)/i.exec(aggExpr)
      if (dcnt) splAgg = `dc(${mapField(dcnt[1]!)})`
      else if (sumM) splAgg = `sum(${mapField(sumM[1]!)})`
      else if (avgM) splAgg = `avg(${mapField(avgM[1]!)})`
      else if (minM) splAgg = `min(${mapField(minM[1]!)})`
      else if (maxM) splAgg = `max(${mapField(maxM[1]!)})`
      stages.push(byCols.length ? `stats ${splAgg} by ${byCols.join(',')}` : `stats ${splAgg}`)
    } else if (lower.startsWith('order by ') || lower.startsWith('sort by ')) {
      const body = st.replace(/^(order|sort)\s+by\s+/i, '').trim()
      const [colRaw, dirRaw] = body.split(/\s+/)
      const col = mapField(colRaw ?? 'count')
      const desc = !dirRaw || dirRaw.toLowerCase() === 'desc'
      stages.push(`sort ${desc ? '-' : '+'}${col}`)
    } else if (lower.startsWith('take ') || lower.startsWith('limit ')) {
      const n = parseInt(st.split(/\s+/)[1] ?? '10', 10)
      if (!Number.isFinite(n) || n < 1) return { ok: false, error: `invalid take/limit value in "${st}"` }
      stages.push(`head ${Math.min(n, QUERY_LIMITS.maxRows)}`)
    } else if (lower.startsWith('top ')) {
      const m = /^top\s+(\d+)\s+by\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s+(asc|desc))?/i.exec(st)
      if (!m) return { ok: false, error: `invalid top syntax: "${st}" — expected: top N by Field [desc|asc]` }
      const n = Math.min(parseInt(m[1]!, 10) || 10, QUERY_LIMITS.maxRows)
      const field = mapField(m[2]!)
      const desc = !m[3] || m[3].toLowerCase() === 'desc'
      stages.push(`sort ${desc ? '-' : '+'}${field}`)
      stages.push(`head ${n}`)
    } else if (lower.startsWith('distinct ')) {
      const cols = st.slice(9).split(',').map((c) => mapField(c)).filter(Boolean)
      if (cols.length) {
        stages.push(`dedup ${cols[0]}`)
        stages.push(`table ${cols.join(',')}`)
      }
    } else {
      return { ok: false, error: `unsupported KQL operator "${st.split(/\s+/)[0]}". Supported: where, search, project, summarize, order by, sort by, take, limit, top, distinct` }
    }
  }

  return { ok: true, table: tableRaw, spl: [baseTerms.join(' '), ...stages].join(' | ') }
}

/** Execute a bounded KQL query against the live generated alert stream. */
export function runKqlQuery(alerts: QueryableAlert[], rawKql: string): QueryResult & { compiledSpl?: string; table?: string } {
  const c = compileKqlToSpl(rawKql)
  if (!c.ok || !c.spl) {
    return {
      ok: false,
      error: c.error ?? 'KQL compilation failed',
      columns: [],
      rows: [],
      meta: { scanned: alerts.length, matched: 0, returned: 0, truncated: false, stages: [], elapsedMs: 0 },
    }
  }
  const res = runSiemQuery(alerts, c.spl)
  return { ...res, compiledSpl: c.spl, table: c.table }
}

export interface TelemetryDrill {
  id: string
  dialect: 'kql' | 'spl'
  platform: 'Microsoft Sentinel' | 'Defender XDR' | 'Splunk ES'
  seat: 'L1' | 'L2'
  title: string
  prompt: string
  tableOrIndex: string
  requiredOps: string[]
  expectedColumns: string[]
  /** Shown ONLY when Guide Mode is ON and learner explicitly asks for a hint. */
  hint: string
}

export const TELEMETRY_DRILLS: TelemetryDrill[] = [
  {
    id: 'sentinel-sev',
    dialect: 'kql',
    platform: 'Microsoft Sentinel',
    seat: 'L1',
    title: 'Queue severity breakdown',
    prompt: 'Summarize all live SecurityAlert rows by Severity so the shift lead can see queue volume per band.',
    tableOrIndex: 'SecurityAlert',
    requiredOps: ['summarize', 'by'],
    expectedColumns: ['severity', 'count'],
    hint: 'Start with SecurityAlert, pipe into summarize count() by Severity.',
  },
  {
    id: 'defender-edr',
    dialect: 'kql',
    platform: 'Defender XDR',
    seat: 'L1',
    title: 'Endpoint alert triage table',
    prompt: 'Query DeviceProcessEvents and project DeviceName, AccountName, and AlertSeverity capped at 10 rows.',
    tableOrIndex: 'DeviceProcessEvents',
    requiredOps: ['project', 'take'],
    expectedColumns: ['host', 'user', 'severity'],
    hint: 'Pipe DeviceProcessEvents into project DeviceName, AccountName, AlertSeverity | take 10.',
  },
  {
    id: 'entra-signin',
    dialect: 'kql',
    platform: 'Microsoft Sentinel',
    seat: 'L2',
    title: 'Top identity accounts triggering IAM alerts',
    prompt: 'Query SigninLogs, aggregate alert counts by AccountName, and order descending.',
    tableOrIndex: 'SigninLogs',
    requiredOps: ['summarize', 'order'],
    expectedColumns: ['user', 'count'],
    hint: 'Use SigninLogs | summarize count() by AccountName | order by count_ desc.',
  },
  {
    id: 'mdo-email',
    dialect: 'kql',
    platform: 'Defender XDR',
    seat: 'L1',
    title: 'Email security threat sweep',
    prompt: 'Inspect EmailEvents and project TimeGenerated, AlertName, and RemoteIP.',
    tableOrIndex: 'EmailEvents',
    requiredOps: ['project'],
    expectedColumns: ['_time', 'title', 'src_ip'],
    hint: 'Use EmailEvents | project TimeGenerated, AlertName, RemoteIP | take 15.',
  },
  {
    id: 'cloud-iam',
    dialect: 'kql',
    platform: 'Microsoft Sentinel',
    seat: 'L2',
    title: 'Cloud control-plane technique rollup',
    prompt: 'Query AWSCloudTrail and group alert counts by TechniqueId.',
    tableOrIndex: 'AWSCloudTrail',
    requiredOps: ['summarize', 'by'],
    expectedColumns: ['mitre_id', 'count'],
    hint: 'Use AWSCloudTrail | summarize count() by TechniqueId.',
  },
  {
    id: 'splunk-top-src',
    dialect: 'spl',
    platform: 'Splunk ES',
    seat: 'L1',
    title: 'Noisiest source IPs',
    prompt: 'Find the top source IPs across index=* ordered highest count first.',
    tableOrIndex: 'index=*',
    requiredOps: ['stats', 'sort'],
    expectedColumns: ['src_ip', 'count'],
    hint: 'Try index=* | stats count by src_ip | sort -count | head 10.',
  },
  {
    id: 'splunk-mitre',
    dialect: 'spl',
    platform: 'Splunk ES',
    seat: 'L2',
    title: 'ATT&CK technique distribution',
    prompt: 'Roll up index=* by mitre_id sorted by descending count to spot dominant tradecraft.',
    tableOrIndex: 'index=*',
    requiredOps: ['stats', 'by'],
    expectedColumns: ['mitre_id', 'count'],
    hint: 'Try index=* | stats count by mitre_id | sort -count.',
  },
  {
    id: 'splunk-crit-host',
    dialect: 'spl',
    platform: 'Splunk ES',
    seat: 'L2',
    title: 'Critical alerts by host',
    prompt: 'Filter index=* for severity=Critical and aggregate counts by host.',
    tableOrIndex: 'index=*',
    requiredOps: ['severity=critical', 'stats'],
    expectedColumns: ['host', 'count'],
    hint: 'Try index=* severity=Critical | stats count by host | sort -count.',
  },
  {
    id: 'entra-audit-ops',
    dialect: 'kql',
    platform: 'Microsoft Sentinel',
    seat: 'L2',
    title: 'Entra ID directory & MFA audit sweep',
    prompt: 'Query AuditLogs, project TimeGenerated, AccountName, and AlertName, and limit output to 15 rows.',
    tableOrIndex: 'AuditLogs',
    requiredOps: ['project', 'take'],
    expectedColumns: ['_time', 'user', 'title'],
    hint: 'Use AuditLogs | project TimeGenerated, AccountName, AlertName | take 15.',
  },
  {
    id: 'mdo-url-triage',
    dialect: 'kql',
    platform: 'Defender XDR',
    seat: 'L1',
    title: 'Email URL click campaign rollup',
    prompt: 'Query EmailUrlInfo and summarize alert counts by RemoteIP ordered descending.',
    tableOrIndex: 'EmailUrlInfo',
    requiredOps: ['summarize', 'order'],
    expectedColumns: ['src_ip', 'count'],
    hint: 'Use EmailUrlInfo | summarize count() by RemoteIP | order by count_ desc.',
  },
  {
    id: 'cloud-azure-activity',
    dialect: 'kql',
    platform: 'Microsoft Sentinel',
    seat: 'L2',
    title: 'Azure control-plane actionable events',
    prompt: 'Query AzureActivity, exclude AlertSeverity == "Info", and summarize counts by TechniqueId.',
    tableOrIndex: 'AzureActivity',
    requiredOps: ['where', 'summarize'],
    expectedColumns: ['mitre_id', 'count'],
    hint: 'Use AzureActivity | where AlertSeverity != "Info" | summarize count() by TechniqueId.',
  },
  {
    id: 'splunk-email-src',
    dialect: 'spl',
    platform: 'Splunk ES',
    seat: 'L1',
    title: 'Top email alert sources',
    prompt: 'Query index=* filtered to source="Email Gateway" and count alerts by user.',
    tableOrIndex: 'index=*',
    requiredOps: ['stats', 'by'],
    expectedColumns: ['user', 'count'],
    hint: 'Try index=* source="Email Gateway" | stats count by user | sort -count.',
  },
]

export interface DrillGrade {
  ok: boolean
  passed: boolean
  drillId: string
  dialect: 'kql' | 'spl'
  feedback: string
  missingOps: string[]
  missingColumns: string[]
  rowCount: number
  compiledSpl?: string
}

function stripQueryComments(input: string): string {
  return input
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .trim()
}

/** Grade a telemetry drill by real execution + column/operator equivalence (never exact-string matching). */
export function gradeTelemetryDrill(drillId: string, alerts: QueryableAlert[], userQuery: string): DrillGrade {
  const drill = TELEMETRY_DRILLS.find((d) => d.id === drillId)
  if (!drill) {
    return { ok: false, passed: false, drillId, dialect: 'kql', feedback: `unknown drill "${drillId}"`, missingOps: [], missingColumns: [], rowCount: 0 }
  }
  const q = stripQueryComments(userQuery)
  const qLower = q.toLowerCase()
  const res = drill.dialect === 'kql' ? runKqlQuery(alerts, q) : runSiemQuery(alerts, q)
  if (!res.ok) {
    return {
      ok: true,
      passed: false,
      drillId: drill.id,
      dialect: drill.dialect,
      feedback: `syntax error: ${res.error}`,
      missingOps: [],
      missingColumns: [],
      rowCount: 0,
    }
  }
  const missingOps: string[] = []
  for (const op of drill.requiredOps) {
    const ok = op === 'take' ? /\b(take|limit|top)\b/.test(qLower)
      : op === 'order' ? /\b(order|sort|top)\b/.test(qLower)
      : op === 'severity=critical' ? /severity\s*(?:==|=~|=)\s*["']?critical["']?/.test(qLower)
      : qLower.includes(op)
    if (!ok) missingOps.push(op)
  }
  const colsLower = res.columns.map((c) => c.toLowerCase())
  const missingColumns = drill.expectedColumns.filter((c) => !colsLower.includes(c))
  const tableOk = drill.dialect === 'kql'
    ? (res as { table?: string }).table === drill.tableOrIndex.toLowerCase()
    : qLower.includes('index=*') || !qLower.includes('index=')
  if (!tableOk) missingOps.push(`table:${drill.tableOrIndex}`)

  const passed = missingOps.length === 0 && missingColumns.length === 0
  return {
    ok: true,
    passed,
    drillId: drill.id,
    dialect: drill.dialect,
    feedback: passed
      ? `PASS (${drill.platform}): ${res.meta.returned} row(s) returned with expected columns [${res.columns.join(', ')}].`
      : `Needs adjustment — missing ${[
          missingOps.length ? `operators [${missingOps.join(', ')}]` : '',
          missingColumns.length ? `columns [${missingColumns.join(', ')}]` : '',
        ].filter(Boolean).join(' and ')}. Returned columns: [${res.columns.join(', ')}].`,
    missingOps,
    missingColumns,
    rowCount: res.meta.returned,
    compiledSpl: (res as { compiledSpl?: string }).compiledSpl,
  }
}

export const KQL_HELP = `kql — bounded Microsoft Sentinel / Defender XDR search over live events

  kql SecurityAlert | summarize count() by Severity | order by count_ desc
  kql DeviceProcessEvents | project DeviceName, AccountName, AlertSeverity | take 10
  kql SigninLogs | summarize count() by AccountName | top 10 by count_
  kql EmailEvents | where AlertSeverity == "High" | project TimeGenerated, AlertName, RemoteIP
  kql AWSCloudTrail | summarize count() by TechniqueId

  tables    SecurityAlert, SecurityEvent, CommonSecurityLog,
            DeviceProcessEvents, DeviceFileEvents, DeviceRegistryEvents, DeviceNetworkEvents,
            SigninLogs, AuditLogs, IdentityLogonEvents, EmailEvents, CloudAppEvents,
            AzureActivity, AWSCloudTrail, ContainerLog
  ops       where (and/or/contains/has/startswith/endswith) | search | project | summarize count/dcount/sum/avg/min/max by | order by | sort by | take | limit | top | distinct
  drills    type "drills" to list interactive KQL & SPL console drills (graded by live result)`
