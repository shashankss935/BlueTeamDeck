'use client'

// ============================================================
// CyberRange SOC — Academy 6.0 · course navigator
// The curriculum sidebar of the Lesson Studio. Redesigned:
//   • viewport-height scroll area (was a cramped 42vh box)
//   • module groups as collapsible sections with per-module
//     progress and KC / rewind status dots
//   • current lesson marked with an accent rail
//   • compact identity header + 3-stat progress strip
//   • certification card pinned to the bottom
// Jump contract unchanged: onJump(lessonIndex).
// ============================================================

import { useMemo, useState } from 'react'
import type { AcademyTrack } from '@/lib/soc/academy-types'
import type { TrackExtras } from '@/lib/soc/academy-modules'
import { examMetaById, examKeyById, passMarkById, isExamPassedById, type ExamId } from '@/lib/soc/academy-exam-registry'
import { lessonKcKey, rewindKey } from '@/lib/soc/academy-quiz-types'
import { CheckCircle2, ChevronDown, Circle, Medal, Play, Puzzle, Route, Award, FileSignature } from 'lucide-react'
import { cn } from '@/lib/utils'
import { KC_PASS, REWIND_PASS, Ring, TIER_STYLES } from './bits'
import { Badge } from '@/components/ui/badge'

export function CourseNavigator({ track, extras, lessonIdx, done, scores, onJump, onOpenExam }: {
  track: AcademyTrack
  extras: TrackExtras | undefined
  lessonIdx: number
  done: string[]
  scores: Record<string, number>
  onJump: (i: number) => void
  onOpenExam: (id: ExamId) => void
}) {
  const exam = track.examId ? examMetaById(track.examId) : undefined
  const lessonsDone = track.lessons.filter((l) => done.includes(l.id)).length
  const kcsDone = track.lessons.filter((l) => (scores[lessonKcKey(l.id)] ?? 0) >= KC_PASS).length
  const rewindsDone = extras ? extras.modules.filter((m) => (scores[rewindKey(m.id)] ?? 0) >= REWIND_PASS).length : 0

  // modules auto-open around the current lesson; others stay collapsed on desktop
  const currentModuleIdx = useMemo(() => {
    if (!extras) return -1
    const id = track.lessons[lessonIdx]?.id
    return extras.modules.findIndex((m) => m.lessonIds.includes(id))
  }, [extras, track, lessonIdx])
  const [openMods, setOpenMods] = useState<Set<number>>(() => new Set([currentModuleIdx]))
  const toggleMod = (i: number) => setOpenMods((s) => {
    const n = new Set(s)
    if (n.has(i)) n.delete(i); else n.add(i)
    return n
  })

  // lesson navigation (prev/next/jump) always reveals the module it lands on —
  // adjusted during render (not in an effect) to avoid cascading renders
  const [prevModIdx, setPrevModIdx] = useState(currentModuleIdx)
  if (currentModuleIdx !== prevModIdx) {
    setPrevModIdx(currentModuleIdx)
    if (currentModuleIdx >= 0) setOpenMods((s) => (s.has(currentModuleIdx) ? s : new Set(s).add(currentModuleIdx)))
  }

  return (
    <div className="flex max-h-[calc(100vh-108px)] flex-col overflow-hidden rounded-2xl border border-sd-line bg-sd-surface/50">
      {/* identity + progress */}
      <div className="shrink-0 border-b border-sd-line bg-gradient-to-br from-sd-cobalt/[0.08] to-transparent p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md border border-sd-line-soft bg-sd-line/80 px-1.5 py-px font-mono text-[10px] font-bold text-sd-cobalt-text">{track.code}</span>
              <Badge variant="outline" className={cn('border text-[8.5px] uppercase', TIER_STYLES[track.tier])}>{track.tier}</Badge>
            </div>
            <h3 className="mt-1.5 line-clamp-2 text-[13px] font-bold leading-snug text-sd-ink">{track.name}</h3>
          </div>
          <Ring value={(lessonsDone / track.lessons.length) * 100} size={58} stroke={5.5} label="read" />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {[
            { v: `${lessonsDone}/${track.lessons.length}`, l: 'lessons' },
            { v: `${kcsDone}/${track.lessons.length}`, l: 'checks' },
            { v: `${rewindsDone}/${extras?.modules.length ?? 0}`, l: 'rewinds' },
          ].map((s) => (
            <div key={s.l} className="rounded-lg border border-sd-line bg-sd-base/40 px-1 py-1.5 text-center">
              <div className="font-mono text-[11px] font-bold tabular-nums text-sd-ink-2">{s.v}</div>
              <div className="text-[8px] font-bold uppercase tracking-wider text-sd-sec-dim">{s.l}</div>
            </div>
          ))}
        </div>
      </div>

      {/* curriculum map */}
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {(extras?.modules ?? []).map((mod, mi) => {
          const modLessonsDone = mod.lessonIds.filter((id) => done.includes(id)).length
          const modKcOk = mod.lessonIds.every((id) => (scores[lessonKcKey(id)] ?? 0) >= KC_PASS)
          const modRewindOk = (scores[rewindKey(mod.id)] ?? 0) >= REWIND_PASS
          const open = openMods.has(mi)
          const holdsCurrent = currentModuleIdx === mi
          return (
            <div key={mod.id} className={cn('mb-1 rounded-xl transition-colors', holdsCurrent ? 'bg-sd-cobalt/[0.06] ring-1 ring-inset ring-sd-cobalt/20' : 'bg-sd-base/40')}>
              <button
                onClick={() => toggleMod(mi)}
                className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="shrink-0 rounded bg-sd-line/80 px-1 py-px font-mono text-[8.5px] font-bold text-sd-sec">M{mi + 1}</span>
                  <span className={cn('truncate text-[10px] font-bold uppercase tracking-wider', holdsCurrent ? 'text-sd-cobalt-text' : 'text-sd-sec-mid')}>{mod.title}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="font-mono text-[9px] tabular-nums text-sd-sec-dim">{modLessonsDone}/{mod.lessonIds.length}</span>
                  {modKcOk ? <CheckCircle2 className="h-3 w-3 text-sd-cobalt-deep" aria-label="all knowledge checks passed" /> : null}
                  {modRewindOk ? <CheckCircle2 className="h-3 w-3 text-sd-mint" aria-label="rewind passed" /> : null}
                  <ChevronDown className={cn('h-3 w-3 text-sd-sec-dim transition-transform', open && 'rotate-180')} />
                </span>
              </button>
              {open ? (
                <div className="pb-1.5">
                  {mod.lessonIds.map((id) => {
                    const i = track.lessons.findIndex((l) => l.id === id)
                    if (i < 0) return null
                    const isDone = done.includes(id)
                    const isCurrent = lessonIdx === i
                    const kcOk = (scores[lessonKcKey(id)] ?? 0) >= KC_PASS
                    return (
                      <button
                        key={id}
                        onClick={() => onJump(i)}
                        className={cn(
                          'group relative flex w-full items-center gap-2 rounded-lg px-2.5 py-[7px] text-left transition-colors',
                          isCurrent ? 'bg-sd-cobalt/15' : 'hover:bg-sd-surface/70',
                        )}
                      >
                        {isCurrent ? <span aria-hidden className="absolute left-0 top-1 bottom-1 w-[3px] rounded-full bg-sd-cobalt-deep" /> : null}
                        {isDone ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sd-mint" />
                        ) : isCurrent ? (
                          <Play className="h-3.5 w-3.5 shrink-0 fill-current text-sd-cobalt-deep" />
                        ) : (
                          <Circle className="h-3.5 w-3.5 shrink-0 text-sd-line-soft" />
                        )}
                        <span className={cn(
                          'flex-1 truncate text-[11.5px] leading-snug',
                          isCurrent ? 'font-semibold text-sd-cobalt-pale' : isDone ? 'text-sd-sec-mid' : 'text-sd-sec-strong',
                        )}>
                          <span className="mr-1.5 font-mono text-[9px] text-sd-sec-dim">{String(i + 1).padStart(2, '0')}</span>
                          {track.lessons[i].title}
                        </span>
                        {kcOk && !isCurrent ? <CheckCircle2 className="h-3 w-3 shrink-0 text-sd-cobalt-deep/60" aria-label="knowledge check passed" /> : null}
                        <span className="shrink-0 font-mono text-[9px] text-sd-sec-dim">{track.lessons[i].mins}m</span>
                      </button>
                    )
                  })}
                </div>
              ) : null}
            </div>
          )
        })}

        {/* capstone jump */}
        {extras ? (
          <button
            onClick={() => onJump(track.lessons.length - 1)}
            className={cn(
              'mt-1 flex w-full items-center gap-2 rounded-xl px-2.5 py-2.5 text-left transition-colors',
              lessonIdx === track.lessons.length - 1 ? 'bg-sd-sevcrit-btn-soft/10 ring-1 ring-inset ring-sd-sevcrit-btn-soft/30' : 'bg-sd-base/40 hover:bg-sd-surface/70',
            )}
          >
            <Puzzle className="h-3.5 w-3.5 shrink-0 text-sd-sevcrit" />
            <span className="flex-1 truncate text-[11.5px] font-semibold text-sd-sec-strong">Capstone Challenge</span>
            <span className="shrink-0 rounded bg-sd-sevcrit-btn-soft/15 px-1 py-px text-[8px] font-bold uppercase text-sd-sevcrit">final</span>
          </button>
        ) : null}
      </div>

      {/* certification card */}
      {exam ? (
        <button
          onClick={() => onOpenExam(exam.id)}
          className="group flex shrink-0 items-center justify-between gap-2 border-t border-sd-line bg-sd-base/50 p-3.5 text-left transition-colors hover:bg-sd-surface/70"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">
              <Medal className="h-3 w-3 text-sd-cobalt-deep" /> certification
            </div>
            <div className="truncate text-[11.5px] font-bold text-sd-ink-2 group-hover:text-sd-cobalt-pale">{exam.name}</div>
            <div className="text-[9.5px] text-sd-sec-dim">
              {exam.count} questions · pass {passMarkById(exam.id)}
              {scores[examKeyById(exam.id)] != null ? ` · best ${scores[examKeyById(exam.id)]}/${exam.count}` : ''}
            </div>
          </div>
          {isExamPassedById(exam.id, scores[examKeyById(exam.id)]) ? (
            <span className="flex shrink-0 items-center gap-1 rounded-md bg-sd-mint/15 px-2 py-1 text-[9px] font-bold uppercase text-sd-mint-text">
              <Award className="h-3 w-3" /> certified
            </span>
          ) : (
            <span className="flex shrink-0 items-center gap-1 rounded-md bg-sd-sevhigh-btn/15 px-2 py-1 text-[9px] font-bold uppercase text-sd-sevhigh">
              <FileSignature className="h-3 w-3" /> take exam
            </span>
          )}
        </button>
      ) : null}
    </div>
  )
}
