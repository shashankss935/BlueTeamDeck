'use client'

// ============================================================
// CyberRange SOC — Training Lab (v16 → v70)
// Three wings — the full analyst pipeline lives here now:
//   • Investigation School — teaches each of the 9 SOC modules:
//     what it is for, how an investigation flows through it,
//     vocabulary, hands-on live missions, knowledge check.
//   • Case Room (v70) — the solo, graded investigation workspace:
//     open a scenario case, query the world with KQL/SPL, collect
//     evidence, climb the handoff ladder, run containment +
//     recovery, file a one-shot verdict, read the debrief. The old
//     standalone Investigations view moved in here.
//   • Scenario Lab — choose level → mode → categories → difficulty
//     → length → skills → path, then run the graded scenario
//     workspace. Recommendations target the weakest skills;
//     readiness explains the level ladder.
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import type { PlatformAlert } from '@/lib/soc/store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScenarioWorkspace } from './training/scenario-workspace'
import { ModuleLessons } from './training/module-lessons'
import { CaseRoom } from './case-room'
import { FresherPath } from './training/fresher-path'
import { HuntingLabsPanel } from './training/hunting-labs'
import { PracticeAlerts } from './training/practice'
import { CertDrills } from './training/cert-drills'
import { HomeLabBridge } from './training/homelab-bridge'
import { SHIFT_PRESETS, SLA_SECONDS } from '@/lib/soc/timed-shift'
import type {
  AnalystLevel, AttemptSummary, DecisionDTO, LearningMode, LevelReadiness,
  NextRecommendation, ScenarioInstance, ScenarioLength, SkillId, TrainingSelection,
} from '@/lib/soc/training/types'
import {
  DIFFICULTIES, LENGTHS, MODES, SKILLS, TRAINING_CATEGORIES, TRAINING_PATHS,
  categorySpec, difficultySpec, lengthSpec, modeSpec, pathSpec, skillName,
} from '@/lib/soc/training/types'
import type { TrainingPath } from '@/lib/soc/training/types'
import { cn } from '@/lib/utils'
import {
  GraduationCap, Anchor, ArrowUpCircle, Bug, Cloud, Compass, Crosshair, GitBranch, Hammer,
  KeyRound, LandPlot, Lock, Mail, MoveHorizontal, Network, Radio, Route, ShieldAlert,
  ShieldOff, AlarmClock, Siren, SlidersHorizontal, Sparkles, Terminal, UploadCloud,
  UserX, BookOpen, Play, History, Trophy, TrendingUp, Users, Flame, Search, Zap,
  Briefcase as BriefcaseIcon, RefreshCw, WifiOff, Award,
} from 'lucide-react'

const ICONS: Record<string, typeof Mail> = {
  mail: Mail, bug: Bug, terminal: Terminal, lock: Lock, 'key-round': KeyRound, hammer: Hammer,
  'arrow-up-circle': ArrowUpCircle, anchor: Anchor, 'move-horizontal': MoveHorizontal, network: Network,
  radio: Radio, 'upload-cloud': UploadCloud, cloud: Cloud, 'shield-alert': ShieldAlert, 'user-x': UserX,
  'shield-off': ShieldOff, 'land-plot': LandPlot, 'git-branch': GitBranch,
  route: Route, compass: Compass, shift: AlarmClock, siren: Siren, crosshair: Crosshair, sliders: SlidersHorizontal,
  book: BookOpen, users: Users, flame: Flame,
}

// ============================================================
// v214 — the service contract fixes (cold-start repair).
//
// The old probe treated the state view's `200 null` (healthy, no
// active scenario) as a dead service and showed a "cold start"
// warning forever — retry re-fetched the same null. The server now
// answers objects ({ active: null }) and this side never guesses:
// the REAL failure (timeout / HTTP status / network) is the only
// thing that raises the banner, after ONE automatic retry with
// backoff. The 30s timeout keeps a cold serverless boot inside the
// budget instead of racing a short mobile timeout.
// ============================================================

const TRAINING_TIMEOUT_MS = 30_000

export interface TrainingFetchResult<T> {
  ok: boolean
  status: number
  data: T | null
  /** the real failure reason — surfaced verbatim, never guessed */
  error: string | null
}

async function fetchTrainingJson<T>(url: string, init: RequestInit, label: string): Promise<TrainingFetchResult<T>> {
  const attempt = async (): Promise<TrainingFetchResult<T>> => {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), TRAINING_TIMEOUT_MS)
    try {
      const r = await fetch(url, { ...init, signal: ctrl.signal })
      if (!r.ok) return { ok: false, status: r.status, data: null, error: `${label}: HTTP ${r.status}` }
      const data = (await r.json()) as T
      return { ok: true, status: r.status, data, error: null }
    } catch (err) {
      const timedOut = ctrl.signal.aborted
      return {
        ok: false, status: 0, data: null,
        error: `${label}: ${timedOut ? `timed out after ${TRAINING_TIMEOUT_MS / 1000}s` : err instanceof Error ? err.message : 'network error'}`,
      }
    } finally {
      clearTimeout(timer)
    }
  }
  const first = await attempt()
  if (first.ok) return first
  // one automatic retry with backoff BEFORE any warning reaches the user
  await new Promise((res) => setTimeout(res, 600))
  const second = await attempt()
  return second.ok ? second : first
}

// The nav prefetch lives in ./training/prefetch.ts — its own dependency-
// free module so soc-app can warm the Lab without pulling this whole
// code-split view into the initial bundle.

/** The catalog summary row the server ships (v214): the fields the
 *  Scenario Library renders + searches. Detail rides on `start`. */
interface CatalogSummary {
  key: string
  kind: 'single' | 'chain'
  title: string
  levels: AnalystLevel[]
  severity: string
  categories: string[]
}

/** Decode the v214 positional wire rows (schema pinned in
 *  catalog-summary.ts): [key, kind s|c, title, level bitmask, severity,
 * categories '|' — joined] → the summary shape this view uses. */
