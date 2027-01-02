'use client'

// ============================================================
// Forensic Artifact Packs Workbench — Interactive VM Evidence
// Explorer + Safe In-Pack Shell + Server-Graded Task Sheet.
//
// CONTRACT:
//   • Uses client-safe ARTIFACT_PACKS ONLY (never imports -server).
//   • Guide OFF enforced: zero hints, zero suggested commands,
//     zero coaching pre-submission or on graded packs.
//   • All files are synthetic (.example, RFC 5737 IPs).
//   • Grading runs exclusively on POST /api/soc/academy/labs
//     (action: "grade-pack"). Device-local best scores stored
//     in localStorage and clearly labelled.
//   • Strict sd-* Signal Desk tokens (zero hardcoded hex).
// ============================================================

import { useMemo, useRef, useState } from 'react'
import {
  CheckCircle2, ChevronLeft, Copy, FileText, FolderOpen,
  Package, Search, Send, Shield, TerminalSquare, XCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  ARTIFACT_PACKS,
  type ArtifactPack,
  type ArtifactPackFile,
} from '@/lib/soc/academy-artifact-packs'
import { Panel } from '../bits'

export interface ArtifactPackGradeResult {
  ok: boolean
  error?: string
  packId?: string
  score: number
  maxScore: number
  pct: number
  passed: boolean
  perTask: Array<{ taskId: string; correct: boolean; points: number; earned: number }>
  guideOff?: boolean
}

const PACK_BEST_KEY = 'btd-academy-artifact-packs-best'

function loadPackBest(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(PACK_BEST_KEY) ?? '{}') as Record<string, number>
  } catch {
    return {}
  }
}

function savePackBest(id: string, pct: number) {
  try {
    const cur = loadPackBest()
    if ((cur[id] ?? -1) < pct) {
      cur[id] = pct
      localStorage.setItem(PACK_BEST_KEY, JSON.stringify(cur))
    }
  } catch { /* device-local only */ }
}

