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
import { Terminal, TerminalSquare, CircleDot, Download, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { runSiemQuery, QUERY_LIMITS } from '@/lib/soc/shared/siem-query'
import { runKqlQuery, TELEMETRY_DRILLS, gradeTelemetryDrill, KQL_HELP } from '@/lib/soc/shared/kql-engine'
import { terminalTranscriptTxt, downloadText } from '@/lib/soc/report-export'
import type { AlertView } from '@/lib/soc/store'
import { useAiTask } from './ai/ai-kit'
import type {  NlQueryData  } from '@/lib/soc/ai-task-types'

interface Line { kind: 'in' | 'out' | 'err' | 'sys' | 'good'; text: string }

/** v33: the terminal is a workstation, not a view — scrollback and command
 *  history survive view switches and page reloads (capped, localStorage). */
const SESSION_KEY = 'soc-terminal-session'
const MAX_PERSISTED_LINES = 400

function loadSession(): { lines: Line[]; history: string[] } {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY)
    if (!raw) throw new Error('no session')
    const j = JSON.parse(raw) as { lines?: Line[]; history?: string[] }
    const lines = Array.isArray(j.lines) ? j.lines.slice(-MAX_PERSISTED_LINES) : []
    const history = Array.isArray(j.history) ? j.history.slice(0, 100) : []
    return { lines, history }
  } catch {
    return {
      lines: [
        { kind: 'sys', text: 'BlueTeamDeck SOC — query console v2.0' },
        { kind: 'sys', text: 'Live alert store + VM findings + internet intel. Type "help" for the command surface.' },
      ],
      history: [],
    }
  }
}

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
  vt <hash>                   multi-engine consensus view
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
  drills                      list interactive KQL & SPL telemetry console drills
  drill <id> | check <id> <q> view or grade a live drill (drill hint <id> requires Guide ON)
  exams                       certification exam status and best scores
  whoami                      your analyst profile summary
  history                     last 15 commands
  level                       your analyst standing
  clear                       clear the screen

Try:  kql SecurityAlert | summarize count() by Severity  |  drills  |  query index=* | stats count by severity  |  vulns --kev`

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
            | where <terms>   | sort [+|-]field   | head N   | tail N
            | dedup field     | table f1,f2       | fields f1,f2
  bounds    max ${QUERY_LIMITS.maxQueryLength} chars, ${QUERY_LIMITS.maxStages} pipeline stages, ${QUERY_LIMITS.maxRows} rows, ${QUERY_LIMITS.maxGroups} groups
  note      terms are ANDed; grading meta is not queryable — you see what an analyst sees`

const COMMANDS = [
  'help', 'alerts', 'search', 'query', 'spl', 'splunk', 'kql', 'sentinel', 'defender', 'drills', 'drill',
  'intel', 'vulns', 'net', 'incidents', 'playbooks',
  'shift', 'export', 'stats', 'geoip', 'whois', 'vt', 'ioc', 'ioa', 'mitre', 'academy',
  'glossary', 'history', 'level', 'whoami', 'clear', 'exams',
]

