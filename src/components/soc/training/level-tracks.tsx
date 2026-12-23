'use client'

// ============================================================
// CyberRange SOC — Training Lab / Level Tracks (v1)
//
// The L1 → L2 → L3 investigation ladder. Three levels, every
// operational module, one step-by-step track each:
//   L1 — follow the steps, one by one, nothing assumed
//   L2 — work the case: order given, judgment yours
//   L3 — own the outcome: program-level, adversarial
//
// A track opens into a wizard: one step at a time (action →
// observe → pass criterion), deep-links into the live module,
// XP per step, completion bonus, and a hand-off to the next
// level's track. Progress persists with the school's store.
// ============================================================

import { useEffect, useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  MODULE_TRACKS, TRACK_LEVELS, nextTrack, trackById, trackLevelSpec, tracksForLevel,
} from '@/lib/soc/training/level-tracks'
import type { ModuleTrack, TrackLevel } from '@/lib/soc/training/level-tracks'
import {
  MODULE_LESSONS, emptyLabProgress, loadLabProgress, saveLabProgress, trackStepsDone,
} from '@/lib/soc/training/module-lessons'
import type { LabProgress } from '@/lib/soc/training/module-lessons'
import {
  ArrowRight, Award, Check, CheckCircle2, ChevronLeft, ChevronRight, Circle, Eye, Flag,
  Footprints, GraduationCap, Layers, ListChecks, Lock, MousePointerClick, Play, Sparkles, Target, Zap,
} from 'lucide-react'

const LEVEL_TONE: Record<TrackLevel, { chip: string; bar: string; text: string; ring: string; glow: string }> = {
  L1: {
    chip: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
    bar: 'from-sd-mint to-sd-mint',
    text: 'text-sd-mint-text',
    ring: 'border-sd-mint/50',
    glow: 'shadow-sm',
  },
  L2: {
    chip: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
    bar: 'from-sd-sevhigh to-sd-orange-btn',
    text: 'text-sd-sevhigh',
    ring: 'border-sd-sevhigh-btn/50',
    glow: 'shadow-sm',
  },
  L3: {
    chip: 'border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-fixed-text',
    bar: 'from-sd-cobalt-mid to-sd-cobalt-mid',
    text: 'text-sd-cobalt-fixed-text',
    ring: 'border-sd-cobalt/50',
    glow: 'shadow-sm',
  },
}

function lessonName(lessonId: string): string {
  return MODULE_LESSONS.find((l) => l.id === lessonId)?.name ?? lessonId
}
/** Pretty label for a deep-link target view (lessons first, then known extras). */
const VIEW_FALLBACK: Partial<Record<string, string>> = {
  frameworks: 'Frameworks',
  aar: 'After-Action Report',
  dashboard: 'Command Center',
}
function viewLabel(v: string): string {
  const l = MODULE_LESSONS.find((m) => m.viewId === v && m.group !== 'Networking')
  return l?.name ?? VIEW_FALLBACK[v] ?? v
}

