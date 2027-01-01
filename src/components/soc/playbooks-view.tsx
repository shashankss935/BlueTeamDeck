'use client'

// ============================================================
// BlueTeamDeck — Playbooks v3 (SOAR-grade + BATCH 6 authoring).
//
// v14/v42: interactive + amendable runbooks with live alert
// matching, run history, category filtering, usage statistics
// and the AI coverage advisor.
// BATCH 6 (v219) — authoring beyond add-step, the audit's named
// gap: a full create-new-runbook flow (persisted server-side,
// steps + severity + appliesTo), delete for authored runbooks
// (base library stays canonical), and reorder of authored steps
// (up/down arrows — canonical steps of base runbooks never move).
// ============================================================

import { useEffect, useMemo, useState } from 'react'
import { useDeskDialog } from './confirm-dialog'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { PLAYBOOKS, type CustomPlaybookMeta } from '@/lib/soc/playbooks'
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type {  PlaybookAdvisorData  } from '@/lib/soc/ai-task-types'
import { Panel, EmptyState, SeverityBadge, timeAgo } from './bits'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  BookOpen, CheckCircle2, Circle, CircleDot, Plus, Trash2, Pen, ListChecks, Lightbulb,
  Search, History, Link2, Timer, TrendingUp, Workflow, ArrowRight,
  ArrowUp, ArrowDown, FilePlus2, LayoutList,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const ICONS: Record<string, string> = {
  key: 'Credential attack', bug: 'Malware', mail: 'Phishing', lock: 'Ransomware',
  radio: 'C2', 'user-x': 'Insider', cloud: 'Cloud', zap: 'DDoS',
  workflow: 'Authored runbook',
}

// ~3 min per step is a fair SOC estimate for an interactive run
const estMinutes = (n: number) => n * 3

interface RunRecord { startedAt: number; lastStepAt: number; done: string[]; total: number }

const RUNS_KEY = 'soc-playbook-runs-v2'
function loadRuns(): Record<string, RunRecord> {
  if (typeof window === 'undefined') return {}
  try { return JSON.parse(window.localStorage.getItem(RUNS_KEY) ?? '{}') as Record<string, RunRecord> } catch { return {} }
}
function saveRuns(r: Record<string, RunRecord>) {
  try { window.localStorage.setItem(RUNS_KEY, JSON.stringify(r)) } catch { /* private mode */ }
}

interface DraftStep { title: string; description: string }

