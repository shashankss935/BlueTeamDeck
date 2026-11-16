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
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScenarioWorkspace } from './training/scenario-workspace'
import { ModuleLessons } from './training/module-lessons'
import { CaseRoom } from './case-room'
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
  Briefcase as BriefcaseIcon,
} from 'lucide-react'

const ICONS: Record<string, typeof Mail> = {
  mail: Mail, bug: Bug, terminal: Terminal, lock: Lock, 'key-round': KeyRound, hammer: Hammer,
  'arrow-up-circle': ArrowUpCircle, anchor: Anchor, 'move-horizontal': MoveHorizontal, network: Network,
  radio: Radio, 'upload-cloud': UploadCloud, cloud: Cloud, 'shield-alert': ShieldAlert, 'user-x': UserX,
  'shield-off': ShieldOff, 'land-plot': LandPlot, 'git-branch': GitBranch,
  route: Route, compass: Compass, shift: AlarmClock, siren: Siren, crosshair: Crosshair, sliders: SlidersHorizontal,
  book: BookOpen, users: Users, flame: Flame,
}
const Icon = ({ name, className }: { name: string; className?: string }) => {
  const C = ICONS[name] ?? Zap
  return <C className={className} aria-hidden />
}

const LEVEL_TONE: Record<AnalystLevel, string> = {
  L1: 'border-teal-500/40 bg-teal-500/5 text-teal-300',
  L2: 'border-amber-500/40 bg-amber-500/5 text-amber-300',
  L3: 'border-fuchsia-500/40 bg-fuchsia-500/5 text-fuchsia-300',
}

interface StateResp {
  instance: (Omit<ScenarioInstance, 'decisions'> & { decisions: DecisionDTO[] }) | null
  report: unknown
}

