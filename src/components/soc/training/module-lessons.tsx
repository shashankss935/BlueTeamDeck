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
import type { ModuleTrack } from '@/lib/soc/training/level-tracks'
import type { ModuleLesson, PrimerCard } from '@/lib/soc/training/module-lessons'
import { CASE_SIM, caseClosed, caseStagesSolved } from '@/lib/soc/training/investigation-method'
import { InvestigationMethod } from '@/components/soc/training/investigation-method'
import { LevelTracks } from '@/components/soc/training/level-tracks'
import {
  Award, BookOpen, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Circle,
  Compass, ExternalLink, Footprints, GraduationCap, Lightbulb, MapPin, MousePointerClick, Play, Sparkles,
  Target, TriangleAlert, Zap,
} from 'lucide-react'

const GROUPS = ['Operations', 'Intelligence', 'Process', 'Networking'] as const
const GROUP_TONE: Record<string, string> = {
  Operations: 'border-cyan-500/40 bg-cyan-500/5 text-cyan-300',
  Intelligence: 'border-violet-500/40 bg-violet-500/5 text-violet-300',
  Process: 'border-fuchsia-500/40 bg-fuchsia-500/5 text-fuchsia-300',
  Networking: 'border-amber-500/40 bg-amber-500/5 text-amber-300',
}

