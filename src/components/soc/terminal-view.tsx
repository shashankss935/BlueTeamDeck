'use client'

// ============================================================
// SOC Simulator — SIEM query terminal v2 (v14)
// Splunk/Sentinel-grade console: richer query surface (vulns,
// live intel lookups, network top-talkers, playbooks, shift
// control, CSV export), tab completion and quick-command
// chips. Everything still runs against the live store.
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { MITRE_LOOKUP, IOCS } from '@/lib/soc/intel'
import { levelFor } from '@/lib/soc/academy'
import { EXAM_CATALOG, examKeyById, isExamPassedById, passMarkById } from '@/lib/soc/academy-exam-registry'
import { FIELD_GLOSSARY } from '@/lib/soc/academy-glossary'
import { PLAYBOOKS } from '@/lib/soc/playbooks'
import { evaluateIoa, loadRuleConfigs } from '@/lib/soc/ioa'
import {
  TerminalSquare, CircleDot, Download, Sparkles, ArrowUpDown, ArrowUp, ArrowDown,
  BarChart3, Bookmark, BookmarkPlus, Check, Code2, Copy, Search, Table2, Trash2, X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { runSiemQuery, exportQuerySyntax, QUERY_LIMITS } from '@/lib/soc/shared/siem-query'
import { runKqlQuery, KQL_TABLE_MAP, TELEMETRY_DRILLS, gradeTelemetryDrill, KQL_HELP } from '@/lib/soc/shared/kql-engine'
import { terminalTranscriptTxt, downloadText } from '@/lib/soc/report-export'
import type { AlertView } from '@/lib/soc/store'
import { useAiTask } from './ai/ai-kit'
import type { NlQueryData } from '@/lib/soc/ai-task-types'

interface Line { kind: 'in' | 'out' | 'err' | 'sys' | 'good'; text: string; at: number }

interface SavedQuery {
  id: string
  query: string
  savedAt: number
}

interface WorkbenchState {
  source: 'spl' | 'kql' | 'events'
  rawQuery: string
  splQuery: string
  columns: string[]
  rows: Array<Record<string, string | number>>
  meta: {
    scanned: number
    matched: number
    returned: number
    truncated: boolean
    elapsedMs: number
    stages?: string[]
  }
  isStatsLike: boolean
}

type DialectTab = 'spl' | 'kql' | 'esql'

/** v33: the terminal is a workstation, not a view — scrollback and command
 *  history survive view switches and page reloads (capped, localStorage). */
const SESSION_KEY = 'soc-terminal-session'
const SAVED_QUERIES_KEY = 'soc-terminal-saved-v1'
const DRILLS_DONE_KEY = 'soc-kql-drills-done-v1'
const MAX_PERSISTED_LINES = 400
const MAX_SAVED_QUERIES = 20

function defaultLines(): Line[] {
  const now = Date.now()
  return [
    { kind: 'sys', text: 'BlueTeamDeck SOC — query console v2.0', at: now },
    { kind: 'sys', text: 'Live alert store + VM findings + internet intel. Type "help" for the command surface.', at: now },
  ]
}

function loadSession(): { lines: Line[]; history: string[] } {
  if (typeof window === 'undefined') return { lines: defaultLines(), history: [] }
  try {
    const raw = window.localStorage.getItem(SESSION_KEY)
    if (!raw) return { lines: defaultLines(), history: [] }
    const j = JSON.parse(raw) as { lines?: Array<Partial<Line>>; history?: string[] }
    const fallbackNow = Date.now()
    const lines: Line[] = Array.isArray(j.lines)
      ? j.lines
          .filter((item): item is Partial<Line> & { text: string } => typeof item?.text === 'string')
          .slice(-MAX_PERSISTED_LINES)
          .map((item) => ({
            kind: item.kind === 'in' || item.kind === 'out' || item.kind === 'err' || item.kind === 'sys' || item.kind === 'good'
              ? item.kind
              : 'out',
            text: item.text,
            at: typeof item.at === 'number' && Number.isFinite(item.at) ? item.at : fallbackNow,
          }))
      : defaultLines()
    const history = Array.isArray(j.history) ? j.history.filter((x): x is string => typeof x === 'string').slice(0, 100) : []
    return { lines: lines.length ? lines : defaultLines(), history }
  } catch {
    return { lines: defaultLines(), history: [] }
  }
}

function loadSavedQueries(): SavedQuery[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(SAVED_QUERIES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as SavedQuery[]
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((x): x is SavedQuery => !!x && typeof x.query === 'string' && typeof x.id === 'string')
      .slice(0, MAX_SAVED_QUERIES)
  } catch {
    return []
  }
}

function persistSavedQueries(items: SavedQuery[]) {
  if (typeof window === 'undefined') return
  try { window.localStorage.setItem(SAVED_QUERIES_KEY, JSON.stringify(items.slice(0, MAX_SAVED_QUERIES))) } catch { /* quota / private */ }
}

function loadCompletedDrills(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(DRILLS_DONE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return [...new Set(parsed.filter((x): x is string => typeof x === 'string'))]
  } catch {
    return []
  }
}

function persistCompletedDrills(ids: string[]) {
  if (typeof window === 'undefined') return
  try { window.localStorage.setItem(DRILLS_DONE_KEY, JSON.stringify([...new Set(ids)])) } catch { /* quota / private */ }
}

/** Pure deterministic integer hash (FNV-1a 32-bit) for realistic simulated telemetry values. */
function deterministicRange(seed: string, min: number, max: number): number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  const span = Math.max(1, max - min + 1)
  return min + ((h >>> 0) % span)
}

function pivotKindForColumn(col: string, val: string): 'ip' | 'host' | 'user' | 'domain' | 'hash' | null {
  const c = col.toLowerCase()
  const v = val.trim()
  if (!v || v === '-' || v === '—') return null
  if (c === 'src_ip' || c === 'dst_ip' || c === 'src' || c === 'dst' || c === 'ip' || c === 'remoteip' || c === 'destinationip') {
    return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(v) || v.includes(':') ? 'ip' : null
  }
  if (c === 'host' || c === 'hostname' || c === 'devicename' || c === 'computer') return 'host'
  if (c === 'user' || c === 'username' || c === 'account' || c === 'accountname' || c === 'userprincipalname') return 'user'
  if (c === 'domain') return 'domain'
  if (c === 'file_hash' || c === 'hash' || c === 'sha256') return 'hash'
  return null
}

function isStatsQuery(raw: string): boolean {
  return /\|\s*(stats|summarize|top|rare)\b/i.test(raw)
}

const KQL_TABLES_DISPLAY = [
  'SecurityAlert', 'SecurityEvent', 'CommonSecurityLog',
  'DeviceProcessEvents', 'DeviceFileEvents', 'DeviceRegistryEvents', 'DeviceNetworkEvents',
  'SigninLogs', 'AuditLogs', 'IdentityLogonEvents',
  'EmailEvents', 'EmailUrlInfo', 'EmailAttachmentInfo',
  'CloudAppEvents', 'AzureActivity', 'AWSCloudTrail', 'ContainerLog',
].filter((t) => t.toLowerCase() in KQL_TABLE_MAP)

const SPL_INDEX_HINTS = [
  'index=*', 'index=edr', 'index=ndr', 'index=dns', 'index=email', 'index=iam',
  'index=proxy', 'index=siem', 'index=cloud', 'index=dlp', 'index=waf', 'index=k8s',
  'index=ueba', 'index=cspm', 'index=sca', 'index=firewall', 'index=vpn', 'index=saas',
  'severity=', 'host=', 'user=', 'src_ip=', 'dst_ip=', 'mitre_id=',
  'stats', 'top', 'rare', 'where', 'sort', 'head', 'tail', 'dedup', 'table',
]

const KQL_OP_HINTS = [
  ...KQL_TABLES_DISPLAY,
  'where', 'project', 'summarize', 'order by', 'sort by', 'top', 'take', 'limit', 'distinct',
]

const EVENTS_FIELD_HINTS = [
  'index=endpoint', 'index=identity', 'index=network', 'index=saas', 'index=cloud', 'index=dns', 'index=admin',
  'host=', 'user=', 'src_ip=', 'dst_ip=', 'action=', 'outcome=', 'process=', 'cmd_line=',
  'stats', 'fields', 'sort', 'head', 'dedup',
]

