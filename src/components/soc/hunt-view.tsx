'use client'

// ============================================================
// Threat Hunt view (v18) — TaHiTI hunting workflow over the live
// simulated estate: Target → Hypothesis → INVESTIGATE → Triage.
// v18 upgrades the investigation layer from "read + click" to a
// real hunter's workbench:
//   • query workbench — the hypothesis queryPlan is EXECUTABLE:
//     each step aggregates the live pool and returns real rows,
//     with hunt-relevant vs baseline labelling
//   • entity pivots — one click pivots a candidate's host/user/
//     IP/domain across the pool to surface related activity the
//     matcher never surfaced
//   • drill-in — every candidate expands to raw telemetry,
//     entity chips and a jump into the graded triage workspace
//   • hunt journal — every query, pivot and note is recorded in
//     the session and ships with the closed report
//   • credible closure — the close panel shows a live readiness
//     checklist; the server enforces triage minimums and
//     outcome/finding consistency before XP is granted
// ============================================================

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Crosshair, Loader2, FlaskConical, Ban, CheckCircle2, AlertTriangle, HelpCircle, History, ChevronDown, ChevronUp, X, TerminalSquare, Network, NotebookPen, ExternalLink, ListChecks, Radar, CalendarClock, Lightbulb, FileText, Grid3X3, Download, Play, Copy, Check, Globe } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { HuntCandidate, HuntEntityKind, HuntHypothesis, HuntQueryResult, HuntSession, CustomHuntQueryResult } from '@/lib/soc/hunt'
import type { AlertView } from '@/lib/soc/store'
import { huntReportMd, downloadText } from '@/lib/soc/report-export'
import { runSiemQuery, exportQuerySyntax, type QueryableAlert, type QueryResult } from '@/lib/soc/shared/siem-query'
import { useShallow } from 'zustand/react/shallow'
import { useSoc, type HuntSeed } from '@/store/soc-client'
import { useWire, wireFailed, WireError } from './wire-gate' // v211: honest error/retry contract
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type { HuntHypothesisAi, HuntHypothesesData, HuntReportData, HuntReportPayload } from '@/lib/soc/ai-task-types'

// ---------------- helpers: SPL adapter, Sigma draft, AI seed ----------------

function toQueryableAlerts(alerts: AlertView[]): QueryableAlert[] {
  return alerts.map((a) => ({
    id: a.id,
    severity: a.severity,
    status: a.status,
    type: a.type,
    source: a.source,
    category: a.category,
    srcIP: a.srcIP,
    dstIP: a.dstIP,
    dstPort: a.dstPort,
    protocol: a.protocol,
    hostname: a.hostname,
    username: a.username,
    rawLog: a.rawLog,
    mitreId: a.mitreId,
    mitreName: a.mitreName,
    mitreTactic: a.mitreTactic,
    chainId: a.chainId,
    chainLabel: a.chainLabel,
    riskScore: undefined,
    title: a.title,
    createdAt: a.createdAt,
  }))
}

function formatTimelineTs(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
}

function looksLikeDomain(value?: string): boolean {
  if (!value) return false
  return /\.[a-z]{2,}$/i.test(value.trim()) && !/^\d{1,3}(\.\d{1,3}){3}$/.test(value.trim())
}

function buildSigmaHuntRule(params: {
  id: string
  title: string
  attackId?: string
  dataSources?: string[]
  conclusion?: string
  keywords?: string[]
}): string {
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '/')
  const slug = params.id.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const ds = (params.dataSources ?? []).join(' ').toLowerCase()
  const logsource =
    ds.includes('dns')
      ? '  category: dns_query'
      : ds.includes('iam') || ds.includes('auth') || ds.includes('entra') || ds.includes('okta')
        ? '  product: windows\n  service: security'
        : ds.includes('network') || ds.includes('ndr') || ds.includes('proxy') || ds.includes('firewall')
          ? '  category: network_connection'
          : '  category: process_creation\n  product: windows'
  const tags = [
    params.attackId ? `  - attack.${params.attackId.toLowerCase()}` : '  - attack.detection_gap',
    '  - threat_hunt',
  ]
  const kws = (params.keywords ?? []).filter(Boolean).slice(0, 5)
  const selectionLines = kws.length
    ? ['  selection:', '    CommandLine|contains:', ...kws.map((k) => `      - '${k.replace(/'/g, "''")}'`)]
    : ['  selection:', '    EventID:', '      - 1', '      - 4688']
  const desc = (params.conclusion?.trim() || `Detection rule drafted from Threat Hunt gap ${params.id} (${params.title}).`).replace(/\n+/g, ' ')
  return [
    `title: Hunt Gap - ${params.title}`,
    `id: btd-hunt-${slug || 'gap'}`,
    'status: experimental',
    `description: ${desc}`,
    'author: BlueTeamDeck Threat Hunt',
    `date: ${today}`,
    'tags:',
    ...tags,
    'logsource:',
    logsource,
    'detection:',
    ...selectionLines,
    '  condition: selection',
    'falsepositives:',
    '  - Baseline administrative activity documented during threat hunt',
    'level: medium',
  ].join('\n')
}

function matchAiHypothesisToCatalog(ai: HuntHypothesisAi, catalog: HuntHypothesis[]): HuntHypothesis | null {
  if (!catalog.length) return null
  if (ai.attackId) {
    const up = ai.attackId.toUpperCase()
    const parent = up.split('.')[0]
    const exact = catalog.find((h) => h.attackId?.toUpperCase() === up)
    if (exact) return exact
    const fam = catalog.find((h) => h.attackId?.toUpperCase().split('.')[0] === parent)
    if (fam) return fam
  }
  const aiDs = new Set(ai.dataSources.map((d) => d.toLowerCase()))
  const aiWords = new Set(`${ai.title} ${ai.statement}`.toLowerCase().split(/\W+/).filter((w) => w.length > 3))
  let best: HuntHypothesis = catalog[0]!
  let bestScore = -1
  for (const h of catalog) {
    let score = 0
    for (const d of h.dataSources) if (aiDs.has(d.toLowerCase())) score += 2
    for (const w of `${h.title} ${h.statement}`.toLowerCase().split(/\W+/)) if (aiWords.has(w)) score += 1
    if (score > bestScore) { bestScore = score; best = h }
  }
  return best
}

const SPL_PRESETS = [
  { label: 'By severity', q: 'index=* | stats count by severity | sort -count' },
  { label: 'Top hosts (High/Crit)', q: 'sev=Critical OR sev=High | top 8 host' },
  { label: 'EDR table', q: 'index=edr | table id, severity, host, user, mitre_id, title | head 12' },
  { label: 'Rare source IPs', q: 'src_ip=* | rare 8 src_ip' },
  { label: 'T1059 exec', q: 'mitre=T1059* | stats count by host' },
]

