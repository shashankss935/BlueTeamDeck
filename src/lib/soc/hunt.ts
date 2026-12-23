// ============================================================
// CyberRange SOC — Threat Hunt mode (v17)
// A dedicated hunting workflow over the LIVE simulated estate,
// structured after TaHiTI (Targeted Threat Hunting):
//   Target → Hypothesis → Investigate → Triage (→ iterate)
// with PEAK framing (hypothesis-driven + entity/analytics-based
// entry points). A hunt scans the live alert pool for candidates
// that match the hypothesis, the analyst triages each candidate
// (suspicious / benign / uncertain), then closes the hunt with a
// documented outcome: TP found, benign proven, or a detection
// gap recorded for the detection-engineering backlog.
// Server-only. Sessions persist via the v17 shift snapshot.
// ============================================================

import type { AlertView } from '@/lib/soc/store'
import { IOA_RULES, type IoaRule } from '@/lib/soc/ioa'

export type HuntKind = 'intel' | 'technique' | 'anomaly' | 'data-source'
export type HuntCall = 'suspicious' | 'benign' | 'uncertain'
export type HuntOutcome = 'tp' | 'bp' | 'gap'

export interface HuntHypothesis {
  id: string
  kind: HuntKind
  title: string
  statement: string                 // testable hypothesis
  attackId?: string
  dataSources: string[]
  queryPlan: string[]               // ordered SPL-flavored queries the hunt would run
  baseline: string                  // what benign looks like (the FP trap)
  /** TaHiTI: how this hypothesis was targeted */
  entry: 'Threat-intel driven' | 'Technique/TTP driven' | 'Anomaly driven' | 'Data-source driven'
}

export interface HuntCandidate {
  alertId: string
  title: string
  type: string
  severity: string
  source: string
  attackId?: string
  createdAt: string
  reason: string                    // why the hunt surfaced this
  /* v18 investigation upgrade: entity context for pivoting */
  hostname?: string
  username?: string
  chainId?: string
  srcIP?: string                    // pivotable source IP (snapshot of the alert at capture time)
  rawLog?: string                   // trimmed raw telemetry for drill-in
  similar?: number                  // other pool alerts sharing this title
}

/** Executed query step — rows aggregated over the LIVE pool, not canned text. */
export interface HuntQueryRow { label: string; count: number; note?: string }
export interface HuntQueryResult {
  qIdx: number
  query: string
  rows: HuntQueryRow[]
  scanned: number
  matched: number                   // pool alerts the hypothesis matcher flagged
}

/** Hunt journal entry — every investigative action is recorded (the hunter's notebook). */
export interface HuntStep {
  at: string
  kind: 'query' | 'pivot' | 'note' | 'triage'
  label: string
}

export interface HuntFinding {
  alertId: string
  title: string
  call: HuntCall
  note: string
  at: string
}

export interface HuntSession {
  id: string
  hypothesisId: string
  title: string
  kind: HuntKind
  entry: string
  startedAt: string
  status: 'active' | 'closed' | 'abandoned'
  closedAt?: string
  candidates: HuntCandidate[]
  findings: HuntFinding[]
  conclusion?: string
  outcome?: HuntOutcome
  /* v18 investigation upgrade: the hunt journal + what was actually run */
  steps: HuntStep[]
  queriesRun: number[]
  pivots: Array<{ key: string; kind: string; at: string }>
  /* v22: hunter-written custom queries executed this session */
  customQueries?: number
  /* v22: alternative hypotheses considered (PEAK discipline) */
  alternativesConsidered?: string[]
}

export interface HuntWire {
  hypotheses: HuntHypothesis[]
  sessions: HuntSession[]           // newest first
  active: HuntSession | null
  poolSize: number
}

/* ---------------- hypothesis catalog ---------------- */

