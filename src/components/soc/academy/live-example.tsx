'use client'
// ============================================================
// BlueTeamDeck SOC Academy — Interactive Live Example Workbench
// Lazy-loads only the active course shard via loadLiveExample().
// Features:
//   • Study ↔ Hunt challenge (predict-before-reveal, Precision/Recall/Calibration)
//   • Console view (line-numbered, click-to-highlight spot ↔ line, Baseline toggle)
//   • What to spot (tone-filtered clues with Copy + Locate in console)
//   • Analyst flow (interactive step-by-step checklist)
//   • Run next (copyable KQL/SPL/CLI/Wireshark/Sigma pivot + Trap myth/reality)
//   • Non-destructive "Try it live":
//       - SIEM Terminal opens in an in-lesson lazy slide-over drawer so the
//         learner stays right inside their lesson (Esc closes, Full page saves
//         lessonReturn banner, New tab keeps the lesson untouched).
//       - Other workspace views open in a new tab by default, with a compact
//         "Open here" button that saves lessonReturn for one-click return.
//
// Zero hardcoded hex colors (design-token strict). Keyed on
// `${trackCode}:${lessonId}` so lesson switches reset cleanly without
// synchronous setState inside useEffect (React Compiler safe).
// ============================================================

import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import {
  loadLiveExample,
  matchingLineIndices,
  scoreSignalChallenge,
  type ChallengeConfidence,
  type LiveExample,
  type SpotTone,
} from '@/lib/soc/academy-live-examples/types'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crosshair,
  ExternalLink,
  Eye,
  EyeOff,
  ListChecks,
  Lock,
  RotateCcw,
  Sparkles,
  Target,
  Terminal,
  X,
} from 'lucide-react'

const LazyTerminalView = lazy(() =>
  import('../terminal-view').then((m) => ({ default: m.TerminalView })),
)

type TabId = 'console' | 'spots' | 'flow' | 'next'
const TAB_ORDER: TabId[] = ['console', 'spots', 'flow', 'next']

const TONE_META: Record<SpotTone, { label: string; chip: string; line: string; badge: string }> = {
  signal: {
    label: 'Signal',
    chip: 'border-sd-sevcrit-btn-soft/45 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit',
    line: 'border-l-2 border-l-sd-sevcrit bg-sd-sevcrit-btn-soft/10',
    badge: 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit border-sd-sevcrit-btn-soft/35',
  },
  pivot: {
    label: 'Pivot',
    chip: 'border-sd-cobalt/45 bg-sd-cobalt/10 text-sd-cobalt-text',
    line: 'border-l-2 border-l-sd-cobalt bg-sd-cobalt/10',
    badge: 'bg-sd-cobalt/15 text-sd-cobalt-text border-sd-cobalt/35',
  },
  normal: {
    label: 'Normal',
    chip: 'border-sd-mint/45 bg-sd-mint/10 text-sd-mint-text',
    line: 'border-l-2 border-l-sd-mint bg-sd-mint/10',
    badge: 'bg-sd-mint/15 text-sd-mint-text border-sd-mint/35',
  },
  context: {
    label: 'Context',
    chip: 'border-sd-sevhigh-btn/45 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
    line: 'border-l-2 border-l-sd-sevhigh bg-sd-sevhigh-btn/10',
    badge: 'bg-sd-sevhigh-btn/15 text-sd-sevhigh border-sd-sevhigh-btn/35',
  },
}

const CALIBRATION_STYLE = {
  'well-calibrated': 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
  underconfident: 'border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text',
  overconfident: 'border-sd-sevcrit-btn-soft/45 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit',
  developing: 'border-sd-sevhigh-btn/45 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
} as const

export function LiveExamplePanel({
  trackCode,
  lessonId,
  lessonTitle,
}: {
  trackCode: string
  lessonId: string
  lessonTitle?: string
}) {
  const key = `${trackCode}:${lessonId}`
  return <LiveExampleInner key={key} trackCode={trackCode} lessonId={lessonId} lessonTitle={lessonTitle} />
}