function SiemQueryRunner({
  alerts,
  initialQuery,
  onOpenAlert,
  onPivotIntel,
  compact = false,
}: {
  alerts: AlertView[]
  initialQuery?: string
  onOpenAlert: (id: string) => void
  onPivotIntel: (value: string) => void
  compact?: boolean
}) {
  const [spl, setSpl] = useState(initialQuery || SPL_PRESETS[0]!.q)
  const [dialect, setDialect] = useState<'spl' | 'kql' | 'esql'>('spl')
  const [res, setRes] = useState<QueryResult | null>(null)
  const [copied, setCopied] = useState(false)
  const [open, setOpen] = useState(!compact)

  const [prevInitialQuery, setPrevInitialQuery] = useState(initialQuery)
  if (initialQuery !== prevInitialQuery) {
    setPrevInitialQuery(initialQuery)
    if (initialQuery) {
      setSpl(initialQuery)
      setOpen(true)
    }
  }

  const queryable = useMemo(() => toQueryableAlerts(alerts), [alerts])
  const translated = useMemo(() => exportQuerySyntax(spl), [spl])

  const activeVariant = useMemo(() => {
    if (!translated.ok) return null
    if (dialect === 'kql') return translated.variants[1] ?? null
    if (dialect === 'esql') return translated.variants[2] ?? null
    return translated.variants[0] ?? null
  }, [translated, dialect])

  const execute = (queryOverride?: string) => {
    const q = (queryOverride ?? spl).trim()
    if (queryOverride !== undefined) setSpl(queryOverride)
    setRes(runSiemQuery(queryable, q))
  }

  const copyCode = () => {
    const code = activeVariant?.code ?? spl
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    }).catch(() => { /* clipboard unavailable */ })
  }

  return (
    <div className="rounded-lg border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-3.5">
      <button className="flex w-full items-center justify-between gap-2 text-left" onClick={() => setOpen((v) => !v)}>
        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sd-cobalt-btn-deep dark:text-sd-cobalt-text">
          <TerminalSquare className="h-3.5 w-3.5" /> Live Query Runner &amp; Dialect Switcher
          <span className="rounded border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-px font-mono text-[8.5px] font-bold uppercase">SPL · KQL · ES|QL</span>
        </span>
        <span className="flex items-center gap-2 font-mono text-[9px] text-sd-sec-mid">
          {queryable.length} pool alerts
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>

      {open ? (
        <div className="mt-2.5 space-y-2.5">
          <div className="flex gap-1.5">
            <input
              value={spl}
              onChange={(e) => setSpl(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') execute() }}
              aria-label="Run SPL query against the live alert pool"
              placeholder="index=* | stats count by severity | sort -count"
              className="flex-1 rounded border border-sd-line-soft bg-sd-surface px-2.5 py-1.5 font-mono text-[10.5px] text-sd-ink-2 placeholder:text-sd-sec-dim focus:border-sd-cobalt/60 focus:outline-none"
            />
            <Button size="sm" className="h-7 gap-1 bg-sd-cobalt-btn px-2.5 text-[10px] font-bold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep" onClick={() => execute()}>
              <Play className="h-3 w-3" /> Run
            </Button>
          </div>

          <div className="flex flex-wrap gap-1">
            {SPL_PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() => execute(p.q)}
                className="rounded border border-sd-line bg-sd-surface/70 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-mid transition-colors hover:border-sd-cobalt/50 hover:text-sd-cobalt-text"
                title={p.q}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Dialect Switcher */}
          <div className="rounded-md border border-sd-line bg-sd-surface/70 p-2">
            <div className="mb-1.5 flex flex-wrap items-center gap-1">
              {([['spl', 'Splunk SPL'], ['kql', 'Sentinel KQL'], ['esql', 'Elastic ES|QL']] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setDialect(key)}
                  className={cn('rounded border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors',
                    dialect === key ? 'border-sd-cobalt/50 bg-sd-cobalt/15 text-sd-cobalt-fixed-text' : 'border-sd-line bg-sd-base/40 text-sd-sec-mid hover:text-sd-ink-2')}
                >
                  {label}
                </button>
              ))}
              <button
                onClick={copyCode}
                className="ml-auto flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-sec hover:border-sd-cobalt/40 hover:text-sd-cobalt-text"
              >
                {copied ? <Check className="h-2.5 w-2.5 text-sd-mint" /> : <Copy className="h-2.5 w-2.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            {translated.ok && activeVariant ? (
              <>
                <pre className="max-h-28 overflow-auto whitespace-pre-wrap break-all rounded bg-sd-base/70 p-2 font-mono text-[9.5px] leading-relaxed text-sd-sec-strong">{activeVariant.code}</pre>
                {activeVariant.note ? <p className="mt-1 text-[9px] italic text-sd-sec-dim">{activeVariant.note}</p> : null}
              </>
            ) : (
              <p className="text-[10px] text-sd-sec-dim">{translated.ok ? 'Enter a query to translate.' : translated.error}</p>
            )}
          </div>

          {/* Query Results */}
          {res ? (
            res.ok ? (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[9px] uppercase tracking-wider text-sd-sec-mid">
                  <span>{res.meta.matched}/{res.meta.scanned} matched</span>
                  <span>· {res.meta.returned} shown</span>
                  <span>· {res.meta.elapsedMs}ms</span>
                  {res.meta.truncated ? <span className="text-sd-sevhigh">· truncated</span> : null}
                  {res.meta.truncatedGroups ? <span className="text-sd-sevhigh">· groups capped</span> : null}
                </div>
                {res.rows.length ? (
                  <div className="max-h-56 overflow-auto rounded border border-sd-line bg-sd-base/50">
                    <table className="w-full text-left text-[10px]">
                      <thead className="sticky top-0 bg-sd-surface">
                        <tr className="border-b border-sd-line text-[8.5px] uppercase tracking-wider text-sd-sec-dim">
                          {res.columns.map((col) => (
                            <th key={col} className="px-2 py-1 font-semibold">{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {res.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="border-b border-sd-line/40 last:border-b-0 hover:bg-sd-cobalt/5">
                            {res.columns.map((col) => {
                              const val = String(row[col] ?? '')
                              if (col === 'id' && val) {
                                return (
                                  <td key={col} className="px-2 py-1 font-mono">
                                    <button onClick={() => onOpenAlert(val)} className="text-sd-cobalt-text underline-offset-2 hover:underline" title="Open alert in Triage">
                                      {val}
                                    </button>
                                  </td>
                                )
                              }
                              if ((col === 'src_ip' || col === 'dst_ip') && val) {
                                return (
                                  <td key={col} className="px-2 py-1 font-mono">
                                    <button onClick={() => onPivotIntel(val)} className="text-sd-sevhigh underline-offset-2 hover:underline" title="Enrich in Threat Intel">
                                      {val}
                                    </button>
                                  </td>
                                )
                              }
                              return <td key={col} className="max-w-52 truncate px-2 py-1 font-mono text-sd-sec-strong" title={val}>{val || '—'}</td>
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-[10px] italic text-sd-sec-mid">0 matching rows — try broadening your search expression or picking a preset above.</p>
                )}
              </div>
            ) : (
              <div className="rounded border border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 px-2.5 py-1.5 text-[10px] text-sd-sevcrit-btn dark:text-sd-sevcrit-soft">
                Query error: {res.error}
              </div>
            )
          ) : (
            <p className="text-[9.5px] text-sd-sec-dim">
              Supported commands: <span className="font-mono">stats, top, rare, where, sort, head, tail, dedup, table, fields</span>. Switch tabs to copy translated Sentinel KQL or Elastic ES|QL.
            </p>
          )}
        </div>
      ) : null}
    </div>
  )
}

interface HuntWire {
  hypotheses: HuntHypothesis[]
  sessions: HuntSession[]
  active: HuntSession | null
  poolSize: number
  poolIds?: string[]          // v23: server pool ids — truth for aged-out detection
}

interface ActResponse {
  ok: boolean
  message: string
  result?: HuntQueryResult
  custom?: CustomHuntQueryResult
  matches?: HuntCandidate[]
  pivotKey?: string
  pivotValue?: string
}

const KIND_META: Record<string, { label: string; tone: string }> = {
  intel: { label: 'Intel-driven', tone: 'text-sd-sevcrit-btn dark:text-sd-sevcrit-soft border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10' },
  technique: { label: 'TTP-driven', tone: 'text-sd-cobalt-dim dark:text-sd-cobalt-fixed-text border-sd-cobalt/40 bg-sd-cobalt/10' },
  anomaly: { label: 'Anomaly-driven', tone: 'text-sd-sevhigh-text dark:text-sd-sevhigh border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10' },
  'data-source': { label: 'Data-source-driven', tone: 'text-sd-cobalt-btn-deep dark:text-sd-cobalt-text border-sd-cobalt/40 bg-sd-cobalt/10' },
}

const OUTCOME_META: Record<string, { label: string; tone: string }> = {
  tp: { label: 'TRUE POSITIVE FOUND', tone: 'text-sd-sevcrit-btn dark:text-sd-sevcrit-soft border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10' },
  gap: { label: 'DETECTION GAP DOCUMENTED', tone: 'text-sd-sevhigh-text dark:text-sd-sevhigh border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10' },
  bp: { label: 'BENIGN PROVEN', tone: 'text-sd-mint-text border-sd-mint/40 bg-sd-mint/10' },
}

const CALL_META = {
  suspicious: { icon: AlertTriangle, tone: 'border-sd-sevcrit-btn/50 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft hover:bg-sd-sevcrit-btn/15' },
  benign: { icon: CheckCircle2, tone: 'border-sd-mint/50 text-sd-mint-text hover:bg-sd-mint/15' },
  uncertain: { icon: HelpCircle, tone: 'border-sd-sevhigh-btn/50 text-sd-sevhigh-text dark:text-sd-sevhigh hover:bg-sd-sevhigh-btn/15' },
} as const

const TAHITI_STEPS = ['Target', 'Hypothesis', 'Investigate', 'Triage']

const ENTITY_LABEL: Record<HuntEntityKind, string> = {
  host: 'host', user: 'user', ip: 'source IP', domain: 'domain', type: 'type',
}

export function HuntView() {
  const { huntSeed, setHuntSeed, setIoaFocus, setIntelSeed, setView, selectAlert, alerts, pushNotif } = useSoc(useShallow((s) => ({
    huntSeed: s.huntSeed,
    setHuntSeed: s.setHuntSeed,
    setIoaFocus: s.setIoaFocus,
    setIntelSeed: s.setIntelSeed,
    setView: s.setView,
    selectAlert: s.selectAlert,
    alerts: s.alerts,
    pushNotif: s.pushNotif,
  })))
  // v211: the hunt wire moves to the shared useWire gate — the old silent
  // catch left the workbench spinning forever when /api/soc/hunt failed
  // (cold serverless start, 500, dropped request). Same 12 s timeout
  // budget + honest error card + auto-retries as Mail & Malware.
  const huntWire = useWire<HuntWire>('/api/soc/hunt', { timeoutMs: 12_000 })
  const wire = huntWire.data
  const load = huntWire.refresh
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)
  const [noteFor, setNoteFor] = useState<string | null>(null)
  const [noteText, setNoteText] = useState('')
  const [openPlan, setOpenPlan] = useState<string | null>(null)
  const [conclusion, setConclusion] = useState('')
  const [outcome, setOutcome] = useState<'tp' | 'gap' | 'bp'>('tp')
  // v18 investigation state
  const [expanded, setExpanded] = useState<string | null>(null)
  const [queryResults, setQueryResults] = useState<Record<number, HuntQueryResult>>({})
  const [pivot, setPivot] = useState<{ key: string; kind: HuntEntityKind; value: string; matches: HuntCandidate[] } | null>(null)
  const [journalDraft, setJournalDraft] = useState('')
  // v22 investigation state: hunter's own queries + timeline rebuild
  const [customQ, setCustomQ] = useState('')
  const [customRes, setCustomRes] = useState<CustomHuntQueryResult | null>(null)
  const [showTimeline, setShowTimeline] = useState(true)
  // one-shot seed from IOA Detections ("hunt this behavior") — consumed after the wire loads
  const [seeded, setSeeded] = useState<HuntSeed | null>(null)
  // seed carried when starting a hunt from an AI-generated hypothesis card
  const [aiCustomSeed, setAiCustomSeed] = useState<HuntHypothesisAi | null>(null)
  const [splSeed, setSplSeed] = useState<string | undefined>(undefined)
  // v41: AI hypothesis generator — three testable hypotheses tailored to the live pool
  const aiHyp = useAiTask<HuntHypothesesData>('hunt-hypotheses')
  // v47: AI hunt debrief — the report's summary section, drafted from the session digest
  const debrief = useAiTask<HuntReportData>('hunt-report')
  const [aiHuntId, setAiHuntId] = useState<string | null>(null)

  /** v47: verdict-safe hunt digest — the analyst's own session telemetry
   *  (calls + notes are public in the archive row), counts only. */
  const huntDigest = (s: HuntSession): HuntReportPayload => ({
    id: s.id,
    title: s.title,
    kind: s.kind,
    entry: s.entry,
    outcome: s.outcome ?? null,
    candidatesCount: s.candidates.length,
    findings: s.findings.slice(0, 40).map((f) => ({ title: f.title, call: f.call, note: f.note || undefined })),
    queries: s.queriesRun.length,
    pivots: s.pivots.length,
    steps: s.steps.length,
    alternativesConsidered: s.alternativesConsidered?.length ? s.alternativesConsidered : undefined,
    conclusion: s.conclusion || undefined,
  })

  // v211: wire transport handled by useWire above — hand-rolled loader gone.

  // ---- the detection ↔ hunt loop, direction A: an IOA rule seeded this hunt ----
  useEffect(() => {
    if (!wire || !huntSeed) return
    setSeeded(huntSeed)
    setHuntSeed(null)
    if (!wire.active) setOpenPlan(huntSeed.hypothesisId)
    const t = setTimeout(() => document.getElementById(`hyp-${huntSeed.hypothesisId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250)
    return () => clearTimeout(t)
  }, [wire, huntSeed, setHuntSeed])

  const act = useCallback(async (body: Record<string, unknown>, okMsg?: (r: ActResponse) => string): Promise<ActResponse | null> => {
    setBusy(true)
    try {
      const res = await fetch('/api/soc/hunt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      let r: ActResponse | null = null
      try {
        r = (await res.json()) as ActResponse
      } catch {
        r = null
      }
      if (!r) {
        setStatus({ ok: false, text: `Hunt action failed (HTTP ${res.status}) — unexpected response from server.` })
        return null
      }
      const msg = r.ok ? (okMsg ? okMsg(r) : r.message) : (r.message || `Hunt action failed (HTTP ${res.status}).`)
      setStatus({ ok: r.ok, text: msg })
      await load()
      return r
    } catch (e) {
      const text = e instanceof Error ? `Network error: ${e.message}` : 'Network error — could not reach the hunt service. Please try again.'
      setStatus({ ok: false, text })
      return null
    } finally {
      setBusy(false)
    }
  }, [load])

  const pivotToIntel = useCallback((value: string) => {
    const clean = value.trim()
    if (!clean) return
    setIntelSeed({ value: clean, from: 'Threat Hunt' })
    setView('intel')
  }, [setIntelSeed, setView])

  const draftSigmaAndOpen = useCallback((params: {
    id: string
    title: string
    attackId?: string
    dataSources?: string[]
    conclusion?: string
    keywords?: string[]
  }) => {
    const yaml = buildSigmaHuntRule(params)
    void navigator.clipboard?.writeText(yaml).then(() => {
      pushNotif('info', 'Draft Sigma rule copied', `Paste the detection rule for "${params.title}" into Sigma Console.`)
      setStatus({ ok: true, text: `Draft Sigma rule for ${params.id} copied to clipboard — opening Sigma Console.` })
    }).catch(() => {
      pushNotif('warn', 'Clipboard unavailable', `Opened Sigma Console for hunt ${params.id} — copy manually if blocked.`)
      setStatus({ ok: false, text: `Clipboard unavailable — opened Sigma Console for ${params.id}.` })
    })
    setView('sigma')
  }, [pushNotif, setView])

  const startFromAiHypothesis = useCallback(async (ai: HuntHypothesisAi) => {
    if (!wire) return
    const match = matchAiHypothesisToCatalog(ai, wire.hypotheses)
    if (!match) {
      setStatus({ ok: false, text: 'No catalog hypothesis available to launch the AI hunt.' })
      return
    }
    const r = await act(
      { type: 'start', hypothesisId: match.id },
      () => `Started hunt from AI hypothesis “${ai.title}” (mapped to catalog hunt ${match.id}).`,
    )
    if (r?.ok) {
      setQueryResults({})
      setPivot(null)
      setCustomRes(null)
      setCustomQ('')
      setAiCustomSeed(ai)
      setJournalDraft(`AI hypothesis: ${ai.title} — ${ai.statement}`)
      if (ai.queryPlan[0]) setSplSeed(ai.queryPlan[0])
    }
  }, [wire, act])

  // v211: the honest failure branch — names the reason, offers Retry;
  // the hook keeps auto-retrying in the background either way.
  if (wireFailed(huntWire)) {
    return (
      <WireError
        label="Threat Hunt"
        error={huntWire.error ?? 'hunt service unreachable'}
        onRetry={huntWire.retry}
        note="The hunting workbench service did not answer — usually a cold serverless start. Auto-retries are already running."
      />
    )
  }

  if (!wire) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sd-sec-mid">
        <Loader2 className="h-7 w-7 animate-spin text-sd-cobalt-mid" />
        <p className="text-sm">Loading the hunting workbench…</p>
      </div>
    )
  }

  const active = wire.active
  const hyp = active ? wire.hypotheses.find((h) => h.id === active.hypothesisId) ?? null : null
  const suspCount = active?.findings.filter((f) => f.call === 'suspicious').length ?? 0
  const uncCount = active?.findings.filter((f) => f.call === 'uncertain').length ?? 0
  const minTriage = active ? Math.min(3, active.candidates.length) : 0
  const investigated = (active?.queriesRun.length ?? 0) > 0 || (active?.pivots.length ?? 0) > 0 || (active?.customQueries ?? 0) > 0
  const stepDone = [
    true,                                             // Target: hunt started
    true,                                             // Hypothesis: statement under test
    investigated,                                     // Investigate: queries/pivots executed
    (active?.findings.length ?? 0) > 0,               // Triage: at least one call made
  ]
  const closeChecks = active ? [
    { ok: active.findings.length >= minTriage, label: `≥${minTriage} candidates triaged (${active.findings.length}/${minTriage})` },
    { ok: outcome === 'tp' ? suspCount > 0 : outcome === 'bp' ? suspCount === 0 : suspCount === 0 && uncCount > 0, label: outcome === 'tp' ? '≥1 suspicious finding backs a TP close' : outcome === 'bp' ? 'no suspicious findings (benign proven)' : '≥1 uncertain lead + 0 suspicious (the gap)' },
    { ok: conclusion.trim().length >= 30, label: `conclusion ≥30 chars (${conclusion.trim().length})` },
  ] : []
  const canClose = closeChecks.length > 0 && closeChecks.every((c) => c.ok)

  const runQuery = async (qIdx: number) => {
    if (!active) return
    const r = await act({ type: 'query', huntId: active.id, qIdx })
    if (r?.ok && r.result) setQueryResults((prev) => ({ ...prev, [qIdx]: r.result! }))
  }

  // v22: hunter-written query against the live pool
  const runCustomQuery = async () => {
    if (!active || customQ.trim().length < 3) return
    const r = await act({ type: 'custom-query', huntId: active.id, q: customQ })
    if (r?.ok && r.custom) setCustomRes(r.custom)
  }

  // v22: record that an alternative explanation was weighed (PEAK)
  const considerAlt = async (hypothesisId: string) => {
    if (!active) return
    await act({ type: 'consider-alternative', huntId: active.id, hypothesisId })
  }

  const doPivot = async (alertId: string, kind: HuntEntityKind) => {
    if (!active) return
    const r = await act({ type: 'pivot', huntId: active.id, alertId, kind })
    if (r?.ok && r.matches) setPivot({ key: r.pivotKey ?? `${kind}:${r.pivotValue}`, kind, value: r.pivotValue ?? '', matches: r.matches })
  }

  // v23: the live pool is a rolling window (~300 alerts) — a candidate or pivot
  // hit can age out mid-hunt. Trust the SERVER's poolIds (the client wire is
  // dieted to the newest 100 alerts, so client-side absence proves nothing).
  // Aged-out leads keep working here via the candidate's cached evidence.
  const inServerPool = (alertId: string) => wire?.poolIds?.includes(alertId) ?? false

  // v24: hypothesis lifecycle — the program-level state of every hypothesis,
  // derived from closed hunt outcomes (PEAK/TaHiTI cadence discipline).
  const hypStats = (hypId: string) => {
    if (!wire) return { closed: 0, tp: 0, bp: 0, gap: 0, state: 'untested' as const }
    const closed = wire.sessions.filter((s) => s.hypothesisId === hypId && s.status === 'closed')
    const tp = closed.filter((s) => s.outcome === 'tp').length
    const bp = closed.filter((s) => s.outcome === 'bp').length
    const gap = closed.filter((s) => s.outcome === 'gap').length
    const state = closed.length === 0 ? 'untested' : tp > 0 ? 'validated' : gap > 0 ? 'gap-found' : 'baselined'
    return { closed: closed.length, tp, bp, gap, state }
  }

  const HUNT_STATE_META: Record<string, { label: string; cls: string }> = {
    untested: { label: 'UNTESTED', cls: 'border-sd-sec-dim text-sd-sec-mid' },
    baselined: { label: 'BASELINED', cls: 'border-sd-mint/50 text-sd-mint-text' },
    'gap-found': { label: 'GAP FOUND', cls: 'border-sd-sevhigh-btn/50 text-sd-sevhigh-text dark:text-sd-sevhigh' },
    validated: { label: 'VALIDATED', cls: 'border-sd-sevcrit-btn/50 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft' },
  }

  // v33: download any hunt session (active or archived) as a Markdown report
  const downloadHuntReport = (s: HuntSession) => {
    downloadText(`hunt-${s.id.replace(/[^A-Za-z0-9-]/g, '')}.md`, huntReportMd(s), 'text/markdown;charset=utf-8')
  }

  // v24: print a closed hunt as the report an IR lead actually reads —
  // hypothesis, journal, findings, pivots, conclusion. Zero dependencies.
  const printHuntReport = (s: HuntSession) => {
    const hyp = wire?.hypotheses.find((h) => h.id === s.hypothesisId)
    const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const w = window.open('', '_blank', 'width=900,height=1000')
    if (!w) return
    const rows = s.findings.map((f) => `<tr><td class="mono">${esc(f.alertId)}</td><td>${esc(f.title)}</td><td class="call ${f.call}">${f.call.toUpperCase()}</td><td>${esc(f.note)}</td></tr>`).join('')
    const steps = [...s.steps].map((st) => `<tr><td class="mono">${new Date(st.at).toLocaleString()}</td><td>${st.kind}</td><td>${esc(st.label)}</td></tr>`).join('')
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(s.id)} — Threat Hunt Report</title><style>
      body{font-family:ui-sans-serif,system-ui,sans-serif;color:#111;max-width:820px;margin:32px auto;padding:0 24px;font-size:13px;line-height:1.55}
      h1{font-size:20px;margin:0 0 2px} h2{font-size:13px;text-transform:uppercase;letter-spacing:.12em;border-bottom:1px solid #ddd;padding-bottom:4px;margin:22px 0 8px}
      .meta{color:#555;font-size:11px;margin-bottom:14px} .tag{display:inline-block;border:1px solid #bbb;border-radius:4px;padding:1px 6px;font-size:10px;font-weight:700;margin-right:6px}
      table{width:100%;border-collapse:collapse;font-size:11px} td,th{border:1px solid #ddd;padding:4px 7px;text-align:left;vertical-align:top} th{background:#edf3f8;font-size:10px;text-transform:uppercase;letter-spacing:.08em}
      .mono{font-family:ui-monospace,monospace;font-size:10px} .call.suspicious{color:#be123c;font-weight:700}.call.benign{color:#047857;font-weight:700}.call.uncertain{color:#b45309;font-weight:700}
      .concl{background:#f0f7fa;border-left:3px solid #1F6FEB;padding:10px 12px;margin-top:6px}
      footer{margin-top:26px;color:#888;font-size:10px}
    </style></head><body>
      <h1>Threat Hunt Report — ${esc(s.id)}</h1>
      <div class="meta">TaHiTI targeted hunting · generated ${new Date().toLocaleString()}</div>
      <div><span class="tag">${esc(s.kind)}</span><span class="tag">${esc(s.entry)}</span><span class="tag">outcome: ${s.outcome ? esc(s.outcome === 'tp' ? 'TRUE POSITIVE FOUND' : s.outcome === 'bp' ? 'BENIGN PROVEN' : 'DETECTION GAP DOCUMENTED') : esc(s.status)}</span></div>
      <h2>Hypothesis under test</h2>
      <p><strong>${esc(s.title)}</strong><br/>${esc(hyp?.statement ?? '')}</p>
      ${hyp ? `<p class="mono" style="color:#555">baseline checked: ${esc(hyp.baseline)}</p>` : ''}
      <h2>Findings (${s.findings.length})</h2>
      ${s.findings.length ? `<table><tr><th>Alert</th><th>Title</th><th>Call</th><th>Analyst note</th></tr>${rows}</table>` : '<p style="color:#777">No candidates triaged — negative/benign hunt.</p>'}
      <h2>Hunt journal (${s.steps.length} actions)</h2>
      <table><tr><th>Time</th><th>Kind</th><th>Action</th></tr>${steps}</table>
      <h2>Pivots & queries</h2>
      <p>${s.pivots.length} entity pivot(s): ${s.pivots.map((p) => esc(p.key)).join(', ') || '—'}<br/>${s.queriesRun.length}/${hyp?.queryPlan.length ?? 0} planned queries run · ${s.customQueries ?? 0} custom quer${(s.customQueries ?? 0) === 1 ? 'y' : 'ies'}${s.alternativesConsidered?.length ? ` · ${s.alternativesConsidered.length} alternative hypothesis(es) weighed` : ''}</p>
      <h2>Conclusion</h2>
      <div class="concl">${esc(s.conclusion ?? '—')}</div>
      <footer>BlueTeamDeck SOC — analyst training platform · hunt ${esc(s.id)} · started ${new Date(s.startedAt).toLocaleString()}${s.closedAt ? ` · closed ${new Date(s.closedAt).toLocaleString()}` : ''}</footer>
    </body></html>`)
    w.document.close()
    w.focus()
    w.print()
  }
  const openInTriage = (alertId: string) => {
    if (!inServerPool(alertId)) {
      setStatus({ ok: false, text: `This lead has aged out of the live pool (rolling retention) — its evidence snapshot is still cached in the candidate card. Use inspect + pivot here and record your call from that; real SOCs hit the same wall when raw events roll off the hot index mid-investigation.` })
      return
    }
    selectAlert(alertId); setView('triage')
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-sd-ink">
            <Crosshair className="h-5 w-5 text-sd-cobalt-dim-2 dark:text-sd-cobalt-mid" /> Threat Hunt
            <span className="rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sd-cobalt-dim-3 dark:text-sd-cobalt-fixed-text">TaHiTI</span>
          </h1>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-sd-sec-mid">
            Hunt what no rule caught: pick a targeted hypothesis, <strong className="text-sd-sec-strong">run its queries</strong> against the live estate ({wire.poolSize} alerts), pivot on entities, triage every lead, and close with a documented outcome — the loop that separates Tier 3 from Tier 2.
          </p>
        </div>
      </header>

      {status ? (
        <div
          role={status.ok ? 'status' : 'alert'}
          className={cn('flex items-start justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs',
            status.ok
              ? 'border-sd-mint/30 bg-sd-mint/10 text-sd-mint-deep dark:border-sd-mint/25 dark:bg-sd-mint/10 dark:text-sd-mint-text'
              : 'border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft')}
        >
          <span className="flex min-w-0 items-start gap-2">
            {status.ok ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
            <span>{status.text}</span>
          </span>
          <button aria-label="Dismiss status message" onClick={() => setStatus(null)} className="shrink-0 opacity-70 transition-opacity hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* one-shot banner: seeded from the IOA rule pack */}
      {seeded ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sd-cobalt/30 bg-sd-cobalt/10 px-3.5 py-2.5 text-xs text-sd-cobalt-ink dark:text-sd-cobalt-text">
          <Crosshair className="h-4 w-4 shrink-0" />
          <span className="font-bold">Hunt seeded from IOA rule:</span>
          <span className="min-w-0 flex-1 text-sd-cobalt-ink/90 dark:text-sd-cobalt-text/85">
            {seeded.fromRule}{active
              ? ' — close the active hunt first; the matching hypothesis stays highlighted in the catalog below.'
              : ' — the matching hypothesis is highlighted below. Rules sequence what they know; hunting finds what no rule catches yet.'}
          </span>
          <button aria-label="Dismiss seed note" className="shrink-0 text-sd-cobalt-dim-2/70 transition-colors hover:text-sd-cobalt-ink dark:text-sd-cobalt-fixed-text/60 dark:hover:text-sd-cobalt-text" onClick={() => setSeeded(null)}><X className="h-3.5 w-3.5" /></button>
        </div>
      ) : null}

      {/* ---------------- active hunt ---------------- */}
      {active ? (
        <div className="space-y-4 rounded-xl border border-sd-cobalt/30 bg-sd-surface/50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FlaskConical className="h-5 w-5 text-sd-cobalt-dim-2 dark:text-sd-cobalt-mid" />
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-sd-cobalt-dim-3 dark:text-sd-cobalt-fixed-text">hunt {active.id} · in progress</div>
                <h2 className="text-sm font-bold text-sd-ink">{active.title}</h2>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {TAHITI_STEPS.map((s, i) => (
                <span key={s} className={cn(
                  'rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider',
                  stepDone[i] ? 'bg-sd-cobalt/20 text-sd-cobalt-dim-3 ring-1 ring-sd-cobalt/50 dark:text-sd-cobalt-text' : 'bg-sd-line/60 text-sd-sec-mid',
                )}>{stepDone[i] ? '✓ ' : ''}{s}</span>
              ))}
            </div>
          </div>

          {aiCustomSeed ? (
            <div className="rounded-lg border border-sd-cobalt/35 bg-sd-cobalt/[0.06] px-3.5 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Lightbulb className="h-3.5 w-3.5 shrink-0 text-sd-cobalt-text" />
                <span className="font-bold text-sd-ink">AI Hypothesis Seed:</span>
                <span className="text-sd-sec-strong">{aiCustomSeed.title}</span>
                {aiCustomSeed.attackId ? <span className="rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-1.5 py-px font-mono text-[9px] font-bold text-sd-cobalt-fixed-text">{aiCustomSeed.attackId}</span> : null}
                <button aria-label="Dismiss AI hypothesis seed" onClick={() => setAiCustomSeed(null)} className="ml-auto text-sd-sec-mid hover:text-sd-ink">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-sd-sec">{aiCustomSeed.statement}</p>
              {aiCustomSeed.queryPlan.length ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {aiCustomSeed.queryPlan.map((qp, qi) => (
                    <button
                      key={qi}
                      onClick={() => setSplSeed(qp)}
                      className="rounded border border-sd-cobalt/30 bg-sd-surface px-1.5 py-0.5 font-mono text-[9px] text-sd-cobalt-fixed-text transition-colors hover:bg-sd-cobalt/15"
                      title="Load this query into the Live Query Runner"
                    >
                      Load Q{qi + 1}: {qp.slice(0, 42)}{qp.length > 42 ? '…' : ''}
                    </button>
                  ))}
                </div>
              ) : null}
              {aiCustomSeed.baseline ? <p className="mt-1 text-[10px] italic text-sd-sevhigh-text/80">baseline: {aiCustomSeed.baseline}</p> : null}
            </div>
          ) : null}

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_330px]">
            {/* ============ column 1: candidates with drill-in ============ */}
            <div className="min-w-0">
              <div className="mb-2 flex items-center justify-between">
                <h3 data-soc-guide="hunt.findings" className="text-xs font-bold uppercase tracking-wider text-sd-sec">Candidates from the live pool ({active.candidates.length})</h3>
                <span className="text-[10px] text-sd-sec">{active.findings.length} triaged</span>
              </div>
              {active.candidates.length === 0 ? (
                <div className="rounded-lg border border-sd-line bg-sd-base/40 p-6 text-center text-xs text-sd-sec dark:border-sd-line dark:text-sd-sec-mid">
                  No live-pool activity matches this hypothesis right now — that is a legitimate hunt result. Close the hunt as <span className="text-sd-mint-text">benign proven</span> and record the baseline you checked.
                </div>
              ) : (
                <div className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
                  {active.candidates.map((c: HuntCandidate) => {
                    const f = active.findings.find((x) => x.alertId === c.alertId)
                    const isOpen = expanded === c.alertId
                    const inPool = inServerPool(c.alertId)
                    return (
                      <div key={c.alertId} id={`cand-${c.alertId}`} className={cn(
                        'rounded-lg border bg-sd-base/40 p-3 transition-colors',
                        f?.call === 'suspicious' ? 'border-sd-sevcrit-btn/40' : f?.call === 'benign' ? 'border-sd-mint/30' : f?.call === 'uncertain' ? 'border-sd-sevhigh-btn/30' : 'border-sd-line',
                      )}>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className="min-w-0 truncate text-[13px] font-semibold text-sd-ink-2">{c.title}</span>
                              {c.similar ? <span className="shrink-0 rounded bg-sd-line/80 px-1 py-0.5 font-mono text-[9px] text-sd-sec-mid" title={`${c.similar} more matching alert(s) in the pool`}>×{c.similar + 1} similar</span> : null}
                              {!inPool ? <span className="shrink-0 rounded bg-sd-sevhigh-btn/15 px-1 py-0.5 font-mono text-[9px] font-bold uppercase text-sd-sevhigh-text dark:text-sd-sevhigh" title="This alert rolled off the live pool — its evidence snapshot is cached on the candidate. Inspect + pivot still work.">aged out · cached</span> : null}
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] text-sd-sec-mid">
                              {c.alertId} · {c.source} · {c.type}{c.attackId ? ` · ATT&CK ${c.attackId}` : ''} · {new Date(c.createdAt).toLocaleTimeString([], { hour12: false })}
                            </div>
                            <div className="mt-1 text-[11px] italic text-sd-cobalt-dim-3/80 dark:text-sd-cobalt-fixed-text/80">match: {c.reason}</div>
                            {f?.note ? <div className="mt-1 text-[11px] text-sd-sec">note: {f.note}</div> : null}
                          </div>
                          <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase', c.severity === 'Critical' ? 'border-sd-sevcrit-btn/50 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft' : c.severity === 'High' ? 'border-sd-orange-btn/50 text-sd-orange-ink' : 'border-sd-line-soft text-sd-sec dark:border-sd-line-soft dark:text-sd-sec')}>{c.severity}</span>
                        </div>

                        {/* entity chips + inspect toggle */}
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {c.hostname ? (
                            looksLikeDomain(c.hostname) ? (
                              <button
                                onClick={() => pivotToIntel(c.hostname!)}
                                className="inline-flex items-center gap-1 rounded bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] text-sd-cobalt-btn-deep transition-colors hover:bg-sd-cobalt/20 dark:text-sd-cobalt-text"
                                title="Enrich domain in Threat Intel"
                              >
                                <Globe className="h-2.5 w-2.5" /> {c.hostname}
                              </button>
                            ) : (
                              <span className="rounded bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] text-sd-cobalt-btn-deep dark:text-sd-cobalt-text" title="host">🖥 {c.hostname}</span>
                            )
                          ) : null}
                          {c.username ? <span className="rounded bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] text-sd-cobalt-dim dark:text-sd-cobalt-fixed-text" title="user">👤 {c.username}</span> : null}
                          {c.srcIP ? (
                            <button
                              onClick={() => pivotToIntel(c.srcIP!)}
                              className="inline-flex items-center gap-1 rounded border border-sd-sevhigh-btn/35 bg-sd-sevhigh-btn/10 px-1.5 py-0.5 font-mono text-[9px] text-sd-sevhigh-text transition-colors hover:bg-sd-sevhigh-btn/20 dark:text-sd-sevhigh"
                              title="Enrich source IP in Threat Intel"
                            >
                              <Globe className="h-2.5 w-2.5" /> {c.srcIP}
                            </button>
                          ) : null}
                          <button
                            className="ml-auto inline-flex items-center gap-1 rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-sd-sec transition-colors hover:border-sd-line-soft dark:text-sd-sec dark:hover:border-sd-sec-mid"
                            onClick={() => setExpanded(isOpen ? null : c.alertId)}
                          >
                            {isOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />} inspect
                          </button>
                        </div>

                        {isOpen ? (
                          <div className="mt-2 space-y-2 rounded-md border border-sd-line bg-sd-surface/60 p-2.5 dark:border-sd-line">
                            {c.rawLog ? <pre className="max-h-24 overflow-y-auto whitespace-pre-wrap break-all font-mono text-[9.5px] leading-relaxed text-sd-sec">{c.rawLog}</pre> : null}
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[9px] uppercase tracking-wider text-sd-sec-mid">pivot:</span>
                              {(['host', 'user', 'ip', 'domain'] as HuntEntityKind[]).map((k) => (
                                <button key={k} disabled={busy}
                                  className="rounded border border-sd-cobalt/40 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-sd-cobalt-btn-deep transition-colors hover:bg-sd-cobalt/15 disabled:opacity-40 dark:text-sd-cobalt-text"
                                  title={`Find every pool alert sharing this candidate's ${ENTITY_LABEL[k]}`}
                                  onClick={() => void doPivot(c.alertId, k)}>
                                  {ENTITY_LABEL[k]}
                                </button>
                              ))}
                              {c.srcIP ? (
                                <button
                                  className="inline-flex items-center gap-1 rounded border border-sd-sevhigh-btn/40 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-sd-sevhigh-text transition-colors hover:bg-sd-sevhigh-btn/15 dark:text-sd-sevhigh"
                                  title={`Look up ${c.srcIP} in Threat Intel`}
                                  onClick={() => pivotToIntel(c.srcIP!)}
                                >
                                  <Globe className="h-2.5 w-2.5" /> Intel
                                </button>
                              ) : null}
                              <button className="ml-auto inline-flex items-center gap-1 rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-bold uppercase text-sd-sec transition-colors hover:bg-sd-sec-mid/10 dark:border-sd-line-soft dark:text-sd-sec-strong" onClick={() => openInTriage(c.alertId)}>
                                <ExternalLink className="h-3 w-3" /> open in alert triage
                              </button>
                            </div>
                          </div>
                        ) : null}

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          {(Object.keys(CALL_META) as Array<keyof typeof CALL_META>).map((call) => {
                            const M = CALL_META[call]
                            const chosen = f?.call === call
                            return (
                              <button
                                key={call}
                                disabled={busy}
                                title={`Record this candidate as ${call}${chosen ? ' (recorded — click to add a note)' : ''}`}
                                onClick={() => {
                                  // v25: one click records the call immediately (note optional) —
                                  // the note box opens after so the call is never silently swallowed.
                                  void act({ type: 'finding', huntId: active.id, alertId: c.alertId, call, note: f?.note ?? '' })
                                  setNoteFor(noteFor === c.alertId ? null : c.alertId)
                                  setNoteText(f?.note ?? '')
                                }}
                                className={cn('inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition-colors disabled:opacity-50', M.tone, chosen && 'opacity-100 ring-1 ring-current')}
                              >
                                <M.icon className="h-3 w-3" /> {call}{chosen ? ' ✓' : ''}
                              </button>
                            )
                          })}
                          {f ? <span className="ml-auto font-mono text-[9px] uppercase text-sd-sec">triaged {new Date(f.at).toLocaleTimeString([], { hour12: false })}</span> : null}
                        </div>
                        {noteFor === c.alertId ? (
                          <div className="mt-2 flex gap-1.5">
                            <input
                              value={noteText}
                              onChange={(e) => setNoteText(e.target.value)}
                              placeholder="Why this call? (hunt note — goes in the report)"
                              className="flex-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-1.5 text-[11px] text-sd-ink-2 placeholder:text-sd-sec-mid focus:border-sd-cobalt/50 focus:outline-none dark:border-sd-line-soft"
                            />
                            <Button size="sm" variant="outline" className="h-7 px-2 text-[10px]" disabled={busy}
                              onClick={() => { void act({ type: 'finding', huntId: active.id, alertId: c.alertId, call: f?.call ?? 'suspicious', note: noteText }).then((r) => { if (r?.ok) setNoteFor(null) }) }}>
                              Save note
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* ============ column 2: investigation workbench ============ */}
            <div className="min-w-0 space-y-3">
              {/* query workbench */}
              <div className="rounded-lg border border-sd-line bg-sd-base/40 p-3.5 dark:border-sd-line">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sd-sec"><TerminalSquare className="h-3.5 w-3.5" /> Query workbench</h3>
                  <span className="font-mono text-[9px] uppercase text-sd-sec">{active.queriesRun.length}/{hyp?.queryPlan.length ?? 0} steps run</span>
                </div>
                <div className="space-y-2">
                  {(hyp?.queryPlan ?? []).map((q, i) => {
                    const res = queryResults[i]
                    const run = active.queriesRun.includes(i)
                    return (
                      <div key={i} className={cn('rounded-md border p-2', run ? 'border-sd-cobalt/30 bg-sd-cobalt/5' : 'border-sd-line')}>
                        <div className="flex items-start justify-between gap-2">
                          <pre className="min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[9.5px] leading-relaxed text-sd-sec-mid dark:text-sd-cobalt-pale/70">{q}</pre>
                          <button
                            disabled={busy}
                            onClick={() => void runQuery(i)}
                            className={cn('shrink-0 rounded border px-2 py-1 text-[9px] font-bold uppercase tracking-wide transition-colors disabled:opacity-50',
                              run ? 'border-sd-cobalt/50 text-sd-cobalt-btn-deep dark:text-sd-cobalt-text' : 'border-sd-line-soft text-sd-sec hover:border-sd-cobalt/60 hover:text-sd-cobalt-btn-deep dark:border-sd-line-soft dark:text-sd-sec-strong dark:hover:text-sd-cobalt-text')}
                          >
                            {run ? 're-run' : 'run'}
                          </button>
                        </div>
                        {res ? (
                          <div className="mt-1.5 space-y-1">
                            <div className="font-mono text-[9px] uppercase tracking-wider text-sd-sec-mid">result · scanned {res.scanned} pool alerts · {res.matched} matched this hypothesis</div>
                            {(() => { const mx = Math.max(...res.rows.map((x) => x.count), 1); return res.rows.map((row) => (
                              <div key={row.label} className="relative overflow-hidden rounded bg-sd-surface/70 px-2 py-1">
                                <span aria-hidden className="absolute inset-y-0 left-0 bg-sd-cobalt/10 dark:bg-sd-cobalt-deep/10" style={{ width: `${(row.count / mx) * 100}%` }} />
                                <span className="relative flex items-center gap-2">
                                  <span className="w-8 shrink-0 text-right font-mono text-[10px] font-bold text-sd-sec-strong">{row.count}</span>
                                  <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-sd-sec" title={row.label}>{row.label}</span>
                                  {row.note ? (
                                    <span className={cn('shrink-0 rounded px-1 py-0.5 font-mono text-[8px] font-bold uppercase',
                                      row.note.startsWith('hunt') ? 'bg-sd-cobalt/15 text-sd-cobalt-dim-3 dark:text-sd-cobalt-fixed-text' : 'bg-sd-line-soft/30 text-sd-sec-mid')}>
                                      {row.note.startsWith('hunt') ? 'match' : 'baseline'}
                                    </span>
                                  ) : null}
                                </span>
                              </div>
                            )) })()}
                          </div>
                        ) : run ? (
                          <div className="mt-1.5 text-[10px] italic text-sd-sec-mid">Executed earlier this session — re-run to see live rows.</div>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* v22: hunter's own queries — the custom query console */}
              <div className="rounded-lg border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <h3 data-soc-guide="hunt.query" className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sd-cobalt-btn-deep dark:text-sd-cobalt-text"><TerminalSquare className="h-3.5 w-3.5" /> Write your own query</h3>
                  <span className="font-mono text-[9px] uppercase text-sd-sec-mid">{active.customQueries ?? 0} run</span>
                </div>
                <div className="flex gap-1.5">
                  <input
                    value={customQ}
                    onChange={(e) => setCustomQ(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') void runCustomQuery() }}
                    placeholder='type:c2-beacon host:WEB-01 sev:high,critical beacon'
                    className="flex-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-1.5 font-mono text-[10.5px] text-sd-ink-2 placeholder:text-sd-sec-dim focus:border-sd-cobalt/60 focus:outline-none dark:border-sd-line-soft"
                  />
                  <Button size="sm" className="h-7 bg-sd-cobalt-btn px-2.5 text-[10px] font-bold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep" disabled={busy || customQ.trim().length < 3} onClick={() => void runCustomQuery()}>
                    Execute
                  </Button>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {['type:c2-beacon', 'sev:critical', 'host:WEB-01', 'attack:T1059', 'domain:', 'user:'].map((ex) => (
                    <button key={ex} className="rounded border border-sd-line bg-sd-surface/60 px-1.5 py-0.5 font-mono text-[8.5px] text-sd-sec-mid transition-colors hover:border-sd-cobalt/50 hover:text-sd-cobalt-btn-deep dark:hover:text-sd-cobalt-text"
                      onClick={() => setCustomQ((cur) => (cur.includes(ex.slice(0, -1)) ? cur : `${cur ? `${cur} ` : ''}${ex}`))}>
                      {ex}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[9px] leading-relaxed text-sd-sec-dim">
                  Fielded tokens (type · host · user · ip · domain · sev · attack · chain · source, comma = OR) + free text, AND-combined. Hits that also match the hypothesis are labelled match; everything else is your baseline.
                </p>
                {customRes ? (
                  <div className="mt-2 space-y-1.5">
                    <div className="font-mono text-[9px] uppercase tracking-wider text-sd-sec-mid">“{customRes.q}” · {customRes.matched}/{customRes.scanned} alerts · aggregated by {customRes.dim}</div>
                    {(() => { const mx = Math.max(...customRes.rows.map((x) => x.count), 1); return customRes.rows.map((row) => (
                      <div key={row.label} className="relative overflow-hidden rounded bg-sd-surface/70 px-2 py-1">
                        <span aria-hidden className="absolute inset-y-0 left-0 bg-sd-cobalt/10" style={{ width: `${(row.count / mx) * 100}%` }} />
                        <span className="relative flex items-center gap-2">
                          <span className="w-8 shrink-0 text-right font-mono text-[10px] font-bold text-sd-sec-strong">{row.count}</span>
                          <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-sd-sec" title={row.label}>{row.label}</span>
                          <span className={cn('shrink-0 rounded px-1 py-0.5 font-mono text-[8px] font-bold uppercase', (row.note ?? '').startsWith('hunt') ? 'bg-sd-cobalt/15 text-sd-cobalt-dim-3 dark:text-sd-cobalt-fixed-text' : 'bg-sd-line-soft/30 text-sd-sec-mid')}>
                            {(row.note ?? '').startsWith('hunt') ? 'match' : 'baseline'}
                          </span>
                        </span>
                      </div>
                    )) })()}
                    {customRes.candidates.length ? (
                      <div className="space-y-1 pt-0.5">
                        <div className="font-mono text-[9px] uppercase tracking-wider text-sd-sec-mid">top hits — triage inline (S/B/U)</div>
                        {customRes.candidates.slice(0, 6).map((c) => (
                          <div key={c.alertId} className="flex items-center gap-2 rounded border border-sd-line bg-sd-base/50 px-2 py-1">
                            <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', c.severity === 'Critical' ? 'bg-sd-sevcrit' : c.severity === 'High' ? 'bg-sd-orange-btn' : c.severity === 'Medium' ? 'bg-sd-sevhigh' : 'bg-sd-sec-mid')} />
                            <span className="min-w-0 flex-1 truncate text-[10px] text-sd-sec-strong" title={`${c.alertId} — ${c.reason}`}>{c.title}</span>
                            <span className="shrink-0 font-mono text-[8px] text-sd-sec-dim">{new Date(c.createdAt).toLocaleTimeString([], { hour12: false })}</span>
                            {(['suspicious', 'benign', 'uncertain'] as const).map((call) => (
                              <button key={call} disabled={busy} title={`Triage as ${call}`}
                                className={cn('rounded border px-1 py-0.5 text-[8px] font-bold uppercase disabled:opacity-50', CALL_META[call].tone)}
                                onClick={() => void act({ type: 'finding', huntId: active.id, alertId: c.alertId, call, note: `custom query “${customRes.q}”` })}>
                                {call[0].toUpperCase()}
                              </button>
                            ))}
                            <button className="shrink-0 rounded border border-sd-line-soft px-1 py-0.5 text-[8px] font-bold uppercase text-sd-sec" title="Open in Alert Triage" onClick={() => openInTriage(c.alertId)}>
                              <ExternalLink className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[10px] italic text-sd-sec-mid">Zero hits is a finding too — you just proved a negative for this scope. Log it in the journal.</p>
                    )}
                  </div>
                ) : null}
              </div>

              {/* Live Query Runner & Dialect Switcher (SPL / KQL / ES|QL) */}
              <SiemQueryRunner
                alerts={alerts}
                initialQuery={splSeed}
                onOpenAlert={openInTriage}
                onPivotIntel={pivotToIntel}
              />

              {/* v22: timeline rebuild — the hunt's chronology, candidates + calls merged */}
              <div className="rounded-lg border border-sd-line bg-sd-base/40 p-3.5 dark:border-sd-line">
                <button className="mb-2 flex w-full items-center justify-between" onClick={() => setShowTimeline((v) => !v)}>
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sd-sec"><CalendarClock className="h-3.5 w-3.5" /> Timeline rebuild ({active.candidates.length})</h3>
                  {showTimeline ? <ChevronUp className="h-3.5 w-3.5 text-sd-sec-dim" /> : <ChevronDown className="h-3.5 w-3.5 text-sd-sec-dim" />}
                </button>
                {showTimeline ? (
                  active.candidates.length === 0 ? (
                    <p className="text-[10px] italic text-sd-sec-mid">No candidates — nothing to reconstruct yet.</p>
                  ) : (
                    <div className="max-h-52 space-y-0 overflow-y-auto pl-1.5 pr-1">
                      {[...active.candidates]
                        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
                        .map((c, i, arr) => {
                          const f = active.findings.find((x) => x.alertId === c.alertId)
                          return (
                            <div key={c.alertId} className={cn('relative flex gap-2 pb-1.5 pl-3', i === arr.length - 1 ? 'border-l border-transparent' : 'border-l border-sd-line')}>
                              <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full ring-2 ring-sd-base" style={{ background: c.severity === 'Critical' ? '#F87171' : c.severity === 'High' ? '#FB923C' : c.severity === 'Medium' ? '#FBBF24' : '#7E93A8' }} />
                              <div className="min-w-0 flex-1">
                                <button className="block w-full truncate text-left text-[10px] text-sd-sec-strong hover:text-sd-cobalt-text" title={`${c.alertId} · ${c.type} — jump to candidate`}
                                  onClick={() => { setExpanded(c.alertId); document.getElementById(`cand-${c.alertId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }}>
                                  {c.title}
                                </button>
                                <span className="font-mono text-[8.5px] text-sd-sec-dim">{formatTimelineTs(c.createdAt)} · {c.hostname ?? c.username ?? c.source}{c.attackId ? ` · ${c.attackId}` : ''}</span>
                              </div>
                              {f ? <span className={cn('shrink-0 self-center rounded px-1 py-0.5 text-[7.5px] font-bold uppercase', f.call === 'suspicious' ? 'bg-sd-sevcrit-btn/15 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft' : f.call === 'benign' ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-sevhigh-btn/15 text-sd-sevhigh-btn dark:text-sd-sevhigh')}>{f.call.slice(0, 4)}</span> : null}
                            </div>
                          )
                        })}
                    </div>
                  )
                ) : null}
                <p className="mt-1 text-[9px] leading-relaxed text-sd-sec-dim">Chronological rebuild — the deliverable an IR team actually reads. Click an event to jump to its evidence; S/B/U chips show triage state.</p>
              </div>
              {pivot ? (
                <div className="rounded-lg border border-sd-cobalt/30 bg-sd-cobalt/5 p-3.5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sd-cobalt-btn-deep dark:text-sd-cobalt-text"><Network className="h-3.5 w-3.5" /> Pivot: {pivot.kind} {pivot.value}</h3>
                    <div className="flex items-center gap-1.5">
                      {(pivot.kind === 'ip' || pivot.kind === 'domain') && pivot.value ? (
                        <button
                          onClick={() => pivotToIntel(pivot.value)}
                          className="inline-flex items-center gap-1 rounded border border-sd-sevhigh-btn/40 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-sd-sevhigh-text hover:bg-sd-sevhigh-btn/15 dark:text-sd-sevhigh"
                          title={`Enrich ${pivot.value} in Threat Intel`}
                        >
                          <Globe className="h-2.5 w-2.5" /> Intel
                        </button>
                      ) : null}
                      <button aria-label="Clear pivot results" className="text-sd-sec-mid hover:text-sd-sec dark:hover:text-sd-sec-strong" onClick={() => setPivot(null)}><X className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                  {pivot.matches.length === 0 ? (
                    <p className="text-[11px] italic text-sd-sec">No other pool alerts share this {ENTITY_LABEL[pivot.kind]} — the activity is isolated to one asset. Record that in the journal or the report.</p>
                  ) : (
                    <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                      {pivot.matches.map((m) => {
                        const f = active.findings.find((x) => x.alertId === m.alertId)
                        return (
                          <div key={m.alertId} className="rounded border border-sd-line bg-sd-base/50 px-2.5 py-1.5 dark:border-sd-line">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate text-[11px] font-semibold text-sd-ink-2">{m.title}</div>
                                <div className="truncate font-mono text-[9px] text-sd-sec-mid">{m.alertId} · {m.source} · {m.type}{m.attackId ? ` · ${m.attackId}` : ''}</div>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                {(['suspicious', 'benign', 'uncertain'] as const).map((call) => (
                                  <button key={call} disabled={busy}
                                    title={`Triage this pivot hit as ${call}`}
                                    className={cn('rounded border px-1.5 py-0.5 text-[8px] font-bold uppercase disabled:opacity-50', CALL_META[call].tone, f?.call === call && 'ring-1 ring-current')}
                                    onClick={() => void act({ type: 'finding', huntId: active.id, alertId: m.alertId, call, note: `pivot ${pivot.kind}:${pivot.value}` })}>
                                    {call[0].toUpperCase()}
                                  </button>
                                ))}
                                <button className="rounded border border-sd-line-soft px-1 py-0.5 text-[8px] font-bold uppercase text-sd-sec dark:border-sd-line-soft dark:text-sd-sec" title="Open in Alert Triage" onClick={() => openInTriage(m.alertId)}>
                                  <ExternalLink className="h-2.5 w-2.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                  <p className="mt-1.5 text-[10px] leading-relaxed text-sd-cobalt-deep/80 dark:text-sd-cobalt-pale/70">Pivot hits can be triaged inline (S/B/U) — a hit the matcher never surfaced is exactly what hunting exists to find.</p>
                </div>
              ) : null}

              {/* hunt journal */}
              <div className="rounded-lg border border-sd-line bg-sd-base/40 p-3.5 dark:border-sd-line">
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sd-sec"><NotebookPen className="h-3.5 w-3.5" /> Hunt journal ({active.steps.length})</h3>
                <div className="mb-2 flex gap-1.5">
                  <input
                    value={journalDraft}
                    onChange={(e) => setJournalDraft(e.target.value)}
                    placeholder="Record a hunt observation…"
                    className="flex-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-1.5 text-[11px] text-sd-ink-2 placeholder:text-sd-sec-mid focus:border-sd-cobalt/50 focus:outline-none dark:border-sd-line-soft"
                  />
                  <Button size="sm" variant="outline" className="h-7 px-2 text-[10px]" disabled={busy || !journalDraft.trim()}
                    onClick={() => { void act({ type: 'note', huntId: active.id, text: journalDraft }).then((r) => { if (r?.ok) setJournalDraft('') }) }}>
                    Log
                  </Button>
                </div>
                <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                  {[...active.steps].reverse().map((st, i) => (
                    <div key={i} className="flex items-start gap-1.5 font-mono text-[9.5px] leading-relaxed text-sd-sec">
                      {st.kind === 'query' ? <TerminalSquare className="mt-0.5 h-3 w-3 shrink-0 text-sd-cobalt-btn dark:text-sd-cobalt-deep" />
                        : st.kind === 'pivot' ? <Network className="mt-0.5 h-3 w-3 shrink-0 text-sd-cobalt-btn-deep dark:text-sd-cobalt-mid" />
                        : st.kind === 'triage' ? <ListChecks className="mt-0.5 h-3 w-3 shrink-0 text-sd-mint" />
                        : <NotebookPen className="mt-0.5 h-3 w-3 shrink-0 text-sd-sec-mid" />}
                      <span className="shrink-0 text-sd-sec-mid">{new Date(st.at).toLocaleTimeString([], { hour12: false })}</span>
                      <span className="min-w-0 flex-1">{st.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* ============ column 3: hypothesis + close panel ============ */}
            <div className="space-y-3">
              <div className="rounded-lg border border-sd-line bg-sd-base/40 p-3.5 dark:border-sd-line">
                <div data-soc-guide="hunt.hypothesis" className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-mid">hypothesis under test</div>
                <p className="mt-1.5 text-[12px] leading-relaxed text-sd-sec-strong">{hyp?.statement}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {hyp?.dataSources.map((d) => (
                    <span key={d} className="rounded bg-sd-line/70 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">{d}</span>
                  ))}
                </div>
                {hyp ? (
                  <p className="mt-2 rounded border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/5 px-2 py-1.5 text-[10px] leading-relaxed text-sd-sevhigh dark:text-sd-sevhigh-text/90"><span className="font-bold uppercase">benign baseline:</span> {hyp.baseline}</p>
                ) : null}
              </div>

              {/* v22: PEAK discipline — alternative explanations must be weighed */}
              <div className="rounded-lg border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-3.5">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sd-cobalt-dim dark:text-sd-cobalt-fixed-text"><Lightbulb className="h-3.5 w-3.5" /> Competing explanations</h3>
                <p className="mb-2 mt-1 text-[9.5px] leading-relaxed text-sd-sec-dim">
                  PEAK: a conclusion is defensible only when rival hypotheses are ruled out (or in). Record which alternatives you weighed — each consideration strengthens the report.
                </p>
                <div className="space-y-1.5">
                  {wire.hypotheses
                    .filter((h) => h.id !== active.hypothesisId)
                    .map((h) => ({ h, score: (h.kind === hyp?.kind ? 2 : 0) + h.dataSources.filter((d) => hyp?.dataSources.includes(d)).length + (h.attackId && hyp?.attackId && h.attackId.split('.')[0] === hyp.attackId.split('.')[0] ? 3 : 0) }))
                    .sort((a, b) => b.score - a.score)
                    .slice(0, 3)
                    .map(({ h }) => {
                      const weighed = active.alternativesConsidered?.includes(h.id) ?? false
                      return (
                        <button key={h.id} disabled={busy} onClick={() => void considerAlt(h.id)}
                          className={cn('flex w-full items-start gap-1.5 rounded border px-2 py-1.5 text-left transition-colors disabled:opacity-50',
                            weighed ? 'border-sd-cobalt/50 bg-sd-cobalt/10' : 'border-sd-line bg-sd-surface/60 hover:border-sd-cobalt-deep/40')}>
                          {weighed ? <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-sd-cobalt-mid" /> : <HelpCircle className="mt-0.5 h-3 w-3 shrink-0 text-sd-sec-dim" />}
                          <span className="min-w-0 flex-1">
                            <span className={cn('block truncate text-[10px] font-semibold', weighed ? 'text-sd-cobalt-text' : 'text-sd-sec')}>{h.title}</span>
                            <span className="font-mono text-[8px] text-sd-sec-dim">{h.attackId ?? h.kind} · {weighed ? 'weighed — noted in journal' : 'click to record consideration'}</span>
                          </span>
                        </button>
                      )
                    })}
                </div>
              </div>

              <div className="rounded-lg border border-sd-line bg-sd-base/40 p-3.5 dark:border-sd-line">
                <div className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-mid">close the hunt — the PEAK outcome loop</div>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {([['tp', 'TP found'], ['gap', 'Gap found'], ['bp', 'Benign proven']] as const).map(([v, label]) => (
                    <button key={v} onClick={() => setOutcome(v)}
                      className={cn('rounded border px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide transition-colors',
                        outcome === v ? OUTCOME_META[v].tone + ' ring-1 ring-current' : 'border-sd-line-soft text-sd-sec hover:border-sd-line-soft dark:text-sd-sec')}>
                      {label}
                    </button>
                  ))}
                </div>

                {/* live readiness checklist — the report must be earned */}
                <div className="mt-2 space-y-1 rounded-md border border-sd-line px-2 py-1.5 dark:border-sd-line">
                  {closeChecks.map((c) => (
                    <div key={c.label} className={cn('flex items-center gap-1.5 text-[10px]', c.ok ? 'text-sd-mint-text' : 'text-sd-sec-mid')}>
                      {c.ok ? <CheckCircle2 className="h-3 w-3 shrink-0" /> : <HelpCircle className="h-3 w-3 shrink-0" />} {c.label}
                    </div>
                  ))}
                </div>

                <textarea
                  value={conclusion}
                  onChange={(e) => setConclusion(e.target.value)}
                  rows={4}
                  placeholder="Hunt report conclusion: what the hunt found, what it ruled out (baseline checked), and any detection gap to hand to engineering…"
                  className="mt-2 w-full rounded border border-sd-line-soft bg-sd-surface px-2.5 py-2 text-[11px] leading-relaxed text-sd-ink-2 placeholder:text-sd-sec-mid focus:border-sd-cobalt/50 focus:outline-none dark:border-sd-line-soft"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <Button variant="ghost" size="sm" className="gap-1 text-[10px] text-sd-sec-mid" disabled={busy} title="Download this hunt as a Markdown report (works on the active hunt too)"
                    onClick={() => downloadHuntReport(active)}>
                    <Download className="h-3 w-3" /> Export
                  </Button>
                  <Button variant="ghost" size="sm" className="text-[10px] text-sd-sec-mid" disabled={busy}
                    onClick={() => void act({ type: 'abandon', huntId: active.id }).then((r) => {
                      if (r?.ok) { setConclusion(''); setQueryResults({}); setPivot(null); setCustomRes(null); setJournalDraft(''); setCustomQ(''); setAiCustomSeed(null); setSplSeed(undefined) }
                    })}>
                    <Ban className="mr-1 h-3 w-3" /> Abandon
                  </Button>
                  <Button
                    size="sm"
                    className="bg-sd-cobalt-btn text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep"
                    disabled={busy || !canClose}
                    title={!canClose ? `Complete all readiness checks: ${closeChecks.filter((c) => !c.ok).map((c) => c.label).join(' · ')}` : 'Close hunt & file report'}
                    onClick={() => void act({ type: 'close', huntId: active.id, conclusion, outcome }).then((r) => {
                      if (r?.ok) { setConclusion(''); setQueryResults({}); setPivot(null); setCustomRes(null); setJournalDraft(''); setCustomQ(''); setAiCustomSeed(null); setSplSeed(undefined) }
                    })}
                  >
                    Close hunt & file report
                  </Button>
                </div>
                {outcome === 'gap' ? (
                  <div className="mt-2 rounded-md border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/5 px-2.5 py-2">
                    <div className="text-[10px] leading-relaxed text-sd-sevhigh dark:text-sd-sevhigh-text/90">
                      <span className="font-bold uppercase tracking-wider">the loop:</span> a documented gap becomes tomorrow&apos;s detection — hand it to the IOA rule pack
                      {hyp?.attackId ? <> and check which rules already cover <span className="font-mono">{hyp.attackId}</span></> : null}, or draft a starter Sigma rule.
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Button size="sm" variant="outline" className="h-6 border-sd-sevhigh-btn/50 px-2 text-[10px] text-sd-sevhigh-text hover:bg-sd-sevhigh-btn/15 dark:text-sd-sevhigh" disabled={busy}
                        onClick={() => {
                          setIoaFocus({ hypothesisId: active.hypothesisId, technique: hyp?.attackId ?? '', fromHunt: active.id, huntTitle: active.title })
                          setView('detections')
                        }}>
                        Hand gap to detection engineering →
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 gap-1 border-sd-cobalt/40 px-2 text-[10px] text-sd-cobalt-fixed-text hover:bg-sd-cobalt/15"
                        disabled={busy}
                        onClick={() => draftSigmaAndOpen({
                          id: active.id,
                          title: active.title,
                          attackId: hyp?.attackId,
                          dataSources: hyp?.dataSources,
                          conclusion,
                          keywords: active.candidates.slice(0, 3).map((c) => c.type),
                        })}
                      >
                        <TerminalSquare className="h-2.5 w-2.5" /> Draft Sigma rule &amp; open →
                      </Button>
                    </div>
                  </div>
                ) : null}
                {outcome === 'tp' ? (
                  <div className="mt-2 rounded-md border border-sd-sevcrit-btn/25 bg-sd-sevcrit-btn/5 px-2.5 py-2">
                    <div className="text-[10px] leading-relaxed text-sd-sevcrit-ink dark:text-sd-sevcrit-soft/90">
                      <span className="font-bold uppercase tracking-wider">escalate:</span> suspicious findings become cases — take the strongest lead into the graded triage workspace.
                    </div>
                    {(() => {
                      const first = active.findings.find((f) => f.call === 'suspicious')
                      return first ? (
                        <Button size="sm" variant="outline" className="mt-1.5 h-6 border-sd-sevcrit-btn/50 px-2 text-[10px] text-sd-sevcrit-btn hover:bg-sd-sevcrit-btn/15 dark:text-sd-sevcrit-soft" disabled={busy}
                          onClick={() => openInTriage(first.alertId)}>
                          Escalate {first.alertId} to Alert Triage →
                        </Button>
                      ) : (
                        <p className="mt-1 text-[10px] italic text-sd-sec-mid">Mark at least one candidate suspicious to unlock escalation.</p>
                      )
                    })()}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ---------------- hypothesis catalog ---------------- */
        <div>
          <div className="mb-3 flex items-center gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-sd-sec">Targeted hypotheses</h2>
            <span className="rounded bg-sd-line/70 px-2 py-0.5 font-mono text-[9px] uppercase text-sd-sec-mid">pick one → hunt runs against the live pool</span>
            <span className="flex-1" />
            <AiButton
              busy={aiHyp.busy}
              label={aiHyp.data ? 'Hide AI hypotheses' : 'Generate AI hypotheses'}
              onClick={() => void (aiHyp.data ? aiHyp.clear() : aiHyp.run())}
              className="border-sd-cobalt/40 text-sd-cobalt-fixed-text hover:border-sd-cobalt-mid/70 hover:text-sd-cobalt-text"
            />
          </div>
          {/* v41: AI hunting hypotheses — tailored to what is actually in the pool */}
          {(aiHyp.data || aiHyp.busy || aiHyp.error) ? (
            <AiPanel
              title="AI hypothesis generator"
              className="mb-4 border-sd-cobalt/25 bg-sd-cobalt/[0.04]"
              busy={aiHyp.busy}
              error={aiHyp.error}
              onRetry={() => void aiHyp.run()}
              onClose={() => aiHyp.clear()}
              source={aiHyp.source}
              note="advisory — launch directly into the closest catalog hunt with this hypothesis seeded"
            >
              {aiHyp.data ? (
                <div className="grid gap-2.5 md:grid-cols-3">
                  {aiHyp.data.hypotheses.map((h, i) => (
                    <div key={i} className="flex flex-col rounded-lg border border-sd-line bg-sd-base/50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[9px] font-bold uppercase text-sd-cobalt-fixed-text">{h.attackId ?? `AI-${i + 1}`}</span>
                        {h.dataSources.slice(0, 2).map((d) => (
                          <span key={d} className="rounded bg-sd-line/70 px-1.5 py-0.5 font-mono text-[8.5px] text-sd-sec">{d}</span>
                        ))}
                      </div>
                      <h4 className="mt-1.5 text-[12.5px] font-bold leading-snug text-sd-ink">{h.title}</h4>
                      <p className="mt-1 flex-1 text-[11px] leading-relaxed text-sd-sec">{h.statement}</p>
                      {h.queryPlan.length ? (
                        <div className="mt-2 space-y-1 border-t border-sd-line pt-1.5">
                          {h.queryPlan.map((q, qi) => (
                            <p key={qi} className="font-mono text-[9.5px] leading-snug text-sd-cobalt-pale/80">{qi + 1}. {q}</p>
                          ))}
                        </div>
                      ) : null}
                      {h.baseline ? <p className="mt-1.5 text-[10px] italic text-sd-sevhigh-text/70">baseline: {h.baseline}</p> : null}
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void startFromAiHypothesis(h)}
                        className="mt-2.5 h-7 w-full gap-1 border-sd-cobalt/50 text-[10px] font-bold text-sd-cobalt-fixed-text hover:bg-sd-cobalt/15"
                      >
                        <Crosshair className="h-3 w-3" /> Start hunt from AI hypothesis
                      </Button>
                    </div>
                  ))}
                </div>
              ) : null}
            </AiPanel>
          ) : null}
          {(() => {
            // v24: hunt program coverage board — the cadence view a hunt lead runs:
            // which hypotheses are tested, what they proved, what is still untouched.
            const stats = wire.hypotheses.map((h) => ({ h, st: hypStats(h.id) }))
            const tested = stats.filter((x) => x.st.closed > 0).length
            const validated = stats.filter((x) => x.st.state === 'validated').length
            const baselined = stats.filter((x) => x.st.state === 'baselined').length
            const gaps = stats.filter((x) => x.st.state === 'gap-found').length
            return (
              <div className="mb-4 rounded-xl border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sd-cobalt-dim-3 dark:text-sd-cobalt-fixed-text"><Grid3X3 className="h-3.5 w-3.5" /> Hunt program coverage</h3>
                  <span className="font-mono text-[9.5px] uppercase tracking-wide text-sd-sec-mid">{tested}/{wire.hypotheses.length} tested · {validated} validated · {baselined} baselined · {gaps} gap-found</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {stats.map(({ h, st }) => {
                    const meta = HUNT_STATE_META[st.state]
                    return (
                      <button key={h.id} title={`${h.title} — ${meta.label}${st.closed ? ` (${st.closed} closed: ${st.tp} TP / ${st.bp} BP / ${st.gap} GAP)` : ''}`}
                        onClick={() => document.getElementById(`hyp-${h.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                        className={cn('rounded border px-2 py-1 text-left transition-colors hover:bg-sd-cobalt/10', meta.cls)}>
                        <span className="block font-mono text-[9px] font-bold">{h.attackId ?? h.id}</span>
                        <span className="block max-w-40 truncate text-[8.5px] opacity-80">{h.title}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="mt-2 text-[9.5px] leading-relaxed text-sd-sec-dim">A hypothesis is only retired when it is BASELINED (benign proven) or its GAP is in the detection backlog — VALIDATED means evil was found and the technique now needs a rule, not another hunt.</p>
              </div>
            )
          })()}
          {/* Exploratory Live Query Runner & Dialect Switcher (before starting a hunt) */}
          <div className="mb-4">
            <SiemQueryRunner
              alerts={alerts}
              initialQuery={splSeed}
              onOpenAlert={openInTriage}
              onPivotIntel={pivotToIntel}
              compact
            />
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {wire.hypotheses.map((h) => {
              const km = KIND_META[h.kind]
              return (
                <div key={h.id} id={`hyp-${h.id}`} className={cn('flex flex-col rounded-xl border bg-sd-surface/50 p-4 transition-colors hover:border-sd-cobalt/40 dark:bg-sd-surface/50', seeded?.hypothesisId === h.id ? 'border-sd-cobalt/60 ring-1 ring-sd-cobalt/40' : 'border-sd-line')}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wide', km.tone)}>{km.label}</span>
                    {h.attackId ? <span className="font-mono text-[10px] text-sd-sec-mid">{h.attackId}</span> : null}
                  </div>
                  <h3 className="mt-2 text-[13px] font-bold leading-snug text-sd-ink">{h.title}</h3>
                  <p className="mt-1.5 flex-1 text-[11px] leading-relaxed text-sd-sec">{h.statement}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {h.dataSources.slice(0, 3).map((d) => (
                      <span key={d} className="rounded bg-sd-line/70 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">{d}</span>
                    ))}
                  </div>
                  <button
                    className="mt-2 flex items-center gap-1 text-left text-[10px] font-semibold text-sd-cobalt-btn-deep hover:text-sd-cobalt-btn dark:text-sd-cobalt-text/80 dark:hover:text-sd-cobalt-pale"
                    onClick={() => setOpenPlan(openPlan === h.id ? null : h.id)}
                  >
                    {openPlan === h.id ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    query plan ({h.queryPlan.length}) & benign baseline
                  </button>
                  {openPlan === h.id ? (
                    <div className="mt-2 space-y-2 rounded-lg border border-sd-line bg-sd-base/60 p-2.5 dark:border-sd-line">
                      {h.queryPlan.map((q, i) => (
                        <pre key={i} className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-[9.5px] leading-relaxed text-sd-cobalt-deep dark:text-sd-cobalt-pale/90">{q}</pre>
                      ))}
                      <p className="border-t border-sd-line pt-1.5 text-[10px] leading-relaxed text-sd-sevhigh dark:border-sd-line dark:text-sd-sevhigh-text/80"><span className="font-bold uppercase">benign baseline:</span> {h.baseline}</p>
                    </div>
                  ) : null}
                  <div className="mt-3 flex items-center justify-between">
                    {(() => {
                      const st = hypStats(h.id)
                      const meta = HUNT_STATE_META[st.state]
                      return (
                        <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-wide', meta.cls)}>{meta.label}{st.closed > 0 ? ` · ${st.closed}` : ''}</span>
                      )
                    })()}
                    <Button size="sm" variant="outline" className="border-sd-cobalt/50 text-[11px] text-sd-cobalt-dim-3 hover:bg-sd-cobalt/15 dark:text-sd-cobalt-fixed-text" disabled={busy}
                      onClick={() => void act({ type: 'start', hypothesisId: h.id }).then((r) => {
                        if (r?.ok) { setQueryResults({}); setPivot(null); setCustomRes(null); setJournalDraft(''); setCustomQ(''); setAiCustomSeed(null); setSplSeed(undefined) }
                      })}>
                      <Crosshair className="mr-1 h-3 w-3" /> Start hunt
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ---------------- hunt archive ---------------- */}
      {wire.sessions.filter((s) => s.status !== 'active').length > 0 && (
        <div>
          <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sd-sec"><History className="h-3.5 w-3.5" /> Hunt archive</h2>
          <div className="space-y-2">
            {wire.sessions.filter((s) => s.status !== 'active').map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-sd-line bg-sd-base/40 px-3.5 py-2.5 dark:border-sd-line">
                <span className="font-mono text-[11px] font-bold text-sd-sec-strong">{s.id}</span>
                <span className="min-w-0 flex-1 truncate text-[12px] text-sd-sec">{s.title}</span>
                {s.outcome ? (
                  <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold', OUTCOME_META[s.outcome].tone)}>{OUTCOME_META[s.outcome].label}</span>
                ) : s.status === 'abandoned' ? (
                  <span className="rounded border border-sd-line-soft px-1.5 py-0.5 font-mono text-[9px] uppercase text-sd-sec dark:border-sd-line-soft dark:text-sd-sec-mid">abandoned</span>
                ) : null}
                {s.outcome === 'gap' ? (
                  <>
                    <button className="rounded border border-sd-sevhigh-btn/40 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-sd-sevhigh-text transition-colors hover:bg-sd-sevhigh-btn/15 dark:text-sd-sevhigh"
                      title="Open the IOA rule pack on this hunt's technique — which rules cover it, and what's missing"
                      onClick={() => {
                        setIoaFocus({ hypothesisId: s.hypothesisId, technique: wire.hypotheses.find((h) => h.id === s.hypothesisId)?.attackId ?? '', fromHunt: s.id, huntTitle: s.title })
                        setView('detections')
                      }}>
                      → IOA pack
                    </button>
                    <button className="inline-flex items-center gap-1 rounded border border-sd-cobalt/40 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-sd-cobalt-fixed-text transition-colors hover:bg-sd-cobalt/15"
                      title="Copy a draft Sigma detection rule from this gap hunt and open Sigma Console"
                      onClick={() => {
                        const matchedHyp = wire.hypotheses.find((h) => h.id === s.hypothesisId)
                        draftSigmaAndOpen({
                          id: s.id,
                          title: s.title,
                          attackId: matchedHyp?.attackId,
                          dataSources: matchedHyp?.dataSources,
                          conclusion: s.conclusion,
                          keywords: s.candidates.slice(0, 3).map((c) => c.type),
                        })
                      }}>
                      → Sigma
                    </button>
                  </>
                ) : null}
                <span className="flex items-center gap-1 font-mono text-[9px] text-sd-sec">
                  <Radar className="h-3 w-3" /> {s.candidates.length} cand · {s.findings.length} triaged · {s.queriesRun.length} queries · {s.pivots.length} pivots
                </span>
                {s.conclusion ? <p className="w-full text-[11px] italic leading-relaxed text-sd-sec-mid">“{s.conclusion}”</p> : null}
                {s.status === 'closed' ? (
                  <>
                    <button className="inline-flex shrink-0 items-center gap-1 rounded border border-sd-line-soft px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-sd-sec transition-colors hover:border-sd-cobalt/50 hover:text-sd-cobalt-btn-deep dark:hover:text-sd-cobalt-text"
                      title="Download the hunt report as Markdown — journal, findings, pivots, conclusion"
                      onClick={() => downloadHuntReport(s)}>
                      <Download className="h-3 w-3" /> .md
                    </button>
                    <button className="ml-auto inline-flex shrink-0 items-center gap-1 rounded border border-sd-line-soft px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-sd-sec transition-colors hover:border-sd-cobalt/50 hover:text-sd-cobalt-btn-deep dark:hover:text-sd-cobalt-text"
                      title="Open the printable hunt report — hypothesis, journal, findings, pivots, conclusion"
                      onClick={() => printHuntReport(s)}>
                      <FileText className="h-3 w-3" /> Print report
                    </button>
                  </>
                ) : null}
                {/* v47: AI debrief — the report's summary section, drafted from this session */}
                <AiButton
                  className="h-7 shrink-0 px-2 text-[10px]"
                  busy={aiHuntId === s.id && debrief.busy}
                  label={aiHuntId === s.id && debrief.data ? 'Hide debrief' : 'AI debrief'}
                  onClick={() => {
                    if (aiHuntId === s.id && debrief.data) { setAiHuntId(null); debrief.clear(); return }
                    setAiHuntId(s.id)
                    void debrief.run(huntDigest(s))
                  }}
                />
                {aiHuntId === s.id ? (
                  <div className="w-full">
                    <AiPanel
                      title={`AI hunt debrief — ${s.id}`}
                      busy={debrief.busy}
                      error={debrief.error}
                      onRetry={() => void debrief.run(huntDigest(s))}
                      onClose={() => { setAiHuntId(null); debrief.clear() }}
                      source={debrief.source}
                    >
                      {debrief.data ? (
                        <div className="space-y-2.5">
                          <p className="text-[12.5px] leading-relaxed text-sd-sec-strong">{debrief.data.narrative}</p>
                          <div className="space-y-1.5 border-t border-sd-line/60 pt-2.5">
                            <p className="text-[12px] leading-snug"><span className="font-semibold text-sd-ink">Assessment</span> <span className="text-sd-sec">— {debrief.data.assessment}</span></p>
                            <p className="text-[12px] leading-snug"><span className="font-semibold text-sd-ink">Next hunt</span> <span className="text-sd-sec">— {debrief.data.nextHunt}</span></p>
                          </div>
                        </div>
                      ) : null}
                    </AiPanel>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
