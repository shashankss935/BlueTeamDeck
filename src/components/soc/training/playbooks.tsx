'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — Training Lab / Investigation Playbooks (v107)
//
// THE PLAYBOOK LIBRARY UI — deep step-by-step walkthroughs for
// every major investigation type, at a selectable level:
//   · the L1 / L2 / L3 selector — the SAME investigation taught
//     at triage depth, incident depth, or hunt&tune depth
//   · 11 playbook cards (phishing, malware, scripting, ransomware,
//     identity, brute force, escalation, persistence, lateral,
//     network, C2, exfil, cloud, insider) with per-level progress
//   · the walkthrough: the alert, then numbered steps — each with
//     the concrete moves, why it matters, and the pitfalls —
//     checked off for XP, completing a level track awards a bonus
//   · "Practice this alert in the Training Lab" deep-links the
//     REAL scenario engine with a pinned template key at the
//     selected level — the guide ends in hands-on practice.
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { launchTrainingScenario } from '@/lib/soc/training/launch-client'
import { loadLabProgress, saveLabProgress, emptyLabProgress } from '@/lib/soc/training/module-lessons'
import type { LabProgress } from '@/lib/soc/training/module-lessons'
import { LEVELS } from '@/lib/soc/training/types'
import type { AnalystLevel } from '@/lib/soc/training/types'
import {
  PLAYBOOKS, PB_STEP_XP, PB_LEVEL_BONUS, pbStepDuration,
  pbStepKey, pbStepsDone, pbLevelComplete, pbResumeIdx, pbLibraryDone, pbLibraryTotal,
} from '@/lib/soc/training/playbooks'
import type { Playbook } from '@/lib/soc/training/playbooks'
import {
  AlertTriangle, ArrowUpCircle, Bug, Check, CheckCircle2, ChevronDown, ChevronLeft,
  ChevronRight, Circle, Cloud, Crosshair, ExternalLink, FlaskConical, FlaskConicalOff,
  KeyRound, Lock, Mail, MoveHorizontal, Network, Pause, Play, Radio, ScrollText,
  ShieldAlert, Terminal, UploadCloud, UserX, Wrench,
} from 'lucide-react'

/* per-category icon for the playbook cards */
const PB_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  phishing: Mail,
  malware: Bug,
  scripting: Terminal,
  ransomware: Lock,
  'auth-anomalies': KeyRound,
  bruteforce: Wrench,
  'priv-esc': ArrowUpCircle,
  persistence: ShieldAlert,
  lateral: MoveHorizontal,
  'dns-network': Network,
  c2: Radio,
  exfil: UploadCloud,
  cloud: Cloud,
  insider: UserX,
}

/* the practice launch shape per level — mode/difficulty follow depth */
const LEVEL_LAUNCH: Record<AnalystLevel, { mode: 'guided' | 'independent' | 'hunt'; difficulty: 'standard' | 'intermediate' | 'advanced' }> = {
  L1: { mode: 'guided', difficulty: 'standard' },
  L2: { mode: 'independent', difficulty: 'intermediate' },
  L3: { mode: 'hunt', difficulty: 'advanced' },
}

const LEVEL_ACCENT: Record<AnalystLevel, string> = {
  L1: 'border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-btn-deep dark:text-sd-cobalt-text',
  L2: 'border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-dim dark:text-sd-cobalt-fixed-text',
  L3: 'border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft',
}

