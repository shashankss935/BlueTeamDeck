'use client'

// ============================================================
// BlueTeamDeck — Frameworks Enterprise Studio Widgets (v3)
//   1. GlobalFrameworkSearch     (instant search across every model, `/` shortcut)
//   2. AttackChainBuilder        (interactive 7-stage + ATT&CK + D3FEND brief exporter)
//   3. DiamondChainVisualizer    (connected 5-event CRIMSON TOLL pivot graph)
//   4. D3fendCountermeasureMatrix (filterable D3FEND ↔ ATT&CK matrix with hunt ideas)
//   5. TlpMixingChecker          (TLP 2.0 floor calculator for mixed-source reports)
//   6. AdmiraltyCombiner         (A-F × 1-6 interactive matrix with CISO brief rule)
//   7. UkcFlowDiagram            (visual IN → THROUGH → OUT + internal pivot loop)
//
// Strictly semantic sd-* tokens — zero hardcoded hex colors.
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { KILL_CHAIN_STAGES } from '@/lib/soc/kill-chain'
import { ATTACK_TECHNIQUES } from '@/lib/soc/frameworks'
import {
  DIAMOND_WORKED,
  UNIFIED_KILL_CHAIN,
  SANS_PICERL,
  ADMIRALTY_RELIABILITY,
  ADMIRALTY_CREDIBILITY,
} from '@/lib/soc/frameworks-extra'
import { CROSS_MAP_SCENARIOS } from '@/lib/soc/frameworks-advanced'
import {
  searchFrameworks,
  D3FEND_TACTICS,
  D3FEND_MATRIX_ITEMS,
  TLP_ORDER,
  TLP_DESC,
  computeTlpFloor,
  evaluateAdmiraltyRating,
  scoreIncidentReport,
  buildIncidentReportMarkdown,
  type FrameworkSearchEntry,
  type D3fendTactic,
  type TlpCode,
  type AdmiraltyRel,
  type AdmiraltyCred,
  type StageVerdict,
} from '@/lib/soc/frameworks-studio'
import {
  Search, X, ArrowRight, Copy, Check, Download, ShieldCheck, ShieldAlert,
  FileText, RefreshCw, Sparkles, Lock,
} from 'lucide-react'

function downloadTextFile(filename: string, content: string, mime: string) {
  try {
    const blob = new Blob([content], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch {
    // Ignore environments blocking Blob downloads
  }
}

/* ---------------- 1. Global Instant Framework Search ---------------- */

export function GlobalFrameworkSearch({ onJump }: { onJump: (entry: FrameworkSearchEntry) => void }) {
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const inField = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
      if (e.key === '/' && !inField) {
        e.preventDefault()
        inputRef.current?.focus()
        setFocused(true)
      } else if (e.key === 'Escape' && focused) {
        setQuery('')
        setFocused(false)
        inputRef.current?.blur()
      }
    }
    const onClickOutside = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setFocused(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onClickOutside)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onClickOutside)
    }
  }, [focused])

  const results = useMemo(() => searchFrameworks(query, 10), [query])
  const showMenu = focused && query.trim().length > 0

  return (
    <div ref={boxRef} className="relative">
      <div className="flex items-center gap-2 rounded-lg border border-sd-line bg-sd-surface/70 px-3 py-2 focus-within:border-sd-cobalt">
        <Search className="h-3.5 w-3.5 shrink-0 text-sd-sec-mid" />
        <input
          ref={inputRef}
          value={query}
          onFocus={() => setFocused(true)}
          onChange={(e) => { setQuery(e.target.value); setFocused(true) }}
          placeholder="Search every framework — try 'T1558', 'PICERL', 'honeyfile', 'TLP:RED', or 'Kerberoast'…"
          aria-label="Search all frameworks"
          className="w-full bg-transparent text-[11.5px] text-sd-ink outline-none placeholder:text-sd-sec-dim"
        />
        {query ? (
          <button
            type="button"
            onClick={() => { setQuery(''); inputRef.current?.focus() }}
            aria-label="Clear framework search"
            className="rounded p-0.5 text-sd-sec-dim hover:text-sd-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd className="hidden rounded border border-sd-line bg-sd-base px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-dim sm:inline">/</kbd>
        )}
      </div>

      {showMenu ? (
        <div
          role="listbox"
          aria-label="Framework search results"
          className="absolute z-30 mt-1.5 max-h-80 w-full overflow-y-auto rounded-lg border border-sd-cobalt/40 bg-sd-surface shadow-lg"
        >
          {results.length ? results.map((entry) => (
            <button
              key={entry.id}
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => {
                onJump(entry)
                setFocused(false)
                setQuery('')
              }}
              className="flex w-full items-start justify-between gap-2 border-b border-sd-line/50 px-3 py-2 text-left last:border-b-0 hover:bg-sd-cobalt/10"
            >
              <div className="min-w-0">
                <div className="truncate text-[11.5px] font-bold text-sd-ink">{entry.title}</div>
                <div className="truncate text-[10px] text-sd-sec">{entry.subtitle}</div>
              </div>
              <span className="shrink-0 rounded border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sd-cobalt-text">
                {entry.badge}
              </span>
            </button>
          )) : (
            <div className="px-3 py-3 text-center text-[11px] text-sd-sec-mid">No matching framework entry for “{query}”.</div>
          )}
        </div>
      ) : null}
    </div>
  )
}

