'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — Training Lab / Practice Walker (v120)
//
// THE INTERACTIVE STEP-BY-STEP TRAINER — each playbook step is a
// TASK the learner performs (pick the real entities, order the
// investigation, write the malicious story, choose proportionate
// containment, pick the must-have report fields), checked by the
// coach engine with per-step scoring, hints, retry, and a final
// scorecard.
//   • LEVEL TRACKS — L1 triage (5 steps), L2 investigation (7),
//     L3 IR/hunt (9). v120: the track is the level the alert SUITS
//     (`levels`, stamped by the server) and the learner can switch
//     between the suited tracks mid-walk; work on each track is kept.
//   • STUDY MODE — worked examples: a real example alert of every
//     investigation type, walked with what a senior actually found
//     and did at each step (practice-examples.ts), shown next to the
//     interactive task. Study hints are free; test hints cost 20%.
//   • v120 LIVE ↔ EXAMPLE — from a live alert, open the worked
//     example of its type; from an example, open the live alerts of
//     that type. Both stay inside the Training Lab.
// Progress + best score persist per alert, per track.
// ============================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2, X, ChevronRight, ChevronLeft, Lightbulb, RotateCcw, Trophy, Timer,
  ArrowUp, ArrowDown, Zap, Flag, Circle, BookOpen,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { SeverityBadge } from '../bits'
import { type InvestigationTypeLens } from '@/lib/soc/training/methodology'
import {
  practiceTaskFor, checkTask, saveSummary, namedEntities,
  type TaskAlert, type TaskAnswer, type TaskResult, type PracticeSummary,
} from '@/lib/soc/training/practice-tasks'
import { practiceStepsForLevel, trackStepsFor, TRACK_META, type TrackLevel } from '@/lib/soc/training/practice-tracks'
import { exampleFor, workedNotesFor, type WorkedExample } from '@/lib/soc/training/practice-examples'

const HINT_PENALTY = 0.8
const TRACKS: TrackLevel[] = ['L1', 'L2', 'L3']
const TRACK_BG: Record<TrackLevel, string> = { L1: 'bg-sd-mint text-sd-base', L2: 'bg-sd-sevhigh-btn text-sd-base', L3: 'bg-sd-sevcrit-btn-soft text-sd-base' }

interface StepState {
  answer: TaskAnswer
  checked: boolean
  result: TaskResult | null
  hintUsed: boolean
  attempts: number
  best: number
}

const blankStep = (): StepState => ({ answer: {}, checked: false, result: null, hintUsed: false, attempts: 0, best: 0 })

