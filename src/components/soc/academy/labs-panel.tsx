'use client'

// ============================================================
// Academy Labs & Capstones — visible entry inside Academy.
// VM-like, honestly simulated: terminal + datasets + executable
// SPL / KQL / tshark / Sigma / YARA / DFIR labs, graded on the
// server. Guide ON (learn/guided): hints + AI feedback.
// Guide OFF (solo/review, or a live certification attempt):
// zero hints, zero AI coaching — enforced again server-side.
// Best scores are kept on this device (localStorage) and are
// labelled as such; grading itself is server-side.
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { ACADEMY_CAPSTONES, ACADEMY_LABS, LAB_TOTALS, SYLLABUS, type AcademyCapstone, type AcademyLab } from '@/lib/soc/academy-labs/catalog'
import { ARTIFACT_PACKS } from '@/lib/soc/academy-artifact-packs'
import { REPORT_TEMPLATES, buildReportSkeleton } from '@/lib/soc/report-templates'
import { LAB_DATASETS, convertSigmaToQuery, runLabTool, runShell, type RunResult, type VmState } from '@/lib/soc/academy-labs/engine'
import { cn } from '@/lib/utils'
import { ArtifactPackRunner, ArtifactPacksSection, loadPackBest } from './artifact-packs-panel'
import { Panel } from '../bits'
import {
  Award, CheckCircle2, ChevronLeft, Clock, Copy, FlaskConical, Lightbulb,
  Play, RotateCcw, Send, ShieldAlert, TerminalSquare, XCircle,
} from 'lucide-react'

interface GradeResponse {
  ok: boolean
  error?: string
  score: number
  passed: boolean
  checks: Array<{ id: string; label: string; weight: number; passed: boolean }>
  feedback: string
  feedbackSource: string
  guideOff?: boolean
  integrity?: { words: number; uniqueRatio: number; semanticRatio: number; briefOverlap?: number; tooFast?: boolean; stuffing: boolean; reasons: string[] }
  certGate?: { trackCode: string; timedMinutes: number; elapsedSec: number | null; withinWindow: boolean }
  aiJudge?: { adjustment: number; source: string; verdict: string }
}

const BEST_KEY = 'btd-academy-labs-best'

function loadBest(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}') as Record<string, number> } catch { return {} }
}
function saveBest(id: string, score: number) {
  try {
    const best = loadBest()
    if ((best[id] ?? -1) < score) { best[id] = score; localStorage.setItem(BEST_KEY, JSON.stringify(best)) }
  } catch { /* device-local only */ }
}

// Draft autosave (device-local). Keys are per lab/capstone AND per
// Guide mode, so a guided draft (which may contain the starter)
// can never surface inside a Guide-OFF attempt, and a practice
// capstone draft can never be carried into the timed cert attempt.
const DRAFT_PREFIX = 'btd-academy-draft:'
function loadDraft(key: string): string | null {
  try { return localStorage.getItem(DRAFT_PREFIX + key) } catch { return null }
}
function saveDraft(key: string, value: string) {
  try {
    if (value) localStorage.setItem(DRAFT_PREFIX + key, value)
    else localStorage.removeItem(DRAFT_PREFIX + key)
  } catch { /* device-local only */ }
}
function useAutosave(key: string, value: string, enabled = true) {
  const [savedAt, setSavedAt] = useState<string>('')
  useEffect(() => {
    if (!enabled) return
    const id = setTimeout(() => {
      saveDraft(key, value)
      setSavedAt(value ? new Date().toLocaleTimeString() : '')
    }, 400)
    return () => clearTimeout(id)
  }, [key, value, enabled])
  return savedAt
}

async function postLabs(body: Record<string, unknown>, guideMode: string): Promise<GradeResponse> {
  try {
    const res = await fetch('/api/soc/academy/labs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-btd-guide-mode': guideMode },
      body: JSON.stringify(body),
    })
    // Non-OK / non-JSON responses (AI budget, rate limit, expired
    // token, proxy error page) must degrade to a readable error,
    // never crash the panel on grade.checks.
    const data = (await res.json().catch(() => ({}))) as Partial<GradeResponse>
    return {
      ok: Boolean(res.ok && data.ok),
      error: data.error ?? (!res.ok ? `Lab server returned HTTP ${res.status}.` : undefined),
      score: Number(data.score ?? 0),
      passed: Boolean(data.passed),
      checks: Array.isArray(data.checks)
        ? data.checks.filter((chk) => chk && typeof chk.id === 'string' && typeof chk.label === 'string')
        : [],
      feedback: String(data.feedback ?? data.error ?? 'No response from grading service.'),
      feedbackSource: String(data.feedbackSource ?? 'system'),
      guideOff: data.guideOff,
      integrity: data.integrity,
      certGate: data.certGate,
      aiJudge: data.aiJudge,
    }
  } catch {
    return {
      ok: false,
      error: 'Network error reaching the grading service. Your work is still in the editor — retry in a moment.',
      score: 0,
      passed: false,
      checks: [],
      feedback: 'Network error reaching the grading service. Your work is still in the editor — retry in a moment.',
      feedbackSource: 'offline',
    }
  }
}

/** Fields that usually decide a lab verdict; shown first so the
 *  decisive evidence is never scrolled off behind index/sourcetype. */
const DECISIVE_COLUMNS = [
  'dns.qry.name', 'http.host', 'http.request.method', 'tls.handshake.extensions_server_name',
  'auth_dmarc', 'dmarc', 'attachment', 'url_domain', 'sender_domain', 'replyTo', 'from',
  'EventCode', 'EventID', 'action', 'user', 'UserPrincipalName', 'src_ip', 'IPAddress', 'Country',
  'RiskLevel', 'ResultType', 'Image', 'ParentImage', 'CommandLine', 'Computer', 'Account',
  'epss', 'kev', 'cvss', 'bytes_out', 'dst_ip', 'dest_host', 'dst_port', 'frame.len',
  'Operation', 'OperationName', 'Parameters', 'Caller', 'CallerIpAddress', 'FolderPath', 'InitiatingProcessFolderPath', 'ProcessCommandLine', 'DeviceName', 'AccountName', 'Location', 'RiskLevelDuringSignIn', 'plugin', 'pid', 'name', 'protection', 'path', 'detail',
  'lagMin', 'status', 'kind', 'component', 'warninglist', 'decayScore', 'confidence', 'expires_days',
  'count', 'count_', 'file', 'strings_matched', 'host', 'cve', 'exposure',
]