export function TrainingView() {
  const trainingPreset = useSoc((s) => s.trainingPreset)
  const setTrainingPreset = useSoc((s) => s.setTrainingPreset)
  const [state, setState] = useState<StateResp | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [recommendations, setRecommendations] = useState<NextRecommendation[]>([])
  const [readiness, setReadiness] = useState<LevelReadiness[]>([])
  const [history, setHistory] = useState<AttemptSummary[]>([])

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
  const [tab, setTab] = useState<'school' | 'cases' | 'lab'>('school')

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [s, rec, rdy, hist] = await Promise.all([
        fetch('/api/soc/training?view=state', { cache: 'no-store' }).then((r) => r.json() as Promise<StateResp>).catch(() => null),
        fetch('/api/soc/training?view=recommend', { cache: 'no-store' }).then((r) => r.json() as Promise<{ recommendations: NextRecommendation[] }>).catch(() => ({ recommendations: [] })),
        fetch('/api/soc/training?view=readiness', { cache: 'no-store' }).then((r) => r.json() as Promise<{ readiness: LevelReadiness[] }>).catch(() => ({ readiness: [] })),
        fetch('/api/soc/training?view=history', { cache: 'no-store' }).then((r) => r.json() as Promise<{ history: AttemptSummary[] }>).catch(() => ({ history: [] })),
      ])
      setState(s)
      setRecommendations(rec.recommendations ?? [])
      setReadiness(rdy.readiness ?? [])
      setHistory(hist.history ?? [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadAll() }, [loadAll])

  // Academy "Practice in the SOC" deep-link — apply the preset once, then clear it
  useEffect(() => {
    if (!trainingPreset) return
    setLevel(trainingPreset.level)
    setMode(trainingPreset.mode)
    setCats(trainingPreset.categories)
    setDifficulty(trainingPreset.difficulty)
    setLength(trainingPreset.length)
    setSkills(trainingPreset.skills ?? [])
    setPathId(trainingPreset.pathId)
    setTrainingPreset(null)
  }, [trainingPreset, setTrainingPreset])

  async function start(selection: TrainingSelection) {
    setBusy(true)
    try {
      const r = await fetch('/api/soc/training', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'start', selection }),
      })
      if (r.ok) await loadAll()
    } finally {
      setBusy(false)
    }
  }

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

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center gap-3 text-sm text-zinc-500">
        <span className="h-2 w-2 animate-ping rounded-full bg-cyan-400" />
        Loading Training Lab…
      </div>
    )
  }

  // active scenario → workspace
  if (state?.instance && state.instance.status === 'active') {
    return <ScenarioWorkspace instance={state.instance} onAbandon={() => void abandon()} onBack={() => void loadAll()} />
  }

  const levelReadiness = readiness.find((r) => r.level === level)
  const modesForLevel = MODES.map((m) => ({ ...m, compatible: m.levels.includes(level) }))
  const path = pathId ? pathSpec(pathId) : undefined

  return (
    <div className="space-y-4">
      {/* header + wing tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black tracking-tight text-zinc-100"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-400/15 shadow-sm"><GraduationCap className="h-4 w-4 text-cyan-300" /></span> Training <span className="text-neon-gradient">Lab</span></h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            {tab === 'school'
              ? 'One clear path: ① Day-0 basics → ② the investigation method → ③ the L1/L2/L3 ladder → ④ module deep-dives → ⑤ graded scenarios. The green card always shows your next move.'
              : tab === 'cases'
                ? 'Case Room — the solo checkride: open a scenario case, query telemetry with KQL/SPL, collect citable evidence, climb the handoff ladder, run containment + recovery, file a one-shot verdict. Refresh-safe; the case is yours alone.'
                : 'Scenario Lab — level, mode, category, difficulty, length and objectives shape the scenario, the decision script and the grading.'}
          </p>
        </div>
        <div className="flex gap-1 rounded-lg border border-zinc-800 bg-zinc-900/60 p-1">
          <button
            onClick={() => setTab('school')}
            className={cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition-all', tab === 'school' ? 'bg-cyan-500 text-zinc-950 shadow-sm' : 'text-zinc-500 hover:text-zinc-200')}
          >
            <BookOpen className="h-3.5 w-3.5" /> Investigation School
          </button>
          <button
            onClick={() => setTab('cases')}
            className={cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition-all', tab === 'cases' ? 'bg-cyan-500 text-zinc-950 shadow-sm' : 'text-zinc-500 hover:text-zinc-200')}
          >
            <BriefcaseIcon className="h-3.5 w-3.5" /> Case Room
          </button>
          <button
            onClick={() => setTab('lab')}
            className={cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition-all', tab === 'lab' ? 'bg-cyan-500 text-zinc-950 shadow-sm' : 'text-zinc-500 hover:text-zinc-200')}
          >
            <Play className="h-3.5 w-3.5" /> Scenario Lab
          </button>
        </div>
      </div>

      {tab === 'school' ? (
        <ModuleLessons
          key="school"
          attempts={history.length}
          onGoLab={() => { setTab('lab'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
          onGoCases={() => { setTab('cases'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
        />
      ) : tab === 'cases' ? (
        <CaseRoom key="cases" />
      ) : (
      <div key="lab" className="stagger-children space-y-4">
      <>

      {/* first-run helper — removes the "where do I even start" moment */}
      {!history.length ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-teal-500/25 bg-teal-500/5 p-3">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-teal-300" />
          <p className="min-w-0 flex-1 text-[11px] leading-snug text-zinc-300">
            <span className="font-semibold text-teal-300">First scenario?</span> Everything below is already set to a sensible first run — L1 · Guided · Phishing · Standard. Change nothing, or start it in one click. (Want the guided tour instead? The <span className="font-semibold text-cyan-300">Investigation School</span> tab walks you here step by step.)
          </p>
          <Button
            disabled={busy} onClick={() => void start(selection)}
            className="press h-8 shrink-0 bg-cyan-500 px-4 text-[11px] font-bold text-zinc-950 shadow-sm hover:bg-cyan-400"
          >
            <Play className="mr-1 h-3.5 w-3.5" /> {busy ? 'Generating…' : 'Start my first scenario'}
          </Button>
        </div>
      ) : null}

      {/* recommendation banner */}
      {recommendations.length ? (
        <div className="rounded-lg border border-cyan-400/25 bg-cyan-400/5 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300"><Sparkles className="h-3.5 w-3.5" /> Recommended for you — targeted at your weakest skills</div>
          <div className="grid gap-2 sm:grid-cols-3">
            {recommendations.map((r, i) => (
              <button key={i} disabled={busy} onClick={() => void start(r.selection)} className="card-hover press rounded-md border border-zinc-800 bg-zinc-900/60 p-2.5 text-left transition-colors">
                <div className="text-[11px] font-semibold text-zinc-200">{r.label}</div>
                <div className="mt-0.5 text-[10px] leading-snug text-zinc-500">{r.reason}</div>
                <div className="mt-1 font-mono text-[9px] text-cyan-400/70">{r.selection.level} · {modeSpec(r.selection.mode).name}</div>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* STEP 1 — level */}
      <section>
        <SectionTitle n={1} title="Choose your analyst level" />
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
                className={cn('press rounded-lg border p-3 text-left transition-all', active ? cn(LEVEL_TONE[l], 'shadow-sm') : 'card-hover border-zinc-800 bg-zinc-900/40')}
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-black">{l}</span>
                  <span className="text-[11px] font-semibold text-zinc-200">{l === 'L1' ? 'SOC Analyst — Triage' : l === 'L2' ? 'Incident Investigator' : 'Senior — Hunt & Detect'}</span>
                  {rdy?.ready ? <span className="ml-auto rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-400">READY</span> : null}
                </div>
                <p className="mt-1 text-[10px] leading-snug text-zinc-500">{l === 'L1' ? 'Operational triage: judge real alerts, run guided queries, classify TP/FP/benign, escalate with evidence.' : l === 'L2' ? 'Correlate related alerts across sources, rebuild timelines, scope incidents and recommend containment.' : 'Hunt independently, test detection logic against benign lookalikes, tune rules and document residual risk.'}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {(l === 'L1'
                    ? ['raw log + entities', 'intel verdict', 'MITRE map', 'AI coach', 'checklist']
                    : l === 'L2'
                      ? ['all L1 tooling', '+ timeline rebuild', '+ deep intel pivots', 'correlation board']
                      : ['all L2 tooling', '+ SPL/KQL hunts', '+ detection bench', 'residual-risk report']
                  ).map((tool) => (
                    <span key={tool} className="rounded border border-zinc-800 bg-zinc-900/80 px-1 py-0.5 font-mono text-[8px] text-zinc-500">{tool}</span>
                  ))}
                </div>
              </button>
            )
          })}
        </div>
        {levelReadiness && !levelReadiness.ready ? (
          <p className="mt-1.5 text-[10px] text-zinc-600">Readiness note: {levelReadiness.lines.filter((x) => !x.met).slice(0, 2).map((x) => `${x.label} ${x.current}/${x.threshold}`).join(' · ')} — you can still train at {level}; readiness unlocks with scored scenarios.</p>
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
                className={cn('press rounded-lg border p-3 text-left transition-all', active ? 'border-cyan-400/50 bg-cyan-400/10 shadow-sm' : 'card-hover border-zinc-800 bg-zinc-900/40', blocked && 'cursor-not-allowed opacity-40')}
              >
                <div className="flex items-center gap-2 text-[11px] font-semibold text-zinc-200">
                  <Icon name={m.icon} className={cn('h-3.5 w-3.5', active ? 'text-cyan-300' : 'text-teal-400')} />
                  {m.name}
                  {m.recommended === level ? <span className="ml-auto rounded bg-teal-500/15 px-1 text-[9px] font-bold text-teal-300">rec.</span> : null}
                </div>
                <p className="mt-1 text-[10px] leading-snug text-zinc-500">{m.blurb}</p>
                {blocked ? <p className="mt-1 text-[9px] font-semibold text-yellow-500/80">unlocks at {m.levels.join(' / ')}</p> : null}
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
                className={cn('press rounded-md border p-2 text-left transition-all', active ? 'border-cyan-400/60 bg-cyan-400/10 text-cyan-100 shadow-sm' : 'card-hover border-zinc-800 bg-zinc-900/40')}
              >
                <div className="flex items-center gap-1.5 text-[10px] font-semibold"><Icon name={c.icon} className={cn('h-3 w-3', active ? 'text-cyan-300' : 'text-teal-400')} /> {c.name}</div>
              </button>
            )
          })}
        </div>
        {!cats.length ? <p className="mt-1 text-[10px] text-yellow-500/80">No categories selected — the scenario will be drawn from the whole library.</p> : null}
      </section>

      {/* STEP 4/5/6 — difficulty, length, skills */}
      <section className="grid gap-3 lg:grid-cols-3">
        <div>
          <SectionTitle n={4} title="Difficulty" />
          <div className="space-y-1">
            {DIFFICULTIES.map((d) => (
              <button key={d.id} onClick={() => setDifficulty(d.id)} title={d.blurb}
                className={cn('press w-full rounded-md border px-2.5 py-1.5 text-left transition-all', difficulty === d.id ? 'border-cyan-400/50 bg-cyan-400/10 shadow-sm' : 'hover:border-zinc-600 border-zinc-800 bg-zinc-900/40')}>
                <span className="text-[11px] font-semibold text-zinc-200">{d.name}</span>
                <span className="ml-2 text-[9px] text-zinc-500">{d.blurb}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <SectionTitle n={5} title="Scenario length" />
          <div className="space-y-1">
            {LENGTHS.map((l) => (
              <button key={l.id} onClick={() => setLength(l.id)} title={`${l.decisionCap} decision points max`}
                className={cn('press w-full rounded-md border px-2.5 py-1.5 text-left transition-all', length === l.id ? 'border-cyan-400/50 bg-cyan-400/10 shadow-sm' : 'hover:border-zinc-600 border-zinc-800 bg-zinc-900/40')}>
                <span className="text-[11px] font-semibold text-zinc-200">{l.name}</span>
                <span className="ml-2 font-mono text-[9px] text-zinc-500">{l.minutes}</span>
              </button>
            ))}
          </div>
          <p className="mt-1 text-[9px] text-zinc-600">Durations are estimates — you can pause and resume at any time.</p>
        </div>
        <div>
          <SectionTitle n={6} title="Practice objectives (optional)" />
          <div className="flex flex-wrap gap-1">
            {SKILLS.map((s) => (
              <button key={s.id} onClick={() => setSkills((cur) => (cur.includes(s.id) ? cur.filter((x) => x !== s.id) : [...cur, s.id]))} title={s.desc}
                className={cn('press rounded-full border px-2 py-0.5 text-[9px] font-semibold transition-all', skills.includes(s.id) ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-300 shadow-sm' : 'border-zinc-800 bg-zinc-900/40 text-zinc-500 hover:text-zinc-300')}>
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
                className={cn('press rounded-md border p-2.5 text-left transition-all', active ? 'border-amber-500/60 bg-amber-500/10 shadow-sm' : 'card-hover border-zinc-800 bg-zinc-900/40')}>
                <div className="flex items-center gap-1 text-[10px] font-semibold text-zinc-200">
                  <Route className="h-3 w-3 text-amber-400" /> {p.name}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {p.levels.map((l) => <span key={l} className="rounded bg-zinc-800 px-1 font-mono text-[8px] text-zinc-400">{l}</span>)}
                  {p.prerequisites.length ? (
                    <span className={cn('rounded px-1 font-mono text-[8px]', prereqOk ? 'bg-emerald-500/15 text-emerald-400' : 'bg-zinc-800 text-zinc-500')}>
                      requires: {p.prerequisites.map((pr) => pathSpec(pr)?.name ?? pr).join(', ')}{prereqOk ? ' ✓' : ''}
                    </span>
                  ) : <span className="rounded bg-teal-500/15 px-1 font-mono text-[8px] text-teal-400">start here</span>}
                  {passedOnPath > 0 ? (
                    <span className="rounded bg-emerald-500/15 px-1 font-mono text-[8px] text-emerald-400" title={`best score on this path: ${bestOnPath}%`}>{passedOnPath} passed</span>
                  ) : null}
                </div>
                <p className="mt-1 line-clamp-2 text-[9px] leading-snug text-zinc-500">{p.blurb}</p>
                {/* v22: curriculum ladder — the ordered stage plan for this path */}
                <div className="mt-1.5 space-y-0.5 border-t border-zinc-800/70 pt-1.5">
                  {stages.map((s, i) => {
                    const stageDone = i < passedOnPath
                    return (
                      <div key={i} className="flex items-center gap-1 text-[8.5px] leading-snug">
                        <span className={cn('flex h-3 w-3 shrink-0 items-center justify-center rounded-full font-mono text-[7px] font-bold', stageDone ? 'bg-emerald-500/25 text-emerald-400' : 'bg-zinc-800 text-zinc-500')}>{stageDone ? '✓' : i + 1}</span>
                        <span className={cn('truncate', stageDone ? 'text-emerald-400/80' : 'text-zinc-500')}>{s.label}</span>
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
          <div className="text-xs font-bold text-zinc-100">
            Ready: <span className="text-cyan-300">{level}</span> · {modeSpec(mode).name} · {difficultySpec(difficulty).name} · {lengthSpec(length).name}
            {path ? <span className="text-amber-400"> · {path.name}</span> : null}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] text-zinc-500">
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
              className="h-6 w-28 rounded border border-zinc-700 bg-zinc-900 px-1.5 font-mono text-[10px] text-zinc-300 placeholder:text-zinc-600 focus:border-cyan-500/60 focus:outline-none"
              aria-label="Generation seed (optional)"
            />
            {seedNum !== undefined ? <span className="rounded bg-cyan-500/15 px-1 py-px font-mono text-[9px] text-cyan-400/80">seeded</span> : null}
          </div>
        </div>
        <Button
          disabled={busy} onClick={() => void start(selection)}
          className="press h-9 bg-cyan-500 px-5 text-sm font-bold text-zinc-950 shadow-sm hover:bg-cyan-400"
        >
          <Play className="mr-1.5 h-4 w-4" /> {busy ? 'Generating…' : 'Start scenario'}
        </Button>
      </div>

      {/* history + readiness */}
      <section className="grid gap-3 lg:grid-cols-2">
        <div className="panel-hover rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><History className="h-3 w-3" /> Recent attempts</div>
          {history.length ? (
            <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {history.map((h) => (
                <div key={h.id} className="flex items-center gap-2 rounded border border-zinc-800/70 bg-zinc-900/60 px-2.5 py-1.5">
                  <span className="rounded bg-zinc-800 px-1 font-mono text-[9px] font-bold text-zinc-300">{h.level}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] text-zinc-300">{h.title}</div>
                    <div className="text-[9px] text-zinc-600">{new Date(h.completedAt).toLocaleString()} · {Math.round(h.durationSec / 60)} min · weakest: {h.weakestSkills.map((s) => skillName(s)).join(', ') || '—'}{h.templateVersion ? <span className="ml-1 font-mono text-[8px] text-zinc-700" title="Template library version">tpl {h.templateVersion}</span> : null}</div>
                  </div>
                  <span className={cn('font-mono text-xs font-bold', h.pct >= 80 ? 'text-emerald-400' : h.pct >= 50 ? 'text-teal-400' : 'text-red-400')}>{h.pct}%</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-zinc-600">No attempts yet — your first scored scenario builds the readiness baseline.</p>
          )}
        </div>
        <div className="panel-hover rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><Trophy className="h-3 w-3" /> Level readiness</div>
          <div className="space-y-2">
            {readiness.map((r) => (
              <div key={r.level} className={cn('rounded border p-2', r.ready ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900/60')}>
                <div className="flex items-center gap-2 text-[11px] font-semibold">
                  <span className="font-mono">{r.level}</span>
                  {r.ready ? <span className="text-emerald-400">READY — criteria met</span> : <span className="text-zinc-500">not yet — {r.lines.filter((x) => !x.met).length} criteria open</span>}
                </div>
                {!r.ready ? (
                  <ul className="mt-1 space-y-0.5">
                    {r.lines.filter((x) => !x.met).slice(0, 3).map((l, i) => (
                      <li key={i} className="text-[9px] text-zinc-500">· {l.label}: {l.current} / need {l.threshold} — {l.detail}</li>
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
        <button onClick={() => setShowLib((v) => !v)} className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500 hover:text-zinc-300">
          <Search className="h-3 w-3" /> {showLib ? 'Hide' : 'Browse'} scenario library ({'{'}server-generated from 90 detection templates and 7 campaign chains{'}'})
        </button>
        {showLib ? <LibraryBrowser search={libSearch} setSearch={setLibSearch} onPick={(sel) => void start(sel)} /> : null}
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
      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-cyan-400/15 font-mono text-[9px] font-bold text-cyan-300">{n}</span>
      <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">{title}</span>
    </div>
  )
}

function LibraryBrowser({ search, setSearch, onPick }: { search: string; setSearch: (v: string) => void; onPick: (sel: TrainingSelection) => void }) {
  // v25: the tier-tagged objectives are rendered — the library now SHOWS how
  // the same template practices differently per level instead of hiding it.
  const [catalog, setCatalog] = useState<Array<{ key: string; kind: string; title: string; brief: string; levels: string[]; severity: string; categories: string[]; modes: string[]; objectives?: string[] }>>([])
  useEffect(() => {
    fetch('/api/soc/training?view=catalog', { cache: 'no-store' })
      .then((r) => r.json() as Promise<{ catalog: typeof catalog }>)
      .then((r) => setCatalog(r.catalog ?? []))
      .catch(() => setCatalog([]))
  }, [])
  const filtered = catalog.filter((c) =>
    !search || c.title.toLowerCase().includes(search.toLowerCase()) || c.key.includes(search.toLowerCase()) || c.categories.some((x) => x.includes(search.toLowerCase())),
  )
  return (
    <div className="mt-2 space-y-2">
      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search the scenario library…" className="h-8 border-zinc-700 bg-zinc-900 text-xs" />
      <div className="grid max-h-72 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((c) => (
          <button key={c.key} onClick={() => onPick({ level: (c.levels[0] as AnalystLevel) ?? 'L1', mode: 'guided', categories: c.categories.slice(0, 1) as TrainingSelection['categories'], difficulty: 'standard', length: 'standard', skills: [] })}
            className="card-hover press rounded-md border border-zinc-800 bg-zinc-900/40 p-2.5 text-left transition-colors">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-zinc-200">
              <span className="rounded bg-zinc-800 px-1 font-mono text-[8px] text-zinc-400">{c.levels.join('/')}</span>
              <span className={cn('rounded px-1 font-mono text-[8px]', c.kind === 'chain' ? 'bg-fuchsia-500/15 text-fuchsia-300' : 'bg-zinc-800 text-zinc-400')}>{c.kind}</span>
            </div>
            <div className="mt-1 line-clamp-1 text-[11px] font-medium text-zinc-300">{c.title}</div>
            <div className="line-clamp-2 text-[9px] leading-snug text-zinc-500">{c.brief}</div>
            {c.objectives?.length ? (
              <div className="mt-1.5 space-y-0.5 border-t border-zinc-800/70 pt-1">
                {c.objectives.slice(0, 3).map((o, i) => (
                  <div key={i} className="flex items-start gap-1 text-[8.5px] leading-snug">
                    <span className={cn('shrink-0 rounded px-0.5 font-mono font-bold', o.startsWith('L1') ? 'bg-teal-500/15 text-teal-400' : o.startsWith('L2') ? 'bg-amber-500/15 text-amber-400' : 'bg-fuchsia-500/15 text-fuchsia-400')}>{o.slice(0, 2)}</span>
                    <span className="line-clamp-1 text-zinc-500" title={o}>{o.slice(5)}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </button>
        ))}
      </div>
      <p className="flex items-center gap-1 text-[9px] text-zinc-600"><TrendingUp className="h-3 w-3" /> Every scenario generates fresh telemetry from the same detection templates — and the tooling is tiered: L1 triages on raw evidence, L2 adds timeline reconstruction and deep intel pivots, L3 unlocks hunt queries (SPL/KQL) and the detection-engineering bench.</p>
    </div>
  )
}