export function PracticeWalker({
  alert, lens, track, levels, onTrackChange, onRunScenario, onPickAnother, onProgress, mode = 'test', example, onStudyType, onPracticeType, liveCount,
}: {
  alert: TaskAlert
  lens: InvestigationTypeLens
  /** the level this alert is being walked on right now */
  track: TrackLevel
  /** the levels this alert suits — the switcher's enabled options (study mode offers all three) */
  levels: TrackLevel[]
  onTrackChange: (level: TrackLevel) => void
  /** launch a graded scenario for this type at this level (stays in the lab) */
  onRunScenario: (categoryId: string, level: TrackLevel) => void
  /** back to the pool to pick another alert */
  onPickAnother: () => void
  /** live progress: fired on every check, so the pool (badges, walked
   *  tab, sorting) updates without a reload */
  onProgress?: (summary: PracticeSummary) => void
  /** study = worked example shown per step, free hints; test = scored */
  mode?: 'test' | 'study'
  /** the worked example for study mode (EXAMPLE- alerts) */
  example?: WorkedExample
  /** test mode → open the worked example of this alert's type */
  onStudyType?: (typeId: string) => void
  /** study mode → open the live alerts of the example's type */
  onPracticeType?: (typeId: string) => void
  /** how many live alerts of this type are in the queue right now */
  liveCount?: number
}) {
  const plan = useMemo(() => practiceStepsForLevel(alert, track), [alert, track])
  const tasks = useMemo(() => plan.map((s) => practiceTaskFor(alert, s, lens, track)), [plan, alert, lens, track])
  const worked = useMemo(() => (example ? workedNotesFor(example, track) : {}), [example, track])
  const meta = TRACK_META[track]
  const total = plan.length
  const isStudy = mode === 'study'
  const canStudy = !isStudy && !!onStudyType && !!exampleFor(lens.id)
  const canPractice = isStudy && !!onPracticeType

  // v120: step state is kept per TRACK, so switching L1 → L2 → L1 in one
  // sitting keeps the work done on each (persisted per track on check)
  const keyOf = (stepId: string) => `${track}:${stepId}`
  const [idx, setIdx] = useState(0)
  const [steps, setSteps] = useState<Record<string, StepState>>({})
  const [elapsed, setElapsed] = useState(0)
  const startRef = useRef(Date.now())

  // the clock runs until the walkthrough is complete
  const allChecked = useMemo(() => plan.every((s) => steps[keyOf(s.stepId)]?.checked), [plan, steps, track])
  useEffect(() => {
    if (allChecked) return
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startRef.current) / 1000)), 1000)
    return () => clearInterval(t)
  }, [allChecked])

  // persist on every check — a half-walked alert survives reloads, and the
  // pool hears about it live through onProgress
  const persist = useCallback((state: Record<string, StepState>) => {
    const doneIds = plan.filter((s) => state[`${track}:${s.stepId}`]?.checked).map((s) => s.stepId)
    if (!doneIds.length) return
    const scored = doneIds.map((id) => {
      const st = state[`${track}:${id}`]
      return st.best * (st.hintUsed && !isStudy ? HINT_PENALTY : 1)
    })
    const summary: PracticeSummary = {
      steps: doneIds,
      score: scored.reduce((a, b) => a + b, 0) / total,
      at: Date.now(),
      level: track,
    }
    saveSummary(alert.id, summary, track)
    onProgress?.(summary)
  }, [plan, alert.id, onProgress, isStudy, total, track])

  const finalScore = (id: string) => {
    const st = steps[keyOf(id)]
    return (st?.best ?? 0) * (st?.hintUsed && !isStudy ? HINT_PENALTY : 1)
  }
  const totalScore = useMemo(() => plan.reduce((a, s) => a + finalScore(s.stepId), 0) / total, [plan, steps, isStudy, total, track])

  // ---- interactions ----
  const cur = plan[idx] ?? plan[plan.length - 1]
  const task = tasks[idx] ?? tasks[tasks.length - 1]
  const state = steps[keyOf(cur.stepId)] ?? blankStep()

  const setStep = (id: string, patch: Partial<StepState>) =>
    setSteps((prev) => ({ ...prev, [keyOf(id)]: { ...(prev[keyOf(id)] ?? blankStep()), ...patch } }))

  const togglePick = (optId: string) => {
    if (state.checked) return
    const picked = new Set(state.answer.picked ?? [])
    if (picked.has(optId)) picked.delete(optId)
    else picked.add(optId)
    setStep(cur.stepId, { answer: { ...state.answer, picked: [...picked] } })
  }
  const setChoice = (optId: string) => { if (!state.checked) setStep(cur.stepId, { answer: { ...state.answer, choice: optId } }) }
  const setText = (text: string) => { if (!state.checked) setStep(cur.stepId, { answer: { ...state.answer, text } }) }
  const moveOrder = (i: number, dir: -1 | 1) => {
    if (state.checked) return
    const items = task.orderItems ?? []
    const order = [...(state.answer.order ?? items.map((o) => o.id))]
    const j = i + dir
    if (j < 0 || j >= order.length) return
    const tmp = order[i]; order[i] = order[j]; order[j] = tmp
    setStep(cur.stepId, { answer: { order } })
  }
  const revealHint = () => setStep(cur.stepId, { hintUsed: true })

  const check = () => {
    const result = checkTask(task, state.answer)
    const next: Record<string, StepState> = {
      ...steps,
      [keyOf(cur.stepId)]: { ...state, checked: true, result, best: Math.max(state.best, result.score), attempts: state.attempts + 1 },
    }
    setSteps(next)
    persist(next)
  }
  const retry = () => setStep(cur.stepId, { answer: {}, checked: false, result: null })

  const next = useCallback(() => setIdx((i) => Math.min(i + 1, plan.length)), [plan.length])
  const prev = useCallback(() => setIdx((i) => Math.max(i - 1, 0)), [])

  // switch track: resume at the first unchecked step of that track (or
  // its scorecard when it is already complete)
  const changeTrack = (lv: TrackLevel) => {
    if (lv === track) return
    const p = practiceStepsForLevel(alert, lv)
    const first = p.findIndex((s) => !steps[`${lv}:${s.stepId}`]?.checked)
    setIdx(first === -1 ? p.length : first)
    onTrackChange(lv)
  }

  // keyboard: ←/→ walk steps, Enter checks (never inside a text field)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')) return
      if (e.key === 'ArrowRight') { if (state.checked || idx === plan.length) next() }
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'Enter' && !state.checked && canCheck) { e.preventDefault(); check() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // can this step be checked?
  const canCheck = useMemo(() => {
    if (state.checked) return false
    switch (task.kind) {
      case 'select': return (state.answer.picked ?? []).length > 0
      case 'choice': return Boolean(state.answer.choice)
      case 'order': return (state.answer.order ?? []).length === (task.orderItems ?? []).length
      case 'text': return (state.answer.text ?? '').trim().length > 0
    }
  }, [state, task])

  const ents = namedEntities(alert)
  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`
  const levelTag = levels.length ? levels.join('+') : lens.level

  // ---- the final scorecard ----
  if (idx === plan.length) {
    const pct = Math.round(totalScore * 100)
    const band = totalScore >= 0.85
      ? { label: 'Checkride-ready', tone: 'text-sd-mint', note: 'Run a graded scenario to confirm it under scoring pressure.' }
      : totalScore >= 0.65
        ? { label: 'Solid — polish the amber steps', tone: 'text-sd-sevhigh', note: 'Re-walk the steps below 100%: the coach keeps your best score per retry.' }
        : { label: 'Re-walk with the coach', tone: 'text-sd-cobalt-deep', note: 'Open each step, use the worked example and the why-hint, and try again — retries keep the best score.' }
    return (
      <div className="space-y-3" data-testid="pw-final">
        <div className="pane p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Trophy className="h-4 w-4 text-sd-sevhigh" />
            <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-sd-sec">
              {isStudy ? 'Study walkthrough complete' : 'Walkthrough complete'}
            </span>
            <span className="rounded bg-sd-line px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-sd-cobalt-text">{meta.level} · {meta.name}</span>
            <span className="ml-auto flex items-center gap-1 font-mono text-[10px] tabular-nums text-sd-sec-mid"><Timer className="h-3 w-3" />{mmss}</span>
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-4">
            <div className={cn('text-4xl font-black tabular-nums', band.tone)} data-testid="pw-score">{pct}%</div>
            <div className="min-w-0 flex-1">
              <div className={cn('text-[13px] font-bold', band.tone)}>{band.label}</div>
              <p className="mt-0.5 text-[10px] leading-snug text-sd-sec">{band.note}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button onClick={onPickAnother} className="press flex h-8 items-center gap-1.5 rounded-md border border-sd-line-soft bg-sd-surface/40 px-3 text-[10px] font-bold uppercase tracking-wider text-sd-sec-strong transition-colors hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text">
                <RotateCcw className="h-3 w-3" /> walk another alert
              </button>
              <button onClick={() => onRunScenario(lens.id, track)} className="press flex h-8 items-center gap-1.5 rounded-md bg-sd-cobalt px-3 text-[10px] font-bold uppercase tracking-wider text-sd-base transition-colors hover:bg-sd-cobalt">
                run graded scenario · {track} <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sd-line">
            <div className="h-full rounded-full bg-gradient-to-r from-sd-cobalt to-sd-mint" style={{ width: `${pct}%` }} />
          </div>
          {canStudy ? (
            <button onClick={() => onStudyType?.(lens.id)} className="press mt-3 flex h-7 items-center gap-1.5 rounded border border-sd-sevhigh-btn/50 bg-sd-sevhigh-btn/10 px-3 text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh transition-colors hover:bg-sd-sevhigh-btn/20">
              <BookOpen className="h-3 w-3" /> study the worked example for {lens.id}
            </button>
          ) : null}
          {canPractice ? (
            <button onClick={() => onPracticeType?.(lens.id)} className="press mt-3 flex h-7 items-center gap-1.5 rounded border border-sd-cobalt/50 bg-sd-cobalt/10 px-3 text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-text transition-colors hover:bg-sd-cobalt/20">
              <Zap className="h-3 w-3" /> now practice it on a live alert{liveCount !== undefined ? ` · ${liveCount} in the queue` : ''}
            </button>
          ) : null}
        </div>
        <div className="pane" data-testid="pw-final-steps">
          <div className="toolrow"><Flag className="h-3.5 w-3.5 text-sd-cobalt-text" /><span className="text-[9px] font-bold uppercase tracking-[0.14em] text-sd-sec">Step-by-step score</span></div>
          <div className="divide-y divide-sd-line/70">
            {plan.map((s, i) => {
              const fs = Math.round(finalScore(s.stepId) * 100)
              return (
                <button key={s.stepId} onClick={() => setIdx(i)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-sd-line/30">
                  <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full font-mono text-[9px] font-bold',
                    fs === 100 ? 'bg-sd-mint/15 text-sd-mint' : fs >= 60 ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh' : 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit')}>
                    {s.n}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-sd-ink-2">{s.title}</span>
                  {steps[keyOf(s.stepId)]?.hintUsed ? <span className="shrink-0 rounded bg-sd-line px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-sd-sec">hint</span> : null}
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-sd-sec-mid">{fs}%</span>
                </button>
              )
            })}
          </div>
          <p className="px-3 pb-3 pt-2 text-[9px] italic text-sd-sec-dim">pitfalls live in the steps — click any row to re-walk it; retries keep the best score.</p>
        </div>
      </div>
    )
  }

  // ---- one step ----
  const answered = state.checked && state.result

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
      {/* the stepper rail */}
      <nav className="pane w-full shrink-0 lg:sticky lg:top-[84px] lg:w-[200px]" data-testid="pw-rail" aria-label="Walkthrough steps">
        <div className="toolrow">
          <Timer className="h-3.5 w-3.5 text-sd-cobalt-text" />
          <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-sd-sec">{isStudy ? 'Study walk' : 'Walkthrough'}</span>
          <span className="ml-auto font-mono text-[10px] tabular-nums text-sd-sec-mid">{mmss}</span>
        </div>
        <div className="space-y-1 p-2">
          <div className="rounded-md border border-sd-line bg-sd-surface/40 px-2 py-1.5" data-testid="pw-track">
            <div className="flex items-center gap-1.5">
              <span className="rounded bg-sd-cobalt/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sd-cobalt-text">{meta.level}</span>
              <span className="text-[10px] font-bold text-sd-ink-2">{meta.name}</span>
            </div>
            <p className="mt-1 text-[9px] leading-snug text-sd-sec-mid">{meta.blurb}</p>
            {/* the track switcher — suited levels only (study mode: all three) */}
            <div className="mt-1.5 flex items-center gap-1" role="tablist" aria-label="Level track">
              <span className="mr-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">walk on</span>
              {TRACKS.map((lv) => {
                const suited = isStudy || levels.includes(lv)
                const steps_ = trackStepsFor(lv).length
                return (
                  <button
                    key={lv} role="tab" aria-selected={track === lv} disabled={!suited} onClick={() => changeTrack(lv)}
                    title={suited ? `${TRACK_META[lv].name} · ${steps_} steps` : `Not suited — this alert's evidence does not support the ${lv} track (${TRACK_META[lv].name})`}
                    data-testid={`pw-track-${lv}`}
                    className={cn('press bevel-tag px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider transition-colors',
                      track === lv ? TRACK_BG[lv] : suited ? 'bg-sd-line text-sd-sec-strong hover:bg-sd-line-soft' : 'cursor-not-allowed bg-sd-surface text-sd-sec-dim dark:text-sd-sec-strong')}
                  >{lv}·{steps_}</button>
                )
              })}
            </div>
          </div>
          {plan.map((s, i) => {
            const st = steps[keyOf(s.stepId)]
            const isCur = i === idx
            const reachable = i === 0 || steps[keyOf(plan[i - 1].stepId)]?.checked || st?.checked
            return (
              <button
                key={s.stepId}
                onClick={() => { if (reachable) setIdx(i) }}
                disabled={!reachable}
                aria-current={isCur ? 'step' : undefined}
                data-testid="pw-step"
                className={cn('flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-colors',
                  isCur ? 'border-sd-cobalt/50 bg-sd-cobalt/10' : st?.checked ? 'border-sd-line hover:border-sd-sec-dim' : 'border-transparent opacity-60',
                  !reachable && 'cursor-not-allowed')}
              >
                {st?.checked
                  ? <CheckCircle2 className={cn('h-3.5 w-3.5 shrink-0', (st.best ?? 0) >= 1 ? 'text-sd-mint' : 'text-sd-sevhigh')} />
                  : isCur ? <Circle className="h-3.5 w-3.5 shrink-0 text-sd-cobalt-text" /> : <Circle className="h-3.5 w-3.5 shrink-0 text-sd-sec-dim dark:text-sd-sec-strong" />}
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-[10px] font-bold leading-tight', isCur ? 'text-sd-cobalt-pale' : 'text-sd-sec-strong')}>{s.n}. {s.title}</span>
                </span>
                <span className="shrink-0 font-mono text-[9px] tabular-nums text-sd-sec-dim">{st?.checked ? `${Math.round(finalScore(s.stepId) * 100)}%` : '—'}</span>
              </button>
            )
          })}
          <div className="mt-1 flex items-center gap-2 rounded-md border border-sd-line bg-sd-surface/40 px-2 py-1.5">
            <Zap className="h-3 w-3 shrink-0 text-sd-sevhigh" />
            <span className="text-[9px] leading-snug text-sd-sec-mid">
              {isStudy
                ? 'The worked example shows how a senior worked each step — answer the task first, then compare. Hints are free in study mode.'
                : 'Tasks are checked by the coach — hints cost 20% on that step; retries keep the best score.'}
            </span>
          </div>
          {/* v120: the bridge between the live queue and the study library */}
          {canStudy ? (
            <button onClick={() => onStudyType?.(lens.id)} data-testid="pw-study-type" className="press flex w-full items-center gap-1.5 rounded-md border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/[0.07] px-2 py-1.5 text-left transition-colors hover:bg-sd-sevhigh-btn/15">
              <BookOpen className="h-3 w-3 shrink-0 text-sd-sevhigh" />
              <span className="text-[9px] leading-snug text-sd-sevhigh-text/90">Not sure how to work a <b>{lens.id}</b> case? Study the worked example for this type.</span>
            </button>
          ) : null}
          {canPractice ? (
            <button onClick={() => onPracticeType?.(lens.id)} data-testid="pw-practice-type" className="press flex w-full items-center gap-1.5 rounded-md border border-sd-cobalt/40 bg-sd-cobalt/[0.07] px-2 py-1.5 text-left transition-colors hover:bg-sd-cobalt/15">
              <Zap className="h-3 w-3 shrink-0 text-sd-cobalt-text" />
              <span className="text-[9px] leading-snug text-sd-cobalt-pale/90">Now try it yourself: practice a live <b>{lens.id}</b> alert{liveCount !== undefined ? ` (${liveCount} in the queue)` : ''}.</span>
            </button>
          ) : null}
        </div>
      </nav>

      {/* the step card */}
      <div className="min-w-0 flex-1 space-y-3">
        <div className="pane" data-testid="pw-step-card">
          <div className="toolrow">
            <span className="font-mono text-[10px] font-bold text-sd-cobalt-text">STEP {cur.n}/{total}</span>
            <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-sd-sec">{cur.title}</span>
            {cur.title.includes('KEY') ? <span className="rounded bg-sd-sevhigh-btn/15 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh">key for this type</span> : null}
            <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">{alert.id}</span>
          </div>
          <div className="space-y-2 p-3">
            <p className="text-[12px] font-bold leading-snug text-sd-ink" data-testid="pw-prompt">{task.prompt}</p>

            {/* the coach context: what / how / where, compact */}
            <div className="space-y-1 rounded-md border border-sd-line bg-sd-surface/50 p-2">
              <p className="text-[10px] leading-snug text-sd-sec-strong">{cur.what}</p>
              <div className="flex items-start gap-1.5">
                <span className="mt-0.5 shrink-0 rounded bg-sd-line px-1 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-text">how</span>
                <p className="text-[10px] leading-snug text-sd-sec">{cur.how}</p>
              </div>
              <p className="text-[9px] text-sd-sec-mid">{cur.where}</p>
            </div>

            {/* the worked example — the study-mode teaching panel */}
            {isStudy && worked[cur.stepId] ? (
              <div className="rounded-md border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/[0.07] p-2.5" data-testid="pw-worked">
                <div className="flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-sd-sevhigh" />
                  <span className="text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh">Worked example — how a senior worked this step</span>
                </div>
                <p className="mt-1.5 text-[10px] leading-relaxed text-sd-sec-strong">{worked[cur.stepId]}</p>
              </div>
            ) : null}

            {/* the hint — the coach why, at a cost in test mode only */}
            {!state.hintUsed ? (
              <button onClick={revealHint} data-testid="pw-hint" className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid transition-colors hover:text-sd-mint-text">
                <Lightbulb className="h-3 w-3" /> why, coach?{isStudy ? '' : ' (−20%)'}
              </button>
            ) : (
              <div className="flex items-start gap-1.5 rounded-md border border-sd-mint/25 bg-sd-mint/5 p-2">
                <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-sd-mint-text" />
                <p className="text-[10px] leading-snug text-sd-mint-wash/90">{cur.why}</p>
              </div>
            )}

            {/* ---- the task ---- */}
            <div className="space-y-1.5 pt-1" data-testid="pw-task">
              {task.kind === 'select' ? (task.options ?? []).map((o) => {
                const picked = (state.answer.picked ?? []).includes(o.id)
                const checked = state.checked && state.result
                const showTruthy = checked && o.truthy
                const showWrong = checked && picked && !o.truthy
                return (
                  <button
                    key={o.id} onClick={() => togglePick(o.id)} disabled={state.checked}
                    data-option={o.id}
                    className={cn('flex w-full items-start gap-2 rounded-md border p-2 text-left transition-colors',
                      picked && !checked ? 'border-sd-cobalt/50 bg-sd-cobalt/10' : !checked ? 'border-sd-line hover:border-sd-sec-dim' : '',
                      showTruthy && picked && 'border-sd-mint/50 bg-sd-mint/10',
                      showTruthy && !picked && 'border-sd-sevhigh-btn/50 bg-sd-sevhigh-btn/5',
                      showWrong && 'border-sd-sevcrit-btn-soft/50 bg-sd-sevcrit-btn-soft/10')}
                  >
                    <span className={cn('mt-0.5 grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full border text-[9px] font-bold',
                      picked ? 'border-sd-cobalt-deep bg-sd-cobalt text-sd-base' : 'border-sd-line-soft text-sd-sec-mid',
                      showTruthy && !picked && 'border-sd-sevhigh text-sd-sevhigh',
                      showWrong && 'border-sd-sevcrit bg-sd-sevcrit text-sd-base')}>
                      {picked ? '✓' : ''}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-[11px] leading-snug', picked ? 'font-bold text-sd-ink' : 'text-sd-sec-strong')}>{o.label}</span>
                      {checked ? <span className={cn('mt-0.5 block text-[9px] leading-snug', o.truthy ? 'text-sd-mint-text' : 'text-sd-sevcrit')}>{o.note}</span> : null}
                    </span>
                  </button>
                )
              }) : null}

              {task.kind === 'choice' ? (task.options ?? []).map((o) => {
                const picked = state.answer.choice === o.id
                const checked = state.checked && state.result
                return (
                  <button
                    key={o.id} onClick={() => setChoice(o.id)} disabled={state.checked}
                    data-option={o.id}
                    className={cn('flex w-full items-start gap-2 rounded-md border p-2 text-left transition-colors',
                      picked && !checked ? 'border-sd-cobalt/50 bg-sd-cobalt/10' : !checked ? 'border-sd-line hover:border-sd-sec-dim' : '',
                      checked && o.truthy && 'border-sd-mint/50 bg-sd-mint/10',
                      checked && picked && !o.truthy && 'border-sd-sevcrit-btn-soft/50 bg-sd-sevcrit-btn-soft/10')}
                  >
                    <span className={cn('mt-0.5 grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full border text-[9px] font-bold',
                      picked ? 'border-sd-cobalt-deep bg-sd-cobalt text-sd-base' : 'border-sd-line-soft text-sd-sec-mid',
                      checked && o.truthy && 'border-sd-mint bg-sd-mint text-sd-base',
                      checked && picked && !o.truthy && 'border-sd-sevcrit bg-sd-sevcrit text-sd-base')}>
                      {picked ? '✓' : ''}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-[11px] leading-snug', picked ? 'font-bold text-sd-ink' : 'text-sd-sec-strong')}>{o.label}</span>
                      {checked ? <span className={cn('mt-0.5 block text-[9px] leading-snug', o.truthy ? 'text-sd-mint-text' : 'text-sd-sevcrit')}>{o.note}</span> : null}
                    </span>
                  </button>
                )
              }) : null}

              {task.kind === 'order' ? (task.orderItems ?? []).map((item, i) => {
                const order = state.answer.order ?? (task.orderItems ?? []).map((o) => o.id)
                const itemId = order[i]
                const label = (task.orderItems ?? []).find((o) => o.id === itemId)?.label ?? ''
                const inPlace = state.checked && itemId === (task.orderItems ?? [])[i].id
                return (
                  <div key={i} data-order-row={i} className={cn('flex items-center gap-2 rounded-md border p-1.5 transition-colors',
                    state.checked ? (inPlace ? 'border-sd-mint/50 bg-sd-mint/10' : 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/5') : 'border-sd-line')}>
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-sd-line font-mono text-[9px] font-bold text-sd-sec-mid">{i + 1}</span>
                    <span className={cn('min-w-0 flex-1 text-[10px] leading-snug', inPlace ? 'text-sd-mint-wash' : 'text-sd-sec-strong')}>{label}</span>
                    <span className="flex shrink-0 gap-0.5">
                      <button onClick={() => moveOrder(i, -1)} disabled={state.checked || i === 0} aria-label="Move earlier" className="press grid h-5 w-5 place-items-center rounded bg-sd-line text-sd-sec transition-colors hover:text-sd-ink disabled:opacity-40"><ArrowUp className="h-3 w-3" /></button>
                      <button onClick={() => moveOrder(i, 1)} disabled={state.checked || i === (task.orderItems ?? []).length - 1} aria-label="Move later" className="press grid h-5 w-5 place-items-center rounded bg-sd-line text-sd-sec transition-colors hover:text-sd-ink disabled:opacity-40"><ArrowDown className="h-3 w-3" /></button>
                    </span>
                  </div>
                )
              }) : null}

              {task.kind === 'text' ? (
                <div className="space-y-1.5">
                  <textarea
                    value={state.answer.text ?? ''}
                    onChange={(e) => setText(e.target.value)}
                    disabled={state.checked}
                    rows={3}
                    aria-label="Write the malicious story"
                    data-testid="pw-text"
                    className="w-full rounded-md border border-sd-line bg-sd-base/70 p-2 text-[11px] leading-snug text-sd-ink-2 placeholder:text-sd-sec-dim focus:border-sd-cobalt/50 focus:outline-none"
                    placeholder={`e.g. The attacker used … to … on ${ents[0]?.value ?? alert.id}`}
                  />
                  <div className="flex items-center gap-2 text-[9px] text-sd-sec-dim">
                    <span className="font-mono tabular-nums">{(state.answer.text ?? '').trim().split(/\s+/).filter((w) => w.length > 1).length}/{task.textMinWords} words</span>
                    {task.textKeywords && state.answer.text ? (
                      task.textKeywords.some((k) => (state.answer.text ?? '').toLowerCase().includes(k.toLowerCase()))
                        ? <span className="rounded bg-sd-mint/15 px-1.5 py-0.5 font-bold uppercase tracking-wide text-sd-mint">names a real entity</span>
                        : <span className="rounded bg-sd-sevhigh-btn/15 px-1.5 py-0.5 font-bold uppercase tracking-wide text-sd-sevhigh">{task.textKeywordHint}</span>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>

            {/* ---- check / feedback / next ---- */}
            {!state.checked ? (
              <button
                onClick={check} disabled={!canCheck} data-testid="pw-check"
                className={cn('press flex h-9 w-full items-center justify-center gap-1.5 rounded-md text-[11px] font-bold uppercase tracking-wider transition-colors',
                  canCheck ? 'bg-sd-cobalt text-sd-base hover:bg-sd-cobalt' : 'cursor-not-allowed bg-sd-line text-sd-sec-mid')}
              >check my answer</button>
            ) : (
              <div className="space-y-2" data-testid="pw-result">
                <div className={cn('rounded-md border p-2.5', state.result?.passed ? 'border-sd-mint/40 bg-sd-mint/10' : state.result && state.result.score >= 0.5 ? 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10' : 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10')}>
                  <div className="flex items-center gap-2">
                    {state.result?.passed
                      ? <CheckCircle2 className="h-4 w-4 shrink-0 text-sd-mint" />
                      : <X className="h-4 w-4 shrink-0 text-sd-sevcrit" />}
                    <span className={cn('text-[12px] font-bold', state.result?.passed ? 'text-sd-mint-text' : 'text-sd-sevhigh')}>{state.result?.headline}</span>
                    <span className="ml-auto font-mono text-[10px] font-bold tabular-nums text-sd-sec">{Math.round((state.result?.score ?? 0) * 100)}%</span>
                  </div>
                  {state.result && state.result.missed.length ? (
                    <div className="mt-1.5 space-y-0.5">
                      {state.result.missed.map((m) => <p key={m} className="text-[9px] leading-snug text-sd-sevhigh">missed: {m}</p>)}
                    </div>
                  ) : null}
                  {state.result && state.result.wrong.length ? (
                    <div className="mt-1 space-y-0.5">
                      {state.result.wrong.map((w) => <p key={w} className="text-[9px] leading-snug text-sd-sevcrit">wrong: {w}</p>)}
                    </div>
                  ) : null}
                </div>
                <div className="flex items-start gap-1.5 rounded-md border border-sd-line bg-sd-surface/50 p-2">
                  <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-sd-cobalt-text" />
                  <p className="text-[10px] leading-snug text-sd-sec">{task.coachNote}</p>
                </div>
                <div className="flex gap-1.5">
                  <button onClick={retry} data-testid="pw-retry" className="press flex h-8 items-center gap-1.5 rounded-md border border-sd-line-soft px-3 text-[10px] font-bold uppercase tracking-wider text-sd-sec transition-colors hover:text-sd-ink">
                    <RotateCcw className="h-3 w-3" /> try again
                  </button>
                  <button onClick={next} data-testid="pw-next" className="press ml-auto flex h-8 items-center gap-1.5 rounded-md bg-sd-cobalt px-4 text-[10px] font-bold uppercase tracking-wider text-sd-base transition-colors hover:bg-sd-cobalt">
                    {idx === plan.length - 1 ? 'see the scorecard' : 'next step'} <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* the evidence at hand — always visible while working */}
        <div className="pane px-3 py-2" data-testid="pw-evidence">
          <div className="flex flex-wrap items-center gap-1.5">
            <SeverityBadge s={alert.severity ?? 'Medium'} />
            <span className="text-[10px] font-bold text-sd-ink-2">{alert.title}</span>
            <span className="rounded bg-sd-line px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-sd-sec" title="Investigation type · the levels this alert suits">{lens.id} · {levelTag}</span>
            <span className="ml-auto flex flex-wrap gap-1">
              {ents.slice(0, 6).map((e) => (
                <span key={e.value} className="rounded border border-sd-line bg-sd-surface/70 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-strong">{e.type ? `${e.type}:` : ''} {e.value}</span>
              ))}
            </span>
          </div>
          {alert.description ? <p className="mt-1.5 line-clamp-2 text-[9px] leading-snug text-sd-sec-mid">{alert.description}</p> : null}
        </div>

        <div className="flex items-center justify-between px-1">
          <button onClick={prev} disabled={idx === 0} className="press flex h-7 items-center gap-1 rounded text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid transition-colors hover:text-sd-ink-2 disabled:opacity-40">
            <ChevronLeft className="h-3.5 w-3.5" /> back
          </button>
          <span className="font-mono text-[9px] text-sd-sec-dim">← / → to walk · Enter checks</span>
          <button onClick={() => onPickAnother()} className="press flex h-7 items-center gap-1 rounded text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid transition-colors hover:text-sd-ink-2">
            pick another <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