function orderedColumns(run: RunResult): string[] {
  const all = Array.isArray(run.columns) ? run.columns : []
  const rank = (col: string, idx: number) => {
    const decisive = DECISIVE_COLUMNS.indexOf(col)
    // Constant columns (index, sourcetype, …) discriminate nothing:
    // push them last. Mostly-empty columns go after populated ones.
    const values = new Set(run.rows.map((r) => String(r[col] ?? '')))
    const constant = run.rows.length > 1 && values.size <= 1
    const mostlyEmpty = run.rows.length > 0
      && run.rows.filter((r) => String(r[col] ?? '') === '').length > run.rows.length / 2
    return (decisive >= 0 ? decisive : 1000 + idx) + (constant ? 100000 : 0) + (mostlyEmpty ? 10000 : 0)
  }
  return all
    .map((col, idx) => ({ col, score: rank(col, idx) }))
    .sort((a, b) => a.score - b.score)
    .map((x) => x.col)
}

function ResultTable({ run }: { run: RunResult }) {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set())
  if (!run || !run.ok) return <p className="rounded-lg border border-sd-sevcrit-btn-soft/30 bg-sd-base/60 px-3 py-2 font-mono text-[12px] text-sd-sevcrit">{run?.error ?? 'The query could not run.'}</p>
  if (!run.rows.length) return <p className="rounded-lg border border-sd-line bg-sd-base/40 px-3 py-2 font-mono text-[12px] text-sd-sec-mid">0 results — the query ran cleanly, nothing matched. Loosen a filter or click a column chip above to verify field names.</p>
  // ALL columns are shown by default (decisive/varying first,
  // constant columns last); the picker only hides on request.
  const ordered = orderedColumns(run)
  const cols = ordered.filter((c) => !hidden.has(c))
  const toggle = (col: string) => setHidden((prev) => {
    const next = new Set(prev)
    if (next.has(col)) next.delete(col)
    else if (cols.length > 1) next.add(col)
    return next
  })
  return (
    <div className="overflow-x-auto rounded-lg border border-sd-line">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sd-line bg-sd-surface2/40 px-2.5 py-1 font-mono text-[10.5px] text-sd-sec-mid">
        <span>{run.rows.length} row{run.rows.length === 1 ? '' : 's'} · {ordered.length} column{ordered.length === 1 ? '' : 's'}{hidden.size ? ` · ${hidden.size} hidden` : ' · all shown, decisive first'}</span>
        <details className="w-full">
          <summary className="cursor-pointer select-none font-semibold text-sd-sec">Columns</summary>
          <div className="mt-1 flex max-h-40 flex-wrap gap-x-3 gap-y-1 overflow-y-auto rounded-lg border border-sd-line bg-sd-surface p-2">
            {ordered.map((c) => (
              <label key={c} className="flex cursor-pointer items-center gap-1.5 px-1 py-0.5 text-[11px] text-sd-sec hover:text-sd-ink">
                <input type="checkbox" checked={!hidden.has(c)} onChange={() => toggle(c)} className="h-3.5 w-3.5" />
                <span>{c}</span>
              </label>
            ))}
            {hidden.size ? (
              <button type="button" onClick={() => setHidden(new Set())} className="px-1 text-[11px] font-semibold text-sd-cobalt-text">Show all columns</button>
            ) : null}
          </div>
        </details>
      </div>
      <table className="w-full text-left font-mono text-[11px]">
        <thead><tr className="border-b border-sd-line bg-sd-base/60">{cols.map((c) => <th key={c} className="whitespace-nowrap px-2.5 py-1.5 font-semibold text-sd-sec">{c}</th>)}</tr></thead>
        <tbody>
          {run.rows.slice(0, 40).map((r, i) => (
            <tr key={i} className="border-b border-sd-line/50 last:border-0 hover:bg-sd-surface2/30">
              {cols.map((c) => <td key={c} className="max-w-[280px] truncate px-2.5 py-1.5 text-sd-ink-2" title={String(r[c] ?? '')}>{String(r[c] ?? '')}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {run.rows.length > 40 ? <p className="px-2.5 py-1.5 text-[11px] text-sd-sec-mid">Showing 40 of {run.rows.length} rows — narrow with filters or add take/head.</p> : null}
    </div>
  )
}

function GradeBlock({ grade }: { grade: GradeResponse }) {
  // Crash guard: a non-OK grade (AI budget / rate limit / expired
  // token / network) may carry no checks array at all. Render the
  // error, keep the learner's work on screen, never map undefined.
  const checks = Array.isArray(grade?.checks)
    ? grade.checks.filter((chk) => chk && typeof chk.label === 'string')
    : []
  if (!grade?.ok) {
    return (
      <div className="space-y-2 rounded-lg border border-sd-line bg-sd-base/50 p-4" role="alert">
        <p className="text-[13px] font-semibold text-sd-ink">Grading did not complete</p>
        <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-sd-sec">
          {grade?.error ?? grade?.feedback ?? 'The grading service returned an error. Your work is still in the editor — retry in a moment.'}
        </p>
      </div>
    )
  }
  return (
    <div className="space-y-3 rounded-lg border border-sd-line bg-sd-base/50 p-4" aria-live="polite">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`font-mono text-[26px] font-bold ${grade.passed ? 'text-sd-mint-text' : 'text-sd-ink'}`}>{grade.score}/100</span>
        <span className="text-[12.5px] font-semibold text-sd-ink">{grade.passed ? 'Passed' : 'Not yet — keep going'}</span>
        <span className="rounded bg-sd-line/70 px-1.5 py-px font-mono text-[10px] uppercase text-sd-sec">feedback: {grade.feedbackSource}</span>
      </div>
      <ul className="space-y-1.5">
        {checks.map((chk) => (
          <li key={chk.id} className="flex items-start gap-2 text-[12.5px] text-sd-sec">
            {chk.passed
              ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sd-mint-text" />
              : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-sd-sec-dim" />}
            <span>{chk.label} <span className="text-sd-sec-dim">({chk.weight} pts)</span></span>
          </li>
        ))}
      </ul>
      {grade.integrity ? (
        <p className="text-[11.5px] text-sd-sec-mid">
          Integrity: {grade.integrity.words} words · unique-word ratio {grade.integrity.uniqueRatio} · semantic backing {Math.round(grade.integrity.semanticRatio * 100)}%
          {typeof grade.integrity.briefOverlap === 'number' && grade.integrity.briefOverlap > 0 ? ` · brief echo ${Math.round(grade.integrity.briefOverlap * 100)}%` : ''}
          {grade.integrity.tooFast ? ' · speed review flag' : ''}
          {grade.integrity.stuffing ? ` · flagged (${grade.integrity.reasons.join('; ')})` : ' · no stuffing flagged'}
          {grade.certGate ? ` · timed ${grade.certGate.trackCode} gate (${grade.certGate.withinWindow ? 'inside' : 'outside'} the ${grade.certGate.timedMinutes}-minute window)` : ''}
          {grade.aiJudge ? ` · AI semantic judge ${grade.aiJudge.adjustment >= 0 ? '+' : ''}${grade.aiJudge.adjustment}` : ''}
        </p>
      ) : null}
      <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-sd-sec">{grade.feedback}</p>
    </div>
  )
}

function LabRunner({ lab, guideOff, guideMode, onBack }: { lab: AcademyLab; guideOff: boolean; guideMode: string; onBack: () => void }) {
  const isShell = lab.tool === 'terminal' || lab.tool === 'dfir'
  const draftKey = `lab:${lab.id}:${guideOff ? 'off' : 'on'}`
  const [input, setInput] = useState(() => loadDraft(`${draftKey}:input`) ?? (guideOff ? '' : lab.starter))
  const [findings, setFindings] = useState(() => loadDraft(`${draftKey}:findings`) ?? '')
  const inputSavedAt = useAutosave(`${draftKey}:input`, input)
  const findingsSavedAt = useAutosave(`${draftKey}:findings`, findings)
  const draftSavedAt = findingsSavedAt || inputSavedAt
  const [run, setRun] = useState<RunResult | null>(null)
  const [transpiled, setTranspiled] = useState<{ label: string; text: string } | null>(null)
  const [copiedTranspiled, setCopiedTranspiled] = useState(false)
  const [grade, setGrade] = useState<GradeResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [hints, setHints] = useState<string[]>([])
  const [hintBusy, setHintBusy] = useState(false)
  const [vm, setVm] = useState<VmState>({ cwd: '/home/analyst', history: [] })
  const [histIdx, setHistIdx] = useState<number | null>(null)
  const [termLines, setTermLines] = useState<string[]>(['BlueTeamDeck lab VM (simulated). Type "help". Evidence is under /cases.'])
  const [termCmd, setTermCmd] = useState('')
  const termRef = useRef<HTMLDivElement>(null)
  const dataset = LAB_DATASETS[lab.datasetId]
  const schemaCols = useMemo(() => (dataset?.rows[0] ? Object.keys(dataset.rows[0]) : []), [dataset])
  const schemaInfo = useMemo(() => schemaCols.map((col) => {
    const values = dataset.rows.map((r) => r[col])
    return {
      col,
      type: values.some((v) => typeof v === 'number') ? 'number' : 'string',
      distinct: new Set(values.map((v) => String(v ?? ''))).size,
      sample: String(values.find((v) => String(v ?? '') !== '') ?? ''),
    }
  }), [dataset, schemaCols])
  const opSnippets = useMemo(() => {
    if (lab.tool === 'kql') return ['| where ', '| summarize cnt = count() by ', '| top 10 by ', '| order by ', '| extend ', '| project ', '| distinct ', '| take 10']
    if (lab.tool === 'spl') return ['| where ', '| stats count by ', '| top 10 ', '| sort - ', '| head 10', '| tail 10', '| dedup ', '| rename ', '| table ']
    if (lab.tool === 'pcap') return ['&& ', '|| ', 'contains ', '== ', '!']
    return []
  }, [lab.tool])

  useEffect(() => { termRef.current?.scrollTo({ top: termRef.current.scrollHeight }) }, [termLines])

  const insertSnippet = (snippet: string) => {
    setInput((prev) => {
      if (!prev.trim()) return snippet.trimStart()
      const sep = snippet.startsWith('|') ? ' ' : (prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' ')
      return `${prev}${sep}${snippet}`
    })
  }

  const execQuery = () => setRun(runLabTool(lab.tool, input, lab.datasetId))

  const execTerm = () => {
    const cmd = termCmd.trim()
    if (!cmd) return
    const r = runShell(cmd, vm)
    setVm(r.state)
    setHistIdx(null)
    setTermLines((lines) => r.clear ? [] : [...lines, `analyst@lab-vm:${vm.cwd}$ ${cmd}`, ...(r.output ? [r.output] : [])])
    setInput((prev) => (prev.trim() ? `${prev.trim()}\n${cmd}` : cmd))
    setTermCmd('')
  }

  const onTermKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { execTerm(); return }
    const hist = vm.history
    if (!hist.length) return
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      const next = histIdx === null ? hist.length - 1 : Math.max(0, histIdx - 1)
      setHistIdx(next)
      setTermCmd(hist[next] ?? '')
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (histIdx === null) return
      const next = histIdx + 1
      if (next >= hist.length) { setHistIdx(null); setTermCmd('') }
      else { setHistIdx(next); setTermCmd(hist[next] ?? '') }
    }
  }

  const submit = async () => {
    setBusy(true)
    try {
      const g = await postLabs(
        { action: 'grade-lab', labId: lab.id, input, findings, aiFeedback: !guideOff },
        guideMode,
      )
      setGrade(g)
      if (g.ok) saveBest(lab.id, g.score)
    } finally { setBusy(false) }
  }

  const nextHint = async () => {
    setHintBusy(true)
    try {
      const res = await fetch('/api/soc/academy/labs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-btd-guide-mode': guideMode },
        body: JSON.stringify({ action: 'hint', labId: lab.id, hintIndex: hints.length }),
      })
      const data = (await res.json()) as { ok: boolean; hint?: string; error?: string }
      setHints((h) => [...h, data.ok && data.hint ? data.hint : (data.error ?? `Hint request failed (HTTP ${res.status}).`)])
    } catch {
      setHints((h) => [...h, 'Network error fetching hint — try again in a moment.'])
    } finally { setHintBusy(false) }
  }

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="flex min-h-[44px] items-center gap-1 text-[12px] font-semibold text-sd-cobalt-text">
        <ChevronLeft className="h-4 w-4" /> All labs &amp; capstones
      </button>
      <Panel title={`${lab.title} · ${lab.toolLabel}`}>
        <div className="space-y-3">
          <p className="flex flex-wrap items-center gap-2 text-[11.5px] text-sd-sec-mid">
            <span>{lab.course}</span><span>·</span><span>{lab.level}</span><span>·</span>
            <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> ~{lab.minutes} min</span><span>·</span>
            <span>Dataset: {dataset.label} — {dataset.rows.length} records, simulated</span>
          </p>
          <p className="text-[13px] leading-relaxed text-sd-ink-2">{lab.brief}</p>
          <ul className="list-disc space-y-1 pl-5 text-[12.5px] text-sd-sec">
            {lab.objectives.map((o) => <li key={o}>{o}</li>)}
          </ul>
          {guideOff ? (
            <p className="flex items-start gap-2 rounded-lg border border-sd-line bg-sd-base/60 px-3 py-2 text-[12px] text-sd-sec">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              Guide is OFF: starter query/command, hints, and AI coaching are hidden in this lab. You still get your score and check debrief after submitting.
            </p>
          ) : (
            <div className="space-y-2">
              {hints.map((h, i) => (
                <p key={i} className="flex items-start gap-2 rounded-lg border border-sd-line bg-sd-base/60 px-3 py-2 text-[12px] text-sd-sec">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-sd-cobalt-text" /> {h}
                </p>
              ))}
              {hints.length < 3 ? (
                <button disabled={hintBusy} onClick={() => void nextHint()} className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-sd-line px-3 py-1.5 text-[12px] font-semibold text-sd-ink hover:border-sd-cobalt/60 disabled:opacity-50">
                  <Lightbulb className="h-3.5 w-3.5 text-sd-cobalt-text" /> {hintBusy ? 'Loading hint…' : hints.length ? 'Next hint' : 'Get a hint'}
                </button>
              ) : null}
            </div>
          )}
        </div>
      </Panel>

      {isShell ? (
        <Panel title="Lab VM terminal (simulated)">
          <div ref={termRef} className="max-h-72 overflow-y-auto rounded-lg bg-sd-base p-3 font-mono text-[12px] leading-relaxed text-sd-ink-2">
            {termLines.map((l, i) => <div key={i} className="whitespace-pre-wrap">{l}</div>)}
          </div>
          <div className="mt-2 flex gap-2">
            <span className="flex items-center font-mono text-[12px] text-sd-sec-mid">{vm.cwd}$</span>
            <input
              value={termCmd} onChange={(e) => setTermCmd(e.target.value)}
              onKeyDown={onTermKey}
              placeholder="ls /cases (↑/↓ for history)" aria-label="Terminal command"
              className="min-w-0 flex-1 rounded-lg border border-sd-line bg-sd-surface px-3 py-2 font-mono text-[12.5px] text-sd-ink outline-none focus:border-sd-cobalt/60"
            />
            <button onClick={execTerm} className="flex items-center gap-1.5 rounded-lg bg-sd-cobalt-btn px-3 py-2 text-[12px] font-semibold text-sd-on-cobalt">
              <TerminalSquare className="h-4 w-4" /> Run
            </button>
          </div>
          <p className="mt-2 text-[11.5px] text-sd-sec-mid">Commands you run are collected below as your submission transcript — use ↑/↓ for command history and edit before submitting if needed.</p>
        </Panel>
      ) : null}

      <Panel title={isShell ? 'Submission transcript' : 'Your query / rule'}>
        {!isShell && schemaCols.length ? (
          <details className="mb-2 rounded-lg border border-sd-line bg-sd-base/40 px-3 py-2">
            <summary className="flex min-h-[32px] cursor-pointer items-center text-[12px] font-semibold text-sd-ink">
              Schema explorer — {dataset.table}{dataset.schemaNote ? ` · ${dataset.schemaNote}` : ''} ({schemaCols.length} columns)
            </summary>
            <div className="mt-1 overflow-x-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead><tr className="border-b border-sd-line text-sd-sec-mid"><th className="px-2 py-1">Column</th><th className="px-2 py-1">Type</th><th className="px-2 py-1">Distinct</th>{guideOff ? null : <th className="px-2 py-1">Example value</th>}</tr></thead>
                <tbody>
                  {schemaInfo.map((info) => (
                    <tr key={info.col} className="border-b border-sd-line/40 last:border-0">
                      <td className="px-2 py-1 text-sd-ink-2">{info.col}</td>
                      <td className="px-2 py-1 text-sd-sec">{info.type}</td>
                      <td className="px-2 py-1 text-sd-sec">{info.distinct}</td>
                      {guideOff ? null : <td className="max-w-[260px] truncate px-2 py-1 text-sd-sec-mid" title={info.sample}>{info.sample}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-1 text-[11px] text-sd-sec-mid">
              {guideOff
                ? 'Guide OFF: column names, types and distinct counts only — no example values, hints or starter.'
                : 'Click a column chip below to insert it into your query.'}
            </p>
          </details>
        ) : null}
        {!isShell && schemaCols.length ? (
          <div className="mb-2 flex flex-wrap items-center gap-1">
            <span className="mr-1 font-mono text-[10px] font-bold uppercase tracking-wide text-sd-sec-dim">Columns:</span>
            {schemaCols.map((col) => (
              <button
                key={col} type="button" onClick={() => insertSnippet(col)}
                className="min-h-[32px] rounded border border-sd-line bg-sd-base/60 px-2 py-1 font-mono text-[10.5px] text-sd-sec hover:border-sd-cobalt/50 hover:text-sd-ink"
                title={`Insert column "${col}"`}
              >
                {col}
              </button>
            ))}
          </div>
        ) : null}
        {opSnippets.length ? (
          <div className="mb-2 flex flex-wrap items-center gap-1">
            <span className="mr-1 font-mono text-[10px] font-bold uppercase tracking-wide text-sd-sec-dim">Operators:</span>
            {opSnippets.map((op) => (
              <button
                key={op} type="button" onClick={() => insertSnippet(op)}
                className="min-h-[32px] rounded border border-sd-cobalt/30 bg-sd-cobalt/5 px-2 py-1 font-mono text-[10.5px] text-sd-cobalt-text hover:bg-sd-cobalt/15"
                title={`Insert "${op.trim()}"`}
              >
                {op.trim()}
              </button>
            ))}
          </div>
        ) : null}
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !isShell) { e.preventDefault(); execQuery() } }}
          rows={isShell ? 5 : 8} spellCheck={false}
          aria-label="Lab submission"
          className="w-full rounded-lg border border-sd-line bg-sd-surface px-3 py-2 font-mono text-[12.5px] leading-relaxed text-sd-ink outline-none focus:border-sd-cobalt/60"
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            onClick={execQuery}
            className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-sd-line px-3 py-2 text-[12px] font-semibold text-sd-ink hover:border-sd-cobalt/60"
          >
            <Play className="h-4 w-4 text-sd-cobalt-text" /> Run in lab VM
            {!isShell ? <span className="ml-1 hidden font-mono text-[10px] text-sd-sec-dim sm:inline">Ctrl+Enter</span> : null}
          </button>
          {!guideOff && lab.starter ? (
            <button
              type="button"
              onClick={() => { setInput(lab.starter); setRun(null) }}
              className="flex items-center gap-1 rounded-lg border border-sd-line px-2.5 py-2 text-[12px] font-semibold text-sd-sec hover:border-sd-cobalt/60 hover:text-sd-ink"
              title="Restore the starter template"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset starter
            </button>
          ) : null}
          {lab.tool === 'sigma' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  const res = convertSigmaToQuery(input, 'spl')
                  setCopiedTranspiled(false)
                  setTranspiled({ label: 'Transpiled Splunk SPL', text: res.ok ? res.query : res.error })
                }}
                className="rounded-lg border border-sd-line px-3 py-2 text-[12px] font-semibold text-sd-sec hover:border-sd-cobalt/60 hover:text-sd-ink"
              >
                Convert → SPL
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = convertSigmaToQuery(input, 'kql')
                  setCopiedTranspiled(false)
                  setTranspiled({ label: 'Transpiled Sentinel KQL', text: res.ok ? res.query : res.error })
                }}
                className="rounded-lg border border-sd-line px-3 py-2 text-[12px] font-semibold text-sd-sec hover:border-sd-cobalt/60 hover:text-sd-ink"
              >
                Convert → KQL
              </button>
            </>
          ) : null}
        </div>
        {transpiled ? (
          <div className="mt-3 rounded-lg border border-sd-line bg-sd-base/60 p-3">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-wide text-sd-cobalt-text">{transpiled.label}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(transpiled.text)
                    setCopiedTranspiled(true)
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-sd-sec hover:text-sd-ink"
                >
                  <Copy className="h-3 w-3" /> {copiedTranspiled ? 'Copied' : 'Copy'}
                </button>
                <button type="button" onClick={() => setTranspiled(null)} className="text-[11px] text-sd-sec-mid hover:text-sd-ink">Hide</button>
              </div>
            </div>
            <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[11.5px] leading-relaxed text-sd-ink-2">{transpiled.text}</pre>
          </div>
        ) : null}
        {run ? <div className="mt-3 space-y-2"><p className="font-mono text-[11.5px] text-sd-sec-mid" aria-live="polite">{run.summary}</p><ResultTable run={run} /></div> : null}
      </Panel>

      <Panel title="Findings">
        <p className="mb-2 text-[12.5px] text-sd-sec">{lab.findingsPrompt}</p>
        <textarea
          value={findings} onChange={(e) => setFindings(e.target.value)} rows={5}
          aria-label="Lab findings" placeholder="Write what you found, with the evidence…"
          className="w-full rounded-lg border border-sd-line bg-sd-surface px-3 py-2 text-[13px] leading-relaxed text-sd-ink outline-none focus:border-sd-cobalt/60"
        />
        <p className="mt-1 text-[11px] text-sd-sec-mid" aria-live="polite">
          {draftSavedAt ? `Draft autosaved on this device at ${draftSavedAt} (per lab, per Guide mode).` : 'Draft autosaves on this device as you type.'}
        </p>
        <button
          onClick={() => void submit()} disabled={busy}
          className="mt-3 flex min-h-[44px] items-center gap-1.5 rounded-lg bg-sd-cobalt-btn px-4 py-2 text-[12.5px] font-semibold text-sd-on-cobalt disabled:opacity-50"
        >
          <Send className="h-4 w-4" /> {busy ? 'Grading…' : 'Submit for grading'}
        </button>
        {grade ? <div className="mt-4"><GradeBlock grade={grade} /></div> : null}
      </Panel>
    </div>
  )
}

