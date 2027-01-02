'use client'

// ============================================================
// Forensic Artifact Packs Workbench (Advanced Edition) —
// Interactive VM Evidence Explorer, Syntax-Tinted Haystack
// Viewer, Neutral Entity Extractor, Evidence Bookmarks,
// Analyst Scratchpad, Piped DFIR Shell, & Server-Graded Sheet.
//
// CONTRACT:
//   • Imports client-safe ARTIFACT_PACKS ONLY (never -server).
//   • Guide OFF enforced: zero hints, zero suggested commands,
//     zero coaching while graded.
//   • All data synthetic (.example, RFC 5737 IPs).
//   • Grading runs exclusively on POST /api/soc/academy/labs
//     (action: "grade-pack"). Device-local best scores live in
//     localStorage and are clearly labelled.
//   • Strict sd-* Signal Desk tokens (zero hardcoded hex).
// ============================================================

import { useMemo, useRef, useState, useEffect  } from 'react'
import {
  Bookmark, CheckCircle2, ChevronLeft, Copy, FileText, FolderOpen,
  Layers, Package, Search, Send, Shield, StickyNote, TerminalSquare, X, XCircle,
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
  perTask: Array<{ taskId: string; correct: boolean; partial?: boolean; points: number; earned: number }>
  attempt?: number
  attemptsRemaining?: number
  debriefWithheld?: boolean
  feedback?: string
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

/** Deterministic pure-JS FNV-1a 64-bit hex fingerprint (for quick offline file comparison in the simulated VM). */
function simDigestHex(input: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b1
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`
}

function splitPipeStages(raw: string): string[] {
  const stages: string[] = []
  let cur = ''
  let quote: string | null = null
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!
    if ((ch === '"' || ch === "'") && raw[i - 1] !== '\\') {
      quote = quote === ch ? null : (quote ?? ch)
      cur += ch
    } else if (ch === '|' && !quote) {
      stages.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  if (cur.trim()) stages.push(cur.trim())
  return stages
}

function tokenizeStage(stage: string): string[] {
  return (stage.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? []).map((t) =>
    t.replace(/^["'](.*)["']$/, '$1'),
  )
}

/** Pure, sandboxed DFIR shell supporting Unix pipes (|) over one pack's synthetic vm.files. */
export function runPackShell(
  command: string,
  files: ArtifactPackFile[],
): { output: string; clear?: boolean } {
  const raw = command.trim()
  if (!raw) return { output: '' }
  if (raw.toLowerCase() === 'clear') return { output: '', clear: true }

  const findFile = (target: string | undefined) => {
    if (!target) return undefined
    const norm = target.replace(/^\/+/, '').toLowerCase()
    return files.find((f) => f.path.toLowerCase() === norm || f.path.toLowerCase().endsWith(`/${norm}`))
  }

  const stages = splitPipeStages(raw)
  let stream: string | null = null

  for (let sIdx = 0; sIdx < stages.length; sIdx++) {
    const tokens = tokenizeStage(stages[sIdx]!)
    const bin = (tokens[0] ?? '').toLowerCase()
    const rest = tokens.slice(1)

    if (bin === 'help') {
      return {
        output: [
          'Read-only DFIR VM shell (supports pipes: cmd1 | cmd2 | cmd3)',
          'Files:    ls [filter], find <substr>, cat <path>, sha256 <path>',
          'Filter:   grep [-i] [-v] [-c] <term> [path], head [-n N] [path], tail [-n N] [path]',
          'Transform: cut -d<delim> -f<N> [path], sort [-r] [path], uniq [-c] [path], wc [-l] [path]',
          'Decode:   strings [path], base64 -d <value>, clear',
        ].join('\n'),
      }
    }
    if (bin === 'ls' || bin === 'find') {
      const filter = rest[0]?.toLowerCase()
      const list = files.map((f) => f.path).filter((p) => !filter || p.toLowerCase().includes(filter))
      stream = list.length ? list.join('\n') : '(no matching files)'
      continue
    }
    if (bin === 'cat') {
      const f = findFile(rest[0])
      if (!f) return { output: `cat: ${rest[0] ?? ''}: No such file in pack VM` }
      stream = f.content
      continue
    }
    if (bin === 'sha256' || bin === 'sha256sum') {
      const f = findFile(rest[0])
      if (!f) return { output: `${bin}: ${rest[0] ?? ''}: No such file in pack VM` }
      stream = `${simDigestHex(f.content)}  ${f.path}  (sim-fnv64)`
      continue
    }
    if (bin === 'base64') {
      const isDecode = rest[0] === '-d'
      const val = isDecode ? rest.slice(1).join('') : (stream ?? rest.join(''))
      if (!val) return { output: 'usage: base64 -d <string>' }
      try {
        stream = isDecode ? atob(val.trim()) : btoa(val.trim())
      } catch {
        return { output: 'base64: invalid base64 input' }
      }
      continue
    }
    if (bin === 'strings') {
      const source = stream !== null ? stream : findFile(rest[0])?.content
      if (source == null) return { output: `strings: ${rest[0] ?? ''}: No such file in pack VM` }
      const matches = source.match(/[A-Za-z0-9_\\/:.=+-]{6,}/g) ?? []
      stream = matches.length ? matches.slice(0, 120).join('\n') : '(no printable strings >= 6 chars)'
      continue
    }
    if (bin === 'head' || bin === 'tail') {
      let n = 10
      const args = [...rest]
      if (args[0] === '-n' && args[1]) {
        n = Math.min(200, Math.max(1, Number.parseInt(args[1], 10) || 10))
        args.splice(0, 2)
      }
      const source = stream !== null && !args[0] ? stream : findFile(args[0])?.content
      if (source == null) return { output: `${bin}: ${args[0] ?? ''}: No such file in pack VM` }
      const lines = source.split('\n')
      stream = (bin === 'head' ? lines.slice(0, n) : lines.slice(-n)).join('\n')
      continue
    }
    if (bin === 'wc') {
      const linesOnly = rest[0] === '-l'
      const fileArg = linesOnly ? rest[1] : rest[0]
      const source = stream !== null && !fileArg ? stream : findFile(fileArg)?.content
      if (source == null) return { output: `wc: ${fileArg ?? ''}: No such file in pack VM` }
      const lines = source ? source.split('\n').length : 0
      if (linesOnly) {
        stream = String(lines)
      } else {
        const words = source.trim() ? source.trim().split(/\s+/).length : 0
        stream = `${lines} lines  ${words} words  ${source.length} bytes${fileArg ? `  ${fileArg}` : ''}`
      }
      continue
    }
    if (bin === 'sort') {
      const reverse = rest[0] === '-r'
      const fileArg = reverse ? rest[1] : rest[0]
      const source = stream !== null && !fileArg ? stream : findFile(fileArg)?.content
      if (source == null) return { output: `sort: ${fileArg ?? ''}: No such file in pack VM` }
      const sorted = [...source.split('\n')].sort((a, b) => a.localeCompare(b))
      stream = (reverse ? sorted.reverse() : sorted).join('\n')
      continue
    }
    if (bin === 'uniq') {
      const countMode = rest[0] === '-c'
      const fileArg = countMode ? rest[1] : rest[0]
      const source = stream !== null && !fileArg ? stream : findFile(fileArg)?.content
      if (source == null) return { output: `uniq: ${fileArg ?? ''}: No such file in pack VM` }
      const out: string[] = []
      const lines = source.split('\n')
      let i = 0
      while (i < lines.length) {
        let j = i + 1
        while (j < lines.length && lines[j] === lines[i]) j++
        out.push(countMode ? `${String(j - i).padStart(4, ' ')} ${lines[i]}` : lines[i]!)
        i = j
      }
      stream = out.join('\n')
      continue
    }
    if (bin === 'cut') {
      let delim = ' '
      let field = 1
      let fileArg: string | undefined
      for (let i = 0; i < rest.length; i++) {
        const tok = rest[i]!
        if (tok.startsWith('-d') && tok.length > 2) delim = tok.slice(2)
        else if (tok === '-d' && rest[i + 1]) delim = rest[++i]!
        else if (tok.startsWith('-f') && tok.length > 2) field = Math.max(1, Number.parseInt(tok.slice(2), 10) || 1)
        else if (tok === '-f' && rest[i + 1]) field = Math.max(1, Number.parseInt(rest[++i]!, 10) || 1)
        else fileArg = tok
      }
      const source = stream !== null && !fileArg ? stream : findFile(fileArg)?.content
      if (source == null) return { output: `cut: ${fileArg ?? ''}: No such file in pack VM` }
      stream = source.split('\n').map((line) => line.split(delim)[field - 1] ?? '').join('\n')
      continue
    }
    if (bin === 'grep') {
      let icase = false
      let invert = false
      let countOnly = false
      const args: string[] = []
      for (const tok of rest) {
        if (/^-[ivc]+$/.test(tok)) {
          if (tok.includes('i')) icase = true
          if (tok.includes('v')) invert = true
          if (tok.includes('c')) countOnly = true
        } else {
          args.push(tok)
        }
      }
      const pattern = args[0]
      const fileArg = args[1]
      if (!pattern) return { output: 'usage: grep [-i] [-v] [-c] <term> [path]' }
      const needle = icase ? pattern.toLowerCase() : pattern

      if (stream !== null && !fileArg) {
        const matched = stream.split('\n').filter((line) => {
          const hit = (icase ? line.toLowerCase() : line).includes(needle)
          return invert ? !hit : hit
        })
        stream = countOnly ? String(matched.length) : (matched.length ? matched.join('\n') : '(0 matching lines)')
        continue
      }

      const targets = fileArg ? ([findFile(fileArg)].filter(Boolean) as ArtifactPackFile[]) : files
      if (!targets.length) return { output: `grep: ${fileArg}: No such file in pack VM` }
      const hits: string[] = []
      for (const f of targets) {
        f.content.split('\n').forEach((line, idx) => {
          const hit = (icase ? line.toLowerCase() : line).includes(needle)
          if (invert ? !hit : hit) {
            hits.push(sIdx === 0 && !fileArg ? `${f.path}:${idx + 1}: ${line}` : line)
          }
        })
      }
      stream = countOnly ? String(hits.length) : (hits.length ? hits.join('\n') : '(0 matching lines)')
      continue
    }

    return { output: `${bin}: unsupported in artifact VM shell (type "help" for available commands)` }
  }

  return { output: stream ?? '' }
}

interface ExtractedEntities {
  ips: string[]
  domains: string[]
  eventIds: string[]
  pids: string[]
  timestamps: string[]
}

/** Neutral regex extractor — zero spoiler labeling or severity scoring. */
export function extractNeutralEntities(content: string): ExtractedEntities {
  const uniq = (arr: string[]) => [...new Set(arr)].slice(0, 8)
  const ips = uniq(content.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) ?? [])
  const domains = uniq(content.match(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.example\b/gi) ?? [])
  const eventIds = uniq((content.match(/\bEventID=(\d{3,5})\b/gi) ?? []).map((m) => m.replace(/EventID=/i, '')))
  const pids = uniq((content.match(/\bPID=(\d{1,6})\b/gi) ?? []).map((m) => m.replace(/PID=/i, '')))
  const timestamps = uniq(content.match(/\b\d{2}:\d{2}:\d{2}Z?\b/g) ?? [])
  return { ips, domains, eventIds, pids, timestamps }
}

function renderTintedLine(line: string): React.ReactNode {
  if (line.startsWith('#') || line.startsWith('---')) {
    return <span className="text-sd-sec-dim italic">{line}</span>
  }
  const parts = line.split(/(\b(?:\d{1,3}\.){3}\d{1,3}\b|\b\d{2}:\d{2}:\d{2}Z?\b|\bEventID=\d{3,5}\b|\bPID=\d{1,6}\b|\b0x[0-9A-Fa-f]+\b|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.example\b)/g)
  return parts.map((part, i) => {
    if (!part) return null
    if (/^\d{2}:\d{2}:\d{2}Z?$/.test(part)) return <span key={i} className="text-sd-sec-mid">{part}</span>
    if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(part) || /\.example$/i.test(part)) return <span key={i} className="font-semibold text-sd-cobalt-text">{part}</span>
    if (/^(EventID|PID)=/i.test(part)) return <span key={i} className="font-semibold text-sd-mint-text">{part}</span>
    if (/^0x[0-9A-Fa-f]+$/.test(part)) return <span key={i} className="text-sd-accent">{part}</span>
    return <span key={i}>{part}</span>
  })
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
  const [lineFilter, setLineFilter] = useState('')
  const [bookmarks, setBookmarks] = useState<string[]>([])
  const [scratchpad, setScratchpad] = useState(() => {
    try { return localStorage.getItem(`btd-academy-draft:pack:${pack.id}:notes`) ?? '' } catch { return '' }
  })
  const [summaryCopied, setSummaryCopied] = useState(false)
  const [cmd, setCmd] = useState('')
  const [termLog, setTermLog] = useState<Array<{ cmd: string; out: string }>>([])
  const [history, setHistory] = useState<string[]>([])
  const [histIdx, setHistIdx] = useState<number>(-1)
  const packDraftKey = `btd-academy-draft:pack:${pack.id}`
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem(`${packDraftKey}:answers`) ?? '{}') as Record<string, string> } catch { return {} }
  })
  const [busy, setBusy] = useState(false)
  const [grade, setGrade] = useState<ArtifactPackGradeResult | null>(null)
  const [copied, setCopied] = useState(false)
  const termEndRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        localStorage.setItem(`${packDraftKey}:answers`, JSON.stringify(answers))
        localStorage.setItem(`${packDraftKey}:notes`, scratchpad)
      } catch { /* device-local only */ }
    }, 400)
    return () => clearTimeout(id)
  }, [answers, scratchpad, packDraftKey])
  const activeFile = pack.vm.files.find((f) => f.path === activePath) ?? pack.vm.files[0]
  const totalPts = pack.tasks.reduce((s, t) => s + t.points, 0)
  const filledCount = pack.tasks.filter((t) => (answers[t.id] ?? '').trim().length > 0).length
  const totalLines = useMemo(
    () => pack.vm.files.reduce((s, f) => s + f.content.split('\n').length, 0),
    [pack.vm.files],
  )
  const entities = useMemo(
    () => (activeFile ? extractNeutralEntities(activeFile.content) : { ips: [], domains: [], eventIds: [], pids: [], timestamps: [] }),
    [activeFile],
  )
  const visibleLines = useMemo(() => {
    if (!activeFile) return []
    const q = lineFilter.trim().toLowerCase()
    return activeFile.content
      .split('\n')
      .map((text, idx) => ({ lineNo: idx + 1, text, key: `${activeFile.path}:${idx + 1}` }))
      .filter((row) => !q || row.text.toLowerCase().includes(q))
  }, [activeFile, lineFilter])

  const toggleBookmark = (key: string, text: string) => {
    const entry = `[${key}] ${text.trim()}`
    setBookmarks((prev) => (prev.includes(entry) ? prev.filter((x) => x !== entry) : [...prev, entry]))
  }

  const execCommand = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = cmd.trim()
    if (!trimmed) return
    const res = runPackShell(trimmed, pack.vm.files)
    if (res.clear) setTermLog([])
    else setTermLog((prev) => [...prev, { cmd: trimmed, out: res.output }].slice(-40))
    setHistory((prev) => [trimmed, ...prev].slice(0, 40))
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
    } else if (e.key === 'Tab') {
      e.preventDefault()
      const parts = cmd.split(' ')
      const last = parts[parts.length - 1] ?? ''
      if (!last) return
      const hit = pack.vm.files.find((f) => f.path.toLowerCase().startsWith(last.toLowerCase()))
      if (hit) {
        parts[parts.length - 1] = hit.path
        setCmd(parts.join(' '))
      }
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

  const copySummary = () => {
    const md = [
      `## Forensic Pack Notes — ${pack.title} (${pack.trackCode})`,
      grade?.ok ? `Result: ${grade.passed ? 'PASSED' : 'INCOMPLETE'} (${grade.pct}% — ${grade.score}/${grade.maxScore} pts)` : 'Result: Not yet submitted',
      '',
      '### Bookmarked Evidence',
      bookmarks.length ? bookmarks.map((b) => `- \`${b}\``).join('\n') : '_None bookmarked yet._',
      '',
      '### Analyst Notes',
      scratchpad.trim() || '_None recorded._',
    ].join('\n')
    void navigator.clipboard?.writeText(md).then(() => {
      setSummaryCopied(true)
      window.setTimeout(() => setSummaryCopied(false), 1400)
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
          <span className="rounded border border-sd-line bg-sd-surface px-2 py-0.5 text-sd-sec-mid">{pack.vm.files.length} files · {totalLines} lines</span>
          <span className="rounded border border-sd-line bg-sd-surface px-2 py-0.5 text-sd-sec-mid">SIMULATED</span>
          <span className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-surface px-2 py-0.5 text-sd-sec-mid">
            <Shield className="h-3 w-3" aria-hidden /> Guide OFF (Graded)
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-sd-line bg-sd-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold tracking-tight text-sd-ink">{pack.title}</h2>
            <p className="mt-1 text-[12px] text-sd-sec-mid">
              {pack.vm.imageLabel} · {pack.tasks.length} graded tasks ({totalPts} pts, 70% pass).
              Click any log line to bookmark evidence. Zero hints or suggested commands are shown while graded.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-sd-line bg-sd-base px-2.5 py-1 font-mono text-[10.5px] text-sd-ink">
              <Bookmark className="mr-1 inline h-3 w-3 text-sd-cobalt-text" aria-hidden />
              {bookmarks.length} pinned
            </span>
            <button
              type="button"
              onClick={copySummary}
              className="inline-flex items-center gap-1 rounded-md border border-sd-line bg-sd-surface2 px-2.5 py-1 text-[11px] font-medium text-sd-ink hover:border-sd-cobalt hover:text-sd-cobalt-text"
            >
              <Copy className="h-3 w-3" aria-hidden /> {summaryCopied ? 'Copied MD' : 'Copy Notes MD'}
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        {/* Left: Filesystem + Syntax-Tinted Evidence Viewer + Neutral Entities + Piped DFIR Shell */}
        <div className="space-y-4">
          <Panel title="Evidence Filesystem & Haystack Viewer">
            <div className="flex flex-wrap items-center gap-1.5 border-b border-sd-line-soft pb-3">
              {pack.vm.files.map((f) => {
                const active = f.path === activeFile?.path
                const lc = f.content.split('\n').length
                return (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => { setActivePath(f.path); setLineFilter('') }}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[10.5px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt',
                      active
                        ? 'border-sd-cobalt bg-sd-cobalt/12 font-semibold text-sd-cobalt-text'
                        : 'border-sd-line bg-sd-base text-sd-sec hover:text-sd-ink',
                    )}
                  >
                    <FileText className="h-3 w-3 shrink-0" aria-hidden />
                    <span>{f.path}</span>
                    <span className="text-[9px] text-sd-sec-dim">({lc}L)</span>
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

            {/* In-file search filter + neutral entity chips */}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" aria-hidden />
                <input
                  value={lineFilter}
                  onChange={(e) => setLineFilter(e.target.value)}
                  placeholder="Filter lines in active file (IP, PID, EventID, keyword)…"
                  aria-label="Filter lines in active evidence file"
                  className="h-7 w-full rounded-md border border-sd-line bg-sd-base pl-8 pr-7 font-mono text-[10.5px] text-sd-ink placeholder:text-sd-sec-dim outline-none focus:border-sd-cobalt"
                />
                {lineFilter ? (
                  <button
                    type="button"
                    onClick={() => setLineFilter('')}
                    aria-label="Clear file filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-sd-sec-dim hover:text-sd-ink"
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
              </div>
              <span className="font-mono text-[10px] text-sd-sec-dim">
                {visibleLines.length}/{activeFile ? activeFile.content.split('\n').length : 0} lines
              </span>
            </div>

            {/* Auto-extracted neutral entities (click to filter) */}
            {(entities.ips.length || entities.domains.length || entities.eventIds.length || entities.pids.length) ? (
              <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-sd-line-soft pt-2">
                <span className="mr-1 font-mono text-[9px] uppercase tracking-[0.06em] text-sd-sec-dim">Entities:</span>
                {entities.eventIds.map((id) => (
                  <button key={`e-${id}`} type="button" onClick={() => setLineFilter(`EventID=${id}`)} className="rounded border border-sd-mint/30 bg-sd-mint/5 px-1.5 py-0.5 font-mono text-[9.5px] text-sd-mint-text hover:bg-sd-mint/15">
                    EID:{id}
                  </button>
                ))}
                {entities.pids.map((pid) => (
                  <button key={`p-${pid}`} type="button" onClick={() => setLineFilter(`PID=${pid}`)} className="rounded border border-sd-line bg-sd-base px-1.5 py-0.5 font-mono text-[9.5px] text-sd-sec hover:border-sd-cobalt hover:text-sd-cobalt-text">
                    PID:{pid}
                  </button>
                ))}
                {entities.ips.slice(0, 5).map((ip) => (
                  <button key={`i-${ip}`} type="button" onClick={() => setLineFilter(ip)} className="rounded border border-sd-cobalt/30 bg-sd-cobalt/5 px-1.5 py-0.5 font-mono text-[9.5px] text-sd-cobalt-text hover:bg-sd-cobalt/15">
                    {ip}
                  </button>
                ))}
                {entities.domains.slice(0, 4).map((d) => (
                  <button key={`d-${d}`} type="button" onClick={() => setLineFilter(d)} className="rounded border border-sd-cobalt/30 bg-sd-cobalt/5 px-1.5 py-0.5 font-mono text-[9.5px] text-sd-cobalt-text hover:bg-sd-cobalt/15">
                    {d}
                  </button>
                ))}
              </div>
            ) : null}

            {/* Syntax-tinted clickable line viewer */}
            {activeFile ? (
              <div className="mt-2.5 max-h-[340px] overflow-auto rounded-lg border border-sd-line bg-sd-base/90 p-2">
                <div className="font-mono text-[10.5px] leading-relaxed text-sd-ink-2">
                  {visibleLines.length === 0 ? (
                    <div className="px-2 py-4 text-center text-sd-sec-dim">0 lines match &quot;{lineFilter}&quot;</div>
                  ) : visibleLines.map((row) => {
                    const entry = `[${row.key}] ${row.text.trim()}`
                    const pinned = bookmarks.includes(entry)
                    return (
                      <button
                        key={row.key}
                        type="button"
                        onClick={() => toggleBookmark(row.key, row.text)}
                        title={pinned ? 'Click to remove evidence bookmark' : 'Click to bookmark line'}
                        className={cn(
                          'flex w-full items-start gap-2.5 rounded px-1.5 py-0.5 text-left transition-colors hover:bg-sd-surface2/70',
                          pinned && 'bg-sd-cobalt/12 ring-1 ring-inset ring-sd-cobalt/35',
                        )}
                      >
                        <span className={cn('w-6 shrink-0 select-none text-right', pinned ? 'font-bold text-sd-cobalt-text' : 'text-sd-sec-dim')}>
                          {row.lineNo}
                        </span>
                        <span className="whitespace-pre-wrap break-all">{renderTintedLine(row.text || ' ')}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : null}
          </Panel>

          <Panel title="Piped DFIR VM Shell (supports | pipes & Tab autocomplete)">
            <div className="max-h-60 overflow-y-auto rounded-lg border border-sd-line bg-sd-base/95 p-3 font-mono text-[11px]">
              {termLog.length === 0 ? (
                <p className="text-sd-sec-dim">Ready. Type &quot;help&quot; to list available read-only DFIR shell commands.</p>
              ) : termLog.map((entry, idx) => (
                <div key={idx} className="mb-2.5 last:mb-0">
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
                  placeholder="Enter command… (↑/↓ history, Tab path)"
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

        {/* Right: Graded Task Sheet + Bookmarked Evidence + Analyst Scratchpad */}
        <div className="space-y-4">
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
                      type="text"
                      inputMode={task.answerKind === 'number' ? 'decimal' : 'text'}
                      value={answers[task.id] ?? ''}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [task.id]: e.target.value }))}
                      placeholder="Enter evidence value…"
                      aria-label={`Answer for task ${idx + 1}`}
                      className="mt-2 min-h-[44px] w-full rounded-md border border-sd-line bg-sd-surface px-2.5 font-mono text-[11.5px] text-sd-ink placeholder:text-sd-sec-dim outline-none focus:border-sd-cobalt"
                    />
                    {res ? (
                      <div className="mt-1.5 flex items-center gap-1.5 font-mono text-[10.5px]">
                        {res.correct ? (
                          <><CheckCircle2 className="h-3.5 w-3.5 text-sd-mint-text" aria-hidden /><span className="font-semibold text-sd-mint-text">Correct ({res.earned}/{res.points})</span></>
                        ) : res.partial ? (
                          <><CheckCircle2 className="h-3.5 w-3.5 text-sd-sevmed" aria-hidden /><span className="font-semibold text-sd-sevmed">Partial credit ({res.earned}/{res.points}) — close; check the exact evidence value</span></>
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
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-sd-cobalt px-4 py-2 text-[12px] font-semibold text-sd-base transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden /> {busy ? 'Grading…' : 'Submit for server grading'}
              </button>
              <button
                type="button"
                onClick={() => { setAnswers({}); setGrade(null); try { localStorage.removeItem(`${packDraftKey}:answers`) } catch { /* local only */ } }}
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
                  <p className="text-[12px] text-sd-accent" role="alert">{grade.error}</p>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {grade.passed ? <CheckCircle2 className="h-4 w-4 text-sd-mint-text" aria-hidden /> : <XCircle className="h-4 w-4 text-sd-accent" aria-hidden />}
                      <span className="text-[13px] font-bold">
                        {grade.passed ? 'Passed' : 'Not yet passed'} — {grade.pct}% ({grade.score}/{grade.maxScore} pts)
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-sd-sec-mid">
                        server-graded · 70% pass{typeof grade.attemptsRemaining === 'number' ? ` · ${grade.attemptsRemaining} attempt(s) left this hour` : ''}
                      </span>
                  </div>
                )}
                {grade.ok && grade.feedback ? <p className="mt-2 text-[11.5px] leading-relaxed text-sd-sec" aria-live="polite">{grade.feedback}</p> : null}
              </div>
            ) : null}
          </Panel>

          <Panel title={`Evidence Bookmarks (${bookmarks.length}) & Case Notes`}>
            {bookmarks.length > 0 ? (
              <div className="mb-3 max-h-36 space-y-1 overflow-y-auto">
                {bookmarks.map((b) => (
                  <div key={b} className="flex items-start justify-between gap-2 rounded border border-sd-cobalt/30 bg-sd-cobalt/5 px-2 py-1 font-mono text-[9.5px] text-sd-ink-2">
                    <span className="break-all">{b}</span>
                    <button
                      type="button"
                      onClick={() => setBookmarks((prev) => prev.filter((x) => x !== b))}
                      aria-label="Remove bookmark"
                      className="shrink-0 text-sd-sec-dim hover:text-sd-ink"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mb-3 text-[11px] text-sd-sec-dim">Click any line in the Evidence Viewer to pin key artifacts here.</p>
            )}
            <label className="block">
              <span className="mb-1 flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.06em] text-sd-sec-dim">
                <StickyNote className="h-3 w-3" aria-hidden /> Analyst Scratchpad (local only)
              </span>
              <textarea
                value={scratchpad}
                onChange={(e) => setScratchpad(e.target.value)}
                rows={3}
                placeholder="Record UTC timeline, observed facts, and open unknowns…"
                className="w-full rounded-md border border-sd-line bg-sd-base px-2.5 py-2 font-mono text-[11px] text-sd-ink placeholder:text-sd-sec-dim outline-none focus:border-sd-cobalt"
              />
            </label>
          </Panel>
        </div>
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

  const totalFiles = useMemo(() => ARTIFACT_PACKS.reduce((s, p) => s + p.vm.files.length, 0), [])
  const totalLines = useMemo(
    () => ARTIFACT_PACKS.reduce((s, p) => s + p.vm.files.reduce((fs, f) => fs + f.content.split('\n').length, 0), 0),
    [],
  )
  const passedCount = useMemo(
    () => ARTIFACT_PACKS.filter((p) => (storedBest[p.id] ?? 0) >= 70).length,
    [storedBest],
  )
  const tracks = useMemo(() => ['ALL', ...new Set(ARTIFACT_PACKS.map((p) => p.trackCode))], [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return ARTIFACT_PACKS.filter((p) => {
      if (trackFilter !== 'ALL' && p.trackCode !== trackFilter) return false
      if (!q) return true
      return `${p.title} ${p.trackCode} ${p.vm.files.map((f) => f.path).join(' ')}`.toLowerCase().includes(q)
    })
  }, [trackFilter, query])

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-sd-ink">
            <Package className="h-4 w-4 text-sd-cobalt-text" aria-hidden /> Forensic Artifact Packs (Guide OFF · Server-graded)
          </h3>
          <p className="mt-0.5 font-mono text-[10px] text-sd-sec-dim">
            {ARTIFACT_PACKS.length} packs · {totalFiles} haystack files · {totalLines} log lines · {passedCount}/{ARTIFACT_PACKS.length} passed on this device
          </p>
        </div>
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
          {filtered.map((p) => {
            const pLines = p.vm.files.reduce((s, f) => s + f.content.split('\n').length, 0)
            const passed = (storedBest[p.id] ?? 0) >= 70
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPack(p.id)}
                className="group flex flex-col rounded-xl border border-sd-line bg-sd-surface p-4 text-left transition-colors hover:border-sd-cobalt/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-sd-cobalt-btn px-1.5 py-px font-mono text-[10px] font-bold uppercase text-sd-on-cobalt">{p.trackCode}</span>
                  <span className="rounded bg-sd-line/70 px-1.5 py-px font-mono text-[10px] text-sd-sec">{p.tasks.length} tasks</span>
                  <span className="inline-flex items-center gap-1 rounded bg-sd-line/70 px-1.5 py-px font-mono text-[10px] text-sd-sec">
                    <Layers className="h-2.5 w-2.5" aria-hidden />{pLines}L
                  </span>
                  {storedBest[p.id] !== undefined ? (
                    <span className={cn('ml-auto rounded px-1.5 py-px font-mono text-[10px] font-bold', passed ? 'bg-sd-mint/10 text-sd-mint-text' : 'bg-sd-surface2 text-sd-sec')}>
                      best {storedBest[p.id]}%
                    </span>
                  ) : null}
                </div>
                <div className="mt-2.5 text-[13.5px] font-semibold text-sd-ink group-hover:text-sd-cobalt-text">{p.title}</div>
                <p className="mt-1 line-clamp-1 font-mono text-[10px] text-sd-sec-dim">{p.vm.imageLabel}</p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {p.vm.files.map((f) => (
                    <span key={f.path} className="inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-base px-1.5 py-0.5 font-mono text-[9.5px] text-sd-sec-mid">
                      <FolderOpen className="h-2.5 w-2.5" aria-hidden />{f.path}
                    </span>
                  ))}
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export { loadPackBest }
