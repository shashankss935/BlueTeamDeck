'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — Training Lab / Practice (v120)
//
// THE STEP-BY-STEP ALERT TRAINER — the pool half, with two sources
// and three level tracks:
//   • LIVE — real engine alerts from the client store (the same
//     queue Triage reads — zero new API, no redirect: the alert's
//     own fields render here). v120: every live alert carries its
//     INVESTIGATION TYPE (stamped by the server) and the LEVELS IT
//     SUITS, so the type chips and the L1 / L2 / L3 filters work on
//     the real queue — before v120 every live alert resolved to one
//     generic L2 card.
//   • EXAMPLES — 23 worked example alerts, one per investigation
//     type, walked in STUDY mode on any of the three tracks: each
//     step shows how a senior actually worked it next to the task.
// Type and level are independent: the type is WHAT the case is, the
// track is HOW DEEP it is walked (L1 triage 5 steps, L2 investigation
// 7, L3 IR/hunt 9 — the levels the alert suits).
// Progress + best score persist per alert, per track.
// ============================================================
import { useEffect, useMemo, useState } from 'react'
import { Search, Zap, Trophy, BookOpen } from 'lucide-react'
import { useSoc } from '@/store/soc-client'
import { cn } from '@/lib/utils'
import { SeverityBadge } from '../bits'
import { INVESTIGATION_TYPE_COUNT, lensForAlert, trackLevelsFor, type InvestigationTypeLens } from '@/lib/soc/training/methodology'
import { TRAINING_CATEGORIES } from '@/lib/soc/training/types'
import { PracticeWalker } from './practice-walker'
import {
  loadProgress, walkedOf, scoreOf, entryFor, progressKey,
  type PracticeSummary, type ProgressMap, type TaskAlert,
} from '@/lib/soc/training/practice-tasks'
import { exampleAlerts, exampleFor, WORKED_EXAMPLE_COUNT } from '@/lib/soc/training/practice-examples'
import { trackStepsFor, TRACK_META, type TrackLevel } from '@/lib/soc/training/practice-tracks'

const LEVEL_TONE: Record<TrackLevel, string> = { L1: 'text-sd-mint', L2: 'text-sd-sevhigh', L3: 'text-sd-sevcrit' }
const LEVEL_BG: Record<TrackLevel, string> = { L1: 'bg-sd-mint text-sd-base', L2: 'bg-sd-sevhigh-btn text-sd-base', L3: 'bg-sd-sevcrit-btn-soft text-sd-base' }
const ALL_TRACKS: TrackLevel[] = ['L1', 'L2', 'L3']
const TYPE_ORDER = new Map(TRAINING_CATEGORIES.map((c, i) => [c.id, i]))

/** one pool row: the alert, its investigation lens and the tracks it suits */
interface Typed {
  a: TaskAlert & { createdAt?: string }
  lens: InvestigationTypeLens
  levels: TrackLevel[]
}

// ---- pure pool helpers (module scope: no render dependencies) ----
const trackLen = (lv: TrackLevel) => trackStepsFor(lv).length
const matches = (a: TaskAlert, lensId: string, typeFilter: string, needle: string) =>
  (typeFilter === 'all' || lensId === typeFilter) &&
  (!needle || a.title.toLowerCase().includes(needle) || (a.entities ?? []).some((e) => e.value.toLowerCase().includes(needle)) || (a.username ?? '').toLowerCase().includes(needle))
/** the stored record for one alert on one track (v120: progress is per track) */
const entryOf = (done: ProgressMap, a: TaskAlert, lv: TrackLevel, levels: TrackLevel[]) => entryFor(done, a.id, lv, levels)
const isDone = (done: ProgressMap, a: TaskAlert, lv: TrackLevel, levels: TrackLevel[]) => walkedOf(entryOf(done, a, lv, levels)) >= trackLen(lv)