export function ModuleLessons({ onGoLab, onGoCases, attempts = 0 }: { onGoLab?: () => void; onGoCases?: () => void; attempts?: number }) {
  const setView = useSoc((s) => s.setView)
  const pushNotif = useSoc((s) => s.pushNotif)

  const [progress, setProgress] = useState(emptyLabProgress)
  const [openLesson, setOpenLesson] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  // one-click hand-off from the "Do this next" card → LevelTracks opens this track
  const [autoTrack, setAutoTrack] = useState<string | null>(null)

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

  // ---------------- training path roadmap ----------------
  // The answer to "where do I start?": five numbered stations, and ONE next
  // action computed from real progress. First match wins:
  //   ① Day-0 primer → ② guided case → ③ L1 ladder → ④ module lesson
  //   → ③ L2 ladder → ③ L3 ladder → ⑤ Scenario Lab
  const primerDone = primerGraduated(progress)
  const primerPassed = primerChecksPassed(progress)
  const caseSolved = caseStagesSolved(progress)
  const caseDone = caseClosed(progress)
  const ladderTotal = totalTrackStepCount()

  function firstOpenTrack(level: 'L1' | 'L2' | 'L3'): ModuleTrack | undefined {
    return MODULE_TRACKS.filter((t) => t.level === level)
      .find((t) => trackStepsDone(progress, t.id, t.steps.length) < t.steps.length)
  }
  const openL1 = firstOpenTrack('L1')
  const openL2 = firstOpenTrack('L2')
  const openL3 = firstOpenTrack('L3')
  const nextLesson = MODULE_LESSONS.find((l) => !lessonCertified(progress, l))
  const primerFirstOpen = Math.max(0, START_HERE.findIndex((c) => !progress.primerQuiz[c.id]))

  type NextAction =
    | { kind: 'primer' }
    | { kind: 'method' }
    | { kind: 'track'; track: ModuleTrack }
    | { kind: 'lesson'; lesson: ModuleLesson }
    | { kind: 'lab' }
  const next: NextAction =
    !primerDone ? { kind: 'primer' }
    : !caseDone ? { kind: 'method' }
    : openL1 ? { kind: 'track', track: openL1 }
    : nextLesson ? { kind: 'lesson', lesson: nextLesson }
    : openL2 ? { kind: 'track', track: openL2 }
    : openL3 ? { kind: 'track', track: openL3 }
    : { kind: 'lab' }
  const nextStation = next.kind === 'primer' ? 1 : next.kind === 'method' ? 2 : next.kind === 'track' ? 3 : next.kind === 'lesson' ? 4 : 5

  function scrollToSec(id: string) {
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }
  function jumpPrimer() { setOpenLesson(null); setPrimerIdx(primerFirstOpen); setPrimerWrong(false); scrollToSec('lab-sec-primer') }
  function jumpMethod() { setOpenLesson(null); scrollToSec('lab-sec-method') }
  function jumpLadder() { setOpenLesson(null); scrollToSec('lab-sec-ladder') }
  function jumpModules() { setOpenLesson(null); scrollToSec('lab-sec-modules') }

  // next-action copy (if/else keeps TS narrowing simple)
  let nextTitle = ''
  let nextWhy = ''
  let nextCta = ''
  let nextGo: () => void = () => {}
  if (next.kind === 'primer') {
    const c = START_HERE[primerFirstOpen]
    nextTitle = `Day 0 basics — check ${primerFirstOpen + 1} of ${START_HERE.length}: “${c.title}”`
    nextWhy = 'Six quick cards that explain a SOC, an alert and the attacker recipe in plain words — everything else builds on them.'
    nextCta = 'Continue Day 0'
    nextGo = jumpPrimer
  } else if (next.kind === 'method') {
    nextTitle = `The investigation method — guided case, call ${caseSolved + 1} of ${CASE_SIM.length}`
    nextWhy = 'The 7-step workflow every real case follows. The guided case puts you on shift: you make every call, wrong picks are free.'
    nextCta = 'Open the method'
    nextGo = jumpMethod
  } else if (next.kind === 'track') {
    const t = next.track
    const si = Math.max(0, t.steps.findIndex((_, i) => !progress.tracks[`${t.id}:${i}`]))
    nextTitle = `${t.name} · ${t.level} — step ${si + 1} of ${t.steps.length}: “${t.steps[si].title}”`
    nextWhy = t.level === 'L1'
      ? 'The guided ladder: one step at a time, nothing assumed — do this → see that → done when.'
      : t.level === 'L2'
        ? 'A real case at investigator level — the order is given, the judgment is yours.'
        : 'Run the module like the tier that owns it — independent, adversarial, program-level.'
    nextCta = 'Open this track'
    nextGo = () => { setOpenLesson(null); setAutoTrack(t.id); scrollToSec('lab-sec-ladder') }
  } else if (next.kind === 'lesson') {
    const l = next.lesson
    const mDone = lessonMissionsDone(progress, l)
    nextTitle = `Deepen it — the ${l.name} module lesson`
    nextWhy = `Missions ${mDone}/${l.missions.length} done — hands-on tasks on the live telemetry plus the knowledge check.`
    nextCta = 'Open the lesson'
    nextGo = () => { setOpenLesson(l.id); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  } else {
    nextTitle = attempts ? 'You know the craft — run your next graded scenario' : 'Prove it — run your first graded scenario'
    nextWhy = 'The Scenario Lab grades real decisions on live telemetry; every run feeds your readiness and recommendations.'
    nextCta = 'Open Scenario Lab'
    nextGo = () => onGoLab?.()
  }

  const stations: Array<{ n: number; title: string; sub: string; done: number; total: number | null; go: () => void }> = [
    { n: 1, title: 'Day 0 · the basics', sub: `${START_HERE.length} quick checks — zero knowledge assumed`, done: primerPassed, total: START_HERE.length, go: jumpPrimer },
    { n: 2, title: 'Investigation method', sub: '7 steps + a guided case you decide', done: caseSolved, total: CASE_SIM.length, go: jumpMethod },
    { n: 3, title: 'The level ladder', sub: 'L1 guided → L2 real case → L3 own it', done: ladderStepsDone, total: ladderTotal, go: jumpLadder },
    { n: 4, title: 'Module deep-dives', sub: 'missions + knowledge checks', done: certifiedCount, total: MODULE_LESSONS.length, go: jumpModules },
    { n: 5, title: 'Case Room', sub: 'solo checkride: query → evidence → verdict', done: 0, total: null, go: () => onGoCases?.() },
    { n: 6, title: 'Scenario Lab', sub: 'graded runs on live telemetry', done: attempts, total: null, go: () => onGoLab?.() },
  ]

  // ---------------- module grid ----------------
  const primer = START_HERE[Math.min(primerIdx, START_HERE.length - 1)]
  const primerSolved = progress.primerQuiz[primer.id] ?? false

  return (
    <div className="space-y-4">
      {/* ============ YOUR TRAINING PATH — the syllabus ============ */}
      <div className="rounded-lg border border-cyan-500/25 bg-gradient-to-br from-cyan-500/[0.06] via-transparent to-violet-500/[0.06] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Compass className="h-4 w-4 text-cyan-300" />
          <h2 className="text-sm font-black tracking-tight text-zinc-100">Your training path</h2>
          <span className="rounded-full border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-cyan-300">start here</span>
          <span className="ml-auto text-[10px] text-zinc-500">five stations, in order — jump anywhere, the green card always knows your next move</span>
        </div>

        {/* DO THIS NEXT — the single recommended action */}
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-emerald-500/40 bg-emerald-500/[0.07] p-3 shadow-sm">
          <span className="flex items-center gap-1.5 rounded bg-emerald-500/15 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-emerald-300">
            <Play className="h-3 w-3" /> Do this next
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-bold text-zinc-100" title={nextTitle}>{nextTitle}</div>
            <div className="mt-0.5 line-clamp-1 text-[10px] text-zinc-500" title={nextWhy}>{nextWhy}</div>
          </div>
          <Button
            size="sm"
            className="press h-8 shrink-0 bg-cyan-500 px-4 text-[11px] font-bold text-zinc-950 hover:bg-cyan-400"
            onClick={() => nextGo()}
          >
            {nextCta} <ChevronRight className="ml-1 h-3.5 w-3.5" />
          </Button>
        </div>

        {/* the five stations */}
        <div className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {stations.map((st) => {
            const finished = st.total != null && st.done >= st.total
            const pct = st.total ? Math.min(100, Math.round((st.done / st.total) * 100)) : null
            return (
              <button key={st.n} onClick={st.go}
                className={cn('press rounded-lg border p-2.5 text-left transition-all',
                  st.n === nextStation ? 'border-emerald-500/50 bg-emerald-500/[0.06] shadow-sm'
                    : finished ? 'border-emerald-500/25 bg-emerald-500/[0.03] hover:border-emerald-400/60'
                    : 'border-zinc-800 bg-zinc-900/50 hover:border-cyan-500/50')}>
                <div className="flex items-center gap-1.5">
                  <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-black', finished || st.n === nextStation ? 'bg-emerald-500/20 text-emerald-300' : 'bg-zinc-800 text-zinc-400')}>
                    {finished ? <Check className="h-3 w-3" /> : st.n}
                  </span>
                  <span className="truncate text-[10.5px] font-bold text-zinc-200">{st.title}</span>
                </div>
                {st.n === nextStation ? (
                  <div className="mt-1 flex items-center gap-1 text-[8px] font-black uppercase tracking-wider text-emerald-300">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    </span>
                    you are here
                  </div>
                ) : (
                  <div className="mt-1 line-clamp-1 text-[9px] text-zinc-500" title={st.sub}>{st.sub}</div>
                )}
                {pct != null ? (
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-800">
                      <div className={cn('h-full rounded-full transition-all', finished ? 'bg-emerald-400' : 'bg-gradient-to-r from-cyan-400 to-violet-500')} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="font-mono text-[8px] text-zinc-600">{finished ? 'done' : `${st.done}/${st.total}`}</span>
                  </div>
                ) : (
                  <div className="mt-1.5 font-mono text-[8px] text-zinc-600">{attempts ? `${attempts} graded run${attempts === 1 ? '' : 's'}` : 'no runs yet'}</div>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* ① Day-0 primer — zero-knowledge orientation */}
      <div id="lab-sec-primer" className={cn('scroll-mt-3 rounded-lg border p-4', primerDone ? 'border-emerald-500/30 bg-emerald-500/[0.04]' : 'border-sky-500/30 bg-sky-500/[0.04]')}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider', primerDone ? 'bg-emerald-500/15 text-emerald-300' : 'bg-sky-500/15 text-sky-300')}>
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-sky-400/20 font-mono text-[9px] font-black text-sky-200">1</span>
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

      {/* ② the investigation method — how a real case works + guided case + study system */}
      <section id="lab-sec-method" className="scroll-mt-3 space-y-4">
        <InvestigationMethod />
      </section>

      {/* ③ the L1 → L2 → L3 level ladder — step-by-step tracks for every module */}
      <section id="lab-sec-ladder" className="scroll-mt-3 space-y-4">
        <LevelTracks
          onOpenLesson={(lessonId) => { setOpenLesson(lessonId); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
          autoOpenTrack={autoTrack}
          onAutoOpenConsumed={() => setAutoTrack(null)}
        />
      </section>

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

      {/* ④ module deep-dives — the lesson library */}
      <div id="lab-sec-modules" className="scroll-mt-3 rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-400/15 font-mono text-[10px] font-black text-cyan-300" title="Station 4 of your training path">4</span>
          <h3 className="text-[11px] font-bold text-zinc-100">Module deep-dives — pick any module for the full lesson</h3>
          <span className="ml-auto font-mono text-[10px] text-zinc-500">{certifiedCount}/{MODULE_LESSONS.length} certified</span>
        </div>
        <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
          Every lesson opens with a beginner box, walks the module workflow, then hands you missions on the live telemetry and a knowledge check. The Networking School takes you from zero networking to wire-level attack hunting.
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
                  className={cn('rounded-lg border p-3 text-left transition-all hover:-translate-y-0.5', cert ? 'border-emerald-500/40 bg-emerald-500/5 shadow-sm hover:border-emerald-400' : 'border-zinc-800 bg-zinc-900/40 hover:border-cyan-500/50 hover:shadow-sm')}>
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
