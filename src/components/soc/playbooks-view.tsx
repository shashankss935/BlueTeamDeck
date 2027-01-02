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

import { useEffect, useMemo, useRef, useState } from 'react'
import { useDeskDialog } from './confirm-dialog'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { PLAYBOOKS, type CustomPlaybookMeta, type PlaybookStep } from '@/lib/soc/playbooks'
import { PLAYBOOKS as INVESTIGATION_PLAYBOOKS_DATA } from '@/lib/soc/training/playbooks'
import { InvestigationPlaybooks } from './training/playbooks'
import { downloadText } from '@/lib/soc/report-export'
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type { PlaybookAdvisorData } from '@/lib/soc/ai-task-types'
import { Panel, EmptyState, SeverityBadge, timeAgo } from './bits'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import {
  BookOpen, CheckCircle2, Circle, CircleDot, Plus, Trash2, Pen, ListChecks, Lightbulb,
  Search, History, Link2, Timer, TrendingUp, Workflow, ChevronDown,
  ArrowUp, ArrowDown, FilePlus2, LayoutList, Download, FlaskConical, Copy, Check,
  Server, User, Globe, Terminal, ExternalLink,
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
const MAX_APPLIES_TAGS = 4

function dedupeIds(ids: string[]): string[] {
  return [...new Set(ids.filter((id) => typeof id === 'string' && id.length > 0))]
}

function loadRuns(): Record<string, RunRecord> {
  if (typeof window === 'undefined') return {}
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RUNS_KEY) ?? '{}') as Record<string, RunRecord>
    if (!parsed || typeof parsed !== 'object') return {}
    const out: Record<string, RunRecord> = {}
    for (const [id, rec] of Object.entries(parsed)) {
      if (!rec || typeof rec !== 'object') continue
      out[id] = {
        startedAt: typeof rec.startedAt === 'number' ? rec.startedAt : Date.now(),
        lastStepAt: typeof rec.lastStepAt === 'number' ? rec.lastStepAt : Date.now(),
        done: Array.isArray(rec.done) ? dedupeIds(rec.done) : [],
        total: typeof rec.total === 'number' ? rec.total : 0,
      }
    }
    return out
  } catch {
    return {}
  }
}

function saveRuns(r: Record<string, RunRecord>) {
  if (typeof window === 'undefined') return
  try { window.localStorage.setItem(RUNS_KEY, JSON.stringify(r)) } catch { /* private mode */ }
}

function alertMatchesTags(alert: { status: string; type: string; title: string }, appliesTo: string[]): boolean {
  if (alert.status === 'Resolved' || !appliesTo.length) return false
  const alertType = alert.type.toLowerCase()
  const alertTitle = alert.title.toLowerCase()
  return appliesTo.some((raw) => {
    const w = raw.trim().toLowerCase()
    return w.length > 0 && (alertType.includes(w) || w.includes(alertType) || alertTitle.includes(w))
  })
}

function validDoneForSteps(ids: string[] | undefined, steps: PlaybookStep[]): string[] {
  if (!ids?.length || !steps.length) return []
  const allowed = new Set(steps.map((s) => s.id))
  return dedupeIds(ids).filter((id) => allowed.has(id))
}

interface DraftStep { title: string; description: string }

interface PendingSelect {
  title: string
  prevIds: Set<string>
}

interface SocStoreWithPlaybookSteps {
  playbookStepState?: Record<string, string[]>
}