export function InvestigationPlaybooks() {
  const setView = useSoc((s) => s.setView)
  const setTrainingPreset = useSoc((s) => s.setTrainingPreset)
  const pushNotif = useSoc((s) => s.pushNotif)

  const [progress, setProgress] = useState<LabProgress>(emptyLabProgress)
  const [level, setLevel] = useState<AnalystLevel>('L1')
  const [openPb, setOpenPb] = useState<Playbook | null>(null)
  const [openStep, setOpenStep] = useState<string | null>(null)
  /* v108 auto-teach — the animated guide: steps advance themselves on a
     per-step pace bar, content reveals staggered, any manual interaction
     pauses the run (animation teaching, not a video). */
  const [autoTeach, setAutoTeach] = useState(false)
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const done = progress.playbooks ?? {}

  // open a walkthrough directly at its resume step (event-driven — no effect)
  function openPlaybook(pb: Playbook | null, lvl: AnalystLevel = level) {
    setOpenPb(pb)
    setAutoTeach(false)
    if (!pb) { setOpenStep(null); return }
    setOpenStep(pb.levels[lvl].steps[pbResumeIdx(pb, lvl, done)]?.id ?? null)
  }

  // switching level re-anchors the walkthrough at that level's resume step
  function switchLevel(lvl: AnalystLevel) {
    setLevel(lvl)
    setAutoTeach(false)
    if (openPb) setOpenStep(openPb.levels[lvl].steps[pbResumeIdx(openPb, lvl, done)]?.id ?? null)
    else setOpenStep(null)
  }

  useEffect(() => {
    const reload = () => setProgress(loadLabProgress())
    reload()
    window.addEventListener('soc-lab-progress', reload)
    return () => window.removeEventListener('soc-lab-progress', reload)
  }, [])

  function mutate(fn: (p: LabProgress) => LabProgress) {
    // eager read-modify-write (same pattern as the method case wizard)
    const next = fn(loadLabProgress())
    saveLabProgress(next)
    setProgress(next)
    window.dispatchEvent(new Event('soc-lab-progress'))
  }

  const libDone = pbLibraryDone(level, done)
  const libTotal = pbLibraryTotal(level)

  function markStep(pb: Playbook, lvl: AnalystLevel, stepId: string) {
    const key = pbStepKey(pb.id, lvl, stepId)
    if (done[key]) return
    const willComplete = pb.levels[lvl].steps.every((s) => s.id === stepId || done[pbStepKey(pb.id, lvl, s.id)])
    mutate((p) => ({
      ...p,
      playbooks: { ...p.playbooks, [key]: true },
      xp: p.xp + PB_STEP_XP + (willComplete ? PB_LEVEL_BONUS : 0),
    }))
    pushNotif('ok', `Playbook step done — ${pb.title}`, `+${PB_STEP_XP} XP · ${pb.title} at ${lvl}.`)
    if (willComplete) {
      pushNotif('achievement', `${pb.title} — ${lvl} track complete`, `Every step of the ${lvl} playbook done. +${PB_LEVEL_BONUS} XP bonus — now run it live in the Training Lab.`)
    }
  }

  function practice(pb: Playbook) {
    const launch = LEVEL_LAUNCH[level]
    openPlaybook(null)
    void launchTrainingScenario(
      {
        level, mode: launch.mode, categories: [pb.id],
        difficulty: launch.difficulty, length: 'standard', skills: [],
        templateKey: pb.templateKeys[0], autoStart: true,
      },
      { setTrainingPreset, setView, pushNotif, label: pb.title },
    )
  }

  const stepCounts = useMemo(() => {
    const m: Record<string, { done: number; total: number }> = {}
    for (const pb of PLAYBOOKS) m[pb.id] = { done: pbStepsDone(pb, level, done), total: pb.levels[level].steps.length }
    return m
  }, [level, done])

  /* ---- v108 auto-teach engine ---- */
  const track = openPb ? openPb.levels[level] : null
  const curIdx = track && openStep ? track.steps.findIndex((s) => s.id === openStep) : -1
  const curStep = track && curIdx >= 0 ? track.steps[curIdx] : null
  const curDur = curStep ? pbStepDuration(curStep) : 0

  // the pace timer — advance to the next step when the bar fills
  useEffect(() => {
    if (!autoTeach || !track || curIdx < 0) return
    autoTimer.current = setTimeout(() => {
      const next = track.steps[curIdx + 1]
      if (next) {
        setOpenStep(next.id)
        document.getElementById('pb-steps')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      } else {
        setAutoTeach(false) // run complete — teaching stops, practice starts
        pushNotif('achievement', 'Auto-teach run complete', `${openPb?.title} · ${level} track walked end to end. Now practice it live in the Training Lab.`)
      }
    }, pbStepDuration(track.steps[curIdx]))
    return () => { if (autoTimer.current) clearTimeout(autoTimer.current) }
  }, [autoTeach, openStep, track, level, openPb?.id, pushNotif])

  function stepBy(delta: number) {
    if (!track || curIdx < 0) return
    const next = track.steps[curIdx + delta]
    if (next) setOpenStep(next.id)
  }

  return (
    <section className="glow-cyan rounded-lg border border-sd-mint/25 bg-sd-mint/[0.03] p-4">
      {/* ============ header + the level selector ============ */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 rounded-full bg-sd-mint/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-sd-mint-text shadow-[inset_0_0_0_1px_rgba(20,184,166,0.25)]">
          <FlaskConical className="h-3.5 w-3.5" /> Investigation playbooks
        </span>
        <span className="text-[10px] text-sd-sec-mid">every investigation type, step by step — pick your level, the same work taught at your depth</span>
        <span className="ml-auto font-mono text-[10px] text-sd-sec-mid">{libDone}/{libTotal} steps done at {level}</span>
      </div>

      {/* level choice — the L1/L2/L3 selector */}
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {LEVELS.map((spec) => {
          const active = level === spec.id
          return (
            <button key={spec.id} onClick={() => switchLevel(spec.id)}
              className={cn(
                'rounded-lg border p-2.5 text-left transition-all',
                active ? cn(LEVEL_ACCENT[spec.id], 'shadow-[0_0_0_1px_rgba(255,255,255,0.06)]') : 'border-sd-line bg-sd-surface/50 text-sd-sec hover:border-sd-sec-dim',
              )}>
              <div className="flex items-center gap-2">
                <span className={cn('grid h-6 w-8 place-items-center rounded font-mono text-[11px] font-black', active ? 'bg-current/15' : 'bg-sd-line')}>{spec.id}</span>
                <div className="min-w-0">
                  <div className={cn('text-[11px] font-bold', active ? 'text-sd-ink' : 'text-sd-sec-strong')}>{spec.title.split('—')[0].trim()}</div>
                  <div className="truncate text-[9px] text-sd-sec-mid">{spec.role}</div>
                </div>
                {active ? <CheckCircle2 className="ml-auto h-3.5 w-3.5" /> : null}
              </div>
            </button>
          )
        })}
      </div>

      {/* ============ walkthrough (open playbook) ============ */}
      {openPb ? (() => {
        const pb = openPb
        const track = pb.levels[level]
        const stepsDone = pbStepsDone(pb, level, done)
        const complete = pbLevelComplete(pb, level, done)
        const resumeIdx = pbResumeIdx(pb, level, done)
        return (
          <div className="mt-3 rounded-lg border border-sd-mint/30 bg-sd-base/60 p-3">
            {/* walkthrough header */}
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => openPlaybook(null)} className="flex items-center gap-1 rounded border border-sd-line-soft px-2 py-0.5 text-[10px] font-bold text-sd-sec hover:text-sd-ink-2">← Library</button>
              <span className={cn('bevel-tag px-1.5 py-0.5 font-mono text-[9px] font-bold', LEVEL_ACCENT[level])}>{level}</span>
              <span className="text-[12px] font-bold text-sd-ink">{pb.title}</span>
              <span className="text-[10px] text-sd-sec-mid">{track.angle}</span>
              <span className="ml-auto font-mono text-[10px] text-sd-sec-mid">{stepsDone}/{track.steps.length} steps{complete ? ' · complete' : ` · resume at ${resumeIdx + 1}`}</span>
            </div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-sd-sec"><span className="font-semibold text-sd-mint-text">When you finish this track: </span>{track.outcome}</p>

            {/* v108 auto-teach transport — play / pause the animated guide */}
            <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md border border-sd-cobalt/25 bg-sd-cobalt/[0.05] px-2.5 py-1.5">
              <Button size="sm"
                className={cn('h-7 gap-1.5 px-3 text-[10px] font-bold', autoTeach ? 'bg-sd-sevhigh-btn text-sd-base hover:bg-sd-sevhigh' : 'bg-sd-cobalt text-sd-base hover:bg-sd-cobalt')}
                onClick={() => setAutoTeach((v) => !v)}
                title={autoTeach ? 'Pause the auto-teach run' : 'Play: steps advance themselves with the pace bar — any manual click pauses'}>
                {autoTeach ? <><Pause className="h-3 w-3 fill-current" /> Teaching…</> : <><Play className="h-3 w-3 fill-current" /> Auto-teach me</>}
              </Button>
              <div className="flex items-center gap-1">
                <button onClick={() => { setAutoTeach(false); stepBy(-1) }} disabled={curIdx <= 0}
                  className="press grid h-6 w-6 place-items-center rounded border border-sd-line-soft bg-sd-surface text-sd-sec hover:text-sd-ink-2 disabled:opacity-30"><ChevronLeft className="h-3 w-3" /></button>
                <button onClick={() => { setAutoTeach(false); stepBy(1) }} disabled={curIdx < 0 || curIdx >= track.steps.length - 1}
                  className="press grid h-6 w-6 place-items-center rounded border border-sd-line-soft bg-sd-surface text-sd-sec hover:text-sd-ink-2 disabled:opacity-30"><ChevronRight className="h-3 w-3" /></button>
              </div>
              {/* the pace bar — fills over the current step's reading time */}
              <div className="h-1.5 min-w-[80px] flex-1 overflow-hidden rounded-full bg-sd-line">
                {autoTeach && curStep ? (
                  <div key={`pace-${openStep}`} className="pace-fill h-full rounded-full bg-sd-cobalt" style={{ animationDuration: `${curDur}ms` }} />
                ) : <div className="h-full w-0 rounded-full bg-sd-line-soft" />}
              </div>
              <span className="shrink-0 font-mono text-[9px] tabular-nums text-sd-sec-mid">
                {autoTeach ? `step ${curIdx + 1}/${track.steps.length} · ${(curDur / 1000).toFixed(1)}s` : 'paused'}
              </span>
            </div>

            {/* the alert — lines reveal staggered like a live console */}
            <div className="mt-2 rounded-md border border-sd-line bg-sd-base/80 p-2.5 font-mono text-[10px] leading-relaxed text-sd-sec">
              {pb.alert.map((line, i) => (
                <div key={i} className={cn('animate-fade-up whitespace-pre-wrap', line.startsWith('ALERT') ? 'text-sd-sevhigh/90' : '')} style={{ animationDelay: `${i * 110}ms` }}>{line}</div>
              ))}
            </div>

            {/* steps */}
            <div id="pb-steps" className="mt-2.5 space-y-1.5">
              {track.steps.map((step, i) => {
                const stepDone = !!done[pbStepKey(pb.id, level, step.id)]
                const open = openStep === step.id
                const teaching = autoTeach && open
                return (
                  <div key={step.id} className={cn('rounded-md border transition-all',
                    stepDone ? 'border-sd-mint/30 bg-sd-mint/[0.04]' : 'border-sd-line bg-sd-surface/50',
                    teaching && 'border-sd-cobalt-deep/50 shadow-[0_0_12px_rgba(34,211,238,0.12)]')}>
                    <button onClick={() => { setAutoTeach(false); setOpenStep(open ? null : step.id) }}
                      className="flex w-full flex-wrap items-center gap-2 px-2.5 py-2 text-left">
                      <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[9px] font-bold', stepDone ? 'bg-sd-mint text-sd-base' : 'bg-sd-line text-sd-sec')}>
                        {stepDone ? <Check className="h-3 w-3" /> : i + 1}
                      </span>
                      <span className={cn('text-[11px] font-bold', stepDone ? 'text-sd-mint-text' : 'text-sd-ink')}>{step.name}</span>
                      <span className="rounded bg-sd-line px-1.5 py-0.5 text-[9px] font-semibold text-sd-ink">answers: {step.question}</span>
                      {teaching ? <span className="flex items-center gap-1 rounded bg-sd-cobalt/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-text"><Play className="h-2.5 w-2.5 fill-current" /> teaching</span> : null}
                      <ChevronDown className={cn('ml-auto h-3.5 w-3.5 shrink-0 text-sd-sec-dim transition-transform', open && 'rotate-180')} />
                    </button>
                    {open ? (
                      <div key={`body-${step.id}`} className="stagger-children border-t border-sd-line/70 px-2.5 pb-2.5 pt-2">
                        <p className="text-[11px] leading-relaxed text-sd-sec-strong">{step.detail}</p>
                        <div className="mt-2">
                          <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">What you actually do</div>
                          <ul className="mt-1 space-y-1">
                            {step.actions.map((a, ai) => (
                              <li key={ai} className="flex gap-1.5 text-[10px] leading-relaxed text-sd-sec">
                                <span className="font-mono text-sd-mint">{ai + 1}.</span> {a}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <p className="mt-2 rounded border border-sd-mint/20 bg-sd-mint/5 p-2 text-[10px] leading-relaxed text-sd-mint-text/90">
                          <span className="font-semibold">Why it matters: </span>{step.teach}
                        </p>
                        {step.pitfalls.length ? (
                          <div className="mt-2 rounded border border-sd-sevcrit-btn-soft/20 bg-sd-sevcrit-btn-soft/[0.05] p-2">
                            <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-sd-sevcrit"><AlertTriangle className="h-3 w-3" /> Pitfalls</div>
                            <ul className="mt-1 space-y-0.5">
                              {step.pitfalls.map((pf, pi) => (
                                <li key={pi} className="text-[10px] leading-relaxed text-sd-sevcrit-soft/80">· {pf}</li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          {stepDone ? (
                            <span className="flex items-center gap-1 text-[10px] font-bold text-sd-mint"><CheckCircle2 className="h-3.5 w-3.5" /> step done</span>
                          ) : (
                            <Button size="sm" className="h-6 gap-1 bg-sd-mint px-2.5 text-[10px] font-bold text-white hover:bg-sd-mint"
                              onClick={() => { setAutoTeach(false); markStep(pb, level, step.id) }}>
                              <Check className="h-3 w-3" /> Mark done +{PB_STEP_XP} XP
                            </Button>
                          )}
                          {i === resumeIdx && !complete ? <span className="text-[9px] text-sd-mint">← your next step</span> : null}
                        </div>
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>

            {/* reference: indicators + verdicts */}
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              <div className="rounded-md border border-sd-line bg-sd-surface/50 p-2.5">
                <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">Extract on every case</div>
                <ul className="mt-1 space-y-0.5">
                  {pb.indicators.map((ind, i) => <li key={i} className="text-[10px] leading-snug text-sd-sec">· {ind}</li>)}
                </ul>
              </div>
              <div className="rounded-md border border-sd-line bg-sd-surface/50 p-2.5">
                <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">TP / FP decision factors</div>
                <ul className="mt-1 space-y-0.5">
                  {pb.verdicts.map((v, i) => <li key={i} className="text-[10px] leading-snug text-sd-sec">· {v}</li>)}
                </ul>
              </div>
            </div>

            {/* practice CTA + complete banner */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-sd-cobalt/30 bg-sd-cobalt/[0.05] p-2.5">
              <p className="max-w-[70ch] text-[10px] leading-relaxed text-sd-sec">
                Reading is step zero — now run this exact alert type live. The Training Lab launches a real {pb.title.split(' & ')[0].toLowerCase()} scenario pinned to this playbook, at <span className="font-semibold text-sd-cobalt-text">{level}</span> depth.
              </p>
              <Button size="sm" className="h-7 gap-1.5 shrink-0 bg-sd-cobalt px-3 text-[10px] font-bold text-sd-base hover:bg-sd-cobalt" onClick={() => practice(pb)}>
                <Play className="h-3 w-3 fill-current" /> Practice in the Training Lab →
              </Button>
            </div>
            {complete ? (
              <div className="mt-2 flex items-center gap-1.5 rounded-md border border-sd-mint/30 bg-sd-mint/[0.06] p-2.5 text-[10px] font-bold text-sd-mint-text">
                <CheckCircle2 className="h-4 w-4" /> {level} track complete — switch levels above to learn the same investigation at the next depth.
              </div>
            ) : null}
          </div>
        )
      })() : (
        /* ============ the playbook library grid ============ */
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {PLAYBOOKS.map((pb) => {
            const Icon = PB_ICONS[pb.id] ?? ScrollText
            const cnt = stepCounts[pb.id]
            const pct = cnt.total ? Math.round((cnt.done / cnt.total) * 100) : 0
            const complete = pbLevelComplete(pb, level, done)
            return (
              <button key={pb.id} onClick={() => openPlaybook(pb)}
                className="g-well card-hover press rounded-md border p-2.5 text-left transition-colors">
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-sd-mint/30 bg-sd-mint/10 text-sd-mint-text"><Icon className="h-3.5 w-3.5" /></span>
                  <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-sd-ink">{pb.title}</span>
                  {complete ? <CheckCircle2 className="h-4 w-4 shrink-0 text-sd-mint" /> : null}
                </div>
                <p className="mt-1.5 line-clamp-2 text-[10px] leading-snug text-sd-sec-mid">{pb.blurb}</p>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sd-line">
                    <div className="h-full rounded-full bg-sd-mint transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="font-mono text-[9px] tabular-nums text-sd-sec-mid">{cnt.done}/{cnt.total}</span>
                </div>
                <div className="mt-1 flex items-center justify-between font-mono text-[9px] text-sd-sec-dim">
                  <span>{pb.templateKeys.length} lab scenarios</span>
                  <span className="flex items-center gap-1 text-sd-mint">open walkthrough <Circle className="h-1.5 w-1.5 fill-current" /></span>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* ============ library footer — how the levels relate ============ */}
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-sd-line/80 bg-sd-base/40 px-3 py-2">
        <FlaskConicalOff className="h-3.5 w-3.5 shrink-0 text-sd-sec-mid" />
        <p className="text-[10px] leading-snug text-sd-sec-mid">
          <span className="font-semibold text-sd-sec-strong">Learn them in order: </span>
          L1 triage (validate, enrich, classify) → L2 investigate (correlate, timeline, scope, contain) → L3 hunt &amp; tune (hypothesis, queries, detection engineering). The same {PLAYBOOKS.length} investigation types, {PLAYBOOKS.reduce((n, p) => n + Object.values(p.levels).reduce((m, t) => m + t.steps.length, 0), 0)} steps in total — finish a level track, then practice the type live in the lab.
        </p>
        <Button size="sm" variant="outline" className="ml-auto h-6 shrink-0 gap-1 border-sd-mint/40 px-2 text-[10px] font-semibold text-sd-mint-text hover:bg-sd-mint/10"
          onClick={() => setView('training')}>
          <ExternalLink className="h-3 w-3" /> Open the Training Lab
        </Button>
      </div>
    </section>
  )
}