const HELP = `SOC query terminal v2 — available commands:

  help                        this help
  alerts [flags]              list alerts
      --sev <Critical|High|Medium|Low|Info>
      --status <New|Investigating|Classified|Escalated|Resolved>
      -n <count>              limit (default 15)
  search <indicator>          search alerts by IP / user / host / hash / keyword
  intel <ip|domain|hash|url>  LIVE internet reputation lookup (VT/AbuseIPDB/Shodan/...)
  vulns [flags]               vulnerability management findings
      --sev <Critical|High|Medium|Low>   --kev   --sla (breached only)   -n <count>
  net                         network top-talkers + anomaly status (sensor buffer)
  incidents                   list incidents with phase progress
  playbooks                   runbook library with live-queue match counts
  shift                       shift window status (automatic — arms on work, banks after idle)
  export                      download the current alert queue as CSV
  stats                       queue + performance statistics
  geoip <ip>                  geolocate an IP (enrichment)
  whois <domain>              domain age/reputation summary
  vt <hash>                   multi-engine consensus view (simulated telemetry)
  ioc <value>                 search the curated IOC database
  ioa                         behavioral IOA detections correlated from the live stream
  mitre <technique>           ATT&CK technique reference (e.g. mitre T1110)
  academy                     your SOC Academy curriculum progress
  glossary [term]             search the field glossary (e.g. glossary dcsync)
  query <SPL>                 bounded SPL-style search over the generated events
  spl                         query syntax reference (SPL pipeline operators)
  splunk <SPL>                alias for query (Splunk ES style)
  kql <KQL>                   bounded Sentinel / Defender XDR KQL search over live events
  sentinel <KQL>              alias for kql (Microsoft Sentinel tables)
  defender <KQL>              alias for kql (Defender XDR tables)
  events <AST query>          server AST search over the normalized event pool
  drills                      list interactive KQL & SPL telemetry console drills
  drill <list|id|check|hint>  view or grade a live drill (drill hint <id> requires Guide ON)
  exams                       certification exam status and best scores
  whoami                      your analyst profile summary
  history                     last 15 commands
  level                       your analyst standing
  clear                       clear the screen

Try:  kql SecurityAlert | summarize count() by Severity  |  events index=endpoint | head 15  |  drills`

const QUERY_HELP = `query — bounded SPL-style pipeline over the generated alert events

  query index=* | stats count by severity
  query host=hr-wks-12 | table _time,type,severity | head 20
  query "Cobalt Strike" | stats count by host
  query user=svc_backup risk>60 | sort -risk | head 10
  query index=edr | dedup host | table host,type

  terms     field=value  (= != > < >= <=),  "quoted phrases",  bare keywords (AND)
  fields    host user src_ip dst_ip dst_port severity status type source
            category protocol mitre_id mitre_tactic chain classification
            risk template id title _time
  index=    edr ndr dns email iam proxy siem cloud dlp waf k8s ueba cspm sca  (* = all)
  commands  | stats count|dc|sum|avg|min|max(field) [as alias] by f1,f2
            | top|rare [limit] field   | where <terms>   | sort [+|-]field
            | head N   | tail N   | dedup field   | table f1,f2   | fields f1,f2
  bounds    max ${QUERY_LIMITS.maxQueryLength} chars, ${QUERY_LIMITS.maxStages} pipeline stages, ${QUERY_LIMITS.maxRows} rows, ${QUERY_LIMITS.maxGroups} groups
  note      terms are ANDed; grading meta is not queryable — you see what an analyst sees`

const COMMANDS = [
  'help', 'alerts', 'search', 'query', 'spl', 'splunk', 'kql', 'sentinel', 'defender', 'events', 'drills', 'drill',
  'intel', 'vulns', 'net', 'incidents', 'playbooks',
  'shift', 'export', 'stats', 'geoip', 'whois', 'vt', 'ioc', 'ioa', 'mitre', 'academy',
  'glossary', 'history', 'level', 'whoami', 'clear', 'exams',
]

const QUICK_CHIPS = [
  'kql SecurityAlert | summarize count() by Severity',
  'events index=endpoint | head 15',
  'drills',
  'query index=* | stats count by severity',
  'intel 185.220.101.34',
  'vulns --kev',
  'alerts --sev Critical',
  'net',
  'playbooks',
  'ioa',
  'mitre T1486',
]