function CapstoneRunner({ capstone, guideOff, guideMode, onBack }: { capstone: AcademyCapstone; guideOff: boolean; guideMode: string; onBack: () => void }) {
  const practiceDraftKey = `capstone:${capstone.id}:practice:${guideOff ? 'off' : 'on'}`
  const [report, setReport] = useState(() => loadDraft(practiceDraftKey) ?? '')
  const [templateId, setTemplateId] = useState(REPORT_TEMPLATES[0].id)
  const [grade, setGrade] = useState<GradeResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [certMode, setCertMode] = useState(false)
  const [attemptToken, setAttemptToken] = useState<string | null>(null)
  const [deadlineAt, setDeadlineAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [attemptError, setAttemptError] = useState('')
  const words = useMemo(() => report.trim().split(/\s+/).filter(Boolean).length, [report])
  const draftSavedAt = useAutosave(
    certMode ? `capstone:${capstone.id}:cert` : practiceDraftKey,
    report,
  )
  useEffect(() => {
    if (!deadlineAt) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [deadlineAt])
  const remainingSec = deadlineAt ? Math.max(0, Math.round((deadlineAt - now) / 1000)) : null
  const startTimed = async () => {
    setBusy(true); setAttemptError('')
    try {
      const res = await fetch('/api/soc/academy/labs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-btd-guide-mode': 'off' },
        body: JSON.stringify({ action: 'start-capstone', capstoneId: capstone.id }),
      })
      const data = (await res.json()) as { ok: boolean; attemptToken?: string; deadlineAt?: number; error?: string }
      if (data.ok && data.attemptToken && data.deadlineAt) {
        // Practice text must not carry into the timed attempt:
        // stash it under the practice key and start the cert
        // report blank (restoring only a previous cert draft).
        saveDraft(practiceDraftKey, report)
        setReport(loadDraft(`capstone:${capstone.id}:cert`) ?? '')
        setAttemptToken(data.attemptToken); setDeadlineAt(data.deadlineAt); setCertMode(true); setGrade(null)
      } else setAttemptError(data.error ?? `Could not start the timed attempt (HTTP ${res.status}).`)
    } catch {
      setAttemptError('Network error starting timed attempt — retry in a moment.')
    } finally { setBusy(false) }
  }
  const submit = async () => {
    setBusy(true)
    try {
      const g = await postLabs(
        certMode
          ? { action: 'grade-capstone', capstoneId: capstone.id, report, certGate: true, attemptToken: attemptToken ?? '' }
          : { action: 'grade-capstone', capstoneId: capstone.id, report, aiFeedback: !guideOff },
        certMode ? 'off' : guideMode,
      )
      setGrade(g)
      if (g.ok) saveBest(capstone.id, g.score)
      if (certMode && g.ok) {
        // Token is single-use server-side; clear client handle and
        // the cert draft, then restore the practice draft.
        saveDraft(`capstone:${capstone.id}:cert`, '')
        setCertMode(false)
        setAttemptToken(null)
        setDeadlineAt(null)
        setReport(loadDraft(practiceDraftKey) ?? '')
      }
    } finally { setBusy(false) }
  }
  return (
    <div className="space-y-4">
      <button onClick={onBack} className="flex min-h-[44px] items-center gap-1 text-[12px] font-semibold text-sd-cobalt-text">
        <ChevronLeft className="h-4 w-4" /> All labs &amp; capstones
      </button>
      <Panel title={capstone.title}>
        <div className="space-y-3">
          <p className="text-[11.5px] text-sd-sec-mid">{capstone.course} · {capstone.level} · ~{capstone.hours} hours practice · timed gate {capstone.timedMinutes} minutes · pass mark {capstone.passMark}/100 · simulated evidence</p>
          <p className="text-[13px] leading-relaxed text-sd-ink-2">{capstone.brief}</p>
          {capstone.stages?.length ? (
            <div>
              <h4 className="mb-1.5 text-[12px] font-bold text-sd-ink">Investigation stages ({capstone.stages.length})</h4>
              <ol className="grid gap-2 sm:grid-cols-2">
                {capstone.stages.map((st, idx) => (
                  <li key={st.id} className="rounded-lg border border-sd-line bg-sd-surface px-3 py-2">
                    <div className="font-mono text-[10.5px] font-bold text-sd-cobalt-text">STAGE {idx + 1}</div>
                    <div className="text-[12.5px] font-semibold text-sd-ink">{st.title.replace(/^Stage\s+\d+:\s*/i, '')}</div>
                    {!certMode && !guideOff ? <p className="mt-0.5 text-[11.5px] leading-snug text-sd-sec">{st.focus}</p> : null}
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <h4 className="mb-1.5 text-[12px] font-bold text-sd-ink">Evidence pack</h4>
              <ul className="list-disc space-y-1 pl-5 text-[12.5px] text-sd-sec">{capstone.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
            </div>
            <div>
              <h4 className="mb-1.5 text-[12px] font-bold text-sd-ink">Deliverable sections</h4>
              <ul className="list-disc space-y-1 pl-5 text-[12.5px] text-sd-sec">{capstone.deliverable.map((d) => <li key={d}>{d}</li>)}</ul>
            </div>
          </div>
          <div>
            <h4 className="mb-1.5 text-[12px] font-bold text-sd-ink">Grading rubric</h4>
            <ul className="space-y-1.5">
              {capstone.rubric.map((r) => (
                <li key={r.id} className="flex flex-wrap items-baseline gap-2 text-[12.5px] text-sd-sec">
                  <span className="rounded bg-sd-line/70 px-1.5 py-px font-mono text-[10.5px] font-bold text-sd-ink">{r.weight}%</span>
                  <span className="font-semibold text-sd-ink-2">{r.label}</span>
                  {!certMode && !guideOff ? <span className="text-sd-sec-mid">{r.guidance}</span> : null}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-sd-line bg-sd-base/60 px-3 py-3">
            <p className="text-[12.5px] font-semibold text-sd-ink">Certification gate — timed practical</p>
            <p className="mt-1 text-[12px] leading-relaxed text-sd-sec">
              Passing this capstone in a timed, Guide-OFF attempt ({capstone.timedMinutes} minutes, minimum 300 words,
              semantic rubric grading with keyword-stuffing detection) satisfies the {capstone.trackCode} course capstone
              requirement for certification. Practice submissions below do not count toward the gate.
            </p>
            {certMode && remainingSec !== null ? (
              <p className="mt-2 font-mono text-[13px] font-bold text-sd-ink">
                Timed attempt running — {Math.floor(remainingSec / 60)}:{String(remainingSec % 60).padStart(2, '0')} remaining · Guide OFF
              </p>
            ) : (
              <button onClick={() => void startTimed()} disabled={busy}
                className="mt-2 flex min-h-[44px] items-center gap-1.5 rounded-lg bg-sd-cobalt-btn px-3 py-2 text-[12px] font-semibold text-sd-on-cobalt disabled:opacity-50">
                <Clock className="h-4 w-4" /> Start timed certification attempt
              </button>
            )}
            {attemptError ? <p className="mt-2 text-[12px] text-sd-sec">{attemptError}</p> : null}
          </div>
          {guideOff && !certMode ? (
            <p className="flex items-start gap-2 rounded-lg border border-sd-line bg-sd-base/60 px-3 py-2 text-[12px] text-sd-sec">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              Guide is OFF: no AI coaching on this capstone. Rubric scoring and the check debrief still run after you submit.
            </p>
          ) : null}
        </div>
      </Panel>
      <Panel title={certMode ? 'Your timed certification report' : 'Your report (practice)'}>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <label className="text-[11.5px] font-medium text-sd-sec" htmlFor="capstone-report-template">Report template</label>
          <select
            id="capstone-report-template"
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value as typeof templateId)}
            className="min-h-[44px] rounded-md border border-sd-line bg-sd-surface px-2 py-1.5 text-[12px] text-sd-ink outline-none focus:border-sd-cobalt/60"
          >
            {REPORT_TEMPLATES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <button
            type="button"
            onClick={() => setReport((current) => {
              const skeleton = buildReportSkeleton(templateId, guideOff || certMode)
              return current.trim() ? `${current.trimEnd()}\n\n${skeleton}` : skeleton
            })}
            className="min-h-[44px] rounded-md border border-sd-line bg-sd-surface px-2.5 py-1.5 text-[12px] font-medium text-sd-ink transition-colors hover:border-sd-cobalt/60"
          >
            Insert {guideOff || certMode ? 'headings only' : 'template skeleton'}
          </button>
          <span className="text-[11px] text-sd-sec-mid" aria-live="polite">
            {guideOff || certMode ? 'Guide OFF: prompts and checklist withheld.' : 'Guide ON: prompts and checklist included.'}
            {draftSavedAt ? ` Draft autosaved ${draftSavedAt}.` : ''}
          </span>
        </div>
        <textarea
          value={report} onChange={(e) => setReport(e.target.value)} rows={16}
          aria-label="Capstone report"
          placeholder={'Executive summary\n…\n\nTimeline\n…\n\nEvidence\n…'}
          className="w-full rounded-lg border border-sd-line bg-sd-surface px-3 py-2 text-[13px] leading-relaxed text-sd-ink outline-none focus:border-sd-cobalt/60"
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button
            onClick={() => void submit()} disabled={busy}
            className="flex min-h-[44px] items-center gap-1.5 rounded-lg bg-sd-cobalt-btn px-4 py-2 text-[12.5px] font-semibold text-sd-on-cobalt disabled:opacity-50"
          >
            <Send className="h-4 w-4" /> {busy ? 'Grading…' : certMode ? 'Submit timed attempt for grading' : 'Submit report for grading'}
          </button>
          <span className="text-[11.5px] text-sd-sec-mid">{words} words (minimum {certMode ? 300 : 150} for evidence scoring)</span>
        </div>
        {grade ? <div className="mt-4"><GradeBlock grade={grade} /></div> : null}
      </Panel>
    </div>
  )
}

export function AcademyLabsPanel() {
  const { guideMode } = useSoc(useShallow((s) => ({ guideMode: s.guideMode })))
  const guideOff = guideMode === 'solo' || guideMode === 'review'
  const [labId, setLabId] = useState<string | null>(null)
  const [packId, setPackId] = useState<string | null>(null)
  const [capstoneId, setCapstoneId] = useState<string | null>(null)
  const [section, setSection] = useState<'all' | 'labs' | 'packs' | 'capstones'>('all')
  const [best, setBest] = useState<Record<string, number>>(() => (typeof window === 'undefined' ? {} : loadBest()))
  const [packBest, setPackBest] = useState<Record<string, number>>(() => (typeof window === 'undefined' ? {} : loadPackBest()))
  const [courseFilter, setCourseFilter] = useState('All courses')
  const [labSearch, setLabSearch] = useState('')

  const lab = ACADEMY_LABS.find((l) => l.id === labId)
  if (lab) return <LabRunner key={`${lab.id}:${guideOff}`} lab={lab} guideOff={guideOff} guideMode={guideMode} onBack={() => { setLabId(null); setBest(loadBest()) }} />
  const pack = ARTIFACT_PACKS.find((p) => p.id === packId)
  if (pack) return <ArtifactPackRunner pack={pack} guideMode={guideMode} onBack={() => { setPackId(null); setPackBest(loadPackBest()) }} />
  const capstone = ACADEMY_CAPSTONES.find((c) => c.id === capstoneId)
  if (capstone) return <CapstoneRunner key={`${capstone.id}:${guideOff}`} capstone={capstone} guideOff={guideOff} guideMode={guideMode} onBack={() => { setCapstoneId(null); setBest(loadBest()) }} />

  const totalPackTasks = ARTIFACT_PACKS.reduce((s, p) => s + p.tasks.length, 0)

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-sd-line bg-sd-surface px-4 py-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-[15px] font-bold text-sd-ink">
              <FlaskConical className="h-4.5 w-4.5 text-sd-cobalt-text" /> Labs, Artifact Packs &amp; Capstones
            </h2>
            <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-sd-sec-mid">
              {LAB_TOTALS.labs} executable VM labs ({Math.round(LAB_TOTALS.labMinutes / 60 * 10) / 10} hours),{' '}
              {ARTIFACT_PACKS.length} forensic artifact packs ({totalPackTasks} graded tasks across simulated evidence files),
              and {LAB_TOTALS.capstones} timed practical capstones gating certification ({LAB_TOTALS.capstoneHours} hours practice).
              Everything is simulated training data — no real host, network or SIEM is touched.{' '}
              {guideOff
                ? 'Guide is OFF: zero hints and zero AI coaching; grading debrief only after you submit.'
                : 'Guide is ON: hints and AI feedback are available inside VM labs (artifact packs are always Guide OFF).'}
              {' '}Best scores are kept on this device.
            </p>
          </div>
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Labs section filter">
            {([
              ['all', 'All'],
              ['labs', `VM Labs (${ACADEMY_LABS.length})`],
              ['packs', `Artifact Packs (${ARTIFACT_PACKS.length})`],
              ['capstones', `Capstones (${ACADEMY_CAPSTONES.length})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={section === key}
                onClick={() => setSection(key)}
                className={cn(
                  'min-h-[40px] rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors',
                  section === key
                    ? 'border-sd-cobalt bg-sd-cobalt/12 font-semibold text-sd-cobalt-text'
                    : 'border-sd-line bg-sd-base text-sd-sec hover:text-sd-ink',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {section === 'all' || section === 'labs' ? (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-sd-ink"><TerminalSquare className="h-4 w-4 text-sd-cobalt-text" /> Hands-on labs</h3>
          <div className="mb-3 flex flex-wrap gap-2">
            <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} aria-label="Filter labs by course"
              className="rounded-lg border border-sd-line bg-sd-surface px-3 py-2 text-[12.5px] text-sd-ink outline-none focus:border-sd-cobalt/60">
              {['All courses', ...Array.from(new Set(ACADEMY_LABS.map((l) => l.course)))].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input value={labSearch} onChange={(e) => setLabSearch(e.target.value)} placeholder="Search labs (tool, topic…)" aria-label="Search labs"
              className="min-w-48 flex-1 rounded-lg border border-sd-line bg-sd-surface px-3 py-2 text-[12.5px] text-sd-ink outline-none focus:border-sd-cobalt/60" />
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {ACADEMY_LABS.filter((l) => (courseFilter === 'All courses' || l.course === courseFilter)
              && (!labSearch.trim() || `${l.title} ${l.toolLabel} ${l.brief}`.toLowerCase().includes(labSearch.trim().toLowerCase()))).map((l) => (
              <button key={l.id} onClick={() => setLabId(l.id)} className="rounded-lg border border-sd-line bg-sd-surface p-4 text-left transition-colors hover:border-sd-cobalt/60">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-sd-cobalt-btn px-1.5 py-px font-mono text-[10px] font-bold uppercase text-sd-on-cobalt">{l.toolLabel}</span>
                  <span className="rounded bg-sd-line/70 px-1.5 py-px font-mono text-[10px] uppercase text-sd-sec">{l.level}</span>
                  {best[l.id] !== undefined ? <span className="rounded bg-sd-mint/10 px-1.5 py-px font-mono text-[10px] font-bold text-sd-mint-text">best {best[l.id]}/100</span> : null}
                </div>
                <div className="mt-2 text-[13.5px] font-semibold text-sd-ink">{l.title}</div>
                <p className="mt-1 line-clamp-3 text-[12px] leading-relaxed text-sd-sec-mid">{l.brief}</p>
                <p className="mt-2 flex items-center gap-1 text-[11px] text-sd-sec-dim"><Clock className="h-3.5 w-3.5" /> ~{l.minutes} min · {l.course}</p>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {section === 'all' || section === 'packs' ? (
        <ArtifactPacksSection onSelectPack={setPackId} best={packBest} />
      ) : null}

      {section === 'all' || section === 'capstones' ? (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-sd-ink"><Award className="h-4 w-4 text-sd-cobalt-text" /> Practical capstones (timed certification gate)</h3>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {ACADEMY_CAPSTONES.map((cap) => (
              <button key={cap.id} onClick={() => setCapstoneId(cap.id)} className="rounded-lg border border-sd-line bg-sd-surface p-4 text-left transition-colors hover:border-sd-cobalt/60">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-sd-line/70 px-1.5 py-px font-mono text-[10px] uppercase text-sd-sec">{cap.level}</span>
                  <span className="rounded bg-sd-line/70 px-1.5 py-px font-mono text-[10px] uppercase text-sd-sec">pass {cap.passMark}/100 · timed {cap.timedMinutes} min · {cap.trackCode} gate</span>
                  {best[cap.id] !== undefined ? <span className="rounded bg-sd-mint/10 px-1.5 py-px font-mono text-[10px] font-bold text-sd-mint-text">best {best[cap.id]}/100</span> : null}
                </div>
                <div className="mt-2 text-[13.5px] font-semibold text-sd-ink">{cap.title}</div>
                <p className="mt-1 line-clamp-3 text-[12px] leading-relaxed text-sd-sec-mid">{cap.brief}</p>
                <p className="mt-2 flex items-center gap-1 text-[11px] text-sd-sec-dim"><Clock className="h-3.5 w-3.5" /> ~{cap.hours} hours · {cap.course}</p>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <Panel title="Syllabus weights, lab hours and certification mapping">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px]">
            <thead>
              <tr className="border-b border-sd-line text-sd-sec-mid">
                <th className="px-2 py-1.5 font-semibold">Course</th>
                <th className="px-2 py-1.5 font-semibold">Lessons</th>
                <th className="px-2 py-1.5 font-semibold">Labs</th>
                <th className="px-2 py-1.5 font-semibold">Capstone</th>
                <th className="px-2 py-1.5 font-semibold">Exam</th>
                <th className="px-2 py-1.5 font-semibold">Lab hours</th>
                <th className="px-2 py-1.5 font-semibold">Certification mapping</th>
              </tr>
            </thead>
            <tbody>
              {SYLLABUS.map((row) => (
                <tr key={row.course} className="border-b border-sd-line/50 last:border-0">
                  <td className="px-2 py-2 font-medium text-sd-ink-2">{row.course}</td>
                  <td className="px-2 py-2 font-mono text-sd-sec">{row.lessonWeight}%</td>
                  <td className="px-2 py-2 font-mono text-sd-sec">{row.labWeight}%</td>
                  <td className="px-2 py-2 font-mono text-sd-sec">{row.capstoneWeight}%</td>
                  <td className="px-2 py-2 font-mono text-sd-sec">{row.examWeight}%</td>
                  <td className="px-2 py-2 font-mono text-sd-sec">{row.labHours}h + {row.capstoneHours}h capstone</td>
                  <td className="px-2 py-2 text-sd-sec">{row.certMapping.join(' · ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-sd-sec-dim">
          Weights show how each course grade is composed across lessons, labs, capstone and exam. Certification mapping is
          aligned practice against published exam objectives — BlueTeamDeck is not the exam vendor and passing here does not
          award any external certification.
        </p>
      </Panel>
    </div>
  )
}
