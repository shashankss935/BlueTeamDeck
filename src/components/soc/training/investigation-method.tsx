'use client'

// ============================================================
// CyberRange SOC — Training Lab / Investigation School (v18)
//
// THE INVESTIGATION METHOD — how a real investigation works and
// how to learn it properly, modeled on industry teaching:
//   · the 7-step SOC investigation workflow as a step-through
//     track, each step with its question, a plain-words story,
//     a named pro technique and a deep-link into the live tool
//   · a fully guided practice case (LetsDefend-style): you play
//     the on-call analyst through a realistic phishing→C2 case,
//     making every call — wrong picks teach, right picks award
//     XP, closing the whole case awards a bonus + achievement
//   · the practice system (how to learn investigation properly):
//     loops, the 5Ws+H habit, hypothesis-driven work, daily
//     reps, the L1→L2 handoff story, and the fresher traps
// ============================================================

import { useEffect, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Tilt } from '../interaction'
import { loadLabProgress, saveLabProgress, emptyLabProgress } from '@/lib/soc/training/module-lessons'
import type { LabProgress } from '@/lib/soc/training/module-lessons'
import {
  CASE_BONUS_XP, CASE_ID, CASE_SIM, CASE_STAGE_XP, CASE_TITLE, METHOD_STEPS, STUDY_CARDS,
  caseClosed, caseStagesSolved, firstUnsolvedStage,
} from '@/lib/soc/training/investigation-method'
import type { CaseStage } from '@/lib/soc/training/investigation-method'
import {
  Check, CheckCircle2, ChevronDown, Circle, Dumbbell, ExternalLink, FlaskConical,
  Lightbulb, ListChecks, Microscope, RefreshCw, Route, ShieldQuestion,
} from 'lucide-react'