export function LevelTracks({
  onOpenLesson,
  /** When set (by the roadmap's "do this next" card), the wizard opens that track immediately. */
  autoOpenTrack,
  onAutoOpenConsumed,
}: {
  onOpenLesson?: (lessonId: string) => void
  autoOpenTrack?: string | null
  onAutoOpenConsumed?: () => void
}) {
  const setView = useSoc((s) => s.setView)
  const pushNotif = useSoc((s) => s.pushNotif)

  const [progress, setProgress] = useState<LabProgress>(emptyLabProgress)
  const [level, setLevel] = useState<TrackLevel>('L1')
  const [openTrack, setOpenTrack] = useState<string | null>(null)
  const [cursor, setCursor] = useState(0)

  useEffect(() => {
    const reload = () => setProgress(loadLabProgress())
    reload()
    window.addEventListener('soc-lab-progress', reload)
    return () => window.removeEventListener('soc-lab-progress', reload)
  }, [])

  function mutate(fn: (p: LabProgress) => LabProgress) {
    const next = fn(loadLabProgress())
    saveLabProgress(next)
    setProgress(next)
    window.dispatchEvent(new Event('soc-lab-progress'))
  }

  const track = useMemo(() => (openTrack ? trackById(openTrack) ?? null : null), [openTrack])

  function open(id: string) {
    const t = trackById(id)
    setOpenTrack(id)
    // resume at the first incomplete step
    const p = loadLabProgress()
    let first = t ? t.steps.findIndex((_, i) => !p.tracks[`${t.id}:${i}`]) : 0
    if (first < 0) first = (t?.steps.length ?? 1) - 1
    setCursor(first)
  }

  // one-shot resume command: open the requested track at its first incomplete
  // step, then tell the parent the command was consumed. State updates run on
  // a timeout (async) so nothing fires synchronously in the effect body.
  useEffect(() => {
    if (!autoOpenTrack || !trackById(autoOpenTrack)) return
    const t = trackById(autoOpenTrack)!
    const id = window.setTimeout(() => {
      if (t.level !== 'L1') setLevel(t.level)
      open(autoOpenTrack)
      onAutoOpenConsumed?.()
    }, 0)
    return () => clearTimeout(id)
  }, [autoOpenTrack])

  function completeStep(t: ModuleTrack, idx: number) {
    const key = `${t.id}:${idx}`
    const p = loadLabProgress()
    if (!p.tracks[key]) {
      const spec = trackLevelSpec(t.level)
      mutate((cur) => ({ ...cur, tracks: { ...cur.tracks, [key]: true }, xp: cur.xp + spec.stepXp }))
      pushNotif('ok', `Step ${idx + 1} complete — ${t.name} ${t.level}`, `+${spec.stepXp} XP · ${t.steps[idx].title}.`)
    }
    // advance to the next incomplete step (or end)
    const after = loadLabProgress()
    let next = t.steps.findIndex((_, i) => i > idx && !after.tracks[`${t.id}:${i}`])
    if (next < 0) next = t.steps.findIndex((_, i) => !after.tracks[`${t.id}:${i}`])
    if (next >= 0) setCursor(next)
    // completion bonus
    const allDone = t.steps.every((_, i) => (i === idx ? true : after.tracks[`${t.id}:${i}`]))
    if (allDone && !after.trackDone[t.id]) {
      const spec = trackLevelSpec(t.level)
      mutate((cur) => ({ ...cur, trackDone: { ...cur.trackDone, [t.id]: true }, xp: cur.xp + spec.bonusXp }))
      pushNotif('achievement', `${t.name} ${t.level} track complete`, `+${spec.bonusXp} XP bonus — goal achieved: ${t.goal}`)
    }
  }

  // ---------------- wizard ----------------
  if (track) {
    const tone = LEVEL_TONE[track.level]
    const spec = trackLevelSpec(track.level)
    const done = trackStepsDone(progress, track.id, track.steps.length)
    const complete = done >= track.steps.length
    const step = track.steps[Math.min(cursor, track.steps.length - 1)]
    const stepDone = !!progress.tracks[`${track.id}:${cursor}`]
    const lesson = MODULE_LESSONS.find((l) => l.id === track.lessonId)
    const next = nextTrack(track)

    return (
      <div className="space-y-4">
        <button onClick={() => setOpenTrack(null)} className="flex items-center gap-1 text-[11px] font-semibold text-sd-sec-mid transition-colors hover:text-sd-mint-text">
          <ChevronLeft className="h-3.5 w-3.5" /> Level ladder
        </button>

        {/* track header */}
        <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-4">
          <div className="flex flex-wrap items-center gap-2">
            {lesson ? <lesson.icon className={cn('h-5 w-5', tone.text)} /> : null}
            <h2 className="text-lg font-bold text-sd-ink">{track.name}</h2>
            <span className={cn('rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold', tone.chip)}>{track.level} · {spec.tier}</span>
            {progress.trackDone[track.id] ? (
              <span className="ml-auto flex items-center gap-1 rounded bg-sd-mint/15 px-2 py-0.5 text-[10px] font-bold text-sd-mint"><CheckCircle2 className="h-3.5 w-3.5" /> TRACK COMPLETE</span>
            ) : (
              <span className="ml-auto font-mono text-[10px] text-sd-sec-mid">{done}/{track.steps.length} steps · +{spec.stepXp} XP each</span>
            )}
          </div>
          <h3 className="mt-1 text-sm font-bold text-sd-ink-2">{track.title}</h3>
          <p className="mt-1.5 text-[11px] leading-relaxed text-sd-sec">{track.shift}</p>
          <div className="mt-3 flex items-start gap-2 rounded-md border border-sd-cobalt/20 bg-sd-cobalt/5 p-2.5">
            <Flag className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sd-cobalt-mid" />
            <p className="text-[11px] leading-relaxed text-sd-sec-strong"><span className="font-semibold text-sd-cobalt-fixed-text">Goal: </span>{track.goal}</p>
          </div>
          {/* progress */}
          <div className="mt-3 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sd-line">
              <div className={cn('h-full rounded-full bg-gradient-to-r transition-all', complete ? 'bg-sd-mint' : tone.bar)} style={{ width: `${(done / track.steps.length) * 100}%` }} />
            </div>
            <span className="font-mono text-[9px] text-sd-sec-mid">{Math.round((done / track.steps.length) * 100)}%</span>
          </div>
        </div>

        {/* step rail */}
        <div className="flex flex-wrap items-center gap-1.5">
          {track.steps.map((s, i) => {
            const isDone = !!progress.tracks[`${track.id}:${i}`]
            return (
              <button
                key={i} onClick={() => setCursor(i)} title={`${i + 1}. ${s.title}`}
                className={cn(
                  'flex h-6 items-center gap-1 rounded-full border px-2 font-mono text-[9px] font-bold transition-all',
                  isDone ? 'border-sd-mint/50 bg-sd-mint/10 text-sd-mint'
                    : i === cursor ? cn(LEVEL_TONE[track.level].ring, 'bg-sd-surface text-sd-ink')
                    : 'border-sd-line bg-sd-surface/60 text-sd-sec-dim hover:border-sd-sec-dim',
                )}
              >
                {isDone ? <Check className="h-3 w-3" /> : <span>{i + 1}</span>}
              </button>
            )
          })}
        </div>

        {/* the current step */}
        <div className={cn('rounded-lg border p-4', stepDone ? 'border-sd-mint/30 bg-sd-mint/[0.04]' : cn(tone.ring, 'bg-sd-surface/50'))}>
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn('flex h-7 w-7 items-center justify-center rounded-full border font-mono text-xs font-black', stepDone ? 'border-sd-mint/50 bg-sd-mint/15 text-sd-mint-text' : cn(tone.chip))}>
              {stepDone ? <Check className="h-4 w-4" /> : cursor + 1}
            </span>
            <h4 className="text-sm font-bold text-sd-ink">{step.title}</h4>
            <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">step {cursor + 1} of {track.steps.length}</span>
          </div>

            <div className="mt-3 space-y-2.5">
              <div className="flex gap-2.5 rounded-md border border-sd-line/70 bg-sd-surface/70 p-2.5">
                <MousePointerClick className="mt-0.5 h-4 w-4 shrink-0 text-sd-cobalt-deep" />
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-deep">Do this</div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-sd-ink-2">{step.action}</p>
                </div>
              </div>
              <div className="flex gap-2.5 rounded-md border border-sd-line/70 bg-sd-surface/70 p-2.5">
                <Eye className="mt-0.5 h-4 w-4 shrink-0 text-sd-cobalt-mid" />
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-mid">What you should see</div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-sd-sec-strong">{step.observe}</p>
                </div>
              </div>
              <div className="flex gap-2.5 rounded-md border border-sd-line/70 bg-sd-surface/70 p-2.5">
                <Target className="mt-0.5 h-4 w-4 shrink-0 text-sd-mint" />
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-sd-mint">Done when</div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-sd-sec-strong">{step.pass}</p>
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {step.linkTo ? (
                <Button
                  size="sm" variant="outline"
                  className="h-7 gap-1 border-sd-cobalt/40 px-2.5 text-[10px] font-semibold text-sd-cobalt-text hover:bg-sd-cobalt/10 hover:text-sd-cobalt-pale"
                  onClick={() => setView(step.linkTo!)}
                >
                  Open {viewLabel(step.linkTo!)} in the live tool <ArrowRight className="h-3 w-3" />
                </Button>
              ) : null}
              <div className="ml-auto flex items-center gap-1.5">
                <Button size="sm" variant="outline" disabled={cursor === 0} className="h-7 gap-1 border-sd-line-soft px-2.5 text-[10px] text-sd-sec"
                  onClick={() => setCursor((c) => Math.max(0, c - 1))}>
                  <ChevronLeft className="h-3 w-3" /> Prev
                </Button>
                {stepDone ? (
                  <Button size="sm" variant="outline" disabled={cursor >= track.steps.length - 1} className="h-7 gap-1 border-sd-mint/40 px-3 text-[10px] font-semibold text-sd-mint-text"
                    onClick={() => setCursor((c) => Math.min(track.steps.length - 1, c + 1))}>
                    Next step <ChevronRight className="h-3 w-3" />
                  </Button>
                ) : (
                  <Button size="sm" className={cn('h-7 gap-1.5 px-3 text-[10px] font-bold text-white', track.level === 'L1' ? 'bg-sd-mint-btn hover:bg-sd-mint' : track.level === 'L2' ? 'bg-sd-sevhigh-btn hover:bg-sd-sevhigh-btn' : 'bg-sd-cobalt-dim-2 hover:bg-sd-cobalt')}
                    onClick={() => completeStep(track, cursor)}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Done — +{spec.stepXp} XP
                  </Button>
                )}
              </div>
            </div>
        </div>

        {/* completion */}
        {complete ? (
          <div className="glow-violet rounded-lg border border-sd-cobalt/30 bg-sd-cobalt/[0.05] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Award className="h-5 w-5 text-sd-cobalt-fixed-text" />
              <h4 className="text-sm font-bold text-sd-ink">{track.name} · {track.level} track complete</h4>
              <span className="rounded bg-sd-cobalt/15 px-2 py-0.5 font-mono text-[10px] font-bold text-sd-cobalt-fixed-text">+{spec.bonusXp} XP bonus</span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-sd-sec">
              You just demonstrated: {track.goal}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {next ? (
                <Button size="sm" className={cn('h-7 gap-1.5 px-3 text-[10px] font-bold text-white', next.level === 'L2' ? 'bg-sd-sevhigh-btn hover:bg-sd-sevhigh-btn' : 'bg-sd-cobalt-dim-2 hover:bg-sd-cobalt')}
                  onClick={() => open(next.id)}>
                  <ArrowRight className="h-3.5 w-3.5" /> Level up: {next.name} {next.level} — {next.title}
                </Button>
              ) : (
                <span className="flex items-center gap-1.5 rounded-md border border-sd-mint/40 bg-sd-mint/10 px-2.5 py-1 text-[10px] font-bold text-sd-mint-text">
                  <Sparkles className="h-3.5 w-3.5" /> Full ladder climbed for this module — all three levels.
                </span>
              )}
              {onOpenLesson ? (
                <Button size="sm" variant="outline" className="h-7 gap-1 border-sd-line-soft px-2.5 text-[10px] text-sd-sec-strong hover:border-sd-cobalt/50 hover:text-sd-cobalt-text"
                  onClick={() => onOpenLesson(track.lessonId)}>
                  <GraduationCap className="h-3.5 w-3.5" /> Deepen it: the {lessonName(track.lessonId)} module lesson
                </Button>
              ) : null}
              <Button size="sm" variant="outline" className="h-7 gap-1 border-sd-line-soft px-2.5 text-[10px] text-sd-sec"
                onClick={() => setOpenTrack(null)}>
                <Layers className="h-3.5 w-3.5" /> Back to the ladder
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    )
  }

  // ---------------- ladder ----------------
  const levelTracks = tracksForLevel(level)
  const totalSteps = MODULE_TRACKS.reduce((n, t) => n + t.steps.length, 0)
  const stepsDone = MODULE_TRACKS.reduce((n, t) => n + trackStepsDone(progress, t.id, t.steps.length), 0)

  return (
    <div className="space-y-4">
      {/* ladder header */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sd-cobalt-deep/15 font-mono text-[10px] font-black text-sd-cobalt-text" title="Station 3 of your training path">3</span>
          <Footprints className="h-4 w-4 text-sd-cobalt-deep" />
          <h3 className="text-sm font-black tracking-tight text-sd-ink">The Level Ladder</h3>
          <span className="rounded-full border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-text">new</span>
          <span className="ml-auto font-mono text-[10px] text-sd-sec-mid">{stepsDone}/{totalSteps} ladder steps · {Object.values(progress.trackDone).filter(Boolean).length}/{MODULE_TRACKS.length} tracks</span>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-sd-sec">
          Every module, three levels: <span className="font-semibold text-sd-mint-text">L1 walks you through it one step at a time</span>, <span className="font-semibold text-sd-sevhigh">L2 hands you a real case and your judgment</span>, <span className="font-semibold text-sd-cobalt-fixed-text">L3 makes you run the module like the tier that owns it</span>. Finish a track to unlock the next level&rsquo;s.
        </p>

        {/* level selector */}
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {TRACK_LEVELS.map((lv) => {
            const lvTracks = tracksForLevel(lv.id)
            const lvDone = lvTracks.filter((t) => progress.trackDone[t.id]).length
            const active = level === lv.id
            return (
              <button
                key={lv.id}
                onClick={() => setLevel(lv.id)}
                className={cn(
                  'rounded-lg border p-3 text-left transition-all hover:-translate-y-0.5',
                  active ? cn(LEVEL_TONE[lv.id].ring, 'bg-sd-surface/70', LEVEL_TONE[lv.id].glow) : 'border-sd-line bg-sd-surface/40 hover:border-sd-sec-dim',
                )}
              >
                <div className="flex items-center gap-2">
                  <span className={cn('rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-black', LEVEL_TONE[lv.id].chip)}>{lv.id}</span>
                  <span className="text-[11px] font-bold text-sd-ink">{lv.tier.replace('Tier 1 · ', '').replace('Tier 2 · ', '').replace('Tier 3 · ', '')}</span>
                  {lv.id !== 'L1' ? <Lock className="ml-auto h-3 w-3 text-sd-sec-dim" /> : <Play className="ml-auto h-3 w-3 text-sd-sec-dim" />}
                </div>
                <p className="mt-1 text-[10px] leading-snug text-sd-sec-mid">{lv.tagline}</p>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-sd-line">
                    <div className={cn('h-full rounded-full bg-gradient-to-r', LEVEL_TONE[lv.id].bar)} style={{ width: `${(lvDone / lvTracks.length) * 100}%` }} />
                  </div>
                  <span className="font-mono text-[9px] text-sd-sec-mid">{lvDone}/{lvTracks.length}</span>
                </div>
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-sd-sec-dim">{trackLevelSpec(level).desc}</p>
      </div>

      {/* tracks of the selected level */}
      <div className="grid gap-2 sm:grid-cols-2">
        {levelTracks.map((t) => {
          const done = trackStepsDone(progress, t.id, t.steps.length)
          const complete = done >= t.steps.length
          const tone = LEVEL_TONE[t.level]
          const l = MODULE_LESSONS.find((m) => m.id === t.lessonId)
          const started = done > 0
          return (
            <button
              key={t.id} onClick={() => open(t.id)}
              className={cn(
                'rounded-lg border p-3 text-left transition-all hover:-translate-y-0.5',
                complete ? 'border-sd-mint/40 bg-sd-mint/5 shadow-sm hover:border-sd-mint'
                  : started ? cn(tone.ring, 'bg-sd-surface/60 hover:border-sd-cobalt/50')
                  : 'border-sd-line bg-sd-surface/40 hover:border-sd-cobalt/50 hover:shadow-sm',
              )}
            >
              <div className="flex items-center gap-2">
                {l ? <l.icon className={cn('h-4 w-4', complete ? 'text-sd-mint' : tone.text)} /> : null}
                <span className="text-[11px] font-bold text-sd-ink">{t.name}</span>
                <span className={cn('rounded border px-1 py-px font-mono text-[8px] font-black', tone.chip)}>{t.level}</span>
                {complete ? <CheckCircle2 className="ml-auto h-3.5 w-3.5 text-sd-mint" /> : started ? <span className="ml-auto font-mono text-[9px] text-sd-sevhigh">IN PROGRESS</span> : <Circle className="ml-auto h-3.5 w-3.5 text-sd-sec-dim" />}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-sd-sec-strong">{t.title}</div>
              <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-sd-sec-mid">{t.shift}</p>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-sd-line">
                  <div className={cn('h-full rounded-full bg-gradient-to-r transition-all', complete ? 'bg-sd-mint' : tone.bar)} style={{ width: `${(done / t.steps.length) * 100}%` }} />
                </div>
                <span className="flex items-center gap-1 font-mono text-[9px] text-sd-sec-dim"><ListChecks className="h-3 w-3" /> {done}/{t.steps.length}</span>
                <span className="flex items-center gap-1 font-mono text-[9px] text-sd-sec-dim"><Zap className="h-3 w-3" /> {trackLevelSpec(t.level).stepXp * t.steps.length + trackLevelSpec(t.level).bonusXp}</span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
