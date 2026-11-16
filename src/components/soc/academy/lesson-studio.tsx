'use client'

// ============================================================
// CyberRange SOC — Academy 6.0 · the Lesson Studio
// The redesigned course page — a focused learning player:
//
//   ┌ player bar (sticky) ── back · contents · position · ▓▓░ · ▀ ▶ · ✓ ┐
//   ├ navigator (left) ┬ lesson canvas (center, 82ch) ┬ on-this-lesson (right)
//   │ course modules   │ chapter timeline with stops  │ scroll-spy rail
//   │ live status      │ editorial reading type       │ click to jump
//   │ certification    │ checkpoint band · complete   │
//
// Full-page reading (v42): THE DEFAULT layout. The lesson canvas widens
// to ~1240px with BOTH rails hidden, so evidence panels and tables
// breathe across the whole page. The course navigator — formerly the
// permanent left sidebar — moved into a slide-over drawer opened from the
// player bar's Contents button (accented, top left). Learners who prefer
// the classic split view restore the left sidebar via the status-strip
// toggle or F. Preference persists in localStorage (soc.academy.focus:
// '0' = sidebar chosen; anything else = full-page).
//
// Fixes over the old TrackReader:
//   • reading progress + scroll position are tracked against the
//     real scroll container (<main>), not the window
//   • section jumps use JS scrollTo — the old #anchor links
//     rewrote location.hash and corrupted the app's #/ routing
//   • complete-and-continue flow with celebration + next lesson
//   • keyboard: ← / → move between lessons
// Data contracts unchanged: lesson ids, quiz APIs, progress
// model, module rewinds, capstone, exam links.
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSoc } from '@/store/soc-client'
import type { AcademyTrack } from '@/lib/soc/academy-types'
import { trackExtras, type TrackExtras } from '@/lib/soc/academy-modules'
import {
  examMetaById, examKeyById, isExamPassedById,
  type ExamId,
} from '@/lib/soc/academy-exam-registry'
import { LESSON_KC_QUESTIONS } from '@/lib/soc/academy-quiz-types'
import { lessonKcKey } from '@/lib/soc/academy-quiz-types'
import { Button } from '@/components/ui/button'
import { Confetti } from '../interaction'
import { CourseNavigator } from './navigator'
import { KnowledgeCheck } from './quiz'
import {
  BaselinePanel, CapstoneCard, EvidencePanel, InterviewPanel,
  KillChainChips, LessonIntro, MistakesPanel, ModuleRewind, ObjectivesPanel,
  PracticePanel, ReferencesPanel, SummaryPanel, TakeawayBlock, TipsPanel, WorkedPanel,
} from './panels'
import { Markdown } from './markdown'
import { KC_PASS, pathStatus } from './bits'
import {
  ArrowLeft, ArrowRight, Award, BookOpen, CheckCircle2, ChevronLeft,
  Clock, Compass, Download, FileSignature, Flag, ListChecks, Lock, Maximize2,
  PanelLeft, Route, X,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// offline course book (generated from the same curriculum source)
const COURSE_BOOK = {
  file: 'CyberRange-SOC-Academy-Complete-Coursework.pdf',
}

/** one chapter stop on the lesson timeline */
interface StudioSection {
  id: string
  label: string
  kind: 'intro' | 'objectives' | 'concepts' | 'baseline' | 'evidence' | 'worked'
    | 'mistakes' | 'practice' | 'interview' | 'extras' | 'summary' | 'checkpoint'
}

export function LessonStudio({ track, onBack, onOpenExam, initialLessonId, backLabel }: {
  track: AcademyTrack
  onBack: () => void
  onOpenExam: (id: ExamId) => void
  initialLessonId?: string
  backLabel?: string
}) {
  const { act, progress } = useSoc()
  const extras = trackExtras(track.code)
  const [lessonIdx, setLessonIdx] = useState(() => {
    const i = initialLessonId ? track.lessons.findIndex((l) => l.id === initialLessonId) : -1
    return i >= 0 ? i : 0
  })
  // course navigator lives in a slide-over drawer: always on small
  // screens, and on lg+ in the default full-page layout (the embedded
  // sidebar only exists in the opt-in split view).
  const [drawerOpen, setDrawerOpen] = useState(false)
  // v42: full-page reading is the DEFAULT — hide both rails, widen the
  // canvas. Only an explicit opt-out ('0') restores the split view, so a
  // learner who prefers the sidebar keeps it across lessons/sessions.
  // LessonStudio mounts client-side only (it appears after a click inside
  // the app shell — never during SSR), so reading localStorage in the lazy
  // initializer is hydration-safe.
  const [focusMode, setFocusMode] = useState(() => {
    if (typeof window === 'undefined') return true
    try { return window.localStorage.getItem('soc.academy.focus') !== '0' } catch { return true }
  })
  const [activeSection, setActiveSection] = useState(0)
  const [readPct, setReadPct] = useState(0)
  const [confetti, setConfetti] = useState<number | null>(null)
  const [justCompleted, setJustCompleted] = useState(false)

  const articleRef = useRef<HTMLDivElement>(null)
  const lesson = track.lessons[lessonIdx]
  const done = progress?.lessonsDone ?? []
  const scores = progress?.quizScores ?? {}
  const status = pathStatus(track, extras, done, scores)
  const isDone = done.includes(lesson.id)
  const kcPassed = (scores[lessonKcKey(lesson.id)] ?? 0) >= KC_PASS

  const toggleFocus = () => {
    setFocusMode((v) => {
      const next = !v
      try { window.localStorage.setItem('soc.academy.focus', next ? '1' : '0') } catch { /* ignore */ }
      return next
    })
  }

  // module bookkeeping — computed inline; React Compiler memoizes it, and a
  // manual useMemo here was rejected by its preserve-memoization check
  let modInfo: { mod: TrackExtras['modules'][number]; idx: number } | null = null
  if (extras) {
    for (let idx = 0; idx < extras.modules.length; idx++) {
      if (extras.modules[idx].lessonIds.includes(lesson.id)) {
        modInfo = { mod: extras.modules[idx], idx }
        break
      }
    }
  }
  const isModuleEnd = !!modInfo && modInfo.mod.lessonIds[modInfo.mod.lessonIds.length - 1] === lesson.id
  const isTrackEnd = lessonIdx === track.lessons.length - 1
  const exam = track.examId ? examMetaById(track.examId) : undefined
  const certified = exam ? isExamPassedById(exam.id, scores[examKeyById(exam.id)]) : false
  const prevLesson = lessonIdx > 0 ? track.lessons[lessonIdx - 1] : undefined
  const nextLesson = lessonIdx < track.lessons.length - 1 ? track.lessons[lessonIdx + 1] : undefined

  // ---- the chapter stops this lesson actually has ----
  const sections: StudioSection[] = useMemo(() => {
    const s: StudioSection[] = []
    if (lesson.intro) s.push({ id: 'sec-intro', label: 'Why this lesson exists', kind: 'intro' })
    s.push({ id: 'sec-objectives', label: 'Objectives', kind: 'objectives' })
    if (lesson.sections.length) s.push({ id: 'sec-concepts', label: 'Core concepts', kind: 'concepts' })
    if (lesson.baseline?.length) s.push({ id: 'sec-baseline', label: 'Normal vs suspicious', kind: 'baseline' })
    if (lesson.evidence?.length) s.push({ id: 'sec-evidence', label: 'Evidence artifacts', kind: 'evidence' })
    if (lesson.worked) s.push({ id: 'sec-worked', label: 'Worked investigation', kind: 'worked' })
    if (lesson.mistakes?.length) s.push({ id: 'sec-mistakes', label: 'Common mistakes', kind: 'mistakes' })
    if (lesson.practice) s.push({ id: 'sec-practice', label: 'Practice', kind: 'practice' })
    if (lesson.interview?.length) s.push({ id: 'sec-interview', label: 'Interview prep', kind: 'interview' })
    if (lesson.tips.length || lesson.refs?.length || lesson.takeaway || lesson.killChain?.length) {
      s.push({ id: 'sec-extras', label: 'Tips & references', kind: 'extras' })
    }
    if (lesson.summary) s.push({ id: 'sec-summary', label: 'Summary', kind: 'summary' })
    s.push({ id: 'sec-checkpoint', label: 'Checkpoint', kind: 'checkpoint' })
    return s
  }, [lesson])

  // ---- scroll plumbing (the container is <main>, not the window) ----
  const getMain = () => articleRef.current?.closest('main') as HTMLElement | null

  // plain function (not useCallback): it closes over getMain, which the
  // compiler could not reconcile with an empty manual deps array — React
  // Compiler memoizes it automatically instead
  const jump = (i: number) => {
    setLessonIdx(i)
    setDrawerOpen(false)
    setJustCompleted(false)
    setReadPct(0)
    setActiveSection(0)
    requestAnimationFrame(() => getMain()?.scrollTo({ top: 0, behavior: 'smooth' }))
  }

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  // scroll handler: reading progress + scroll-spy
  useEffect(() => {
    const main = getMain()
    if (!main) return
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const art = articleRef.current
        if (!art) return
        const artRect = art.getBoundingClientRect()
        const mainRect = main.getBoundingClientRect()
        const scrollable = artRect.height - mainRect.height
        const passed = Math.max(0, mainRect.top - artRect.top)
        setReadPct(scrollable > 0 ? Math.min(100, (passed / scrollable) * 100) : 100)
        // scroll-spy: last section whose top is above the 30% line
        let active = 0
        sections.forEach((s, i) => {
          const el = document.getElementById(s.id)
          if (el && el.getBoundingClientRect().top - mainRect.top < mainRect.height * 0.3) active = i
        })
        setActiveSection(active)
      })
    }
    onScroll()
    main.addEventListener('scroll', onScroll, { passive: true })
    return () => { main.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [lessonIdx, sections])

  // ---- keyboard navigation: ← / → between lessons ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      if (e.key === 'ArrowLeft' && lessonIdx > 0) jump(lessonIdx - 1)
      else if (e.key === 'ArrowRight' && lessonIdx < track.lessons.length - 1) jump(lessonIdx + 1)
      else if (e.key === 'f' || e.key === 'F') toggleFocus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lessonIdx, track.lessons.length, jump, toggleFocus])

  // navigator drawer: Escape closes it and the scroll container locks
  // while it is open, so the page behind never drifts
  useEffect(() => {
    if (!drawerOpen) return
    const main = getMain()
    const prevOverflow = main?.style.overflow ?? ''
    if (main) main.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawerOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => {
      if (main) main.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [drawerOpen])

  const completeLesson = async () => {
    const res = await act({ type: 'lesson-complete', lessonId: lesson.id })
    if (!res?.ok) return // server gate rejected — the bell explains what is missing
    setJustCompleted(true)
    setConfetti(Date.now())
  }

  const navigator = (
    <CourseNavigator
      track={track} extras={extras} lessonIdx={lessonIdx} done={done} scores={scores}
      onJump={jump} onOpenExam={onOpenExam}
    />
  )

  return (
    <div className="relative">
      <Confetti fire={confetti} />

      {/* ============ sticky player bar ============ */}
      <div className="glass sticky top-0 z-30 -mx-3 -mt-3 mb-4 px-3 pb-2.5 pt-3 sm:-mx-4 sm:-mt-4 sm:px-4 sm:pt-4 lg:-mx-5 lg:-mt-5 lg:px-5 lg:pt-5">
        <div className="rounded-xl border border-zinc-800/80 shadow-lg shadow-black/5">
          <div className="flex items-center gap-2 px-2.5 py-2 sm:gap-3 sm:px-3">
            <button
              onClick={onBack}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-zinc-600 hover:text-zinc-100"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{backLabel ?? 'All courses'}</span>
            </button>

            {/* course contents — the navigator's new home. Always visible
                below lg, and on lg+ whenever the embedded sidebar is hidden
                (i.e. in the default full-page layout). Accented because in
                those cases it IS the course map. */}
            <button
              onClick={() => setDrawerOpen(true)}
              aria-label="Open course contents"
              title="Course contents"
              className={cn(
                'flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 text-[11px] font-semibold text-cyan-300 transition-colors hover:border-cyan-400 hover:text-cyan-200',
                'lg:hidden',
                focusMode
                  ? 'lg:flex'
                  : 'lg:border-zinc-800 lg:bg-zinc-900/70 lg:text-zinc-400 lg:hover:border-zinc-600 lg:hover:text-zinc-100',
              )}
            >
              <Compass className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Contents</span>
            </button>

            {/* position */}
            <div className="hidden min-w-0 items-center gap-2 md:flex">
              <span className="rounded-md border border-zinc-700 bg-zinc-800/80 px-1.5 py-px font-mono text-[10px] font-bold text-cyan-300">{track.code}</span>
              <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                <span className="font-bold text-zinc-200">{String(lessonIdx + 1).padStart(2, '0')}</span>/{track.lessons.length}
              </span>
            </div>

            {/* section dots (md+) */}
            <div className="hidden items-center gap-1 lg:flex">
              {sections.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => scrollToSection(s.id)}
                  title={s.label}
                  aria-label={`Jump to ${s.label}`}
                  className={cn(
                    'h-1.5 rounded-full transition-all duration-300',
                    i === activeSection
                      ? 'w-6 bg-cyan-400'
                      : i < activeSection
                        ? 'w-1.5 bg-cyan-500/50 hover:bg-cyan-400/70'
                        : 'w-1.5 bg-zinc-700 hover:bg-zinc-500',
                  )}
                />
              ))}
            </div>

            <div className="flex-1" />

            {/* reading progress + label */}
            <div className="hidden w-28 items-center gap-2 sm:flex xl:w-40">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-800">
                <div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-cyan-400 transition-[width] duration-150" style={{ width: `${readPct}%` }} />
              </div>
              <span className="font-mono text-[9.5px] tabular-nums text-zinc-500">{Math.round(readPct)}%</span>
            </div>

            {/* prev / next */}
            <div className="flex shrink-0 items-center gap-1">
              <button
                onClick={() => jump(lessonIdx - 1)} disabled={lessonIdx === 0}
                title={prevLesson ? `Previous: ${prevLesson.title}` : 'First lesson'}
                aria-label="Previous lesson (←)"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/70 text-zinc-400 transition-colors hover:border-zinc-600 hover:text-zinc-100 disabled:opacity-30 disabled:hover:border-zinc-800 disabled:hover:text-zinc-400"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => jump(lessonIdx + 1)} disabled={isTrackEnd}
                title={nextLesson ? `Next: ${nextLesson.title}` : 'Last lesson'}
                aria-label="Next lesson (→)"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/70 text-zinc-400 transition-colors hover:border-zinc-600 hover:text-zinc-100 disabled:opacity-30 disabled:hover:border-zinc-800 disabled:hover:text-zinc-400"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* complete CTA */}
            {isDone ? (
              <span className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-teal-500/30 bg-teal-500/10 px-2.5 text-[11px] font-bold text-teal-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Completed</span>
              </span>
            ) : (
              <Button
                size="sm"
                className="h-8 shrink-0 bg-cyan-500 px-3 text-[11px] font-bold text-zinc-950 hover:bg-cyan-400"
                onClick={() => void completeLesson()}
                disabled={!kcPassed}
                title={kcPassed ? 'Mark this lesson complete' : `Pass the knowledge check (${KC_PASS}/${LESSON_KC_QUESTIONS}) to complete`}
              >
                <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                <span className="hidden sm:inline">{kcPassed ? 'Complete' : 'Checkpoint first'}</span>
                <Lock className="h-3 w-3 opacity-70 sm:ml-1" />
              </Button>
            )}
          </div>
          {/* mobile reading progress */}
          <div className="h-0.5 w-full overflow-hidden rounded-b-xl bg-zinc-800/60 sm:hidden">
            <div className="h-full bg-cyan-400 transition-[width] duration-150" style={{ width: `${readPct}%` }} />
          </div>
        </div>
      </div>

      {/* ============ status strip ============ */}
      <div className="mb-4 flex flex-wrap items-center gap-2 text-[10px]">
        {status.complete ? (
          <span className="flex items-center gap-1 rounded-md bg-teal-500/15 px-2 py-1 font-bold uppercase tracking-wider text-teal-300"><Route className="h-3 w-3" /> path complete</span>
        ) : null}
        {certified ? (
          <span className="flex items-center gap-1 rounded-md bg-teal-500/15 px-2 py-1 font-bold uppercase tracking-wider text-teal-300"><Award className="h-3 w-3" /> certified</span>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          {/* layout toggle (desktop) — full-page reading is the default;
              this restores the classic left sidebar (or re-enters full-page) */}
          <button
            onClick={toggleFocus}
            aria-pressed={focusMode}
            title={focusMode ? 'Show the course sidebar (F)' : 'Full-page reading (F) — hide the side rails and widen the canvas'}
            className="hidden items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 font-semibold text-zinc-500 transition-colors hover:border-cyan-500/40 hover:text-cyan-300 lg:flex"
          >
            {focusMode ? <PanelLeft className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
            {focusMode ? 'Show sidebar' : 'Full-page'}
            <span className="rounded border border-zinc-700/70 bg-zinc-800/70 px-1 py-px font-mono text-[8.5px] font-bold text-zinc-500">F</span>
          </button>
          <a
            href={`/courses/${COURSE_BOOK.file}`}
            download={COURSE_BOOK.file}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 font-semibold text-zinc-500 transition-colors hover:border-cyan-500/40 hover:text-cyan-300"
          >
            <Download className="h-3 w-3" /> Course book PDF
          </a>
        </div>
      </div>

      <div
        className={cn(
          'grid items-start gap-5',
          focusMode
            ? 'grid-cols-1'
            : 'lg:grid-cols-[290px_minmax(0,1fr)] 2xl:grid-cols-[290px_minmax(0,1fr)_212px]',
        )}
      >
        {/* ============ left: course navigator (desktop, regular mode) ============ */}
        {!focusMode ? (
          <aside className="hidden lg:sticky lg:top-[84px] lg:block">
            {navigator}
          </aside>
        ) : null}

        {/* ============ center: the lesson canvas ============ */}
        <div className="min-w-0">
          {/* lesson hero */}
          <header className={cn('relative overflow-hidden rounded-2xl border p-5 sm:p-7',
            isDone ? 'border-teal-500/25 bg-gradient-to-br from-teal-500/[0.07] via-zinc-900/40 to-zinc-900/20' : 'border-zinc-800 bg-gradient-to-br from-cyan-500/[0.07] via-zinc-900/40 to-zinc-900/20')}>
            <span aria-hidden className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-cyan-400/60 via-cyan-400/15 to-transparent" />
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-500">
              <span className="font-mono font-bold text-cyan-300/90">{track.code}</span>
              <span aria-hidden>·</span>
              {modInfo ? (
                <>
                  <span className="max-w-[46ch] truncate">Module {modInfo.idx + 1} — {modInfo.mod.title}</span>
                  <span aria-hidden>·</span>
                </>
              ) : null}
              <span>Lesson {lessonIdx + 1} of {track.lessons.length}</span>
              {isDone ? (
                <span className="ml-1 flex items-center gap-1 rounded bg-teal-500/15 px-1.5 py-px font-bold text-teal-300"><CheckCircle2 className="h-3 w-3" /> completed</span>
              ) : null}
            </div>
            <h1 className="mt-2 text-[22px] font-bold leading-tight tracking-tight text-zinc-100 sm:text-[27px]">{lesson.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-zinc-500">
              <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> {lesson.mins} min read</span>
              <span className="flex items-center gap-1.5"><ListChecks className="h-3.5 w-3.5" /> {LESSON_KC_QUESTIONS}-question checkpoint</span>
              <span className={cn('flex items-center gap-1.5 rounded px-1.5 py-px font-semibold',
                kcPassed ? 'bg-teal-500/15 text-teal-300' : 'bg-zinc-800/70 text-zinc-500')}>
                <CheckCircle2 className="h-3 w-3" /> {kcPassed ? 'checkpoint passed' : 'checkpoint not passed yet'}
              </span>
              <span className="hidden items-center gap-1.5 text-zinc-600 sm:flex"><BookOpen className="h-3.5 w-3.5" /> use ← / → to change lessons</span>
              <span className="hidden items-center gap-1.5 text-zinc-600 lg:flex">
                {focusMode ? <PanelLeft className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                {focusMode ? 'press F to show the course sidebar' : 'press F for full-page reading'}
              </span>
            </div>
          </header>

          {/* the article: chapter timeline */}
          <article ref={articleRef} className="mt-6 pb-2">
            <div className={cn('mx-auto w-full space-y-10', focusMode ? 'max-w-[1240px]' : 'max-w-[840px]')}>
              {sections.map((sec, si) => (
                <section
                  key={sec.id}
                  id={sec.id}
                  className="relative scroll-mt-24 pl-9 sm:pl-12"
                >
                  {/* timeline rail + stop */}
                  <span aria-hidden className={cn(
                    'absolute left-[13px] top-7 bottom-[-2.5rem] w-px sm:left-[17px]',
                    si === sections.length - 1 ? 'bottom-0' : '',
                    si <= activeSection ? 'bg-cyan-500/40' : 'bg-zinc-800',
                  )} />
                  <span
                    aria-hidden
                    className={cn(
                      'absolute left-0 top-[13px] flex h-7 w-7 items-center justify-center rounded-full border-2 font-mono text-[10px] font-bold transition-all duration-300 sm:h-8 sm:w-8 sm:text-[11px]',
                      si === activeSection
                        ? 'scale-110 border-cyan-400 bg-cyan-500/15 text-cyan-300 shadow-[0_0_0_4px_rgba(99,102,241,0.12)]'
                        : si < activeSection
                          ? 'border-cyan-500/50 bg-zinc-900 text-cyan-400'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-500',
                    )}
                  >
                    {si < activeSection ? <CheckCircle2 className="h-3.5 w-3.5" /> : si + 1}
                  </span>

                  {/* section body */}
                  <div className="min-w-0">
                    {sec.kind === 'intro' && lesson.intro ? (
                      <LessonIntro intro={lesson.intro} prereqs={lesson.prereqs} track={track} onJump={jump} />
                    ) : null}

                    {sec.kind === 'objectives' ? (
                      <ObjectivesPanel objectives={lesson.objectives} />
                    ) : null}

                    {sec.kind === 'concepts' ? (
                      <div>
                        <SectionLabel icon={<BookOpen className="h-4 w-4" />} label="Core concepts" sub={`${lesson.sections.length} part${lesson.sections.length > 1 ? 's' : ''}`} />
                        <div className="mt-4 space-y-7">
                          {lesson.sections.map((s, csi) => (
                            <div key={csi} className="rounded-2xl border border-zinc-800/80 bg-zinc-900/30 p-4 sm:p-5">
                              <h4 className="flex items-baseline gap-2.5 text-[15.5px] font-bold text-zinc-100">
                                <span className="font-mono text-[10.5px] font-bold text-cyan-500/80">{String(csi + 1).padStart(2, '0')}</span>
                                {s.h}
                              </h4>
                              <div className="mt-2.5">
                                <Markdown text={s.md} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {sec.kind === 'baseline' && lesson.baseline?.length ? <BaselinePanel baseline={lesson.baseline} /> : null}
                    {sec.kind === 'evidence' && lesson.evidence?.length ? <EvidencePanel evidence={lesson.evidence} /> : null}
                    {sec.kind === 'worked' && lesson.worked ? <WorkedPanel worked={lesson.worked} /> : null}
                    {sec.kind === 'mistakes' && lesson.mistakes?.length ? <MistakesPanel mistakes={lesson.mistakes} /> : null}
                    {sec.kind === 'practice' && lesson.practice ? <PracticePanel practice={lesson.practice} /> : null}
                    {sec.kind === 'interview' && lesson.interview?.length ? <InterviewPanel interview={lesson.interview} tier={track.tier} /> : null}

                    {sec.kind === 'extras' ? (
                      <div className="space-y-8">
                        {lesson.tips.length ? <TipsPanel tips={lesson.tips} /> : null}
                        {lesson.refs?.length ? <ReferencesPanel refs={lesson.refs} /> : null}
                        {lesson.takeaway ? <TakeawayBlock takeaway={lesson.takeaway} /> : null}
                        {lesson.killChain?.length ? <KillChainChips stages={lesson.killChain} /> : null}
                      </div>
                    ) : null}

                    {sec.kind === 'summary' && lesson.summary ? (
                      <SummaryPanel
                        summary={lesson.summary}
                        done={isDone}
                        nextLesson={nextLesson ? { title: nextLesson.title, onJump: () => jump(lessonIdx + 1) } : undefined}
                      />
                    ) : null}

                    {sec.kind === 'checkpoint' ? (
                      <div>
                        {/* checkpoint band */}
                        <div className="overflow-hidden rounded-2xl border border-cyan-500/30">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/20 bg-gradient-to-r from-cyan-500/15 via-cyan-500/5 to-transparent px-4 py-3 sm:px-5">
                            <div className="flex items-center gap-2.5">
                              <Flag className="h-4 w-4 text-cyan-300" />
                              <span className="text-[13px] font-bold uppercase tracking-[0.12em] text-cyan-200">Lesson checkpoint</span>
                            </div>
                            <span className="font-mono text-[10px] text-zinc-500">pass {KC_PASS}/{LESSON_KC_QUESTIONS} · graded on the server · +XP</span>
                          </div>
                          <div className="bg-zinc-900/40 p-3 sm:p-5">
                            <KnowledgeCheck kind="lesson" id={lesson.id} />
                          </div>
                        </div>

                        {/* module rewind at the end of every module */}
                        {isModuleEnd && modInfo ? (
                          <div className="mt-5">
                            <ModuleRewind track={track} mod={modInfo.mod} modIdx={modInfo.idx} count={extras!.modules.length} />
                          </div>
                        ) : null}

                        {/* capstone + certification at the end of the track */}
                        {isTrackEnd && extras ? (
                          <div className="mt-5 space-y-4">
                            <CapstoneCard capstone={extras.capstone} onOpenExam={onOpenExam} />
                            {status.complete ? (
                              <div className="flex items-center gap-2 rounded-2xl border border-teal-500/30 bg-teal-500/5 p-4 text-[12.5px] leading-relaxed text-teal-300">
                                <Route className="h-4 w-4 shrink-0" />
                                {exam
                                  ? `Learning path complete — every lesson read, every knowledge check and rewind quiz passed. Finish the ${exam.difficulty} certification exam to be fully certified at this tier.`
                                  : 'Learning path complete — every lesson read, every knowledge check and rewind quiz passed. Finish the final certification exam to be fully certified.'}
                              </div>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </section>
              ))}
            </div>
          </article>

          {/* ============ complete & continue footer ============ */}
          <div className={cn('mx-auto mt-8 w-full', focusMode ? 'max-w-[1240px]' : 'max-w-[840px]')}>
            {isDone ? (
              <div className="relative overflow-hidden rounded-2xl border border-teal-500/30 bg-gradient-to-r from-teal-500/10 via-teal-500/5 to-transparent p-5">
                {justCompleted ? (
                  <div className="absolute right-4 top-3 rounded-full bg-teal-500/15 px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-teal-300">
                    Checkpoint verified
                  </div>
                ) : null}
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-teal-500/40 bg-teal-500/15">
                    <CheckCircle2 className="h-5 w-5 text-teal-300" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold text-zinc-100">Lesson complete{justCompleted ? ' — nicely done' : ''}</div>
                    <div className="text-[11.5px] text-zinc-500">
                      {kcPassed ? 'Checkpoint passed — the next lesson is waiting.' : 'Marked read. Run the checkpoint above to lock the knowledge in.'}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-zinc-100">{kcPassed ? 'Checkpoint passed — claim the lesson' : 'Finished reading? Prove it.'}</div>
                  <div className="text-[11.5px] text-zinc-500">
                    {kcPassed
                      ? 'Your knowledge-check score is banked. Mark the lesson complete to log it on your career record.'
                      : `Take the knowledge check above — score ${KC_PASS}/${LESSON_KC_QUESTIONS} or better and the lesson completes for real. XP comes from the check, not the click.`}
                  </div>
                </div>
                <Button
                  className="h-10 bg-cyan-500 px-5 text-[12.5px] font-bold text-zinc-950 hover:bg-cyan-400"
                  onClick={() => void completeLesson()}
                  disabled={!kcPassed}
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" /> {kcPassed ? 'Mark complete' : 'Checkpoint required'}
                </Button>
              </div>
            )}

            {/* prev / next cards */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {prevLesson ? (
                <button
                  onClick={() => jump(lessonIdx - 1)}
                  className="group flex items-center gap-3.5 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 text-left transition-all hover:border-zinc-600 hover:bg-zinc-900/70"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0 text-zinc-600 transition-colors group-hover:text-zinc-300" />
                  <div className="min-w-0">
                    <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-600">Previous · {String(lessonIdx).padStart(2, '0')}</div>
                    <div className="truncate text-[13px] font-semibold text-zinc-300 group-hover:text-zinc-100">{prevLesson.title}</div>
                  </div>
                </button>
              ) : <div className="hidden sm:block" />}

              {nextLesson ? (
                <button
                  onClick={() => jump(lessonIdx + 1)}
                  className="group flex items-center justify-end gap-3.5 rounded-2xl border border-cyan-500/25 bg-cyan-500/[0.04] p-4 text-right transition-all hover:border-cyan-500/50 hover:bg-cyan-500/[0.08]"
                >
                  <div className="min-w-0">
                    <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-cyan-400/80">Up next · {String(lessonIdx + 2).padStart(2, '0')}</div>
                    <div className="truncate text-[13px] font-semibold text-zinc-200 group-hover:text-cyan-200">{nextLesson.title}</div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-zinc-600 transition-colors group-hover:text-cyan-300" />
                </button>
              ) : exam ? (
                <Button className="h-auto justify-end bg-cyan-500 p-4 text-[12.5px] font-bold text-zinc-950 hover:bg-cyan-400" onClick={() => onOpenExam(exam.id)}>
                  <span className="flex items-center gap-2">
                    <FileSignature className="h-4 w-4" /> Take the {track.code} certification exam
                  </span>
                </Button>
              ) : (
                <Button variant="outline" className="h-auto justify-end border-zinc-700 bg-zinc-900 p-4 text-[12.5px] hover:text-zinc-100" onClick={onBack}>
                  <span className="flex items-center gap-2">
                    Path complete <CheckCircle2 className="h-4 w-4 text-teal-400" />
                  </span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* ============ right: on-this-lesson scroll-spy rail (regular mode) ============ */}
        {!focusMode ? (
          <aside className="hidden 2xl:block">
          <div className="sticky top-[84px] rounded-2xl border border-zinc-800 bg-zinc-900/40 p-3">
            <div className="px-1 pb-2 text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-600">On this lesson</div>
            <nav aria-label="Lesson sections" className="space-y-0.5">
              {sections.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => scrollToSection(s.id)}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] transition-colors',
                    i === activeSection
                      ? 'bg-cyan-500/10 font-semibold text-cyan-200'
                      : i < activeSection
                        ? 'text-zinc-500 hover:bg-zinc-800/50'
                        : 'text-zinc-600 hover:bg-zinc-800/50 hover:text-zinc-300',
                  )}
                >
                  <span className={cn(
                    'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border font-mono text-[8px] font-bold',
                    i === activeSection
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                      : i < activeSection
                        ? 'border-cyan-500/40 text-cyan-400'
                        : 'border-zinc-700 text-zinc-600',
                  )}>
                    {i < activeSection ? '✓' : i + 1}
                  </span>
                  <span className="truncate">{s.label}</span>
                </button>
              ))}
            </nav>
            <div className="mt-3 border-t border-zinc-800/70 px-1 pt-2.5">
              <div className="flex justify-between text-[9px] font-bold uppercase tracking-wider text-zinc-600">
                <span>reading</span>
                <span className="font-mono text-zinc-500">{Math.round(readPct)}%</span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-zinc-800">
                <div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-cyan-400 transition-[width] duration-150" style={{ width: `${readPct}%` }} />
              </div>
            </div>
          </div>
        </aside>
        ) : null}
      </div>

      {/* ============ course navigator drawer (small screens + full-page mode) ============
          Rendered through a portal on <body>: the view container keeps an
          identity-matrix transform after its animate-fade-up entrance, and a
          non-none transform makes it the containing block for position:fixed
          — anchoring the drawer to the (very tall) content column instead of
          the viewport. document.body has no such ancestor, so the overlay
          truly pins to the screen at any scroll offset. */}
      {drawerOpen ? createPortal(
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Course contents">
          <button
            aria-label="Close course contents"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-zinc-950/70 backdrop-blur-[2px] animate-in fade-in duration-200"
          />
          <div className="absolute inset-y-0 left-0 flex w-[348px] max-w-[88vw] flex-col border-r border-zinc-800 bg-zinc-950 p-2.5 shadow-2xl shadow-black/50 animate-in slide-in-from-left fade-in duration-200">
            <div className="flex shrink-0 items-center justify-between px-1.5 pb-1 pt-1">
              <span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500">
                <Compass className="h-3.5 w-3.5 text-cyan-400" /> course contents
              </span>
              <button
                onClick={() => setDrawerOpen(false)}
                aria-label="Close"
                className="rounded p-1 text-zinc-500 transition-colors hover:bg-zinc-900 hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 [&>div]:max-h-full">{navigator}</div>
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  )
}

/** small label used above the concept cards */
function SectionLabel({ icon, label, sub }: { icon: React.ReactNode; label: string; sub?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">{icon}</span>
      <div>
        <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">The technical core</div>
        <h3 className="text-[16.5px] font-bold leading-snug text-zinc-100">
          {label}{sub ? <span className="ml-2 font-mono text-[10px] font-normal text-zinc-600">{sub}</span> : null}
        </h3>
      </div>
    </div>
  )
}