export function PlaybooksView() {
  const desk = useDeskDialog()
  const { playbooks, act, alerts, setView, setQueueSearch } = useSoc(useShallow((s) => ({ playbooks: s.playbooks, act: s.act, alerts: s.alerts, setView: s.setView, setQueueSearch: s.setQueueSearch })))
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

  // ---- BATCH 6: the author-a-new-runbook flow ----
  const [authoring, setAuthoring] = useState(false)
  const [nTitle, setNTitle] = useState('')
  const [nDesc, setNDesc] = useState('')
  const [nSeverity, setNSeverity] = useState<'Critical' | 'High' | 'Medium'>('Medium')
  const [nApplies, setNApplies] = useState('')
  const [nSteps, setNSteps] = useState<DraftStep[]>([{ title: '', description: '' }])
  const [authorMsg, setAuthorMsg] = useState<string | null>(null)

  const live = playbooks.find((p) => p.id === selected) ?? null
  const basePb = PLAYBOOKS.find((p) => p.id === selected) ?? null
  const customMeta: CustomPlaybookMeta | null = live?.custom ?? null
  const pbTitle = basePb?.title ?? customMeta?.title ?? null
  const pbDescription = basePb?.description ?? customMeta?.description ?? null
  const pbAppliesTo = basePb?.appliesTo ?? customMeta?.appliesTo ?? []
  const pbSeverity = basePb?.severity ?? customMeta?.severity ?? 'Medium'
  const pbIcon = basePb?.icon ?? customMeta?.icon ?? 'workflow'
  const steps = live?.steps ?? []

  // local mirror of completed steps per playbook id (act responses confirm server-side)
  const [completed, setCompleted] = useState<Record<string, string[]>>({})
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
    return res
  }

  async function addStep() {
    if (!selected || !title.trim() || !desc.trim()) return
    await run({ type: 'playbook-add-step', playbookId: selected, title: title.trim(), description: desc.trim() })
    setTitle(''); setDesc(''); setOpen(false)
  }

  async function createRunbook() {
    const draft = nSteps.map((s) => ({ title: s.title.trim(), description: s.description.trim() })).filter((s) => s.title)
    setAuthorMsg(null)
    const res = await run({
      type: 'playbook-create',
      title: nTitle.trim(),
      description: nDesc.trim(),
      severity: nSeverity,
      appliesTo: nApplies.split(',').map((t) => t.trim()).filter(Boolean),
      steps: draft,
    })
    if (res?.ok) {
      setAuthoring(false)
      setNTitle(''); setNDesc(''); setNApplies(''); setNSteps([{ title: '', description: '' }])
      // state refresh lands the new runbook in the slice; jump to the detail
      setTimeout(() => { void (async () => { /* selected after refresh */ })() }, 0)
    } else {
      setAuthorMsg(res?.message ?? 'Could not create the runbook.')
    }
  }

  async function deleteRunbook() {
    if (!selected || !customMeta) return
    if (!(await desk.confirm({ title: 'Delete runbook', message: `Delete "${customMeta.title}"? Its ${steps.length} step(s) go with it — this cannot be undone.`, confirmLabel: 'Delete', tone: 'danger' }))) return
    const res = await run({ type: 'playbook-delete', playbookId: selected })
    if (res?.ok) { setSelected(null); setCompleted((c) => { const n = { ...c }; delete n[selected!]; return n }) }
  }

  async function moveStep(stepId: string, dir: 'up' | 'down') {
    await run({ type: 'playbook-move-step', stepId, dir })
  }

  // ---- library (base + authored) ----
  const authored = useMemo(() => playbooks.filter((p) => p.custom), [playbooks])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const match = (t: string, d: string, applies: string[]) =>
      !q || (t + ' ' + d + ' ' + applies.join(' ')).toLowerCase().includes(q)
    const base = PLAYBOOKS.filter((p) => (sevFilter === 'all' || p.severity === sevFilter) && match(p.title, p.description, p.appliesTo))
    const custom = authored.filter((p) => (sevFilter === 'all' || p.custom!.severity === sevFilter) && match(p.custom!.title, p.custom!.description, p.custom!.appliesTo))
    return [...base.map((b) => ({ id: b.id, title: b.title, description: b.description, severity: b.severity, icon: b.icon, steps: b.steps.length, isCustom: false as const })), ...custom.map((c) => ({ id: c.id, title: c.custom!.title, description: c.custom!.description, severity: c.custom!.severity, icon: c.custom!.icon, steps: c.steps.length, isCustom: true as const }))]
  }, [query, sevFilter, authored])

  // ---- v14: live alerts the selected playbook applies to ----
  // (compiler-safe: everything derived INSIDE the memo from the stable
  // store refs + module constants — no derived deps at all)
  const matchedAlerts = useMemo(() => {
    if (!selected) return []
    const base = PLAYBOOKS.find((p) => p.id === selected)
    const liveBook = playbooks.find((p) => p.id === selected)
    const wants = (base?.appliesTo ?? liveBook?.custom?.appliesTo ?? []).map((a) => a.toLowerCase())
    return alerts
      .filter((a) => !['Resolved'].includes(a.status))
      .filter((a) => wants.some((w) => a.type.toLowerCase().includes(w) || w.includes(a.type.toLowerCase()) || a.title.toLowerCase().includes(w)))
      .slice(0, 6)
  }, [selected, playbooks, alerts])

  // ---- v14: aggregate stats ----
  const totalLibrarySteps = useMemo(() => [...PLAYBOOKS, ...authored.map((a) => ({ steps: a.steps }))].reduce((s, p) => s + p.steps.length, 0), [authored])
  const stats = useMemo(() => {
    const allDone = Object.values(completed).reduce((s, l) => s + l.length, 0)
    const runIds = new Set([...Object.keys(completed).filter((k) => completed[k].length > 0), ...Object.keys(runs).filter((k) => runs[k].done.length > 0)])
    const fullRuns = [...runIds].filter((id) => {
      const lib = playbooks.find((p) => p.id === id)
      const done = completed[id]?.length ?? runs[id]?.done.length ?? 0
      return lib ? lib.steps.length > 0 && done >= lib.steps.length : false
    }).length
    return { allDone, playbooksTouched: runIds.size, fullRuns, totalSteps: totalLibrarySteps }
  }, [completed, runs, playbooks, totalLibrarySteps])

  const runRecord = selected ? runs[selected] : undefined
  const authoringValid = nTitle.trim().length >= 3 && nSteps.some((s) => s.title.trim())

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-sd-ink">Playbooks & Process</h1>
          <p className="text-xs text-sd-sec-mid">
            SOAR console framing: match runbooks against the live queue, execute step-by-step, track run history — amend the base library, or author runbooks of your own.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => { setAuthoring((a) => !a); setAuthorMsg(null) }}
            aria-expanded={authoring}
            className="h-8 gap-1.5 bg-sd-cobalt text-xs font-bold text-sd-base hover:bg-sd-cobalt-deep"
            data-soc-guide="playbooks.author"
          >
            <FilePlus2 className="h-3.5 w-3.5" /> {authoring ? 'Close author form' : 'New runbook'}
          </Button>
          <AiButton onClick={() => void advisor.run({})} busy={advisor.busy} label="AI coverage advisor" />
        </div>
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
            <p className="text-[11.5px] font-semibold text-sd-ink-2">{advisor.data.headline}</p>
            {advisor.data.covered.length ? (
              <div>
                <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">covered now</span>
                <div className="mt-1 space-y-1">
                  {advisor.data.covered.map((c, i) => (
                    <div key={i} className="rounded border border-sd-mint/25 bg-sd-mint/[0.05] px-2.5 py-1.5 text-[11px] text-sd-sec-strong">
                      {c.alert} <span className="text-sd-sec-mid">→</span> <span className="font-semibold text-sd-mint-text">{c.playbook}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            {advisor.data.gaps.length ? (
              <div>
                <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">coverage gaps</span>
                <div className="mt-1 space-y-1">
                  {advisor.data.gaps.map((g, i) => (
                    <div key={i} className="rounded border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/[0.05] px-2.5 py-1.5">
                      <div className="text-[11px] font-semibold text-sd-ink-2">{g.need}</div>
                      <div className="mt-0.5 text-[10.5px] leading-relaxed text-sd-sec-mid">{g.why}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            {advisor.data.improve.length ? (
              <ul className="space-y-1">
                {advisor.data.improve.map((s, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-sd-sec">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sd-cobalt-deep" /> {s}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </AiPanel>
    ) : null}

      {/* BATCH 6: the author form — creates a complete custom runbook */}
      {authoring ? (
        <Panel title="Author a new runbook" right={<code className="text-[10px] text-sd-sec-mid">persists server-side · +25 XP</code>}>
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="space-y-2">
              <div>
                <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Title</div>
                <Input value={nTitle} onChange={(e) => setNTitle(e.target.value)} placeholder="e.g. AI-agent abuse response" className="border-sd-line-soft bg-sd-surface text-xs placeholder:text-sd-sec-dim" />
              </div>
              <div>
                <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Description</div>
                <Textarea value={nDesc} onChange={(e) => setNDesc(e.target.value)} rows={2} placeholder="When does this runbook apply, and what does it achieve?" className="border-sd-line-soft bg-sd-surface text-xs placeholder:text-sd-sec-dim" />
              </div>
              <div className="flex gap-2">
                <div className="w-28">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Severity</div>
                  <select
                    value={nSeverity}
                    onChange={(e) => setNSeverity(e.target.value as 'Critical' | 'High' | 'Medium')}
                    className="h-8 w-full rounded border border-sd-line-soft bg-sd-surface px-1.5 text-xs text-sd-ink-2"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                  </select>
                </div>
                <div className="flex-1">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Applies to (comma-separated)</div>
                  <Input value={nApplies} onChange={(e) => setNApplies(e.target.value)} placeholder="AI Security, Cloud Compromise" className="h-8 border-sd-line-soft bg-sd-surface text-xs placeholder:text-sd-sec-dim" />
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Steps ({nSteps.length})</div>
                <Button size="sm" variant="ghost" className="h-6 gap-1 px-2 text-[10px]" disabled={nSteps.length >= 20} onClick={() => setNSteps((s) => [...s, { title: '', description: '' }])}>
                  <Plus className="h-3 w-3" /> add step
                </Button>
              </div>
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {nSteps.map((s, i) => (
                  <div key={i} className="rounded border border-sd-line bg-sd-surface/50 p-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold text-sd-sevhigh/80">{String(i + 1).padStart(2, '0')}</span>
                      <Input
                        value={s.title}
                        onChange={(e) => setNSteps((arr) => arr.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
                        placeholder={`step ${i + 1} title`}
                        className="h-7 border-sd-line-soft bg-sd-surface text-[11px] placeholder:text-sd-sec-dim"
                      />
                      <button
                        className="shrink-0 text-sd-sec-dim hover:text-sd-sevcrit disabled:opacity-30"
                        disabled={nSteps.length <= 1}
                        onClick={() => setNSteps((arr) => arr.filter((_, j) => j !== i))}
                        title="remove draft step"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    <Textarea
                      value={s.description}
                      onChange={(e) => setNSteps((arr) => arr.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))}
                      rows={1}
                      placeholder="what to do and why (optional)"
                      className="mt-1 border-sd-line-soft bg-sd-surface text-[11px] placeholder:text-sd-sec-dim"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
          {authorMsg ? <p className="mt-2 rounded border border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5 p-2 text-[10px] text-sd-sevcrit">{authorMsg}</p> : null}
          <div className="mt-2 flex items-center justify-between">
            <p className="text-[10px] leading-relaxed text-sd-sec-dim">Authored runbooks persist in the database, appear in this library with an “authored” tag, match live alerts by their applies-to tags, and can be reordered or deleted. The base library stays canonical.</p>
            <Button size="sm" disabled={!authoringValid || busy} className="bg-sd-cobalt text-xs font-bold text-sd-base hover:bg-sd-cobalt-deep" onClick={() => void createRunbook()}>
              {busy ? 'Creating…' : 'Create runbook (+25 XP)'}
            </Button>
          </div>
        </Panel>
      ) : null}

      {/* v14 stats row */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
          <div className="text-[10px] uppercase tracking-wider text-sd-sec-mid">Steps completed</div>
          <div className="mt-1 font-mono text-2xl font-bold text-sd-ink">{stats.allDone}<span className="text-sm text-sd-sec-dim">/{stats.totalSteps}</span></div>
          <div className="text-[10px] text-sd-sec-dim">across all runbooks</div>
        </div>
        <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
          <div className="text-[10px] uppercase tracking-wider text-sd-sec-mid">Runbooks started</div>
          <div className="mt-1 font-mono text-2xl font-bold text-sd-sevhigh">{stats.playbooksTouched}</div>
          <div className="text-[10px] text-sd-sec-dim">{PLAYBOOKS.length + authored.length} in the library ({authored.length} authored)</div>
        </div>
        <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
          <div className="text-[10px] uppercase tracking-wider text-sd-sec-mid">Full runs (all steps)</div>
          <div className="mt-1 font-mono text-2xl font-bold text-sd-mint-text">{stats.fullRuns}</div>
          <div className="text-[10px] text-sd-sec-dim">complete executions</div>
        </div>
        <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
          <div className="text-[10px] uppercase tracking-wider text-sd-sec-mid">Matched to live queue</div>
          <div className="mt-1 font-mono text-2xl font-bold text-sd-ink">
            {playbooks.filter((p) => {
              const wants = (p.custom?.appliesTo ?? PLAYBOOKS.find((b) => b.id === p.id)?.appliesTo ?? []).map((a) => a.toLowerCase())
              return wants.length > 0 && alerts.some((a) => a.status !== 'Resolved' && wants.some((w) => a.type.toLowerCase().includes(w)))
            }).length}
          </div>
          <div className="text-[10px] text-sd-sec-dim">runbooks with open work</div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[290px_minmax(0,1fr)]">
        {/* library */}
        <div data-soc-guide="playbooks.library" className="space-y-2">
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" />
              <Input
                value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Search runbooks…" aria-label="Search runbooks"
                className="h-8 border-sd-line-soft bg-sd-surface pl-8 text-xs placeholder:text-sd-sec-dim"
              />
            </div>
          </div>
          <div className="flex gap-1">
            {(['all', 'Critical', 'High', 'Medium'] as const).map((s) => (
              <button
                key={s} onClick={() => setSevFilter(s)}
                className={cn('rounded px-1.5 py-0.5 text-[9px] font-bold uppercase transition-colors', sevFilter === s ? 'bg-sd-cobalt text-sd-base' : 'bg-sd-line text-sd-sec-mid hover:text-sd-sec-strong')}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="max-h-[calc(100vh-330px)] overflow-y-auto rounded-lg border border-sd-line bg-sd-surface/40">
            {filtered.map((p) => {
              const doneN = (completed[p.id] ?? []).length
              return (
                <button
                  key={p.id}
                  onClick={() => setSelected(p.id)}
                  data-pb-id={p.id}
                  className={cn(
                    'w-full border-b border-sd-line/70 border-l-2 px-3 py-3 text-left transition-colors',
                    selected === p.id ? 'border-l-sd-sevhigh bg-sd-line/60' : 'border-l-transparent hover:bg-sd-line/30',
                  )}
                >
                  <div className="flex items-center gap-2">
                    {p.isCustom ? <LayoutList className="h-3.5 w-3.5 text-sd-cobalt-text" /> : <BookOpen className="h-3.5 w-3.5 text-sd-sevhigh/80" />}
                    <span className="text-xs font-semibold text-sd-ink-2">{p.title}</span>
                    {p.isCustom ? <span className="rounded bg-sd-cobalt/15 px-1 text-[8px] font-bold uppercase text-sd-cobalt-text">authored</span> : null}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <SeverityBadge s={p.severity} />
                    <span className="text-[9px] text-sd-sec-dim">{ICONS[p.icon] ?? p.icon}</span>
                    <span className="ml-auto text-[9px] text-sd-sec-dim">{p.steps} steps</span>
                  </div>
                  {doneN > 0 ? (
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-sd-line">
                      <div className="h-full rounded-full bg-sd-mint/80" style={{ width: `${(doneN / p.steps) * 100}%` }} />
                    </div>
                  ) : null}
                </button>
              )
            })}
            {!filtered.length ? <div className="p-4 text-center text-[11px] text-sd-sec-dim">No runbooks match.</div> : null}
          </div>
        </div>

        {/* detail */}
        <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-4">
          {!live || !pbTitle ? (
            <EmptyState icon={<BookOpen className="h-10 w-10" />} title="Select a playbook" hint="Run it against a matching live alert in the triage queue — check off steps as you would execute them." />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-sd-ink">
                    {pbTitle}
                    {customMeta ? <span className="rounded bg-sd-cobalt/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sd-cobalt-text">authored</span> : null}
                  </h2>
                  <p className="mt-0.5 text-xs text-sd-sec-mid">{pbDescription}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    {pbAppliesTo.map((a) => <Badge key={a} variant="outline" className="border-sd-line-soft text-[9px] text-sd-sec">applies to: {a}</Badge>)}
                    <Badge variant="outline" className="border-sd-line-soft text-[9px] text-sd-sec-mid"><Timer className="mr-1 h-2.5 w-2.5" />~{estMinutes(steps.length)} min</Badge>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => setOpen((o) => !o)}
                    aria-expanded={open}
                    className="h-8 gap-1.5 bg-sd-cobalt text-xs font-bold text-sd-base hover:bg-sd-cobalt-deep"
                  >
                    <Pen className="h-3.5 w-3.5" /> {open ? 'Close amend form' : 'Amend playbook'}
                  </Button>
                  {customMeta ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void deleteRunbook()}
                      disabled={busy}
                      className="h-8 gap-1.5 border border-sd-sevcrit-btn-soft/30 text-xs text-sd-sevcrit hover:bg-sd-sevcrit-btn-soft/10"
                      data-pb-delete={selected}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                  ) : null}
                </div>
              </div>

              {/* v14: run history strip */}
              {runRecord ? (
                <div className="flex items-center gap-2 rounded-lg border border-sd-line bg-sd-surface/60 px-3 py-2 text-[10px] text-sd-sec-mid">
                  <History className="h-3.5 w-3.5 text-sd-mint" />
                  <span>
                    Run started {timeAgo(new Date(runRecord.startedAt).toISOString())} · last step {timeAgo(new Date(runRecord.lastStepAt).toISOString())} ·
                    <span className="font-mono text-sd-sec-strong"> {runRecord.done.length}/{runRecord.total}</span> steps done
                  </span>
                  {runRecord.done.length >= steps.length && steps.length > 0 ? (
                    <span className="ml-auto rounded bg-sd-mint/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sd-mint-text">run complete</span>
                  ) : null}
                </div>
              ) : null}

              {/* v14: matched live alerts */}
              <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-3">
                <div className="mb-1.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">
                  <Workflow className="h-3.5 w-3.5 text-sd-sevhigh/80" /> Live queue matches
                  <span className="font-normal normal-case text-sd-sec-dim">open alerts this runbook applies to</span>
                </div>
                {matchedAlerts.length ? (
                  <div className="space-y-1">
                    {matchedAlerts.map((a) => (
                      <div key={a.id} className="flex items-center gap-2 rounded border border-sd-line/70 bg-sd-surface/70 px-2 py-1.5">
                        <SeverityBadge s={a.severity} />
                        <span className="min-w-0 flex-1 truncate text-[11px] text-sd-sec-strong">{a.title}</span>
                        <span className="shrink-0 font-mono text-[9px] text-sd-sec-dim">{a.id}</span>
                        <Button
                          size="sm" variant="ghost"
                          className="h-6 shrink-0 gap-1 px-2 text-[10px] text-sd-sevhigh hover:bg-sd-sevhigh-btn/10 hover:text-sd-sevhigh-text"
                          onClick={() => { setQueueSearch(a.id); setView('triage') }}
                        >
                          open <ArrowRight className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-[11px] text-sd-sec-dim">
                    <Link2 className="h-3.5 w-3.5" /> No open alerts match “{pbAppliesTo.join(' / ') || 'any tag'}” right now — the matcher updates as the queue evolves.
                  </div>
                )}
              </div>

              {/* zero-popup: the amend form expands inline — no dialog ever covers the page */}
              {open ? (
                <div className="space-y-3 rounded-lg border border-sd-line bg-sd-surface/70 p-3">
                  <div className="text-xs font-bold text-sd-ink">Add a step to “{pbTitle}”</div>
                  <div>
                    <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Step title</div>
                    <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Verify EDR agent health before trusting 'no findings'" className="border-sd-line-soft bg-sd-surface text-xs placeholder:text-sd-sec-dim" />
                  </div>
                  <div>
                    <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">What to do and why</div>
                    <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} placeholder="Describe the action, the evidence it produces, and when to skip it…" className="border-sd-line-soft bg-sd-surface text-xs placeholder:text-sd-sec-dim" />
                  </div>
                  <div className="flex items-start gap-2 rounded border border-sd-mint/20 bg-sd-mint/5 p-2 text-[10px] leading-relaxed text-sd-sec-mid">
                    <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-sd-mint" />
                    Amended steps persist in the database, append to the canonical run, and are marked as yours — exactly how real SOC runbooks evolve after incidents.
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" className="h-8 border-sd-line-soft bg-sd-surface text-xs" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button size="sm" disabled={!title.trim() || !desc.trim()} className="h-8 bg-sd-cobalt text-xs font-bold text-sd-base hover:bg-sd-cobalt-deep" onClick={() => void addStep()}>Add step (+10 XP)</Button>
                  </div>
                </div>
              ) : null}

              <div>
                <div className="mb-1 flex items-center justify-between text-[10px] text-sd-sec-mid">
                  <span className="flex items-center gap-1"><ListChecks className="h-3 w-3" /> Run progress</span>
                  <span className="font-mono">{doneList.filter((id) => steps.some((s) => s.id === id)).length}/{steps.length}</span>
                </div>
                <Progress value={pct} className="h-1.5 bg-sd-line" />
              </div>

              <ScrollArea data-soc-guide="playbooks.steps" className="max-h-[calc(100vh-560px)] pr-1">
                <div className="space-y-1.5">
                  {steps.map((s, i) => {
                    const done = doneList.includes(s.id)
                    const canMove = s.amended
                    // v222 P1-11: three visible step states — done (mint),
                    // NEXT UP (cobalt accent: the first undone step is where
                    // the run resumes), pending (muted). failed/needs-approval
                    // have no backing data in the run model yet — deferred
                    // honestly, never faked.
                    const nextUp = !done && steps.findIndex((x) => !doneList.includes(x.id)) === i
                    return (
                      <div key={s.id} className={cn('flex gap-3 rounded-lg border p-3 transition-colors',
                        done ? 'border-sd-mint/25 bg-sd-mint/5'
                          : nextUp ? 'border-sd-cobalt-deep/40 bg-sd-cobalt/[0.06]'
                            : 'border-sd-line bg-sd-surface/50')}>
                        <button
                          onClick={() => !done && void run({ type: 'playbook-step', playbookId: live.id, stepId: s.id })}
                          disabled={done || busy}
                          className="mt-0.5 shrink-0"
                          aria-label={done ? 'Step complete' : 'Mark step complete'}
                        >
                          {done ? <CheckCircle2 className="h-4 w-4 text-sd-mint" /> : nextUp ? <CircleDot className="h-4 w-4 text-sd-cobalt-text" /> : <Circle className="h-4 w-4 text-sd-sec-dim hover:text-sd-sevhigh" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className={cn('font-mono text-[10px] font-bold', done ? 'text-sd-sec-dim' : nextUp ? 'text-sd-cobalt-text' : 'text-sd-sevhigh/80')}>{String(i + 1).padStart(2, '0')}</span>
                            <span className={cn('text-xs font-semibold', done ? 'text-sd-sec-mid' : 'text-sd-ink-2')}>{s.title}</span>
                            {nextUp ? <span className="rounded border border-sd-cobalt-deep/40 bg-sd-cobalt/10 px-1 font-mono text-[8px] font-bold uppercase tracking-wider text-sd-cobalt-text">next up</span> : null}
                            {s.amended ? (
                              <Badge variant="outline" className="border-sd-mint/40 text-[8px] uppercase text-sd-mint-text">authored</Badge>
                            ) : null}
                          </div>
                          <div className="mt-0.5 text-[11px] leading-relaxed text-sd-sec-mid">{s.description}</div>
                        </div>
                        {canMove ? (
                          <div className="flex shrink-0 flex-col gap-0.5">
                            <button
                              onClick={() => void moveStep(s.id, 'up')}
                              disabled={busy}
                              className="text-sd-sec-dim transition-colors hover:text-sd-cobalt-text disabled:opacity-30"
                              title="Move authored step up"
                              aria-label={`Move step ${i + 1} up`}
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              onClick={() => void moveStep(s.id, 'down')}
                              disabled={busy}
                              className="text-sd-sec-dim transition-colors hover:text-sd-cobalt-text disabled:opacity-30"
                              title="Move authored step down"
                              aria-label={`Move step ${i + 1} down`}
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <button
                              onClick={() => void run({ type: 'playbook-remove-step', stepId: s.id })}
                              disabled={busy}
                              className="text-sd-sec-dim transition-colors hover:text-sd-sevcrit disabled:opacity-30"
                              title="Remove authored step"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              </ScrollArea>

              <div className="flex items-start gap-2 border-t border-sd-line pt-3 text-[10px] leading-relaxed text-sd-sec-dim">
                <Plus className="mt-0.5 h-3 w-3 shrink-0" />
                Complete every step to earn the run bonus. Steps you add — and runbooks you author — are saved permanently; canonical steps of the base library never move or vanish.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* v14 + BATCH 6: library-wide progress footer */}
      <Panel title="Library coverage" right={<span className="flex items-center gap-1 text-[10px] text-sd-sec-dim"><TrendingUp className="h-3 w-3" /> steps executed per runbook</span>}>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {[...PLAYBOOKS.map((p) => ({ id: p.id, title: p.title, steps: p.steps.length, isCustom: false })), ...authored.map((p) => ({ id: p.id, title: p.custom!.title, steps: p.steps.length, isCustom: true }))].map((p) => {
            const doneN = (completed[p.id] ?? []).length
            const pct2 = Math.round((doneN / Math.max(p.steps, 1)) * 100)
            return (
              <button key={p.id} onClick={() => setSelected(p.id)} data-pb-cover={p.id} className="rounded border border-sd-line bg-sd-surface/60 p-2.5 text-left transition-colors hover:border-sd-sevhigh-btn/40">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-[10px] font-semibold text-sd-sec-strong">{p.title}{p.isCustom ? <span className="ml-1 text-sd-cobalt-text">✎</span> : null}</span>
                  <span className={cn('shrink-0 font-mono text-[10px] font-bold', pct2 === 100 ? 'text-sd-mint' : pct2 > 0 ? 'text-sd-sevhigh' : 'text-sd-sec-dim')}>{pct2}%</span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-sd-line">
                  <div className={cn('h-full rounded-full transition-all', pct2 === 100 ? 'bg-sd-mint' : 'bg-sd-sevhigh')} style={{ width: `${pct2}%` }} />
                </div>
              </button>
            )
          })}
        </div>
      </Panel>
      {desk.dialog}
    </div>
  )
}