export const HUNT_HYPOTHESES: HuntHypothesis[] = [
  {
    id: 'tech-t1059',
    kind: 'technique', entry: 'Technique/TTP driven', attackId: 'T1059',
    title: 'Encoded / LOLBin command execution beyond the change window',
    statement: 'PowerShell or script interpreters spawned by Office documents, from user-writable paths, or with -enc/-nop flags are running on workstations outside the patch/change window — some may have no EDR detection yet.',
    dataSources: ['EDR process tree', 'Sysmon Event ID 1', 'PowerShell operational log 4104'],
    queryPlan: [
      'index=edr EventCode=1 parent_process IN ("winword.exe","excel.exe","outlook.exe","w3wp.exe") | stats count by host, child_process',
      'index=powershell EventCode=4104 script_block IN ("* -enc *","* -w hidden *","*FromBase64String*") earliest=-24h | stats values(host) by script_block',
      'index=edr child_process IN ("powershell.exe","cmd.exe","mshta.exe","rundll32.exe") file_path="*\\\\Users\\\\*" | stats count by host, child_process, file_path',
    ],
    baseline: 'SCCM and software-deployment PowerShell runs from C:\\Windows and signed vendor paths during the 02:00–04:00 maintenance window; helpdesk remotes run from the IT jump host only.',
  },
  {
    id: 'tech-t1071',
    kind: 'technique', entry: 'Technique/TTP driven', attackId: 'T1071.001',
    title: 'Beaconing with low-jitter periodicity to rare destinations',
    statement: 'Workstations maintain periodic outbound connections (~30–90s ±20% jitter) to external destinations seen on fewer than three hosts — the classic C2 timing signature that threshold alerts can miss.',
    dataSources: ['NDR flow records', 'Firewall logs', 'Proxy logs'],
    queryPlan: [
      'index=fw action=allowed dest_ip=!{internal} earliest=-24h | bin _span=60s | stats count by src_ip, dest_ip | where count > 30',
      'index=proxy earliest=-24h | stats stdev(count) as jit avg(count) as mean by src, dest_domain | where jit/mean < 0.25 AND count > 40',
      'index=ndr | rare dest_ip limit=20 by src_ip earliest=-24h | lookup threatintel dest_ip OUTPUT reputation | where reputation="known-bad"',
    ],
    baseline: 'Backup replication (15-min fixed), AV definition pulls (hourly, vendor CDN), and SSO token refresh (5-min, known IdP) all show periodicity — allowlist by destination and jitter profile, not by count alone.',
  },
  {
    id: 'tech-t1110',
    kind: 'technique', entry: 'Technique/TTP driven', attackId: 'T1110.003',
    title: 'Password spraying across the identity plane',
    statement: 'One source (or a small residential-proxy pool) is trying a single common password against many accounts below the per-account lockout threshold — visible only when you pivot from accounts to sources.',
    dataSources: ['Entra ID sign-in logs', 'VPN concentrator', 'Domain controller 4625'],
    queryPlan: [
      'index=azuread result=failed earliest=-24h | stats dc(user) as targets count by ip_address | where targets > 15',
      'index=win EventCode=4625 earliest=-24h | stats values(user) by src_ip | where mv_count(user) > 10',
      'index=vpn auth=result=failure earliest=-24h | stats dc(user) by src_geo | where dc(user) > 8 AND src_geo!="Corporate"',
    ],
    baseline: 'The mail gateway relay generates many failed AUTHs to one account (not many accounts); the batch payroll job logs 2 fixed service accounts at 03:00 — both fail the many-accounts-one-source test.',
  },
  {
    id: 'tech-t1048',
    kind: 'technique', entry: 'Technique/TTP driven', attackId: 'T1048',
    title: 'Exfiltration over non-standard channels',
    statement: 'Data is leaving via DNS TXT/NULL records, cloud-storage uploads from servers that never use them, or TLS to freshly registered domains — none of which trip volume-only DLP rules.',
    dataSources: ['DNS resolver logs', 'DLP', 'Proxy', 'Flow volume'],
    queryPlan: [
      'index=dns record_type IN (TXT,NULL) earliest=-24h | stats sum(bytes) by src_ip, qname | sort -sum(bytes) | head 20',
      'index=dlp rule!=volume-only earliest=-24h | stats sum(bytes) by user, dest, channel | where sum(bytes) > 500MB',
      'index=proxy category="file-sharing" OR category="newly-registered" earliest=-24h | stats sum(bytes_out) by src, domain | sort -bytes_out',
    ],
    baseline: 'The nightly backup sync moves 200GB+ to the approved S3 endpoints and OneDrive tenant sync accounts for the finance group — matched by destination allowlist, not volume.',
  },
  {
    id: 'tech-t1053',
    kind: 'technique', entry: 'Technique/TTP driven', attackId: 'T1053.005',
    title: 'Scheduled-task persistence created outside deployment tooling',
    statement: 'New scheduled tasks created by non-SYSTEM callers, from user-writable paths, or on servers with no change record — persistence that fires once and would never alert again.',
    dataSources: ['Sysmon Event ID 1/19/20', 'EDR timeline', 'Windows Security 4698'],
    queryPlan: [
      'index=sysmon EventCode=19 OR EventCode=20 earliest=-7d | stats values(user) values(command) by host, task_name',
      'index=win EventCode=4698 earliest=-7d | lookup cmdb host OUTPUT owner, change_window | where isnull(change_window)',
      'index=edr action="scheduled_task_created" earliest=-7d caller_path!="*\\\\sccm*" | stats count by host, task_name, caller_path',
    ],
    baseline: 'SCCM client health,VDI profile reset and the backup agent all re-register tasks nightly from SYSTEM under C:\\Windows — allowlisted by caller path and account.',
  },
  {
    id: 'intel-callbacks',
    kind: 'intel', entry: 'Threat-intel driven', attackId: 'T1071',
    title: 'Callbacks to threat-intel-listed infrastructure',
    statement: 'Any host is communicating with destinations currently listed by our TI feeds (OTX / AbuseIPDB / ET-open) — the platform tags intel hits on live detections; hunting finds the ones NO detection fired on.',
    dataSources: ['TI feed matches', 'NDR', 'DNS', 'Proxy'],
    queryPlan: [
      'index=ndr | lookup threatintel dest_ip OUTPUT confidence | where confidence>70 earliest=-24h',
      'index=dns | lookup threatintel qname OUTPUT category | where category="malicious" earliest=-24h | stats values(src_ip) by qname',
      'index=proxy | lookup otx domain OUTPUT pulse_count | where pulse_count>3 earliest=-24h',
    ],
    baseline: 'TI feeds also list the AV vendor CDN and one adversary-emulation range used by the purple team — check feed tags before judging; single-source low-confidence hits need corroboration.',
  },
  {
    id: 'anom-offhours',
    kind: 'anomaly', entry: 'Anomaly driven', attackId: 'T1078',
    title: 'Off-hours administrative and remote-access activity',
    statement: 'Privileged sessions, RDP and remote-service installs between 22:00–05:00 that have no ticket — hands-on-keyboard intrusions keep office hours of their own.',
    dataSources: ['VPN', 'RDP 4624 type 10', 'EDR service installs', 'Change tickets'],
    queryPlan: [
      'index=win EventCode=4624 Logon_Type=10 earliest=-7d | where _time frag(time, "%H") > 22 OR < 5 | lookup tickets user OUTPUT id | where isnull(id)',
      'index=edr action="service_install" earliest=-7d | bin span=1h _time | where hour<5 OR hour>22 | stats values(service) by host, user',
      'index=vpn session_start earliest=-7d group="adm-*" | where hour<5 OR hour>22 | stats count by user, src_geo',
    ],
    baseline: 'The EMEA patch window (01:00–03:00) and the on-call admin rotation legitimately log in at night — join against the on-call schedule before calling it.',
  },
  {
    id: 'ds-dns',
    kind: 'data-source', entry: 'Data-source driven', attackId: 'T1071.004',
    title: 'DNS dataset sweep: tunneling and DGA patterns',
    statement: 'High-entropy subdomains, oversized TXT answers, or algorithmic qname bursts in resolver logs — hunting the DNS dataset directly, not waiting on an EDR proxy alert.',
    dataSources: ['DNS resolver', 'Passive DNS', 'Proxy'],
    queryPlan: [
      'index=dns earliest=-24h | eval len=len(qname) | where len>60 | stats count sum(bytes) by src_ip, qname',
      'index=dns record_type=TXT earliest=-24h | stats count by src_ip | where count>200',
      'index=dns earliest=-24h | eval entropy=entropy(qname) | where entropy>3.5 | stats dc(qname) by src_ip | where dc(qname)>50',
    ],
    baseline: 'CDN sharding (akamai-style long qnames) and the S3 backup client both generate long names — entropy plus volume plus rarity together beat any single condition.',
  },
  {
    id: 'tech-t1552',
    kind: 'technique', entry: 'Technique/TTP driven', attackId: 'T1552',
    title: 'Credentials and keys in the wrong places',
    statement: 'Hardcoded API keys, unattended secrets in repos/pipelines, or fresh OAuth grants reading mail — identity-plane exposure hunting across cloud and DLP sources.',
    dataSources: ['Cloud audit (CloudTrail/Entra)', 'DLP', 'GitHub/CI audit'],
    queryPlan: [
      'index=cloud eventName IN ("CreateAccessKey","ListSecrets","GetSecretValue") earliest=-24h | stats values(user) by eventName, src_ip',
      'index=dlp pattern="secret-key" earliest=-7d | stats count by repo, file, user',
      'index=azuread operation="Consent to application" earliest=-7d | stats values(user) by app_name, permissions',
    ],
    baseline: 'The deploy pipeline rotates its own keys hourly from the CI runner IP and the Jira–GitHub sync app holds standing mail.read consent — allowlist by caller identity, not event name.',
  },
  {
    id: 'anom-lateral',
    kind: 'anomaly', entry: 'Anomaly driven', attackId: 'T1021',
    title: 'Admin-plane hops that deviate from the peer group',
    statement: 'Workstations reaching other workstations over SMB/RDP, or a user touching servers outside their peer-group baseline — lateral movement before any alert threshold trips.',
    dataSources: ['NDR', 'Windows 4624/4648', 'EDR network graph'],
    queryPlan: [
      'index=ndr proto=smb earliest=-24h src_zone="user" dest_zone="user" | stats values(src_ip) by dest_ip | where mv_count>1',
      'index=win EventCode=4648 earliest=-24h | stats dc(dest_host) by user | where dc(dest_host)>avg(dc(dest_host)) by 3x',
      'index=edr conn_out proto=rdp src_zone="user" earliest=-24h | stats count by src_user, dest_host',
    ],
    baseline: 'IT support staff legitimately hop between end-user machines; the jump-server pattern (user → jump host → server) is healthy. The anomaly is DIRECT user-to-user and user-to-unowned-server edges.',
  },
]

