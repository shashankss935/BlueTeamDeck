'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — Academy 6.0 · the Course Map (v179)
//
// The chapter-by-chapter learning structure the learner asked for:
//
//   01 · Linux authentication logs          0/2
//   1  Lesson  Anatomy of auth.log
//   2  Lesson  What happened after the break-in
//      Lab     The brute-force that worked
//
// One numbered spine down the left, one row per Lesson and per
// chapter-closing Lab, 0/N progress per chapter, and the whole
// track's chapters with their done/current state. The map is
// derived from the AcademyModule structure (academy-course-map.ts),
// so it always matches the curriculum barrel exactly.
// ============================================================

import { useMemo, useState } from 'react'
import { buildCourseMap, type CourseChapter, type MapEntry } from '@/lib/soc/academy-course-map'
import type { AcademyTrack } from '@/lib/soc/academy-types'
import type { TrackExtras } from '@/lib/soc/academy-modules'
import { trackExtras } from '@/lib/soc/academy-modules'
import { CheckCircle2, ChevronDown, Circle, FlaskConical, Play, BookOpen, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'

/** a chapter's lab row is passed (the lab:<modId> score ≥ 70 — the Training Lab writes it) */
function labDone(c: CourseChapter): boolean {
  return c.entries.some((e) => e.kind === 'lab' && e.done)
}

/** chapter progress percent — lessons read + (when passed) the closing lab */
function chapterPct(c: CourseChapter): number {
  const units = c.total + 1 // lessons + the closing lab
  return Math.round(((c.doneCount + (labDone(c) ? 1 : 0)) / units) * 100)
}

/** the shareable row icon+label for a Lesson or Lab entry */
function EntryKindBadge({ kind }: { kind: MapEntry['kind'] }) {
  if (kind === 'lab') {
    return (
      <span className="flex shrink-0 items-center gap-1 rounded-md border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-px font-mono text-[9px] font-bold uppercase tracking-wide text-sd-cobalt-fixed-text">
        <FlaskConical className="h-3 w-3" /> Lab
      </span>
    )
  }
  return (
    <span className="flex shrink-0 items-center gap-1 rounded-md border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-px font-mono text-[9px] font-bold uppercase tracking-wide text-sd-cobalt-text">
      <BookOpen className="h-3 w-3" /> Lesson
    </span>
  )
}

/**
 * CourseMap — the full-page course overview shown at the top of a course
 * (or wherever the learner wants the whole journey at a glance).
 * Chapters collapse around the current lesson like the navigator.
 */
export function CourseMap({
  track,
  extras,
  done,
  currentLessonId,
  scores,
  onOpenLesson,
  onOpenLab,
}: {
  track: AcademyTrack
  extras?: TrackExtras
  done: string[]
  currentLessonId?: string
  /** quiz scores — resolves each chapter Lab row's pass state (lab:<modId> ≥ 70) */
  scores?: Record<string, number>
  onOpenLesson: (i: number) => void
  onOpenLab: (moduleId: string) => void
}) {
  const data = useMemo(
    () => buildCourseMap(track, extras ?? trackExtras(track.code), done, currentLessonId, scores),
    [track, extras, done, currentLessonId, scores],
  )
  const lessonIndexOf = (id: string) => track.lessons.findIndex((l) => l.id === id)

  // chapters auto-open around the current lesson; the first not-done
  // chapter also opens so the map opens onto "where do I go next"
  const openAt = useMemo(() => {
    const set = new Set<number>()
    const cur = data.chapters.findIndex((c) => c.entries.some((e) => e.current))
    if (cur >= 0) set.add(cur)
    const nextIdx = data.chapters.findIndex((c) => c.doneCount < c.total)
    if (nextIdx >= 0) set.add(nextIdx)
    if (set.size === 0 && data.chapters.length) set.add(0)
    return set
  }, [data])

  const [openChs, setOpenChs] = useState<Set<number>>(openAt)
  const [prevOpen, setPrevOpen] = useState(openAt)
  if (openAt !== prevOpen) {
    setPrevOpen(openAt)
    setOpenChs((s) => {
      const n = new Set(s)
      openAt.forEach((i) => n.add(i))
      return n
    })
  }
  const toggleCh = (i: number) => setOpenChs((s) => {
    const n = new Set(s)
    if (n.has(i)) n.delete(i); else n.add(i)
    return n
  })

  return (
    <div className="g-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-sd-line/80 pb-3">
        <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-sd-sec">
          <BookOpen className="h-4 w-4 text-sd-cobalt-deep" /> Course Map
        </span>
        <span className="font-mono text-[10px] tabular-nums text-sd-sec-dim">
          {data.chaptersDone}/{data.totalChapters} chapters · {data.lessonsDone}/{data.lessonCount} lessons
        </span>
        <button
          onClick={() => setOpenChs(openChs.size === data.chapters.length ? new Set() : new Set(data.chapters.map((_, i) => i)))}
          className="ml-auto rounded-md border border-sd-line-soft bg-sd-surface/70 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-sec transition-colors hover:border-sd-sec-mid hover:text-sd-ink-2"
        >
          {openChs.size === data.chapters.length ? 'Collapse all' : 'Expand all'}
        </button>
      </div>

      <div className="mt-1">
        {data.chapters.map((c) => {
          const open = openChs.has(c.n - 1)
          return (
            <div key={c.id}>
              <button
                onClick={() => toggleCh(c.n - 1)}
                className="flex w-full items-center gap-3 rounded-lg px-1 py-2.5 text-left transition-colors hover:bg-sd-surface/50"
                aria-expanded={open}
              >
                <span aria-hidden className={cn('font-mono text-[13px] font-bold tabular-nums', c.doneCount === c.total && labDone(c) ? 'text-sd-mint' : 'text-sd-sec-dim')}>
                  {String(c.n).padStart(2, '0')} ·
                </span>
                <span className={cn('min-w-0 flex-1 truncate text-[13px] font-semibold',
                  c.doneCount === c.total ? 'text-sd-mint-text' : 'text-sd-ink-2')}>
                  {c.title.replace(/^M\d+ — /, '')}
                </span>
                {/* chapter progress — lessons read + lab passed, mini-bar */}
                <span aria-hidden className="hidden h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-sd-line sm:block">
                  <span
                    className={cn('block h-full rounded-full transition-all duration-500',
                      c.doneCount === c.total ? 'bg-sd-mint' : 'bg-sd-cobalt-deep')}
                    style={{ width: `${chapterPct(c)}%` }}
                  />
                </span>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-sd-sec-mid">
                  {c.doneCount}/{c.total}
                </span>
                <ChevronDown className={cn('h-3.5 w-3.5 shrink-0 text-sd-sec-dim transition-transform', open && 'rotate-180')} />
              </button>
              <div className={cn('acc-grid', open && 'open')}>
                <div className="acc-clip">
                  <div className="ml-1 space-y-1 border-l border-sd-line/80 pl-4 pb-3">
                    {c.entries.map((e) => (
                      <EntryRow key={e.kind === 'lesson' ? `lesson-${e.id}` : `lab-${e.id}`} e={e} lessonIndexOf={lessonIndexOf} onOpenLesson={onOpenLesson} onOpenLab={onOpenLab} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** one Lesson/Lab row (shared by the full map and the compact rail) */
function EntryRow({ e, lessonIndexOf, onOpenLesson, onOpenLab }: {
  e: MapEntry
  lessonIndexOf: (id: string) => number
  onOpenLesson: (i: number) => void
  onOpenLab: (moduleId: string) => void
}) {
  if (e.kind === 'lesson') {
    const li = lessonIndexOf(e.id)
    return (
      <button
        onClick={() => onOpenLesson(li)}
        className={cn(
          'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[9px] text-left transition-colors max-lg:py-2.5',
          e.current ? 'bg-sd-cobalt/15' : 'hover:bg-sd-surface/70',
        )}
      >
        <span aria-hidden className="w-5 shrink-0 text-right font-mono text-[11px] tabular-nums text-sd-sec-dim">{e.n}</span>
        {e.done ? (
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sd-mint" />
        ) : e.current ? (
          <Play className="h-3.5 w-3.5 shrink-0 fill-current text-sd-cobalt-deep" />
        ) : (
          <Circle className="h-3.5 w-3.5 shrink-0 text-sd-sec-dim dark:text-sd-sec-strong" />
        )}
        <EntryKindBadge kind={e.kind} />
        <span className={cn('min-w-0 flex-1 truncate text-[13px] leading-snug',
          e.current ? 'font-semibold text-sd-cobalt-pale' : e.done ? 'text-sd-sec-mid' : 'text-sd-sec-strong')}>
          {e.title}
        </span>
        <span className="shrink-0 font-mono text-[10px] text-sd-sec-dim">{e.mins}m</span>
      </button>
    )
  }
  return (
    <button
      onClick={() => onOpenLab(e.id)}
      className="flex w-full items-center gap-2.5 rounded-lg border border-sd-cobalt/20 bg-sd-cobalt/[0.06] px-2.5 py-[9px] text-left transition-colors hover:border-sd-cobalt/40 hover:bg-sd-cobalt/10 max-lg:py-2.5"
    >
      <span aria-hidden className="w-5 shrink-0" />
      {e.done ? (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sd-cobalt-fixed-text" aria-label="lab passed" />
      ) : null}
      <EntryKindBadge kind={e.kind} />
      <span className={cn('min-w-0 flex-1 truncate text-[13px] font-medium leading-snug',
        e.done ? 'text-sd-cobalt-fixed/90' : 'text-sd-cobalt-fixed/90')}>
        {e.title}
      </span>
      {e.done ? (
        <span className="shrink-0 rounded-md border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-px font-mono text-[9px] font-bold uppercase tracking-wide text-sd-cobalt-fixed-text">passed</span>
      ) : (
        <Plus className="h-3.5 w-3.5 shrink-0 text-sd-cobalt-mid/70" aria-label="open the lab" />
      )}
    </button>
  )
}

/**
 * CourseMapRail — the compact always-visible chapter strip for the
 * lesson studio's right rail (2xl) and the course contents drawer.
 * Rows are the same EntryRow, but chapters render flat (no accordion)
 * to keep the rail short and scannable.
 */
export function CourseMapRail({
  track,
  extras,
  done,
  currentLessonId,
  scores,
  onOpenLesson,
  onOpenLab,
  maxChapters,
}: {
  track: AcademyTrack
  extras?: TrackExtras
  done: string[]
  currentLessonId?: string
  scores?: Record<string, number>
  onOpenLesson: (i: number) => void
  onOpenLab: (moduleId: string) => void
  maxChapters?: number
}) {
  const data = useMemo(
    () => buildCourseMap(track, extras ?? trackExtras(track.code), done, currentLessonId, scores),
    [track, extras, done, currentLessonId, scores],
  )
  const lessonIndexOf = (id: string) => track.lessons.findIndex((l) => l.id === id)
  const chapters = maxChapters ? data.chapters.slice(0, maxChapters) : data.chapters
  return (
    <div className="g-card p-3">
      <div className="flex items-center gap-2 px-1 pb-2 text-[9px] font-bold uppercase tracking-[0.16em] text-sd-sec-dim">
        <BookOpen className="h-3.5 w-3.5 text-sd-cobalt-deep" /> course map
        <span className="ml-auto font-mono tabular-nums text-sd-sec-mid">{data.chaptersDone}/{data.totalChapters}</span>
      </div>
      <div className="max-h-[40vh] space-y-2 overflow-y-auto pr-1 [&>div]:max-h-full">
        {chapters.map((c) => (
          <div key={c.id}>
            <div className="flex items-center gap-2 px-1">
              <span aria-hidden className="font-mono text-[10px] font-bold tabular-nums text-sd-sec-dim">{String(c.n).padStart(2, '0')} ·</span>
              <span className={cn('min-w-0 flex-1 truncate text-[10px] font-bold uppercase tracking-wider',
                c.doneCount === c.total ? 'text-sd-mint' : 'text-sd-sec-mid')}>
                {c.title.replace(/^M\d+ — /, '')}
              </span>
              <span className="font-mono text-[9px] tabular-nums text-sd-sec-dim">{c.doneCount}/{c.total}</span>
            </div>
            <div className="mt-1 space-y-0.5">
              {c.entries.map((e) => (
                <EntryRow key={e.kind === 'lesson' ? `lesson-${e.id}` : `lab-${e.id}`} e={e} lessonIndexOf={lessonIndexOf} onOpenLesson={onOpenLesson} onOpenLab={onOpenLab} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}


