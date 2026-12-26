'use client'

// ============================================================
// BlueTeamDeck SOC — Academy 6.0 · the Lesson Studio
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
import { ACADEMY_KEYBINDS } from '@/lib/soc/shared/shortcuts'
import type { AcademyTrack } from '@/lib/soc/academy-types'
import { trackExtras, type TrackExtras } from '@/lib/soc/academy-modules'
import {
  examMetaById, examKeyById, isExamPassedById,
  type ExamId,
} from '@/lib/soc/academy-exam-registry'
import { LESSON_KC_QUESTIONS } from '@/lib/soc/academy-quiz-types'
import { lessonKcKey } from '@/lib/soc/academy-quiz-types'
import { lessonGateFor, type ModuleGateInfo } from '@/lib/soc/academy-prereqs'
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
  // v213 (G6): the client mirrors the server gate with the same pure rules
  // (academy-prereqs) so a locked lesson explains WHY up front — the
  // server remains the enforcer; this only kills dead ends.
  const lessonGate = extras
    ? lessonGateFor(extras.modules, lesson.id, { lessonsDone: done, quizScores: scores }).gate
    : ({ locked: false, blockingModuleId: null, blockingTitle: null, testOutAvailable: false } satisfies ModuleGateInfo)
  const lessonLocked = lessonGate.locked
  // jump targets for the two ways through: open the blocking module at its
  // first lesson, or test out at its LAST lesson (where its assessment sits)
  const blockingMod = extras && lessonGate.blockingModuleId
    ? extras.modules.find((m) => m.id === lessonGate.blockingModuleId)
    : undefined
  const blockingFirstIdx = blockingMod
    ? track.lessons.findIndex((l) => l.id === blockingMod.lessonIds[0])
    : -1
  const blockingLastIdx = blockingMod
    ? track.lessons.findIndex((l) => l.id === blockingMod.lessonIds[blockingMod.lessonIds.length - 1])
    : -1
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
      // BATCH 7: the reader dispatches on the shared machine map the
      // shortcuts overlay renders (lib/soc/shared/shortcuts.ts).
      if (e.key.toLowerCase() === ACADEMY_KEYBINDS.prev && lessonIdx > 0) jump(lessonIdx - 1)
      else if (e.key.toLowerCase() === ACADEMY_KEYBINDS.next && lessonIdx < track.lessons.length - 1) jump(lessonIdx + 1)
      else if (e.key.toLowerCase() === ACADEMY_KEYBINDS.focus) toggleFocus()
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
        <div className="rounded-xl border border-sd-line/80 shadow-lg shadow-black/5">
          <div className="flex items-center gap-2 px-2.5 py-2 sm:gap-3 sm:px-3">
            <button
              onClick={onBack}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-sd-line bg-sd-surface/70 px-2.5 text-[11px] font-semibold text-sd-sec transition-colors hover:border-sd-sec-dim hover:text-sd-ink"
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
                'flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-sd-cobalt/40 bg-sd-cobalt/10 px-2.5 text-[11px] font-semibold text-sd-cobalt-text transition-colors hover:border-sd-cobalt-deep hover:text-sd-cobalt-pale',
                'lg:hidden',
                focusMode
                  ? 'lg:flex'
                  : 'lg:border-sd-line lg:bg-sd-surface/70 lg:text-sd-sec lg:hover:border-sd-sec-dim lg:hover:text-sd-ink',
              )}
            >
              <Compass className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Contents</span>
            </button>

            {/* position */}
            <div className="hidden min-w-0 items-center gap-2 md:flex">
              <span className="rounded-md border border-sd-line-soft bg-sd-line/80 px-1.5 py-px font-mono text-[10px] font-bold text-sd-cobalt-text">{track.code}</span>
              <span className="font-mono text-[11px] tabular-nums text-sd-sec-mid">
                <span className="font-bold text-sd-ink-2">{String(lessonIdx + 1).padStart(2, '0')}</span>/{track.lessons.length}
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
                      ? 'w-6 bg-sd-cobalt-deep'
                      : i < activeSection
                        ? 'w-1.5 bg-sd-cobalt/50 hover:bg-sd-cobalt-deep/70'
                        : 'w-1.5 bg-sd-line-soft hover:bg-sd-sec-mid',
                  )}
                />
              ))}
            </div>

            <div className="flex-1" />

            {/* reading progress + label */}
            <div className="hidden w-28 items-center gap-2 sm:flex xl:w-40">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-sd-line">
                <div className="h-full rounded-full bg-gradient-to-r from-sd-cobalt to-sd-cobalt-deep transition-[width] duration-150" style={{ width: `${readPct}%` }} />
              </div>
              <span className="font-mono text-[9.5px] tabular-nums text-sd-sec-mid">{Math.round(readPct)}%</span>
            </div>

            {/* prev / next */}
            <div className="flex shrink-0 items-center gap-1">
              <button
                onClick={() => jump(lessonIdx - 1)} disabled={lessonIdx === 0}
                title={prevLesson ? `Previous: ${prevLesson.title}` : 'First lesson'}
                aria-label="Previous lesson (←)"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-sd-line bg-sd-surface/70 text-sd-sec transition-colors hover:border-sd-sec-dim hover:text-sd-ink disabled:opacity-30 disabled:hover:border-sd-line disabled:hover:text-sd-sec"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => jump(lessonIdx + 1)} disabled={isTrackEnd}
                title={nextLesson ? `Next: ${nextLesson.title}` : 'Last lesson'}
                aria-label="Next lesson (→)"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-sd-line bg-sd-surface/70 text-sd-sec transition-colors hover:border-sd-sec-dim hover:text-sd-ink disabled:opacity-30 disabled:hover:border-sd-line disabled:hover:text-sd-sec"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* complete CTA */}
            {isDone ? (
              <span className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-sd-mint/30 bg-sd-mint/10 px-2.5 text-[11px] font-bold text-sd-mint-text">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Completed</span>
              </span>
            ) : (
              <Button
                size="sm"
                className="h-8 shrink-0 bg-sd-cobalt-btn px-3 text-[11px] font-bold text-sd-on-cobalt hover:opacity-90 disabled:opacity-100"
                onClick={() => void completeLesson()}
                disabled={!kcPassed}
                title={kcPassed ? 'Mark this lesson complete' : `Pass the knowledge check (${KC_PASS}/${LESSON_KC_QUESTIONS}) to complete`}
              >
                <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                <span>{kcPassed ? 'Complete lesson' : 'Pass checkpoint to complete'}</span>
                <Lock className="h-3 w-3 opacity-70 sm:ml-1" />
              </Button>
            )}
          </div>
          {/* mobile reading progress */}
          <div className="h-0.5 w-full overflow-hidden rounded-b-xl bg-sd-line/60 sm:hidden">
            <div className="h-full bg-sd-cobalt-deep transition-[width] duration-150" style={{ width: `${readPct}%` }} />
          </div>
        </div>
      </div>

      {/* ============ status strip ============ */}
      <div className="mb-4 flex flex-wrap items-center gap-2 text-[10px]">
        {status.complete ? (
          <span className="flex items-center gap-1 rounded-md bg-sd-mint/15 px-2 py-1 font-bold uppercase tracking-wider text-sd-mint-text"><Route className="h-3 w-3" /> path complete</span>
        ) : null}
        {certified ? (
          <span className="flex items-center gap-1 rounded-md bg-sd-mint/15 px-2 py-1 font-bold uppercase tracking-wider text-sd-mint-text"><Award className="h-3 w-3" /> certified</span>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          {/* layout toggle (desktop) — full-page reading is the default;
              this restores the classic left sidebar (or re-enters full-page) */}
          <button
            onClick={toggleFocus}
            aria-pressed={focusMode}
            title={focusMode ? 'Show the course sidebar (F)' : 'Full-page reading (F) — hide the side rails and widen the canvas'}
            className="hidden items-center gap-1.5 rounded-lg border border-sd-line bg-sd-surface/60 px-2.5 py-1.5 font-semibold text-sd-sec-mid transition-colors hover:border-sd-cobalt/40 hover:text-sd-cobalt-text lg:flex"
          >
            {focusMode ? <PanelLeft className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
            {focusMode ? 'Show sidebar' : 'Full-page'}
            <span className="rounded border border-sd-line-soft/70 bg-sd-line/70 px-1 py-px font-mono text-[8.5px] font-bold text-sd-sec-mid">F</span>
          </button>
          <a
            href={`/courses/${COURSE_BOOK.file}`}
            download={COURSE_BOOK.file}
            className="flex items-center gap-1.5 rounded-lg border border-sd-line bg-sd-surface/60 px-2.5 py-1.5 font-semibold text-sd-sec-mid transition-colors hover:border-sd-cobalt/40 hover:text-sd-cobalt-text"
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
          <header className={cn('relative overflow-hidden rounded-2xl border p-4 sm:p-6',
            isDone ? 'border-sd-mint/25 bg-gradient-to-br from-sd-mint/[0.07] via-sd-surface/40 to-sd-surface/20' : 'border-sd-line bg-gradient-to-br from-sd-cobalt/[0.07] via-sd-surface/40 to-sd-surface/20')}>
            <span aria-hidden className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-sd-cobalt-deep/60 via-sd-cobalt-deep/15 to-transparent" />
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-sd-sec-mid">
              <span className="font-mono font-bold text-sd-cobalt-text/90">{track.code}</span>
              <span aria-hidden>·</span>
              {modInfo ? (
                <>
                  <span className="max-w-[46ch] truncate">Module {modInfo.idx + 1} — {modInfo.mod.title}</span>
                  <span aria-hidden>·</span>
                </>
              ) : null}
              <span>Lesson {lessonIdx + 1} of {track.lessons.length}</span>
              {isDone ? (
                <span className="ml-1 flex items-center gap-1 rounded bg-sd-mint/15 px-1.5 py-px font-bold text-sd-mint-text"><CheckCircle2 className="h-3 w-3" /> completed</span>
              ) : null}
            </div>
            <h1 className="mt-2 max-w-[24ch] text-balance text-[20px] font-bold leading-[1.3] tracking-tight text-sd-ink sm:text-[24px]">{lesson.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-sd-sec-mid">
              <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> {lesson.mins} min read</span>
              <span className="flex items-center gap-1.5"><ListChecks className="h-3.5 w-3.5" /> {LESSON_KC_QUESTIONS}-question checkpoint</span>
              <span className={cn('flex items-center gap-1.5 rounded px-1.5 py-px font-semibold',
                kcPassed ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-line/70 text-sd-sec-mid')}>
                <CheckCircle2 className="h-3 w-3" /> {kcPassed ? 'checkpoint passed' : 'checkpoint not passed yet'}
              </span>
              <span className="hidden items-center gap-1.5 text-sd-sec-dim sm:flex"><BookOpen className="h-3.5 w-3.5" /> use ← / → to change lessons</span>
              <span className="hidden items-center gap-1.5 text-sd-sec-dim lg:flex">
                {focusMode ? <PanelLeft className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                {focusMode ? 'press F to show the course sidebar' : 'press F for full-page reading'}
              </span>
            </div>
          </header>

          {/* the article: chapter timeline */}
          <article ref={articleRef} className="mt-6 pb-2">
            <div className={cn('mx-auto w-full space-y-6 text-[15px] leading-[1.6] sm:space-y-8', focusMode ? 'max-w-[760px]' : 'max-w-[680px]')}>
              {sections.map((sec, si) => (
                <section
                  key={sec.id}
                  id={sec.id}
                  className="relative scroll-mt-24 pl-7 sm:pl-11"
                >
                  {/* timeline rail + stop */}
                  <span aria-hidden className={cn(
                    'absolute left-[11px] top-7 bottom-[-2.5rem] w-px sm:left-[17px]',
                    si === sections.length - 1 ? 'bottom-0' : '',
                    si <= activeSection ? 'bg-sd-cobalt/40' : 'bg-sd-line',
                  )} />
                  <span
                    aria-hidden
                    className={cn(
                      'absolute left-0 top-[13px] flex h-6 w-6 items-center justify-center rounded-full border-2 font-mono text-[10px] font-bold transition-all duration-300 sm:h-8 sm:w-8 sm:text-[11px]',
                      si === activeSection
                        ? 'scale-110 border-sd-cobalt-deep bg-sd-cobalt/15 text-sd-cobalt-text shadow-[0_0_0_4px_rgba(99,102,241,0.12)]'
                        : si < activeSection
                          ? 'border-sd-cobalt/50 bg-sd-surface text-sd-cobalt-deep'
                          : 'border-sd-line bg-sd-surface text-sd-sec-mid',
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
                            <div key={csi} className="rounded-2xl border border-sd-line/80 bg-sd-surface/30 p-4 sm:p-5">
                              <h4 className="flex items-baseline gap-2.5 text-[15.5px] font-bold text-sd-ink">
                                <span className="font-mono text-[10.5px] font-bold text-sd-cobalt/80">{String(csi + 1).padStart(2, '0')}</span>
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
                        <div className="overflow-hidden rounded-2xl border border-sd-cobalt/30">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sd-cobalt/20 bg-gradient-to-r from-sd-cobalt/15 via-sd-cobalt/5 to-transparent px-4 py-3 sm:px-5">
                            <div className="flex items-center gap-2.5">
                              <Flag className="h-4 w-4 text-sd-cobalt-text" />
                              <span className="text-[13px] font-bold uppercase tracking-[0.12em] text-sd-cobalt-pale">Lesson checkpoint</span>
                            </div>
                            <span className="font-mono text-[10px] text-sd-sec-mid">pass {KC_PASS}/{LESSON_KC_QUESTIONS} · graded on the server · +XP</span>
                          </div>
                          <div className="bg-sd-surface/40 p-3 sm:p-5">
                            {/* v213 (G6): locked lesson — the WHY + both ways through, never a dead end */}
                            {lessonLocked ? (
                              <div className="rounded-xl border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/[0.05] p-4 sm:p-5">
                                <div className="flex items-center gap-2.5">
                                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/10">
                                    <Lock className="h-4 w-4 text-sd-sevhigh" />
                                  </span>
                                  <div className="text-[13px] font-bold uppercase tracking-[0.1em] text-sd-sevhigh-text">Checkpoint locked</div>
                                </div>
                                <p className="mt-3 text-[13px] leading-relaxed text-sd-sec-strong">
                                  <span className="font-semibold text-sd-ink">{modInfo?.mod.title ?? 'This module'} is locked</span> —
                                  <span className="font-semibold text-sd-sevhigh-text"> {lessonGate.blockingTitle}</span> comes first.
                                  Finish that module, or test out by passing its module assessment (≥{KC_PASS}/5 rewind score).
                                  You can keep reading ahead — the checkpoint opens the moment the module unlocks.
                                </p>
                                <div className="mt-4 flex flex-wrap gap-2.5">
                                  {blockingFirstIdx >= 0 ? (
                                    <Button
                                      className="h-9 bg-sd-sevhigh px-4 text-[12px] font-bold text-sd-base hover:bg-sd-sevhigh"
                                      onClick={() => jump(blockingFirstIdx)}
                                    >
                                      <BookOpen className="mr-2 h-3.5 w-3.5" /> Open “{lessonGate.blockingTitle}”
                                    </Button>
                                  ) : null}
                                  {lessonGate.testOutAvailable && blockingLastIdx >= 0 ? (
                                    <Button
                                      variant="outline"
                                      className="h-9 border-sd-sevhigh-btn/40 bg-transparent px-4 text-[12px] font-bold text-sd-sevhigh-text hover:bg-sd-sevhigh-btn/10 hover:text-sd-sevhigh-ink"
                                      onClick={() => jump(blockingLastIdx)}
                                    >
                                      <Route className="mr-2 h-3.5 w-3.5" /> Test out — take its assessment
                                    </Button>
                                  ) : null}
                                </div>
                              </div>
                            ) : (
                              <KnowledgeCheck kind="lesson" id={lesson.id} />
                            )}
                          </div>
                        </div>

                        {/* module rewind at the end of every module — hidden while
                            the module itself is locked (its assessment POST would
                            403; the lock notice above explains the path instead) */}
                        {isModuleEnd && modInfo && !lessonLocked ? (
                          <div className="mt-5">
                            <ModuleRewind track={track} mod={modInfo.mod} modIdx={modInfo.idx} count={extras!.modules.length} />
                          </div>
                        ) : null}

                        {/* capstone + certification at the end of the track */}
                        {isTrackEnd && extras ? (
                          <div className="mt-5 space-y-4">
                            <CapstoneCard capstone={extras.capstone} onOpenExam={onOpenExam} />
                            {status.complete ? (
                              <div className="flex items-center gap-2 rounded-2xl border border-sd-mint/30 bg-sd-mint/5 p-4 text-[12.5px] leading-relaxed text-sd-mint-text">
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
              <div className="relative overflow-hidden rounded-2xl border border-sd-mint/30 bg-gradient-to-r from-sd-mint/10 via-sd-mint/5 to-transparent p-5">
                {justCompleted ? (
                  <div className="absolute right-4 top-3 rounded-full bg-sd-mint/15 px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-sd-mint-text">
                    Checkpoint verified
                  </div>
                ) : null}
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-sd-mint/40 bg-sd-mint/15">
                    <CheckCircle2 className="h-5 w-5 text-sd-mint-text" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold text-sd-ink">Lesson complete{justCompleted ? ' — nicely done' : ''}</div>
                    <div className="text-[11.5px] text-sd-sec-mid">
                      {kcPassed ? 'Checkpoint passed — the next lesson is waiting.' : 'Marked read. Run the checkpoint above to lock the knowledge in.'}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sd-line bg-sd-surface/50 p-5">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-sd-ink">{kcPassed ? 'Checkpoint passed — claim the lesson' : 'Finished reading? Prove it.'}</div>
                  <div className="text-[11.5px] text-sd-sec-mid">
                    {lessonLocked
                      ? 'This module is locked — open the checkpoint section above for exactly how to unlock it.'
                      : kcPassed
                        ? 'Your knowledge-check score is banked. Mark the lesson complete to log it on your career record.'
                        : `Take the knowledge check above — score ${KC_PASS}/${LESSON_KC_QUESTIONS} or better and the lesson completes for real. XP comes from the check, not the click.`}
                  </div>
                </div>
                <Button
                  className="h-10 bg-sd-cobalt-btn px-5 text-[12.5px] font-bold text-sd-on-cobalt hover:opacity-90"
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
                  className="group flex items-center gap-3.5 rounded-2xl border border-sd-line bg-sd-surface/40 p-4 text-left transition-all hover:border-sd-sec-dim hover:bg-sd-surface/70"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0 text-sd-sec-dim transition-colors group-hover:text-sd-sec-strong" />
                  <div className="min-w-0">
                    <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-sd-sec-dim">Previous · {String(lessonIdx).padStart(2, '0')}</div>
                    <div className="truncate text-[13px] font-semibold text-sd-sec-strong group-hover:text-sd-ink">{prevLesson.title}</div>
                  </div>
                </button>
              ) : <div className="hidden sm:block" />}

              {nextLesson ? (
                <button
                  onClick={() => jump(lessonIdx + 1)}
                  className="group flex items-center justify-end gap-3.5 rounded-2xl border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-4 text-right transition-all hover:border-sd-cobalt/50 hover:bg-sd-cobalt/[0.08]"
                >
                  <div className="min-w-0">
                    <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-sd-cobalt-deep/80">Up next · {String(lessonIdx + 2).padStart(2, '0')}</div>
                    <div className="truncate text-[13px] font-semibold text-sd-ink-2 group-hover:text-sd-cobalt-pale">{nextLesson.title}</div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-sd-sec-dim transition-colors group-hover:text-sd-cobalt-text" />
                </button>
              ) : exam ? (
                <Button className="h-auto justify-end bg-sd-cobalt-btn p-4 text-[12.5px] font-bold text-sd-on-cobalt hover:opacity-90" onClick={() => onOpenExam(exam.id)}>
                  <span className="flex items-center gap-2">
                    <FileSignature className="h-4 w-4" /> Take the {track.code} certification exam
                  </span>
                </Button>
              ) : (
                <Button variant="outline" className="h-auto justify-end border-sd-line-soft bg-sd-surface p-4 text-[12.5px] hover:text-sd-ink" onClick={onBack}>
                  <span className="flex items-center gap-2">
                    Path complete <CheckCircle2 className="h-4 w-4 text-sd-mint" />
                  </span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* ============ right: on-this-lesson scroll-spy rail (regular mode) ============ */}
        {!focusMode ? (
          <aside className="hidden 2xl:block">
          <div className="sticky top-[84px] rounded-2xl border border-sd-line bg-sd-surface/40 p-3">
            <div className="px-1 pb-2 text-[9px] font-bold uppercase tracking-[0.16em] text-sd-sec-dim">On this lesson</div>
            <nav aria-label="Lesson sections" className="space-y-0.5">
              {sections.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => scrollToSection(s.id)}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] transition-colors',
                    i === activeSection
                      ? 'bg-sd-cobalt/10 font-semibold text-sd-cobalt-pale'
                      : i < activeSection
                        ? 'text-sd-sec-mid hover:bg-sd-line/50'
                        : 'text-sd-sec-dim hover:bg-sd-line/50 hover:text-sd-sec-strong',
                  )}
                >
                  <span className={cn(
                    'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border font-mono text-[8px] font-bold',
                    i === activeSection
                      ? 'border-sd-cobalt-deep bg-sd-cobalt/20 text-sd-cobalt-text'
                      : i < activeSection
                        ? 'border-sd-cobalt/40 text-sd-cobalt-deep'
                        : 'border-sd-line-soft text-sd-sec-dim',
                  )}>
                    {i < activeSection ? '✓' : i + 1}
                  </span>
                  <span className="truncate">{s.label}</span>
                </button>
              ))}
            </nav>
            <div className="mt-3 border-t border-sd-line/70 px-1 pt-2.5">
              <div className="flex justify-between text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">
                <span>reading</span>
                <span className="font-mono text-sd-sec-mid">{Math.round(readPct)}%</span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-sd-line">
                <div className="h-full rounded-full bg-gradient-to-r from-sd-cobalt to-sd-cobalt-deep transition-[width] duration-150" style={{ width: `${readPct}%` }} />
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
            className="absolute inset-0 h-full w-full cursor-default bg-sd-base/70 backdrop-blur-[2px] animate-in fade-in duration-200"
          />
          <div className="absolute inset-y-0 left-0 flex w-[348px] max-w-[88vw] flex-col border-r border-sd-line bg-sd-base p-2.5 shadow-2xl shadow-black/50 animate-in slide-in-from-left fade-in duration-200">
            <div className="flex shrink-0 items-center justify-between px-1.5 pb-1 pt-1">
              <span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-sd-sec-mid">
                <Compass className="h-3.5 w-3.5 text-sd-cobalt-deep" /> course contents
              </span>
              <button
                onClick={() => setDrawerOpen(false)}
                aria-label="Close"
                className="rounded p-1 text-sd-sec-mid transition-colors hover:bg-sd-surface hover:text-sd-ink-2"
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
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sd-cobalt/30 bg-sd-cobalt/10 text-sd-cobalt-text">{icon}</span>
      <div>
        <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-sd-sec-mid">The technical core</div>
        <h3 className="text-[16.5px] font-bold leading-snug text-sd-ink">
          {label}{sub ? <span className="ml-2 font-mono text-[10px] font-normal text-sd-sec-dim">{sub}</span> : null}
        </h3>
      </div>
    </div>
  )
}