/* ---------------- the detection ↔ hunt loop ----------------
 * IOA Detections and Threat Hunt are the two halves of one
 * detection-engineering cycle: rules catch known-unknown behaviors
 * at machine speed; hunts chase behaviors NO rule covers yet; and
 * every hunt outcome feeds back — a "gap" hunt becomes tomorrow's
 * rule, and every rule's blind spots seed the next hypothesis.
 * These helpers are that loop, made navigable in the UI.
 * ----------------------------------------------------------- */

/**
 * Hypothesis that hunts the same behavior as an IOA rule.
 * Exact ATT&CK technique match first, then technique-family
 * (base id, e.g. T1110.001 → T1110), then the explicit fallback
 * map for behavior families no hypothesis names by technique.
 */
const RULE_HUNT_FALLBACK: Record<string, string> = {
  'dns-tunnel-volume': 'ds-dns',        // C2-over-DNS volume → the DNS dataset sweep
  'lateral-fanout': 'anom-lateral',     // remote-service fanout → admin-plane hop deviation
  'exfil-staging': 'tech-t1048',        // exfil over web service → non-standard-channel exfil
  'cloud-takeover': 'tech-t1552',       // valid cloud accounts → identity/secret exposure
  'kerberoast-lateral': 'tech-t1552',   // Kerberoasting → identity/secret exposure
  'oauth-abuse': 'tech-t1552',          // token theft → identity/secret exposure
  'persist-firstseen': 'tech-t1053',    // autostart persistence → scheduled-task persistence
}