function decodeCatalogRows(rows: Array<[string, 's' | 'c', string, number, string, string]>): CatalogSummary[] {
  const LEVELS: AnalystLevel[] = ['L1', 'L2', 'L3']
  return rows.map((r) => ({
    key: r[0],
    kind: r[1] === 'c' ? 'chain' : 'single',
    title: r[2],
    levels: LEVELS.filter((_, i) => (r[3] & (1 << i)) !== 0),
    severity: r[4],
    categories: r[5] ? r[5].split('|') : [],
  }))
}
const Icon = ({ name, className }: { name: string; className?: string }) => {
  const C = ICONS[name] ?? Zap
  return <C className={className} aria-hidden />
}

const LEVEL_TONE: Record<AnalystLevel, string> = {
  L1: 'border-sd-mint/40 bg-sd-mint/5 text-sd-mint-text',
  L2: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/5 text-sd-sevhigh',
  L3: 'border-sd-cobalt/40 bg-sd-cobalt/5 text-sd-cobalt-fixed-text',
}

interface StateResp {
  active: (Omit<ScenarioInstance, 'decisions'> & { decisions: DecisionDTO[] }) | null
  report: unknown
  alerts?: Record<string, PlatformAlert>
}

export function TrainingView() {
  const trainingPreset = useSoc((s) => s.trainingPreset)
  const setTrainingPreset = useSoc((s) => s.setTrainingPreset)
  const setAcademySeed = useSoc((s) => s.setAcademySeed)
  const setView = useSoc((s) => s.setView)
  const [state, setState] = useState<StateResp | null>(() => {
    const cached = useSoc.getState().trainingLaunchCache
    if (cached?.active) {
      return {
        active: cached.active as unknown as StateResp['active'],
        report: null,
        alerts: (cached.alerts ?? {}) as StateResp['alerts'],
      }
    }
    return null
  })
  const [loading, setLoading] = useState(() => !useSoc.getState().trainingLaunchCache?.active)
  const [busy, setBusy] = useState(false)
  // v214: the REAL service failure (timeout / HTTP / network) after the
  // built-in retry — the only thing allowed to raise the banner. A
  // healthy empty lab ({ active: null }) is NOT a failure.
  const [unreachableErr, setUnreachableErr] = useState<string | null>(null)
  const [recommendations, setRecommendations] = useState<NextRecommendation[]>([])
  const [readiness, setReadiness] = useState<LevelReadiness[]>([])
  const [history, setHistory] = useState<AttemptSummary[]>([])
  const [catalog, setCatalog] = useState<CatalogSummary[]>([])

  // selection state
  const [level, setLevel] = useState<AnalystLevel>('L1')
  const [mode, setMode] = useState<LearningMode>('guided')
  const [cats, setCats] = useState<string[]>(['phishing'])
  const [difficulty, setDifficulty] = useState<TrainingSelection['difficulty']>('standard')
  const [length, setLength] = useState<ScenarioLength>('standard')
  const [skills, setSkills] = useState<SkillId[]>([])
  const [pathId, setPathId] = useState<string | undefined>(undefined)
  // v48 R12: optional generation seed — same seed reproduces the same scenario
  // values (replays, bug reports). Blank = random, as always.
  const [seedText, setSeedText] = useState('')
  const [libSearch, setLibSearch] = useState('')
  const [showLib, setShowLib] = useState(false)
  const [tab, setTab] = useState<'fresher' | 'school' | 'cases' | 'practice' | 'lab'>('fresher')
  const [practiceSub, setPracticeSub] = useState<'hunting' | 'alerts' | 'certs' | 'homelab'>('hunting')
  const [practiceSeedType, setPracticeSeedType] = useState<string | null>(null)
  const [previewShiftId, setPreviewShiftId] = useState<string>(SHIFT_PRESETS[1]?.id ?? SHIFT_PRESETS[0]?.id ?? '')

  const loadAll = useCallback(async (opts?: { background?: boolean }) => {
    if (!opts?.background) setLoading(true)
    try {
      // When already hydrated from a direct Train launch, refresh side panels
      // in the background without blocking the live scenario workspace.
      if (opts?.background) {
        const [rec, rdy, hist] = await Promise.all([
          fetchTrainingJson<{ recommendations: NextRecommendation[] }>('/api/soc/training?view=recommend', { cache: 'no-store' }, 'recommendations'),
          fetchTrainingJson<{ readiness: LevelReadiness[] }>('/api/soc/training?view=readiness', { cache: 'no-store' }, 'readiness'),
          fetchTrainingJson<{ history: AttemptSummary[] }>('/api/soc/training?view=history', { cache: 'no-store' }, 'history'),
        ])
        setRecommendations(rec.data?.recommendations ?? [])
        setReadiness(rdy.data?.readiness ?? [])
        setHistory(hist.data?.history ?? [])
        return
      }
      // v214 probe: ping FIRST. Ping imports nothing heavy (no engine,
      // no Prisma, no db-ensure) — milliseconds warm, ~1s cold — and it
      // boots the lambda so the heavier views below run on the instance
      // ping just warmed. A post-retry ping failure is the REAL banner
      // trigger; a healthy { active: null } state never is.
      const ping = await fetchTrainingJson<{ ok: boolean }>('/api/soc/training?view=ping', { cache: 'no-store' }, 'training ping')
      if (!ping.ok) {
        setState(null)
        setUnreachableErr(ping.error)
        return
      }
      const [st, rec, rdy, hist] = await Promise.all([
        fetchTrainingJson<StateResp>('/api/soc/training?view=state', { cache: 'no-store' }, 'training state'),
        fetchTrainingJson<{ recommendations: NextRecommendation[] }>('/api/soc/training?view=recommend', { cache: 'no-store' }, 'recommendations'),
        fetchTrainingJson<{ readiness: LevelReadiness[] }>('/api/soc/training?view=readiness', { cache: 'no-store' }, 'readiness'),
        fetchTrainingJson<{ history: AttemptSummary[] }>('/api/soc/training?view=history', { cache: 'no-store' }, 'history'),
      ])
      // the probe: ANY answered state call is a healthy service —
      // { active: null } is the normal empty lab, not a dead one
      if (st.ok) {
        setState(st.data ?? { active: null, report: null })
        setUnreachableErr(null)
      } else {
        setState(null)
        setUnreachableErr(st.error)
      }
      setRecommendations(rec.data?.recommendations ?? [])
      setReadiness(rdy.data?.readiness ?? [])
      setHistory(hist.data?.history ?? [])
    } finally {
      if (!opts?.background) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const cached = useSoc.getState().trainingLaunchCache
    if (cached?.active) {
      useSoc.getState().setTrainingLaunchCache(null)
      void loadAll({ background: true })
      return
    }
    void loadAll()
  }, [loadAll])

  // Load cached DB-free catalog summary once for live counts + LibraryBrowser
  useEffect(() => {
    fetch('/api/soc/training?view=catalog')
      .then((r) => r.json() as Promise<{ catalog: Array<[string, 's' | 'c', string, number, string, string]> }>)
      .then((r) => setCatalog(decodeCatalogRows(r.catalog ?? [])))
      .catch(() => setCatalog([]))
  }, [])

  const start = useCallback(async (selection: TrainingSelection) => {
    setBusy(true)
    try {
      const { autoStart: _auto, ...wireSelection } = selection
      void _auto
      const r = await fetch('/api/soc/training', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'start', selection: wireSelection }),
      })
      if (!r.ok) { setUnreachableErr(`scenario start: HTTP ${r.status}`); return }
      const j = (await r.json()) as {
        instance?: Omit<ScenarioInstance, 'decisions'>
        decisions?: DecisionDTO[]
        alerts?: StateResp['alerts']
      }
      if (j?.instance) {
        setState({
          active: { ...j.instance, decisions: j.decisions ?? [] },
          report: null,
          alerts: j.alerts ?? {},
        })
        setUnreachableErr(null)
        setLoading(false)
        void loadAll({ background: true })
        return
      }
      await loadAll()
    } catch (err) {
      setUnreachableErr(`scenario start: ${err instanceof Error ? err.message : 'network error'}`)
    } finally {
      setBusy(false)
    }
  }, [loadAll])

  // Deep-link launcher: copy ALL preset fields once, clear immediately, and
  // auto-start the exact scenario when templateKey or autoStart is set.
  useEffect(() => {
    if (!trainingPreset) return
    const nextSel: TrainingSelection = {
      level: trainingPreset.level,
      mode: trainingPreset.mode,
      categories: trainingPreset.categories,
      difficulty: trainingPreset.difficulty,
      length: trainingPreset.length,
      skills: trainingPreset.skills ?? [],
      pathId: trainingPreset.pathId,
      ...(trainingPreset.templateKey ? { templateKey: trainingPreset.templateKey } : {}),
      ...(trainingPreset.seed !== undefined ? { seed: trainingPreset.seed } : {}),
      ...(trainingPreset.crossLevel ? { crossLevel: trainingPreset.crossLevel } : {}),
    }
    setLevel(nextSel.level)
    setMode(nextSel.mode)
    setCats(nextSel.categories)
    setDifficulty(nextSel.difficulty)
    setLength(nextSel.length)
    setSkills(nextSel.skills)
    setPathId(nextSel.pathId)
    if (nextSel.seed !== undefined) setSeedText(String(nextSel.seed))
    const shouldLaunch = Boolean(trainingPreset.autoStart || trainingPreset.templateKey)
    setTrainingPreset(null)
    if (shouldLaunch) {
      void start(nextSel)
    } else {
      setTab('lab')
    }
  }, [trainingPreset, setTrainingPreset, start])

  async function abandon() {
    setBusy(true)
    try {
      await fetch('/api/soc/training', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'abandon' }) })
      await loadAll()
    } finally {
      setBusy(false)
    }
  }

  const seedNum = seedText.trim() !== '' && Number.isFinite(Number(seedText)) ? Math.abs(Math.floor(Number(seedText))) : undefined
  const selection: TrainingSelection = { level, mode, categories: cats, difficulty, length, skills, pathId, ...(seedNum !== undefined ? { seed: seedNum } : {}) }
  const singleTemplateCount = catalog.filter((c) => c.kind === 'single').length
  const chainCount = catalog.filter((c) => c.kind === 'chain').length

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center gap-3 text-sm text-sd-sec-mid">
        <span className="h-2 w-2 animate-ping rounded-full bg-sd-cobalt-deep" />
        Loading Training Lab…
      </div>
    )
  }

  // active scenario → workspace
  if (state?.active && state.active.status === 'active') {
    return (
      <ScenarioWorkspace
        key={state.active.id}
        instance={state.active}
        initialAlerts={state.alerts}
        onAbandon={() => void abandon()}
        onBack={() => void loadAll()}
      />
    )
  }

  const levelReadiness = readiness.find((r) => r.level === level)
  const modesForLevel = MODES.map((m) => ({ ...m, compatible: m.levels.includes(level) }))
  const path = pathId ? pathSpec(pathId) : undefined
  // v214: the banner is raised ONLY on a real, post-retry failure and
  // states the actual error (timeout / HTTP status / network) — never a
  // "cold start" guess, and never on the healthy empty lab.
  const stateUnreachable = !loading && unreachableErr != null

  return (
    <div className="space-y-4">
      {stateUnreachable && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-3 py-2 text-[12px] text-sd-sevhigh-text dark:text-sd-sevhigh">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>The training service is not answering — <span className="font-semibold">{unreachableErr}</span>. Starting a scenario will not work until it does.</span>
          <button
            onClick={() => void loadAll()}
            className="ml-auto inline-flex items-center gap-1 rounded border border-sd-sevhigh-btn/50 px-2 py-1 font-mono text-[10px] font-bold transition-colors hover:bg-sd-sevhigh-btn/20"
          >
            <RefreshCw className="h-3 w-3" /> retry
          </button>
        </div>
      )}
      {/* header + wing tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black tracking-tight text-sd-ink"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sd-cobalt-deep/15 shadow-sm"><GraduationCap className="h-4 w-4 text-sd-cobalt-text" /></span> Training <span className="text-neon-gradient">Lab</span></h1>
          <p className="mt-0.5 text-xs text-sd-sec">
            {tab === 'fresher'
              ? 'Start Here — zero-to-L2 guided foundations with lessons, confidence calibration, mistake notebook, alert playbooks, and closure-note practice.'
              : tab === 'school'
                ? 'One clear path: Day-0 basics, investigation method, L1/L2 ladder, module deep-dives, graded scenarios. The green card always shows your next move.'
                : tab === 'cases'
                  ? 'Case Room — the solo checkride: open a scenario case, query telemetry with KQL/SPL, collect citable evidence, climb the handoff ladder, run containment + recovery, file a one-shot verdict. Refresh-safe; the case is yours alone.'
                  : tab === 'practice'
                    ? 'Practice & Labs — real-world free hunting labs, live & worked-example alert trainer, 39 certification readiness drills, homelab builds, and timed-shift SLA presets.'
                    : 'Scenario Lab — level, mode, category, difficulty, length and objectives shape the scenario, the decision script and the grading.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-md border border-sd-line bg-sd-surface2 p-1">
          <button
            type="button"
            onClick={() => setTab('fresher')} className={cn('flex items-center gap-1.5 rounded px-3 py-1.5 text-[11.5px] font-semibold transition-colors', tab === 'fresher' ? 'bg-sd-cobalt-btn text-sd-on-cobalt' : 'text-sd-sec-mid hover:text-sd-ink')}>Start Here</button>
          <button onClick={() => setTab('school')}
            className={cn('flex items-center gap-1.5 rounded px-3 py-1.5 text-[11.5px] font-semibold transition-colors', tab === 'school' ? 'bg-sd-cobalt-btn text-sd-on-cobalt' : 'text-sd-sec-mid hover:text-sd-ink')}
          >
            <BookOpen className="h-3.5 w-3.5" /> Investigation School
          </button>
          <button
            type="button"
            onClick={() => setTab('cases')}
            className={cn('flex items-center gap-1.5 rounded px-3 py-1.5 text-[11.5px] font-semibold transition-colors', tab === 'cases' ? 'bg-sd-cobalt-btn text-sd-on-cobalt' : 'text-sd-sec-mid hover:text-sd-ink')}
          >
            <BriefcaseIcon className="h-3.5 w-3.5" /> Case Room
          </button>
          <button
            type="button"
            onClick={() => setTab('practice')}
            className={cn('flex items-center gap-1.5 rounded px-3 py-1.5 text-[11.5px] font-semibold transition-colors', tab === 'practice' ? 'bg-sd-cobalt-btn text-sd-on-cobalt' : 'text-sd-sec-mid hover:text-sd-ink')}
          >
            <Crosshair className="h-3.5 w-3.5" /> Practice &amp; Labs
          </button>
          <button
            type="button"
            onClick={() => setTab('lab')}
            className={cn('flex items-center gap-1.5 rounded px-3 py-1.5 text-[11.5px] font-semibold transition-colors', tab === 'lab' ? 'bg-sd-cobalt-btn text-sd-on-cobalt' : 'text-sd-sec-mid hover:text-sd-ink')}
          >
            <Play className="h-3.5 w-3.5" /> Scenario Lab
          </button>
        </div>
      </div>

      {tab === 'fresher' ? (<FresherPath />) : tab === 'school' ? (
        <ModuleLessons
          key="school"
          attempts={history.length}
          onGoLab={() => { setTab('lab'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
          onGoCases={() => { setTab('cases'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
        />
      ) : tab === 'cases' ? (
        <CaseRoom key="cases" />
      ) : tab === 'practice' ? (
        <div key="practice" className="space-y-4">
          {/* Timed Shift Presets — SLA preview card */}
          <section className="rounded-lg border border-sd-line bg-sd-surface/50 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <AlarmClock className="h-4 w-4 text-sd-cobalt-text" />
              <h2 className="text-xs font-black uppercase tracking-wider text-sd-ink">Timed Shift Presets</h2>
              <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-mid">SLA mode preview</span>
              <span className="ml-auto text-[10px] text-sd-sec-dim">Pick a shift length to pre-select Scenario Lab pacing</span>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {SHIFT_PRESETS.map((preset) => {
                const active = previewShiftId === preset.id
                const mappedLen: ScenarioLength = preset.id === 'sprint' ? 'quick' : preset.id === 'full' ? 'full' : preset.id === 'extended' ? 'extended' : 'standard'
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPreviewShiftId(preset.id)}
                    className={cn(
                      'press rounded-md border p-2.5 text-left transition-all',
                      active ? 'border-sd-cobalt-deep/60 bg-sd-cobalt-deep/10 shadow-sm' : 'card-hover border-sd-line bg-sd-surface/60',
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-sd-ink">{preset.label}</span>
                      <span className={cn('ml-auto rounded px-1.5 py-0.5 font-mono text-[8.5px] font-bold', preset.slaEnabled ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh' : 'bg-sd-mint/15 text-sd-mint-text')}>
                        {preset.slaEnabled ? 'SLA on' : 'SLA off'}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] leading-snug text-sd-sec-mid">{preset.blurb}</p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[9px] font-mono text-sd-sec-dim">
                      <span>{preset.slaEnabled ? `Crit ${SLA_SECONDS.Critical.pickup}s / ${Math.round(SLA_SECONDS.Critical.resolve / 60)}m` : 'untimed depth focus'}</span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation()
                          setLength(mappedLen)
                          setTab('lab')
                          window.scrollTo({ top: 0, behavior: 'smooth' })
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            e.stopPropagation()
                            setLength(mappedLen)
                            setTab('lab')
                            window.scrollTo({ top: 0, behavior: 'smooth' })
                          }
                        }}
                        className="rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-1.5 py-0.5 font-bold text-sd-cobalt-text hover:bg-sd-cobalt/20"
                      >
                        use in Lab
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Sub-pills for built-in practice modules */}
          <div className="flex flex-wrap gap-1.5 rounded-lg border border-sd-line bg-sd-surface/60 p-1.5">
            {([
              { id: 'hunting', label: 'Hunting Labs', icon: Compass },
              { id: 'alerts', label: 'Alert Practice', icon: Zap },
              { id: 'certs', label: 'Cert Drills', icon: Award },
              { id: 'homelab', label: 'HomeLab Bridge', icon: Hammer },
            ] as const).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPracticeSub(p.id)}
                className={cn(
                  'press flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition-colors',
                  practiceSub === p.id ? 'bg-sd-cobalt text-sd-base shadow-sm' : 'text-sd-sec-mid hover:text-sd-ink',
                )}
              >
                <p.icon className="h-3.5 w-3.5" /> {p.label}
              </button>
            ))}
          </div>

          {practiceSub === 'hunting' ? (
            <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-4">
              <HuntingLabsPanel />
            </div>
          ) : practiceSub === 'alerts' ? (
            <PracticeAlerts
              seedType={practiceSeedType}
              onSeedConsumed={() => setPracticeSeedType(null)}
              onRunScenario={(categoryId, lvl) => {
                setLevel(lvl)
                setCats([categoryId])
                setTab('lab')
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            />
          ) : practiceSub === 'certs' ? (
            <CertDrills
              onOpenDrill={(ref) => {
                setAcademySeed({ examId: ref })
                setView('academy')
              }}
            />
          ) : (
            <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-4">
              <HomeLabBridge />
            </div>
          )}
        </div>
      ) : (
      <div key="lab" className="stagger-children space-y-4">
      <>

      {/* first-run helper — removes the "where do I even start" moment */}
      {!history.length ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sd-mint/25 bg-sd-mint/5 p-3">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-sd-mint-text" />
          <p className="min-w-0 flex-1 text-[11px] leading-snug text-sd-sec-strong">
            <span className="font-semibold text-sd-mint-text">First scenario?</span> Everything below is already set to a sensible first run — L1 · Guided · Phishing · Standard. Change nothing, or start it in one click. (Want the guided tour instead? The <span className="font-semibold text-sd-cobalt-text">Investigation School</span> tab walks you here step by step.)
          </p>
          <Button
            disabled={busy} onClick={() => void start(selection)}
            className="press h-8 shrink-0 bg-sd-cobalt px-4 text-[11px] font-bold text-sd-base shadow-sm hover:bg-sd-cobalt-deep"
          >
            <Play className="mr-1 h-3.5 w-3.5" /> {busy ? 'Generating…' : 'Start my first scenario'}
          </Button>
        </div>
      ) : null}

      {/* recommendation banner */}
      {recommendations.length ? (
        <div className="rounded-lg border border-sd-cobalt-deep/25 bg-sd-cobalt-deep/5 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-sd-cobalt-text"><Sparkles className="h-3.5 w-3.5" /> Recommended for you — targeted at your weakest skills</div>
          <div className="grid gap-2 sm:grid-cols-3">
            {recommendations.map((r, i) => (
              <button key={i} disabled={busy} onClick={() => void start(r.selection)} className="card-hover press rounded-md border border-sd-line bg-sd-surface/60 p-2.5 text-left transition-colors">
                <div className="text-[11px] font-semibold text-sd-ink-2">{r.label}</div>
                <div className="mt-0.5 text-[10px] leading-snug text-sd-sec-mid">{r.reason}</div>
                <div className="mt-1 font-mono text-[9px] text-sd-cobalt-deep/70">{r.selection.level} · {modeSpec(r.selection.mode).name}</div>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* STEP 1 — level */}
      <section>
        <span data-soc-guide="training.scenario" className="contents" aria-hidden="true"><SectionTitle n={1} title="Choose your analyst level" /></span>
        <div className="stagger-children grid gap-2 md:grid-cols-3">
          {(['L1', 'L2', 'L3'] as AnalystLevel[]).map((l) => {
            const rdy = readiness.find((x) => x.level === l)
            const active = level === l
            return (
              <button
                key={l} onClick={() => {
                  setLevel(l)
                  // v25: difficulty is tier-coupled in the Lab — an L3 run ships
                  // the advanced decoy rate/noise/hint cost of its tier by
                  // default (matches the "practice this alert" entry point).
                  setDifficulty(l === 'L3' ? 'advanced' : l === 'L2' ? 'intermediate' : 'standard')
                }}
                className={cn('press rounded-lg border p-3 text-left transition-all', active ? cn(LEVEL_TONE[l], 'shadow-sm') : 'card-hover border-sd-line bg-sd-surface/40')}
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-black">{l}</span>
                  <span className="text-[11px] font-semibold text-sd-ink-2">{l === 'L1' ? 'SOC Analyst — Triage' : l === 'L2' ? 'Incident Investigator' : 'Senior — Hunt & Detect'}</span>
                  {rdy?.ready ? <span className="ml-auto rounded bg-sd-mint/15 px-1.5 py-0.5 text-[9px] font-bold text-sd-mint">READY</span> : null}
                </div>
                <p className="mt-1 text-[10px] leading-snug text-sd-sec-mid">{l === 'L1' ? 'Operational triage: judge real alerts, run guided queries, classify TP/FP/benign, escalate with evidence.' : l === 'L2' ? 'Correlate related alerts across sources, rebuild timelines, scope incidents and recommend containment.' : 'Hunt independently, test detection logic against benign lookalikes, tune rules and document residual risk.'}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {(l === 'L1'
                    ? ['raw log + entities', 'intel verdict', 'MITRE map', 'AI coach', 'checklist']
                    : l === 'L2'
                      ? ['all L1 tooling', '+ timeline rebuild', '+ deep intel pivots', 'correlation board']
                      : ['all L2 tooling', '+ SPL/KQL hunts', '+ detection bench', 'residual-risk report']
                  ).map((tool) => (
                    <span key={tool} className="rounded border border-sd-line bg-sd-surface/80 px-1 py-0.5 font-mono text-[8px] text-sd-sec-mid">{tool}</span>
                  ))}
                </div>
              </button>
            )
          })}
        </div>
        {levelReadiness && !levelReadiness.ready ? (
          <p className="mt-1.5 text-[10px] text-sd-sec-dim">Readiness note: {levelReadiness.lines.filter((x) => !x.met).slice(0, 2).map((x) => `${x.label} ${x.current}/${x.threshold}`).join(' · ')} — you can still train at {level}; readiness unlocks with scored scenarios.</p>
        ) : null}
      </section>

      {/* STEP 2 — mode */}
      <section>
        <SectionTitle n={2} title="Choose a learning mode" />
        <div className="stagger-children grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {modesForLevel.map((m) => {
            const active = mode === m.id
            // v25: incompatible modes are hard-blocked, not dimmed-and-selectable —
            // an L1 hunt run used to compile decisions pointing at locked tabs.
            const blocked = !m.compatible
            return (
              <button
                key={m.id}
                disabled={blocked}
                onClick={() => setMode(m.id)}
                title={blocked ? `${m.name} unlocks at ${m.levels.join(' / ')} — its decision script needs tooling this tier cannot open yet.` : m.blurb}
                className={cn('press rounded-lg border p-3 text-left transition-all', active ? 'border-sd-cobalt-deep/50 bg-sd-cobalt-deep/10 shadow-sm' : 'card-hover border-sd-line bg-sd-surface/40', blocked && 'cursor-not-allowed opacity-40')}
              >
                <div className="flex items-center gap-2 text-[11px] font-semibold text-sd-ink-2">
                  <Icon name={m.icon} className={cn('h-3.5 w-3.5', active ? 'text-sd-cobalt-text' : 'text-sd-mint')} />
                  {m.name}
                  {m.recommended === level ? <span className="ml-auto rounded bg-sd-mint/15 px-1 text-[9px] font-bold text-sd-mint-text">rec.</span> : null}
                </div>
                <p className="mt-1 text-[10px] leading-snug text-sd-sec-mid">{m.blurb}</p>
                {blocked ? <p className="mt-1 text-[9px] font-semibold text-sd-sevhigh-btn-yellow/80">unlocks at {m.levels.join(' / ')}</p> : null}
              </button>
            )
          })}
        </div>
      </section>

      {/* STEP 3 — categories */}
      <section>
        <SectionTitle n={3} title="Choose alert categories (one or more)" />
        <div className="grid gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
          {TRAINING_CATEGORIES.map((c) => {
            const active = cats.includes(c.id)
            return (
              <button
                key={c.id}
                onClick={() => setCats((cur) => (cur.includes(c.id) ? cur.filter((x) => x !== c.id) : [...cur, c.id]))}
                title={c.blurb}
                className={cn('press rounded-md border p-2 text-left transition-all', active ? 'border-sd-cobalt-deep/60 bg-sd-cobalt-deep/10 text-sd-cobalt-fixed-text shadow-sm' : 'card-hover border-sd-line bg-sd-surface/40')}
              >
                <div className="flex items-center gap-1.5 text-[10px] font-semibold"><Icon name={c.icon} className={cn('h-3 w-3', active ? 'text-sd-cobalt-text' : 'text-sd-mint')} /> {c.name}</div>
              </button>
            )
          })}
        </div>
        {!cats.length ? <p className="mt-1 text-[10px] text-sd-sevhigh-btn-yellow/80">No categories selected — the scenario will be drawn from the whole library.</p> : null}
      </section>

      {/* STEP 4/5/6 — difficulty, length, skills */}
      <section className="grid gap-3 lg:grid-cols-3">
        <div>
          <SectionTitle n={4} title="Difficulty" />
          <div className="space-y-1">
            {DIFFICULTIES.map((d) => (
              <button key={d.id} onClick={() => setDifficulty(d.id)} title={d.blurb}
                className={cn('press w-full rounded-md border px-2.5 py-1.5 text-left transition-all', difficulty === d.id ? 'border-sd-cobalt-deep/50 bg-sd-cobalt-deep/10 shadow-sm' : 'hover:border-sd-sec-dim border-sd-line bg-sd-surface/40')}>
                <span className="text-[11px] font-semibold text-sd-ink-2">{d.name}</span>
                <span className="ml-2 text-[9px] text-sd-sec-mid">{d.blurb}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <SectionTitle n={5} title="Scenario length" />
          <div className="space-y-1">
            {LENGTHS.map((l) => (
              <button key={l.id} onClick={() => setLength(l.id)} title={`${l.decisionCap} decision points max`}
                className={cn('press w-full rounded-md border px-2.5 py-1.5 text-left transition-all', length === l.id ? 'border-sd-cobalt-deep/50 bg-sd-cobalt-deep/10 shadow-sm' : 'hover:border-sd-sec-dim border-sd-line bg-sd-surface/40')}>
                <span className="text-[11px] font-semibold text-sd-ink-2">{l.name}</span>
                <span className="ml-2 font-mono text-[9px] text-sd-sec-mid">{l.minutes}</span>
              </button>
            ))}
          </div>
          <p className="mt-1 text-[9px] text-sd-sec-dim">Durations are estimates — you can pause and resume at any time.</p>
        </div>
        <div>
          <span data-soc-guide="training.objectives" className="contents" aria-hidden="true"><SectionTitle n={6} title="Practice objectives (optional)" /></span>
          <div className="flex flex-wrap gap-1">
            {SKILLS.map((s) => (
              <button key={s.id} onClick={() => setSkills((cur) => (cur.includes(s.id) ? cur.filter((x) => x !== s.id) : [...cur, s.id]))} title={s.desc}
                className={cn('press rounded-full border px-2 py-0.5 text-[9px] font-semibold transition-all', skills.includes(s.id) ? 'border-sd-cobalt-deep/60 bg-sd-cobalt-deep/15 text-sd-cobalt-text shadow-sm' : 'border-sd-line bg-sd-surface/40 text-sd-sec-mid hover:text-sd-sec-strong')}>
                {s.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* STEP 7 — training paths */}
      <section>
        <SectionTitle n={7} title="Training path (optional)" />
        <div className="stagger-children grid gap-1.5 sm:grid-cols-2 lg:grid-cols-5">
          {TRAINING_PATHS.map((p) => {
            // v22: real prerequisite tracking — a prerequisite counts only when a
            // scenario launched from THAT path passed (≥50%); anything else is noise
            const prereqOk = p.prerequisites.every((pr) => history.some((h) => h.pathId === pr && h.pct >= 50))
            const passedOnPath = history.filter((h) => h.pathId === p.id && h.pct >= 50).length
            const bestOnPath = history.filter((h) => h.pathId === p.id).reduce((m, h) => Math.max(m, h.pct), 0)
            const stages = pathStages(p)
            const active = pathId === p.id
            return (
              <button key={p.id} onClick={() => { setPathId(active ? undefined : p.id); setLevel(p.levels[0]); setMode(p.modes[0]); setCats(p.categories.slice(0, 2)) }}
                title={p.blurb}
                className={cn('press rounded-md border p-2.5 text-left transition-all', active ? 'border-sd-sevhigh-btn/60 bg-sd-sevhigh-btn/10 shadow-sm' : 'card-hover border-sd-line bg-sd-surface/40')}>
                <div className="flex items-center gap-1 text-[10px] font-semibold text-sd-ink-2">
                  <Route className="h-3 w-3 text-sd-sevhigh" /> {p.name}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {p.levels.map((l) => <span key={l} className="rounded bg-sd-line px-1 font-mono text-[8px] text-sd-sec">{l}</span>)}
                  {p.prerequisites.length ? (
                    <span className={cn('rounded px-1 font-mono text-[8px]', prereqOk ? 'bg-sd-mint/15 text-sd-mint' : 'bg-sd-line text-sd-sec-mid')}>
                      requires: {p.prerequisites.map((pr) => pathSpec(pr)?.name ?? pr).join(', ')}{prereqOk ? ' ✓' : ''}
                    </span>
                  ) : <span className="rounded bg-sd-mint/15 px-1 font-mono text-[8px] text-sd-mint">start here</span>}
                  {passedOnPath > 0 ? (
                    <span className="rounded bg-sd-mint/15 px-1 font-mono text-[8px] text-sd-mint" title={`best score on this path: ${bestOnPath}%`}>{passedOnPath} passed</span>
                  ) : null}
                </div>
                <p className="mt-1 line-clamp-2 text-[9px] leading-snug text-sd-sec-mid">{p.blurb}</p>
                {/* v22: curriculum ladder — the ordered stage plan for this path */}
                <div className="mt-1.5 space-y-0.5 border-t border-sd-line/70 pt-1.5">
                  {stages.map((s, i) => {
                    const stageDone = i < passedOnPath
                    return (
                      <div key={i} className="flex items-center gap-1 text-[8.5px] leading-snug">
                        <span className={cn('flex h-3 w-3 shrink-0 items-center justify-center rounded-full font-mono text-[7px] font-bold', stageDone ? 'bg-sd-mint/25 text-sd-mint' : 'bg-sd-line text-sd-sec-mid')}>{stageDone ? '✓' : i + 1}</span>
                        <span className={cn('truncate', stageDone ? 'text-sd-mint/80' : 'text-sd-sec-mid')}>{s.label}</span>
                      </div>
                    )
                  })}
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* start */}
      <div className="edge-gradient sticky bottom-3 flex flex-wrap items-center gap-3 rounded-lg p-3 shadow-sm backdrop-blur">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold text-sd-ink">
            Ready: <span className="text-sd-cobalt-text">{level}</span> · {modeSpec(mode).name} · {difficultySpec(difficulty).name} · {lengthSpec(length).name}
            {path ? <span className="text-sd-sevhigh"> · {path.name}</span> : null}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] text-sd-sec-mid">
            <span>
              {cats.length ? `${cats.length} categor${cats.length === 1 ? 'y' : 'ies'}` : 'all categories'}
              {skills.length ? ` · objectives: ${skills.map((s) => skillName(s)).slice(0, 3).join(', ')}${skills.length > 3 ? '…' : ''}` : ' · all objectives'}
              {' · '}{lengthSpec(length).decisionCap} graded decisions max
            </span>
            {/* v48 R12: seed replay input — reproducible scenarios */}
            <input
              value={seedText}
              onChange={(e) => setSeedText(e.target.value.replace(/[^0-9]/g, '').slice(0, 9))}
              placeholder="seed (optional)"
              title="Optional generation seed — the same number reproduces the same scenario values. Leave blank for random."
              className="h-6 w-28 rounded border border-sd-line-soft bg-sd-surface px-1.5 font-mono text-[10px] text-sd-sec-strong placeholder:text-sd-sec-dim focus:border-sd-cobalt/60 focus:outline-none"
              aria-label="Generation seed (optional)"
            />
            {seedNum !== undefined ? <span className="rounded bg-sd-cobalt/15 px-1 py-px font-mono text-[9px] text-sd-cobalt-deep/80">seeded</span> : null}
          </div>
        </div>
        <Button
          disabled={busy} onClick={() => void start(selection)}
          className="press h-9 bg-sd-cobalt px-5 text-sm font-bold text-sd-base shadow-sm hover:bg-sd-cobalt-deep"
        >
          <Play className="mr-1.5 h-4 w-4" /> {busy ? 'Generating…' : 'Start scenario'}
        </Button>
      </div>

      {/* history + readiness */}
      <section className="grid gap-3 lg:grid-cols-2">
        <div className="panel-hover rounded-lg border border-sd-line bg-sd-surface/40 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><History className="h-3 w-3" /> Recent attempts</div>
          {history.length ? (
            <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {history.map((h) => (
                <div key={h.id} className="flex items-center gap-2 rounded border border-sd-line/70 bg-sd-surface/60 px-2.5 py-1.5">
                  <span className="rounded bg-sd-line px-1 font-mono text-[9px] font-bold text-sd-sec-strong">{h.level}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] text-sd-sec-strong">{h.title}</div>
                    <div className="text-[9px] text-sd-sec-dim">{new Date(h.completedAt).toLocaleString()} · {Math.round(h.durationSec / 60)} min · weakest: {h.weakestSkills.map((s) => skillName(s)).join(', ') || '—'}{h.templateVersion ? <span className="ml-1 font-mono text-[8px] text-sd-line-soft" title="Template library version">tpl {h.templateVersion}</span> : null}</div>
                  </div>
                  <span className={cn('font-mono text-xs font-bold', h.pct >= 80 ? 'text-sd-mint' : h.pct >= 50 ? 'text-sd-sevhigh' : 'text-sd-sevcrit')}>{h.pct}%</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-sd-sec-dim">No attempts yet — your first scored scenario builds the readiness baseline.</p>
          )}
        </div>
        <div className="panel-hover rounded-lg border border-sd-line bg-sd-surface/40 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><Trophy className="h-3 w-3" /> Level readiness</div>
          <div className="space-y-2">
            {readiness.map((r) => (
              <div key={r.level} className={cn('rounded border p-2', r.ready ? 'border-sd-mint/30 bg-sd-mint/5' : 'border-sd-line bg-sd-surface/60')}>
                <div className="flex items-center gap-2 text-[11px] font-semibold">
                  <span className="font-mono">{r.level}</span>
                  {r.ready ? <span className="text-sd-mint">READY — criteria met</span> : <span className="text-sd-sec-mid">not yet — {r.lines.filter((x) => !x.met).length} criteria open</span>}
                </div>
                {!r.ready ? (
                  <ul className="mt-1 space-y-0.5">
                    {r.lines.filter((x) => !x.met).slice(0, 3).map((l, i) => (
                      <li key={i} className="text-[9px] text-sd-sec-mid">· {l.label}: {l.current} / need {l.threshold} — {l.detail}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* scenario library browser */}
      <section>
        <button type="button" onClick={() => setShowLib((v) => !v)} className="flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-sd-sec-mid hover:text-sd-ink">
          <Search className="h-3.5 w-3.5" /> {showLib ? 'Hide' : 'Browse'} scenario library ({catalog.length > 0
            ? `server-generated catalogue · ${singleTemplateCount} detection templates and ${chainCount} campaign chains`
            : 'server-generated catalogue of detection templates and campaign chains'})
        </button>
        {showLib ? <LibraryBrowser catalog={catalog} search={libSearch} setSearch={setLibSearch} onPick={(sel) => void start(sel)} /> : null}
      </section>
      </>
      </div>
      )}
    </div>
  )
}

/** v22: ordered curriculum for a training path — mode-anchored stages built
 *  from the path's own categories, escalating difficulty per stage. The
 *  ladder a learner climbs inside one path, rendered on the card. */
function pathStages(p: TrainingPath): Array<{ label: string }> {
  const modeName = modeSpec(p.modes[0]).name.split(' ')[0]
  return p.categories.map((c, i) => {
    const cat = categorySpec(c)
    const diff = p.levels.includes('L3') && i === p.categories.length - 1 ? 'expert' : i >= p.categories.length - 2 && p.levels.length > 1 ? 'advanced' : i === 0 ? 'standard' : 'intermediate'
    return { label: `${modeName}: ${cat.name} · ${diff}` }
  })
}

function SectionTitle({ n, title }: { n: number; title: string }) {
  return (
    <div className="mb-1.5 mt-1 flex items-center gap-1.5">
      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-sd-cobalt-deep/15 font-mono text-[9px] font-bold text-sd-cobalt-text">{n}</span>
      <span className="text-[10px] font-bold uppercase tracking-wider text-sd-sec">{title}</span>
    </div>
  )
}

function LibraryBrowser({ catalog, search, setSearch, onPick }: { catalog: CatalogSummary[]; search: string; setSearch: (v: string) => void; onPick: (sel: TrainingSelection) => void }) {
  const filtered = catalog.filter((c) =>
    !search || c.title.toLowerCase().includes(search.toLowerCase()) || c.key.includes(search.toLowerCase()) || c.categories.some((x) => x.includes(search.toLowerCase())),
  )
  return (
    <div className="mt-2 space-y-2">
      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search the scenario library…" className="h-8 border-sd-line-soft bg-sd-surface text-xs" />
      <div className="grid max-h-72 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((c) => (
          <button key={c.key} onClick={() => onPick({ level: (c.levels[0] as AnalystLevel) ?? 'L1', mode: 'guided', categories: c.categories.slice(0, 1) as TrainingSelection['categories'], difficulty: 'standard', length: 'standard', skills: [] })}
            className="card-hover press rounded-md border border-sd-line bg-sd-surface/40 p-2.5 text-left transition-colors">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-sd-ink-2">
              <span className="rounded bg-sd-line px-1 font-mono text-[8px] text-sd-sec">{c.levels.join('/')}</span>
              <span className={cn('rounded px-1 font-mono text-[8px]', c.kind === 'chain' ? 'bg-sd-cobalt/15 text-sd-cobalt-fixed-text' : 'bg-sd-line text-sd-sec')}>{c.kind}</span>
              <span className="ml-auto rounded bg-sd-sevhigh-btn/10 px-1 font-mono text-[8px] text-sd-sevhigh">{c.severity}</span>
            </div>
            <div className="mt-1 line-clamp-2 text-[11px] font-medium text-sd-sec-strong">{c.title}</div>
            <div className="line-clamp-1 text-[9px] leading-snug text-sd-sec-mid">{c.categories.slice(0, 4).join(' · ')}</div>
          </button>
        ))}
      </div>
      <p className="flex items-center gap-1 text-[9px] text-sd-sec-dim"><TrendingUp className="h-3 w-3" /> Every scenario generates fresh telemetry from the same detection templates — and the tooling is tiered: L1 triages on raw evidence, L2 adds timeline reconstruction and deep intel pivots, L3 unlocks hunt queries (SPL/KQL) and the detection-engineering bench.</p>
    </div>
  )
}