function LiveExampleInner({
  trackCode,
  lessonId,
  lessonTitle,
}: {
  trackCode: string
  lessonId: string
  lessonTitle?: string
}) {
  const { setView, setLessonReturn } = useSoc(
    useShallow((s) => ({ setView: s.setView, setLessonReturn: s.setLessonReturn })),
  )
  const [data, setData] = useState<LiveExample | null>(null)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'missing'>('loading')

  const [mode, setMode] = useState<'study' | 'challenge'>('study')
  const [tab, setTab] = useState<TabId>('console')
  const [activeSpotIdx, setActiveSpotIdx] = useState<number | null>(null)
  const [toneFilter, setToneFilter] = useState<'all' | SpotTone>('all')
  const [showBaseline, setShowBaseline] = useState(false)
  const [flowStep, setFlowStep] = useState(0)
  const [checkedSteps, setCheckedSteps] = useState<number[]>([])
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)

  // Hunt challenge state (client-side practice only — no XP/cert credit)
  const [picked, setPicked] = useState<number[]>([])
  const [confidence, setConfidence] = useState<ChallengeConfidence>('medium')
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    let alive = true
    loadLiveExample(trackCode, lessonId)
      .then((ex) => {
        if (!alive) return
        if (ex) {
          setData(ex)
          setLoadState('ready')
        } else {
          setData(null)
          setLoadState('missing')
        }
      })
      .catch(() => {
        if (!alive) return
        setData(null)
        setLoadState('missing')
      })
    return () => {
      alive = false
    }
  }, [trackCode, lessonId])

  // Escape closes the in-lesson SIEM Terminal drawer and restores main scroll
  useEffect(() => {
    if (!drawerOpen) return
    const main = document.querySelector('main[role="main"]') as HTMLElement | null
    const prevOverflow = main?.style.overflow ?? ''
    if (main) main.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setDrawerOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      if (main) main.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [drawerOpen])

  const copyText = (id: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => { /* ignore clipboard denial */ })
    }
    setCopiedId(id)
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1400)
  }

  const openFullWorkspace = (targetView: NonNullable<LiveExample['tryView']>['view']) => {
    setLessonReturn({
      trackCode,
      lessonId,
      lessonTitle: lessonTitle ?? data?.title ?? lessonId,
    })
    setDrawerOpen(false)
    setView(targetView)
  }

  const lines = useMemo(() => (data ? data.artifact.split('\n') : []), [data])
  const spotLineMap = useMemo(
    () => (data ? data.spots.map((sp) => matchingLineIndices(data.artifact, sp)) : []),
    [data],
  )
  const highlightedLines = useMemo(() => {
    if (activeSpotIdx == null) return new Set<number>()
    return new Set(spotLineMap[activeSpotIdx] ?? [])
  }, [activeSpotIdx, spotLineMap])

  const challengeResult = useMemo(() => {
    if (!data || !submitted) return null
    return scoreSignalChallenge(data.spots, picked, confidence)
  }, [data, submitted, picked, confidence])

  const toneCounts = useMemo(() => {
    const c: Record<SpotTone, number> = { signal: 0, pivot: 0, normal: 0, context: 0 }
    if (!data) return c
    for (const sp of data.spots) c[sp.tone]++
    return c
  }, [data])

  if (loadState === 'loading') {
    return (
      <div className="rounded-lg border border-sd-line bg-sd-surface p-5">
        <div className="flex items-center gap-2 font-mono text-[11px] text-sd-sec-dim">
          <Terminal className="h-3.5 w-3.5 animate-pulse text-sd-cobalt-text" />
          Loading interactive workbench…
        </div>
      </div>
    )
  }

  if (loadState === 'missing' || !data) return null

  const masked = mode === 'challenge' && !submitted
  const activeSpot = activeSpotIdx != null ? data.spots[activeSpotIdx] : null
  const filteredSpots = data.spots
    .map((sp, idx) => ({ sp, idx }))
    .filter(({ sp }) => masked || toneFilter === 'all' || sp.tone === toneFilter)

  const togglePick = (idx: number) => {
    if (submitted) return
    setPicked((cur) => (cur.includes(idx) ? cur.filter((x) => x !== idx) : [...cur, idx]))
  }

  const toggleChecked = (idx: number) => {
    setCheckedSteps((cur) => (cur.includes(idx) ? cur.filter((x) => x !== idx) : [...cur, idx]))
  }

  const resetChallenge = () => {
    setPicked([])
    setSubmitted(false)
    setConfidence('medium')
    setActiveSpotIdx(null)
  }

  const onTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.stopPropagation()
    const i = TAB_ORDER.indexOf(tab)
    const next = e.key === 'ArrowRight'
      ? TAB_ORDER[(i + 1) % TAB_ORDER.length]
      : TAB_ORDER[(i - 1 + TAB_ORDER.length) % TAB_ORDER.length]
    setTab(next)
  }

  const tryTarget = data.tryView
  const isTerminalTry = tryTarget?.view === 'terminal'

  return (
    <div className="overflow-hidden rounded-lg border border-sd-line bg-sd-surface">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-sd-line bg-sd-surface2/70 px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]">
            <span className="inline-flex items-center gap-1 text-sd-cobalt-text">
              <Sparkles className="h-3.5 w-3.5" aria-hidden /> Live example workbench
            </span>
            <span className="rounded border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-1.5 py-px text-[9px] text-sd-sevhigh">
              SIMULATED
            </span>
            <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-px text-[9px] text-sd-sec">
              {data.format}
            </span>
            <span className="rounded border border-sd-cobalt/35 bg-sd-cobalt/10 px-1.5 py-px text-[9px] text-sd-cobalt-text">
              {data.tier}
            </span>
            {data.attck?.map((tag) => (
              <span key={tag} className="rounded border border-sd-line-soft bg-sd-base/70 px-1.5 py-px text-[9px] text-sd-sec-mid">
                {tag}
              </span>
            ))}
          </div>
          <h3 className="mt-1.5 text-[15.5px] font-semibold leading-snug text-sd-ink">{data.title}</h3>
          <p className="mt-0.5 font-mono text-[10.5px] text-sd-sec-dim">{data.source}</p>
        </div>

        {/* Study <-> Hunt challenge toggle */}
        <div
          className="inline-flex shrink-0 rounded-md border border-sd-line bg-sd-base/70 p-0.5 text-[11px]"
          role="radiogroup"
          aria-label="Workbench mode"
        >
          <button
            type="button"
            role="radio"
            aria-checked={mode === 'study'}
            onClick={() => setMode('study')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors',
              mode === 'study' ? 'bg-sd-cobalt-btn text-sd-on-cobalt' : 'text-sd-sec-mid hover:text-sd-ink',
            )}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden /> Study
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={mode === 'challenge'}
            onClick={() => {
              setMode('challenge')
              setTab('spots')
              setActiveSpotIdx(null)
            }}
            className={cn(
              'inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors',
              mode === 'challenge' ? 'bg-sd-cobalt-btn text-sd-on-cobalt' : 'text-sd-sec-mid hover:text-sd-ink',
            )}
          >
            <Target className="h-3.5 w-3.5" aria-hidden /> Hunt challenge
          </button>
        </div>
      </div>

      {/* Challenge status strip */}
      {mode === 'challenge' ? (
        <div className="border-b border-sd-line bg-sd-cobalt-wash/40 px-4 py-2.5 text-[12px] sm:px-5">
          {!submitted ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sd-sec-strong">
                <EyeOff className="h-3.5 w-3.5 shrink-0 text-sd-cobalt-text" aria-hidden />
                <span>
                  <strong className="text-sd-ink">Blind hunt check:</strong> pick every actionable <em>Signal</em> or <em>Pivot</em> clue before revealing tones, queries, or takeaway.
                  <span className="ml-1.5 font-mono text-[10px] text-sd-sec-dim">(in-lesson practice · no XP/cert)</span>
                </span>
              </div>
              <span className="font-mono text-[10.5px] font-semibold text-sd-cobalt-text">{picked.length} selected</span>
            </div>
          ) : challengeResult ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn('rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase', CALIBRATION_STYLE[challengeResult.calibration])}>
                  {challengeResult.calibration}
                </span>
                <span className="font-mono text-[11px] font-semibold text-sd-ink">
                  Precision {challengeResult.precision}% · Recall {challengeResult.recall}%
                </span>
                <span className="font-mono text-[10.5px] text-sd-sec-mid">
                  {challengeResult.hits}/{challengeResult.totalActionable} hits · {challengeResult.missed} missed · {challengeResult.falseAlarms} false alarms
                </span>
                <Button size="sm" variant="outline" className="ml-auto h-7 border-sd-line px-2.5 text-[11px]" onClick={resetChallenge}>
                  <RotateCcw className="mr-1 h-3 w-3" /> Try again
                </Button>
              </div>
              <p className="text-[12px] text-sd-sec-strong">{challengeResult.feedback}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Live example views"
        onKeyDown={onTabKeyDown}
        className="flex flex-wrap items-center gap-1 border-b border-sd-line bg-sd-base/40 px-3 py-2 sm:px-5"
      >
        {(
          [
            ['console', 'Console view', Terminal],
            ['spots', `What to spot (${data.spots.length})`, Crosshair],
            ['flow', `Analyst flow (${checkedSteps.length}/${data.steps.length})`, ListChecks],
            ['next', 'Run next', ArrowRight],
          ] as const
        ).map(([id, label, Icon]) => {
          const locked = masked && id === 'next'
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors',
                tab === id
                  ? 'border-sd-cobalt/50 bg-sd-cobalt/15 text-sd-cobalt-text'
                  : 'border-transparent text-sd-sec-mid hover:bg-sd-surface2 hover:text-sd-ink',
              )}
            >
              {locked ? <Lock className="h-3 w-3 text-sd-sec-dim" aria-hidden /> : <Icon className="h-3.5 w-3.5" aria-hidden />}
              {label}
            </button>
          )
        })}
      </div>

      {/* Tab Body */}
      <div className="p-4 sm:p-5">
        {tab === 'console' ? (
          <div className="space-y-3">
            {/* Toolbar + clue chips */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {data.spots.map((sp, idx) => {
                  const selected = activeSpotIdx === idx
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveSpotIdx(selected ? null : idx)}
                      className={cn(
                        'rounded border px-2 py-0.5 font-mono text-[10px] font-medium transition-colors',
                        masked
                          ? selected
                            ? 'border-sd-cobalt bg-sd-cobalt/15 text-sd-cobalt-text'
                            : 'border-sd-line bg-sd-base text-sd-sec hover:text-sd-ink'
                          : cn(TONE_META[sp.tone].chip, selected && 'ring-1 ring-current'),
                      )}
                    >
                      {masked ? sp.field : `${TONE_META[sp.tone].label}: ${sp.field}`}
                    </button>
                  )
                })}
              </div>
              <div className="flex items-center gap-1.5">
                {!masked ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 border-sd-line px-2 text-[10.5px]"
                    onClick={() => setShowBaseline((v) => !v)}
                  >
                    {showBaseline ? 'Hide baseline' : 'Baseline'}
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 border-sd-line px-2 text-[10.5px]"
                  onClick={() => copyText('artifact', data.artifact)}
                >
                  {copiedId === 'artifact' ? <Check className="mr-1 h-3 w-3 text-sd-mint-text" /> : <Copy className="mr-1 h-3 w-3" />}
                  {copiedId === 'artifact' ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>

            {/* Line-numbered monospace console */}
            <div className="terminal-sd overflow-x-auto rounded-md border border-sd-line py-2 font-mono text-[12px] leading-[1.6]">
              {lines.map((line, i) => {
                const isHit = highlightedLines.has(i)
                return (
                  <div
                    key={i}
                    className={cn(
                      'flex min-w-max gap-3 px-3 transition-colors',
                      isHit && activeSpot
                        ? masked
                          ? 'border-l-2 border-l-sd-cobalt bg-sd-cobalt/15'
                          : TONE_META[activeSpot.tone].line
                        : 'border-l-2 border-l-transparent',
                    )}
                  >
                    <span className="w-5 shrink-0 select-none text-right text-[10.5px] opacity-45 tabular-nums">
                      {i + 1}
                    </span>
                    <span className="whitespace-pre pr-4">{line || ' '}</span>
                  </div>
                )
              })}
            </div>

            {/* Active clue inspector */}
            {activeSpot ? (
              <div className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-sd-line bg-sd-base/60 px-3 py-2 text-[12px]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!masked ? (
                      <span className={cn('rounded border px-1.5 py-px font-mono text-[9.5px] font-bold uppercase', TONE_META[activeSpot.tone].badge)}>
                        {TONE_META[activeSpot.tone].label}
                      </span>
                    ) : null}
                    <code className="font-mono text-[11.5px] font-semibold text-sd-ink">{activeSpot.value}</code>
                  </div>
                  {!masked ? (
                    <p className="mt-1 text-sd-sec-strong">{activeSpot.why}</p>
                  ) : (
                    <p className="mt-1 text-sd-sec-dim">Explanation unlocked after submitting your Hunt challenge picks.</p>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 shrink-0 border-sd-line px-2 text-[10.5px]"
                  onClick={() => copyText('spot-bar', activeSpot.value)}
                >
                  {copiedId === 'spot-bar' ? <Check className="mr-1 h-3 w-3 text-sd-mint-text" /> : <Copy className="mr-1 h-3 w-3" />}
                  Copy value
                </Button>
              </div>
            ) : null}

            {/* Toggleable normal baseline */}
            {showBaseline && !masked ? (
              <div className="rounded-md border border-sd-mint/35 bg-sd-mint-wash/40 px-3.5 py-2.5 text-[12.5px] text-sd-sec-strong">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-sd-mint-text">
                  Normal baseline:{' '}
                </span>
                {data.baseline}
              </div>
            ) : null}
          </div>
        ) : null}

        {tab === 'spots' ? (
          <div className="space-y-3">
            {!masked ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'signal', 'pivot', 'normal', 'context'] as const).map((t) => {
                  const count = t === 'all' ? data.spots.length : toneCounts[t]
                  if (t !== 'all' && count === 0) return null
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setToneFilter(t)}
                      className={cn(
                        'rounded border px-2 py-0.5 font-mono text-[10.5px] font-medium transition-colors',
                        toneFilter === t
                          ? 'border-sd-cobalt/60 bg-sd-cobalt/15 text-sd-cobalt-text'
                          : 'border-sd-line bg-sd-base/50 text-sd-sec-mid hover:text-sd-ink',
                      )}
                    >
                      {t === 'all' ? 'All' : TONE_META[t].label} ({count})
                    </button>
                  )
                })}
              </div>
            ) : null}

            <div className="grid gap-2.5 sm:grid-cols-2">
              {filteredSpots.map(({ sp, idx }) => {
                const isPicked = picked.includes(idx)
                const isActionable = sp.tone === 'signal' || sp.tone === 'pivot'
                const gradeLabel = submitted
                  ? isPicked && isActionable
                    ? 'HIT'
                    : !isPicked && isActionable
                      ? 'MISSED'
                      : isPicked && !isActionable
                        ? 'FALSE ALARM'
                        : 'NOISE SKIPPED'
                  : null

                return (
                  <div
                    key={idx}
                    className={cn(
                      'rounded-md border p-3 transition-colors',
                      masked
                        ? isPicked
                          ? 'border-sd-cobalt/60 bg-sd-cobalt/10'
                          : 'border-sd-line bg-sd-base/50 hover:border-sd-sec-dim'
                        : 'border-sd-line bg-sd-base/50',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      {masked ? (
                        <label className="flex cursor-pointer items-start gap-2 text-[12.5px] font-semibold text-sd-ink">
                          <input
                            type="checkbox"
                            checked={isPicked}
                            onChange={() => togglePick(idx)}
                            className="mt-0.5 h-4 w-4 accent-sd-cobalt"
                          />
                          <span>{sp.field}</span>
                        </label>
                      ) : (
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={cn('rounded border px-1.5 py-px font-mono text-[9px] font-bold uppercase', TONE_META[sp.tone].badge)}>
                              {TONE_META[sp.tone].label}
                            </span>
                            {gradeLabel && mode === 'challenge' ? (
                              <span className={cn(
                                'rounded px-1.5 py-px font-mono text-[9px] font-bold',
                                gradeLabel === 'HIT'
                                  ? 'bg-sd-mint/15 text-sd-mint-text'
                                  : gradeLabel === 'MISSED' || gradeLabel === 'FALSE ALARM'
                                    ? 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit'
                                    : 'bg-sd-surface2 text-sd-sec-dim',
                              )}>
                                {gradeLabel}
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-1 text-[12.5px] font-semibold text-sd-ink">{sp.field}</div>
                        </div>
                      )}
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => copyText(`sp-${idx}`, sp.value)}
                          title="Copy value"
                          className="rounded border border-sd-line p-1 text-sd-sec-dim hover:text-sd-ink"
                        >
                          {copiedId === `sp-${idx}` ? <Check className="h-3 w-3 text-sd-mint-text" /> : <Copy className="h-3 w-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSpotIdx(idx)
                            setTab('console')
                          }}
                          title="Locate in console"
                          className="rounded border border-sd-line p-1 text-sd-sec-dim hover:text-sd-cobalt-text"
                        >
                          <Crosshair className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <code className="mt-1.5 block truncate rounded bg-sd-surface2/80 px-2 py-1 font-mono text-[11px] text-sd-sec-strong">
                      {sp.value}
                    </code>
                    {!masked ? <p className="mt-1.5 text-[12px] leading-relaxed text-sd-sec">{sp.why}</p> : null}
                  </div>
                )
              })}
            </div>

            {masked ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-sd-line bg-sd-surface2/50 p-3">
                <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-dim">Confidence:</span>
                  {(['low', 'medium', 'high'] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setConfidence(level)}
                      className={cn(
                        'rounded border px-2 py-0.5 font-mono text-[10.5px] capitalize transition-colors',
                        confidence === level
                          ? 'border-sd-cobalt/60 bg-sd-cobalt/15 text-sd-cobalt-text'
                          : 'border-sd-line bg-sd-surface text-sd-sec-mid hover:text-sd-ink',
                      )}
                    >
                      {level}
                    </button>
                  ))}
                </div>
                <Button
                  size="sm"
                  className="h-8 bg-sd-cobalt-btn px-3.5 text-[11.5px] font-semibold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep"
                  onClick={() => setSubmitted(true)}
                >
                  Check my read
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {tab === 'flow' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-sd-sec-mid">
              <span className="font-mono text-[10.5px] uppercase tracking-wider text-sd-cobalt-text">
                Step {flowStep + 1} of {data.steps.length}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 border-sd-line px-2 text-[11px]"
                  disabled={flowStep === 0}
                  onClick={() => setFlowStep((s) => Math.max(0, s - 1))}
                >
                  <ChevronLeft className="mr-0.5 h-3.5 w-3.5" /> Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 border-sd-line px-2 text-[11px]"
                  disabled={flowStep === data.steps.length - 1}
                  onClick={() => setFlowStep((s) => Math.min(data.steps.length - 1, s + 1))}
                >
                  Next <ChevronRight className="ml-0.5 h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <div className="rounded-md border border-sd-cobalt/35 bg-sd-cobalt-wash/35 p-4">
              <p className="text-[13.5px] leading-relaxed text-sd-ink">{data.steps[flowStep]}</p>
              <Button
                size="sm"
                variant={checkedSteps.includes(flowStep) ? 'outline' : 'default'}
                className={cn(
                  'mt-3 h-8 px-3 text-[11.5px]',
                  !checkedSteps.includes(flowStep) && 'bg-sd-cobalt-btn text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep',
                )}
                onClick={() => toggleChecked(flowStep)}
              >
                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                {checkedSteps.includes(flowStep) ? 'Step checked' : 'Mark step checked'}
              </Button>
            </div>

            <ol className="divide-y divide-sd-line-soft rounded-md border border-sd-line bg-sd-base/40">
              {data.steps.map((step, i) => {
                const done = checkedSteps.includes(i)
                return (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => setFlowStep(i)}
                      className={cn(
                        'flex w-full items-start gap-3 px-3.5 py-2.5 text-left text-[12.5px] transition-colors hover:bg-sd-surface2/60',
                        flowStep === i && 'bg-sd-surface2/80',
                      )}
                    >
                      <span className={cn('mt-0.5 font-mono text-[10.5px] font-bold tabular-nums', done ? 'text-sd-mint-text' : 'text-sd-sec-dim')}>
                        {done ? '✓' : String(i + 1).padStart(2, '0')}
                      </span>
                      <span className={cn(done ? 'text-sd-sec' : 'text-sd-sec-strong')}>{step}</span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>
        ) : null}

        {tab === 'next' ? (
          masked ? (
            <div className="rounded-md border border-sd-line bg-sd-base/50 p-5 text-center">
              <Lock className="mx-auto h-5 w-5 text-sd-sec-dim" aria-hidden />
              <p className="mt-2 text-[13px] font-semibold text-sd-ink">Pivot query &amp; trap locked</p>
              <p className="mt-1 text-[12px] text-sd-sec-mid">
                Submit your picks in <strong>What to spot</strong> first to unlock the follow-up query, normal baseline, and misconception trap.
              </p>
              <Button size="sm" variant="outline" className="mt-3 h-8 border-sd-line text-[11.5px]" onClick={() => setTab('spots')}>
                Go to Hunt challenge
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Pivot query */}
              <div className="overflow-hidden rounded-md border border-sd-line bg-sd-base/50">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sd-line bg-sd-surface2/70 px-3.5 py-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-sd-cobalt/40 bg-sd-cobalt/15 px-1.5 py-px font-mono text-[9.5px] font-bold text-sd-cobalt-text">
                      {data.pivotQuery.dialect}
                    </span>
                    <span className="text-[12px] font-semibold text-sd-ink">{data.pivotQuery.label}</span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 border-sd-line px-2 text-[10.5px]"
                    onClick={() => copyText('pivot', data.pivotQuery.query)}
                  >
                    {copiedId === 'pivot' ? <Check className="mr-1 h-3 w-3 text-sd-mint-text" /> : <Copy className="mr-1 h-3 w-3" />}
                    {copiedId === 'pivot' ? 'Copied' : 'Copy query'}
                  </Button>
                </div>
                <pre className="terminal-sd overflow-x-auto whitespace-pre-wrap p-3.5 font-mono text-[11.5px] leading-relaxed">
                  {data.pivotQuery.query}
                </pre>
              </div>

              {/* Misconception trap */}
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-md border border-sd-sevhigh-btn/35 bg-sd-sevhigh-btn/10 p-3 text-[12px] leading-relaxed">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-sd-sevhigh">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> Trap belief
                  </div>
                  <p className="mt-1.5 text-sd-sec-strong">{data.trap.myth}</p>
                </div>
                <div className="rounded-md border border-sd-mint/35 bg-sd-mint-wash/40 p-3 text-[12px] leading-relaxed">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-sd-mint-text">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Evidence reality
                  </div>
                  <p className="mt-1.5 text-sd-sec-strong">{data.trap.reality}</p>
                </div>
              </div>
            </div>
          )
        ) : null}
      </div>

      {/* Footer takeaway + non-destructive live practice */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sd-line bg-sd-surface2/60 px-4 py-3 sm:px-5">
        <p className="min-w-0 flex-1 text-[12px] leading-relaxed text-sd-sec-strong">
          <strong className="font-mono text-[10px] uppercase tracking-[0.1em] text-sd-mint-text">Why this matters: </strong>
          {masked ? 'Complete the Hunt challenge above to reveal the key takeaway.' : data.takeaway}
        </p>
        {tryTarget ? (
          isTerminalTry ? (
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                className="h-8 bg-sd-cobalt-btn px-3 text-[11.5px] font-semibold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep"
                onClick={() => setDrawerOpen(true)}
                title="Open SIEM Terminal right inside this lesson without leaving your place"
              >
                <Terminal className="mr-1.5 h-3.5 w-3.5" />
                Try it live: Open SIEM Terminal
              </Button>
            </div>
          ) : (
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <a
                href={`#/${tryTarget.view}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center rounded-md bg-sd-cobalt-btn px-3 text-[11.5px] font-semibold text-sd-on-cobalt transition-colors hover:bg-sd-cobalt-btn-deep"
                title="Open in a new tab so you stay in this lesson"
              >
                Try it live: {tryTarget.label}
                <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden />
              </a>
              <Button
                size="sm"
                variant="outline"
                className="h-8 border-sd-line px-2.5 text-[11px] text-sd-sec hover:text-sd-ink"
                onClick={() => openFullWorkspace(tryTarget.view)}
                title="Switch here with a Back to lesson bar"
              >
                Open here
              </Button>
            </div>
          )
        ) : null}
      </div>

      {/* In-lesson SIEM Terminal slide-over drawer — never exits the lesson */}
      {drawerOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-50 flex justify-end"
              role="dialog"
              aria-modal="true"
              aria-label="In-lesson SIEM Terminal practice"
            >
              <button
                type="button"
                aria-label="Close SIEM Terminal drawer"
                onClick={() => setDrawerOpen(false)}
                className="absolute inset-0 h-full w-full cursor-default bg-black/55"
              />
              <div className="relative z-10 flex h-full w-full max-w-[1120px] flex-col border-l border-sd-line bg-sd-base shadow-2xl">
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-sd-line bg-sd-surface2 px-4 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <Terminal className="h-4 w-4 shrink-0 text-sd-cobalt-text" aria-hidden />
                    <span className="truncate text-[13px] font-semibold text-sd-ink">
                      SIEM Terminal — staying inside {trackCode}
                    </span>
                    <span className="hidden rounded border border-sd-line bg-sd-surface px-1.5 py-px font-mono text-[9.5px] text-sd-sec-dim sm:inline">
                      Esc closes back to your exact spot
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <a
                      href="#/terminal"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-7 items-center rounded-md border border-sd-line bg-sd-surface px-2.5 text-[11px] font-medium text-sd-sec transition-colors hover:text-sd-ink"
                    >
                      New tab
                      <ExternalLink className="ml-1 h-3 w-3" aria-hidden />
                    </a>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 border-sd-line px-2.5 text-[11px]"
                      onClick={() => openFullWorkspace('terminal')}
                    >
                      Full page
                    </Button>
                    <Button
                      size="sm"
                      className="h-7 bg-sd-cobalt-btn px-2.5 text-[11px] font-semibold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep"
                      onClick={() => setDrawerOpen(false)}
                    >
                      <X className="mr-1 h-3.5 w-3.5" /> Back to lesson
                    </Button>
                  </div>
                </div>

                {!masked ? (
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-sd-line bg-sd-cobalt-wash/40 px-4 py-2 text-[11.5px]">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 rounded border border-sd-cobalt/40 bg-sd-cobalt/15 px-1.5 py-px font-mono text-[9.5px] font-bold text-sd-cobalt-text">
                        {data.pivotQuery.dialect}
                      </span>
                      <code className="truncate font-mono text-[11px] text-sd-ink">{data.pivotQuery.query}</code>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 shrink-0 border-sd-line bg-sd-surface px-2 text-[10.5px]"
                      onClick={() => copyText('drawer-pivot', data.pivotQuery.query)}
                    >
                      {copiedId === 'drawer-pivot' ? <Check className="mr-1 h-3 w-3 text-sd-mint-text" /> : <Copy className="mr-1 h-3 w-3" />}
                      {copiedId === 'drawer-pivot' ? 'Copied' : 'Copy query'}
                    </Button>
                  </div>
                ) : null}

                <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
                  <Suspense
                    fallback={
                      <div className="flex items-center gap-2 rounded-lg border border-sd-line bg-sd-surface p-5 font-mono text-[12px] text-sd-sec-dim">
                        <Terminal className="h-4 w-4 animate-pulse text-sd-cobalt-text" />
                        Loading SIEM Terminal…
                      </div>
                    }
                  >
                    <LazyTerminalView />
                  </Suspense>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
