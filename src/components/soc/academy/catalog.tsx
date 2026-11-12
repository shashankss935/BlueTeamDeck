'use client'

// ============================================================
// CyberRange SOC — Academy 6.0 · catalog surfaces
// The Academy home tabs, redesigned:
//   • PathsTab / PathCard / PathConsole — role-first study plans
//   • CourseCard — tier spine, facts row, next-lesson CTA
//   • ExamCenter / ExamCard — certificate wallet + exams
//   • Glossary — searchable, categorized, cross-linked terms
// All progress math routes through the shared bits (pathStatus)
// and the server-backed progress store — nothing self-reported.
// ============================================================

import { useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { ACADEMY_TRACKS, TOTAL_LESSONS, trackByCode } from '@/lib/soc/academy-curriculum'
import { trackExtras } from '@/lib/soc/academy-modules'
import { courseStatus } from '@/lib/soc/academy-progress'
import {
  EXAM_CATALOG, CAREER_EXAMS, SPECIALIST_EXAMS,
  examKeyById, passMarkById, isExamPassedById, type ExamId, type AcademyExamMeta,
} from '@/lib/soc/academy-exam-registry'
import { CAREER_PATHS, type CareerPath, type PathStep } from '@/lib/soc/academy-paths'
import { FIELD_GLOSSARY } from '@/lib/soc/academy-glossary'
import { GLOSSARY_CATS, type GlossaryCat } from '@/lib/soc/academy-types'
import { Panel, KpiCard } from '../bits'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { pathStatus, PATH_ACCENTS, Ring, TIER_STYLES } from './bits'
import {
  ArrowRight, Award, BookOpen, BookMarked, CheckCircle2, ChevronRight, Compass,
  FileSignature, Flag, Layers, Map as MapIcon, Medal, Milestone, Route, Search,
  Sparkles, Target, Trophy,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ---------- shared path progress (client-safe mirror) ----------
interface PathStepState { step: PathStep; kind: 'course' | 'exam' | 'practice'; done: boolean; pct: number | null; sub: string }

function pathStepState(step: PathStep, done: string[], scores: Record<string, number>): PathStepState {
  if (step.kind === 'course' && step.ref) {
    const track = trackByCode(step.ref)
    if (!track) return { step, kind: 'course', done: false, pct: 0, sub: 'course unavailable' }
    const st = courseStatus(track, { lessonsDone: done, quizScores: scores })
    const cap = st.capstone.required ? (st.capstone.passed ? 'capstone passed' : 'capstone pending') : null
    const sub = `${st.modulesComplete}/${st.modules.length} modules${cap ? ` · ${cap}` : ''} · exam ${st.examPassed ? 'passed' : 'pending'}`
    return { step, kind: 'course', done: st.complete, pct: st.pct, sub }
  }
  if (step.kind === 'exam' && step.ref) {
    const id = step.ref as ExamId
    const best = scores[examKeyById(id)]
    const passed = isExamPassedById(id, best)
    const need = passMarkById(id)
    const count = EXAM_CATALOG.find((e) => e.id === id)?.count ?? 0
    const passPct = EXAM_CATALOG.find((e) => e.id === id)?.passPct ?? 0.7
    const pct = passed ? 100 : best != null && need > 0 ? Math.min(99, Math.round((best / need) * 100)) : 0
    const sub = best != null ? `best ${best}/${count} · pass ${need}` : `${count} questions · pass ${need} (${Math.round(passPct * 100)}%)`
    return { step, kind: 'exam', done: passed, pct, sub }
  }
  return { step, kind: 'practice', done: false, pct: null, sub: '' }
}

function pathProgress(p: CareerPath, done: string[], scores: Record<string, number>): { pct: number; complete: boolean; steps: PathStepState[] } {
  const steps = p.steps.map((s) => pathStepState(s, done, scores))
  const tracked = steps.filter((s) => s.pct != null)
  const pct = tracked.length ? Math.round(tracked.reduce((acc, s) => acc + (s.pct ?? 0), 0) / tracked.length) : 0
  const complete = tracked.length > 0 && tracked.every((s) => s.done)
  return { pct, complete, steps }
}

// ============================================================
// Career Paths tab
// ============================================================

export function PathsTab({ done, scores, onOpenPath }: { done: string[]; scores: Record<string, number>; onOpenPath: (id: string) => void }) {
  const stats = CAREER_PATHS.map((p) => ({ p, ...pathProgress(p, done, scores) }))
  const complete = stats.filter((s) => s.complete).length
  const active = stats.filter((s) => !s.complete && s.pct > 0).length
  const certs = EXAM_CATALOG.filter((e) => isExamPassedById(e.id, scores[examKeyById(e.id)])).length
  const lessonsRead = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.filter((l) => done.includes(l.id)).length, 0)

  return (
    <>
      <div className="rounded-2xl border border-cyan-500/25 bg-gradient-to-r from-cyan-500/10 via-cyan-500/5 to-transparent p-5">
        <div className="flex items-center gap-2 text-[14px] font-bold text-zinc-100">
          <MapIcon className="h-4 w-4 text-cyan-300" /> Pick the job, follow the path
        </div>
        <p className="mt-1.5 max-w-3xl text-[12.5px] leading-relaxed text-zinc-500">
          Seven role-first study plans chaining real courses, practice stations and certification exams — the same order a mentor would assign them.
          Every milestone is measured from your actual platform progress, so the percentage is earned, never self-reported.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard label="Paths complete" value={complete} sub={`of ${CAREER_PATHS.length} role paths`} icon={<Flag className="h-4 w-4 text-cyan-400" />} />
        <KpiCard label="Paths in progress" value={active} sub="started but unfinished" icon={<Compass className="h-4 w-4 text-teal-300" />} />
        <KpiCard label="Certifications earned" value={certs} sub={`of ${EXAM_CATALOG.length} exams in the program`} icon={<Award className="h-4 w-4 text-amber-300" />} />
        <KpiCard label="Lessons read" value={lessonsRead} sub={`of ${TOTAL_LESSONS} across the curriculum`} icon={<BookOpen className="h-4 w-4 text-violet-300" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {stats.map(({ p, pct, complete: c }) => (
          <PathCard key={p.id} path={p} pct={pct} complete={c} onOpen={() => onOpenPath(p.id)} />
        ))}
      </div>
    </>
  )
}

function PathCard({ path, pct, complete, onOpen }: { path: CareerPath; pct: number; complete: boolean; onOpen: () => void }) {
  const a = PATH_ACCENTS[path.accent]
  const certs = path.steps.filter((s) => s.kind === 'exam').length
  const drills = path.steps.filter((s) => s.kind === 'practice').length

  return (
    <button
      onClick={onOpen}
      className={cn(
        'group card-hover relative flex flex-col overflow-hidden rounded-2xl border p-5 text-left',
        complete ? 'border-teal-500/30 bg-teal-500/5' : cn('border-zinc-800 bg-zinc-900/50', a.border),
      )}
    >
      <span aria-hidden className={cn('absolute inset-y-0 left-0 w-[3px]',
        complete ? 'bg-teal-400/70' : a.bar)} />

      <div className="flex items-start justify-between gap-3 pl-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md border border-zinc-700 bg-zinc-800/80 px-1.5 py-px font-mono text-[10px] font-bold text-zinc-300">{path.code}</span>
            <Badge variant="outline" className={cn('border text-[9px] uppercase', a.chip)}>{certs} cert{certs > 1 ? 's' : ''}</Badge>
            {drills > 0 ? <Badge variant="outline" className="border-zinc-700 bg-zinc-800/60 text-[9px] uppercase text-zinc-400">{drills} drill{drills > 1 ? 's' : ''}</Badge> : null}
            {complete ? <Badge variant="outline" className="border border-teal-500/40 bg-teal-500/10 text-[9px] uppercase text-teal-300">COMPLETE</Badge> : null}
          </div>
          <h3 className="mt-2 text-[15.5px] font-bold leading-snug text-zinc-100 group-hover:text-cyan-200">{path.name}</h3>
          <p className="mt-1 text-[12px] leading-relaxed text-zinc-500">{path.tagline}</p>
        </div>
        <Ring value={pct} size={60} stroke={5.5} label="path" />
      </div>

      <div className="mt-3 space-y-1.5 pl-2 text-[11px] leading-relaxed text-zinc-500">
        <div className="flex items-start gap-2">
          <Target className="mt-0.5 h-3 w-3 shrink-0 text-zinc-600" />
          <span className="line-clamp-2">{path.outcome}</span>
        </div>
        <div className="flex items-start gap-2">
          <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-zinc-600" />
          <span className="line-clamp-1">{path.outcomeRoles.slice(0, 3).join(' · ')}</span>
        </div>
      </div>

      <div className="flex-1" />

      <div className="mt-3 rounded-xl border border-zinc-800/80 bg-zinc-950/40 p-3 pl-4">
        <div className="mb-1.5 flex flex-wrap justify-between gap-1 text-[10px] text-zinc-500">
          <span>{path.steps.length} milestones · {path.skills.length} skills</span>
          <span className="font-mono">{pct}%</span>
        </div>
        <Progress value={pct} className={cn('h-1.5 bg-zinc-800', complete && '[&>div]:bg-teal-500')} />
        <div className="mt-1.5 flex flex-wrap justify-between gap-1 text-[9.5px] text-zinc-600">
          <span className="font-mono">{path.steps.filter((s) => s.kind === 'course').map((s) => s.ref).join(' · ')}</span>
          <span>{complete ? 'review any milestone' : 'open for the full plan'}</span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-end pl-2">
        <span className={cn('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] font-bold text-zinc-950 transition-transform group-hover:translate-x-0.5', complete ? 'bg-teal-500' : a.bar)}>
          {complete ? 'Review path' : pct > 0 ? 'Continue path' : 'Start path'}
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  )
}

// ============================================================
// Path console (detail)
// ============================================================

export function PathConsole({ path, onBack, onOpenCourse, onOpenExam }: {
  path: CareerPath
  onBack: () => void
  onOpenCourse: (code: string) => void
  onOpenExam: (id: ExamId) => void
}) {
  const { progress, setView } = useSoc()
  const done = progress?.lessonsDone ?? []
  const scores = progress?.quizScores ?? {}
  const { pct, complete, steps } = pathProgress(path, done, scores)
  const a = PATH_ACCENTS[path.accent]
  const nextStep = steps.find((s) => !s.done)

  return (
    <div className="space-y-4">
      <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
        <ChevronRight className="mr-1 h-3.5 w-3.5 rotate-180" /> Career Paths
      </Button>

      {/* hero */}
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md border border-zinc-700 bg-zinc-800/80 px-1.5 py-px font-mono text-[10px] font-bold text-zinc-300">{path.code}</span>
              <Badge variant="outline" className={cn('border text-[9px] uppercase', a.chip)}>{complete ? 'path complete' : `${pct}% earned`}</Badge>
            </div>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-zinc-100">{path.name}</h1>
            <p className="mt-1 text-[13px] text-zinc-400">{path.tagline}</p>
            <p className="mt-2.5 text-[12.5px] leading-relaxed text-zinc-500"><span className="font-semibold text-zinc-300">Outcome:</span> {path.outcome}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {path.outcomeRoles.map((r) => (
                <span key={r} className="rounded-md border border-zinc-700 bg-zinc-800/60 px-2 py-0.5 text-[10.5px] text-zinc-300">{r}</span>
              ))}
            </div>
            <p className="mt-2.5 text-[12px] leading-relaxed text-zinc-500"><span className="font-semibold text-zinc-300">Who it is for:</span> {path.audience}</p>
          </div>
          <Ring value={pct} size={88} stroke={7} label="path" />
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* milestones */}
        <div className="space-y-3 lg:col-span-2">
          <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold text-zinc-100">
            <Route className="h-4 w-4 text-cyan-400" /> Milestones
            <span className="text-[10.5px] font-normal text-zinc-600">in order — each measured from real progress</span>
          </h2>
          {steps.map((s, i) => {
            const isNext = nextStep === s && !complete
            return (
              <div key={i} className={cn('rounded-2xl border p-4',
                s.done ? 'border-teal-500/30 bg-teal-500/5' : isNext ? 'border-cyan-500/40 bg-cyan-500/5' : 'border-zinc-800 bg-zinc-900/50')}>
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono text-[12px] font-bold',
                      s.done ? 'bg-teal-500 text-zinc-950' : isNext ? 'bg-cyan-500 text-zinc-950' : 'bg-zinc-800 text-zinc-400')}>
                      {s.done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[13.5px] font-bold text-zinc-100">{s.step.label}</div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                        {s.kind === 'course' ? 'course' : s.kind === 'exam' ? 'certification exam' : 'practice station'}
                        {s.step.viewLabel ? ` · ${s.step.viewLabel}` : ''}
                      </div>
                    </div>
                  </div>
                  {s.kind === 'course' && s.step.ref ? (
                    <Button size="sm" variant="outline" className="h-8 shrink-0 border-zinc-700 bg-zinc-900 px-2.5 text-[11px] hover:text-zinc-100" onClick={() => onOpenCourse(s.step.ref!)}>
                      Open course <ArrowRight className="ml-1.5 h-3 w-3" />
                    </Button>
                  ) : s.kind === 'exam' && s.step.ref ? (
                    <Button size="sm" variant="outline" className="h-8 shrink-0 border-zinc-700 bg-zinc-900 px-2.5 text-[11px] hover:text-zinc-100" onClick={() => onOpenExam(s.step.ref as ExamId)}>
                      Open exam <ArrowRight className="ml-1.5 h-3 w-3" />
                    </Button>
                  ) : s.step.view ? (
                    <Button size="sm" variant="outline" className="h-8 shrink-0 border-zinc-700 bg-zinc-900 px-2.5 text-[11px] hover:text-zinc-100" onClick={() => setView(s.step.view!)}>
                      Open station <ArrowRight className="ml-1.5 h-3 w-3" />
                    </Button>
                  ) : null}
                </div>
                <p className="mt-2.5 text-[12px] leading-relaxed text-zinc-500">{s.step.detail}</p>
                {s.sub ? <p className="mt-2 font-mono text-[10.5px] text-zinc-600">{s.sub}</p> : null}
                {s.pct != null ? <Progress value={s.pct} className={cn('mt-2.5 h-1 bg-zinc-800', s.done && '[&>div]:bg-teal-500')} /> : null}
              </div>
            )
          })}
        </div>

        {/* skills + method */}
        <div className="space-y-4">
          <Panel>
            <h3 className="flex items-center gap-2 text-[13px] font-bold text-zinc-100">
              <BookMarked className="h-4 w-4 text-cyan-400" /> Skills you can defend in an interview
            </h3>
            <ul className="mt-3 space-y-2">
              {path.skills.map((sk) => (
                <li key={sk} className="flex items-start gap-2.5 text-[12px] leading-relaxed text-zinc-400">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-400/80" />
                  {sk}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <h3 className="flex items-center gap-2 text-[13px] font-bold text-zinc-100">
              <Compass className="h-4 w-4 text-cyan-400" /> How progress is measured
            </h3>
            <p className="mt-2.5 text-[12px] leading-relaxed text-zinc-500">
              Course milestones read the real course state — lessons read, knowledge checks passed, module labs, capstone and final assessment.
              Exam milestones read your best server-graded score. Practice stations are drills without a score: open them and put the reps in.
              Nothing on this page is self-reported.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// Course card (catalog)
// ============================================================

export function CourseCard({ track, done, scores, onOpen }: {
  track: (typeof ACADEMY_TRACKS)[number]
  done: string[]
  scores: Record<string, number>
  onOpen: () => void
}) {
  const extras = trackExtras(track.code)
  const st = pathStatus(track, extras, done, scores)
  const lessonsDone = track.lessons.filter((l) => done.includes(l.id)).length
  const mins = track.lessons.reduce((s, l) => s + l.mins, 0)
  const modulesN = extras?.modules.length ?? 0
  const exam = track.examId ? EXAM_CATALOG.find((e) => e.id === track.examId) : undefined
  const certified = exam ? isExamPassedById(exam.id, scores[examKeyById(exam.id)]) : false
  const nextLesson = track.lessons.find((l) => !done.includes(l.id))
  const tierBar = track.tier === 'L1' ? 'bg-teal-400/70' : track.tier === 'L2' ? 'bg-amber-400/70' : track.tier === 'L3' ? 'bg-red-400/70' : 'bg-sky-400/70'

  return (
    <button
      onClick={onOpen}
      className={cn(
        'card-hover group relative flex flex-col overflow-hidden rounded-2xl border p-5 pl-6 text-left',
        st.complete ? 'border-teal-500/30 bg-teal-500/5' : 'border-zinc-800 bg-zinc-900/50 hover:border-cyan-500/40',
      )}
    >
      <span aria-hidden className={cn('absolute inset-y-0 left-0 w-[3px]', st.complete ? 'bg-teal-400/70' : tierBar)} />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md border border-zinc-700 bg-zinc-800/80 px-1.5 py-px font-mono text-[10px] font-bold text-cyan-300">{track.code}</span>
            <Badge variant="outline" className={cn('border text-[9px] uppercase', TIER_STYLES[track.tier])}>{track.tier}</Badge>
            {st.complete ? <Badge variant="outline" className="border border-teal-500/40 bg-teal-500/10 text-[9px] uppercase text-teal-300">COMPLETE</Badge> : null}
            {certified ? <Badge variant="outline" className="border border-teal-500/40 bg-teal-500/10 text-[9px] uppercase text-teal-300">CERTIFIED</Badge> : null}
          </div>
          <h3 className="mt-2 text-[16px] font-bold leading-snug text-zinc-100 group-hover:text-cyan-200">{track.name}</h3>
          <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-zinc-500">{track.blurb}</p>
        </div>
        <Ring value={(lessonsDone / track.lessons.length) * 100} size={60} stroke={5.5} label="read" />
      </div>

      {/* course facts */}
      <div className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] leading-relaxed text-zinc-500 sm:grid-cols-3">
        <div className="flex items-center gap-1.5">
          <Target className="h-3 w-3 shrink-0 text-zinc-600" />
          <span className="truncate font-semibold text-zinc-400" title={track.meta.difficulty}>{track.meta.difficulty}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Milestone className="h-3 w-3 shrink-0 text-zinc-600" />
          <span className="truncate" title={track.meta.prerequisites}>{modulesN} modules · {track.lessons.length} lessons</span>
        </div>
        <div className="hidden items-center gap-1.5 sm:flex">
          <Medal className="h-3 w-3 shrink-0 text-zinc-600" />
          <span className="truncate" title={track.meta.certificate}>~{mins} min · {track.meta.certificate}</span>
        </div>
      </div>

      <div className="flex-1" />

      {/* progress block */}
      <div className="mt-4 rounded-xl border border-zinc-800/80 bg-zinc-950/40 p-3">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px] text-zinc-500">
          <span>lesson → check → rewind → lab → capstone → cert</span>
          <span className="font-mono">{lessonsDone}/{track.lessons.length} read</span>
        </div>
        <Progress value={(lessonsDone / track.lessons.length) * 100} className="h-1.5 bg-zinc-800" />
        <div className="mt-1.5 flex flex-wrap justify-between gap-1 text-[9.5px] text-zinc-600">
          <span>checks {st.kcsPassed}/{track.lessons.length} · rewinds {st.rewindsPassed}/{modulesN}</span>
          <span>{exam ? `certifies via ${exam.difficulty} exam` : 'specialist elective'}</span>
        </div>
      </div>

      {/* CTA */}
      <div className="mt-3.5 flex items-center justify-between">
        <span className="truncate text-[11px] text-zinc-600">
          {nextLesson ? <>next: <span className="text-zinc-400">{nextLesson.title}</span></> : 'every lesson read'}
        </span>
        <span className="flex shrink-0 items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-[11.5px] font-bold text-zinc-950 transition-transform group-hover:translate-x-0.5">
          {st.complete ? 'Review course' : lessonsDone > 0 ? 'Continue' : 'Start course'}
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  )
}

// ============================================================
// Exam center
// ============================================================

function ExamCard({ exam, scores, readiness, onOpen }: {
  exam: AcademyExamMeta
  scores: Record<string, number>
  readiness: number | null
  onOpen: () => void
}) {
  const best = scores[examKeyById(exam.id)]
  const certified = isExamPassedById(exam.id, best)
  return (
    <button
      onClick={onOpen}
      className={cn(
        'card-hover group flex flex-col rounded-2xl border p-4 text-left',
        certified ? 'border-teal-500/30 bg-teal-500/5' : 'border-zinc-800 bg-zinc-900/50 hover:border-amber-500/40',
      )}
    >
      <div className="flex items-start justify-between">
        <FileSignature className={cn('h-5 w-5', certified ? 'text-teal-400' : 'text-zinc-600 group-hover:text-amber-400')} />
        <Badge variant="outline" className={cn('border text-[9px] uppercase', certified ? 'border-teal-500/40 bg-teal-500/10 text-teal-300' : 'border-zinc-700 bg-zinc-800/60 text-zinc-400')}>
          {certified ? 'CERTIFIED' : exam.difficulty}
        </Badge>
      </div>
      <div className="mt-2 text-[14px] font-bold text-zinc-100 group-hover:text-cyan-200">{exam.name}</div>
      <p className="mt-1 line-clamp-3 flex-1 text-[11.5px] leading-relaxed text-zinc-500">{exam.blurb}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        {exam.topics.slice(0, 4).map((t) => (
          <span key={t} className="rounded-md border border-zinc-800 bg-zinc-900 px-1.5 py-px text-[9px] text-zinc-500">{t}</span>
        ))}
        {exam.topics.length > 4 ? <span className="px-1 text-[9px] text-zinc-600">+{exam.topics.length - 4} more</span> : null}
      </div>
      {readiness != null ? (
        <div className="mt-2.5">
          <div className="flex justify-between text-[9.5px] text-zinc-600">
            <span>course readiness</span><span className="font-mono">{readiness}%</span>
          </div>
          <Progress value={readiness} className="mt-1 h-1 bg-zinc-800" />
        </div>
      ) : null}
      <div className="mt-3 flex items-center justify-between border-t border-zinc-800 pt-2.5 text-[10.5px]">
        <span className="text-zinc-600">{exam.count} questions · pass {passMarkById(exam.id)}</span>
        <span className={cn('font-bold', certified ? 'text-teal-400' : best != null ? 'text-amber-400' : 'text-zinc-600')}>
          {certified ? `certified · ${best}/${exam.count}` : best != null ? `best ${best}/${exam.count}` : 'not attempted'}
        </span>
      </div>
    </button>
  )
}

export function ExamCenter({ done, scores, onOpenExam }: { done: string[]; scores: Record<string, number>; onOpenExam: (id: ExamId) => void }) {
  const earned = EXAM_CATALOG.filter((e) => isExamPassedById(e.id, scores[examKeyById(e.id)]))
  const readinessFor = (code: string): number | null => {
    const t = trackByCode(code)
    return t ? courseStatus(t, { lessonsDone: done, quizScores: scores }).pct : null
  }

  return (
    <div className="space-y-5">
      {/* certificate wallet */}
      <Panel>
        <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold text-zinc-100">
          <Award className="h-4 w-4 text-amber-300" /> Certificate wallet
          <span className="text-[10.5px] font-normal text-zinc-600">{earned.length}/{EXAM_CATALOG.length} earned — every certificate is backed by a server-graded score</span>
        </h2>
        {earned.length ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {earned.map((e) => (
              <div key={e.id} className="relative overflow-hidden rounded-xl border border-amber-500/40 bg-gradient-to-br from-amber-500/10 to-transparent p-4">
                <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-amber-400/70" />
                <div className="flex items-center justify-between">
                  <Medal className="h-5 w-5 text-amber-300" />
                  <span className="rounded-md bg-amber-500/15 px-1.5 py-px text-[9px] font-bold uppercase text-amber-300">certified</span>
                </div>
                <div className="mt-2.5 text-[12.5px] font-bold leading-snug text-amber-100">{e.certificate}</div>
                <div className="mt-1 text-[10.5px] text-zinc-500">{e.certifies} · best {scores[examKeyById(e.id)]}/{e.count}</div>
                <div className="text-[9.5px] text-zinc-600">{e.name}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 text-[12px] leading-relaxed text-zinc-500">
            No certificates yet. Pass any exam below at 70% and the certificate lands here — permanently, with the score that earned it.
            Course readiness bars show how close each exam&apos;s curriculum already is to done.
          </p>
        )}
      </Panel>

      {/* career certifications */}
      <div>
        <h2 className="mb-2.5 flex flex-wrap items-center gap-2 text-sm font-bold text-zinc-100">
          <Trophy className="h-4 w-4 text-cyan-400" /> Career certifications
          <span className="text-[10.5px] font-normal text-zinc-600">one gate per level — {CAREER_EXAMS[0]?.count ?? 110} questions each (knowledge + investigation cases), pass at 70%</span>
        </h2>
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {CAREER_EXAMS.map((exam) => (
            <ExamCard key={exam.id} exam={exam} scores={scores} readiness={readinessFor(exam.certifies)} onOpen={() => onOpenExam(exam.id)} />
          ))}
        </div>
      </div>

      {/* specialist assessments */}
      <div>
        <h2 className="mb-2.5 flex flex-wrap items-center gap-2 text-sm font-bold text-zinc-100">
          <Layers className="h-4 w-4 text-violet-300" /> Specialist assessments
          <span className="text-[10.5px] font-normal text-zinc-600">40-question finals for the electives — same 70% bar, same server-side grading</span>
        </h2>
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {SPECIALIST_EXAMS.map((exam) => (
            <ExamCard key={exam.id} exam={exam} scores={scores} readiness={readinessFor(exam.certifies)} onOpen={() => onOpenExam(exam.id)} />
          ))}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// Field glossary
// ============================================================

export function Glossary() {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<'All' | GlossaryCat>('All')

  const catCounts = useMemo(() => {
    const m = new Map<string, number>()
    FIELD_GLOSSARY.forEach((g) => m.set(g.cat, (m.get(g.cat) ?? 0) + 1))
    return m
  }, [])

  const hits = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return FIELD_GLOSSARY.filter((g) =>
      (cat === 'All' || g.cat === cat)
      && (!needle || (g.term + ' ' + g.def).toLowerCase().includes(needle)))
  }, [q, cat])

  // when the search is an exact term, surface its related terms as one-click pivots
  const seeAlso = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return []
    const exact = FIELD_GLOSSARY.find((g) => g.term.toLowerCase() === needle)
    return exact?.related ?? []
  }, [q])

  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold text-zinc-100">
          <BookOpen className="h-4 w-4 text-cyan-400" /> Field Glossary
          <span className="text-[10.5px] font-normal text-zinc-600">{FIELD_GLOSSARY.length} terms · {GLOSSARY_CATS.length} knowledge areas — the vocabulary of the SOC floor</span>
        </h2>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
          <Input
            value={q} onChange={(e) => setQ(e.target.value)} placeholder="search terms…"
            className="h-9 border-zinc-800 bg-zinc-950/60 pl-9 text-[12.5px] text-zinc-200 placeholder:text-zinc-600"
          />
        </div>
      </div>

      {/* category chips */}
      <div className="mt-3.5 flex flex-wrap gap-1.5">
        {(['All', ...GLOSSARY_CATS] as string[]).map((c) => (
          <button
            key={c} onClick={() => setCat(c as 'All' | GlossaryCat)}
            className={cn('rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors',
              cat === c ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-300' : 'border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200')}
          >
            {c}{c === 'All' ? ` · ${FIELD_GLOSSARY.length}` : ` · ${catCounts.get(c) ?? 0}`}
          </button>
        ))}
      </div>

      {/* see-also pivots for an exact term */}
      {seeAlso.length ? (
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/50 p-2.5 text-[11px]">
          <span className="font-bold uppercase tracking-wider text-zinc-500">See also:</span>
          {seeAlso.map((r) => (
            <button key={r} onClick={() => setQ(r)} className="rounded-md border border-cyan-500/30 bg-cyan-500/5 px-2 py-px font-semibold text-cyan-300 hover:border-cyan-500/60">{r}</button>
          ))}
        </div>
      ) : null}

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {hits.map((g) => (
          <div key={g.term} className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-900/40 p-3.5 transition-colors hover:border-zinc-700">
            <div className="flex items-start justify-between gap-2">
              <div className="text-[12px] font-bold text-cyan-300">{g.term}</div>
              <span className="shrink-0 rounded-md bg-zinc-800/80 px-1.5 py-px text-[8.5px] font-semibold uppercase tracking-wide text-zinc-500">{g.cat}</span>
            </div>
            <p className="mt-1.5 flex-1 text-[11.5px] leading-relaxed text-zinc-500">{g.def}</p>
            {g.related?.length ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {g.related.map((r) => (
                  <button key={r} onClick={() => setQ(r)} className="rounded-md border border-zinc-700/70 bg-zinc-800/50 px-1.5 py-px text-[9.5px] font-semibold text-zinc-400 hover:border-cyan-500/40 hover:text-cyan-300">↳ {r}</button>
                ))}
              </div>
            ) : null}
          </div>
        ))}
        {!hits.length ? <p className="col-span-full py-6 text-center text-[13px] text-zinc-600">No glossary terms match &ldquo;{q}&rdquo;{cat !== 'All' ? ` in ${cat}` : ''}.</p> : null}
      </div>
    </Panel>
  )
}