export function InvestigationMethod() {
  const setView = useSoc((s) => s.setView)
  const pushNotif = useSoc((s) => s.pushNotif)

  const [progress, setProgress] = useState<LabProgress>(emptyLabProgress)
  const [openStep, setOpenStep] = useState<string | null>('validate')
  const [stageIdx, setStageIdx] = useState<number | null>(null)
  const [wrongPick, setWrongPick] = useState<number | null>(null)

  useEffect(() => {
    const reload = () => setProgress(loadLabProgress())
    reload()
    window.addEventListener('soc-lab-progress', reload)
    return () => window.removeEventListener('soc-lab-progress', reload)
  }, [])

  function mutate(fn: (p: LabProgress) => LabProgress) {
    // eager read-modify-write: React may run lazy updaters during render, so
    // persistence + the sibling-sync event must never live inside the updater
    const next = fn(loadLabProgress())
    saveLabProgress(next)
    setProgress(next)
    window.dispatchEvent(new Event('soc-lab-progress'))
  }

  const curIdx = stageIdx ?? firstUnsolvedStage(progress)
  const stage: CaseStage | undefined = CASE_SIM[curIdx]
  const solved = caseStagesSolved(progress)
  const closed = caseClosed(progress)
  const stageSolved = stage ? (progress.methodStages[stage.id] ?? false) : false

  function answerStage(stage: CaseStage, choiceIdx: number) {
    const choice = stage.choices[choiceIdx]
    if (!choice) return
    if (!choice.ok) { setWrongPick(choiceIdx); return } // wrong picks are free retries
    setWrongPick(null)
    // pin the view on the stage just solved so the teach block gets read
    setStageIdx(CASE_SIM.findIndex((s) => s.id === stage.id))
    const already = progress.methodStages[stage.id]
    const closesCase = !already && CASE_SIM.every((s) => s.id === stage.id || progress.methodStages[s.id])
    mutate((p) => ({
      ...p,
      methodStages: { ...p.methodStages, [stage.id]: true },
      xp: p.xp + (already ? 0 : CASE_STAGE_XP + (closesCase ? CASE_BONUS_XP : 0)),
    }))
    if (!already) {
      pushNotif('ok', `Case call correct — ${stage.badge.toLowerCase()}`, `+${CASE_STAGE_XP} XP — guided case · ${CASE_TITLE}.`)
    }
    if (closesCase) {
      pushNotif('achievement', 'CASE CLOSED — you ran the whole method', `All 7 calls made correctly on ${CASE_TITLE}. +${CASE_BONUS_XP} XP bonus — validate → scope → collect → timeline → map → document → respond is now yours.`)
    }
  }

  return (
    <div className="space-y-4">
      {/* ============ the 7-step method — v21 3D tilt hero ============ */}
      <Tilt className="glow-cyan rounded-lg border border-cyan-500/25 bg-cyan-500/[0.03] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-400/15 font-mono text-[10px] font-black text-cyan-300" title="Station 2 of your training path">2</span>
          <span className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-cyan-500/20 to-violet-500/20 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-200 shadow-[inset_0_0_0_1px_rgba(163,230,53,0.25)]">
            <Route className="h-3.5 w-3.5" /> The investigation method
          </span>
          <span className="text-[10px] text-zinc-500">how a real case works, start to finish — modeled on the industry 7-step workflow + SANS PICERL</span>
        </div>

        {/* step chips */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {METHOD_STEPS.map((s, i) => {
            const open = openStep === s.id
            return (
              <button key={s.id} onClick={() => setOpenStep(open ? null : s.id)}
                className={cn(
                  'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold transition-colors',
                  open ? 'border-teal-400/60 bg-teal-500/15 text-teal-200' : 'border-zinc-700 bg-zinc-900/60 text-zinc-400 hover:border-teal-500/40 hover:text-teal-300',
                )}>
                <span className={cn('flex h-4 w-4 items-center justify-center rounded-full font-mono text-[9px]', open ? 'bg-teal-400 text-zinc-950' : 'bg-zinc-800 text-zinc-500')}>{i + 1}</span>
                {s.name}
              </button>
            )
          })}
        </div>

        {/* open step detail */}
        {openStep && (() => {
          const step = METHOD_STEPS.find((s) => s.id === openStep)!
          const idx = METHOD_STEPS.findIndex((s) => s.id === openStep)
          return (
            <div className="mt-2.5 rounded-md border border-zinc-800 bg-zinc-900/60 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-500/15 font-mono text-[10px] font-bold text-teal-300">{idx + 1}</span>
                <span className="text-[12px] font-bold text-zinc-100">{step.name}</span>
                <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-teal-300">answers: {step.question}</span>
                <span className="ml-auto font-mono text-[9px] text-zinc-600">step {idx + 1} / {METHOD_STEPS.length}</span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-zinc-300">{step.plain}</p>
              <div className="mt-2 flex gap-2.5 rounded-md border border-amber-500/20 bg-amber-500/[0.05] p-2.5">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                <p className="text-[10px] leading-relaxed text-zinc-400"><span className="font-semibold text-amber-300">Think of it like: </span>{step.analogy}</p>
              </div>
              <div className="mt-2.5 grid gap-3 lg:grid-cols-[1fr_auto]">
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">What you actually do</div>
                  <ul className="mt-1 space-y-1">
                    {step.actions.map((a, i) => (
                      <li key={i} className="flex gap-1.5 text-[10px] leading-relaxed text-zinc-400">
                        <span className="font-mono text-teal-500/70">{i + 1}.</span> {a}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="lg:w-56">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">Pro technique</div>
                  <p className="mt-1 rounded-md border border-teal-500/20 bg-teal-500/5 p-2 text-[10px] leading-relaxed text-teal-200/90">{step.technique}</p>
                  <Button size="sm" variant="outline"
                    className="mt-2 h-6 w-full gap-1 border-teal-500/40 px-2 text-[10px] font-semibold text-teal-300 hover:bg-teal-500/10 hover:text-teal-200"
                    onClick={() => setView(step.practice.viewId)}>
                    <ExternalLink className="h-3 w-3" /> Practice in {step.practice.label} →
                  </Button>
                </div>
              </div>
            </div>
          )
        })()}
      </Tilt>

      {/* ============ guided practice case ============ */}
      <section className="glow-violet rounded-lg border border-violet-500/25 bg-violet-500/[0.03] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-full bg-violet-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-violet-300 shadow-[inset_0_0_0_1px_rgba(111,232,184,0.25)]">
            <FlaskConical className="h-3.5 w-3.5" /> Guided practice case
          </span>
          <span className="font-mono text-[10px] text-zinc-400">{CASE_ID.toUpperCase()} · {CASE_TITLE}</span>
          <span className="text-[10px] text-zinc-500">you are the on-call analyst — every call is yours, wrong picks cost nothing</span>
          {closed ? (
            <span className="ml-auto flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" /> CASE CLOSED</span>
          ) : (
            <span className="ml-auto font-mono text-[10px] text-zinc-500">{solved}/{CASE_SIM.length} calls made · +{CASE_STAGE_XP} XP each</span>
          )}
        </div>

        {/* stage dots */}
        <div className="mt-3 flex items-center gap-1.5">
          {CASE_SIM.map((s, i) => (
            <button key={s.id} onClick={() => { setStageIdx(i); setWrongPick(null) }} title={s.title}
              className={cn('h-1.5 rounded-full transition-all', i === curIdx ? 'w-8 bg-violet-400' : progress.methodStages[s.id] ? 'w-3 bg-emerald-400/70' : 'w-3 bg-zinc-700 hover:bg-zinc-600')} />
          ))}
          <span className="ml-2 font-mono text-[9px] text-zinc-600">stage {curIdx + 1} of {CASE_SIM.length}</span>
        </div>

        {closed && stageIdx === null ? (
          <div className="mt-3 rounded-md border border-emerald-500/30 bg-emerald-500/[0.06] p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300"><CheckCircle2 className="h-4 w-4" /> Case closed — you ran the full method end-to-end</div>
            <p className="mt-1 text-[10px] leading-relaxed text-zinc-400">
              You validated the alert, pivoted the scope, preserved volatile evidence first, rebuilt the attack chain, mapped it, documented it defensibly and made the response call. That is the same shape as every real investigation — now run it again on the live platform alerts, and drill the habits below.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Button size="sm" variant="outline" className="h-6 gap-1 border-zinc-700 px-2 text-[10px] text-zinc-400 hover:text-zinc-200"
                onClick={() => { setStageIdx(0); setWrongPick(null) }}>
                <RefreshCw className="h-3 w-3" /> Review from stage 1
              </Button>
              <Button size="sm" variant="outline" className="h-6 gap-1 border-violet-500/40 px-2 text-[10px] font-semibold text-violet-300 hover:bg-violet-500/10"
                onClick={() => setView('triage')}>
                <ExternalLink className="h-3 w-3" /> Run it live in Alert Triage →
              </Button>
            </div>
          </div>
        ) : stage ? (
          <div className="mt-3 rounded-md border border-zinc-800 bg-zinc-900/60 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-violet-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-violet-300">{stage.badge}</span>
              <span className="text-[11px] font-bold text-zinc-100">{stage.title}</span>
              {stageSolved ? <span className="ml-auto flex items-center gap-1 text-[9px] font-bold text-emerald-400"><CheckCircle2 className="h-3 w-3" /> SOLVED</span> : null}
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-300">{stage.story}</p>

            {/* the screen you see */}
            <div className="mt-2 rounded-md border border-zinc-800 bg-zinc-950/80 p-2.5 font-mono text-[10px] leading-relaxed text-zinc-400">
              {stage.evidence.map((line, i) => (
                <div key={i} className={cn('whitespace-pre-wrap', line.startsWith('—') ? 'text-zinc-600' : line.startsWith('ALERT') || line.startsWith('ENRICH') || line.startsWith('LIVE') || line.startsWith('CASE') || line.startsWith('MITRE') ? 'text-amber-300/90' : '')}>{line}</div>
              ))}
            </div>

            <div className="mt-2.5 flex items-start gap-1.5 text-[11px] font-semibold text-zinc-200">
              <ShieldQuestion className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" /> {stage.prompt}
            </div>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {stage.choices.map((c, ci) => {
                const showWrong = wrongPick === ci
                return (
                  <button key={ci} disabled={stageSolved}
                    onClick={() => answerStage(stage, ci)}
                    className={cn(
                      'rounded-md border px-2.5 py-1.5 text-left text-[10px] leading-snug transition-colors',
                      stageSolved && c.ok ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-violet-500/50 hover:text-zinc-200',
                      stageSolved && !c.ok && 'opacity-40',
                      showWrong && 'border-red-500/50 bg-red-500/10 text-red-300',
                    )}>
                    {c.text}
                    {stageSolved && c.ok ? <Check className="ml-1.5 inline h-3 w-3" /> : null}
                  </button>
                )
              })}
            </div>

            {wrongPick !== null ? (
              <p className="mt-2 rounded border border-red-500/25 bg-red-500/[0.06] p-2 text-[10px] leading-relaxed text-red-300/90">
                Not that one — {stage.choices[wrongPick].feedback} Try again: wrong picks cost nothing.
              </p>
            ) : null}

            {stageSolved ? (
              <div className="mt-2.5 space-y-2">
                <p className="rounded border border-emerald-500/25 bg-emerald-500/[0.06] p-2 text-[10px] leading-relaxed text-emerald-300/90">
                  {stage.choices.find((c) => c.ok)?.feedback}
                </p>
                <p className="rounded border border-teal-500/20 bg-teal-500/5 p-2 text-[10px] leading-relaxed text-teal-200/90">
                  <span className="font-semibold">What a real analyst adds: </span>{stage.teach}
                </p>
                {curIdx < CASE_SIM.length - 1 ? (
                  <Button size="sm" className="h-7 gap-1 bg-gradient-to-r from-cyan-500 to-violet-500 px-3 text-[10px] font-bold text-zinc-950 hover:from-cyan-400 hover:to-violet-400 shadow-[0_0_14px_rgba(111,232,184,0.3)]"
                    onClick={() => { setStageIdx(curIdx + 1); setWrongPick(null) }}>
                    Next stage: {CASE_SIM[curIdx + 1].badge.toLowerCase()} <ChevronDown className="h-3 w-3 rotate-[-90deg]" />
                  </Button>
                ) : (
                  <Button size="sm" className="h-7 gap-1 bg-emerald-600 px-3 text-[10px] font-bold text-white hover:bg-emerald-500"
                    onClick={() => setStageIdx(null)}>
                    <CheckCircle2 className="h-3 w-3" /> Close the case
                  </Button>
                )}
              </div>
            ) : (
              <p className="mt-2 text-[9px] text-zinc-600">Make the call — wrong picks get an explanation and a retry, correct ones lock in with +{CASE_STAGE_XP} XP.</p>
            )}
          </div>
        ) : null}
      </section>

      {/* ============ how to learn investigation properly ============ */}
      <section className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-full bg-zinc-800 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-300">
            <Dumbbell className="h-3.5 w-3.5" /> How to learn investigation properly
          </span>
          <span className="text-[10px] text-zinc-500">the practice system — same habits guided platforms and real SOC leads drill into juniors</span>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {STUDY_CARDS.map((c, i) => (
            <div key={c.id} className="rounded-md border border-zinc-800/70 bg-zinc-900/60 p-3">
              <div className="flex items-center gap-1.5">
                <ListChecks className="h-3.5 w-3.5 shrink-0 text-teal-400" />
                <span className="text-[11px] font-bold text-zinc-100">{c.title}</span>
              </div>
              <p className="mt-1.5 text-[10px] leading-relaxed text-zinc-400">{c.plain}</p>
              <p className="mt-2 rounded border border-amber-500/20 bg-amber-500/[0.05] p-2 text-[10px] leading-relaxed text-amber-200/90">
                <Microscope className="mr-1 inline h-3 w-3" /><span className="font-semibold">Drill: </span>{c.drill}
              </p>
              <span className="mt-1.5 block font-mono text-[9px] text-zinc-600">habit {i + 1} / {STUDY_CARDS.length}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