export function PracticeAlerts({
  seedType, onSeedConsumed, onRunScenario,
}: {
  /** initial type filter (from the Types tab's "practice this type") */
  seedType?: string | null
  onSeedConsumed: () => void
  /** launch a graded scenario for a type at a level (stays in the lab) */
  onRunScenario: (categoryId: string, level: TrackLevel) => void
}) {
  const alerts = useSoc((s) => s.alerts)
  const loadAlertDetail = useSoc((s) => s.loadAlertDetail)

  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [levelFilter, setLevelFilter] = useState<TrackLevel | 'all'>('all')
  const [q, setQ] = useState('')
  const [source, setSource] = useState<'live' | 'examples'>('live')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [track, setTrack] = useState<TrackLevel>('L2')
  const [poolMode, setPoolMode] = useState<'fresh' | 'walked'>('fresh')
  const [done, setDone] = useState<ProgressMap>({})

  useEffect(() => {
    const t = setTimeout(() => setDone(loadProgress()), 0)
    return () => clearTimeout(t)
  }, [])

  // seeded filter from the Types tab (or the on-ramp): apply once, deferred
  // (codebase convention — no setState synchronously inside an effect)
  useEffect(() => {
    if (!seedType) return
    const t = setTimeout(() => {
      setTypeFilter(seedType)
      onSeedConsumed()
    }, 0)
    return () => clearTimeout(t)
  }, [seedType, onSeedConsumed])

  // ---- the pool: live alerts with their real investigation type + levels ----
  const typed = useMemo<Typed[]>(() => alerts.map((a) => ({ a, lens: lensForAlert(a), levels: trackLevelsFor(a) })), [alerts])

  // walked = alerts with at least one completed track
  const walkedCount = useMemo(() =>
    typed.filter((t) => t.levels.some((lv) => isDone(done, t.a, lv, t.levels))).length, [typed, done])

  const pool = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const base = typed.filter(({ a, lens, levels }) =>
      matches(a, lens.id, typeFilter, needle) && (levelFilter === 'all' || levels.includes(levelFilter)))
    const someDone = (t: Typed) => t.levels.some((lv) => isDone(done, t.a, lv, t.levels))
    const allDone = (t: Typed) => t.levels.every((lv) => isDone(done, t.a, lv, t.levels))
    const best = (t: Typed) => Math.max(...t.levels.map((lv) => scoreOf(entryOf(done, t.a, lv, t.levels)) ?? -1))
    const leastWalked = (t: Typed) => Math.min(...t.levels.map((lv) => walkedOf(entryOf(done, t.a, lv, t.levels))))
    return (poolMode === 'walked' ? base.filter(someDone) : base.filter((t) => !allDone(t)))
      .sort((x, y) => {
        if (poolMode === 'walked') {
          // best score first, then most recent
          const sx = best(x), sy = best(y)
          if (sx !== sy) return sy - sx
          return (y.a.createdAt ?? '').localeCompare(x.a.createdAt ?? '')
        }
        // least-walked first, then newest — the trainer surfaces fresh work
        const dx = leastWalked(x), dy = leastWalked(y)
        if (dx !== dy) return dx - dy
        return (y.a.createdAt ?? '').localeCompare(x.a.createdAt ?? '')
      })
      .slice(0, 30)
  }, [typed, typeFilter, levelFilter, q, done, poolMode])

  // ---- the examples pool: one worked example per investigation type ----
  const exampleRows = useMemo<Typed[]>(() => exampleAlerts().map((a) => ({ a, lens: lensForAlert(a), levels: ALL_TRACKS })), [])
  const examples = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return exampleRows
      .filter(({ a, lens }) => matches(a, lens.id, typeFilter, needle))
      .sort((x, y) => (TYPE_ORDER.get(x.lens.id) ?? 99) - (TYPE_ORDER.get(y.lens.id) ?? 99))
  }, [typeFilter, q, exampleRows])

  // the investigation types present in the live queue right now, most frequent first
  const liveTypeCounts = useMemo(() => {
    const m = new Map<string, number>()
    for (const t of typed) m.set(t.lens.id, (m.get(t.lens.id) ?? 0) + 1)
    return m
  }, [typed])
  const typesInPool = useMemo(() => TRAINING_CATEGORIES
    .map((c) => ({ c, n: liveTypeCounts.get(c.id) ?? 0 }))
    .filter((r) => r.n > 0)
    .sort((x, y) => y.n - x.n), [liveTypeCounts])
  // a filter seeded from the Types tab may name a type the queue is not
  // producing right now — keep its chip visible so it can be cleared
  const liveChips = useMemo(() => {
    if (typeFilter === 'all' || typesInPool.some((r) => r.c.id === typeFilter)) return typesInPool
    const c = TRAINING_CATEGORIES.find((x) => x.id === typeFilter)
    return c ? [{ c, n: 0 }, ...typesInPool] : typesInPool
  }, [typesInPool, typeFilter])
  // the filter a learner on one tier uses: alerts that SUIT that level
  const levelCount = (lv: TrackLevel) => typed.filter((t) => t.levels.includes(lv)).length
  const liveCount = (typeId: string) => liveTypeCounts.get(typeId) ?? 0

  // the selected alert: live from the store, example from the library
  const selected = useMemo<TaskAlert | null>(() => {
    if (!selectedId) return null
    if (selectedId.startsWith('EXAMPLE-')) {
      return exampleAlerts().find((a) => a.id === selectedId) ?? null
    }
    return alerts.find((a) => a.id === selectedId) ?? null
  }, [selectedId, alerts])

  const isExample = !!selected && selected.id.startsWith('EXAMPLE-')
  const selectedExample = useMemo(() => {
    if (!selected || !isExample) return undefined
    return exampleFor(selected.category ?? '')
  }, [selected, isExample])

  // full record for the picked LIVE alert (evidence-grade detail, best
  // effort — the store upserts it into the alerts array, which re-renders)
  useEffect(() => {
    if (selectedId && !selectedId.startsWith('EXAMPLE-')) void loadAlertDetail(selectedId).catch(() => {})
  }, [selectedId, loadAlertDetail])

  const lens = selected ? lensForAlert(selected) : null
  // the tracks the selection can be walked on: live alerts the levels they
  // suit; worked examples all three (study mode)
  const levels = useMemo<TrackLevel[]>(() => (selected ? (isExample ? ALL_TRACKS : trackLevelsFor(selected)) : []), [selected, isExample])
  // the track in use: the learner's choice while it is suited, else the
  // level filter, else the lowest suited level
  const activeTrack: TrackLevel = levels.includes(track) ? track
    : levelFilter !== 'all' && levels.includes(levelFilter) ? levelFilter
      : levels[0] ?? 'L2'

  const openAlert = (id: string, lv?: TrackLevel) => {
    setSelectedId(id)
    setTrack(lv ?? (levelFilter !== 'all' ? levelFilter : 'L2'))
  }
  // opening a live row starts on the level filter's track, else resumes the
  // alert's first unfinished track; an example opens on its teaching level
  const resumeTrack = (t: Typed) =>
    levelFilter !== 'all' && t.levels.includes(levelFilter) ? levelFilter
      : t.levels.find((lv) => !isDone(done, t.a, lv, t.levels)) ?? t.levels[0]

  const switchSource = (s: 'live' | 'examples') => {
    setSource(s)
    setSelectedId(null)
  }

  // v120 live ↔ example bridge — both stay inside the Training Lab
  const studyType = (id: string) => {
    const ex = exampleFor(id)
    setSource('examples')
    setTypeFilter(id)
    setSelectedId(ex?.alert.id ?? null)
    setTrack(ex ? lensForAlert(ex.alert).level : 'L2')
  }
  const practiceType = (id: string) => {
    const first = typed.find((t) => t.lens.id === id)
    setSource('live')
    setTypeFilter(id)
    setLevelFilter('all')
    setSelectedId(first?.a.id ?? null)
    if (first) setTrack(first.levels[0])
  }
  const clearFilters = () => { setTypeFilter('all'); setLevelFilter('all'); setQ('') }

  /** per-track progress cells for one row: `L2·7`, `L2·3/7`, or the score */
  const cells = (a: TaskAlert, rowLevels: TrackLevel[]) => rowLevels.map((lv) => {
    const e = entryOf(done, a, lv, rowLevels)
    const walked = walkedOf(e)
    const steps = trackLen(lv)
    const score = scoreOf(e)
    const complete = score !== undefined && walked >= steps
    return { lv, steps, complete, text: complete ? `${score}%` : walked > 0 ? `${Math.min(walked, steps)}/${steps}` : String(steps) }
  })

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
      {/* ---------------- pool: the practice alert queue ---------------- */}
      <aside className="pane w-full shrink-0 lg:sticky lg:top-[84px] lg:w-[340px]" data-testid="practice-pool">
        <div className="toolrow">
          <Zap className="h-3.5 w-3.5 text-sd-sevhigh" />
          <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-sd-sec">Practice pool</span>
          <span className="ml-auto font-mono text-[10px] tabular-nums text-sd-sec-mid">{source === 'live' ? pool.length : examples.length}</span>
        </div>
        <div className="space-y-2 p-3">
          {/* source: live engine alerts vs worked examples (study mode) */}
          <div className="flex gap-1" role="tablist" aria-label="Pool source">
            <button
              role="tab" aria-selected={source === 'live'} onClick={() => switchSource('live')} data-testid="pool-source-live"
              className={cn('flex-1 rounded px-2 py-1 text-[9px] font-bold uppercase tracking-wider transition-colors', source === 'live' ? 'bg-sd-cobalt text-sd-base' : 'bg-sd-line/70 text-sd-sec hover:text-sd-ink-2')}
            >live alerts</button>
            <button
              role="tab" aria-selected={source === 'examples'} onClick={() => switchSource('examples')} data-testid="pool-source-examples"
              className={cn('flex flex-1 items-center justify-center gap-1 rounded px-2 py-1 text-[9px] font-bold uppercase tracking-wider transition-colors', source === 'examples' ? 'bg-sd-sevhigh-btn text-sd-base' : 'bg-sd-line/70 text-sd-sec hover:text-sd-ink-2')}
            ><BookOpen className="h-3 w-3" /> examples · {WORKED_EXAMPLE_COUNT}</button>
          </div>
          {source === 'live' ? (
            /* fresh / walked — completed walkthroughs stay reachable with their score */
            <div className="flex gap-1" role="tablist" aria-label="Pool mode">
              <button
                role="tab" aria-selected={poolMode === 'fresh'} onClick={() => setPoolMode('fresh')} data-testid="pool-mode-fresh"
                className={cn('flex-1 rounded px-2 py-1 text-[9px] font-bold uppercase tracking-wider transition-colors', poolMode === 'fresh' ? 'bg-sd-cobalt text-sd-base' : 'bg-sd-line/70 text-sd-sec hover:text-sd-ink-2')}
              >fresh · to walk</button>
              <button
                role="tab" aria-selected={poolMode === 'walked'} onClick={() => setPoolMode('walked')} data-testid="pool-mode-walked"
                className={cn('flex-1 rounded px-2 py-1 text-[9px] font-bold uppercase tracking-wider transition-colors', poolMode === 'walked' ? 'bg-sd-sevhigh-btn text-sd-base' : 'bg-sd-line/70 text-sd-sec hover:text-sd-ink-2')}
              >walked · {walkedCount}</button>
            </div>
          ) : (
            <p className="rounded bg-sd-sevhigh-btn/10 px-2 py-1.5 text-[9px] leading-snug text-sd-sevhigh-text/80">
              Study mode: each step shows the worked example — what a senior found and did — next to the task, on any of the three tracks. Hints are free.
            </p>
          )}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-sd-sec-dim" />
            <input
              value={q} onChange={(e) => setQ(e.target.value)}
              placeholder="search title, entity, user…"
              aria-label="Search the practice pool"
              className="h-8 w-full rounded-md border border-sd-line bg-sd-base/70 pl-7 pr-2 text-[11px] text-sd-ink-2 placeholder:text-sd-sec-dim focus:border-sd-cobalt/50 focus:outline-none"
            />
          </div>
          {/* the level tracks — drill your tier (live alerts: the levels each alert SUITS) */}
          {source === 'live' ? (
            <div className="flex flex-wrap gap-1" role="group" aria-label="Level filter">
              <button
                onClick={() => setLevelFilter('all')} data-testid="level-filter-all"
                className={cn('bevel-tag px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors', levelFilter === 'all' ? 'bg-sd-ink text-sd-surface' : 'bg-sd-line/70 text-sd-sec hover:text-sd-ink-2')}
              >all tracks</button>
              {ALL_TRACKS.map((lv) => (
                <button
                  key={lv} onClick={() => setLevelFilter(lv)} data-testid={`level-filter-${lv}`}
                  title={`${TRACK_META[lv].name} — ${levelCount(lv)} alerts in the queue suit this level`}
                  className={cn('bevel-tag px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors', levelFilter === lv ? LEVEL_BG[lv] : 'bg-sd-line/70 text-sd-sec hover:text-sd-ink-2')}
                >{lv} {levelCount(lv)}</button>
              ))}
            </div>
          ) : null}
          {/* type filter — the investigation types actually present right now */}
          <div className="flex flex-wrap gap-1" data-testid="type-filter">
            <button
              onClick={() => setTypeFilter('all')}
              className={cn('bevel-tag px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors', typeFilter === 'all' ? 'bg-sd-cobalt text-sd-base' : 'bg-sd-line/70 text-sd-sec hover:text-sd-ink-2')}
            >all {source === 'live' ? typed.length : examples.length}</button>
            {(source === 'live' ? liveChips : TRAINING_CATEGORIES.map((c) => ({ c, n: 0 }))).map(({ c, n }) => {
              const cnt = source === 'live' ? n : examples.filter((e) => e.lens.id === c.id).length
              return (
                <button
                  key={c.id} onClick={() => setTypeFilter(c.id)} title={c.name}
                  data-testid={`type-filter-${c.id}`}
                  className={cn('bevel-tag px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors', typeFilter === c.id ? 'bg-sd-cobalt text-sd-base' : 'bg-sd-line/70 text-sd-sec hover:text-sd-ink-2')}
                >{c.id} {cnt}</button>
              )
            })}
          </div>
          <p className="text-[9px] leading-snug text-sd-sec-dim">
            {source === 'live'
              ? 'Real alerts from the live engine, each with its investigation type and the levels it suits (L1·5, L2·7, L3·9 steps) — the queue stays in LIVE OPS; practice never leaves the lab.'
              : 'One worked example per investigation type — the alert kinds the Triage queue generates, studied with a senior’s actual findings and calls, on the track you choose.'}
          </p>
        </div>
        <div className="max-h-[560px] space-y-1.5 overflow-y-auto px-3 pb-3">
          {source === 'live' ? (
            pool.length ? pool.map((row) => {
              const { a, lens: l } = row
              return (
                <button
                  key={a.id} onClick={() => openAlert(a.id, resumeTrack(row))}
                  className={cn('g-well block w-full rounded-md border p-2 text-left transition-colors', selectedId === a.id ? 'border-sd-cobalt/60' : 'border-sd-line hover:border-sd-sec-dim')}
                  data-testid="practice-row"
                  data-type={l.id}
                  data-levels={row.levels.join('+')}
                >
                  <span className="flex items-center gap-1.5">
                    <SeverityBadge s={a.severity ?? 'Medium'} />
                    <span className="font-mono text-[9px] text-sd-sec-dim">{a.id}</span>
                    {/* one cell per suited track: steps to walk, progress, or the score */}
                    <span className="ml-auto flex shrink-0 items-center gap-1">
                      {cells(a, row.levels).map((c) => (
                        <span
                          key={c.lv} data-track={c.lv}
                          title={`${TRACK_META[c.lv].name} · ${c.steps} steps`}
                          className={cn('flex items-center gap-0.5 bevel-tag px-1 py-0.5 font-mono text-[9px] font-bold', c.complete ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh' : `bg-sd-line/70 ${LEVEL_TONE[c.lv]}`)}
                        >{c.lv}·{c.complete ? <><Trophy className="h-3 w-3" />{c.text}</> : c.text}</span>
                      ))}
                    </span>
                  </span>
                  <span className="mt-1 line-clamp-2 block text-[11px] leading-snug text-sd-sec-strong">{a.title}</span>
                  <span className="mt-1 flex items-center gap-1.5 text-[9px] text-sd-sec-dim">
                    <span className="rounded bg-sd-line/70 px-1 py-0.5 font-bold uppercase tracking-wide">{l.id}</span>
                    <span className="truncate">{a.source}</span>
                  </span>
                </button>
              )
            }) : (
              <div className="space-y-1.5 p-2 text-[10px] text-sd-sec-dim" data-testid="practice-pool-empty">
                <p>{poolMode === 'walked' ? 'nothing fully walked yet — complete a walkthrough and it lands here with its score.' : 'no live alerts match — the engine streams continuously; relax the filter or wait a beat.'}</p>
                {poolMode === 'fresh' && typeFilter !== 'all' && exampleFor(typeFilter) ? (
                  <button
                    onClick={() => studyType(typeFilter)} data-testid="practice-study-instead"
                    className="press flex w-full items-center gap-1.5 rounded border border-sd-sevhigh-btn/50 bg-sd-sevhigh-btn/10 px-2 py-1.5 text-left text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh transition-colors hover:bg-sd-sevhigh-btn/20"
                  ><BookOpen className="h-3 w-3 shrink-0" /><span className="normal-case tracking-normal">No live <b>{typeFilter}</b> alert right now — study its worked example instead</span></button>
                ) : null}
                {typeFilter !== 'all' || levelFilter !== 'all' || q ? (
                  <button onClick={clearFilters} className="press text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-text hover:text-sd-cobalt-pale">clear filters</button>
                ) : null}
              </div>
            )
          ) : (
            examples.length ? examples.map((row) => {
              const { a, lens: l } = row
              return (
                <button
                  key={a.id} onClick={() => openAlert(a.id, l.level)}
                  className={cn('g-well block w-full rounded-md border p-2 text-left transition-colors', selectedId === a.id ? 'border-sd-sevhigh-btn/60' : 'border-sd-line hover:border-sd-sec-dim')}
                  data-testid="practice-row"
                  data-type={l.id}
                >
                  <span className="flex items-center gap-1.5">
                    <SeverityBadge s={a.severity ?? 'Medium'} />
                    <span className="font-mono text-[9px] text-sd-sec-dim">{a.id}</span>
                    <span className="ml-auto flex shrink-0 items-center gap-1">
                      {cells(a, ALL_TRACKS).map((c) => (
                        <span
                          key={c.lv} data-track={c.lv}
                          title={`${TRACK_META[c.lv].name} · ${c.steps} steps`}
                          className={cn('flex items-center gap-0.5 bevel-tag px-1 py-0.5 font-mono text-[9px] font-bold', c.complete ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh' : `bg-sd-line/70 ${LEVEL_TONE[c.lv]}`)}
                        >{c.lv}·{c.complete ? <><Trophy className="h-3 w-3" />{c.text}</> : c.text}</span>
                      ))}
                    </span>
                  </span>
                  <span className="mt-1 line-clamp-2 block text-[11px] leading-snug text-sd-sec-strong">{a.title}</span>
                  <span className="mt-1 flex items-center gap-1.5 text-[9px] text-sd-sec-dim">
                    <span className="rounded bg-sd-line/70 px-1 py-0.5 font-bold uppercase tracking-wide">{a.category}</span>
                    <span className="truncate">{a.source}</span>
                  </span>
                </button>
              )
            }) : <p className="p-2 text-[10px] text-sd-sec-dim">no examples match the filter — clear the search or type filter.</p>
          )}
        </div>
      </aside>

      {/* ---------------- the walker: interactive step-by-step ---------------- */}
      <div className="min-w-0 flex-1 space-y-3">
        {selected && lens ? (
          <PracticeWalker
            key={selected.id}
            alert={selected}
            lens={lens}
            track={activeTrack}
            levels={levels}
            onTrackChange={setTrack}
            onRunScenario={onRunScenario}
            onPickAnother={() => setSelectedId(null)}
            onProgress={(s) => { if (selectedId) setDone((d) => ({ ...d, [progressKey(selectedId, s.level ?? activeTrack)]: s })) }}
            mode={isExample ? 'study' : 'test'}
            example={selectedExample}
            onStudyType={studyType}
            onPracticeType={practiceType}
            liveCount={liveCount(lens.id)}
          />
        ) : (
          <div className="pane flex min-h-[300px] flex-col items-center justify-center gap-3 p-6 text-center" data-testid="practice-empty">
            <Zap className="h-8 w-8 text-sd-sevhigh/60" />
            <p className="max-w-sm text-[12px] leading-snug text-sd-sec-strong">
              Pick from the pool — <span className="font-bold text-sd-ink">live engine alerts</span> to test yourself on your level’s track, or a <span className="font-bold text-sd-sevhigh">worked example</span> to study a real walkthrough of that alert type, step by step.
            </p>
            <p className="text-[10px] text-sd-sec-dim">
              {INVESTIGATION_TYPE_COUNT} investigation types · {typed.length} live alerts typed · L1 {trackStepsFor('L1').length} steps · L2 {trackStepsFor('L2').length} · L3 {trackStepsFor('L3').length} · scored tasks · hints cost 20% in test mode
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
