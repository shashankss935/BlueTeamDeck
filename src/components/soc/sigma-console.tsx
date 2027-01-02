'use client'

// ============================================================
// sigma-console.tsx — v202: the LIVE Sigma bench (third member of
// the detection-engineering family):
//   • Sigma Lab (DET-401 lessons)     — canned events, teaching YAML
//   • IOA Detections                  — the platform's fixed rule set
//   • Sigma Console (this)             — YOUR rule against the LIVE board
//
// Loop: write a Sigma YAML → POST /api/soc/sigma → see which live
// alerts fire (and why — selection + field trace per row) → tune.
// Below it: the ATT&CK coverage matrix — IOA rules, your Sigma rules
// (saved rules carry attack.tXXXX tags), and the template catalog,
// with the zero-coverage GAPS surfaced first. That join answers the
// question a maturing SOC actually asks: not "did we detect this
// alert" but "which techniques would we MISS".
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import {
  Play, ShieldAlert, ShieldCheck, Sparkles, TrendingUp, Bug, Save, FolderOpen,
  Trash2, Copy, Check, Download, Upload, Search, X, Code2, ExternalLink,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSoc } from '@/store/soc-client'
import { parseSigmaYaml } from '@/lib/soc/sigma-rule'
import { transpileSigma, type SigmaDialect } from '@/lib/soc/sigma-transpile'
// v215 (A6): coverage is fetched from the API (server computes the
// matrix — the template catalogue never enters the client bundle).
import type { CoverageReport } from '@/lib/soc/sigma-ops'
import { saveDraft, loadDraft, clearDraft } from './module-boundary'

/* ---------------- saved rules (localStorage, IOA-config style) ---------------- */

const SAVED_KEY = 'SigmaConsole.saved.v1'
const MAX_SAVED = 40

interface SavedRule { title: string; yaml: string; tags: string[]; at: number }

function loadSaved(): SavedRule[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY)
    if (!raw) return []
    const v = JSON.parse(raw)
    return Array.isArray(v)
      ? v.filter((x): x is SavedRule => !!x && typeof x.yaml === 'string' && typeof x.title === 'string').slice(0, MAX_SAVED)
      : []
  } catch { return [] }
}

function ruleExportName(id: string | undefined, title: string | undefined): string {
  const base = (id || title || 'sigma-rule')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
  return `${base || 'sigma-rule'}.yml`
}

function parseErrorLines(errors: string[]): Set<number> {
  const out = new Set<number>()
  for (const e of errors) {
    const m = /\bline\s+(\d+)\s*:/i.exec(e)
    if (m) out.add(Number(m[1]))
  }
  return out
}

const DIALECT_TABS: Array<{ id: SigmaDialect; label: string }> = [
  { id: 'spl', label: 'Splunk SPL' },
  { id: 'kql', label: 'Sentinel KQL' },
  { id: 'esql', label: 'Elastic ES|QL' },
  { id: 'yaral', label: 'Chronicle YARA-L' },
]

/* ---------------- API result shapes ---------------- */

interface FiredRow {
  alert: {
    id: string
    title: string
    type: string
    source: string
    severity: string
    srcIP: string
    dstIP: string
    hostname?: string
    username?: string
    rawLog?: string
    mitreId?: string
    mitreName?: string
    createdAt: string
  }
  why: string[]
}

interface RunResponse {
  ok: true
  rule: { title: string; level: string }
  fired: FiredRow[]
  firedCount: number
  truncated?: boolean
  silentCount: number
  condError?: string
  evaluatedAt: string
}

/* ---------------- starter rule — deliberately imperfect ---------------- */

const STARTER = `title: Live-board PowerShell encoded launcher hunt
status: experimental
description: fire on encoded PowerShell-style behavior anywhere on the live board
logsource:
  category: process_creation
  product: windows
detection:
  sel_encoded:
    raw_log|re: -enc(odedcommand)?[a-z0-9+/=]{8,}
  sel_psh:
    title|contains: powershell
  condition: sel_psh
falsepositives:
  - legitimate admin scripts
level: high
tags:
  - attack.execution
  - attack.t1059.001
`

const FIRED_PREVIEW_LIMIT = 25
const COVERAGE_PREVIEW_LIMIT = 60