export function PlaybooksView() {
  const desk = useDeskDialog()
  const { playbooks, act, alerts, setView, setQueueSearch, openEntityPivot, setIntelSeed, guideMode, serverStepState } = useSoc(
    useShallow((s) => ({
      playbooks: s.playbooks,
      act: s.act,
      alerts: s.alerts,
      setView: s.setView,
      setQueueSearch: s.setQueueSearch,
      openEntityPivot: s.openEntityPivot,
      setIntelSeed: s.setIntelSeed,
      guideMode: s.guideMode,
      serverStepState: (s as unknown as SocStoreWithPlaybookSteps).playbookStepState,
    })),
  )
  // v42: AI SOAR coverage advisor — server matches the catalog against
  // the live open queue and coaches coverage gaps
  const advisor = useAiTask<PlaybookAdvisorData>('playbook-advisor')
  const [libraryTab, setLibraryTab] = useState<'soar' | 'investigation'>('soar')
  const [selected, setSelected] = useState<string | null>(null)
  const [expandedAlertId, setExpandedAlertId] = useState<string | null>(null)
  const [copiedAlertId, setCopiedAlertId] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')
  const [sevFilter, setSevFilter] = useState<'all' | 'Critical' | 'High' | 'Medium'>('all')
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
  }, [])

  const copyRawLog = (alertId: string, text: string) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return
    void navigator.clipboard.writeText(text).then(() => {
      setCopiedAlertId(alertId)
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopiedAlertId(null), 1600)
    }).catch(() => { /* clipboard blocked */ })
  }

  // v14 run history (localStorage — SSR-safe hydration on mount)
  const [runs, setRuns] = useState<Record<string, RunRecord>>({})
  // local mirror of completed steps per playbook id (hydrated from localStorage + server playbookStepState)
  const [completed, setCompleted] = useState<Record<string, string[]>>({})
  const pendingSelectRef = useRef<PendingSelect | null>(null)

  useEffect(() => {
    const saved = loadRuns()
    if (Object.keys(saved).length === 0) return
    const t = window.setTimeout(() => {
      setRuns(saved)
      setCompleted((prev) => {
        const next = { ...prev }
        for (const [id, rec] of Object.entries(saved)) {
          next[id] = dedupeIds([...(next[id] ?? []), ...rec.done])
        }
        return next
      })
    }, 0)
    return () => window.clearTimeout(t)
  }, [])

  // Hydrate completed steps whenever server state ships playbookStepState
  useEffect(() => {
    if (!serverStepState || typeof serverStepState !== 'object') return
    const t = window.setTimeout(() => {
      setCompleted((prev) => {
        let changed = false
        const next: Record<string, string[]> = { ...prev }
        for (const [id, list] of Object.entries(serverStepState)) {
          if (!Array.isArray(list) || list.length === 0) continue
          const existing = next[id] ?? []
          const merged = dedupeIds([...existing, ...list])
          if (merged.length !== existing.length) {
            next[id] = merged
            changed = true
          }
        }
        return changed ? next : prev
      })
    }, 0)
    return () => window.clearTimeout(t)
  }, [serverStepState])

  // Auto-select newly created custom runbook once the refreshed playbooks slice arrives
  useEffect(() => {
    const pending = pendingSelectRef.current
    if (!pending) return
    const freshCustom = playbooks.filter((p) => p.custom && !pending.prevIds.has(p.id))
    const match = freshCustom.find((p) => p.custom?.title.trim() === pending.title) ?? freshCustom[0]
    if (match) {
      pendingSelectRef.current = null
      const t = window.setTimeout(() => setSelected(match.id), 0)
      return () => window.clearTimeout(t)
    }
  }, [playbooks])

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

  const doneList = validDoneForSteps(completed[selected ?? ''], steps)
  const pct = steps.length ? (doneList.length / steps.length) * 100 : 0

  async function run(action: Record<string, unknown>) {
    if (busy) return
    setBusy(true)
    const res = await act(action)
    if (res?.ok && action.type === 'playbook-step' && selected) {
      const stepId = String(action.stepId ?? '')
      if (stepId) {
        const liveStepIds = new Set(steps.map((s) => s.id))
        setCompleted((c) => {
          const merged = dedupeIds([...(c[selected] ?? []), stepId])
          const cleaned = liveStepIds.size ? merged.filter((id) => liveStepIds.has(id)) : merged
          return { ...c, [selected]: cleaned }
        })
        setRuns((r) => {
          const cur = r[selected] ?? { startedAt: Date.now(), lastStepAt: Date.now(), done: [], total: steps.length }
          const merged = dedupeIds([...cur.done, stepId])
          const cleaned = liveStepIds.size ? merged.filter((id) => liveStepIds.has(id)) : merged
          const next: Record<string, RunRecord> = {
            ...r,
            [selected]: { ...cur, lastStepAt: Date.now(), done: cleaned, total: steps.length },
          }
          saveRuns(next)
          return next
        })
      }
    } else if (res?.ok && action.type === 'playbook-remove-step' && selected) {
      const removedId = String(action.stepId ?? '')
      if (removedId) {
        setCompleted((c) => ({
          ...c,
          [selected]: (c[selected] ?? []).filter((id) => id !== removedId),
        }))
        setRuns((r) => {
          const cur = r[selected]
          if (!cur) return r
          const nextDone = dedupeIds(cur.done.filter((id) => id !== removedId))
          const next: Record<string, RunRecord> = {
            ...r,
            [selected]: { ...cur, done: nextDone, total: Math.max(0, steps.length - 1) },
          }
          saveRuns(next)
          return next
        })
      }
    }
    setBusy(false)
    return res
  }

  async function addStep() {
    if (!selected || !title.trim() || !desc.trim()) return
    await run({ type: 'playbook-add-step', playbookId: selected, title: title.trim(), description: desc.trim() })
    setTitle(''); setDesc(''); setOpen(false)
  }

  const parsedApplies = useMemo(
    () => nApplies.split(',').map((t) => t.trim()).filter(Boolean),
    [nApplies],
  )
  const appliesTooMany = parsedApplies.length > MAX_APPLIES_TAGS

  async function createRunbook() {
    if (appliesTooMany) {
      setAuthorMsg(`Too many applies-to tags (${parsedApplies.length}/${MAX_APPLIES_TAGS}). Remove ${parsedApplies.length - MAX_APPLIES_TAGS} tag(s) first.`)
      return
    }
    const draft = nSteps.map((s) => ({ title: s.title.trim(), description: s.description.trim() })).filter((s) => s.title)
    const createdTitle = nTitle.trim()
    const prevIds = new Set(playbooks.map((p) => p.id))
    setAuthorMsg(null)
    const res = await run({
      type: 'playbook-create',
      title: createdTitle,
      description: nDesc.trim(),
      severity: nSeverity,
      appliesTo: parsedApplies,
      steps: draft,
    })
    if (res?.ok) {
      const explicitId = (res as { playbookId?: string }).playbookId
      if (explicitId) {
        setSelected(explicitId)
        pendingSelectRef.current = null
      } else {
        pendingSelectRef.current = { title: createdTitle, prevIds }
      }
      setAuthoring(false)
      setNTitle(''); setNDesc(''); setNApplies(''); setNSteps([{ title: '', description: '' }])
    } else {
      setAuthorMsg(res?.message ?? 'Could not create the runbook.')
    }
  }

  async function deleteRunbook() {
    if (!selected || !customMeta) return
    const targetId = selected
    if (!(await desk.confirm({ title: 'Delete runbook', message: `Delete "${customMeta.title}"? Its ${steps.length} step(s) go with it — this cannot be undone.`, confirmLabel: 'Delete', tone: 'danger' }))) return
    const res = await run({ type: 'playbook-delete', playbookId: targetId })
    if (res?.ok) {
      setSelected(null)
      setCompleted((c) => { const n = { ...c }; delete n[targetId]; return n })
      setRuns((r) => { const n = { ...r }; delete n[targetId]; saveRuns(n); return n })
    }
  }

  async function moveStep(stepId: string, dir: 'up' | 'down') {
    await run({ type: 'playbook-move-step', stepId, dir })
  }

  function exportRunbookJson() {
    if (!live || !pbTitle) return
    const doneSet = new Set(doneList)
    const payload = {
      spec_version: 'cacao-lite-1.0',
      type: 'playbook',
      id: live.id,
      name: pbTitle,
      description: pbDescription ?? '',
      severity: pbSeverity,
      origin: customMeta ? 'authored' : 'canonical',
      icon: pbIcon,
      labels: pbAppliesTo,
      estimated_minutes: estMinutes(steps.length),
      canonical_step_count: steps.filter((s) => !s.amended).length,
      amended_step_count: steps.filter((s) => !!s.amended).length,
      exported_at: new Date().toISOString(),
      workflow_steps: steps.map((s, idx) => ({
        step_number: idx + 1,
        id: s.id,
        name: s.title,
        description: s.description,
        origin: s.amended ? 'authored' : 'canonical',
        completed: doneSet.has(s.id),
      })),
    }
    const slug = pbTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || live.id
    downloadText(`runbook-${slug}.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8')
  }

  // ---- library (base + authored) ----
  const authored = useMemo(() => playbooks.filter((p) => p.custom), [playbooks])
  const stepsById = useMemo(() => {
    const map = new Map<string, PlaybookStep[]>()
    for (const pb of PLAYBOOKS) map.set(pb.id, pb.steps)
    for (const p of playbooks) map.set(p.id, p.steps)
    return map
  }, [playbooks])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const match = (t: string, d: string, applies: string[]) =>
      !q || (t + ' ' + d + ' ' + applies.join(' ')).toLowerCase().includes(q)
    const base = PLAYBOOKS.filter((p) => (sevFilter === 'all' || p.severity === sevFilter) && match(p.title, p.description, p.appliesTo))
    const custom = authored.filter((p) => (sevFilter === 'all' || p.custom!.severity === sevFilter) && match(p.custom!.title, p.custom!.description, p.custom!.appliesTo))
    return [
      ...base.map((b) => ({
        id: b.id,
        title: b.title,
        description: b.description,
        severity: b.severity,
        icon: b.icon,
        steps: (stepsById.get(b.id) ?? b.steps).length,
        isCustom: false as const,
      })),
      ...custom.map((c) => ({
        id: c.id,
        title: c.custom!.title,
        description: c.custom!.description,
        severity: c.custom!.severity,
        icon: c.custom!.icon,
        steps: c.steps.length,
        isCustom: true as const,
      })),
    ]
  }, [query, sevFilter, authored, stepsById])

  // ---- v14: live alerts the selected playbook applies to ----
  const matchedAlerts = useMemo(() => {
    if (!selected) return []
    const base = PLAYBOOKS.find((p) => p.id === selected)
    const liveBook = playbooks.find((p) => p.id === selected)
    const wants = base?.appliesTo ?? liveBook?.custom?.appliesTo ?? []
    return alerts.filter((a) => alertMatchesTags(a, wants)).slice(0, 6)
  }, [selected, playbooks, alerts])

  // ---- v14: aggregate stats (stale/removed step IDs stripped) ----
  const totalLibrarySteps = useMemo(
    () => [...PLAYBOOKS.map((p) => stepsById.get(p.id) ?? p.steps), ...authored.map((a) => a.steps)].reduce((s, list) => s + list.length, 0),
    [authored, stepsById],
  )
  const matchedPlaybooksCount = useMemo(
    () => playbooks.filter((p) => {
      const wants = p.custom?.appliesTo ?? PLAYBOOKS.find((b) => b.id === p.id)?.appliesTo ?? []
      return alerts.some((a) => alertMatchesTags(a, wants))
    }).length,
    [playbooks, alerts],
  )
  const stats = useMemo(() => {
    let allDone = 0
    let fullRuns = 0
    const touched = new Set<string>()
    for (const [id, pbSteps] of stepsById.entries()) {
      const cleanedDone = validDoneForSteps(completed[id], pbSteps)
      const cleanedRunDone = validDoneForSteps(runs[id]?.done, pbSteps)
      const best = dedupeIds([...cleanedDone, ...cleanedRunDone])
      if (best.length > 0) touched.add(id)
      allDone += best.length
      if (pbSteps.length > 0 && best.length >= pbSteps.length) fullRuns += 1
    }
    return { allDone, playbooksTouched: touched.size, fullRuns, totalSteps: totalLibrarySteps }
  }, [completed, runs, stepsById, totalLibrarySteps])

  const runRecord = selected ? runs[selected] : undefined
  const runDoneCount = runRecord ? validDoneForSteps(runRecord.done, steps).length : 0
  const authoringValid = nTitle.trim().length >= 3 && !appliesTooMany && nSteps.some((s) => s.title.trim())

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-sd-ink">Playbooks & Process</h1>
          <p className="text-xs text-sd-sec-mid">
            {libraryTab === 'soar'
              ? 'SOAR console framing: match runbooks against the live queue, execute step-by-step, track run history — amend the base library, or author runbooks of your own.'
              : 'Guided L1 / L2 / L3 investigation walkthroughs covering every major alert type, with step checkoffs, pitfalls, and direct Training Lab launch.'}
          </p>
        </div>
        {libraryTab === 'soar' ? (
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
        ) : null}
      </div>

      {/* Unified dual-library switcher */}
      <div className="inline-flex rounded-lg border border-sd-line bg-sd-surface/60 p-1" role="tablist" aria-label="Playbook library switcher">
        <button
          role="tab"
          aria-selected={libraryTab === 'soar'}
          onClick={() => setLibraryTab('soar')}
          className={cn(
            'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
            libraryTab === 'soar'
              ? 'bg-sd-cobalt text-sd-base'
              : 'text-sd-sec-mid hover:text-sd-ink',
          )}
        >
          <Workflow className="h-3.5 w-3.5" />
          Operational Runbooks (SOAR)
          <span className={cn(
            'rounded px-1.5 py-0.5 font-mono text-[10px]',
            libraryTab === 'soar' ? 'bg-sd-base/20 text-sd-base' : 'bg-sd-line text-sd-sec-mid',
          )}>
            {PLAYBOOKS.length + authored.length}
          </span>
        </button>
        <button
          role="tab"
          aria-selected={libraryTab === 'investigation'}
          onClick={() => setLibraryTab('investigation')}
          className={cn(
            'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
            libraryTab === 'investigation'
              ? 'bg-sd-mint text-sd-base'
              : 'text-sd-sec-mid hover:text-sd-ink',
          )}
        >
          <FlaskConical className="h-3.5 w-3.5" />
          Investigation Playbooks (L1/L2/L3)
          <span className={cn(
            'rounded px-1.5 py-0.5 font-mono text-[10px]',
            libraryTab === 'investigation' ? 'bg-sd-base/20 text-sd-base' : 'bg-sd-line text-sd-sec-mid',
          )}>
            {INVESTIGATION_PLAYBOOKS_DATA.length}
          </span>
        </button>
      </div>

      {libraryTab === 'investigation' ? (
        <InvestigationPlaybooks />
      ) : (
      <>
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
                  <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">
                    <span>Applies to (comma-separated, max {MAX_APPLIES_TAGS})</span>
                    <span className={cn('font-mono', appliesTooMany ? 'text-sd-sevcrit' : 'text-sd-sec-dim')}>
                      {parsedApplies.length}/{MAX_APPLIES_TAGS}
                    </span>
                  </div>
                  <Input
                    value={nApplies}
                    onChange={(e) => setNApplies(e.target.value)}
                    placeholder="AI Security, Cloud Compromise"
                    aria-invalid={appliesTooMany}
                    className={cn(
                      'h-8 border-sd-line-soft bg-sd-surface text-xs placeholder:text-sd-sec-dim',
                      appliesTooMany && 'border-sd-sevcrit-btn-soft',
                    )}
                  />
                  {appliesTooMany ? (
                    <p className="mt-1 text-[10px] text-sd-sevcrit">
                      Server stores at most {MAX_APPLIES_TAGS} applies-to tags — remove {parsedApplies.length - MAX_APPLIES_TAGS} tag(s).
                    </p>
                  ) : null}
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
            {matchedPlaybooksCount}
          </div>
          <div className="text-[10px] text-sd-sec-dim">runbooks with open work</div>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[290px_minmax(0,1fr)]">
        {/* library */}
        <div data-soc-guide="playbooks.library" className="space-y-2 lg:sticky lg:top-4">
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
          <div className="max-h-[calc(100vh-220px)] overflow-y-auto rounded-lg border border-sd-line bg-sd-surface/40">
            {filtered.map((p) => {
              const pbSteps = stepsById.get(p.id) ?? []
              const doneN = validDoneForSteps(completed[p.id], pbSteps).length
              return (
                <button
                  key={p.id}
                  onClick={() => { setSelected(p.id); setExpandedAlertId(null) }}
                  data-pb-id={p.id}
                  className={cn(
                    'w-full border-b border-sd-line/70 border-l-2 px-3 py-3 text-left transition-colors',
                    selected === p.id ? 'border-l-sd-sevhigh bg-sd-line/60' : 'border-l-transparent hover:bg-sd-line/30',
                  )}
                >
                  <div className="flex items-center gap-2">
                    {p.isCustom ? <LayoutList className="h-3.5 w-3.5 shrink-0 text-sd-cobalt-text" /> : <BookOpen className="h-3.5 w-3.5 shrink-0 text-sd-sevhigh/80" />}
                    <span className="truncate text-xs font-semibold text-sd-ink-2">{p.title}</span>
                    {p.isCustom ? <span className="shrink-0 rounded bg-sd-cobalt/15 px-1 text-[8px] font-bold uppercase text-sd-cobalt-text">authored</span> : null}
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
        <div className="min-w-0 rounded-lg border border-sd-line bg-sd-surface/40 p-4">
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
                    variant="outline"
                    onClick={exportRunbookJson}
                    className="h-8 gap-1.5 border-sd-line-soft bg-sd-surface text-xs text-sd-sec-strong hover:border-sd-cobalt/50 hover:text-sd-cobalt-text"
                    title="Export canonical and custom steps as CACAO-lite JSON"
                  >
                    <Download className="h-3.5 w-3.5" /> Export JSON
                  </Button>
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
                    <span className="font-mono text-sd-sec-strong"> {runDoneCount}/{steps.length}</span> steps done
                  </span>
                  {runDoneCount >= steps.length && steps.length > 0 ? (
                    <span className="ml-auto rounded bg-sd-mint/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sd-mint-text">run complete</span>
                  ) : null}
                </div>
              ) : null}

              {/* v14: matched live alerts — open slides down in-place so learners study right inside Playbooks */}
              <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-3">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">
                  <Workflow className="h-3.5 w-3.5 text-sd-sevhigh/80" /> Live queue matches
                  <span className="font-normal normal-case text-sd-sec-dim">open any alert inline to inspect and learn how this runbook applies</span>
                </div>
                {matchedAlerts.length ? (
                  <div className="space-y-1.5">
                    {matchedAlerts.map((a) => {
                      const isExpanded = expandedAlertId === a.id
                      const hasExternalSrc = Boolean(a.srcIP && !/^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(a.srcIP))
                      const allowGuide = guideMode !== 'solo'
                      const contextualHints = [
                        a.hostname ? `Host ${a.hostname}` : null,
                        a.username ? `User ${a.username}` : null,
                        a.srcIP ? `Source ${a.srcIP}${a.srcPort ? `:${a.srcPort}` : ''}` : null,
                        a.dstIP ? `Dest ${a.dstIP}${a.dstPort ? `:${a.dstPort}` : ''}` : null,
                      ].filter((x): x is string => Boolean(x))
                      return (
                        <div
                          key={a.id}
                          className={cn(
                            'overflow-hidden rounded-md border transition-colors',
                            isExpanded
                              ? 'border-sd-cobalt/50 bg-sd-surface shadow-sm'
                              : 'border-sd-line/70 bg-sd-surface/70 hover:border-sd-line-soft',
                          )}
                        >
                          <div className="flex flex-wrap items-center gap-2 px-2.5 py-2">
                            <SeverityBadge s={a.severity} />
                            <button
                              type="button"
                              onClick={() => setExpandedAlertId((cur) => (cur === a.id ? null : a.id))}
                              className="min-w-0 flex-1 truncate text-left text-[11px] font-medium text-sd-sec-strong hover:text-sd-ink"
                              aria-expanded={isExpanded}
                            >
                              {a.title}
                            </button>
                            <span className="shrink-0 font-mono text-[9px] text-sd-sec-dim">{a.id}</span>
                            <Button
                              size="sm"
                              variant={isExpanded ? 'secondary' : 'ghost'}
                              aria-expanded={isExpanded}
                              aria-controls={`pb-alert-drawer-${a.id}`}
                              data-pb-alert-toggle={a.id}
                              className={cn(
                                'h-6 shrink-0 gap-1 px-2 text-[10px] font-semibold transition-colors',
                                isExpanded
                                  ? 'bg-sd-cobalt/15 text-sd-cobalt-text hover:bg-sd-cobalt/20'
                                  : 'text-sd-sevhigh hover:bg-sd-sevhigh-btn/10 hover:text-sd-sevhigh-text',
                              )}
                              onClick={() => setExpandedAlertId((cur) => (cur === a.id ? null : a.id))}
                            >
                              {isExpanded ? 'close' : 'open'}
                              <ChevronDown
                                className={cn(
                                  'h-3 w-3 transition-transform duration-200',
                                  isExpanded && 'rotate-180',
                                )}
                              />
                            </Button>
                          </div>

                          {/* Smooth CSS slide-down learning drawer */}
                          <div
                            id={`pb-alert-drawer-${a.id}`}
                            aria-hidden={!isExpanded}
                            className={cn(
                              'grid transition-[grid-template-rows,opacity] duration-300 ease-out',
                              isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                            )}
                          >
                            <div className="overflow-hidden">
                              <div className="space-y-3 border-t border-sd-line bg-sd-surface2/60 p-3">
                                {/* Metadata badges */}
                                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                  <Badge variant="outline" className="border-sd-line-soft bg-sd-surface text-[9px] text-sd-sec-strong">{a.type}</Badge>
                                  <Badge variant="outline" className="border-sd-line-soft bg-sd-surface text-[9px] text-sd-sec">{a.source}</Badge>
                                  {a.category ? <Badge variant="outline" className="border-sd-line-soft bg-sd-surface text-[9px] text-sd-sec">{a.category}</Badge> : null}
                                  <Badge variant="outline" className="border-sd-line-soft bg-sd-surface text-[9px] text-sd-sec">{a.status}</Badge>
                                  {a.detectionRule ? <span className="rounded bg-sd-line/70 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-strong">{a.detectionRule}</span> : null}
                                  {a.mitreId ? (
                                    <span className="rounded border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-sd-cobalt-text">
                                      {a.mitreId}{a.mitreName ? ` · ${a.mitreName}` : ''}
                                    </span>
                                  ) : null}
                                  <span className="ml-auto text-[9px] text-sd-sec-dim">{timeAgo(a.createdAt)}</span>
                                </div>

                                {/* What happened */}
                                <div className="space-y-1">
                                  <div className="text-[9.5px] font-bold uppercase tracking-wider text-sd-sec-mid">What this alert is reporting</div>
                                  <p className="text-[11.5px] leading-relaxed text-sd-ink-2">{a.description}</p>
                                </div>

                                {/* Affected context (clickable pivots stay in-module via drawer) */}
                                <div className="grid gap-2 sm:grid-cols-3">
                                  <div className="rounded border border-sd-line/80 bg-sd-surface/80 p-2">
                                    <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">
                                      <Server className="h-3 w-3" /> Host / Asset
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => a.hostname && openEntityPivot({ kind: 'host', value: a.hostname })}
                                      disabled={!a.hostname}
                                      className="mt-1 block truncate font-mono text-[11px] font-semibold text-sd-ink-2 hover:text-sd-cobalt-text hover:underline disabled:no-underline"
                                    >
                                      {a.hostname || '—'}
                                    </button>
                                    {a.assetRole ? <div className="truncate text-[9.5px] text-sd-sec-dim">{a.assetRole}</div> : null}
                                  </div>
                                  <div className="rounded border border-sd-line/80 bg-sd-surface/80 p-2">
                                    <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">
                                      <User className="h-3 w-3" /> Account
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => a.username && openEntityPivot({ kind: 'user', value: a.username })}
                                      disabled={!a.username}
                                      className="mt-1 block truncate font-mono text-[11px] font-semibold text-sd-ink-2 hover:text-sd-cobalt-text hover:underline disabled:no-underline"
                                    >
                                      {a.username || '—'}
                                    </button>
                                    {a.networkZone ? <div className="truncate text-[9.5px] text-sd-sec-dim">Zone: {a.networkZone}</div> : null}
                                  </div>
                                  <div className="rounded border border-sd-line/80 bg-sd-surface/80 p-2">
                                    <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">
                                      <Globe className="h-3 w-3" /> Network Flow
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-1 font-mono text-[10.5px] font-semibold text-sd-ink-2">
                                      <button
                                        type="button"
                                        onClick={() => a.srcIP && openEntityPivot({ kind: 'ip', value: a.srcIP })}
                                        disabled={!a.srcIP}
                                        className="hover:text-sd-cobalt-text hover:underline disabled:no-underline"
                                      >
                                        {a.srcIP || '—'}
                                      </button>
                                      <span className="text-sd-sec-dim">→</span>
                                      <button
                                        type="button"
                                        onClick={() => a.dstIP && openEntityPivot({ kind: 'ip', value: a.dstIP })}
                                        disabled={!a.dstIP}
                                        className="hover:text-sd-cobalt-text hover:underline disabled:no-underline"
                                      >
                                        {a.dstIP || '—'}
                                      </button>
                                    </div>
                                    <div className="text-[9.5px] text-sd-sec-dim">
                                      {a.protocol || '—'}{a.dstPort ? ` · port ${a.dstPort}` : ''}
                                    </div>
                                  </div>
                                </div>

                                {/* Raw telemetry snippet */}
                                {a.rawLog ? (
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider text-sd-sec-mid">
                                        <Terminal className="h-3 w-3" /> Raw telemetry sample
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => copyRawLog(a.id, a.rawLog)}
                                        className="inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec hover:border-sd-cobalt/50 hover:text-sd-ink"
                                      >
                                        {copiedAlertId === a.id ? <Check className="h-2.5 w-2.5 text-sd-mint" /> : <Copy className="h-2.5 w-2.5" />}
                                        {copiedAlertId === a.id ? 'Copied' : 'Copy'}
                                      </button>
                                    </div>
                                    <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-all rounded border border-sd-line bg-sd-surface p-2 font-mono text-[10px] leading-relaxed text-sd-sec-strong">
                                      {a.rawLog}
                                    </pre>
                                  </div>
                                ) : null}

                                {/* Guided analyst briefing (spoiler-free, hidden in Solo mode) */}
                                {allowGuide && a.triageGuide ? (
                                  <div className="flex items-start gap-2 rounded border border-sd-mint/25 bg-sd-mint/5 p-2.5 text-[11px] leading-relaxed text-sd-sec-strong">
                                    <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sd-mint" />
                                    <div>
                                      <div className="text-[9.5px] font-bold uppercase tracking-wider text-sd-mint-text">What to check first</div>
                                      <p className="mt-0.5">{a.triageGuide}</p>
                                    </div>
                                  </div>
                                ) : null}

                                {/* How this runbook walks through THIS alert */}
                                <div className="space-y-1.5 rounded border border-sd-line bg-sd-surface/80 p-2.5">
                                  <div className="flex flex-wrap items-center justify-between gap-1">
                                    <span className="text-[9.5px] font-bold uppercase tracking-wider text-sd-sec-mid">
                                      How “{pbTitle}” applies to {a.id}
                                    </span>
                                    {contextualHints.length ? (
                                      <span className="font-mono text-[9px] text-sd-sec-dim">
                                        {contextualHints.slice(0, 3).join(' · ')}
                                      </span>
                                    ) : null}
                                  </div>
                                  <ol className="space-y-1.5">
                                    {steps.map((st, idx) => {
                                      const stDone = doneList.includes(st.id)
                                      return (
                                        <li key={st.id} className="flex items-start gap-2 text-[10.5px]">
                                          <button
                                            type="button"
                                            disabled={stDone || busy}
                                            onClick={() => !stDone && void run({ type: 'playbook-step', playbookId: live.id, stepId: st.id })}
                                            className="mt-0.5 shrink-0"
                                            aria-label={stDone ? 'Step complete' : `Complete step ${idx + 1}`}
                                          >
                                            {stDone
                                              ? <CheckCircle2 className="h-3.5 w-3.5 text-sd-mint" />
                                              : <Circle className="h-3.5 w-3.5 text-sd-sec-dim hover:text-sd-cobalt-text" />}
                                          </button>
                                          <div className="min-w-0">
                                            <span className="mr-1.5 font-mono text-[9.5px] font-bold text-sd-sevhigh/80">{String(idx + 1).padStart(2, '0')}</span>
                                            <span className={cn('font-semibold', stDone ? 'text-sd-sec-mid line-through' : 'text-sd-ink-2')}>{st.title}:</span>{' '}
                                            <span className="text-sd-sec-mid">{st.description}</span>
                                          </div>
                                        </li>
                                      )
                                    })}
                                  </ol>
                                </div>

                                {/* Optional secondary links (never forced redirect) */}
                                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-sd-line/70 pt-2">
                                  <span className="text-[10px] text-sd-sec-dim">
                                    Verify evidence before deciding — this panel stays neutral and never reveals the verdict.
                                  </span>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {hasExternalSrc ? (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-6 gap-1 border-sd-line-soft bg-sd-surface px-2 text-[10px] text-sd-sec-strong hover:border-sd-cobalt/50 hover:text-sd-cobalt-text"
                                        onClick={() => { setIntelSeed({ value: a.srcIP, from: a.id }); setView('intel') }}
                                      >
                                        <Globe className="h-3 w-3" /> Check {a.srcIP} in Intel
                                      </Button>
                                    ) : null}
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-6 gap-1 px-2 text-[10px] text-sd-sec-mid hover:text-sd-ink"
                                      onClick={() => { setQueueSearch(a.id); setView('triage') }}
                                    >
                                      Go to Alert Triage <ExternalLink className="h-2.5 w-2.5" />
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })}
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
                  <span className="font-mono">{doneList.length}/{steps.length}</span>
                </div>
                <Progress value={pct} className="h-1.5 bg-sd-line" />
              </div>

              {/* Natural flowing steps list — fixes the fixed max-h overflow collision with Library coverage */}
              <div data-soc-guide="playbooks.steps" className="space-y-1.5">
                {steps.map((s, i) => {
                  const done = doneList.includes(s.id)
                  const canMove = s.amended
                  // v222 P1-11: three visible step states — done (mint),
                  // NEXT UP (cobalt accent), pending (muted).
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
                        <div className="flex flex-wrap items-center gap-2">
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
          {[
            ...PLAYBOOKS.map((p) => ({ id: p.id, title: p.title, steps: (stepsById.get(p.id) ?? p.steps).length, isCustom: false })),
            ...authored.map((p) => ({ id: p.id, title: p.custom!.title, steps: p.steps.length, isCustom: true })),
          ].map((p) => {
            const pbSteps = stepsById.get(p.id) ?? []
            const doneN = validDoneForSteps(completed[p.id], pbSteps).length
            const pct2 = Math.round((doneN / Math.max(p.steps, 1)) * 100)
            return (
              <button key={p.id} onClick={() => { setSelected(p.id); setExpandedAlertId(null) }} data-pb-cover={p.id} className="rounded border border-sd-line bg-sd-surface/60 p-2.5 text-left transition-colors hover:border-sd-sevhigh-btn/40">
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
      </>
      )}
      {desk.dialog}
    </div>
  )
}

