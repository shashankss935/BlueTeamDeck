'use client'

// ============================================================
// CyberRange SOC — Training Lab / Investigation School (v18)
//
// Fresher-first: a Day-0 primer (what is a SOC, what is an alert,
// the attacker recipe, the shared vocabulary, the module map, the
// analyst loop) for readers with ZERO security knowledge, then
// interactive module lessons: pick a module → beginner box (story
// + analogy + safe first look), walk the investigation workflow
// (with live deep-links into the real tool), absorb key concepts,
// complete hands-on missions on the live telemetry, pass the
// knowledge check, avoid the pitfalls. Progress + XP persist in
// localStorage; certification requires every mission checked and
// every quiz answer correct.
// ============================================================

import { useEffect, useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  MODULE_LESSONS, PRIMER_XP, START_HERE, emptyLabProgress, firstMission, labCertifiedCount,
  lessonCertified, lessonMissionsDone, loadLabProgress, primerChecksPassed, primerGraduated,
  saveLabProgress, totalMissionCount, totalQuizCount, trackStepsDone,
} from '@/lib/soc/training/module-lessons'
import { MODULE_TRACKS, totalTrackStepCount } from '@/lib/soc/training/level-tracks'
import type { ModuleLesson, PrimerCard } from '@/lib/soc/training/module-lessons'
import { InvestigationMethod } from '@/components/soc/training/investigation-method'
import { LevelTracks } from '@/components/soc/training/level-tracks'
import {
  Award, BookOpen, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Circle,
  Compass, ExternalLink, Footprints, GraduationCap, Lightbulb, MapPin, MousePointerClick, Sparkles,
  Target, TriangleAlert, Zap,
} from 'lucide-react'

const GROUPS = ['Operations', 'Intelligence', 'Process', 'Networking'] as const
const GROUP_TONE: Record<string, string> = {
  Operations: 'border-cyan-500/40 bg-cyan-500/5 text-cyan-300',
  Intelligence: 'border-violet-500/40 bg-violet-500/5 text-violet-300',
  Process: 'border-fuchsia-500/40 bg-fuchsia-500/5 text-fuchsia-300',
  Networking: 'border-amber-500/40 bg-amber-500/5 text-amber-300',
}