export function TerminalView() {
  const { alerts, incidents, metrics, progress, shift, vm, logLines, guideMode, openEntityPivot, setIntelSeed, setView } = useSoc(
    useShallow((s) => ({
      alerts: s.alerts,
      incidents: s.incidents,
      metrics: s.metrics,
      progress: s.progress,
      shift: s.shift,
      vm: s.vm,
      logLines: s.logLines,
      guideMode: s.guideMode,
      openEntityPivot: s.openEntityPivot,
      setIntelSeed: s.setIntelSeed,
      setView: s.setView,
    })),
  )
  const guideOff = guideMode === 'solo' || guideMode === 'review' || guideMode === 'off' || guideMode === 'certification'
  const [hydrated, setHydrated] = useState(false)
  const [lines, setLines] = useState<Line[]>(() => defaultLines())
  const [input, setInput] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [savedQueries, setSavedQueries] = useState<SavedQuery[]>([])
  const [completedDrills, setCompletedDrills] = useState<string[]>([])
  const [workbench, setWorkbench] = useState<WorkbenchState | null>(null)
  const [sortCol, setSortCol] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [dialect, setDialect] = useState<DialectTab>('spl')
  const [copiedDialect, setCopiedDialect] = useState<DialectTab | null>(null)
  const [wbTab, setWbTab] = useState<'grid' | 'chart' | 'dialects'>('grid')
  const [hIdx, setHIdx] = useState(-1)
  const [busy, setBusy] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  // v41: AI query builder — describe what you want, get a valid bounded query
  const nlq = useAiTask<NlQueryData>('nl-query')
  const [aiOpen, setAiOpen] = useState(false)
  const [aiInput, setAiInput] = useState('')
  const [aiResult, setAiResult] = useState<NlQueryData | null>(null)

  // Hydrate persisted client-only state after mount to keep SSR clean
  useEffect(() => {
    const session = loadSession()
    setLines(session.lines)
    setHistory(session.history)
    setSavedQueries(loadSavedQueries())
    setCompletedDrills(loadCompletedDrills())
    setHydrated(true)
  }, [])

  async function askAi() {
    if (guideOff) { out('Guide Mode is OFF — AI query coaching is disabled in Solo/Review/Certification mode.', 'err'); return }
    const q = aiInput.trim()
    if (!q || nlq.busy) return
    const res = await nlq.run({ question: q })
    if (res) {
      setAiResult(res)
      if (res.query) out(`[ai] ${q}\n[ai] → ${res.query}`, 'sys')
    }
  }

  function insertQuery(runIt: boolean) {
    if (!aiResult?.query) return
    if (runIt) {
      void exec(aiResult.query)
      setInput('')
    } else {
      setInput(aiResult.query)
      inputRef.current?.focus()
    }
  }

  function saveCurrentQuery(raw?: string) {
    const q = (raw ?? input.trim()) || workbench?.rawQuery || history[0] || ''
    const trimmed = q.trim()
    if (!trimmed) { out('Nothing to save yet — enter or run a query first.', 'sys'); return }
    setSavedQueries((prev) => {
      const deduped = prev.filter((item) => item.query.toLowerCase() !== trimmed.toLowerCase())
      const next: SavedQuery[] = [{ id: `sq-${Date.now().toString(36)}`, query: trimmed, savedAt: Date.now() }, ...deduped].slice(0, MAX_SAVED_QUERIES)
      persistSavedQueries(next)
      return next
    })
    out(`Saved query (${Math.min(savedQueries.length + 1, MAX_SAVED_QUERIES)}/${MAX_SAVED_QUERIES}): ${trimmed}`, 'good')
  }

  function removeSavedQuery(id: string) {
    setSavedQueries((prev) => {
      const next = prev.filter((item) => item.id !== id)
      persistSavedQueries(next)
      return next
    })
  }

  function markDrillDone(drillId: string) {
    setCompletedDrills((prev) => {
      if (prev.includes(drillId)) return prev
      const next = [...prev, drillId]
      persistCompletedDrills(next)
      return next
    })
  }

  function exportWorkbenchCsv() {
    if (!workbench || !workbench.rows.length) return
    const cols = workbench.columns
    const csvRows = [
      cols,
      ...workbench.rows.map((r) => cols.map((c) => String(r[c] ?? ''))),
    ]
    const csv = csvRows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n')
    downloadText(`siem-${workbench.source}-results-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`, csv, 'text/csv;charset=utf-8')
  }

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [lines.length, busy])
  useEffect(() => { inputRef.current?.focus() }, [])

  // v33: persist scrollback + history (debounced writes, capped payload)
  useEffect(() => {
    if (!hydrated) return
    const t = setTimeout(() => {
      try {
        window.localStorage.setItem(SESSION_KEY, JSON.stringify({ lines: lines.slice(-MAX_PERSISTED_LINES), history: history.slice(0, 100) }))
      } catch { /* quota / private mode — session just won't persist */ }
    }, 400)
    return () => clearTimeout(t)
  }, [lines, history, hydrated])

  function out(text: string, kind: Line['kind'] = 'out') {
    setLines((l) => [...l, { kind, text, at: Date.now() }])
  }

  function printAlert(a: AlertView): string {
    const cls = a.classification ? ` class=${a.classification}` : ''
    const esc = a.escalationTier ? ` esc=T${a.escalationTier}` : ''
    return `${a.id}  [${a.severity.toUpperCase().padEnd(8)}] ${a.status.padEnd(13)} ${a.srcIP} -> ${a.dstIP}:${a.dstPort ?? '-'}  ${a.type}${cls}${esc}\n      ${a.title}`
  }

  function downloadAlertsCsv() {
    const rows = [
      ['id', 'created_at', 'severity', 'status', 'type', 'src_ip', 'dst_ip', 'dst_port', 'username', 'hostname', 'mitre', 'title'],
      ...alerts.map((a) => [a.id, a.createdAt, a.severity, a.status, a.type, a.srcIP, a.dstIP, String(a.dstPort ?? ''), a.username ?? '', a.hostname ?? '', a.mitreId ?? '', a.title]),
    ]
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url; a.download = `soc-alerts-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`; a.click()
    URL.revokeObjectURL(url)
    out(`Alert queue exported: ${alerts.length} rows → ${a.download}`, 'good')
  }

  function netSummary(): string {
    // parse the live sensor buffer for top talkers
    const agg = new Map<string, number>()
    let anomalies = 0
    for (const l of logLines) {
      const m = l.text.match(/(?:src|client)=([\d.]+)/)
      if (m && !/^10\.|^192\.168\./.test(m[1])) agg.set(m[1], (agg.get(m[1]) ?? 0) + 1)
      if (/DENY|BLOCK/.test(l.text)) anomalies++
    }
    const top = [...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
    const iocIps = new Set(IOCS.filter((i) => i.type === 'IP').map((i) => i.value))
    if (!top.length) return 'Sensor buffer empty — wait a few seconds for telemetry.'
    return (
      `Network (last ${logLines.length} sensor lines):\n` +
      `  denied/blocked events : ${anomalies}\n` +
      `  top external talkers  :\n` +
      top.map(([ip, n]) => `    ${ip.padEnd(18)} ${String(n).padStart(3)} events${iocIps.has(ip) ? '  ← IOC MATCH (run: intel ' + ip + ')' : ''}`).join('\n')
    )
  }

  async function exec(cmdline: string) {
    const cmd = cmdline.trim()
    if (!cmd) return
    setLines((l) => [...l, { kind: 'in', text: cmd, at: Date.now() }])
    setHistory((h) => [cmd, ...h].slice(0, 100))
    setHIdx(-1)

    const [name, ...args] = cmd.split(/\s+/)
    const rest = args.join(' ')

    switch (name.toLowerCase()) {
      case 'help':
      case '?':
        out(HELP)
        break

      case 'clear':
        setLines([])
        out('Screen cleared — history is preserved (arrow keys) and the transcript export still works.', 'sys')
        break

      case 'alerts': {
        let sev = '', status = '', n = 15
        for (let i = 0; i < args.length; i++) {
          if (args[i] === '--sev') sev = (args[i + 1] ?? '').toLowerCase()
          else if (args[i] === '--status') status = (args[i + 1] ?? '').toLowerCase()
          else if (args[i] === '-n') n = parseInt(args[i + 1] ?? '15') || 15
        }
        let list = alerts
        if (sev) list = list.filter((a) => a.severity.toLowerCase() === sev)
        if (status) list = list.filter((a) => a.status.toLowerCase() === status)
        if (!list.length) { out('No alerts match the filter.', 'err'); break }
        out(`Showing ${Math.min(n, list.length)} of ${list.length} matching alerts:\n`)
        list.slice(0, n).forEach((a) => out(printAlert(a)))
        break
      }

      case 'search': {
        if (!rest) { out('Usage: search <ip|user|host|keyword>', 'err'); break }
        const q = rest.toLowerCase()
        const hits = alerts.filter((a) => {
          const hay = [a.srcIP, a.dstIP, a.username, a.hostname, a.title, a.type, a.rawLog, a.mitreId].join(' ').toLowerCase()
          return hay.includes(q)
        })
        if (!hits.length) { out(`No alerts match "${rest}". Note: search covers the live session's alert store.`, 'err'); break }
        out(`${hits.length} alert(s) match "${rest}":\n`)
        hits.slice(0, 20).forEach((a) => out(printAlert(a)))
        if (hits.length > 20) out(`… and ${hits.length - 20} more (refine with search + alerts flags)`)
        break
      }

      // v22: bounded SPL-style query over the generated alert events
      case 'query':
      case 'spl':
      case 'splunk': {
        if (!rest) { out(QUERY_HELP, 'sys'); break }
        const res = runSiemQuery(alerts, rest)
        if (!res.ok) { out(`query error: ${res.error}`, 'err'); break }
        if (!res.rows.length) {
          setWorkbench(null)
          out(`0 events matched (${res.meta.scanned} scanned) — widen the search expression.`, 'err')
          break
        }
        const cols = res.columns.slice(0, 8)
        const cell = (v: string | number | undefined) => String(v ?? '').replace(/\s+/g, ' ').slice(0, 42)
        const widths = cols.map((c) => Math.min(Math.max(c.length, ...res.rows.slice(0, 50).map((r) => cell(r[c]).length)), 42))
        const line = (r?: Record<string, string | number>) => cols.map((c, i) => (r ? cell(r[c]) : c).padEnd(widths[i])).join('  ')
        out(line())
        res.rows.forEach((r) => out(line(r)))
        out(`\n${res.meta.matched} matched · showing ${res.meta.returned}${res.meta.truncated ? ` (truncated at ${QUERY_LIMITS.maxRows})` : ''} · ${res.meta.scanned} scanned · ${res.meta.elapsedMs}ms · ${res.meta.stages.join(' → ')}`, 'sys')
        const statsLike = isStatsQuery(rest)
        setWorkbench({
          source: 'spl',
          rawQuery: `query ${rest}`,
          splQuery: rest,
          columns: res.columns,
          rows: res.rows,
          meta: {
            scanned: res.meta.scanned,
            matched: res.meta.matched,
            returned: res.meta.returned,
            truncated: res.meta.truncated,
            elapsedMs: res.meta.elapsedMs,
            stages: res.meta.stages,
          },
          isStatsLike: statsLike,
        })
        setSortCol(null)
        setWbTab(statsLike ? 'chart' : 'grid')
        setDialect('spl')
        break
      }

      // Bounded KQL (Microsoft Sentinel / Defender XDR) compiled onto runSiemQuery
      case 'kql':
      case 'sentinel':
      case 'defender': {
        if (!rest) { out(KQL_HELP, 'sys'); break }
        const res = runKqlQuery(alerts, rest)
        if (!res.ok) { out(`kql error: ${res.error}`, 'err'); break }
        if (!res.rows.length) {
          setWorkbench(null)
          out(`0 events matched in ${res.table ?? 'table'} (${res.meta.scanned} scanned) — widen the query.`, 'err')
          break
        }
        const cols = res.columns.slice(0, 8)
        const cell = (v: string | number | undefined) => String(v ?? '').replace(/\s+/g, ' ').slice(0, 42)
        const widths = cols.map((c) => Math.min(Math.max(c.length, ...res.rows.slice(0, 50).map((r) => cell(r[c]).length)), 42))
        const line = (r?: Record<string, string | number>) => cols.map((c, i) => (r ? cell(r[c]) : c).padEnd(widths[i])).join('  ')
        out(line())
        res.rows.forEach((r) => out(line(r)))
        out(`\n[KQL → SPL: ${res.compiledSpl}]\n${res.meta.matched} matched · showing ${res.meta.returned}${res.meta.truncated ? ` (truncated at ${QUERY_LIMITS.maxRows})` : ''} · ${res.meta.scanned} scanned · ${res.meta.elapsedMs}ms`, 'sys')
        const statsLike = isStatsQuery(rest) || (res.compiledSpl ? isStatsQuery(res.compiledSpl) : false)
        setWorkbench({
          source: 'kql',
          rawQuery: `kql ${rest}`,
          splQuery: res.compiledSpl ?? rest,
          columns: res.columns,
          rows: res.rows,
          meta: {
            scanned: res.meta.scanned,
            matched: res.meta.matched,
            returned: res.meta.returned,
            truncated: res.meta.truncated,
            elapsedMs: res.meta.elapsedMs,
            stages: res.meta.stages,
          },
          isStatsLike: statsLike,
        })
        setSortCol(null)
        setWbTab(statsLike ? 'chart' : 'grid')
        setDialect('kql')
        break
      }

      // Server AST engine over the normalized shift event pool
      case 'events': {
        setBusy(true)
        out(`ↆ running server AST search: "${rest || '*'}" …`, 'sys')
        try {
          const r = await fetch(`/api/soc/events?view=search&q=${encodeURIComponent(rest)}`, { cache: 'no-store' })
          if (!r.ok) {
            out(`events error: server returned HTTP ${r.status}`, 'err')
            setBusy(false)
            break
          }
          const data = (await r.json()) as {
            ok: boolean
            error?: string
            columns?: string[]
            rows?: Array<Record<string, string | number>>
            meta?: {
              scanned: number
              matched: number
              returned: number
              truncated: boolean
              stages?: string[]
              elapsedMs: number
            }
          }
          if (!data.ok) {
            out(`events error: ${data.error ?? 'query failed'}`, 'err')
            setBusy(false)
            break
          }
          const rows = data.rows ?? []
          const columns = data.columns ?? []
          const meta = data.meta ?? { scanned: 0, matched: 0, returned: rows.length, truncated: false, elapsedMs: 0 }
          if (!rows.length) {
            setWorkbench(null)
            out(`0 normalized events matched (${meta.scanned} scanned).`, 'err')
            setBusy(false)
            break
          }
          const cols = columns.slice(0, 8)
          const cell = (v: string | number | undefined) => String(v ?? '').replace(/\s+/g, ' ').slice(0, 42)
          const widths = cols.map((c) => Math.min(Math.max(c.length, ...rows.slice(0, 50).map((row) => cell(row[c]).length)), 42))
          const line = (row?: Record<string, string | number>) => cols.map((c, i) => (row ? cell(row[c]) : c).padEnd(widths[i])).join('  ')
          out(line())
          rows.slice(0, 25).forEach((row) => out(line(row)))
          if (rows.length > 25) out(`… ${rows.length - 25} more row(s) shown in the Results Workbench below.`, 'sys')
          out(`\n[AST pool] ${meta.matched} matched · showing ${meta.returned}${meta.truncated ? ' (truncated)' : ''} · ${meta.scanned} scanned · ${meta.elapsedMs}ms${meta.stages?.length ? ` · ${meta.stages.join(' → ')}` : ''}`, 'sys')
          const statsLike = isStatsQuery(rest)
          setWorkbench({
            source: 'events',
            rawQuery: `events ${rest}`.trim(),
            splQuery: rest || 'index=*',
            columns,
            rows,
            meta,
            isStatsLike: statsLike,
          })
          setSortCol(null)
          setWbTab(statsLike ? 'chart' : 'grid')
          setDialect('spl')
        } catch {
          out('events error: could not reach /api/soc/events.', 'err')
        }
        setBusy(false)
        break
      }

      case 'drills': {
        const doneSet = new Set(completedDrills)
        const doneCount = TELEMETRY_DRILLS.filter((d) => doneSet.has(d.id)).length
        out(`Interactive telemetry console drills (${doneCount}/${TELEMETRY_DRILLS.length} completed — live execution graded):\n`)
        TELEMETRY_DRILLS.forEach((d) => {
          const mark = doneSet.has(d.id) ? '[✓]' : '[ ]'
          out(`  ${mark} ${d.id.padEnd(18)} [${d.seat}] ${d.platform.padEnd(18)} (${d.dialect.toUpperCase()})  ${d.title}`)
        })
        out('\nUsage:\n  drill list               list all drills with completion status\n  drill <id>               show the prompt\n  drill check <id> <query> execute & grade your query\n  drill hint <id>          show a hint (Guide Mode ON only)', 'sys')
        break
      }

      case 'drill': {
        const sub = (args[0] ?? '').toLowerCase()
        if (!sub) { out('Usage: drill list | drill <id> | drill check <id> <query> | drill hint <id>', 'err'); break }
        if (sub === 'list') {
          const doneSet = new Set(completedDrills)
          const doneCount = TELEMETRY_DRILLS.filter((d) => doneSet.has(d.id)).length
          out(`Interactive telemetry console drills (${doneCount}/${TELEMETRY_DRILLS.length} completed):\n`)
          TELEMETRY_DRILLS.forEach((d) => {
            const mark = doneSet.has(d.id) ? '[✓]' : '[ ]'
            out(`  ${mark} ${d.id.padEnd(18)} [${d.seat}] ${d.platform.padEnd(18)} (${d.dialect.toUpperCase()})  ${d.title}`)
          })
          break
        }
        if (sub === 'check') {
          const id = args[1] ?? ''
          const q = args.slice(2).join(' ')
          if (!id || !q) { out('Usage: drill check <id> <query>', 'err'); break }
          const g = gradeTelemetryDrill(id, alerts, q)
          if (!g.ok) { out(g.feedback, 'err'); break }
          if (g.passed) {
            markDrillDone(g.drillId)
            const totalDone = new Set([...completedDrills, g.drillId]).size
            out(`✓ ${g.feedback}  [progress: ${totalDone}/${TELEMETRY_DRILLS.length}]${g.compiledSpl ? `\n  compiled SPL: ${g.compiledSpl}` : ''}`, 'good')
          } else {
            out(`✗ ${g.feedback}${g.compiledSpl ? `\n  compiled SPL: ${g.compiledSpl}` : ''}`, 'err')
          }
          break
        }
        if (sub === 'hint') {
          if (guideOff) {
            out('Guide Mode is OFF — hints are suppressed in Solo/Review/Certification mode.', 'err')
            break
          }
          const d = TELEMETRY_DRILLS.find((x) => x.id === (args[1] ?? ''))
          if (!d) { out(`Unknown drill "${args[1] ?? ''}". Type "drills" to list.`, 'err'); break }
          out(`[hint · ${d.platform}] ${d.hint}`, 'sys')
          break
        }
        const d = TELEMETRY_DRILLS.find((x) => x.id === sub)
        if (!d) { out(`Unknown drill "${sub}". Type "drills" to list.`, 'err'); break }
        const isDone = completedDrills.includes(d.id)
        out(`${d.id} — ${d.title}${isDone ? '  [COMPLETED]' : ''}\n  platform: ${d.platform} (${d.dialect.toUpperCase()}) · seat: ${d.seat} · table/index: ${d.tableOrIndex}\n  prompt  : ${d.prompt}\n  submit  : drill check ${d.id} <your ${d.dialect.toUpperCase()} query>`)
        break
      }

      // v14: LIVE internet reputation lookup via the intel engine
      case 'intel': {
        if (!rest) { out('Usage: intel <ip|domain|hash|url> — queries live sources (ip-api, Shodan, Tor, Feodo, FireHOL, OpenPhish, EPSS, NVD + keyed VT/AbuseIPDB)', 'err'); break }
        setBusy(true)
        out(`ↆ querying live internet sources for "${rest}" …`, 'sys')
        try {
          const r = await fetch(`/api/soc/intel/lookup?q=${encodeURIComponent(rest)}`, { cache: 'no-store' })
          const data = (await r.json()) as {
            result?: {
              kind: string; verdict: string; score: number; query: string; coverageNote?: string
              providers?: Array<{ provider: string; status: string; summary: string; details?: Array<{ k: string; v: string }>; latencyMs?: number; live?: boolean; pill?: string }>
              signals?: string[]; elapsedMs?: number; relatedAlerts?: Array<{ id: string; title: string; severity: string }>
            }
            error?: string
          }
          if (data.error || !data.result) { out(`Lookup failed: ${data.error ?? 'no result'}`, 'err'); break }
          const res = data.result
          const tone = /malicious|high/i.test(res.verdict) ? 'err' : /suspicious|caution|elevated/i.test(res.verdict) ? 'out' : 'good'
          out(
            `INTEL REPORT — ${res.query} (${res.kind})\n` +
            `  verdict : ${res.verdict}\n` +
            `  score   : ${res.score}/100\n` +
            (res.coverageNote ? `  coverage: ${res.coverageNote}\n` : '') +
            `  latency : ${res.elapsedMs ?? '?'}ms`,
            tone,
          )
          if (res.providers?.length) {
            out('  providers:')
            for (const p of res.providers.slice(0, 10)) {
              out(`    ${p.live === false ? '◌' : '●'} ${(p.provider ?? 'source').padEnd(22)} ${String(p.summary ?? '').split('\n')[0]}`)
            }
          }
          if (res.signals?.length) {
            out('  signals:')
            res.signals.slice(0, 8).forEach((s) => out(`    • ${s}`))
          }
          if (res.relatedAlerts?.length) {
            out('  related alerts in this session:')
            res.relatedAlerts.slice(0, 5).forEach((a) => out(`    ${a.id} [${a.severity}] ${a.title}`))
          }
          out('  full report: open the Threat Intel view for the interactive workbench.', 'sys')
        } catch {
          out('Lookup failed — network unreachable. Try again or use "ioc" for the curated DB.', 'err')
        }
        setBusy(false)
        break
      }

      // v14: VM findings straight from the terminal
      case 'vulns': {
        if (!vm) { out('VM state not loaded yet.', 'err'); break }
        let sev = '', kevOnly = false, slaOnly = false, n = 15
        for (let i = 0; i < args.length; i++) {
          if (args[i] === '--sev') sev = (args[i + 1] ?? '').toLowerCase()
          else if (args[i] === '--kev') kevOnly = true
          else if (args[i] === '--sla') slaOnly = true
          else if (args[i] === '-n') n = parseInt(args[i + 1] ?? '15') || 15
        }
        let list = vm.findings.filter((f) => f.status !== 'Fixed' && f.status !== 'Risk-Accepted')
        if (sev) list = list.filter((f) => f.severity.toLowerCase() === sev)
        if (kevOnly) list = list.filter((f) => f.kev)
        if (slaOnly) list = list.filter((f) => f.dueInDays <= 0)
        if (!list.length) { out('No findings match (try: vulns --sev Critical / --kev / --sla).', 'err'); break }
        out(`${Math.min(n, list.length)} of ${list.length} open findings:\n`)
        list.slice(0, n).forEach((f) => {
          out(
            `${(f.cve ?? f.checkId).padEnd(18)} CVSS ${String(f.cvss).padEnd(4)} ${(f.severity.padEnd(8))} ${f.kev ? 'KEV ' : '    '} EPSS ${String(f.epss ?? '—').padEnd(5)} ${f.hostname.padEnd(16)} ${f.status}\n` +
            `      ${f.title}${f.dueInDays <= 0 ? '  ⚠ SLA BREACHED' : `  due in ${f.dueInDays}d`}`
          )
        })
        break
      }

      // v14: network summary
      case 'net':
        out(netSummary())
        break

      case 'incidents': {
        if (!incidents.length) { out('No incidents. Escalate a Critical/High true positive to Tier 3 or CSIRT to open one.', 'err'); break }
        incidents.forEach((i) => {
          const steps = i.phases.reduce((s, p) => s + p.steps.length, 0)
          const done = i.phases.reduce((s, p) => s + p.steps.filter((x) => x.done).length, 0)
          out(`${i.id}  [${i.severity}]  ${i.status.padEnd(11)} phase: ${i.phases[i.phaseIdx]?.name ?? '—'} (${done}/${steps} steps)\n      ${i.title}`)
        })
        break
      }

      // v14: runbook listing with live-queue matches
      case 'playbooks': {
        out(`Runbook library — ${PLAYBOOKS.length} playbooks:\n`)
        for (const p of PLAYBOOKS) {
          const matches = alerts.filter((a) => a.status !== 'Resolved' && p.appliesTo.some((w) => a.type.toLowerCase().includes(w.toLowerCase()))).length
          out(`  ${p.id.padEnd(16)} ${p.severity.padEnd(8)} ${String(p.steps.length).padStart(2)} steps  ${matches > 0 ? `${matches} OPEN MATCH${matches > 1 ? 'ES' : ''}` : 'no open matches'}\n      ${p.title}`)
        }
        out('\nOpen the Playbooks view to execute or amend.')
        break
      }

      // v14: shift status — v75: read-only. The window is automatic (arms on
      // work, closes itself after idle); "shift start/end" just reports.
      case 'shift': {
        out(
          shift?.active
            ? `shift window ACTIVE since ${shift.startedAt ? new Date(shift.startedAt).toLocaleTimeString([], { hour12: false }) : '—'} · triaged ${shift.triageDuringShift} · correct ${shift.correctDuringShift}\n  it closes itself after 15 idle minutes — no command needed.`
            : 'No shift window open. It arms itself the moment you work (classify, escalate, run incidents) and banks after 15 idle minutes — fully automatic.'
        )
        break
      }

      // v14: CSV export
      case 'export':
        downloadAlertsCsv()
        break

      // v14: command history
      case 'history':
        if (!history.length) { out('History is empty.', 'err'); break }
        out('Last commands (newest first):')
        history.slice(0, 15).forEach((h, i) => out(`  ${String(i + 1).padStart(2)}. ${h}`))
        break

      case 'stats': {
        const by = metrics?.bySeverity ?? {}
        out(
          `Queue: ${metrics?.openAlerts ?? 0} open / ${alerts.length} total\n` +
          `  Critical: ${by.Critical ?? 0}  High: ${by.High ?? 0}  Medium: ${by.Medium ?? 0}  Low: ${by.Low ?? 0}  Info: ${by.Info ?? 0}\n` +
          `Performance:\n` +
          `  Triage accuracy : ${metrics?.accuracy ?? 0}% (${progress?.correctTriages ?? 0}/${progress?.totalTriages ?? 0})\n` +
          `  MTTD            : ${metrics?.mttdSec != null ? `${Math.round((metrics!.mttdSec) / 60)}m ${metrics!.mttdSec % 60}s` : 'n/a'}\n` +
          `  MTTR            : ${metrics?.mttrSec != null ? `${Math.round((metrics!.mttrSec) / 60)}m ${metrics!.mttrSec % 60}s` : 'n/a'}\n` +
          `  Escalations     : ${progress?.escalations ?? 0}\n` +
          `  Incidents closed: ${progress?.incidentsClosed ?? 0}\n` +
          `  XP / streak     : ${progress?.xp ?? 0} / ${progress?.streak ?? 0}`
        )
        break
      }

      case 'geoip': {
        if (!rest) { out('Usage: geoip <ip>', 'err'); break }
        const a = alerts.find((x) => x.srcIP === rest || x.dstIP === rest)
        const geo = a?.enrichment
        if (geo) {
          out(`${rest}\n  geo : ${geo.srcGeo}\n  ASN : ${geo.srcASN}\n  intel: ${geo.intelHits.map((h) => `${h.source}=${h.verdict}`).join('; ')}\n  tip : for a LIVE lookup with full reputation, run: intel ${rest}`)
        } else {
          const hit = IOCS.find((i) => i.value === rest)
          out(hit
            ? `${rest} — known-bad (${hit.tags.join(', ')}) · source ${hit.source} · campaign ${hit.campaign}`
            : `${rest} — no session data. Try "intel ${rest}" for a live internet lookup.`, 'err')
        }
        break
      }

      case 'whois': {
        if (!rest) { out('Usage: whois <domain>', 'err'); break }
        const hit = IOCS.find((i) => i.type === 'Domain' && i.value.includes(rest))
        out(hit
          ? `${hit.value}\n  registrar data: flagged by ${hit.source} (${hit.confidence} confidence)\n  tags: ${hit.tags.join(', ')}\n  campaign: ${hit.campaign}\n  note: ${hit.notes}`
          : `${rest} — not in local intel. Run "intel ${rest}" for a live RDAP/crt.sh/reputation lookup — young domains (<30d) with no intel are themselves a risk signal.`, 'err')
        break
      }

      case 'vt': {
        if (!rest) { out('Usage: vt <hash-substring>', 'err'); break }
        const qLower = rest.toLowerCase()
        const a = alerts.find((x) => x.rawLog.toLowerCase().includes(qLower))
        if (a) {
          // v13: verdict-neutral pre-classification — multi-engine consensus is
          // only revealed once the analyst has committed a disposition.
          const intelHits = a.enrichment?.intelHits ?? []
          const malHits = intelHits.filter((h) => /mal|bad|susp|high|phish|c2|tor|drop/i.test(h.verdict)).length
          const seed = `${qLower}:${a.id}:${a.type}`
          let detections: string
          if (!a.classification) {
            detections = 'analysis queued across 72 engines — consensus pending (re-run after disposition) [simulated telemetry]'
          } else if (a.groundTruth === 'True Positive') {
            const base = deterministicRange(seed, 19, 54)
            const score = Math.min(68, base + malHits * 4)
            const label = score >= 35 ? 'MALICIOUS' : 'SUSPICIOUS'
            detections = `${score}/72 — ${label} [simulated telemetry · derived from alert enrichment]`
          } else if (a.groundTruth === 'Benign True Positive') {
            const score = deterministicRange(seed, 0, 3)
            detections = `${score}/72 — benign / dual-use tool (authorized context) [simulated telemetry]`
          } else {
            const score = deterministicRange(seed, 0, 2)
            detections = `${score}/72 — no malicious consensus on this sample [simulated telemetry]`
          }
          const enrichmentLine = intelHits.length
            ? `\n  enrichment: ${intelHits.map((h) => `${h.source}=${h.verdict}`).join('; ')}`
            : ''
          out(`${rest} (from ${a.id})\n  detections: ${detections}\n  family: ${a.type}${enrichmentLine}\n  first seen: today (this session)\n  related alert: ${a.id} — ${a.title}\n  tip: run "intel ${rest}" for live CIRCL/keyed-VT sources`)
        } else {
          out(`${rest} — hash not observed in this session's telemetry. Run "intel ${rest}" to check it against live sources (CIRCL hashlookup + keyed VT).`, 'err')
        }
        break
      }

      case 'ioc': {
        if (!rest) { out('Usage: ioc <value>', 'err'); break }
        const q = rest.toLowerCase()
        const hits = IOCS.filter((i) => i.value.toLowerCase().includes(q) || i.tags.some((t) => t.toLowerCase().includes(q)))
        if (!hits.length) { out(`No IOCs match "${rest}".`, 'err'); break }
        hits.forEach((h) => out(`${h.value.padEnd(30)} [${h.type}] ${h.tags.join(',')} — ${h.notes} (${h.campaign})`))
        break
      }

      case 'ioa': {
        // v15: behavioral correlation — same engine + rule pack that drive the IOA Detections view
        const matches = evaluateIoa(alerts, { configs: loadRuleConfigs() })
        if (!matches.length) {
          out('No behavioral detections in the current window.', 'sys')
          out('IOA rules need sequences (fail-burst → login, lure → click). Try BUSY/STORM intensity, then re-run.', 'sys')
          break
        }
        const filter = rest.toLowerCase()
        const shown = filter ? matches.filter((m) => m.ruleId.includes(filter) || m.entity.toLowerCase().includes(filter) || m.mitre.id.toLowerCase() === filter) : matches
        if (!shown.length) { out(`No IOA matches for "${rest}".`, 'err'); break }
        out(`${shown.length} behavioral detection${shown.length === 1 ? '' : 's'} (Indicators of Attack — live correlation):\n`)
        shown.slice(0, 10).forEach((m) => {
          out(
            `  [${m.severity.padEnd(8)}] score ${String(m.score).padEnd(3)} ${m.mitre.id.padEnd(10)} ${m.ruleName}\n` +
            `      entity: ${m.entity}  ·  ${m.detail ?? ''}\n` +
            `      ${m.events.length} correlated events · last ${new Date(m.lastSeen).toLocaleTimeString([], { hour12: false })}`,
          )
        })
        out('\n  full workbench: open the IOA Detections view — rule pack, coverage and verdicts live there.', 'sys')
        break
      }

      case 'mitre': {
        const id = rest.toUpperCase()
        const t = MITRE_LOOKUP[id]
        if (!t) { out(`Unknown technique "${rest}". Try T1110, T1566, T1078, T1059, T1071, T1048, T1486, T1046, T1190, T1047, T1021, T1558, T1548, T1528, T1552, T1052, T1195, T1498, T1611.`, 'err'); break }
        const related = alerts.filter((a) => a.mitreId === id || a.mitreId.startsWith(id))
        out(`${id} — ${t.name}\n  tactic: ${t.tactic}\n  ${t.description}`)
        if (related.length) {
          out(`\n  Observed in this session (${related.length} alert${related.length > 1 ? 's' : ''}):`)
          related.slice(0, 5).forEach((a) => out(`    ${a.id} [${a.severity}] ${a.title}`))
        }
        break
      }

      case 'academy': {
        if (!progress) { out('Progress not loaded yet.', 'err'); break }
        out('Loading Academy curriculum index…')
        void import('@/lib/soc/academy-curriculum').then(({ ACADEMY_TRACKS }) => {
          const totalLessons = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.length, 0)
          const read = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.filter((l) => progress.lessonsDone.includes(l.id)).length, 0)
          const certs = EXAM_CATALOG.filter((e) => isExamPassedById(e.id, progress.quizScores[examKeyById(e.id)])).length
          out('SOC Academy — career curriculum (L1 → L2 → L3) plus specialist electives (NET-401 · CLOUD-401 · DET-401 · CTI-401):')
          ACADEMY_TRACKS.forEach((t) => {
            const r = t.lessons.filter((l) => progress.lessonsDone.includes(l.id)).length
            out(`  ${t.code.padEnd(8)} ${t.name.padEnd(46)} lessons ${r}/${t.lessons.length}`)
          })
          out('\nCertification exams (Exam Center, 110–115 questions incl. investigation cases, pass at 70%):')
          EXAM_CATALOG.forEach((e) => {
            const best = progress.quizScores[examKeyById(e.id)]
            const cert = isExamPassedById(e.id, best)
            out(`  ${e.difficulty.padEnd(7)} ${e.name.padEnd(28)} ${cert ? 'CERTIFIED' : best != null ? `best ${best}/${e.count} (need ${passMarkById(e.id)})` : `not attempted (need ${passMarkById(e.id)}/${e.count})`}`)
          })
          out(`\nOverall: ${read}/${totalLessons} lessons read · ${certs}/${EXAM_CATALOG.length} certifications earned · open the Academy view to study and take exams.`)
        }).catch(() => out('Could not load Academy curriculum index — retry.', 'err'))
        break
      }

      case 'exams': {
        if (!progress) { out('Progress not loaded yet.', 'err'); break }
        out('Certification exam program — three career-level exams + four specialist assessments (40–110 questions each, including hands-on investigation cases):')
        EXAM_CATALOG.forEach((e) => {
          const best = progress.quizScores[examKeyById(e.id)]
          const cert = isExamPassedById(e.id, best)
          out(`  ${e.difficulty.padEnd(7)} ${e.name} — ${e.count} questions · pass ${passMarkById(e.id)} · ${cert ? `CERTIFIED (best ${best}/${e.count})` : best != null ? `best ${best}/${e.count}` : 'not attempted'}`)
        })
        out('Take exams in the Academy view → Exam Center.')
        break
      }

      case 'glossary':
      case 'gloss': {
        const q = rest.trim().toLowerCase()
        const hits = q ? FIELD_GLOSSARY.filter((g) => (g.term + ' ' + g.def).toLowerCase().includes(q)) : FIELD_GLOSSARY.slice(0, 10)
        if (!hits.length) { out(`No glossary terms match "${rest}".`, 'err'); break }
        if (!q) out(`Field glossary — ${FIELD_GLOSSARY.length} terms. Usage: glossary <term> (e.g. glossary dcsync). First 10:`)
        hits.forEach((g) => out(`  ${g.term}\n      ${g.def}`))
        break
      }

      case 'level':
      case 'whoami': {
        if (!progress) { out('Progress not loaded yet.', 'err'); break }
        const lv = levelFor(progress.xp)
        out(`Analyst: you (Tier 1 trainee)\n  rank : ${lv.name}${lv.next ? ` — ${lv.next.min - progress.xp} XP to ${lv.next.name}` : ' (top rank)'}\n  XP   : ${progress.xp}\n  triage: ${progress.correctTriages}/${progress.totalTriages} correct · streak ${progress.streak}\n  achievements: ${progress.achievements.length}`)
        break
      }

      default:
        out(`Unknown command "${name}". Type "help".`, 'err')
    }
  }

  // v14: tab completion — first token commands + honest command-aware hints
  function complete() {
    const trailingSpace = /\s$/.test(input)
    const rawParts = input.trim().length ? input.trim().split(/\s+/) : ['']
    const parts = trailingSpace ? [...rawParts, ''] : rawParts
    const cmd = parts[0].toLowerCase()

    if (parts.length <= 1) {
      const matches = COMMANDS.filter((c) => c.startsWith(cmd))
      if (matches.length === 1) { setInput(matches[0] + ' '); return }
      if (matches.length > 1) {
        out(`$ ${input}\n  ${matches.join('   ')}`, 'sys')
        setInput(matches[0].startsWith(parts[0]) ? matches[0] : input)
      }
      return
    }

    const tok = parts[parts.length - 1].toLowerCase()
    const applyPool = (pool: string[]) => {
      const matches = pool.filter((p) => p.toLowerCase().startsWith(tok) && p.toLowerCase() !== tok)
      if (!matches.length) return
      if (matches.length > 1 && tok.length === 0) {
        out(`$ ${input}\n  ${matches.slice(0, 14).join('   ')}`, 'sys')
      }
      const next = matches[0]
      setInput([...parts.slice(0, -1), next].join(' '))
    }

    if (cmd === 'drill') {
      if (parts.length === 2) {
        applyPool(['list', 'check', 'hint', ...TELEMETRY_DRILLS.map((d) => d.id)])
      } else if (parts.length === 3 && (parts[1].toLowerCase() === 'check' || parts[1].toLowerCase() === 'hint')) {
        applyPool(TELEMETRY_DRILLS.map((d) => d.id))
      }
      return
    }

    const hints: Record<string, string[]> = {
      alerts: ['--sev', '--status', '-n'],
      vulns: ['--sev', '--kev', '--sla', '-n'],
      query: SPL_INDEX_HINTS,
      spl: SPL_INDEX_HINTS,
      splunk: SPL_INDEX_HINTS,
      kql: KQL_OP_HINTS,
      sentinel: KQL_OP_HINTS,
      defender: KQL_OP_HINTS,
      events: EVENTS_FIELD_HINTS,
      mitre: ['T1110', 'T1566', 'T1078', 'T1059', 'T1486'],
      intel: IOCS.slice(0, 5).map((i) => i.value),
      search: IOCS.slice(0, 3).map((i) => i.value),
    }
    const pool = hints[cmd]
    if (pool) applyPool(pool)
  }

  const sysLines = useMemo(() => lines.length, [lines])
  const drillsDoneCount = useMemo(
    () => TELEMETRY_DRILLS.filter((d) => completedDrills.includes(d.id)).length,
    [completedDrills],
  )

  const sortedRows = useMemo(() => {
    if (!workbench) return []
    const rows = workbench.rows
    if (!sortCol) return rows
    return [...rows].sort((a, b) => {
      const av = a[sortCol]
      const bv = b[sortCol]
      const an = Number(av)
      const bn = Number(bv)
      const cmp = av !== '' && bv !== '' && !Number.isNaN(an) && !Number.isNaN(bn)
        ? an - bn
        : String(av ?? '').localeCompare(String(bv ?? ''))
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [workbench, sortCol, sortDir])

  const chartData = useMemo(() => {
    if (!workbench || !workbench.isStatsLike || !workbench.rows.length) return null
    const cols = workbench.columns
    const numCol = cols.find((c) => /^(count|count_|value|total|sum_|avg_)/i.test(c))
      ?? cols.find((c) => workbench.rows.some((r) => typeof r[c] === 'number' || (String(r[c] ?? '') !== '' && !Number.isNaN(Number(r[c])))))
    const labelCol = cols.find((c) => c !== numCol)
    if (!numCol || !labelCol) return null
    const items = workbench.rows
      .map((r) => ({ label: String(r[labelCol] ?? '(empty)') || '(empty)', value: Number(r[numCol]) || 0 }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10)
    const maxVal = Math.max(1, ...items.map((it) => it.value))
    return { numCol, labelCol, items, maxVal }
  }, [workbench])

  const dialectExport = useMemo(() => {
    if (!workbench) return null
    const res = exportQuerySyntax(workbench.splQuery)
    if (!res.ok) return null
    return {
      spl: res.variants[0],
      kql: res.variants[1],
      esql: res.variants[2],
    }
  }, [workbench])

  function handleSort(col: string) {
    if (sortCol === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortCol(col)
      setSortDir('desc')
    }
  }

  function copyDialectCode(tab: DialectTab, code: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code).catch(() => { /* clipboard denied */ })
    }
    setCopiedDialect(tab)
    setTimeout(() => setCopiedDialect((prev) => (prev === tab ? null : prev)), 1500)
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-sd-ink">
            <TerminalSquare className="h-5 w-5 text-sd-sevhigh" /> SIEM Terminal
          </h1>
          <p className="text-xs text-sd-sec-mid">Query the live store the way you would query Splunk (SPL) or Sentinel (KQL) — filter, pivot, enrich, export. Tab completes commands.</p>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-sd-sec-dim">
          <span className="rounded border border-sd-line bg-sd-surface/60 px-2 py-0.5 font-mono text-[10px] text-sd-sec-strong">
            Drills <span className={cn('font-bold', drillsDoneCount === TELEMETRY_DRILLS.length ? 'text-sd-mint-text' : 'text-sd-cobalt-text')}>{drillsDoneCount}/{TELEMETRY_DRILLS.length}</span>
          </span>
          <span className="flex items-center gap-1"><CircleDot className="h-3 w-3 text-sd-mint" /> {sysLines} lines</span>
          {busy ? <span className="text-sd-sevhigh">● working…</span> : null}
          {/* v33: take the session with you (real per-line timestamps) */}
          <button
            onClick={() => downloadText('siem-terminal-transcript.txt', terminalTranscriptTxt(
              lines.map((l) => ({ at: l.at, cmd: l.kind === 'in' ? l.text : undefined, out: l.text })),
            ))}
            className="flex min-h-[24px] items-center gap-1 rounded border border-sd-line px-1.5 font-semibold uppercase tracking-wide text-sd-sec-mid transition-colors hover:border-sd-cobalt/40 hover:text-sd-cobalt-text"
            title="Download the full session transcript (.txt) — survives `clear`"
          >
            <Download className="h-3 w-3" /> transcript
          </button>
        </div>
      </div>

      {/* v14 quick chips */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_CHIPS.map((c) => (
          <button
            key={c}
            onClick={() => { setInput(''); void exec(c) }}
            className="rounded border border-sd-line bg-sd-surface/60 px-2 py-1 font-mono text-[10px] text-sd-sec transition-colors hover:border-sd-sevhigh-btn/50 hover:text-sd-sevhigh"
          >
            {c}
          </button>
        ))}
      </div>

      {/* Saved Queries bar (persisted in localStorage, max 20) */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-sd-line bg-sd-surface/50 px-2.5 py-2">
        <span className="flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">
          <Bookmark className="h-3 w-3 text-sd-cobalt-text" /> Saved ({savedQueries.length}/{MAX_SAVED_QUERIES})
        </span>
        <button
          onClick={() => saveCurrentQuery()}
          className="flex shrink-0 items-center gap-1 rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-0.5 text-[10px] font-semibold text-sd-cobalt-text transition-colors hover:bg-sd-cobalt/20"
          title="Save the current input (or last query) to Saved Queries"
        >
          <BookmarkPlus className="h-3 w-3" /> Save current
        </button>
        {savedQueries.length ? (
          <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
            {savedQueries.map((sq) => (
              <span
                key={sq.id}
                className="inline-flex max-w-[260px] items-center gap-1 rounded border border-sd-line-soft bg-sd-base/60 px-2 py-0.5 font-mono text-[10px] text-sd-sec-strong"
              >
                <button
                  onClick={() => { setInput(''); void exec(sq.query) }}
                  className="truncate text-left transition-colors hover:text-sd-cobalt-text"
                  title={`Run: ${sq.query}`}
                >
                  {sq.query}
                </button>
                <button
                  onClick={() => removeSavedQuery(sq.id)}
                  className="shrink-0 text-sd-sec-dim transition-colors hover:text-sd-sevcrit"
                  aria-label={`Delete saved query ${sq.query}`}
                  title="Remove saved query"
                >
                  <Trash2 className="h-2.5 w-2.5" />
                </button>
              </span>
            ))}
          </div>
        ) : (
          <span className="text-[10px] text-sd-sec-dim">No saved queries yet — run or type a query, then click Save current.</span>
        )}
      </div>

      <div
        className="flex h-[calc(100vh-300px)] min-h-[420px] flex-col overflow-hidden rounded-lg border border-[#20304E] bg-[#04070F]"
        onClick={() => inputRef.current?.focus()}
      >
        <div className="flex items-center gap-2 border-b border-[#20304E] bg-[#0A1120]/80 px-3 py-2">
          <span className="h-2.5 w-2.5 rounded-full bg-sd-sevcrit-btn-soft/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-sd-sevhigh-btn-yellow/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-sd-mint/70" />
          <span className="ml-2 font-mono text-[10px] text-[#66789E]">soc-query — session live · v2</span>
        </div>
        <div data-soc-guide="siem.results" className="flex-1 overflow-y-auto p-3 font-mono text-[12px] leading-relaxed">
          {lines.map((l, i) => (
            <div key={i} className={cn(
              'whitespace-pre-wrap break-all',
              l.kind === 'in' ? 'text-[#fcd34d]' : l.kind === 'err' ? 'text-sd-sevcrit' : l.kind === 'sys' ? 'text-[#66789E]' : l.kind === 'good' ? 'text-[#6ee7b7]' : 'text-[#9DAAC6]',
            )}>
              {l.kind === 'in' ? '➜ ' : ''}{l.text}
            </div>
          ))}
          <div ref={endRef} />
        </div>
        {/* v41: AI query builder — describe the ask in plain language */}
        {aiOpen ? (
          <div className="border-t border-[#20304E] bg-[#0A1120]/80 px-3 py-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-sd-cobalt-text" />
              <input
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void askAi() } }}
                className="flex-1 bg-transparent font-mono text-xs text-[#E8F0F7] outline-none placeholder:text-[#66789E]"
                placeholder="describe what you want to see — e.g. show failed logons on HR machines grouped by user"
                maxLength={300}
                spellCheck={false}
                aria-label="Natural language query ask"
              />
              <button
                onClick={() => void askAi()}
                disabled={nlq.busy || !aiInput.trim()}
                className="press rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-1 font-mono text-[10px] font-bold text-sd-cobalt-text transition-opacity hover:bg-sd-cobalt/20 disabled:opacity-40"
              >
                {nlq.busy ? 'writing…' : 'build query'}
              </button>
              <button onClick={() => { setAiOpen(false); setAiResult(null) }} className="press text-[#66789E] hover:text-[#9DAAC6]" aria-label="Close AI query builder">✕</button>
            </div>
            {nlq.busy ? (
              <p className="mt-2 text-[10.5px] text-[#66789E]">translating your ask into the bounded query grammar…</p>
            ) : null}
            {nlq.error ? <p className="mt-2 text-[10.5px] text-sd-sevcrit">{nlq.error}</p> : null}
            {aiResult && !nlq.busy ? (
              aiResult.query ? (
                <div className="mt-2 rounded border border-sd-cobalt/30 bg-sd-cobalt/5 p-2">
                  <div className="font-mono text-[11px] leading-relaxed text-sd-cobalt-pale">{aiResult.query}</div>
                  <div className="mt-1 text-[10px] text-[#9DAAC6]">{aiResult.explain}</div>
                  <div className="mt-1.5 flex gap-2">
                    <button onClick={() => insertQuery(false)} className="press rounded border border-[#20304E] px-2 py-0.5 font-mono text-[10px] text-[#9DAAC6] hover:border-sd-cobalt/40 hover:text-sd-cobalt-pale">insert</button>
                    <button onClick={() => insertQuery(true)} className="press rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-0.5 font-mono text-[10px] font-bold text-sd-cobalt-text hover:bg-sd-cobalt/20">insert &amp; run</button>
                  </div>
                </div>
              ) : (
                <div className="mt-2 rounded border border-[#20304E] bg-[#0A1120] p-2">
                  <p className="text-[10.5px] leading-relaxed text-[#fcd34d]">{aiResult.explain}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {(aiResult.examples ?? []).map((ex) => (
                      <button key={ex} onClick={() => { setInput(ex); inputRef.current?.focus() }} className="rounded border border-[#20304E] px-1.5 py-0.5 font-mono text-[9.5px] text-[#9DAAC6] hover:border-sd-cobalt/40 hover:text-sd-cobalt-pale">{ex}</button>
                    ))}
                  </div>
                </div>
              )
            ) : null}
          </div>
        ) : null}
        <div data-soc-guide="siem.query-editor" className="flex items-center gap-2 border-t border-[#20304E] bg-[#0A1120]/60 px-3 py-2">
          <span className="font-mono text-xs text-[#4D9FFF]">soc➜</span>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { void exec(input); setInput('') }
              else if (e.key === 'Tab') { e.preventDefault(); complete() }
              else if (e.key === 'ArrowUp') {
                e.preventDefault()
                const ni = Math.min(hIdx + 1, history.length - 1)
                if (ni >= 0) { setHIdx(ni); setInput(history[ni]) }
              } else if (e.key === 'ArrowDown') {
                e.preventDefault()
                const ni = hIdx - 1
                setHIdx(ni)
                setInput(ni >= 0 ? history[ni] : '')
              }
            }}
            className="flex-1 bg-transparent font-mono text-xs text-[#E8F0F7] outline-none placeholder:text-[#66789E]"
            placeholder='try: intel <ip> · vulns --kev · net · playbooks · shift · export · Tab to complete'
            spellCheck={false}
            autoComplete="off"
            aria-label="SIEM query input"
          />
          {/* v198: the registered guide targets for the schema hint (the
              placeholder's verb list) and command history (ArrowUp recall) —
              the input strip owns both, so the spotlight lands here. */}
          <span data-soc-guide="siem.schema-hint" className="hidden" aria-hidden="true" />
          <span data-soc-guide="siem.history" className="hidden" aria-hidden="true" />
          {!guideOff ? (
            <button
              onClick={() => setAiOpen((v) => !v)}
              title="AI query builder — describe what you want in plain language"
              className={cn(
                'press flex h-7 w-7 shrink-0 items-center justify-center rounded border transition-colors',
                aiOpen ? 'border-sd-cobalt/50 bg-sd-cobalt/15 text-sd-cobalt-text' : 'border-[#20304E] text-[#66789E] hover:border-sd-cobalt/40 hover:text-sd-cobalt-text',
              )}
              aria-label="Toggle AI query builder"
            >
              <Sparkles className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Interactive Results Workbench (pure semantic sd-* tokens, zero hex literals) */}
      {workbench ? (
        <section className="rounded-lg border border-sd-line bg-sd-surface/60 p-3 space-y-3" aria-label="Query results workbench">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sd-line/80 pb-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn(
                  'rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider',
                  workbench.source === 'events'
                    ? 'bg-sd-mint/15 text-sd-mint-text'
                    : workbench.source === 'kql'
                      ? 'bg-sd-cobalt/15 text-sd-cobalt-text'
                      : 'bg-sd-sevhigh-btn/15 text-sd-sevhigh-text',
                )}>
                  {workbench.source === 'events' ? 'AST Events' : workbench.source.toUpperCase()}
                </span>
                <span className="truncate font-mono text-[11px] font-semibold text-sd-ink">{workbench.rawQuery}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px] text-sd-sec-mid tabular-nums">
                <span>{workbench.meta.matched} matched</span>
                <span>·</span>
                <span>{workbench.meta.returned} shown{workbench.meta.truncated ? ' (capped)' : ''}</span>
                <span>·</span>
                <span>{workbench.meta.scanned} scanned</span>
                <span>·</span>
                <span>{workbench.meta.elapsedMs}ms</span>
                {workbench.meta.stages?.length ? (
                  <>
                    <span>·</span>
                    <span className="text-sd-sec-dim">{workbench.meta.stages.join(' → ')}</span>
                  </>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded border border-sd-line bg-sd-base/50 p-0.5">
                <button
                  onClick={() => setWbTab('grid')}
                  className={cn(
                    'flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold transition-colors',
                    wbTab === 'grid' ? 'bg-sd-cobalt text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink',
                  )}
                >
                  <Table2 className="h-3 w-3" /> Grid
                </button>
                {chartData ? (
                  <button
                    onClick={() => setWbTab('chart')}
                    className={cn(
                      'flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold transition-colors',
                      wbTab === 'chart' ? 'bg-sd-cobalt text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink',
                    )}
                  >
                    <BarChart3 className="h-3 w-3" /> Chart
                  </button>
                ) : null}
                {dialectExport ? (
                  <button
                    onClick={() => setWbTab('dialects')}
                    className={cn(
                      'flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold transition-colors',
                      wbTab === 'dialects' ? 'bg-sd-cobalt text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink',
                    )}
                  >
                    <Code2 className="h-3 w-3" /> Dialects
                  </button>
                ) : null}
              </div>
              <button
                onClick={() => saveCurrentQuery(workbench.rawQuery)}
                className="flex h-6 items-center gap-1 rounded border border-sd-line px-2 text-[10px] font-semibold text-sd-sec-mid transition-colors hover:border-sd-cobalt/40 hover:text-sd-cobalt-text"
                title="Save this query"
              >
                <BookmarkPlus className="h-3 w-3" /> Save
              </button>
              <button
                onClick={exportWorkbenchCsv}
                className="flex h-6 items-center gap-1 rounded border border-sd-line px-2 text-[10px] font-semibold text-sd-sec-mid transition-colors hover:border-sd-cobalt/40 hover:text-sd-cobalt-text"
                title="Download workbench rows as CSV"
              >
                <Download className="h-3 w-3" /> CSV
              </button>
              <button
                onClick={() => setWorkbench(null)}
                className="flex h-6 w-6 items-center justify-center rounded border border-sd-line text-sd-sec-dim transition-colors hover:text-sd-ink"
                aria-label="Close results workbench"
                title="Close results workbench"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>

          {wbTab === 'chart' && chartData ? (
            <div className="space-y-2 rounded-md border border-sd-line bg-sd-base/40 p-3">
              <div className="flex items-center justify-between text-[10px] text-sd-sec-mid">
                <span className="font-bold uppercase tracking-wider">Top {chartData.items.length} — {chartData.labelCol} by {chartData.numCol}</span>
                <span className="font-mono tabular-nums">max {chartData.maxVal}</span>
              </div>
              <div className="space-y-1.5">
                {chartData.items.map((item, idx) => {
                  const pct = Math.max(2, Math.round((item.value / chartData.maxVal) * 100))
                  const barTone = idx === 0 ? 'bg-sd-sevhigh' : idx === 1 ? 'bg-sd-cobalt' : 'bg-sd-mint'
                  return (
                    <div key={`${item.label}-${idx}`} className="grid grid-cols-[minmax(100px,180px)_1fr_48px] items-center gap-2 text-[11px]">
                      <span className="truncate font-mono text-sd-sec-strong" title={item.label}>{item.label}</span>
                      <div className="h-3 overflow-hidden rounded bg-sd-line">
                        <div className={cn('h-full rounded transition-all', barTone)} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-right font-mono tabular-nums text-sd-ink">{item.value}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : null}

          {wbTab === 'dialects' && dialectExport ? (
            <div className="space-y-2 rounded-md border border-sd-line bg-sd-base/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded border border-sd-line bg-sd-surface p-0.5">
                  {([
                    { id: 'spl', label: 'SPL' },
                    { id: 'kql', label: 'KQL' },
                    { id: 'esql', label: 'ES|QL' },
                  ] as const).map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setDialect(tab.id)}
                      className={cn(
                        'rounded px-2.5 py-0.5 font-mono text-[10px] font-bold transition-colors',
                        dialect === tab.id ? 'bg-sd-cobalt text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink',
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => copyDialectCode(dialect, dialectExport[dialect].code)}
                  className="flex h-6 items-center gap-1 rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 text-[10px] font-semibold text-sd-cobalt-text transition-colors hover:bg-sd-cobalt/20"
                >
                  {copiedDialect === dialect ? <><Check className="h-3 w-3" /> Copied</> : <><Copy className="h-3 w-3" /> Copy</>}
                </button>
              </div>
              <div className="text-[10px] text-sd-sec-mid">
                {dialectExport[dialect].engine}
                {dialectExport[dialect].note ? ` — ${dialectExport[dialect].note}` : ''}
                {workbench.source === 'events' ? ' (best-effort syntax export from normalized AST query)' : ''}
              </div>
              <pre className="overflow-x-auto rounded border border-sd-line bg-sd-surface p-2.5 font-mono text-[11px] leading-relaxed text-sd-ink-2">
                {dialectExport[dialect].code}
              </pre>
            </div>
          ) : null}

          {wbTab === 'grid' || (wbTab === 'chart' && !chartData) || (wbTab === 'dialects' && !dialectExport) ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-sd-sec-dim">
                <span>Click any column header to sort · click IP / host / user cells to pivot (search icon opens Threat Intel)</span>
                <span className="font-mono tabular-nums">{sortedRows.length} row{sortedRows.length === 1 ? '' : 's'}</span>
              </div>
              <div className="max-h-80 overflow-auto rounded-md border border-sd-line">
                <table className="w-full border-collapse text-left font-mono text-[11px]">
                  <thead className="sticky top-0 bg-sd-surface text-[10px] uppercase tracking-wider text-sd-sec-mid">
                    <tr>
                      {workbench.columns.map((col) => {
                        const active = sortCol === col
                        return (
                          <th key={col} className="whitespace-nowrap border-b border-sd-line px-2.5 py-2 font-bold">
                            <button
                              onClick={() => handleSort(col)}
                              className="inline-flex items-center gap-1 transition-colors hover:text-sd-ink"
                            >
                              {col}
                              {active
                                ? (sortDir === 'asc' ? <ArrowUp className="h-3 w-3 text-sd-cobalt-text" /> : <ArrowDown className="h-3 w-3 text-sd-cobalt-text" />)
                                : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                            </button>
                          </th>
                        )
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sd-line/60 bg-sd-base/30">
                    {sortedRows.map((row, rIdx) => (
                      <tr key={rIdx} className="transition-colors hover:bg-sd-line/30">
                        {workbench.columns.map((col) => {
                          const rawVal = String(row[col] ?? '')
                          const pivotKind = pivotKindForColumn(col, rawVal)
                          const intelCapable = pivotKind === 'ip' || pivotKind === 'domain' || pivotKind === 'hash'
                          return (
                            <td key={col} className="max-w-[260px] truncate whitespace-nowrap px-2.5 py-1.5 text-sd-sec-strong tabular-nums" title={rawVal}>
                              {pivotKind ? (
                                <span className="inline-flex items-center gap-1">
                                  <button
                                    onClick={() => openEntityPivot({ kind: pivotKind, value: rawVal })}
                                    className="text-sd-cobalt-text underline-offset-2 hover:underline"
                                    title={`Pivot on ${pivotKind}: ${rawVal}`}
                                  >
                                    {rawVal}
                                  </button>
                                  {intelCapable ? (
                                    <button
                                      onClick={() => { setIntelSeed({ value: rawVal, from: 'SIEM Terminal' }); setView('intel') }}
                                      className="text-sd-sec-dim transition-colors hover:text-sd-mint-text"
                                      title={`Open Threat Intel lookup for ${rawVal}`}
                                      aria-label={`Threat Intel lookup for ${rawVal}`}
                                    >
                                      <Search className="h-2.5 w-2.5" />
                                    </button>
                                  ) : null}
                                </span>
                              ) : (rawVal || '—')}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}