export function huntForTechnique(id?: string): HuntHypothesis | null {
  if (!id) return null
  const base = id.split('.')[0]
  return HUNT_HYPOTHESES.find((h) => h.attackId === id)
    ?? HUNT_HYPOTHESES.find((h) => h.attackId?.split('.')[0] === base)
    ?? null
}

export function huntForRule(r: Pick<IoaRule, 'id' | 'mitre'>): HuntHypothesis | null {
  const fb = RULE_HUNT_FALLBACK[r.id]
  if (fb) return HUNT_HYPOTHESES.find((h) => h.id === fb) ?? null
  return huntForTechnique(r.mitre.id)
}

/** IOA rules that already cover a hypothesis's technique — the gap hand-off checklist. */
export function rulesForHunt(hyp: HuntHypothesis): IoaRule[] {
  if (!hyp.attackId) {
    return IOA_RULES.filter((r) => RULE_HUNT_FALLBACK[r.id] === hyp.id)
  }
  const base = hyp.attackId.split('.')[0]
  return IOA_RULES.filter((r) =>
    RULE_HUNT_FALLBACK[r.id] === hyp.id
    || r.mitre.id === hyp.attackId
    || r.mitre.id.split('.')[0] === base,
  )
}

/* ---------------- candidate matching over the live pool ---------------- */

interface Matcher { (a: AlertView): string | null }