export function ModuleLessons() {
  const setView = useSoc((s) => s.setView)
  const pushNotif = useSoc((s) => s.pushNotif)

  const [progress, setProgress] = useState(emptyLabProgress)
  const [openLesson, setOpenLesson] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)

  // localStorage is only safe after mount (client component behind ready gate);
  // 'soc-lab-progress' keeps this view in sync with the method track below
  useEffect(() => {
    const reload = () => setProgress(loadLabProgress())
    reload()
    window.addEventListener('soc-lab-progress', reload)
    return () => window.removeEventListener('soc-lab-progress', reload)
  }, [])

  function mutate(fn: (p: ReturnType<typeof loadLabProgress>) => ReturnType<typeof loadLabProgress>) {
    // eager read-modify-write: React may run lazy updaters during render, so
    // persistence + the sibling-sync event must never live inside the updater
    const next = fn(loadLabProgress())
    saveLabProgress(next)
    setProgress(next)
    window.dispatchEvent(new Event('soc-lab-progress'))
  }

  function toggleMission(lesson: ModuleLesson, missionId: string, xp: number) {
    const key = `${lesson.id}:${missionId}`
    mutate((p) => {
      if (p.missions[key]) {
        // un-checking is allowed but never refunds XP (like a graded exam)
        return { ...p, missions: { ...p.missions, [key]: false } }
      }
      const missions = { ...p.missions, [key]: true }
      let xpNext = p.xp
      if (firstMission(p, lesson.id, missionId)) xpNext += xp
      return { ...p, missions, xp: xpNext }
    })
    if (!progress.missions[key]) {
      pushNotif('ok', `Lab mission complete: ${missionId.replaceAll('-', ' ')}`, `+${xp} XP — Investigation School · ${lesson.name}.`)
    }
    // certification check after this toggle
    const p2 = loadLabProgress()
    const lesson2 = MODULE_LESSONS.find((l) => l.id === lesson.id)
    if (lesson2 && lessonCertified({ ...p2, missions: { ...p2.missions, [key]: true } }, lesson2) && !p2.certified[lesson.id]) {
      mutate((p) => ({ ...p, certified: { ...p.certified, [lesson.id]: true }, xp: p.xp + 50 }))
      pushNotif('achievement', `Module certified: ${lesson.name}`, 'All missions done and knowledge check passed. +50 XP bonus — this module is now yours.')
    }
  }

  function answerQuiz(lesson: ModuleLesson, qi: number, choice: number) {
    if (progress.quiz[`${lesson.id}:${qi}`]) return // already locked correct
    const q = lesson.quiz[qi]
    if (choice !== q.answer) return // wrong answers stay retryable, no XP
    mutate((p) => ({ ...p, quiz: { ...p.quiz, [`${lesson.id}:${qi}`]: true }, xp: p.xp + 15 }))
    pushNotif('ok', 'Knowledge check passed', `+15 XP — Investigation School · ${lesson.name}.`)
  }

  // ---- Day-0 primer ----
  const [primerIdx, setPrimerIdx] = useState(0)
  const [primerWrong, setPrimerWrong] = useState(false)

  function answerPrimer(card: PrimerCard, choice: number) {
    if (progress.primerQuiz[card.id]) return
    if (choice !== card.check.answer) {
      setPrimerWrong(true)
      return
    }
    setPrimerWrong(false)
    const graduatedBefore = primerGraduated(progress)
    mutate((p) => ({ ...p, primerQuiz: { ...p.primerQuiz, [card.id]: true }, primer: { ...p.primer, [card.id]: true }, xp: p.xp + PRIMER_XP }))
    pushNotif('ok', 'Primer check passed', `+${PRIMER_XP} XP — Day 0 · ${card.title}.`)
    if (!graduatedBefore && START_HERE.every((c) => c.id === card.id || progress.primerQuiz[c.id])) {
      pushNotif('achievement', 'Day 0 complete — you know the basics', 'Every primer check passed. The module lessons and the level ladder are now open to you — start with Command Center.')
    }
  }

  const lesson = useMemo(() => MODULE_LESSONS.find((l) => l.id === openLesson) ?? null, [openLesson])
  const certifiedCount = labCertifiedCount(progress)
  const missionsDone = Object.values(progress.missions).filter(Boolean).length
  const ladderStepsDone = MODULE_TRACKS.reduce((n, t) => n + trackStepsDone(progress, t.id, t.steps.length), 0)

  // ---------------- expanded lesson ----------------
  if (lesson) {
    const done = lessonMissionsDone(progress, lesson)
    const isCert = lessonCertified(progress, lesson)
    const Icon = lesson.icon
    return (
      <div className="space-y-4">
        <button onClick={() => setOpenLesson(null)} className="flex items-center gap-1 text-[11px] font-semibold text-zinc-500 transition-colors hover:text-teal-300">
          <ChevronRight className="h-3.5 w-3.5 rotate-180" /> All modules
        </button>

        {/* lesson header */}
        <div className={cn('rounded-lg border p-4', isCert ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900/40')}>
          <div className="flex flex-wrap items-center gap-2">
            <Icon className="h-5 w-5 text-teal-400" />
            <h2 className="text-lg font-bold text-zinc-100">{lesson.name}</h2>
            <span className={cn('rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider', GROUP_TONE[lesson.group])}>{lesson.group}</span>
            {isCert ? (
              <span className="ml-auto flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> CERTIFIED
              </span>
            ) : (
              <span className="ml-auto font-mono text-[10px] text-zinc-500">{done}/{lesson.missions.length} missions · {lesson.quiz.filter((_, i) => progress.quiz[`${lesson.id}:${i}`]).length}/{lesson.quiz.length} quiz</span>
            )}
          </div>
          <p className="mt-1 text-xs text-zinc-400">{lesson.tagline}</p>
          <div className="mt-3 flex items-start gap-2 rounded-md border border-teal-500/20 bg-teal-500/5 p-2.5">
            <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-400" />
            <p className="text-[11px] leading-relaxed text-zinc-300">{lesson.mission}</p>
          </div>
        </div>

        {/* fresher-first box — assume zero knowledge */}
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/[0.05] p-4">
          <h3 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-300"><Sparkles className="h-3 w-3" /> Brand new to security? Read this first</h3>
          <div className="mt-2 space-y-2.5">
            <div className="flex gap-2.5">
              <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
              <p className="text-[11px] leading-relaxed text-zinc-300"><span className="font-semibold text-sky-300">In plain words: </span>{lesson.beginner.story}</p>
            </div>
            <div className="flex gap-2.5">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <p className="text-[11px] leading-relaxed text-zinc-400"><span className="font-semibold text-amber-300">Think of it like: </span>{lesson.beginner.analogy}</p>
            </div>
            <div className="flex gap-2.5 rounded-md border border-sky-500/20 bg-sky-500/[0.06] p-2.5">
              <MousePointerClick className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
              <p className="text-[11px] leading-relaxed text-zinc-300"><span className="font-semibold text-sky-300">Your safe first look (cannot break anything): </span>{lesson.beginner.firstLook}</p>
            </div>
          </div>
        </div>

        {/* workflow */}
        <section className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
          <h3 className="mb-2.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400"><MapPin className="h-3 w-3 text-teal-400" /> How an investigation flows through {lesson.name}</h3>
          <ol className="space-y-2">
            {lesson.steps.map((s, i) => (
              <li key={i} className="flex gap-2.5 rounded-md border border-zinc-800/70 bg-zinc-900/60 p-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-500/15 font-mono text-[10px] font-bold text-teal-300">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold text-zinc-200">{s.title}</div>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-zinc-400">{s.action}</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-zinc-600"><span className="font-semibold text-zinc-500">Why it matters:</span> {s.detail}</p>
                  {s.linkTo ? (
                    <Button
                      size="sm" variant="outline"
                      className="mt-1.5 h-6 gap-1 border-teal-500/40 px-2 text-[10px] font-semibold text-teal-300 hover:bg-teal-500/10 hover:text-teal-200"
                      onClick={() => setView(s.linkTo!)}
                    >
                      <ExternalLink className="h-3 w-3" /> Open {MODULE_LESSONS.find((m) => m.viewId === s.linkTo)?.name ?? s.linkTo} →
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* concepts */}
          <section className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400"><BookOpen className="h-3 w-3 text-amber-400" /> Vocabulary you need</h3>
            <div className="space-y-1.5">
              {lesson.concepts.map((c) => (
                <details key={c.term} className="group rounded-md border border-zinc-800/70 bg-zinc-900/60 p-2.5">
                  <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[11px] font-semibold text-zinc-200">
                    <ChevronDown className="h-3 w-3 shrink-0 text-zinc-600 transition-transform group-open:rotate-180" />
                    {c.term}
                  </summary>
                  <p className="mt-1.5 pl-4.5 text-[10px] leading-relaxed text-zinc-400">{c.plain}</p>
                  <p className="mt-1 pl-4.5 text-[10px] leading-relaxed text-teal-400/80"><span className="font-semibold">Why you care:</span> {c.why}</p>
                </details>
              ))}
            </div>
          </section>

          {/* missions */}
          <section className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400"><Zap className="h-3 w-3 text-amber-400" /> Hands-on missions — on the live telemetry</h3>
            <div className="space-y-1.5">
              {lesson.missions.map((m) => {
                const key = `${lesson.id}:${m.id}`
                const checked = progress.missions[key] ?? false
                return (
                  <label key={m.id} className={cn('flex cursor-pointer gap-2.5 rounded-md border p-2.5 transition-colors', checked ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-zinc-800/70 bg-zinc-900/60 hover:border-zinc-600')}>
                    <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggleMission(lesson, m.id, m.xp)} readOnly={!loaded} />
                    {checked ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-600" />}
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-[11px] font-semibold', checked ? 'text-emerald-300' : 'text-zinc-200')}>{m.title}</span>
                      <span className="mt-0.5 block text-[10px] leading-relaxed text-zinc-500">{m.howto}</span>
                    </span>
                    <span className={cn('h-fit shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold', checked ? 'bg-emerald-500/15 text-emerald-400' : 'bg-zinc-800 text-zinc-400')}>+{m.xp}</span>
                  </label>
                )
              })}
            </div>
          </section>
        </div>

        {/* knowledge check */}
        <section className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
          <h3 className="mb-2.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400"><GraduationCap className="h-3 w-3 text-fuchsia-400" /> Knowledge check — lock in each answer (+15 XP)</h3>
          <div className="space-y-3">
            {lesson.quiz.map((q, qi) => {
              const solved = progress.quiz[`${lesson.id}:${qi}`] ?? false
              return (
                <div key={qi} className="rounded-md border border-zinc-800/70 bg-zinc-900/60 p-3">
                  <div className="flex items-start gap-2 text-[11px] font-semibold text-zinc-200">
                    <span className="font-mono text-zinc-600">Q{qi + 1}.</span> {q.q}
                  </div>
                  <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {q.options.map((opt, oi) => {
                      const isAnswer = oi === q.answer
                      const chosen = solved
                      return (
                        <button
                          key={oi} disabled={solved}
                          onClick={() => answerQuiz(lesson, qi, oi)}
                          className={cn(
                            'rounded-md border px-2.5 py-1.5 text-left text-[10px] leading-snug transition-colors',
                            chosen && isAnswer ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
                            solved && !isAnswer && 'opacity-50',
                          )}
                        >
                          {String.fromCharCode(65 + oi)}. {opt}
                          {chosen && isAnswer ? <Check className="ml-1.5 inline h-3 w-3" /> : null}
                        </button>
                      )
                    })}
                  </div>
                  {solved ? (
                    <p className="mt-2 rounded bg-emerald-500/5 p-2 text-[10px] leading-relaxed text-emerald-300/90">{q.explain}</p>
                  ) : (
                    <p className="mt-2 text-[9px] text-zinc-600">Pick an answer — wrong picks can be retried, correct ones lock in with the explanation.</p>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        {/* pitfalls + pro tips */}
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-lg border border-red-500/25 bg-red-500/[0.04] p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-red-400"><TriangleAlert className="h-3 w-3" /> Pitfalls that burn new analysts</h3>
            <ul className="space-y-1.5">
              {lesson.pitfalls.map((p, i) => <li key={i} className="flex gap-1.5 text-[10px] leading-relaxed text-zinc-400"><span className="text-red-400">✗</span> {p}</li>)}
            </ul>
          </section>
          <section className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.04] p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400"><Lightbulb className="h-3 w-3" /> Pro tips</h3>
            <ul className="space-y-1.5">
              {lesson.proTips.map((p, i) => <li key={i} className="flex gap-1.5 text-[10px] leading-relaxed text-zinc-400"><span className="text-emerald-400">✓</span> {p}</li>)}
            </ul>
          </section>
        </div>

        {/* related */}
        <section className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
          <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-zinc-400">Where to go next in the school</h3>
          <div className="flex flex-wrap gap-1.5">
            {lesson.related.map((rid) => {
              const rel = MODULE_LESSONS.find((l) => l.id === rid)
              if (!rel) return null
              const relCert = lessonCertified(progress, rel)
              return (
                <button key={rid} onClick={() => setOpenLesson(rel.id)}
                  className={cn('flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors', relCert ? 'border-emerald-500/40 text-emerald-300' : 'border-zinc-700 text-zinc-400 hover:border-teal-500/50 hover:text-teal-300')}>
                  <rel.icon className="h-3 w-3" /> {rel.name}
                  {relCert ? <CheckCircle2 className="h-3 w-3" /> : null}
                </button>
              )
            })}
          </div>
        </section>
      </div>
    )
  }

  // ---------------- module grid ----------------
  const primer = START_HERE[Math.min(primerIdx, START_HERE.length - 1)]
  const primerDone = primerGraduated(progress)
  const primerPassed = primerChecksPassed(progress)
  const primerSolved = progress.primerQuiz[primer.id] ?? false

  return (
    <div className="space-y-4">
      {/* Day-0 primer — zero-knowledge orientation */}
      <div className={cn('rounded-lg border p-4', primerDone ? 'border-emerald-500/30 bg-emerald-500/[0.04]' : 'border-sky-500/30 bg-sky-500/[0.04]')}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider', primerDone ? 'bg-emerald-500/15 text-emerald-300' : 'bg-sky-500/15 text-sky-300')}>
            <Compass className="h-3.5 w-3.5" /> Day 0 · Start here
          </span>
          <span className="text-[10px] text-zinc-500">never touched security? this track assumes zero knowledge</span>
          {primerDone ? (
            <span className="ml-auto flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" /> DAY 0 COMPLETE</span>
          ) : (
            <span className="ml-auto font-mono text-[10px] text-zinc-500">{primerPassed}/{START_HERE.length} checks passed</span>
          )}
        </div>

        {/* progress dots */}
        <div className="mt-3 flex items-center gap-1.5">
          {START_HERE.map((c, i) => (
            <button key={c.id} onClick={() => { setPrimerIdx(i); setPrimerWrong(false) }} title={c.title}
              className={cn('h-1.5 rounded-full transition-all', i === primerIdx ? 'w-8 bg-sky-400' : progress.primerQuiz[c.id] ? 'w-3 bg-emerald-400/70' : 'w-3 bg-zinc-700 hover:bg-zinc-600')} />
          ))}
          <span className="ml-2 font-mono text-[9px] text-zinc-600">step {primerIdx + 1} of {START_HERE.length}</span>
        </div>

        <h4 className="mt-2.5 text-sm font-bold text-zinc-100">{primer.title}</h4>
        <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-300">{primer.plain}</p>
        <div className="mt-2.5 flex gap-2.5 rounded-md border border-amber-500/20 bg-amber-500/[0.05] p-2.5">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <p className="text-[11px] leading-relaxed text-zinc-400"><span className="font-semibold text-amber-300">Everyday analogy: </span>{primer.analogy}</p>
        </div>

        {/* check */}
        <div className="mt-3 rounded-md border border-zinc-800 bg-zinc-900/70 p-3">
          <div className="text-[11px] font-semibold text-zinc-200">Quick check · {primer.check.q}</div>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-3">
            {primer.check.options.map((opt, oi) => {
              const isAnswer = oi === primer.check.answer
              return (
                <button key={oi} disabled={primerSolved} onClick={() => answerPrimer(primer, oi)}
                  className={cn(
                    'rounded-md border px-2.5 py-1.5 text-left text-[10px] leading-snug transition-colors',
                    primerSolved && isAnswer ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
                    primerSolved && !isAnswer && 'opacity-50',
                  )}>
                  {String.fromCharCode(65 + oi)}. {opt}
                  {primerSolved && isAnswer ? <Check className="ml-1.5 inline h-3 w-3" /> : null}
                </button>
              )
            })}
          </div>
          {primerSolved ? (
            <p className="mt-2 text-[10px] leading-relaxed text-emerald-300/90">{primer.check.explain}</p>
          ) : primerWrong ? (
            <p className="mt-2 text-[10px] leading-relaxed text-yellow-400/90">Not quite — re-read the card above and try again. Wrong picks cost nothing here.</p>
          ) : (
            <p className="mt-2 text-[9px] text-zinc-600">+{PRIMER_XP} XP for a correct answer. Wrong answers cost nothing — just try again.</p>
          )}
        </div>

        <div className="mt-2.5 flex items-center justify-between">
          <Button size="sm" variant="outline" className="h-7 gap-1 border-zinc-700 px-2.5 text-[10px] text-zinc-400" disabled={primerIdx === 0}
            onClick={() => { setPrimerIdx((i) => Math.max(0, i - 1)); setPrimerWrong(false) }}>
            <ChevronLeft className="h-3 w-3" /> Previous
          </Button>
          {primerIdx < START_HERE.length - 1 ? (
            <Button size="sm" variant="outline" className="h-7 gap-1 border-sky-500/40 px-2.5 text-[10px] font-semibold text-sky-300 hover:bg-sky-500/10"
              onClick={() => { setPrimerIdx((i) => Math.min(START_HERE.length - 1, i + 1)); setPrimerWrong(false) }}>
              Next step <ChevronRight className="h-3 w-3" />
            </Button>
          ) : (
            <Button size="sm" className="h-7 gap-1 bg-teal-600 px-2.5 text-[10px] font-bold text-white hover:bg-teal-500"
              onClick={() => setOpenLesson('command-center')}>
              <Compass className="h-3 w-3" /> Day 0 done — open Command Center lesson
            </Button>
          )}
        </div>
      </div>

      {/* the investigation method — how a real case works + guided case + study system */}
      <InvestigationMethod />

      {/* the L1 → L2 → L3 level ladder — step-by-step tracks for every module */}
      <LevelTracks onOpenLesson={(lessonId) => { setOpenLesson(lessonId); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />

      {/* overall mastery */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glow-cyan rounded-lg border border-cyan-500/25 bg-cyan-500/5 p-3">
          <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-cyan-300"><Award className="h-3 w-3" /> Modules certified</div>
          <div className="mt-1 text-2xl font-black text-zinc-100">{certifiedCount}<span className="text-sm font-bold text-zinc-600">/{MODULE_LESSONS.length}</span></div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all" style={{ width: `${(certifiedCount / MODULE_LESSONS.length) * 100}%` }} />
          </div>
        </div>
        <div className="rounded-lg border border-teal-500/25 bg-teal-500/5 p-3">
          <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-teal-300"><Footprints className="h-3 w-3" /> Ladder steps done</div>
          <div className="mt-1 text-2xl font-black text-zinc-100">{ladderStepsDone}<span className="text-sm font-bold text-zinc-600">/{totalTrackStepCount()}</span></div>
          <div className="mt-1 text-[9px] text-zinc-600">across the L1 / L2 / L3 tracks above</div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
          <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-zinc-500"><CheckCircle2 className="h-3 w-3" /> Missions completed</div>
          <div className="mt-1 text-2xl font-black text-zinc-100">{missionsDone}<span className="text-sm font-bold text-zinc-600">/{totalMissionCount()}</span></div>
          <div className="mt-1 text-[9px] text-zinc-600">hands-on tasks on the live platform telemetry</div>
        </div>
        <div className="glow-violet rounded-lg border border-violet-500/25 bg-violet-500/5 p-3">
          <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-violet-300"><Zap className="h-3 w-3" /> Lab XP</div>
          <div className="text-neon-gradient mt-1 text-2xl font-black">{progress.xp}</div>
          <div className="mt-1 text-[9px] text-zinc-600">{totalQuizCount()} knowledge-check questions across the school</div>
        </div>
      </div>

      {/* intro strip */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
        <p className="text-[11px] leading-relaxed text-zinc-400">
          {primerDone
            ? 'Day 0 complete — you know what a SOC, an alert and the attacker recipe are. Next: the investigation method above teaches how a real case runs end-to-end, then climb the Level Ladder — L1 walks each module step by step, L2 hands you a real case, L3 makes you run the module — then pick any module for the deep lesson.'
            : 'Brand new? Start with the Day 0 track above — zero knowledge assumed. Then walk the investigation method: seven steps every real case follows, a guided case where you make every call, and the Level Ladder — L1/L2/L3 step-by-step tracks for every module on the platform. After that, any of the fifteen module lessons opens with its own beginner box — and the Networking School takes you from zero networking to wire-level attack hunting.'}
        </p>
      </div>

      {/* groups */}
      {GROUPS.map((g) => (
        <section key={g}>
          <h3 className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            <span className={cn('rounded-full border px-2 py-0.5 text-[9px]', GROUP_TONE[g])}>{g}</span>
            <span className="text-zinc-600">{MODULE_LESSONS.filter((l) => l.group === g).length} modules</span>
          </h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {MODULE_LESSONS.filter((l) => l.group === g).map((l) => {
              const done = lessonMissionsDone(progress, l)
              const cert = lessonCertified(progress, l)
              return (
                <button key={l.id} onClick={() => setOpenLesson(l.id)}
                  className={cn('rounded-lg border p-3 text-left transition-all hover:-translate-y-0.5', cert ? 'border-emerald-500/40 bg-emerald-500/5 shadow-[0_0_18px_rgba(52,211,153,0.08)] hover:border-emerald-400' : 'border-zinc-800 bg-zinc-900/40 hover:border-cyan-500/50 hover:shadow-[0_0_18px_rgba(139,92,246,0.08)]')}>
                  <div className="flex items-center gap-2">
                    <l.icon className={cn('h-4 w-4', cert ? 'text-emerald-400' : 'text-cyan-400')} />
                    <span className="text-[11px] font-bold text-zinc-100">{l.name}</span>
                    {cert ? <CheckCircle2 className="ml-auto h-3.5 w-3.5 text-emerald-400" /> : null}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-zinc-500">{l.tagline}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-800">
                      <div className={cn('h-full rounded-full transition-all', cert ? 'bg-emerald-400' : 'bg-teal-500/70')} style={{ width: `${(done / l.missions.length) * 100}%` }} />
                    </div>
                    <span className="font-mono text-[9px] text-zinc-600">{done}/{l.missions.length}</span>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
