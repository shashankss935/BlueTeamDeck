'use client'

// ============================================================
// SOC Simulator — Playbooks v2 (v14, SOAR-grade)
// Interactive + amendable runbooks with live alert matching,
// run history, category filtering and usage statistics —
// the "create and amend playbooks to streamline SOC
// performance" loop, now with the automation framing of a
// real SOAR console.
// ============================================================

import { useEffect, useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { PLAYBOOKS, type Playbook } from '@/lib/soc/playbooks'
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type { PlaybookAdvisorData } from '@/lib/soc/ai-tasks'
import { Panel, EmptyState, SeverityBadge, timeAgo } from './bits'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  BookOpen, CheckCircle2, Circle, Plus, Trash2, Pen, ListChecks, Lightbulb,
  Search, History, Link2, Timer, TrendingUp, Workflow, ArrowRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const ICONS: Record<string, string> = {
  key: 'Credential attack', bug: 'Malware', mail: 'Phishing', lock: 'Ransomware',
  radio: 'C2', 'user-x': 'Insider', cloud: 'Cloud', zap: 'DDoS',
}

// ~3 min per step is a fair SOC estimate for an interactive run
const estMinutes = (p: Playbook) => p.steps.length * 3

interface RunRecord { startedAt: number; lastStepAt: number; done: string[]; total: number }

const RUNS_KEY = 'soc-playbook-runs-v2'
function loadRuns(): Record<string, RunRecord> {
  if (typeof window === 'undefined') return {}
  try { return JSON.parse(window.localStorage.getItem(RUNS_KEY) ?? '{}') as Record<string, RunRecord> } catch { return {} }
}
function saveRuns(r: Record<string, RunRecord>) {
  try { window.localStorage.setItem(RUNS_KEY, JSON.stringify(r)) } catch { /* private mode */ }
}

export function PlaybooksView() {
  const { playbooks, act, alerts, setView, setQueueSearch } = useSoc()
  // v42: AI SOAR coverage advisor — server matches the catalog against
  // the live open queue and coaches coverage gaps
  const advisor = useAiTask<PlaybookAdvisorData>('playbook-advisor')
  const [selected, setSelected] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')
  const [sevFilter, setSevFilter] = useState<'all' | 'Critical' | 'High' | 'Medium'>('all')

  // v14 run history (localStorage — session-scoped practice log, lazy-loaded)
  const [runs, setRuns] = useState<Record<string, RunRecord>>(() => loadRuns())

  const pb = PLAYBOOKS.find((p) => p.id === selected) ?? null
  const live = playbooks.find((p) => p.id === selected) ?? null

  // local mirror of completed steps per playbook id (act responses confirm server-side)
  const [completed, setCompleted] = useState<Record<string, string[]>>({})
  const steps = live?.steps ?? []
  const doneList = completed[selected ?? ''] ?? []
  const pct = steps.length ? (doneList.filter((id) => steps.some((s) => s.id === id)).length / steps.length) * 100 : 0

  async function run(action: Record<string, unknown>) {
    if (busy) return
    setBusy(true)
    const res = await act(action)
    if (res?.ok && action.type === 'playbook-step' && selected) {
      setCompleted((c) => ({ ...c, [selected]: [...(c[selected] ?? []), action.stepId as string] }))
      setRuns((r) => {
        const cur = r[selected] ?? { startedAt: Date.now(), lastStepAt: Date.now(), done: [], total: steps.length }
        const next: Record<string, RunRecord> = {
          ...r,
          [selected]: { ...cur, lastStepAt: Date.now(), done: [...cur.done, action.stepId as string], total: steps.length },
        }
        saveRuns(next)
        return next
      })
    }
    setBusy(false)
  }

  async function addStep() {
    if (!selected || !title.trim() || !desc.trim()) return
    await run({ type: 'playbook-add-step', playbookId: selected, title: title.trim(), description: desc.trim() })
    setTitle(''); setDesc(''); setOpen(false)
  }

  // ---- library filtering (search + severity) ----
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return PLAYBOOKS.filter((p) => {
      if (sevFilter !== 'all' && p.severity !== sevFilter) return false
      if (!q) return true
      return (p.title + ' ' + p.description + ' ' + p.appliesTo.join(' ')).toLowerCase().includes(q)
    })
  }, [query, sevFilter])

  // ---- v14: live alerts this playbook applies to ----
  const matchedAlerts = useMemo(() => {
    if (!pb) return []
    const wants = pb.appliesTo.map((a) => a.toLowerCase())
    return alerts
      .filter((a) => !['Resolved'].includes(a.status))
      .filter((a) => wants.some((w) => a.type.toLowerCase().includes(w) || w.includes(a.type.toLowerCase()) || a.title.toLowerCase().includes(w)))
      .slice(0, 6)
  }, [pb, alerts])

  // ---- v14: aggregate stats ----
  const stats = useMemo(() => {
    const allDone = Object.values(completed).reduce((s, l) => s + l.length, 0)
    const runIds = new Set([...Object.keys(completed).filter((k) => completed[k].length > 0), ...Object.keys(runs).filter((k) => runs[k].done.length > 0)])
    const fullRuns = [...runIds].filter((id) => {
      const lib = PLAYBOOKS.find((p) => p.id === id)
      const done = completed[id]?.length ?? runs[id]?.done.length ?? 0
      return lib ? done >= lib.steps.length : false
    }).length
    const totalSteps = PLAYBOOKS.reduce((s, p) => s + p.steps.length, 0)
    return { allDone, playbooksTouched: runIds.size, fullRuns, totalSteps }
  }, [completed, runs])

  const runRecord = selected ? runs[selected] : undefined

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">Playbooks & Process</h1>
          <p className="text-xs text-zinc-500">
            SOAR console framing: match runbooks against the live queue, execute step-by-step, track run history and amend steps — exactly how real SOC runbooks evolve.
          </p>
        </div>
        <AiButton onClick={() => void advisor.run({})} busy={advisor.busy} label="AI coverage advisor" />
      </div>

      {/* v42: AI coverage advisor panel */}
    {advisor.data || advisor.error ? (
      <AiPanel
        title="AI SOAR advisor"
        busy={advisor.busy}
        error={advisor.error}
        source={advisor.source}
        onRetry={() => void advisor.run({})}
        onClose={advisor.clear}
        note="catalog matched against the live queue"
      >
        {advisor.data ? (
          <div className="space-y-2.5">
            <p className="text-[11.5px] font-semibold text-zinc-200">{advisor.data.headline}</p>
            {advisor.data.covered.length ? (
              <div>
                <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">covered now</span>
                <div className="mt-1 space-y-1">
                  {advisor.data.covered.map((c, i) => (
                    <div key={i} className="rounded border border-emerald-500/25 bg-emerald-500/[0.05] px-2.5 py-1.5 text-[11px] text-zinc-300">
                      {c.alert} <span className="text-zinc-500">→</span> <span className="font-semibold text-emerald-700 dark:text-emerald-300">{c.playbook}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            {advisor.data.gaps.length ? (
              <div>
                <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">coverage gaps</span>
                <div className="mt-1 space-y-1">
                  {advisor.data.gaps.map((g, i) => (
                    <div key={i} className="rounded border border-amber-500/25 bg-amber-500/[0.05] px-2.5 py-1.5">
                      <div className="text-[11px] font-semibold text-zinc-200">{g.need}</div>
                      <div className="mt-0.5 text-[10.5px] leading-relaxed text-zinc-500">{g.why}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            {advisor.data.improve.length ? (
              <ul className="space-y-1">
                {advisor.data.improve.map((s, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-zinc-400">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-cyan-400" /> {s}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </AiPanel>
    ) : null}

      {/* v14 stats row */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="text-[10px] uppercase tracking-wider text-zinc-500">Steps completed</div>
          <div className="mt-1 font-mono text-2xl font-bold text-zinc-100">{stats.allDone}<span className="text-sm text-zinc-600">/{stats.totalSteps}</span></div>
          <div className="text-[10px] text-zinc-600">across all runbooks</div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="text-[10px] uppercase tracking-wider text-zinc-500">Runbooks started</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-300">{stats.playbooksTouched}</div>
          <div className="text-[10px] text-zinc-600">{PLAYBOOKS.length} in the library</div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="text-[10px] uppercase tracking-wider text-zinc-500">Full runs (all steps)</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-300">{stats.fullRuns}</div>
          <div className="text-[10px] text-zinc-600">complete executions</div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="text-[10px] uppercase tracking-wider text-zinc-500">Matched to live queue</div>
          <div className="mt-1 font-mono text-2xl font-bold text-zinc-100">
            {PLAYBOOKS.reduce((s, p) => s + (alerts.filter((a) => a.status !== 'Resolved' && p.appliesTo.some((w) => a.type.toLowerCase().includes(w.toLowerCase()))).length ? 1 : 0), 0)}
          </div>
          <div className="text-[10px] text-zinc-600">runbooks with open work</div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[290px_minmax(0,1fr)]">
        {/* library */}
        <div className="space-y-2">
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
              <Input
                value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Search runbooks…" aria-label="Search runbooks"
                className="h-8 border-zinc-700 bg-zinc-900 pl-8 text-xs placeholder:text-zinc-600"
              />
            </div>
          </div>
          <div className="flex gap-1">
            {(['all', 'Critical', 'High', 'Medium'] as const).map((s) => (
              <button
                key={s} onClick={() => setSevFilter(s)}
                className={cn('rounded px-1.5 py-0.5 text-[9px] font-bold uppercase transition-colors', sevFilter === s ? 'bg-cyan-500 text-zinc-950' : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300')}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="max-h-[calc(100vh-330px)] overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900/40">
            {filtered.map((p) => {
              const doneN = (completed[p.id] ?? []).length
              return (
                <button
                  key={p.id}
                  onClick={() => setSelected(p.id)}
                  className={cn(
                    'w-full border-b border-zinc-800/70 border-l-2 px-3 py-3 text-left transition-colors',
                    selected === p.id ? 'border-l-amber-400 bg-zinc-800/60' : 'border-l-transparent hover:bg-zinc-800/30',
                  )}
                >
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-3.5 w-3.5 text-amber-400/80" />
                    <span className="text-xs font-semibold text-zinc-200">{p.title}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <SeverityBadge s={p.severity} />
                    <span className="text-[9px] text-zinc-600">{ICONS[p.icon] ?? p.icon}</span>
                    <span className="ml-auto text-[9px] text-zinc-600">{p.steps.length} steps</span>
                  </div>
                  {doneN > 0 ? (
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-zinc-800">
                      <div className="h-full rounded-full bg-emerald-400/80" style={{ width: `${(doneN / p.steps.length) * 100}%` }} />
                    </div>
                  ) : null}
                </button>
              )
            })}
            {!filtered.length ? <div className="p-4 text-center text-[11px] text-zinc-600">No runbooks match.</div> : null}
          </div>
        </div>

        {/* detail */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
          {!pb || !live ? (
            <EmptyState icon={<BookOpen className="h-10 w-10" />} title="Select a playbook" hint="Run it against a matching live alert in the triage queue — check off steps as you would execute them." />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-zinc-100">{pb.title}</h2>
                  <p className="mt-0.5 text-xs text-zinc-500">{pb.description}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    {pb.appliesTo.map((a) => <Badge key={a} variant="outline" className="border-zinc-700 text-[9px] text-zinc-400">applies to: {a}</Badge>)}
                    <Badge variant="outline" className="border-zinc-700 text-[9px] text-zinc-500"><Timer className="mr-1 h-2.5 w-2.5" />~{estMinutes(pb)} min</Badge>
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => setOpen((o) => !o)}
                  aria-expanded={open}
                  className="h-8 gap-1.5 bg-cyan-500 text-xs font-bold text-zinc-950 hover:bg-cyan-400"
                >
                  <Pen className="h-3.5 w-3.5" /> {open ? 'Close amend form' : 'Amend playbook'}
                </Button>
              </div>

              {/* v14: run history strip */}
              {runRecord ? (
                <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-[10px] text-zinc-500">
                  <History className="h-3.5 w-3.5 text-teal-400" />
                  <span>
                    Run started {timeAgo(new Date(runRecord.startedAt).toISOString())} · last step {timeAgo(new Date(runRecord.lastStepAt).toISOString())} ·
                    <span className="font-mono text-zinc-300"> {runRecord.done.length}/{runRecord.total}</span> steps done
                  </span>
                  {runRecord.done.length >= steps.length && steps.length > 0 ? (
                    <span className="ml-auto rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-300">run complete</span>
                  ) : null}
                </div>
              ) : null}

              {/* v14: matched live alerts */}
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
                <div className="mb-1.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  <Workflow className="h-3.5 w-3.5 text-amber-400/80" /> Live queue matches
                  <span className="font-normal normal-case text-zinc-600">open alerts this runbook applies to</span>
                </div>
                {matchedAlerts.length ? (
                  <div className="space-y-1">
                    {matchedAlerts.map((a) => (
                      <div key={a.id} className="flex items-center gap-2 rounded border border-zinc-800/70 bg-zinc-900/70 px-2 py-1.5">
                        <SeverityBadge s={a.severity} />
                        <span className="min-w-0 flex-1 truncate text-[11px] text-zinc-300">{a.title}</span>
                        <span className="shrink-0 font-mono text-[9px] text-zinc-600">{a.id}</span>
                        <Button
                          size="sm" variant="ghost"
                          className="h-6 shrink-0 gap-1 px-2 text-[10px] text-amber-300 hover:bg-amber-500/10 hover:text-amber-200"
                          onClick={() => { setQueueSearch(a.id); setView('triage') }}
                        >
                          open <ArrowRight className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-[11px] text-zinc-600">
                    <Link2 className="h-3.5 w-3.5" /> No open alerts match “{pb.appliesTo.join(' / ')}” right now — the matcher updates as the queue evolves.
                  </div>
                )}
              </div>

              {/* zero-popup: the amend form expands inline — no dialog ever covers the page */}
              {open ? (
                <div className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-900/70 p-3">
                  <div className="text-xs font-bold text-zinc-100">Add a step to “{pb.title}”</div>
                  <div>
                    <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Step title</div>
                    <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Verify EDR agent health before trusting 'no findings'" className="border-zinc-700 bg-zinc-900 text-xs placeholder:text-zinc-600" />
                  </div>
                  <div>
                    <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">What to do and why</div>
                    <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} placeholder="Describe the action, the evidence it produces, and when to skip it…" className="border-zinc-700 bg-zinc-900 text-xs placeholder:text-zinc-600" />
                  </div>
                  <div className="flex items-start gap-2 rounded border border-teal-500/20 bg-teal-500/5 p-2 text-[10px] leading-relaxed text-zinc-500">
                    <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-teal-400" />
                    Amended steps persist in the database and are marked as yours — exactly how real SOC runbooks evolve after incidents.
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button size="sm" disabled={!title.trim() || !desc.trim()} className="h-8 bg-cyan-500 text-xs font-bold text-zinc-950 hover:bg-cyan-400" onClick={() => void addStep()}>Add step (+10 XP)</Button>
                  </div>
                </div>
              ) : null}

              <div>
                <div className="mb-1 flex items-center justify-between text-[10px] text-zinc-500">
                  <span className="flex items-center gap-1"><ListChecks className="h-3 w-3" /> Run progress</span>
                  <span className="font-mono">{doneList.filter((id) => steps.some((s) => s.id === id)).length}/{steps.length}</span>
                </div>
                <Progress value={pct} className="h-1.5 bg-zinc-800" />
              </div>

              <ScrollArea className="max-h-[calc(100vh-560px)] pr-1">
                <div className="space-y-1.5">
                  {steps.map((s, i) => {
                    const done = doneList.includes(s.id)
                    return (
                      <div key={s.id} className={cn('flex gap-3 rounded-lg border p-3 transition-colors', done ? 'border-emerald-500/25 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900/50')}>
                        <button
                          onClick={() => !done && void run({ type: 'playbook-step', playbookId: pb.id, stepId: s.id })}
                          disabled={done || busy}
                          className="mt-0.5 shrink-0"
                          aria-label={done ? 'Step complete' : 'Mark step complete'}
                        >
                          {done ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <Circle className="h-4 w-4 text-zinc-600 hover:text-amber-400" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-bold text-amber-400/80">{String(i + 1).padStart(2, '0')}</span>
                            <span className={cn('text-xs font-semibold', done ? 'text-zinc-500' : 'text-zinc-200')}>{s.title}</span>
                            {s.amended ? (
                              <Badge variant="outline" className="border-teal-500/40 text-[8px] uppercase text-teal-300">amended</Badge>
                            ) : null}
                          </div>
                          <div className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">{s.description}</div>
                        </div>
                        {s.amended ? (
                          <button
                            onClick={() => void run({ type: 'playbook-remove-step', stepId: s.id })}
                            className="mt-0.5 shrink-0 text-zinc-600 transition-colors hover:text-red-400"
                            title="Remove custom step"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              </ScrollArea>

              <div className="flex items-start gap-2 border-t border-zinc-800 pt-3 text-[10px] leading-relaxed text-zinc-600">
                <Plus className="mt-0.5 h-3 w-3 shrink-0" />
                Complete every step to earn the run bonus. Steps you add are saved permanently — build your personal runbook library as you learn.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* v14: library-wide progress footer */}
      <Panel title="Library coverage" right={<span className="flex items-center gap-1 text-[10px] text-zinc-600"><TrendingUp className="h-3 w-3" /> steps executed per runbook</span>}>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {PLAYBOOKS.map((p) => {
            const doneN = (completed[p.id] ?? []).length
            const pct2 = Math.round((doneN / p.steps.length) * 100)
            return (
              <button key={p.id} onClick={() => setSelected(p.id)} className="rounded border border-zinc-800 bg-zinc-900/60 p-2.5 text-left transition-colors hover:border-amber-500/40">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-[10px] font-semibold text-zinc-300">{p.title}</span>
                  <span className={cn('shrink-0 font-mono text-[10px] font-bold', pct2 === 100 ? 'text-emerald-400' : pct2 > 0 ? 'text-amber-300' : 'text-zinc-600')}>{pct2}%</span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-zinc-800">
                  <div className={cn('h-full rounded-full transition-all', pct2 === 100 ? 'bg-emerald-400' : 'bg-amber-400')} style={{ width: `${pct2}%` }} />
                </div>
              </button>
            )
          })}
        </div>
      </Panel>
    </div>
  )
}