const matchers: Record<string, Matcher> = {
  'tech-t1059': (a) => {
    const hay = `${a.type} ${a.title} ${a.rawLog}`.toLowerCase()
    if (/powershell|encoded|lolbin|rundll|mshta|scriptblock|-enc/.test(hay)) return 'script-interpreter execution artifacts in the telemetry'
    return null
  },
  'tech-t1071': (a) => {
    const hay = `${a.type} ${a.title} ${a.rawLog}`.toLowerCase()
    if (/beacon|periodic|jitter|c2|cobalt/.test(hay)) return 'periodic-egress timing signature'
    return null
  },
  'tech-t1110': (a) => {
    const hay = `${a.type} ${a.title} ${a.rawLog}`.toLowerCase()
    if (/spray|brute|password|logon failure|4625/.test(hay)) return 'many-accounts-one-source failure pattern'
    return null
  },
  'tech-t1048': (a) => {
    const hay = `${a.type} ${a.title} ${a.rawLog}`.toLowerCase()
    if (/exfil|upload|transfer|tunnel|dns.*(txt|bytes)|bulk/.test(hay)) return 'non-standard-channel data movement'
    return null
  },
  'tech-t1053': (a) => {
    const hay = `${a.type} ${a.title} ${a.rawLog}`.toLowerCase()
    if (/schedul|task (created|registered)|persistence|autorun|run key/.test(hay)) return 'scheduled-task / autorun persistence event'
    return null
  },
  'intel-callbacks': (a) => (a.enrichment?.intelHits?.length ? `threat-intel hit (${a.enrichment.intelHits.map((h) => h.source).join(', ')})` : null),
  'anom-offhours': (a) => {
    const h = new Date(a.createdAt).getUTCHours()
    const offhours = h >= 22 || h < 5
    if (!offhours) return null
    if (/admin|rdp|remote|service install|privileg|sudo|escalat/i.test(`${a.type} ${a.title}`)) return 'off-hours privileged/remote-access activity'
    return null
  },
  'ds-dns': (a) => {
    const hay = `${a.type} ${a.title} ${a.rawLog}`.toLowerCase()
    if (/dns|dga|qname|tunnel|high-entropy/.test(hay)) return 'resolver-log anomaly (entropy/length/TXT)'
    return null
  },
  'tech-t1552': (a) => {
    const hay = `${a.type} ${a.title} ${a.rawLog}`.toLowerCase()
    if (/oauth|access key|api key|secret|token|consent|credential/.test(hay)) return 'identity/secret exposure artifact'
    return null
  },
  'anom-lateral': (a) => {
    const hay = `${a.type} ${a.title} ${a.rawLog}`.toLowerCase()
    if (/lateral|psexec|wmi|rdp|remote service|smb|hop/.test(hay)) return 'admin-plane hop between assets'
    return null
  },
}

export function huntCandidates(hypothesisId: string, alerts: AlertView[], poolCap = 30): HuntCandidate[] {
  const m = matchers[hypothesisId]
  if (!m) return []
  const found: Array<{ a: AlertView; reason: string }> = []
  for (const a of alerts) {
    const reason = m(a)
    if (reason) found.push({ a, reason })
  }
  // v18: thirty identical cards is noise, not a hunt surface. Cap 8 per title
  // and record the true cluster size so the analyst sees "×N similar" instead.
  const titleTotal = new Map<string, number>()
  for (const f of found) titleTotal.set(f.a.title, (titleTotal.get(f.a.title) ?? 0) + 1)
  const titleKept = new Map<string, number>()
  const out: HuntCandidate[] = []
  for (const { a, reason } of found) {
    if ((titleKept.get(a.title) ?? 0) >= 8) continue
    titleKept.set(a.title, (titleKept.get(a.title) ?? 0) + 1)
    out.push({
      alertId: a.id, title: a.title, type: a.type, severity: a.severity, source: a.source,
      attackId: a.mitreId, createdAt: a.createdAt, reason,
      hostname: a.hostname, username: a.username, chainId: a.chainId, srcIP: a.srcIP,
      rawLog: a.rawLog.length > 260 ? `${a.rawLog.slice(0, 260)}…` : a.rawLog,
      similar: (titleTotal.get(a.title) ?? 1) - 1,
    })
  }
  return out.sort((x, y) => {
    const r = (s: string) => ['Critical', 'High', 'Medium', 'Low', 'Info'].indexOf(s)
    return r(x.severity) - r(y.severity) || (x.createdAt < y.createdAt ? 1 : -1)
  }).slice(0, poolCap)
}