/* ---------------- 2. Interactive Attack-Chain & Incident Brief Builder ---------------- */

const STAGE_STATES: Array<{ id: StageVerdict; label: string; tone: string }> = [
  { id: 'supported', label: 'Supported', tone: 'border-sd-mint/50 bg-sd-mint/15 text-sd-mint-text' },
  { id: 'suspected', label: 'Suspected', tone: 'border-sd-sevhigh-btn/50 bg-sd-sevhigh-btn/10 text-sd-sevhigh' },
  { id: 'not-observed', label: 'Not observed', tone: 'border-sd-line bg-sd-surface text-sd-sec' },
  { id: 'not-applicable', label: 'N/A', tone: 'border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text' },
]

export function AttackChainBuilder() {
  const [title, setTitle] = useState('SIMULATED — MFA Push Fatigue Investigation')
  const [tlp, setTlp] = useState<TlpCode>('AMBER+STRICT')
  const [admRel, setAdmRel] = useState<AdmiraltyRel>('A')
  const [admCred, setAdmCred] = useState<AdmiraltyCred>('2')
  const [picerlPhase, setPicerlPhase] = useState('Containment')
  const [stageStatuses, setStageStatuses] = useState<Record<number, StageVerdict>>({
    1: 'not-observed', 2: 'not-applicable', 3: 'not-applicable',
    4: 'supported', 5: 'supported', 6: 'not-observed', 7: 'suspected',
  })
  const [techIds, setTechIds] = useState<string[]>(['T1621', 'T1078', 'T1098'])
  const [d3Ids, setD3Ids] = useState<string[]>(['D3-SER', 'D3-URA'])
  const [residualRisk, setResidualRisk] = useState('Mailbox rules and OAuth app grants prior to T-7d were not yet reviewed; refresh token replay remains possible until revoked.')
  const [copied, setCopied] = useState(false)

  const loadPreset = (scenarioId: string) => {
    if (scenarioId === 'blank') {
      setTitle('')
      setTlp('AMBER+STRICT')
      setAdmRel('F')
      setAdmCred('6')
      setPicerlPhase('')
      setStageStatuses({})
      setTechIds([])
      setD3Ids([])
      setResidualRisk('')
      return
    }
    const sc = CROSS_MAP_SCENARIOS.find((s) => s.id === scenarioId)
    if (!sc) return
    setTitle(`SIMULATED — ${sc.title}`)
    setTlp(sc.tlp.marking.replace(/^TLP:/, '') as TlpCode)
    setAdmRel('B')
    setAdmCred('2')
    setPicerlPhase(sc.picerl.phase.split(' (')[0]!)
    setStageStatuses({
      1: 'not-observed',
      2: sc.killChain.n <= 2 ? 'supported' : 'not-observed',
      3: sc.killChain.n === 3 ? 'supported' : sc.killChain.n > 3 ? 'suspected' : 'not-observed',
      4: sc.killChain.n === 4 ? 'supported' : 'not-observed',
      5: sc.killChain.n === 5 ? 'supported' : 'not-observed',
      6: sc.killChain.n === 6 ? 'supported' : 'not-observed',
      7: sc.killChain.n === 7 ? 'supported' : 'suspected',
    })
    setTechIds(sc.attck.map((a) => a.id))
    setD3Ids([sc.d3fend.id])
    setResidualRisk(`Residual gap: confirm ${sc.pivotTip}`)
  }

  const input = useMemo(() => ({
    title, tlp, admiraltyRel: admRel, admiraltyCred: admCred,
    picerlPhase, stageStatuses, techniqueIds: techIds, d3fendIds: d3Ids, residualRisk,
  }), [title, tlp, admRel, admCred, picerlPhase, stageStatuses, techIds, d3Ids, residualRisk])

  const graded = useMemo(() => scoreIncidentReport(input), [input])
  const markdown = useMemo(() => buildIncidentReportMarkdown(input), [input])

  const toggleArr = (arr: string[], id: string, set: (next: string[]) => void) => {
    set(arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id])
  }

  const copyMd = () => {
    try {
      void navigator.clipboard?.writeText(markdown)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard unavailable
    }
  }

  const featuredTechs = useMemo(() => {
    const ids = new Set(['T1621', 'T1078', 'T1098', 'T1558.003', 'T1566.002', 'T1059.001', 'T1053.005', 'T1021.002', 'T1036', 'T1685.005', 'T1528', 'T1530', 'T1486', 'T1048'])
    return ATTACK_TECHNIQUES.filter((t) => ids.has(t.id))
  }, [])

  return (
    <div className="space-y-3 rounded-xl border border-sd-mint/30 bg-sd-surface/70 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <FileText className="h-4 w-4 text-sd-mint-text" />
            <h3 className="text-sm font-black text-sd-ink">Attack-Chain &amp; Incident Brief Builder</h3>
            <span className={cn(
              'rounded border px-2 py-0.5 font-mono text-[9.5px] font-black',
              graded.score === 100
                ? 'border-sd-mint/50 bg-sd-mint/15 text-sd-mint-text'
                : 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
            )}>
              Completeness: {graded.score}/100
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-sd-sec">
            Assemble a defensible, framework-mapped incident brief with honest evidence states, then export it as Markdown or JSON.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={copyMd}
            className="inline-flex items-center gap-1 rounded-md border border-sd-cobalt/40 bg-sd-cobalt/10 px-2.5 py-1 text-[10.5px] font-bold text-sd-cobalt-text hover:bg-sd-cobalt/20"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied MD' : 'Copy Markdown'}
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile('incident-brief.md', markdown, 'text/markdown;charset=utf-8')}
            className="inline-flex items-center gap-1 rounded-md border border-sd-line bg-sd-base px-2.5 py-1 text-[10.5px] font-bold text-sd-ink hover:border-sd-cobalt/50"
          >
            <Download className="h-3 w-3" /> .md
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile('incident-brief.json', JSON.stringify({ provenance: 'SIMULATED / TRAINING', ...input, completeness: graded.score }, null, 2), 'application/json')}
            className="inline-flex items-center gap-1 rounded-md border border-sd-line bg-sd-base px-2.5 py-1 text-[10.5px] font-bold text-sd-ink hover:border-sd-cobalt/50"
          >
            <Download className="h-3 w-3" /> .json
          </button>
        </div>
      </div>

      {/* presets */}
      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
        <span className="font-bold text-sd-sec-dim">Load preset:</span>
        <button type="button" onClick={() => loadPreset('blank')} className="rounded border border-sd-line bg-sd-base px-2 py-0.5 font-semibold text-sd-sec hover:text-sd-ink">Blank</button>
        {CROSS_MAP_SCENARIOS.map((sc) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => loadPreset(sc.id)}
            className="rounded border border-sd-line bg-sd-base px-2 py-0.5 font-semibold text-sd-sec-strong hover:border-sd-mint/50 hover:text-sd-ink"
          >
            {sc.title.split('→')[0]?.trim()}
          </button>
        ))}
      </div>

      {/* metadata row */}
      <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-5">
        <label className="space-y-1 text-[10px] lg:col-span-2">
          <span className="block font-bold text-sd-ink-2">Incident title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. SIMULATED — Suspicious Scheduled Task on FRT-APP-02"
            className="w-full rounded border border-sd-line bg-sd-base px-2.5 py-1.5 text-[11px] text-sd-ink outline-none focus:border-sd-cobalt"
          />
        </label>
        <label className="space-y-1 text-[10px]">
          <span className="block font-bold text-sd-ink-2">TLP 2.0</span>
          <select value={tlp} onChange={(e) => setTlp(e.target.value as TlpCode)} className="w-full rounded border border-sd-line bg-sd-base px-2 py-1.5 text-[10.5px] text-sd-ink outline-none focus:border-sd-cobalt">
            {TLP_ORDER.map((code) => <option key={code} value={code}>{TLP_DESC[code].label}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-[10px]">
          <span className="block font-bold text-sd-ink-2">Admiralty rating</span>
          <div className="flex gap-1">
            <select value={admRel} onChange={(e) => setAdmRel(e.target.value as AdmiraltyRel)} aria-label="Source reliability" className="w-1/2 rounded border border-sd-line bg-sd-base px-1.5 py-1.5 font-mono text-[10.5px] text-sd-ink outline-none">
              {['A', 'B', 'C', 'D', 'E', 'F'].map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select value={admCred} onChange={(e) => setAdmCred(e.target.value as AdmiraltyCred)} aria-label="Info credibility" className="w-1/2 rounded border border-sd-line bg-sd-base px-1.5 py-1.5 font-mono text-[10.5px] text-sd-ink outline-none">
              {['1', '2', '3', '4', '5', '6'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </label>
        <label className="space-y-1 text-[10px]">
          <span className="block font-bold text-sd-ink-2">SANS PICERL</span>
          <select value={picerlPhase} onChange={(e) => setPicerlPhase(e.target.value)} className="w-full rounded border border-sd-line bg-sd-base px-2 py-1.5 text-[10.5px] text-sd-ink outline-none focus:border-sd-cobalt">
            <option value="">Select phase…</option>
            {SANS_PICERL.map((p) => <option key={p.letter} value={p.name}>{p.letter} · {p.name}</option>)}
          </select>
        </label>
      </div>

      {/* 7-stage Kill Chain classification */}
      <div className="rounded-lg border border-sd-line bg-sd-base/60 p-3">
        <div className="mb-2 text-[10px] font-black uppercase tracking-wider text-sd-cobalt-text">1 · Classify all 7 Kill Chain stages</div>
        <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
          {KILL_CHAIN_STAGES.map((s) => {
            const cur = stageStatuses[s.n]
            return (
              <div key={s.n} className="rounded border border-sd-line bg-sd-surface/60 p-2">
                <div className="text-[10px] font-bold text-sd-ink">{s.n}. {s.stage}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {STAGE_STATES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStageStatuses((prev) => ({ ...prev, [s.n]: st.id }))}
                      className={cn(
                        'rounded border px-1.5 py-0.5 text-[9px] font-bold',
                        cur === st.id ? st.tone : 'border-sd-line bg-sd-base/60 text-sd-sec-dim hover:text-sd-ink',
                      )}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* ATT&CK + D3FEND chips */}
      <div className="grid gap-2 lg:grid-cols-2">
        <div className="rounded-lg border border-sd-line bg-sd-base/60 p-3">
          <div className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-sd-cobalt-text">2 · Tag ATT&amp;CK v20.2 techniques ({techIds.length})</div>
          <div className="flex flex-wrap gap-1">
            {featuredTechs.map((t) => {
              const on = techIds.includes(t.id)
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleArr(techIds, t.id, setTechIds)}
                  title={`${t.name} (${t.tactic})`}
                  className={cn(
                    'rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-bold',
                    on ? 'border-sd-cobalt-btn bg-sd-cobalt-btn text-sd-on-cobalt' : 'border-sd-line bg-sd-surface text-sd-sec hover:border-sd-cobalt/50',
                  )}
                >
                  {t.id}
                </button>
              )
            })}
          </div>
        </div>
        <div className="rounded-lg border border-sd-line bg-sd-base/60 p-3">
          <div className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-sd-mint-text">3 · Link D3FEND countermeasures ({d3Ids.length})</div>
          <div className="flex flex-wrap gap-1">
            {D3FEND_MATRIX_ITEMS.slice(0, 10).map((c) => {
              const on = d3Ids.includes(c.d3)
              return (
                <button
                  key={c.d3}
                  type="button"
                  onClick={() => toggleArr(d3Ids, c.d3, setD3Ids)}
                  title={c.name}
                  className={cn(
                    'rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-bold',
                    on ? 'border-sd-mint/60 bg-sd-mint/20 text-sd-mint-text' : 'border-sd-line bg-sd-surface text-sd-sec hover:border-sd-mint/40',
                  )}
                >
                  {c.d3}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* residual risk + checklist */}
      <div className="grid gap-2 lg:grid-cols-3">
        <label className="space-y-1 text-[10px] lg:col-span-2">
          <span className="block font-bold text-sd-sevcrit-soft">4 · Residual risk &amp; blind spots (what telemetry could NOT prove)</span>
          <textarea
            rows={2}
            value={residualRisk}
            onChange={(e) => setResidualRisk(e.target.value)}
            placeholder="e.g. NetFlow collector gap from 04:00–06:30Z means outbound exfiltration is unproven."
            className="w-full rounded border border-sd-line bg-sd-base px-2.5 py-1.5 text-[11px] text-sd-ink outline-none focus:border-sd-cobalt"
          />
        </label>
        <div className="rounded-lg border border-sd-line bg-sd-base/60 p-2.5">
          <div className="mb-1 text-[9.5px] font-black uppercase tracking-wider text-sd-sec-mid">Quality checklist</div>
          <ul className="space-y-0.5 text-[10px]">
            {graded.checks.map((c) => (
              <li key={c.label} className={cn('flex items-center gap-1.5', c.ok ? 'text-sd-mint-text' : 'text-sd-sec-dim')}>
                {c.ok ? <Check className="h-3 w-3 shrink-0" /> : <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-current" />}
                <span>{c.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

/* ---------------- 3. Interactive Diamond Campaign Pivot Graph ---------------- */

const PIVOT_HOP_LABELS = ['Domain → Host', 'Macro → Payload', 'Task → Beacon', 'Beacon → Dump (Gap)'] as const

export function DiamondChainVisualizer() {
  const [activeIdx, setActiveIdx] = useState(0)
  const ev = DIAMOND_WORKED[activeIdx] ?? DIAMOND_WORKED[0]!
  const isOpenGap = ev.event.toLowerCase().includes('05') || ev.infrastructure.toLowerCase().includes('gap') || ev.pivots.toLowerCase().includes('unproven')

  return (
    <div className="space-y-3 rounded-lg border border-sd-cobalt/30 bg-sd-surface/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-sd-cobalt-text" />
          <h3 className="text-sm font-black text-sd-ink">Interactive Campaign Pivot Chain — CRIMSON TOLL</h3>
        </div>
        <span className="font-mono text-[9.5px] font-bold text-sd-sec-dim">click any diamond node to inspect pivots</span>
      </div>

      {/* connected 5-diamond horizontal chain */}
      <div className="overflow-x-auto pb-1">
        <div className="flex min-w-[680px] items-center gap-1.5">
          {DIAMOND_WORKED.map((item, i) => {
            const active = i === activeIdx
            const gapNode = i === DIAMOND_WORKED.length - 1
            return (
              <div key={item.event} className="flex flex-1 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveIdx(i)}
                  className={cn(
                    'flex w-full flex-col rounded-lg border px-2.5 py-2 text-left transition-all',
                    active
                      ? gapNode
                        ? 'border-sd-sevcrit-btn bg-sd-sevcrit-btn/15 text-sd-sevcrit-soft ring-1 ring-sd-sevcrit-btn/40'
                        : 'border-sd-cobalt-btn bg-sd-cobalt-btn text-sd-on-cobalt shadow-sm'
                      : gapNode
                        ? 'border-dashed border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/5 text-sd-ink hover:bg-sd-sevcrit-btn/10'
                        : 'border-sd-line bg-sd-base/60 text-sd-ink hover:border-sd-cobalt/50',
                  )}
                >
                  <span className={cn('font-mono text-[9px] font-black uppercase', active && !gapNode ? 'text-sd-on-cobalt/80' : gapNode ? 'text-sd-sevcrit-soft' : 'text-sd-sec-dim')}>
                    Diamond {i + 1}{gapNode ? ' · OPEN GAP' : ''}
                  </span>
                  <span className="mt-0.5 line-clamp-2 text-[10.5px] font-bold leading-tight">{item.event.replace(/^Event \d+\s*[—-]\s*/i, '')}</span>
                </button>
                {i < DIAMOND_WORKED.length - 1 ? (
                  <div className="flex shrink-0 flex-col items-center">
                    <ArrowRight className="h-3.5 w-3.5 text-sd-cobalt-text" aria-hidden />
                    <span className="mt-0.5 max-w-[66px] text-center text-[8px] leading-tight text-sd-sec-dim">{PIVOT_HOP_LABELS[i]}</span>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>

      {/* selected diamond corners */}
      <div className={cn('rounded-lg border p-3', isOpenGap ? 'border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/[0.06]' : 'border-sd-line bg-sd-base/60')}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-black text-sd-ink">{ev.event}</span>
          {isOpenGap ? (
            <span className="rounded border border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/15 px-2 py-0.5 font-mono text-[9px] font-bold text-sd-sevcrit-soft">
              OPEN DIAMOND — EXFIL UNPROVEN
            </span>
          ) : null}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded border border-sd-line bg-sd-surface/70 p-2">
            <div className="text-[9px] font-black uppercase tracking-wider text-sd-cobalt-text">Adversary</div>
            <p className="mt-0.5 text-[10.5px] text-sd-sec-strong">{ev.adversary}</p>
          </div>
          <div className="rounded border border-sd-line bg-sd-surface/70 p-2">
            <div className="text-[9px] font-black uppercase tracking-wider text-sd-cobalt-text">Capability</div>
            <p className="mt-0.5 text-[10.5px] text-sd-sec-strong">{ev.capability}</p>
          </div>
          <div className="rounded border border-sd-line bg-sd-surface/70 p-2">
            <div className="text-[9px] font-black uppercase tracking-wider text-sd-cobalt-text">Infrastructure</div>
            <p className="mt-0.5 text-[10.5px] text-sd-sec-strong">{ev.infrastructure}</p>
          </div>
          <div className="rounded border border-sd-line bg-sd-surface/70 p-2">
            <div className="text-[9px] font-black uppercase tracking-wider text-sd-cobalt-text">Victim</div>
            <p className="mt-0.5 text-[10.5px] text-sd-sec-strong">{ev.victim}</p>
          </div>
        </div>
        <p className="mt-2 text-[10.5px] leading-snug text-sd-mint-text">
          <span className="font-black">Next pivot hop:</span> {ev.pivots}
        </p>
      </div>
    </div>
  )
}

/* ---------------- 4. Interactive D3FEND ↔ ATT&CK Matrix ---------------- */

export function D3fendCountermeasureMatrix() {
  const [tactic, setTactic] = useState<D3fendTactic | 'All'>('All')
  const [filterQ, setFilterQ] = useState('')

  const q = filterQ.trim().toLowerCase()
  const rows = D3FEND_MATRIX_ITEMS.filter((item) => {
    if (tactic !== 'All' && item.tactic !== tactic) return false
    if (!q) return true
    return `${item.d3} ${item.name} ${item.tactic} ${item.attckIds.join(' ')} ${item.huntIdea}`.toLowerCase().includes(q)
  })

  return (
    <div className="space-y-2.5 rounded-lg border border-sd-mint/30 bg-sd-base/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-black text-sd-ink">Interactive D3FEND ↔ ATT&amp;CK Countermeasure Matrix</span>
        <span className="font-mono text-[9.5px] text-sd-mint-text">{rows.length} countermeasures</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {(['All', ...D3FEND_TACTICS] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTactic(t)}
            className={cn(
              'rounded-full border px-2 py-0.5 text-[9.5px] font-bold',
              tactic === t ? 'border-sd-mint/60 bg-sd-mint/20 text-sd-mint-text' : 'border-sd-line bg-sd-surface text-sd-sec hover:text-sd-ink',
            )}
          >
            {t}
          </button>
        ))}
        <input
          value={filterQ}
          onChange={(e) => setFilterQ(e.target.value)}
          placeholder="Filter by ATT&CK ID (e.g. T1486)…"
          className="ml-auto min-w-[160px] rounded border border-sd-line bg-sd-surface px-2 py-1 text-[10px] text-sd-ink outline-none focus:border-sd-mint"
        />
      </div>
      <div className="space-y-1.5">
        {rows.map((r) => (
          <div key={r.d3} className="rounded-md border border-sd-line bg-sd-surface/70 p-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded border border-sd-mint/40 bg-sd-mint/10 px-1.5 py-0.5 font-mono text-[9.5px] font-black text-sd-mint-text">{r.d3}</span>
              <span className="text-[11px] font-bold text-sd-ink">{r.name}</span>
              <span className="rounded border border-sd-line bg-sd-base px-1.5 py-0.5 text-[9px] font-bold text-sd-sec">{r.tactic}</span>
              <span className="rounded border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sd-cobalt-text">{r.tierOwner}</span>
              <span className="ml-auto flex flex-wrap gap-1">
                {r.attckIds.map((id) => (
                  <span key={id} className="rounded bg-sd-base px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-strong">{id}</span>
                ))}
              </span>
            </div>
            <p className="mt-1 text-[10px] text-sd-sec">{r.note}</p>
            <div className="mt-1.5 rounded border border-sd-line/80 bg-sd-base/80 px-2 py-1 font-mono text-[9.5px] text-sd-ink-2">
              <span className="mr-1.5 font-bold text-sd-mint-text">Hunt:</span>{r.huntIdea}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------------- 5. Interactive TLP 2.0 Mixing-Rule Checker ---------------- */

export function TlpMixingChecker() {
  const [audience, setAudience] = useState<TlpCode>('AMBER')
  const [quoted, setQuoted] = useState<TlpCode[]>(['GREEN'])

  const toggleQuote = (code: TlpCode) => {
    setQuoted((prev) => prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code])
  }

  const res = computeTlpFloor(audience, quoted)

  return (
    <div className="space-y-2.5 rounded-lg border border-sd-cobalt/30 bg-sd-base/60 p-3">
      <div className="flex items-center gap-1.5">
        <Lock className="h-3.5 w-3.5 text-sd-cobalt-text" />
        <span className="text-[11px] font-black text-sd-ink">Interactive TLP 2.0 Mixing-Rule Checker</span>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        <label className="space-y-1 text-[10px]">
          <span className="block font-bold text-sd-ink-2">1. Who do you want to send this report to?</span>
          <select
            value={audience}
            onChange={(e) => setAudience(e.target.value as TlpCode)}
            className="w-full rounded border border-sd-line bg-sd-surface px-2 py-1.5 text-[10.5px] text-sd-ink outline-none focus:border-sd-cobalt"
          >
            {TLP_ORDER.map((c) => <option key={c} value={c}>{TLP_DESC[c].label} — {TLP_DESC[c].audience}</option>)}
          </select>
        </label>
        <div className="space-y-1 text-[10px]">
          <span className="block font-bold text-sd-ink-2">2. Highest TLP sources quoted inside your report</span>
          <div className="flex flex-wrap gap-1">
            {TLP_ORDER.map((c) => {
              const on = quoted.includes(c)
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleQuote(c)}
                  className={cn(
                    'rounded border px-2 py-1 font-mono text-[9.5px] font-bold',
                    on ? 'border-sd-cobalt-btn bg-sd-cobalt-btn text-sd-on-cobalt' : 'border-sd-line bg-sd-surface text-sd-sec hover:text-sd-ink',
                  )}
                >
                  {TLP_DESC[c].label}
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <div className={cn(
        'flex items-start gap-2 rounded-md border p-2.5 text-[10.5px] leading-snug',
        res.allowed
          ? 'border-sd-mint/45 bg-sd-mint/10 text-sd-sec-strong'
          : 'border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/15 text-sd-sevcrit-soft',
      )}>
        {res.allowed ? <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sd-mint-text" /> : <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />}
        <div>
          <span className="font-mono font-black">Mandatory Floor: {TLP_DESC[res.floor].label}</span>
          <p className="mt-0.5 text-sd-sec-strong">{res.advice}</p>
        </div>
      </div>
    </div>
  )
}

/* ---------------- 6. Interactive Admiralty 6×6 Combiner ---------------- */

export function AdmiraltyCombiner() {
  const [rel, setRel] = useState<AdmiraltyRel>('B')
  const [cred, setCred] = useState<AdmiraltyCred>('2')
  const res = evaluateAdmiraltyRating(rel, cred)

  const tierTone = {
    confirmed: 'border-sd-mint/45 bg-sd-mint/10 text-sd-mint-text',
    corroborate: 'border-sd-sevhigh-btn/45 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
    hypothesis: 'border-sd-sevcrit-btn/45 bg-sd-sevcrit-btn/10 text-sd-sevcrit-soft',
    unassessed: 'border-sd-line bg-sd-surface text-sd-sec-strong',
  }[res.tier]

  return (
    <div className="space-y-2.5 rounded-lg border border-sd-cobalt/30 bg-sd-base/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-black text-sd-ink">Interactive Admiralty Rating Combiner</span>
        <span className={cn('rounded border px-2 py-0.5 font-mono text-[10.5px] font-black', tierTone)}>{res.code}</span>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        <label className="space-y-1 text-[10px]">
          <span className="block font-bold text-sd-ink-2">Source Reliability (A–F)</span>
          <select value={rel} onChange={(e) => setRel(e.target.value as AdmiraltyRel)} className="w-full rounded border border-sd-line bg-sd-surface px-2 py-1.5 text-[10.5px] text-sd-ink outline-none">
            {ADMIRALTY_RELIABILITY.map((r) => <option key={r.code} value={r.code}>{r.code} — {r.label}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-[10px]">
          <span className="block font-bold text-sd-ink-2">Information Credibility (1–6)</span>
          <select value={cred} onChange={(e) => setCred(e.target.value as AdmiraltyCred)} className="w-full rounded border border-sd-line bg-sd-surface px-2 py-1.5 text-[10.5px] text-sd-ink outline-none">
            {ADMIRALTY_CREDIBILITY.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.label}</option>)}
          </select>
        </label>
      </div>
      <div className={cn('rounded-md border p-2.5 text-[10.5px]', tierTone)}>
        <div className="font-black">{res.code} — {res.headline}</div>
        <p className="mt-0.5 text-sd-sec-strong">{res.briefGuidance}</p>
      </div>
    </div>
  )
}

/* ---------------- 7. Interactive UKC 18-Step Loop Diagram ---------------- */

export function UkcFlowDiagram() {
  const [selectedN, setSelectedN] = useState(11)
  const phase = UNIFIED_KILL_CHAIN.find((p) => p.n === selectedN) ?? UNIFIED_KILL_CHAIN[0]!

  return (
    <div className="space-y-2.5 rounded-lg border border-sd-cobalt/30 bg-sd-base/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-black text-sd-ink">Interactive IN → THROUGH → OUT Flow (with Internal Pivot Loop)</span>
        <span className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold text-sd-sevhigh">
          <RefreshCw className="h-3 w-3" /> loops back internally
        </span>
      </div>
      <div className="grid gap-2 md:grid-cols-3">
        {([
          ['In', '1–8 · Get In', 'border-sd-cobalt/35 bg-sd-cobalt/[0.06]'],
          ['Through', '9–14 · Pivot Through', 'border-sd-sevhigh-btn/35 bg-sd-sevhigh-btn/[0.06]'],
          ['Out', '15–18 · Take Out', 'border-sd-mint/35 bg-sd-mint/[0.06]'],
        ] as const).map(([cycle, heading, tone]) => (
          <div key={cycle} className={cn('rounded-md border p-2', tone)}>
            <div className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-sd-ink">{heading}</div>
            <div className="flex flex-wrap gap-1">
              {UNIFIED_KILL_CHAIN.filter((p) => p.cycle === cycle).map((p) => {
                const active = p.n === phase.n
                return (
                  <button
                    key={p.n}
                    type="button"
                    onClick={() => setSelectedN(p.n)}
                    className={cn(
                      'rounded border px-1.5 py-0.5 text-[9.5px] font-bold transition-all',
                      active
                        ? 'border-sd-cobalt-btn bg-sd-cobalt-btn text-sd-on-cobalt'
                        : 'border-sd-line bg-sd-surface text-sd-sec-strong hover:border-sd-cobalt/50',
                    )}
                  >
                    {p.n}. {p.name}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-md border border-sd-line bg-sd-surface/70 p-2.5 text-[10.5px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono font-black text-sd-cobalt-text">Phase {phase.n}</span>
          <span className="font-black text-sd-ink">{phase.name}</span>
          <span className="rounded border border-sd-line bg-sd-base px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">{phase.cycle}</span>
        </div>
        <p className="mt-1 leading-snug text-sd-sec-strong">{phase.note}</p>
      </div>
    </div>
  )
}
