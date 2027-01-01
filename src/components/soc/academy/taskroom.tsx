'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — Academy 6.0 · v182 THE TASK ROOM (upgraded)
//
// The training-platform lesson experience, now at platform standard:
// every lesson is a ROOM of numbered TASKS built from the lesson's
// own detailed topic content — one task per topic section, the skill
// blocks as their own tasks, full reading content inside each.
//
// v182 upgrade (the v180 first draft → a real room):
//   • ANSWER FEEDBACK: options show correct/wrong states, the
//     server's explanation + per-option notes render inline after
//     grading (the v180 UI dropped the API's result payload)
//   • RESUME: the room reopens on the task you left (per lesson,
//     persisted alongside the read markers)
//   • KEYBOARD: ← / → walk tasks, 1–9 jump
//   • MOBILE: the task rail becomes a horizontal chip strip
//   • COMPLETION: finishing the room offers the next lesson's room
//     (and the classic lesson-complete through the same server gate)
//   • XP readout: the server's xpDelta shows per correct answer
//
// Rooms still derive from TrackLesson (academy-taskroom.ts) so the
// structure can never drift from the curriculum; questions come from
// the lesson's EXISTING server-side bank — answers never exist in
// the client bundle. Reading content reuses the studio's own panels.
// ============================================================

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AcademyTrack } from '@/lib/soc/academy-types'
import { LESSON_KC_QUESTIONS, type QuizQuestionView, type QuizGradeResult } from '@/lib/soc/academy-quiz-types'
import { buildRoomTasks, creditedQuestions, type RoomTask } from '@/lib/soc/academy-taskroom'
import { trackExtras } from '@/lib/soc/academy-modules'
import { MarkdownGloss } from './glossary-inline'
import {
  BaselinePanel, EvidencePanel, InterviewPanel, MistakesPanel, ObjectivesPanel,
  PracticePanel, ReferencesPanel, SummaryPanel, TakeawayBlock, TipsPanel, WorkedPanel,
  KillChainChips, LessonIntro,
} from './panels'
import { Button } from '@/components/ui/button'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { useHydrated } from '@/hooks/use-hydrated'
import {
  ArrowRight, BookOpen, Check, CheckCircle2, ChevronRight, Circle, Flag, HelpCircle,
  Lightbulb, Lock, PartyPopper, Play, Sparkles, XCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// local storage keys — room mode persistence per lesson
const readKey = (lessonId: string) => `soc.room.read.${lessonId}`
const posKey = (lessonId: string) => `soc.room.pos.${lessonId}`

interface GradePostResponse {
  ok: boolean
  credited: boolean
  result?: QuizGradeResult
  banked?: boolean
  xpDelta?: number
}

export function TaskRoom({ track, lessonId, onExit, onLessonChange }: {
  track: AcademyTrack
  lessonId: string
  onExit: () => void
  /** jump to another lesson of the track (same room mode) — the
   *  next-lesson CTA in the completion card; keepRoom keeps the
   *  room flow across lessons */
  onLessonChange: (lessonIdx: number, opts?: { keepRoom?: boolean }) => void
}) {
  const { act, progress, refresh } = useSoc(useShallow((s) => ({ act: s.act, progress: s.progress, refresh: s.refresh })))
  const hydrated = useHydrated()
  const lesson = track.lessons.find((l) => l.id === lessonId) ?? track.lessons[0]!
  const extras = trackExtras(track.code)
  const terms = lesson.glossaryTerms ?? []
  const tasks = useMemo(() => buildRoomTasks(lesson), [lesson])
  const lessonIdx = track.lessons.findIndex((l) => l.id === lesson.id)
  const nextLesson = lessonIdx >= 0 && lessonIdx < track.lessons.length - 1 ? track.lessons[lessonIdx + 1] : undefined

  // room state: one task on screen + read markers + resume position
  const [taskIdx, setTaskIdx] = useState(0)
  const [readSet, setReadSet] = useState<Set<number>>(new Set())
  const [justRead, setJustRead] = useState(false)
  const [justCompleted, setJustCompleted] = useState(false)

  // question state — fetched stripped from the room API
  const [questions, setQuestions] = useState<QuizQuestionView[] | null>(null)
  const [credited, setCredited] = useState<boolean[]>([])
  // per-question UI state (question = the task's assigned bank index)
  const [pick, setPick] = useState<Record<number, number>>({})
  const [results, setResults] = useState<Record<number, QuizGradeResult>>({})
  const [xpFlash, setXpFlash] = useState<number | null>(null)
  const [grading, setGrading] = useState(false)
  const [showHint, setShowHint] = useState<Record<number, boolean>>({})

  const scores = progress?.quizScores ?? {}
  const done = progress?.lessonsDone ?? []
  const isDone = done.includes(lesson.id)
  const serverCredited = creditedQuestions(scores, lesson.id)
  const creditedCount = serverCredited.filter(Boolean).length
  const kcPassed = creditedCount >= LESSON_KC_QUESTIONS

  // load the questions once per lesson (server-stripped) — render-time
  // adjustment on the lesson flip (the studio's v136 pattern: setState
  // during render when a key prop changes, gated on hydration so the
  // prerendered HTML stays identical) + the fetch in the effect
  const [qLesson, setQLesson] = useState<string | null>(null)
  if (qLesson !== lesson.id) {
    setQLesson(lesson.id)
    setQuestions(null)
    setCredited([])
    setPick({})
    setResults({})
    setShowHint({})
    setXpFlash(null)
    setJustCompleted(false)
  }
  useEffect(() => {
    let alive = true
    fetch(`/api/soc/academy/taskroom?lesson=${encodeURIComponent(lesson.id)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('room fetch failed'))))
      .then((d: { questions?: QuizQuestionView[]; credited?: boolean[] }) => {
        if (!alive) return
        setQuestions(d.questions ?? [])
        setCredited(d.credited ?? [])
      })
      .catch(() => { if (alive) setQuestions([]) })
    return () => { alive = false }
  }, [lesson.id])

  // hydrate the read-markers + resume position for this lesson (localStorage)
  // — same render-time pattern; hydrated gate keeps prerendered HTML identical
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  if (hydrated && loadedFor !== lesson.id) {
    setLoadedFor(lesson.id)
    try {
      const arr = JSON.parse(localStorage.getItem(readKey(lesson.id)) ?? '[]') as number[]
      setReadSet(new Set(arr))
    } catch { setReadSet(new Set()) }
    try {
      const pos = JSON.parse(localStorage.getItem(posKey(lesson.id)) ?? '0') as number
      setTaskIdx(Math.max(0, Math.min(tasks.length - 1, pos)))
    } catch { setTaskIdx(0) }
  }

  const persistRead = useCallback((next: Set<number>) => {
    setReadSet(next)
    try { localStorage.setItem(readKey(lesson.id), JSON.stringify([...next])) } catch { /* ignore */ }
  }, [lesson.id])

  const persistPos = useCallback((i: number) => {
    try { localStorage.setItem(posKey(lesson.id), JSON.stringify(i)) } catch { /* ignore */ }
  }, [lesson.id])

  // room progress: read tasks + credited questions (both count — the
  // learner reads each task and answers its question, 100% = room done)
  const totalUnits = tasks.length + LESSON_KC_QUESTIONS
  const unitsDone = readSet.size + creditedCount
  const roomPct = Math.min(100, Math.round((unitsDone / totalUnits) * 100))

  const task = tasks[Math.min(taskIdx, tasks.length - 1)]!

  const gotoTask = (i: number) => {
    const c = Math.max(0, Math.min(tasks.length - 1, i))
    setTaskIdx(c)
    persistPos(c)
    setJustRead(false)
    const main = document.querySelector('main')
    if (main) requestAnimationFrame(() => main.scrollTo({ top: 0, behavior: 'smooth' }))
  }

  const markRead = () => {
    const next = new Set(readSet)
    next.add(task.n)
    persistRead(next)
    setJustRead(true)
  }

  const advance = () => {
    markRead()
    if (taskIdx < tasks.length - 1) gotoTask(taskIdx + 1)
  }

  const completeLesson = async () => {
    const res = await act({ type: 'lesson-complete', lessonId: lesson.id })
    if (!res?.ok) return
    setJustCompleted(true)
    void refresh()
  }

  // grade one question — POST { lesson, qIndex, answer } to the room API
  const gradeAnswer = async (qIdx: number) => {
    if (grading || pick[qIdx] == null || !questions) return
    setGrading(true)
    try {
      const r = await fetch('/api/soc/academy/taskroom', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lesson: lesson.id, qIndex: qIdx, answer: pick[qIdx] }),
      })
      const d = (await r.json()) as GradePostResponse
      if (d?.ok) {
        if (d.credited && d.result) {
          setCredited((c) => { const n = [...c]; n[qIdx] = true; return n })
          setResults((r2) => ({ ...r2, [qIdx]: d.result! }))
          if (d.xpDelta && d.xpDelta > 0) setXpFlash(d.xpDelta)
          void refresh()
        } else if (d.result) {
          // wrong answer — keep the pick visible so the feedback shows what
          // was chosen; retry clears it via the "try again" button
          setResults((r2) => ({ ...r2, [qIdx]: d.result! }))
          void refresh()
        }
      }
    } catch { /* transient network miss — the retry button re-posts */ }
    setGrading(false)
  }

  const retryQuestion = (qIdx: number) => {
    setPick((p) => { const n = { ...p }; delete n[qIdx]; return n })
    setResults((r) => { const n = { ...r }; delete n[qIdx]; return n })
  }

  // ---- keyboard: ← / → walk tasks, digits 1–9 jump ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      if (e.key === 'ArrowRight') gotoTask(taskIdx + 1)
      else if (e.key === 'ArrowLeft') gotoTask(taskIdx - 1)
      else if (/^[1-9]$/.test(e.key)) {
        const i = Number(e.key) - 1
        if (i < tasks.length) gotoTask(i)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [taskIdx, tasks.length])

  const modInfo = extras?.modules.find((m) => m.lessonIds.includes(lesson.id))

  // a task renders its reading content (the lesson's own panels)
  const renderTaskBody = (t: RoomTask) => {
    switch (t.kind) {
      case 'brief':
        return (
          <div className="space-y-5">
            {lesson.intro ? (
              <LessonIntro intro={lesson.intro} prereqs={lesson.prereqs} track={track} onJump={() => onExit()} />
            ) : (
              <div>
                <p className="text-[15px] leading-[1.85] text-sd-sec-strong">
                  This room walks the lesson <span className="font-semibold text-sd-ink">{lesson.title}</span> task by
                  task: read each task&apos;s material in full, answer its question, then move on. The last task
                  completes the room — and the lesson.
                </p>
              </div>
            )}
            <ObjectivesPanel objectives={lesson.objectives} />
          </div>
        )
      case 'topic': {
        const sec = lesson.sections[t.secIdx ?? 0]
        if (!sec) return null
        return (
          <div>
            <div className="mt-1"><MarkdownGloss text={sec.md} terms={terms} /></div>
          </div>
        )
      }
      case 'baseline': return lesson.baseline?.length ? <BaselinePanel baseline={lesson.baseline} /> : null
      case 'evidence': return lesson.evidence?.length ? <EvidencePanel evidence={lesson.evidence} /> : null
      case 'worked': return lesson.worked ? <WorkedPanel worked={lesson.worked} /> : null
      case 'mistakes': return lesson.mistakes?.length ? <MistakesPanel mistakes={lesson.mistakes} /> : null
      case 'practice': return lesson.practice ? <PracticePanel practice={lesson.practice} lessonId={lesson.id} /> : null
      case 'interview': return lesson.interview?.length ? <InterviewPanel interview={lesson.interview} tier={track.tier} /> : null
      case 'extras':
        return (
          <div className="space-y-8">
            {lesson.tips.length ? <TipsPanel tips={lesson.tips} /> : null}
            {lesson.refs?.length ? <ReferencesPanel refs={lesson.refs} /> : null}
            {lesson.takeaway ? <TakeawayBlock takeaway={lesson.takeaway} /> : null}
            {lesson.killChain?.length ? <KillChainChips stages={lesson.killChain} /> : null}
          </div>
        )
      case 'summary':
        return lesson.summary ? (
          <SummaryPanel summary={lesson.summary} done={isDone} nextLesson={undefined} />
        ) : null
      case 'finish':
        return (
          <div className="space-y-5">
            {isDone || kcPassed ? (
              <div className="rounded-xl border border-sd-mint/30 bg-sd-mint/[0.06] p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-sd-mint/20">
                    <PartyPopper className="h-5 w-5 text-sd-mint-text" />
                  </span>
                  <div>
                    <div className="text-[15px] font-bold text-sd-mint-text">Room complete{isDone ? ' — lesson banked' : ' — checkpoint passed'}</div>
                    <div className="text-[12px] text-sd-mint-text/70">
                      {creditedCount}/{LESSON_KC_QUESTIONS} questions credited · {readSet.size}/{tasks.length} tasks read
                    </div>
                  </div>
                </div>
                {/* next lesson's room — the flow keeps going (no dead end) */}
                {nextLesson ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-sd-mint/20 pt-3.5">
                    <div className="text-[12px] text-sd-sec">
                      Up next · Lesson {lessonIdx + 2}: <span className="font-semibold text-sd-ink-2">{nextLesson.title}</span>
                    </div>
                    <Button
                      size="sm"
                      className="press h-9 bg-sd-cobalt px-4 text-[11px] font-bold text-sd-base hover:bg-sd-cobalt"
                      onClick={() => onLessonChange(lessonIdx + 1, { keepRoom: true })}
                    >
                      Next room <ChevronRight className="ml-1 h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-[15px] leading-[1.85] text-sd-sec-strong">
                {creditedCount} of {LESSON_KC_QUESTIONS} room questions credited.
                Answer the remaining questions in their tasks to finish the room.
              </p>
            )}
            <div className="rounded-xl border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-semibold text-sd-ink">
                    {isDone ? 'Lesson completed — room closed out' : 'Complete the lesson'}
                  </div>
                  <div className="text-[11px] text-sd-sec-mid">
                    {kcPassed
                      ? 'All room questions credited — the server gate is open.'
                      : `Requires all ${LESSON_KC_QUESTIONS} questions credited (server-gated).`}
                  </div>
                </div>
                {isDone ? (
                  <span className="flex items-center gap-1.5 rounded-lg border border-sd-mint/30 bg-sd-mint/10 px-3 py-2 text-[11px] font-bold text-sd-mint-text">
                    <CheckCircle2 className="h-4 w-4" /> {justCompleted ? 'Banked just now' : 'Completed'}
                  </span>
                ) : (
                  <Button
                    size="sm"
                    className="h-9 bg-sd-cobalt px-4 text-[11px] font-bold text-sd-base hover:bg-sd-cobalt"
                    disabled={!kcPassed || grading}
                    onClick={() => void completeLesson()}
                  >
                    <CheckCircle2 className="mr-1.5 h-4 w-4" />
                    {kcPassed ? 'Mark complete' : 'Questions first'}
                  </Button>
                )}
              </div>
            </div>
          </div>
        )
    }
  }

  return (
    <div className="rise">
      {/* ============ room header ============ */}
      <header className="border border-sd-line bg-sd-surface overflow-hidden rounded-lg px-5 py-5 sm:px-7">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[11px] text-sd-sec-mid">
          <span className="rounded-md border border-sd-cobalt/40 bg-sd-cobalt/10 px-1.5 py-px font-mono text-[10px] font-bold text-sd-cobalt-text">{track.code}</span>
          <span aria-hidden className="text-sd-sec-dim dark:text-sd-sec-strong">/</span>
          {modInfo ? (
            <>
              <span className="max-w-[46ch] truncate">Module {extras!.modules.findIndex((m) => m.id === modInfo.id) + 1} — {modInfo.title}</span>
              <span aria-hidden className="text-sd-sec-dim dark:text-sd-sec-strong">/</span>
            </>
          ) : null}
          <span>The lesson as a task room — read a task, answer it, next task</span>
        </div>
        <h1 className="mt-2 text-balance text-[22px] font-bold leading-tight tracking-[-0.015em] text-sd-ink">{lesson.title}</h1>
        <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-sd-sec-mid">
          <span className="flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5 text-sd-sec-dim" /> {tasks.length} tasks</span>
          <span className="flex items-center gap-1.5"><HelpCircle className="h-3.5 w-3.5 text-sd-sec-dim" /> {LESSON_KC_QUESTIONS} inline questions</span>
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-36 overflow-hidden rounded-full bg-sd-line">
              <div className="h-full rounded-full bg-sd-cobalt transition-[width] duration-200" style={{ width: `${roomPct}%` }} />
            </div>
            <span className="font-mono text-[10px] tabular-nums text-sd-sec">{roomPct}%</span>
          </div>
          {xpFlash ? (
            <span className="flex items-center gap-1 rounded-md bg-sd-cobalt/15 px-2 py-px font-mono text-[10px] font-bold text-sd-cobalt-text" role="status">
              <Sparkles className="h-3 w-3" /> +{xpFlash} XP
            </span>
          ) : null}
          {isDone ? (
            <span className="flex items-center gap-1 rounded bg-sd-mint/15 px-1.5 py-px text-[10px] font-bold text-sd-mint-text"><CheckCircle2 className="h-3 w-3" /> completed</span>
          ) : null}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-9 border-sd-line-soft bg-sd-surface/70 px-3.5 text-[11px] text-sd-sec hover:border-sd-sec-dim hover:text-sd-ink"
            onClick={onExit}
          >
            ← Lesson studio
          </Button>
          <span className="hidden items-center gap-1.5 text-[11px] text-sd-sec-dim sm:flex">
            <kbd className="rounded border border-sd-line-soft bg-sd-surface px-1.5 py-px font-mono text-[9px] text-sd-sec">←</kbd>
            <kbd className="rounded border border-sd-line-soft bg-sd-surface px-1.5 py-px font-mono text-[9px] text-sd-sec">→</kbd>
            walk tasks
          </span>
        </div>
      </header>

      {/* ============ the room: task rail (lg+) + task card ============ */}
      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* task rail — the numbered task list with done marks.
            On mobile it collapses into a horizontal chip strip. */}
        <aside className="border border-sd-line bg-sd-surface rounded-lg p-2.5 lg:sticky lg:top-[84px]">
          <div className="flex items-center justify-between px-1.5 pb-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-sd-sec-dim">
            <span>tasks</span>
            <span className="font-mono tabular-nums">{readSet.size}/{tasks.length} read</span>
          </div>
          {/* mobile: horizontal scrolling chips */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin] lg:hidden">
            {tasks.map((t, i) => {
              const read = readSet.has(t.n)
              return (
                <button
                  key={t.n}
                  onClick={() => gotoTask(i)}
                  aria-current={i === taskIdx}
                  className={cn(
                    'flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-colors',
                    i === taskIdx
                      ? 'border-sd-cobalt/60 bg-sd-cobalt/15 text-sd-cobalt-pale'
                      : read
                        ? 'border-sd-mint/30 bg-sd-mint/[0.07] text-sd-mint-text/90'
                        : 'border-sd-line bg-sd-surface/50 text-sd-sec-mid hover:border-sd-sec-dim hover:text-sd-sec-strong',
                  )}
                >
                  <span className="font-mono text-[9px]">{String(t.n).padStart(2, '0')}</span>
                  {read ? <Check className="h-3 w-3" /> : null}
                </button>
              )
            })}
          </div>
          {/* desktop: the full vertical list */}
          <div className="hidden max-h-[52vh] space-y-0.5 overflow-y-auto pr-1 lg:block">
            {tasks.map((t, i) => {
              const read = readSet.has(t.n)
              return (
                <button
                  key={t.n}
                  onClick={() => gotoTask(i)}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-[12px] transition-colors',
                    i === taskIdx ? 'bg-sd-cobalt/15 text-sd-cobalt-pale' : 'hover:bg-sd-surface/70',
                  )}
                >
                  <span aria-hidden className={cn('w-6 shrink-0 text-right font-mono text-[10px] font-bold tabular-nums',
                    read ? 'text-sd-mint' : i === taskIdx ? 'text-sd-cobalt-text' : 'text-sd-sec-dim')}>
                    {String(t.n).padStart(2, '0')}
                  </span>
                  {read ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sd-mint" />
                  ) : i === taskIdx ? (
                    <Play className="h-3.5 w-3.5 shrink-0 fill-current text-sd-cobalt-deep" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 shrink-0 text-sd-sec-dim dark:text-sd-sec-strong" />
                  )}
                  <span className={cn('min-w-0 flex-1 truncate font-medium',
                    i === taskIdx ? 'text-sd-cobalt-text' : read ? 'text-sd-sec-mid' : 'text-sd-sec-strong')}>
                    {t.title}
                  </span>
                  {t.qs.length > 0 ? (
                    <span className={cn('shrink-0 rounded-full px-1 font-mono text-[9px] font-bold',
                      t.qs.every((q) => serverCredited[q]) ? 'bg-sd-mint/20 text-sd-mint-text' : 'bg-sd-cobalt/15 text-sd-cobalt-text')}>
                      {t.qs.filter((q) => serverCredited[q]).length}/{t.qs.length}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </aside>

        {/* the task card — reading content + inline questions */}
        <div>
          <div key={task.n} className="step-card animate-fade-up border border-sd-line bg-sd-surface rounded-lg p-4 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sd-line/70 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-sd-cobalt/40 bg-sd-cobalt/10 font-mono text-[11px] font-bold text-sd-cobalt-text">
                  {String(task.n).padStart(2, '0')}
                </span>
                <span className="text-[13px] font-bold uppercase tracking-[0.1em] text-sd-cobalt-pale">{task.title}</span>
              </div>
              <span className="font-mono text-[10px] tabular-nums text-sd-sec-dim">task {task.n} / {tasks.length}</span>
            </div>

            {/* reading content — the lesson's own material, full */}
            <div className="reader-prose mt-6">
              {renderTaskBody(task)}
            </div>

            {/* ---- inline questions: "Answer the questions below" ---- */}
            {task.qs.length > 0 && questions ? (
              <div className="mt-8 border-t border-sd-line/70 pt-5">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-sd-sec-mid">
                  <HelpCircle className="h-3.5 w-3.5 text-sd-cobalt-deep" />
                  Answer the question{task.qs.length > 1 ? 's' : ''} below
                </div>
                <div className="mt-3 space-y-4">
                  {task.qs.map((qi) => (
                    <InlineQuestion
                      key={qi}
                      qi={qi}
                      question={questions[qi] ?? null}
                      credited={(credited[qi] ?? false) || (serverCredited[qi] ?? false)}
                      pick={pick[qi]}
                      result={results[qi]}
                      grading={grading}
                      showHint={showHint[qi] ?? false}
                      onPick={(o) => setPick((p) => ({ ...p, [qi]: o }))}
                      onGrade={() => void gradeAnswer(qi)}
                      onRetry={() => retryQuestion(qi)}
                      onHint={() => setShowHint((h) => ({ ...h, [qi]: !(h[qi] ?? false) }))}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {/* task completion — Mark read + Next task */}
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-sd-line/70 pt-4">
              <div className="text-[11px] text-sd-sec-dim">
                {readSet.has(task.n) ? 'Task read' : 'Read the material above, then mark this task done'}
              </div>
              <div className="flex items-center gap-2">
                {!readSet.has(task.n) ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 border-sd-line-soft bg-sd-surface/70 px-3 text-[11px] text-sd-sec-strong hover:border-sd-sec-dim hover:text-sd-ink"
                    onClick={markRead}
                  >
                    <Check className="mr-1 h-3.5 w-3.5" /> Mark task read
                  </Button>
                ) : null}
                {taskIdx < tasks.length - 1 ? (
                  <Button
                    size="sm"
                    className="press h-9 bg-sd-cobalt px-4 text-[11px] font-bold text-sd-base hover:bg-sd-cobalt"
                    onClick={advance}
                  >
                    Next task <ChevronRight className="ml-1 h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <span className="flex items-center gap-1.5 text-[11px] text-sd-sec-dim">
                    <Flag className="h-3 w-3" /> last task — the room completes above
                  </span>
                )}
              </div>
            </div>
            {justRead ? (
              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-sd-mint-text">
                <Sparkles className="h-3.5 w-3.5" /> task read — good pace
              </div>
            ) : null}
          </div>

          {/* room summary — a quiet strip under the card: tasks + questions left */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-2 text-[10px] text-sd-sec-dim">
            <span className="flex items-center gap-1.5">
              <ArrowRight className="hidden h-3 w-3 sm:inline" aria-hidden />
              {readSet.size}/{tasks.length} tasks read · {creditedCount}/{LESSON_KC_QUESTIONS} questions credited
            </span>
            <span className="font-mono tabular-nums">{roomPct}% room</span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------- the inline question box (with feedback) ----------

function InlineQuestion({
  qi, question, credited, pick, result, grading, showHint, onPick, onGrade, onRetry, onHint,
}: {
  qi: number
  question: QuizQuestionView | null
  credited: boolean
  pick?: number
  /** the server's graded result for this attempt (right or wrong) */
  result?: QuizGradeResult
  grading: boolean
  showHint: boolean
  onPick: (o: number) => void
  onGrade: () => void
  onRetry: () => void
  onHint: () => void
}) {
  if (!question) {
    return (
      <div className="rounded-xl border border-sd-line bg-sd-base/40 p-4 text-[12px] text-sd-sec-dim">
        {credited ? 'question credited' : 'loading question…'}
      </div>
    )
  }
  const answered = result != null
  const wrong = answered && !result!.correct
  return (
    <div className={cn('rounded-xl border bg-sd-base/40 p-4 transition-colors',
      credited ? 'border-sd-mint/30' : wrong ? 'border-sd-sevcrit-btn-soft/30' : 'border-sd-line/80')}>
      <div className="flex items-start gap-2.5">
        <span className="mt-px inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-sd-cobalt/40 bg-sd-cobalt/10 font-mono text-[10px] font-bold text-sd-cobalt-text">
          {qi + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold leading-snug text-sd-ink">{question.q}</div>
          <div className="mt-3 space-y-1.5">
            {question.options.map((o, oi) => {
              const chosen = pick === oi
              const isAnswer = answered && result!.answerIndex === oi
              const isWrongPick = answered && chosen && !result!.correct
              return (
                <button
                  key={oi}
                  disabled={credited || grading}
                  onClick={() => onPick(oi)}
                  className={cn(
                    'flex w-full items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left text-[13px] leading-snug transition-all',
                    credited && isAnswer ? 'border-sd-mint/50 bg-sd-mint/10 text-sd-mint-text'
                      : isAnswer ? 'border-sd-mint/50 bg-sd-mint/10 text-sd-mint-text'
                        : isWrongPick ? 'border-sd-sevcrit-btn-soft/50 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit'
                          : chosen ? 'border-sd-cobalt/60 bg-sd-cobalt/15 text-sd-cobalt-text'
                            : 'border-sd-line text-sd-sec-strong hover:border-sd-sec-dim hover:bg-sd-surface/60',
                  )}
                >
                  <span className={cn('mt-px shrink-0 font-mono text-[10px] font-bold',
                    isAnswer ? 'text-sd-mint' : isWrongPick ? 'text-sd-sevcrit' : 'text-sd-sec-mid')}>
                    {String.fromCharCode(65 + oi)}
                  </span>
                  <span className="min-w-0">{o}</span>
                  {isAnswer ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sd-mint" /> : null}
                  {isWrongPick ? <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-sd-sevcrit" /> : null}
                </button>
              )
            })}
          </div>
          {/* hint toggle */}
          {question.hint && !credited && !answered ? (
            <div className="mt-2.5">
              <button
                onClick={onHint}
                className="flex items-center gap-1 text-[11px] font-semibold text-sd-sevhigh/90 transition-colors hover:text-sd-sevhigh"
                aria-expanded={showHint}
              >
                <Lightbulb className="h-3.5 w-3.5" /> {showHint ? 'hide hint' : 'hint'}
              </button>
              {showHint ? (
                <p className="mt-1.5 rounded-lg border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/[0.06] px-3 py-2 text-[12px] leading-relaxed text-sd-sevhigh-text/90">
                  {question.hint}
                </p>
              ) : null}
            </div>
          ) : null}
          {/* ---- the server's feedback: explanation + per-option notes ---- */}
          {answered ? (
            <div className="mt-3 space-y-2">
              {/* wrong answers ship no explanation server-side (retry-until-
                  correct, anti-spoiler contract): the feedback nudges a
                  re-read instead of rendering an empty explain block */}
              {result!.correct ? (
                <p className="flex items-start gap-2 rounded-lg border border-sd-mint/30 bg-sd-mint/5 p-3 text-[12px] leading-relaxed text-sd-mint-text">
                  <CheckCircle2 className="mt-px h-4 w-4 shrink-0" />
                  <span>
                    <span className="font-bold">Correct — </span>
                    {result!.explain}
                  </span>
                </p>
              ) : (
                <p className="flex items-start gap-2 rounded-lg border border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5 p-3 text-[12px] leading-relaxed text-sd-sevcrit-soft">
                  <XCircle className="mt-px h-4 w-4 shrink-0" />
                  <span>
                    <span className="font-bold">Not quite.</span> That answer is wrong — the right choice and its
                    reasoning unlock when you land it. Re-read the task material above, then try again.
                  </span>
                </p>
              )}
              {result!.correct && result!.optionNotes?.some((n) => n) ? (
                <ul className="space-y-1 rounded-lg border border-sd-line/70 bg-sd-surface/40 p-3">
                  <li className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Why the other options are wrong</li>
                  {result!.optionNotes.map((note, oi) => note ? (
                    <li key={oi} className="flex gap-2 text-[11px] leading-relaxed">
                      <span className={cn('shrink-0 font-mono text-[10px] font-bold',
                        oi === result!.answerIndex ? 'text-sd-mint' : 'text-sd-sevcrit/70')}>
                        {String.fromCharCode(65 + oi)}
                      </span>
                      <span className={oi === result!.answerIndex ? 'text-sd-mint/80' : 'text-sd-sec'}>{note}</span>
                    </li>
                  ) : null)}
                </ul>
              ) : null}
              {!result!.correct ? (
                <button
                  onClick={onRetry}
                  className="flex items-center gap-1.5 rounded-lg border border-sd-cobalt/40 bg-sd-cobalt/10 px-3 py-1.5 text-[11px] font-bold text-sd-cobalt-text transition-colors hover:border-sd-cobalt-deep"
                >
                  <ArrowRight className="h-3.5 w-3.5 rotate-180" /> Try again
                </button>
              ) : null}
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              {credited ? (
                <span className="flex items-center gap-1.5 rounded-lg bg-sd-mint/15 px-2.5 py-1.5 text-[11px] font-bold text-sd-mint-text">
                  <CheckCircle2 className="h-3.5 w-3.5" /> credited
                </span>
              ) : (
                <>
                  <Button
                    size="sm"
                    className="h-9 bg-sd-cobalt px-4 text-[11px] font-bold text-sd-base hover:bg-sd-cobalt"
                    disabled={pick == null || grading}
                    onClick={onGrade}
                  >
                    {grading ? 'checking…' : 'Check answer'}
                  </Button>
                  <span className="text-[10px] text-sd-sec-dim">wrong answers retry — read the task material again if unsure</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