export function SigmaConsole() {
  const { alerts, selectAlert, setView } = useSoc(useShallow((s) => ({
    alerts: s.alerts,
    selectAlert: s.selectAlert,
    setView: s.setView,
  })))
  const [yaml, setYaml] = useState(() => loadDraft('sigma') ?? STARTER)
  const [run, setRun] = useState<RunResponse | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<SavedRule[]>([])
  const [savedQuery, setSavedQuery] = useState('')
  const [coverage, setCoverage] = useState<CoverageReport | null>(null)
  const [showGapsOnly, setShowGapsOnly] = useState(true)
  const [coverageQuery, setCoverageQuery] = useState('')
  const [coverageTactic, setCoverageTactic] = useState('all')
  const [showAllCoverage, setShowAllCoverage] = useState(false)
  const [showAllFired, setShowAllFired] = useState(false)
  const [dialect, setDialect] = useState<SigmaDialect>('spl')
  const [copied, setCopied] = useState(false)

  const gutterRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => { setSaved(loadSaved()) }, [])

  const parsedPreview = useMemo(() => parseSigmaYaml(yaml), [yaml])
  const errorLines = useMemo(
    () => (parsedPreview.ok ? new Set<number>() : parseErrorLines(parsedPreview.errors)),
    [parsedPreview],
  )
  const lineCount = useMemo(() => Math.max(18, yaml.split('\n').length), [yaml])
  const transpiled = useMemo(() => transpileSigma(yaml, dialect), [yaml, dialect])

  const updateYaml = useCallback((next: string) => {
    setYaml(next)
    saveDraft('sigma', next)
  }, [])

  const handleEditorKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Tab' || e.shiftKey) return
    e.preventDefault()
    const el = e.currentTarget
    const start = el.selectionStart
    const end = el.selectionEnd
    const next = `${yaml.slice(0, start)}  ${yaml.slice(end)}`
    updateYaml(next)
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.selectionStart = start + 2
        textareaRef.current.selectionEnd = start + 2
      }
    })
  }

  const syncGutterScroll = () => {
    if (gutterRef.current && textareaRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop
    }
  }

  /* ---- the run: server matches against the LIVE board (not the canned sets) ---- */
  const fire = useCallback(async () => {
    setRunning(true); setError(null); setShowAllFired(false)
    clearDraft('sigma') // v222 P0-1: a clean run clears the crash-recovery draft
    try {
      const r = await fetch('/api/soc/sigma', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ yaml }),
      })
      const j = await r.json()
      if (!r.ok) { setError((j.errors ?? [j.error ?? 'rule rejected']).join(' · ')); setRun(null) }
      else setRun(j as RunResponse)
    } catch (e) {
      setError(String(e))
    } finally { setRunning(false) }
  }, [yaml])

  /* ---- coverage: overlaid matrix from the API (saved-rule tags ride
       the PUT; the server joins them against the catalogue) ---- */
  useEffect(() => {
    let alive = true
    fetch('/api/soc/sigma', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ rules: saved.map((s) => ({ title: s.title, tags: s.tags })) }),
    }).then(async (r) => {
      const j = await r.json()
      if (!alive || !j?.ok) return
      setCoverage(j.coverage as CoverageReport)
    }).catch(() => { /* the matrix is non-critical UI */ })
    return () => { alive = false }
    // recompute when the saved set changes (tags change coverage)
  }, [saved])

  const persistSaved = (next: SavedRule[]) => {
    const trimmed = next.slice(0, MAX_SAVED)
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(trimmed)) } catch { /* quota */ }
    setSaved(trimmed)
  }

  const saveRule = () => {
    if (!parsedPreview.ok || !parsedPreview.rule) return
    const r: SavedRule = { title: parsedPreview.rule.title, yaml, tags: parsedPreview.rule.tags ?? [], at: Date.now() }
    persistSaved([r, ...loadSaved().filter((x) => x.yaml !== yaml)])
  }

  const loadRule = (s: SavedRule) => {
    updateYaml(s.yaml)
    setRun(null)
    setError(null)
    setShowAllFired(false)
  }

  const deleteSavedRule = (target: SavedRule) => {
    persistSaved(saved.filter((x) => !(x.yaml === target.yaml && x.at === target.at)))
  }

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : ''
      if (!text) return
      updateYaml(text)
      setRun(null)
      setError(null)
      setShowAllFired(false)
    }
    reader.readAsText(file)
  }

  const handleExportYaml = () => {
    const name = ruleExportName(parsedPreview.rule?.id, parsedPreview.rule?.title)
    const blob = new Blob([yaml], { type: 'text/yaml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  const handleCopyQuery = async () => {
    if (!transpiled.ok) return
    try {
      await navigator.clipboard.writeText(transpiled.query)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch { /* clipboard unavailable */ }
  }

  const jumpToTriage = (alertId: string) => {
    selectAlert(alertId)
    setView('triage')
  }

  const filteredSaved = useMemo(() => {
    const q = savedQuery.trim().toLowerCase()
    if (!q) return saved
    return saved.filter((s) =>
      s.title.toLowerCase().includes(q)
      || s.tags.some((t) => t.toLowerCase().includes(q))
      || s.yaml.toLowerCase().includes(q),
    )
  }, [saved, savedQuery])

  const tactics = useMemo(() => {
    if (!coverage) return []
    return [...new Set(coverage.techniques.map((t) => t.tactic))].sort((a, b) => a.localeCompare(b))
  }, [coverage])

  const rows = useMemo(() => {
    if (!coverage) return []
    // v222 P0-1: the coverage API ships the gap FLAG on every technique
    // but not a separate gaps ARRAY — derive gaps locally so the table
    // never reads undefined (the 6/6-crash class this fix kills), and
    // stay forward-compatible with a payload that does carry gaps.
    const gaps = Array.isArray(coverage.gaps) ? coverage.gaps : coverage.techniques.filter((t) => t.gap)
    let list = showGapsOnly ? gaps : coverage.techniques
    if (coverageTactic !== 'all') list = list.filter((t) => t.tactic === coverageTactic)
    const q = coverageQuery.trim().toLowerCase()
    if (q) {
      list = list.filter((t) =>
        t.id.toLowerCase().includes(q)
        || t.name.toLowerCase().includes(q)
        || t.tactic.toLowerCase().includes(q),
      )
    }
    return list
  }, [coverage, showGapsOnly, coverageTactic, coverageQuery])

  const displayedFired = run ? (showAllFired ? run.fired : run.fired.slice(0, FIRED_PREVIEW_LIMIT)) : []
  const displayedCoverage = showAllCoverage ? rows : rows.slice(0, COVERAGE_PREVIEW_LIMIT)

  return (
    <div className="space-y-4">
      <header>
        <h1 className="flex items-center gap-2 text-xl font-bold text-sd-ink">
          <Sparkles className="h-5 w-5 text-sd-cobalt-mid" /> Sigma Console
        </h1>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-sd-sec">
          Write a Sigma rule, fire it against the <span className="font-semibold text-sd-ink-2">live board</span> ({alerts.length} alerts in the window), and tune it on real traffic —
          the same write-run-tune loop the Lab teaches, now on the stream the engine is actually producing. Below: the ATT&amp;CK coverage join that tells you which techniques you would <span className="font-semibold text-sd-sevcrit-soft">miss</span>.
        </p>
      </header>

      <div className="grid gap-4 xl:grid-cols-2">
        {/* ---- editor ---- */}
        <section className="rounded-xl border border-sd-line bg-sd-surface/40 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span data-soc-guide="ioa.sigma-editor" className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">rule (YAML) — fires against the live window</span>
            <div className="flex flex-wrap gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".yml,.yaml,text/yaml,text/plain"
                onChange={handleImportFile}
                className="hidden"
                aria-label="Import Sigma YAML file"
              />
              <button type="button" onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[24px] items-center gap-1 rounded border border-sd-line-soft px-1.5 text-[9px] font-bold uppercase text-sd-sec-mid hover:text-sd-sec-strong">
                <Upload className="h-2.5 w-2.5" /> import .yml
              </button>
              <button type="button" onClick={handleExportYaml}
                className="inline-flex min-h-[24px] items-center gap-1 rounded border border-sd-line-soft px-1.5 text-[9px] font-bold uppercase text-sd-sec-mid hover:text-sd-sec-strong">
                <Download className="h-2.5 w-2.5" /> export .yml
              </button>
              <button type="button" onClick={saveRule} disabled={!parsedPreview.ok}
                className="inline-flex min-h-[24px] items-center gap-1 rounded border border-sd-line-soft px-1.5 text-[9px] font-bold uppercase text-sd-sec-mid hover:text-sd-sec-strong disabled:opacity-40">
                <Save className="h-2.5 w-2.5" /> save
              </button>
              <button type="button" onClick={() => { updateYaml(STARTER); setRun(null); setError(null) }}
                className="inline-flex min-h-[24px] items-center gap-1 rounded border border-sd-line-soft px-1.5 text-[9px] font-bold uppercase text-sd-sec-mid hover:text-sd-sec-strong">
                reset
              </button>
            </div>
          </div>

          {/* editor with synced line-number gutter + Tab inserts 2 spaces */}
          <div className="flex overflow-hidden rounded-lg border border-sd-line-soft bg-sd-base/80 focus-within:border-sd-cobalt/60">
            <div
              ref={gutterRef}
              aria-hidden
              className="w-9 shrink-0 select-none overflow-hidden border-r border-sd-line bg-sd-surface/50 py-3 text-right font-mono text-[11px] leading-relaxed text-sd-sec-dim"
              style={{ maxHeight: `${18 * 17.875 + 24}px` }}
            >
              {Array.from({ length: lineCount }, (_, idx) => {
                const ln = idx + 1
                const isErr = errorLines.has(ln)
                return (
                  <div key={ln} className={cn('px-1.5 tabular-nums', isErr && 'bg-sd-sevcrit-btn/15 font-bold text-sd-sevcrit')}>
                    {ln}
                  </div>
                )
              })}
            </div>
            <textarea
              ref={textareaRef}
              value={yaml}
              onChange={(e) => updateYaml(e.target.value)}
              onKeyDown={handleEditorKeyDown}
              onScroll={syncGutterScroll}
              spellCheck={false}
              rows={18}
              wrap="off"
              className="min-w-0 flex-1 overflow-auto bg-transparent p-3 font-mono text-[11px] leading-relaxed text-sd-ink-2 focus:outline-none"
            />
          </div>

          {parsedPreview.ok ? (
            <p className="mt-1.5 font-mono text-[9.5px] text-sd-mint">
              parsed ✓ · {Object.keys(parsedPreview.rule?.detection.selections ?? {}).length} selection(s) · condition: {parsedPreview.rule?.detection.condition}
            </p>
          ) : (
            <ul className="mt-1.5 space-y-0.5">
              {parsedPreview.errors.slice(0, 4).map((e, i) => (
                <li key={i} className="font-mono text-[9.5px] text-sd-sevcrit">✗ {e}</li>
              ))}
            </ul>
          )}

          {saved.length ? (
            <div className="mt-2.5 border-t border-sd-line pt-2.5">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">saved rules ({saved.length}/{MAX_SAVED})</span>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-1.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 text-sd-sec-dim" />
                    <input
                      type="text"
                      value={savedQuery}
                      onChange={(e) => setSavedQuery(e.target.value)}
                      placeholder="filter saved…"
                      aria-label="Filter saved rules"
                      className="h-6 w-36 rounded border border-sd-line-soft bg-sd-base/80 pl-5 pr-5 text-[10px] text-sd-ink-2 placeholder:text-sd-sec-dim focus:border-sd-cobalt/60 focus:outline-none"
                    />
                    {savedQuery ? (
                      <button type="button" onClick={() => setSavedQuery('')} aria-label="Clear saved rules filter"
                        className="absolute right-1 top-1/2 -translate-y-1/2 text-sd-sec-dim hover:text-sd-ink">
                        <X className="h-2.5 w-2.5" />
                      </button>
                    ) : null}
                  </div>
                  <button type="button" onClick={() => { localStorage.removeItem(SAVED_KEY); setSaved([]); setSavedQuery('') }}
                    className="inline-flex items-center gap-1 text-[9px] font-bold uppercase text-sd-sec-mid hover:text-sd-sevcrit">
                    <Trash2 className="h-2.5 w-2.5" /> clear
                  </button>
                </div>
              </div>
              <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto pr-1">
                {filteredSaved.map((s) => (
                  <span key={`${s.at}-${s.title}`} className="inline-flex items-center overflow-hidden rounded border border-sd-line bg-sd-surface/60">
                    <button type="button" onClick={() => loadRule(s)}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec hover:bg-sd-cobalt/10 hover:text-sd-cobalt-fixed-text">
                      <FolderOpen className="h-2.5 w-2.5 shrink-0" />
                      <span>{s.title.slice(0, 34)}{s.title.length > 34 ? '…' : ''}</span>
                    </button>
                    <button type="button" onClick={() => deleteSavedRule(s)}
                      aria-label={`Delete saved rule ${s.title}`}
                      title={`Delete ${s.title}`}
                      className="border-l border-sd-line px-1 py-0.5 text-sd-sec-dim hover:bg-sd-sevcrit-btn/10 hover:text-sd-sevcrit">
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  </span>
                ))}
                {!filteredSaved.length ? (
                  <span className="text-[9.5px] text-sd-sec-dim">No saved rules match &ldquo;{savedQuery}&rdquo;.</span>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>

        {/* ---- run result ---- */}
        <section className="rounded-xl border border-sd-line bg-sd-surface/40 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span data-soc-guide="ioa.sigma-run" className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">run result</span>
            <button type="button" onClick={fire} disabled={running || !parsedPreview.ok}
              className="inline-flex items-center gap-1.5 rounded bg-sd-cobalt-btn-deep px-3 py-1.5 text-[11px] font-bold text-sd-on-cobalt transition-colors hover:bg-sd-cobalt-btn disabled:opacity-50">
              <Play className="h-3 w-3" /> {running ? 'firing…' : 'Fire on live board'}
            </button>
          </div>
          {error ? (
            <div className="rounded border border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 p-2.5 text-[11px] text-sd-sevcrit-soft">{error}</div>
          ) : run ? (
            <div className="space-y-2">
              {run.condError ? (
                <div className="rounded border border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 px-2.5 py-1.5 font-mono text-[10px] text-sd-sevcrit-soft">condition error: {run.condError}</div>
              ) : null}
              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                <span className={cn('inline-flex items-center gap-1 rounded border px-2 py-0.5 font-bold', run.firedCount ? 'border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10 text-sd-sevcrit-soft' : 'border-sd-line-soft text-sd-sec-mid')}>
                  <ShieldAlert className="h-3 w-3" /> {run.firedCount} fired
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-sd-mint/40 bg-sd-mint/10 px-2 py-0.5 font-bold text-sd-mint-text">
                  <ShieldCheck className="h-3 w-3" /> {run.silentCount} silent
                </span>
                <span className="text-[9.5px] text-sd-sec-dim">{new Date(run.evaluatedAt).toLocaleTimeString()}</span>
                {run.truncated ? (
                  <span className="text-[9px] text-sd-sec-dim">(showing first {run.fired.length} from server)</span>
                ) : null}
              </div>
              <div className="max-h-96 space-y-1.5 overflow-y-auto pr-1">
                {displayedFired.map((f, i) => (
                  <button
                    key={`${f.alert.id}-${i}`}
                    type="button"
                    onClick={() => jumpToTriage(f.alert.id)}
                    className="group block w-full rounded border border-sd-sevcrit-btn/30 bg-sd-sevcrit-btn/[0.05] px-2.5 py-1.5 text-left transition-colors hover:border-sd-cobalt/60 hover:bg-sd-cobalt/[0.06]"
                  >
                    <div className="flex items-baseline gap-1.5 font-mono text-[10px]">
                      <span className="font-bold text-sd-sevcrit-soft">{f.alert.id}</span>
                      <span className="min-w-0 flex-1 truncate text-sd-sec-strong group-hover:text-sd-ink">{f.alert.title}</span>
                      {f.alert.mitreId ? <span className="shrink-0 text-[9px] text-sd-sec-mid">{f.alert.mitreId}</span> : null}
                      <ExternalLink className="h-2.5 w-2.5 shrink-0 self-center text-sd-sec-dim opacity-0 transition-opacity group-hover:opacity-100" />
                    </div>
                    <div className="mt-0.5 pl-4 text-[9px] text-sd-sec-mid">
                      {f.alert.hostname ?? f.alert.srcIP} → {f.alert.dstIP} · matched: {f.why.join(' + ')}
                    </div>
                    {f.alert.rawLog ? (
                      <code className="mt-1 ml-4 block truncate rounded border border-sd-line/80 bg-sd-base/80 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">
                        {f.alert.rawLog}
                      </code>
                    ) : null}
                  </button>
                ))}
                {!run.fired.length ? (
                  <div className="rounded border border-dashed border-sd-line p-4 text-center text-[10.5px] text-sd-sec-mid">
                    No live alert matched. Loosen a selection (or wait for the engine to emit more traffic) and re-fire.
                  </div>
                ) : null}
              </div>
              {run.fired.length > FIRED_PREVIEW_LIMIT ? (
                <button
                  type="button"
                  onClick={() => setShowAllFired((v) => !v)}
                  className="text-[10px] font-bold text-sd-cobalt-fixed-text hover:underline"
                >
                  {showAllFired
                    ? `Show first ${FIRED_PREVIEW_LIMIT}`
                    : `Show all ${run.fired.length} fired alerts`}
                </button>
              ) : null}
              <p className="text-[9.5px] leading-relaxed text-sd-sec-dim">
                The why-trace names the selection and the fields inside it that matched — click any fired row to open it in Triage.
              </p>
            </div>
          ) : (
            <div className="rounded border border-dashed border-sd-line p-4 text-center text-[10.5px] leading-relaxed text-sd-sec-mid">
              The starter rule fires only on PowerShell-ish titles — too narrow for the live board. Widen <span className="font-mono">sel_encoded</span> into the condition, or write your own matcher and fire.
            </div>
          )}
        </section>
      </div>

      {/* ---- live Sigma transpiler ---- */}
      <section className="rounded-xl border border-sd-line bg-sd-surface/40 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-sd-ink">
            <Code2 className="h-4 w-4 text-sd-cobalt-mid" /> Live Sigma Transpiler
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex flex-wrap gap-0.5 rounded-md border border-sd-line bg-sd-surface p-0.5" role="tablist" aria-label="SIEM query dialect">
              {DIALECT_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={dialect === tab.id}
                  onClick={() => { setDialect(tab.id); setCopied(false) }}
                  className={cn(
                    'rounded px-2 py-1 text-[10px] font-bold transition-colors',
                    dialect === tab.id
                      ? 'bg-sd-cobalt-btn text-sd-on-cobalt'
                      : 'text-sd-sec-mid hover:text-sd-ink',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void handleCopyQuery()}
              disabled={!transpiled.ok}
              className="inline-flex min-h-[26px] items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 text-[10px] font-bold uppercase text-sd-sec-mid hover:text-sd-ink disabled:opacity-40"
            >
              {copied ? <Check className="h-3 w-3 text-sd-mint" /> : <Copy className="h-3 w-3" />}
              {copied ? 'copied' : 'copy'}
            </button>
          </div>
        </div>
        {transpiled.ok ? (
          <div className="space-y-2">
            <pre className="overflow-x-auto rounded-lg border border-sd-line-soft bg-sd-base/90 p-3 font-mono text-[11px] leading-relaxed text-sd-ink-2">
              {transpiled.query}
            </pre>
            {transpiled.notes.length ? (
              <ul className="space-y-0.5 rounded-md border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/5 px-3 py-2">
                {transpiled.notes.map((n, i) => (
                  <li key={i} className="text-[10px] leading-relaxed text-sd-sevhigh-text dark:text-sd-sevhigh">
                    • {n}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[9.5px] text-sd-sec-dim">Clean conversion with no approximations reported.</p>
            )}
          </div>
        ) : (
          <div className="rounded border border-sd-sevcrit-btn/35 bg-sd-sevcrit-btn/10 px-3 py-2 font-mono text-[10px] text-sd-sevcrit-soft">
            Fix YAML parse error(s) above to generate a {DIALECT_TABS.find((t) => t.id === dialect)?.label} query: {transpiled.errors[0]}
          </div>
        )}
      </section>

      {/* ---- ATT&CK coverage join ---- */}
      <section className="rounded-xl border border-sd-line bg-sd-surface/40 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 data-soc-guide="ioa.sigma-coverage" className="flex items-center gap-2 text-sm font-bold text-sd-ink">
            <TrendingUp className="h-4 w-4 text-sd-mint" /> ATT&amp;CK coverage join
            {coverage ? (
              <span className="text-[10px] font-normal text-sd-sec-mid">
                {coverage.coveredCount}/{coverage.totalTechniques} techniques covered · <span className="font-bold text-sd-sevcrit-soft">{coverage.gapCount} gaps</span>
              </span>
            ) : null}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-sd-sec-dim" />
              <input
                type="text"
                value={coverageQuery}
                onChange={(e) => { setCoverageQuery(e.target.value); setShowAllCoverage(false) }}
                placeholder="Search technique…"
                aria-label="Search ATT&CK techniques"
                className="h-7 w-40 rounded border border-sd-line-soft bg-sd-base/80 pl-6 pr-6 text-[10.5px] text-sd-ink-2 placeholder:text-sd-sec-dim focus:border-sd-cobalt/60 focus:outline-none"
              />
              {coverageQuery ? (
                <button type="button" onClick={() => setCoverageQuery('')} aria-label="Clear technique search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-sd-sec-dim hover:text-sd-ink">
                  <X className="h-3 w-3" />
                </button>
              ) : null}
            </div>
            <select
              value={coverageTactic}
              onChange={(e) => { setCoverageTactic(e.target.value); setShowAllCoverage(false) }}
              aria-label="Filter by tactic"
              className="h-7 rounded border border-sd-line-soft bg-sd-base/80 px-2 text-[10.5px] text-sd-ink-2 focus:border-sd-cobalt/60 focus:outline-none"
            >
              <option value="all">All tactics</option>
              {tactics.map((tac) => <option key={tac} value={tac}>{tac}</option>)}
            </select>
            <label className="flex cursor-pointer items-center gap-1.5 text-[10px] font-bold uppercase text-sd-sec-mid">
              <input type="checkbox" aria-label="Gaps only" checked={showGapsOnly} onChange={(e) => { setShowGapsOnly(e.target.checked); setShowAllCoverage(false) }} className="size-4 accent-sd-sevcrit-btn" />
              <Bug className="h-3 w-3" /> gaps only
            </label>
          </div>
        </div>
        {coverage ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[11px]">
                <thead>
                  <tr className="border-b border-sd-line text-[9px] uppercase tracking-wider text-sd-sec-dim">
                    <th className="py-1.5 pr-3">technique</th>
                    <th className="py-1.5 pr-3">tactic</th>
                    <th className="py-1.5 pr-3 text-center">IOA rules</th>
                    <th className="py-1.5 pr-3 text-center">your Sigma</th>
                    <th className="py-1.5 pr-3 text-center">catalog</th>
                    <th className="py-1.5">state</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedCoverage.map((t) => (
                    <tr key={t.id} className={cn('border-b border-sd-surface', t.gap && 'bg-sd-sevcrit-btn/[0.04]')}>
                      <td className="py-1.5 pr-3 font-mono text-sd-sec-strong">{t.id} <span className="font-sans text-sd-sec-mid">{t.name}</span></td>
                      <td className="py-1.5 pr-3 text-sd-sec-mid">{t.tactic}</td>
                      <td className="py-1.5 pr-3 text-center font-mono text-sd-sec">{t.ioa || '—'}</td>
                      <td className="py-1.5 pr-3 text-center font-mono text-sd-cobalt-fixed-text">{t.sigma || '—'}</td>
                      <td className="py-1.5 pr-3 text-center font-mono text-sd-sec">{t.catalog || '—'}</td>
                      <td className="py-1.5">
                        {t.gap
                          ? <span className="rounded border border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sd-sevcrit-soft">gap</span>
                          : <span className="rounded border border-sd-mint/40 bg-sd-mint/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sd-mint-text">covered</span>}
                      </td>
                    </tr>
                  ))}
                  {!rows.length ? (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-[10.5px] text-sd-sec-mid">
                        No techniques match the current filter.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            {rows.length > COVERAGE_PREVIEW_LIMIT ? (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => setShowAllCoverage((v) => !v)}
                  className="text-[10px] font-bold text-sd-cobalt-fixed-text hover:underline"
                >
                  {showAllCoverage
                    ? `Show first ${COVERAGE_PREVIEW_LIMIT}`
                    : `Show all ${rows.length} techniques`}
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-[11px] text-sd-sec-mid">loading coverage matrix…</p>
        )}
        <p className="mt-2 text-[9.5px] leading-relaxed text-sd-sec-dim">
          IOA rules: the platform&apos;s fixed detections. Your Sigma: rules you saved here (their <span className="font-mono">attack.tXXXX</span> tags). Catalog: whether the simulator can even
          exercise the technique today. A row with neither IOA nor Sigma coverage is a gap — write the rule that closes it, save it, and the join updates.
        </p>
      </section>
    </div>
  )
}