/* ---------------- v18: the investigation layer ----------------
 * Real hunting is not reading a candidate list — it is running the
 * hypothesis's queries against the data, pivoting on entities, and
 * recording what was checked. These helpers make the queryPlan
 * executable and entity pivots possible over the live pool.
 * --------------------------------------------------------------- */

export type HuntEntityKind = 'host' | 'user' | 'ip' | 'domain' | 'type'

const DOMAIN_IN_LOG = /(?:https?:\/\/|hxxp:\/\/|qname="|domain=)([a-z0-9][a-z0-9.-]{2,}\.[a-z]{2,})/i

/** Pull a pivotable entity value out of an alert (fields first, rawLog fallback). */
export function huntEntityValue(a: AlertView, kind: HuntEntityKind): string | null {
  switch (kind) {
    case 'host': return a.hostname || null
    case 'user': return a.username || null
    case 'ip': return a.srcIP || null
    case 'type': return a.type || null
    case 'domain': {
      const dom = DOMAIN_IN_LOG.exec(a.rawLog)?.[1]?.toLowerCase()
      if (!dom || dom.endsWith('corp.example')) return null // the org's own domain is not an indicator
      return dom
    }
  }
}

/**
 * v23: same extraction for a CANDIDATE's cached snapshot. Hunt sessions persist
 * their candidates, but the live pool is a rolling window (capacity + legacy
 * sweeps + restart hydration) — a candidate's alert can age out while the hunt
 * is still open. Pivots must keep working from the candidate's own cached
 * entity data, or the hunt dies with "Alert not found in the pool".
 */
export function candidateEntityValue(c: Pick<HuntCandidate, 'hostname' | 'username' | 'srcIP' | 'rawLog'>, kind: HuntEntityKind): string | null {
  switch (kind) {
    case 'host': return c.hostname || null
    case 'user': return c.username || null
    case 'ip': {
      if (c.srcIP) return c.srcIP
      const tagged = c.rawLog?.match(/(?:src_ip=|srcIP=|src=)(\d{1,3}(?:\.\d{1,3}){3})/i)?.[1]
      if (tagged) return tagged
      return c.rawLog?.match(/\b(?!127\.)(?:\d{1,3}\.){3}\d{1,3}\b/)?.[0] ?? null
    }
    case 'domain': {
      const dom = c.rawLog ? DOMAIN_IN_LOG.exec(c.rawLog)?.[1]?.toLowerCase() : undefined
      if (!dom || dom.endsWith('corp.example')) return null
      return dom
    }
    default: return null
  }
}

/** Which aggregate dimension each queryPlan step groups by (aligned by index). */
const QUERY_DIMS: Record<string, HuntEntityKind[]> = {
  'tech-t1059': ['host', 'host', 'host'],
  'tech-t1071': ['ip', 'domain', 'ip'],
  'tech-t1110': ['ip', 'ip', 'user'],
  'tech-t1048': ['ip', 'user', 'domain'],
  'tech-t1053': ['host', 'host', 'host'],
  'intel-callbacks': ['ip', 'domain', 'domain'],
  'anom-offhours': ['user', 'host', 'user'],
  'ds-dns': ['ip', 'ip', 'domain'],
  'tech-t1552': ['user', 'user', 'user'],
  'anom-lateral': ['host', 'user', 'user'],
}

/**
 * "Run" one queryPlan step against the live pool: aggregate the entities of
 * hypothesis-matching alerts by the step's dimension. When the matched scope
 * is too sparse to read, widen to the whole pool and mark every row as
 * hunt-relevant or baseline — exactly how a hunter reads sparse results.
 */
export function runHuntQuery(hypothesisId: string, qIdx: number, alerts: AlertView[]): HuntQueryResult | null {
  const hyp = HUNT_HYPOTHESES.find((h) => h.id === hypothesisId)
  const m = matchers[hypothesisId]
  if (!hyp || !m) return null
  const query = hyp.queryPlan[qIdx]
  if (query == null) return null
  const dim = QUERY_DIMS[hypothesisId]?.[qIdx] ?? 'host'
  const matchedAlerts = alerts.filter((a) => m(a) !== null)
  const counts = new Map<string, number>()
  for (const a of matchedAlerts) {
    const v = huntEntityValue(a, dim)
    if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
  }
  let rows: HuntQueryRow[] = [...counts.entries()]
    .sort((x, y) => y[1] - x[1]).slice(0, 6)
    .map(([label, count]) => ({ label, count, note: 'hunt-relevant' }))
  if (rows.length < 3) {
    // sparse matched scope — show the pool-wide baseline next to it so the
    // analyst can still read what "normal" looks like for this dimension
    const wide = new Map<string, number>()
    for (const a of alerts) {
      const v = huntEntityValue(a, dim)
      if (v) wide.set(v, (wide.get(v) ?? 0) + 1)
    }
    const baseline = [...wide.entries()].sort((x, y) => y[1] - x[1]).slice(0, 6)
      .filter(([label]) => !counts.has(label))
      .map(([label, count]) => ({ label, count, note: 'baseline — not matched by this hypothesis' }))
    rows = [...rows, ...baseline].slice(0, 8)
  }
  return { qIdx, query, rows, scanned: alerts.length, matched: matchedAlerts.length }
}

/** Entity pivot: every pool alert sharing the given entity value (the hunt's real power move). */
export function pivotHunt(kind: HuntEntityKind, value: string, alerts: AlertView[], excludeId?: string, cap = 12): HuntCandidate[] {
  if (kind === 'type' || !value.trim()) return []
  const needle = value.trim().toLowerCase()
  const out: HuntCandidate[] = []
  for (const a of alerts) {
    if (a.id === excludeId) continue
    const v = huntEntityValue(a, kind)
    if (v && v.toLowerCase() === needle) {
      out.push({
        alertId: a.id, title: a.title, type: a.type, severity: a.severity, source: a.source,
        attackId: a.mitreId, createdAt: a.createdAt, reason: `shares ${kind} ${value}`,
        hostname: a.hostname, username: a.username, chainId: a.chainId, srcIP: a.srcIP,
        rawLog: a.rawLog.length > 260 ? `${a.rawLog.slice(0, 260)}…` : a.rawLog,
      })
    }
    if (out.length >= cap) break
  }
  return out
}

/* ---------------- session lifecycle ---------------- */

export interface HuntStoreSection {
  sessions: HuntSession[]
  seq: number
}

export function startHunt(section: HuntStoreSection, hyp: HuntHypothesis, alerts: AlertView[]): HuntSession {
  section.seq += 1
  const startedAt = new Date().toISOString()
  const s: HuntSession = {
    id: `HUNT-${String(section.seq).padStart(3, '0')}`,
    hypothesisId: hyp.id,
    title: hyp.title,
    kind: hyp.kind,
    entry: hyp.entry,
    startedAt,
    status: 'active',
    candidates: huntCandidates(hyp.id, alerts),
    findings: [],
    steps: [{ at: startedAt, kind: 'note', label: 'Hunt opened — hypothesis under test against the live pool' }],
    queriesRun: [],
    pivots: [],
    customQueries: 0,
    alternativesConsidered: [],
  }
  section.sessions.unshift(s)
  return s
}

/** Old persisted sessions predate the v18 journal — normalize on read. */
export function normalizeHuntSession(s: HuntSession): HuntSession {
  if (!Array.isArray(s.candidates)) s.candidates = [] // v25: guard pre-v17 sessions
  if (!Array.isArray(s.steps)) s.steps = []
  if (!Array.isArray(s.queriesRun)) s.queriesRun = []
  if (!Array.isArray(s.pivots)) s.pivots = []
  if (typeof s.customQueries !== 'number') s.customQueries = 0
  if (!Array.isArray(s.alternativesConsidered)) s.alternativesConsidered = []
  return s
}

/* ---------------- v22: the hunter's own queries ----------------
 * Preset query plans teach the method; a senior hunter also writes their
 * own. This mini language runs over the live pool: field:value tokens
 * (type/host/user/ip/domain/sev/attack/chain/source, comma = OR) plus bare
 * free text. Results aggregate by the densest entity so the output reads
 * like the preset workbench — hunt-relevant vs baseline labelled.
 * --------------------------------------------------------------- */

export interface CustomHuntQueryResult {
  q: string
  parsed: Array<{ field: string; value: string }>
  dim: HuntEntityKind
  rows: HuntQueryRow[]
  matched: number
  scanned: number
  candidates: HuntCandidate[]
}

const CUSTOM_FIELDS = ['type', 'host', 'user', 'ip', 'domain', 'sev', 'attack', 'chain', 'source'] as const
type CustomField = (typeof CUSTOM_FIELDS)[number]

function alertFieldValue(a: AlertView, field: CustomField): string | null {
  switch (field) {
    case 'type': return a.type || null
    case 'host': return a.hostname || null
    case 'user': return a.username || null
    case 'ip': return a.srcIP || null
    case 'domain': return huntEntityValue(a, 'domain')
    case 'sev': return a.severity || null
    case 'attack': return a.mitreId || null
    case 'chain': return a.chainId || null
    case 'source': return a.source || null
  }
}

const SEV_ALIAS: Record<string, string> = { crit: 'Critical', critical: 'Critical', high: 'High', med: 'Medium', medium: 'Medium', low: 'Low', info: 'Info' }

export function runCustomHuntQuery(q: string, alerts: AlertView[], hypothesisId?: string): CustomHuntQueryResult {
  const matcher = hypothesisId ? matchers[hypothesisId] : undefined
  const tokens = q.trim().split(/\s+/)
  const parsed: Array<{ field: CustomField; value: string }> = []
  const freeText: string[] = []
  for (const t of tokens) {
    const m = /^([a-z]+):(.+)$/i.exec(t)
    const field = m ? (m[1].toLowerCase() as CustomField) : null
    if (m && field && (CUSTOM_FIELDS as readonly string[]).includes(field)) {
      parsed.push({ field, value: field === 'sev' ? (SEV_ALIAS[m[2].toLowerCase()] ?? m[2]) : m[2] })
    } else if (t.length > 1) {
      freeText.push(t.toLowerCase())
    }
  }

  const ok = (a: AlertView) => {
    for (const p of parsed) {
      const v = alertFieldValue(a, p.field)
      // comma-separated alternatives, case-insensitive; bare substring otherwise
      const alts = p.value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)
      if (!v || !alts.some((alt) => v.toLowerCase().includes(alt))) return false
    }
    if (freeText.length) {
      const hay = `${a.title} ${a.type} ${a.rawLog}`.toLowerCase()
      if (!freeText.every((t) => hay.includes(t))) return false
    }
    return true
  }

  const matched = alerts.filter(ok)
  // aggregate by the densest entity dimension among the matches
  let dim: HuntEntityKind = 'host'
  let bestDistinct = 0
  for (const d of ['host', 'user', 'ip', 'domain', 'type'] as HuntEntityKind[]) {
    const distinct = new Set(matched.map((a) => huntEntityValue(a, d)).filter(Boolean)).size
    if (distinct > bestDistinct) { bestDistinct = distinct; dim = d }
  }
  const counts = new Map<string, number>()
  for (const a of matched) {
    const v = huntEntityValue(a, dim)
    if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
  }
  const rows: HuntQueryRow[] = [...counts.entries()]
    .sort((x, y) => y[1] - x[1]).slice(0, 6)
    .map(([label, count]) => ({ label, count, note: 'hunt-relevant' }))
  if (rows.length < 3) {
    const wide = new Map<string, number>()
    for (const a of alerts) {
      const v = huntEntityValue(a, dim)
      if (v) wide.set(v, (wide.get(v) ?? 0) + 1)
    }
    const baseline = [...wide.entries()].sort((x, y) => y[1] - x[1]).slice(0, 6)
      .filter(([label]) => !counts.has(label))
      .map(([label, count]) => ({ label, count, note: 'baseline — outside query scope' }))
    rows.push(...baseline.slice(0, 8 - rows.length))
  }
  const candidates: HuntCandidate[] = []
  const rank = (s: string) => ['Critical', 'High', 'Medium', 'Low', 'Info'].indexOf(s)
  for (const a of [...matched].sort((x, y) => rank(x.severity) - rank(y.severity) || (x.createdAt < y.createdAt ? 1 : -1)).slice(0, 12)) {
    candidates.push({
      alertId: a.id, title: a.title, type: a.type, severity: a.severity, source: a.source,
      attackId: a.mitreId, createdAt: a.createdAt,
      reason: matcher ? (matcher(a) ? `also matches the hypothesis under test` : 'matched your query, NOT the hypothesis — the interesting zone') : 'matched your query',
      hostname: a.hostname, username: a.username, chainId: a.chainId, srcIP: a.srcIP,
      rawLog: a.rawLog.length > 260 ? `${a.rawLog.slice(0, 260)}…` : a.rawLog,
    })
  }
  return { q: q.trim(), parsed, dim, rows, matched: matched.length, scanned: alerts.length, candidates }
}