/** Pure, sandboxed shell operating solely over one pack's synthetic vm.files. */
export function runPackShell(
  command: string,
  files: ArtifactPackFile[],
): { output: string; clear?: boolean } {
  const raw = command.trim()
  if (!raw) return { output: '' }
  const tokens = (raw.match(/(?:[^\s"]+|"[^"]*")+/g) ?? []).map((t) => t.replace(/^"(.*)"$/, '$1'))
  const bin = (tokens[0] ?? '').toLowerCase()
  const rest = tokens.slice(1)

  const findFile = (target: string | undefined) => {
    if (!target) return undefined
    const norm = target.replace(/^\/+/, '').toLowerCase()
    return files.find((f) => f.path.toLowerCase() === norm || f.path.toLowerCase().endsWith(`/${norm}`))
  }

  if (bin === 'clear') return { output: '', clear: true }
  if (bin === 'help') {
    return {
      output: 'Available commands: ls, find, cat <path>, grep [-i] <term> [path], head [-n N] <path>, tail [-n N] <path>, wc [-l] <path>, sort <path>, clear',
    }
  }
  if (bin === 'ls' || bin === 'find') {
    const filter = rest[0]?.toLowerCase()
    const list = files
      .map((f) => f.path)
      .filter((p) => !filter || p.toLowerCase().includes(filter))
    return { output: list.length ? list.join('\n') : '(no matching files)' }
  }
  if (bin === 'cat') {
    const f = findFile(rest[0])
    if (!f) return { output: `cat: ${rest[0] ?? ''}: No such file in pack VM` }
    return { output: f.content }
  }
  if (bin === 'head' || bin === 'tail') {
    let n = 10
    let target = rest[0]
    if (rest[0] === '-n' && rest[1]) {
      n = Math.min(200, Math.max(1, Number.parseInt(rest[1], 10) || 10))
      target = rest[2]
    }
    const f = findFile(target)
    if (!f) return { output: `${bin}: ${target ?? ''}: No such file in pack VM` }
    const lines = f.content.split('\n')
    return { output: (bin === 'head' ? lines.slice(0, n) : lines.slice(-n)).join('\n') }
  }
  if (bin === 'wc') {
    const target = rest[0] === '-l' ? rest[1] : rest[0]
    const f = findFile(target)
    if (!f) return { output: `wc: ${target ?? ''}: No such file in pack VM` }
    const lines = f.content.split('\n').length
    const words = f.content.trim().split(/\s+/).filter(Boolean).length
    if (rest[0] === '-l') return { output: `${lines} ${f.path}` }
    return { output: `${lines} lines  ${words} words  ${f.content.length} bytes  ${f.path}` }
  }
  if (bin === 'sort') {
    const target = rest[0]
    const f = findFile(target)
    if (!f) return { output: `sort: ${target ?? ''}: No such file in pack VM` }
    return { output: [...f.content.split('\n')].sort((a, b) => a.localeCompare(b)).join('\n') }
  }
  if (bin === 'grep') {
    let icase = false
    const args = [...rest]
    if (args[0] === '-i') {
      icase = true
      args.shift()
    }
    const pattern = args[0]
    const fileArg = args[1]
    if (!pattern) return { output: 'usage: grep [-i] <term> [path]' }
    const needle = icase ? pattern.toLowerCase() : pattern
    const targets = fileArg ? [findFile(fileArg)].filter(Boolean) as ArtifactPackFile[] : files
    if (!targets.length) return { output: `grep: ${fileArg}: No such file in pack VM` }
    const hits: string[] = []
    for (const f of targets) {
      f.content.split('\n').forEach((line, idx) => {
        const hay = icase ? line.toLowerCase() : line
        if (hay.includes(needle)) hits.push(`${f.path}:${idx + 1}: ${line}`)
      })
    }
    return { output: hits.length ? hits.join('\n') : '(0 matching lines)' }
  }
  return { output: `${bin}: unsupported in artifact VM shell (type "help" for available commands)` }
}

export function ArtifactPackRunner({
  pack,
  guideMode,
  onBack,
}: {
  pack: ArtifactPack
  guideMode: string
  onBack: () => void
}) {
  const [activePath, setActivePath] = useState(pack.vm.files[0]?.path ?? '')
  const [cmd, setCmd] = useState('')
  const [termLog, setTermLog] = useState<Array<{ cmd: string; out: string }>>([])
  const [history, setHistory] = useState<string[]>([])
  const [histIdx, setHistIdx] = useState<number>(-1)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [grade, setGrade] = useState<ArtifactPackGradeResult | null>(null)
  const [copied, setCopied] = useState(false)
  const termEndRef = useRef<HTMLDivElement | null>(null)

  const activeFile = pack.vm.files.find((f) => f.path === activePath) ?? pack.vm.files[0]
  const totalPts = pack.tasks.reduce((s, t) => s + t.points, 0)
  const filledCount = pack.tasks.filter((t) => (answers[t.id] ?? '').trim().length > 0).length

  const execCommand = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = cmd.trim()
    if (!trimmed) return
    const res = runPackShell(trimmed, pack.vm.files)
    if (res.clear) {
      setTermLog([])
    } else {
      setTermLog((prev) => [...prev, { cmd: trimmed, out: res.output }].slice(-40))
    }
    setHistory((prev) => [trimmed, ...prev].slice(0, 30))
    setHistIdx(-1)
    setCmd('')
    window.setTimeout(() => termEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 20)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' && history.length) {
      e.preventDefault()
      const next = Math.min(histIdx + 1, history.length - 1)
      setHistIdx(next)
      setCmd(history[next] ?? '')
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      const next = histIdx - 1
      setHistIdx(next)
      setCmd(next >= 0 ? (history[next] ?? '') : '')
    }
  }

  const submitPack = async () => {
    setBusy(true)
    try {
      const res = await fetch('/api/soc/academy/labs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-btd-guide-mode': guideMode },
        body: JSON.stringify({ action: 'grade-pack', packId: pack.id, answers }),
      })
      const data = (await res.json()) as ArtifactPackGradeResult
      setGrade(data)
      if (data.ok) savePackBest(pack.id, data.pct)
    } catch {
      setGrade({ ok: false, error: 'Grading request failed. Please retry.', score: 0, maxScore: totalPts, pct: 0, passed: false, perTask: [] })
    } finally {
      setBusy(false)
    }
  }

  const copyFile = () => {
    if (!activeFile) return
    void navigator.clipboard?.writeText(activeFile.content).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    }).catch(() => {})
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 rounded-md border border-sd-line bg-sd-surface px-2.5 py-1.5 text-[12px] font-medium text-sd-ink hover:border-sd-cobalt hover:text-sd-cobalt-text"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Back to Labs &amp; Capstones
        </button>
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <span className="rounded border border-sd-line bg-sd-surface px-2 py-0.5 text-sd-cobalt-text">{pack.trackCode}</span>
          <span className="rounded border border-sd-line bg-sd-surface px-2 py-0.5 text-sd-sec-mid">SIMULATED</span>
          <span className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-surface px-2 py-0.5 text-sd-sec-mid">
            <Shield className="h-3 w-3" aria-hidden /> Guide OFF (Graded)
          </span>
        </div>
      </div>

      <div className="rounded-lg border border-sd-line bg-sd-surface p-4">
        <h2 className="text-[15.5px] font-bold text-sd-ink">{pack.title}</h2>
        <p className="mt-1 text-[12px] text-sd-sec-mid">
          {pack.vm.imageLabel} · {pack.vm.files.length} evidence files · {pack.tasks.length} graded tasks ({totalPts} pts, 70% pass).
          No hints or suggested commands are provided while graded.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        {/* Left: Virtual Evidence Filesystem + Live Shell */}
        <div className="space-y-4">
          <Panel title="Evidence Filesystem (Simulated VM)">
            <div className="flex flex-wrap gap-1.5 border-b border-sd-line-soft pb-3">
              {pack.vm.files.map((f) => {
                const active = f.path === activeFile?.path
                return (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => setActivePath(f.path)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt',
                      active
                        ? 'border-sd-cobalt bg-sd-cobalt/12 font-semibold text-sd-cobalt-text'
                        : 'border-sd-line bg-sd-base text-sd-sec hover:text-sd-ink',
                    )}
                  >
                    <FileText className="h-3 w-3 shrink-0" aria-hidden />
                    {f.path}
                  </button>
                )
              })}
              {activeFile ? (
                <button
                  type="button"
                  onClick={copyFile}
                  className="ml-auto inline-flex items-center gap-1 rounded-md border border-sd-line bg-sd-surface2 px-2 py-1 font-mono text-[10px] text-sd-sec hover:text-sd-ink"
                >
                  <Copy className="h-3 w-3" aria-hidden /> {copied ? 'Copied' : 'Copy'}
                </button>
              ) : null}
            </div>
            {activeFile ? (
              <div className="mt-3 overflow-x-auto rounded-lg border border-sd-line bg-sd-base/80 p-3">
                <pre className="font-mono text-[11px] leading-relaxed text-sd-ink-2">
                  {activeFile.content.split('\n').map((line, i) => (
                    <div key={i} className="flex gap-3">
                      <span className="w-5 shrink-0 select-none text-right text-sd-sec-dim">{i + 1}</span>
                      <span className="whitespace-pre-wrap break-all">{line}</span>
                    </div>
                  ))}
                </pre>
              </div>
            ) : null}
          </Panel>

          <Panel title="Artifact VM Shell (ls, cat, grep, head, tail, wc, sort)">
            <div className="max-h-56 overflow-y-auto rounded-lg border border-sd-line bg-sd-base/90 p-3 font-mono text-[11px]">
              {termLog.length === 0 ? (
                <p className="text-sd-sec-dim">Ready. Type &quot;help&quot; to list available read-only shell commands.</p>
              ) : termLog.map((entry, idx) => (
                <div key={idx} className="mb-2 last:mb-0">
                  <div className="font-semibold text-sd-cobalt-text">$ {entry.cmd}</div>
                  <pre className="mt-0.5 whitespace-pre-wrap break-all text-sd-ink-2">{entry.out}</pre>
                </div>
              ))}
              <div ref={termEndRef} />
            </div>
            <form onSubmit={execCommand} className="mt-2.5 flex gap-2">
              <div className="relative flex-1">
                <TerminalSquare className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" aria-hidden />
                <input
                  value={cmd}
                  onChange={(e) => setCmd(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder="Enter command…"
                  aria-label="Artifact VM shell command"
                  className="h-8 w-full rounded-md border border-sd-line bg-sd-base pl-8 pr-2.5 font-mono text-[11.5px] text-sd-ink placeholder:text-sd-sec-dim outline-none focus:border-sd-cobalt"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-8 items-center rounded-md border border-sd-cobalt bg-sd-cobalt px-3 text-[11.5px] font-semibold text-sd-base hover:opacity-90"
              >
                Run
              </button>
            </form>
          </Panel>
        </div>

        {/* Right: Graded Task Sheet */}
        <Panel title={`Graded Tasks (${filledCount}/${pack.tasks.length} answered)`}>
          <div className="space-y-3">
            {pack.tasks.map((task, idx) => {
              const res = grade?.perTask.find((r) => r.taskId === task.id)
              return (
                <div
                  key={task.id}
                  className={cn(
                    'rounded-lg border p-3',
                    res
                      ? res.correct
                        ? 'border-sd-mint/45 bg-sd-mint/5'
                        : 'border-sd-accent/45 bg-sd-accent/5'
                      : 'border-sd-line bg-sd-base/50',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[12px] font-medium leading-snug text-sd-ink">
                      {idx + 1}. {task.prompt}
                    </span>
                    <span className="shrink-0 rounded bg-sd-surface2 px-1.5 py-0.5 font-mono text-[9.5px] text-sd-sec-mid">
                      {task.points} pts
                    </span>
                  </div>
                  <input
                    type={task.answerKind === 'number' ? 'text' : 'text'}
                    inputMode={task.answerKind === 'number' ? 'decimal' : 'text'}
                    value={answers[task.id] ?? ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [task.id]: e.target.value }))}
                    placeholder="Enter evidence value…"
                    aria-label={`Answer for task ${idx + 1}`}
                    className="mt-2 h-8 w-full rounded-md border border-sd-line bg-sd-surface px-2.5 font-mono text-[11.5px] text-sd-ink placeholder:text-sd-sec-dim outline-none focus:border-sd-cobalt"
                  />
                  {res ? (
                    <div className="mt-1.5 flex items-center gap-1.5 font-mono text-[10.5px]">
                      {res.correct ? (
                        <><CheckCircle2 className="h-3.5 w-3.5 text-sd-mint-text" aria-hidden /><span className="font-semibold text-sd-mint-text">Correct ({res.earned}/{res.points})</span></>
                      ) : (
                        <><XCircle className="h-3.5 w-3.5 text-sd-accent" aria-hidden /><span className="font-semibold text-sd-accent">Incorrect ({res.earned}/{res.points})</span></>
                      )}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-sd-line-soft pt-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void submitPack()}
              className="inline-flex items-center gap-1.5 rounded-md bg-sd-cobalt px-4 py-2 text-[12px] font-semibold text-sd-base transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden /> {busy ? 'Grading…' : 'Submit for server grading'}
            </button>
            <button
              type="button"
              onClick={() => { setAnswers({}); setGrade(null) }}
              className="rounded-md border border-sd-line bg-sd-surface2 px-3 py-2 text-[11.5px] text-sd-sec hover:text-sd-ink"
            >
              Reset
            </button>
          </div>

          {grade ? (
            <div className={cn(
              'mt-3 rounded-lg border p-3',
              !grade.ok
                ? 'border-sd-accent/45 bg-sd-accent/10 text-sd-ink'
                : grade.passed
                  ? 'border-sd-mint/45 bg-sd-mint/10 text-sd-ink'
                  : 'border-sd-line bg-sd-surface2 text-sd-ink',
            )}>
              {!grade.ok ? (
                <p className="text-[12px] text-sd-accent">{grade.error}</p>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {grade.passed ? <CheckCircle2 className="h-4 w-4 text-sd-mint-text" aria-hidden /> : <XCircle className="h-4 w-4 text-sd-accent" aria-hidden />}
                    <span className="text-[13px] font-bold">
                      {grade.passed ? 'Passed' : 'Not yet passed'} — {grade.pct}% ({grade.score}/{grade.maxScore} pts)
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-sd-sec-mid">server-graded · 70% pass</span>
                </div>
              )}
            </div>
          ) : null}
        </Panel>
      </div>
    </div>
  )
}

export function ArtifactPacksSection({
  onSelectPack,
  best,
}: {
  onSelectPack: (packId: string) => void
  best?: Record<string, number>
}) {
  const [trackFilter, setTrackFilter] = useState('ALL')
  const [query, setQuery] = useState('')
  const storedBest = useMemo(() => best ?? (typeof window === 'undefined' ? {} : loadPackBest()), [best])

  const tracks = useMemo(
    () => ['ALL', ...new Set(ARTIFACT_PACKS.map((p) => p.trackCode))],
    [],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return ARTIFACT_PACKS.filter((p) => {
      if (trackFilter !== 'ALL' && p.trackCode !== trackFilter) return false
      if (!q) return true
      return `${p.title} ${p.trackCode} ${p.vm.files.map((f) => f.path).join(' ')}`.toLowerCase().includes(q)
    })
  }, [trackFilter, query])

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold text-sd-ink">
          <Package className="h-4 w-4 text-sd-cobalt-text" aria-hidden /> Forensic Artifact Packs (Guide OFF · Server-graded)
        </h3>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-sd-sec-dim" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search packs or files…"
              aria-label="Search artifact packs"
              className="h-7 w-44 rounded-md border border-sd-line bg-sd-surface pl-6 pr-2 text-[11px] text-sd-ink placeholder:text-sd-sec-dim outline-none focus:border-sd-cobalt"
            />
          </div>
          {tracks.map((tc) => (
            <button
              key={tc}
              type="button"
              onClick={() => setTrackFilter(tc)}
              className={cn(
                'rounded-md border px-2 py-0.5 font-mono text-[10px] transition-colors',
                trackFilter === tc
                  ? 'border-sd-cobalt bg-sd-cobalt/12 font-semibold text-sd-cobalt-text'
                  : 'border-sd-line bg-sd-surface text-sd-sec hover:text-sd-ink',
              )}
            >
              {tc === 'ALL' ? 'All' : tc}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-sd-line bg-sd-surface/50 px-4 py-8 text-center text-[12px] text-sd-sec-mid">
          No artifact packs match your filter.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPack(p.id)}
              className="rounded-lg border border-sd-line bg-sd-surface p-4 text-left transition-colors hover:border-sd-cobalt/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded bg-sd-cobalt-btn px-1.5 py-px font-mono text-[10px] font-bold uppercase text-sd-on-cobalt">{p.trackCode}</span>
                <span className="rounded bg-sd-line/70 px-1.5 py-px font-mono text-[10px] text-sd-sec">{p.tasks.length} tasks</span>
                <span className="rounded bg-sd-line/70 px-1.5 py-px font-mono text-[10px] text-sd-sec">{p.vm.files.length} files</span>
                {storedBest[p.id] !== undefined ? (
                  <span className="rounded bg-sd-mint/10 px-1.5 py-px font-mono text-[10px] font-bold text-sd-mint-text">best {storedBest[p.id]}%</span>
                ) : null}
              </div>
              <div className="mt-2 text-[13.5px] font-semibold text-sd-ink">{p.title}</div>
              <div className="mt-2 flex flex-wrap gap-1">
                {p.vm.files.map((f) => (
                  <span key={f.path} className="inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-base px-1.5 py-0.5 font-mono text-[9.5px] text-sd-sec-mid">
                    <FolderOpen className="h-2.5 w-2.5" aria-hidden />{f.path}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export { loadPackBest }