const QUICK_CHIPS = [
  'kql SecurityAlert | summarize count() by Severity',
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
  const { alerts, incidents, metrics, progress, shift, vm, logLines, guideMode } = useSoc(
    useShallow((s) => ({ alerts: s.alerts, incidents: s.incidents, metrics: s.metrics, progress: s.progress, shift: s.shift, vm: s.vm, logLines: s.logLines, guideMode: s.guideMode })),
  )
  const guideOff = guideMode === 'solo' || guideMode === 'review' || guideMode === 'off' || guideMode === 'certification'
  const [lines, setLines] = useState<Line[]>(() => loadSession().lines)
  const [input, setInput] = useState('')
  const [history, setHistory] = useState<string[]>(() => loadSession().history)
  const [hIdx, setHIdx] = useState(-1)
  const [busy, setBusy] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  // v41: AI query builder — describe what you want, get a valid bounded query
  const nlq = useAiTask<NlQueryData>('nl-query')
  const [aiOpen, setAiOpen] = useState(false)
  const [aiInput, setAiInput] = useState('')
  const [aiResult, setAiResult] = useState<NlQueryData | null>(null)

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

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [lines.length, busy])
  useEffect(() => { inputRef.current?.focus() }, [])

  // v33: persist scrollback + history (debounced writes, capped payload)
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        window.localStorage.setItem(SESSION_KEY, JSON.stringify({ lines: lines.slice(-MAX_PERSISTED_LINES), history: history.slice(0, 100) }))
      } catch { /* quota / private mode — session just won't persist */ }
    }, 400)
    return () => clearTimeout(t)
  }, [lines, history])

  function out(text: string, kind: Line['kind'] = 'out') {
    setLines((l) => [...l, { kind, text }])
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
    setLines((l) => [...l, { kind: 'in', text: cmd }])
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
        if (!res.rows.length) { out(`0 events matched (${res.meta.scanned} scanned) — widen the search expression.`, 'err'); break }
        const cols = res.columns.slice(0, 8)
        const cell = (v: string | number | undefined) => String(v ?? '').replace(/\s+/g, ' ').slice(0, 42)
        const widths = cols.map((c) => Math.min(Math.max(c.length, ...res.rows.slice(0, 50).map((r) => cell(r[c]).length)), 42))
        const line = (r?: Record<string, string | number>) => cols.map((c, i) => (r ? cell(r[c]) : c).padEnd(widths[i])).join('  ')
        out(line())
        res.rows.forEach((r) => out(line(r)))
        out(`\n${res.meta.matched} matched · showing ${res.meta.returned}${res.meta.truncated ? ` (truncated at ${QUERY_LIMITS.maxRows})` : ''} · ${res.meta.scanned} scanned · ${res.meta.elapsedMs}ms · ${res.meta.stages.join(' → ')}`, 'sys')
        break
      }

      // Bounded KQL (Microsoft Sentinel / Defender XDR) compiled onto runSiemQuery
      case 'kql':
      case 'sentinel':
      case 'defender': {
        if (!rest) { out(KQL_HELP, 'sys'); break }
        const res = runKqlQuery(alerts, rest)
        if (!res.ok) { out(`kql error: ${res.error}`, 'err'); break }
        if (!res.rows.length) { out(`0 events matched in ${res.table ?? 'table'} (${res.meta.scanned} scanned) — widen the query.`, 'err'); break }
        const cols = res.columns.slice(0, 8)
        const cell = (v: string | number | undefined) => String(v ?? '').replace(/\s+/g, ' ').slice(0, 42)
        const widths = cols.map((c) => Math.min(Math.max(c.length, ...res.rows.slice(0, 50).map((r) => cell(r[c]).length)), 42))
        const line = (r?: Record<string, string | number>) => cols.map((c, i) => (r ? cell(r[c]) : c).padEnd(widths[i])).join('  ')
        out(line())
        res.rows.forEach((r) => out(line(r)))
        out(`\n[KQL → SPL: ${res.compiledSpl}]\n${res.meta.matched} matched · showing ${res.meta.returned}${res.meta.truncated ? ` (truncated at ${QUERY_LIMITS.maxRows})` : ''} · ${res.meta.scanned} scanned · ${res.meta.elapsedMs}ms`, 'sys')
        break
      }

      case 'drills': {
        out(`Interactive telemetry console drills (${TELEMETRY_DRILLS.length} — live execution graded):\n`)
        TELEMETRY_DRILLS.forEach((d) => {
          out(`  ${d.id.padEnd(18)} [${d.seat}] ${d.platform.padEnd(18)} (${d.dialect.toUpperCase()})  ${d.title}`)
        })
        out('\nUsage:\n  drill <id>               show the prompt\n  drill check <id> <query> execute & grade your query\n  drill hint <id>          show a hint (Guide Mode ON only)', 'sys')
        break
      }

      case 'drill': {
        const sub = (args[0] ?? '').toLowerCase()
        if (!sub) { out('Usage: drill <id> | drill check <id> <query> | drill hint <id> (type "drills" to list)', 'err'); break }
        if (sub === 'check') {
          const id = args[1] ?? ''
          const q = args.slice(2).join(' ')
          if (!id || !q) { out('Usage: drill check <id> <query>', 'err'); break }
          const g = gradeTelemetryDrill(id, alerts, q)
          if (!g.ok) { out(g.feedback, 'err'); break }
          out(`${g.passed ? '✓ ' : '✗ '}${g.feedback}${g.compiledSpl ? `\n  compiled SPL: ${g.compiledSpl}` : ''}`, g.passed ? 'good' : 'err')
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
        out(`${d.id} — ${d.title}\n  platform: ${d.platform} (${d.dialect.toUpperCase()}) · seat: ${d.seat} · table/index: ${d.tableOrIndex}\n  prompt  : ${d.prompt}\n  submit  : drill check ${d.id} <your ${d.dialect.toUpperCase()} query>`)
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
        const a = alerts.find((x) => x.rawLog.toLowerCase().includes(rest.toLowerCase()))
        if (a) {
          // v13: verdict-neutral pre-classification — multi-engine consensus is
          // only revealed once the analyst has committed a disposition.
          const detections = a.classification
            ? (a.groundTruth === 'True Positive'
              ? '42/72 — MALICIOUS'
              : a.groundTruth === 'Benign True Positive'
                ? '0/72 — benign / dual-use tool (authorized context)'
                : '0/72 — no consensus on this sample')
            : 'analysis queued across 72 engines — consensus pending (re-run after disposition)'
          out(`${rest} (from ${a.id})\n  detections: ${detections}\n  family: ${a.type}\n  first seen: today (this session)\n  related alert: ${a.id} — ${a.title}`)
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

  // v14: tab completion — complete the first token against the command list
  function complete() {
    const parts = input.split(/\s+/)
    if (parts.length <= 1) {
      const matches = COMMANDS.filter((c) => c.startsWith(parts[0].toLowerCase()))
      if (matches.length === 1) { setInput(matches[0] + ' '); return }
      if (matches.length > 1) { out(`$ ${input}\n  ${matches.join('   ')}`, 'sys'); setInput(matches[0].startsWith(parts[0]) ? matches[0] : input); return }
    } else {
      // second-token hints per command
      const hints: Record<string, string[]> = {
        alerts: ['--sev', '--status', '-n'],
        vulns: ['--sev', '--kev', '--sla', '-n'],
        shift: ['start', 'end'],
        mitre: ['T1110', 'T1566', 'T1078', 'T1059', 'T1486'],
        intel: IOCS.slice(0, 5).map((i) => i.value),
        search: IOCS.slice(0, 3).map((i) => i.value),
      }
      const pool = hints[parts[0].toLowerCase()]
      if (pool) {
        const tok = parts[parts.length - 1].toLowerCase()
        const m = pool.find((p) => p.toLowerCase().startsWith(tok) && p.toLowerCase() !== tok)
        if (m) setInput([...parts.slice(0, -1), m].join(' '))
      }
    }
  }

  const sysLines = useMemo(() => lines.length, [lines])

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
          <span className="flex items-center gap-1"><CircleDot className="h-3 w-3 text-sd-mint" /> {sysLines} lines</span>
          {busy ? <span className="text-sd-sevhigh">● working…</span> : null}
          {/* v33: take the session with you */}
          <button
            onClick={() => downloadText('siem-terminal-transcript.txt', terminalTranscriptTxt(
              lines.map((l) => ({ at: Date.now(), cmd: l.kind === 'in' ? l.text : undefined, out: l.text })),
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
    </div>
  )
}
