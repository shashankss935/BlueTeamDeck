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

import { useEffect, useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { ACADEMY_TRACKS, TOTAL_LESSONS, trackByCode } from '@/lib/soc/academy-curriculum'
import { trackExtras } from '@/lib/soc/academy-modules'
import { courseStatus } from '@/lib/soc/academy-progress'
import {
  EXAM_CATALOG, EXAMS_BY_TIER,
  examKeyById, examKeyV2ById, passMarkById, isExamPassedById, examPassedFromProgress, type ExamId, type AcademyExamMeta,
} from '@/lib/soc/academy-exam-registry'
import { CAREER_PATHS, type CareerPath, type PathStep } from '@/lib/soc/academy-paths'
import { FIELD_GLOSSARY } from '@/lib/soc/academy-glossary'
import { lessonsTeachingTerm } from '@/lib/soc/academy-glossary-links'
import { GLOSSARY_CATS, type GlossaryCat } from '@/lib/soc/academy-types'
import { Panel, KpiCard } from '../bits'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { pathStatus, PATH_ACCENTS, Ring, TIER_STYLES } from './bits'
import {
  ArrowRight, Award, BookOpen, BookMarked, CheckCircle2, ChevronRight, Compass,
  FileSignature, Flag, Map as MapIcon, Medal, Milestone, Route, Search,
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
    // v213: PBQ-first papers bank a percentage under exam:<id>:v2 — prefer it
    const v2 = scores[examKeyV2ById(id)]
    const best = v2 ?? scores[examKeyById(id)]
    const passed = examPassedFromProgress(id, scores)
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
  const certs = EXAM_CATALOG.filter((e) => examPassedFromProgress(e.id, scores)).length
  const lessonsRead = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.filter((l) => done.includes(l.id)).length, 0)

  return (
    <>
      <div className="rounded-2xl border border-sd-cobalt/25 bg-gradient-to-r from-sd-cobalt/10 via-sd-cobalt/5 to-transparent p-5">
        <div className="flex items-center gap-2 text-[14px] font-bold text-sd-ink">
          <MapIcon className="h-4 w-4 text-sd-cobalt-text" /> Pick the job, follow the path
        </div>
        <p className="mt-1.5 max-w-3xl text-[12.5px] leading-relaxed text-sd-sec-mid">
          Seven role-first study plans chaining real courses, practice stations and certification exams — the same order a mentor would assign them.
          Every milestone is measured from your actual platform progress, so the percentage is earned, never self-reported.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard label="Paths complete" value={complete} sub={`of ${CAREER_PATHS.length} role paths`} icon={<Flag className="h-4 w-4 text-sd-cobalt-deep" />} />
        <KpiCard label="Paths in progress" value={active} sub="started but unfinished" icon={<Compass className="h-4 w-4 text-sd-mint-text" />} />
        <KpiCard label="Certifications earned" value={certs} sub={`of ${EXAM_CATALOG.length} exams in the program`} icon={<Award className="h-4 w-4 text-sd-sevhigh" />} />
        <KpiCard label="Lessons read" value={lessonsRead} sub={`of ${TOTAL_LESSONS} across the curriculum`} icon={<BookOpen className="h-4 w-4 text-sd-cobalt-fixed-text" />} />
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
        complete ? 'border-sd-mint/30 bg-sd-mint/5' : cn('border-sd-line bg-sd-surface/50', a.border),
      )}
    >
      <span aria-hidden className={cn('absolute inset-y-0 left-0 w-[3px]',
        complete ? 'bg-sd-mint/70' : a.bar)} />

      <div className="flex items-start justify-between gap-3 pl-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md border border-sd-line-soft bg-sd-line/80 px-1.5 py-px font-mono text-[10px] font-bold text-sd-sec-strong">{path.code}</span>
            <Badge variant="outline" className={cn('border text-[9px] uppercase', a.chip)}>{certs} cert{certs > 1 ? 's' : ''}</Badge>
            {drills > 0 ? <Badge variant="outline" className="border-sd-line-soft bg-sd-line/60 text-[9px] uppercase text-sd-sec">{drills} drill{drills > 1 ? 's' : ''}</Badge> : null}
            {complete ? <Badge variant="outline" className="border border-sd-mint/40 bg-sd-mint/10 text-[9px] uppercase text-sd-mint-text">COMPLETE</Badge> : null}
          </div>
          <h3 className="mt-2 text-[15.5px] font-bold leading-snug text-sd-ink group-hover:text-sd-cobalt-pale">{path.name}</h3>
          <p className="mt-1 text-[12px] leading-relaxed text-sd-sec-mid">{path.tagline}</p>
        </div>
        <Ring value={pct} size={60} stroke={5.5} label="path" />
      </div>

      <div className="mt-3 space-y-1.5 pl-2 text-[11px] leading-relaxed text-sd-sec-mid">
        <div className="flex items-start gap-2">
          <Target className="mt-0.5 h-3 w-3 shrink-0 text-sd-sec-dim" />
          <span className="line-clamp-2">{path.outcome}</span>
        </div>
        <div className="flex items-start gap-2">
          <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-sd-sec-dim" />
          <span className="line-clamp-1">{path.outcomeRoles.slice(0, 3).join(' · ')}</span>
        </div>
      </div>

      <div className="flex-1" />

      <div className="mt-3 rounded-xl border border-sd-line/80 bg-sd-base/40 p-3 pl-4">
        <div className="mb-1.5 flex flex-wrap justify-between gap-1 text-[10px] text-sd-sec-mid">
          <span>{path.steps.length} milestones · {path.skills.length} skills</span>
          <span className="font-mono">{pct}%</span>
        </div>
        <Progress value={pct} className={cn('h-1.5 bg-sd-line', complete && '[&>div]:bg-sd-mint')} />
        <div className="mt-1.5 flex flex-wrap justify-between gap-1 text-[9.5px] text-sd-sec-dim">
          <span className="font-mono">{path.steps.filter((s) => s.kind === 'course').map((s) => s.ref).join(' · ')}</span>
          <span>{complete ? 'review any milestone' : 'open for the full plan'}</span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-end pl-2">
        <span className={cn('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] font-bold text-sd-base transition-transform group-hover:translate-x-0.5', complete ? 'bg-sd-mint' : a.bar)}>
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
      <Button size="sm" variant="outline" className="h-8 border-sd-line-soft bg-sd-surface text-xs hover:text-sd-ink" onClick={onBack}>
        <ChevronRight className="mr-1 h-3.5 w-3.5 rotate-180" /> Career Paths
      </Button>

      {/* hero */}
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md border border-sd-line-soft bg-sd-line/80 px-1.5 py-px font-mono text-[10px] font-bold text-sd-sec-strong">{path.code}</span>
              <Badge variant="outline" className={cn('border text-[9px] uppercase', a.chip)}>{complete ? 'path complete' : `${pct}% earned`}</Badge>
            </div>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-sd-ink">{path.name}</h1>
            <p className="mt-1 text-[13px] text-sd-sec">{path.tagline}</p>
            <p className="mt-2.5 text-[12.5px] leading-relaxed text-sd-sec-mid"><span className="font-semibold text-sd-sec-strong">Outcome:</span> {path.outcome}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {path.outcomeRoles.map((r) => (
                <span key={r} className="rounded-md border border-sd-line-soft bg-sd-line/60 px-2 py-0.5 text-[10.5px] text-sd-sec-strong">{r}</span>
              ))}
            </div>
            <p className="mt-2.5 text-[12px] leading-relaxed text-sd-sec-mid"><span className="font-semibold text-sd-sec-strong">Who it is for:</span> {path.audience}</p>
          </div>
          <Ring value={pct} size={88} stroke={7} label="path" />
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* milestones */}
        <div className="space-y-3 lg:col-span-2">
          <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold text-sd-ink">
            <Route className="h-4 w-4 text-sd-cobalt-deep" /> Milestones
            <span className="text-[10.5px] font-normal text-sd-sec-dim">in order — each measured from real progress</span>
          </h2>
          {steps.map((s, i) => {
            const isNext = nextStep === s && !complete
            return (
              <div key={i} className={cn('rounded-2xl border p-4',
                s.done ? 'border-sd-mint/30 bg-sd-mint/5' : isNext ? 'border-sd-cobalt/40 bg-sd-cobalt/5' : 'border-sd-line bg-sd-surface/50')}>
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono text-[12px] font-bold',
                      s.done ? 'bg-sd-mint text-sd-base' : isNext ? 'bg-sd-cobalt text-sd-base' : 'bg-sd-line text-sd-sec')}>
                      {s.done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[13.5px] font-bold text-sd-ink">{s.step.label}</div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">
                        {s.kind === 'course' ? 'course' : s.kind === 'exam' ? 'certification exam' : 'practice station'}
                        {s.step.viewLabel ? ` · ${s.step.viewLabel}` : ''}
                      </div>
                    </div>
                  </div>
                  {s.kind === 'course' && s.step.ref ? (
                    <Button size="sm" variant="outline" className="h-8 shrink-0 border-sd-line-soft bg-sd-surface px-2.5 text-[11px] hover:text-sd-ink" onClick={() => onOpenCourse(s.step.ref!)}>
                      Open course <ArrowRight className="ml-1.5 h-3 w-3" />
                    </Button>
                  ) : s.kind === 'exam' && s.step.ref ? (
                    <Button size="sm" variant="outline" className="h-8 shrink-0 border-sd-line-soft bg-sd-surface px-2.5 text-[11px] hover:text-sd-ink" onClick={() => onOpenExam(s.step.ref as ExamId)}>
                      Open exam <ArrowRight className="ml-1.5 h-3 w-3" />
                    </Button>
                  ) : s.step.view ? (
                    <Button size="sm" variant="outline" className="h-8 shrink-0 border-sd-line-soft bg-sd-surface px-2.5 text-[11px] hover:text-sd-ink" onClick={() => setView(s.step.view!)}>
                      Open station <ArrowRight className="ml-1.5 h-3 w-3" />
                    </Button>
                  ) : null}
                </div>
                <p className="mt-2.5 text-[12px] leading-relaxed text-sd-sec-mid">{s.step.detail}</p>
                {s.sub ? <p className="mt-2 font-mono text-[10.5px] text-sd-sec-dim">{s.sub}</p> : null}
                {s.pct != null ? <Progress value={s.pct} className={cn('mt-2.5 h-1 bg-sd-line', s.done && '[&>div]:bg-sd-mint')} /> : null}
              </div>
            )
          })}
        </div>

        {/* skills + method */}
        <div className="space-y-4">
          <Panel>
            <h3 className="flex items-center gap-2 text-[13px] font-bold text-sd-ink">
              <BookMarked className="h-4 w-4 text-sd-cobalt-deep" /> Skills you can defend in an interview
            </h3>
            <ul className="mt-3 space-y-2">
              {path.skills.map((sk) => (
                <li key={sk} className="flex items-start gap-2.5 text-[12px] leading-relaxed text-sd-sec">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sd-mint/80" />
                  {sk}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <h3 className="flex items-center gap-2 text-[13px] font-bold text-sd-ink">
              <Compass className="h-4 w-4 text-sd-cobalt-deep" /> How progress is measured
            </h3>
            <p className="mt-2.5 text-[12px] leading-relaxed text-sd-sec-mid">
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
  const tierBar = track.tier === 'L1' ? 'bg-sd-mint/70' : track.tier === 'L2' ? 'bg-sd-sevhigh/70' : track.tier === 'L3' ? 'bg-sd-sevcrit/70' : 'bg-sd-cobalt-text/70'

  return (
    <button
      onClick={onOpen}
      className={cn(
        'card-hover group relative flex flex-col overflow-hidden rounded-2xl border p-5 pl-6 text-left',
        st.complete ? 'border-sd-mint/30 bg-sd-mint/5' : 'border-sd-line bg-sd-surface/50 hover:border-sd-cobalt/40',
      )}
    >
      <span aria-hidden className={cn('absolute inset-y-0 left-0 w-[3px]', st.complete ? 'bg-sd-mint/70' : tierBar)} />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md border border-sd-line-soft bg-sd-line/80 px-1.5 py-px font-mono text-[10px] font-bold text-sd-cobalt-text">{track.code}</span>
            <Badge variant="outline" className={cn('border text-[9px] uppercase', TIER_STYLES[track.tier])}>{track.tier}</Badge>
            {st.complete ? <Badge variant="outline" className="border border-sd-mint/40 bg-sd-mint/10 text-[9px] uppercase text-sd-mint-text">COMPLETE</Badge> : null}
            {certified ? <Badge variant="outline" className="border border-sd-mint/40 bg-sd-mint/10 text-[9px] uppercase text-sd-mint-text">CERTIFIED</Badge> : null}
          </div>
          <h3 className="mt-2 text-[16px] font-bold leading-snug text-sd-ink group-hover:text-sd-cobalt-pale">{track.name}</h3>
          <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-sd-sec-mid">{track.blurb}</p>
        </div>
        <Ring value={(lessonsDone / track.lessons.length) * 100} size={60} stroke={5.5} label="read" />
      </div>

      {/* course facts */}
      <div className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] leading-relaxed text-sd-sec-mid sm:grid-cols-3">
        <div className="flex items-center gap-1.5">
          <Target className="h-3 w-3 shrink-0 text-sd-sec-dim" />
          <span className="truncate font-semibold text-sd-sec" title={track.meta.difficulty}>{track.meta.difficulty}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Milestone className="h-3 w-3 shrink-0 text-sd-sec-dim" />
          <span className="truncate" title={track.meta.prerequisites}>{modulesN} modules · {track.lessons.length} lessons</span>
        </div>
        <div className="hidden items-center gap-1.5 sm:flex">
          <Medal className="h-3 w-3 shrink-0 text-sd-sec-dim" />
          <span className="truncate" title={track.meta.certificate}>~{mins} min · {track.meta.certificate}</span>
        </div>
      </div>

      <div className="flex-1" />

      {/* progress block */}
      <div className="mt-4 rounded-xl border border-sd-line/80 bg-sd-base/40 p-3">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px] text-sd-sec-mid">
          <span>lesson → check → rewind → lab → capstone → cert</span>
          <span className="font-mono">{lessonsDone}/{track.lessons.length} read</span>
        </div>
        <Progress value={(lessonsDone / track.lessons.length) * 100} className="h-1.5 bg-sd-line" />
        <div className="mt-1.5 flex flex-wrap justify-between gap-1 text-[9.5px] text-sd-sec-dim">
          <span>checks {st.kcsPassed}/{track.lessons.length} · rewinds {st.rewindsPassed}/{modulesN}</span>
          <span>{exam ? `certifies via the ${exam.name}` : 'final assessment pending'}</span>
        </div>
      </div>

      {/* CTA */}
      <div className="mt-3.5 flex items-center justify-between">
        <span className="truncate text-[11px] text-sd-sec-dim">
          {nextLesson ? <>next: <span className="text-sd-sec">{nextLesson.title}</span></> : 'every lesson read'}
        </span>
        <span className="flex shrink-0 items-center gap-1.5 rounded-lg bg-sd-cobalt px-3 py-1.5 text-[11.5px] font-bold text-sd-base transition-transform group-hover:translate-x-0.5">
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
  const v2 = scores[examKeyV2ById(exam.id)]
  const best = v2 ?? scores[examKeyById(exam.id)]
  const certified = examPassedFromProgress(exam.id, scores)
  return (
    <button
      onClick={onOpen}
      className={cn(
        'card-hover group flex flex-col rounded-2xl border p-4 text-left',
        certified ? 'border-sd-mint/30 bg-sd-mint/5' : 'border-sd-line bg-sd-surface/50 hover:border-sd-sevhigh-btn/40',
      )}
    >
      <div className="flex items-start justify-between">
        <FileSignature className={cn('h-5 w-5', certified ? 'text-sd-mint' : 'text-sd-sec-dim group-hover:text-sd-sevhigh')} />
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" className={cn('border text-[9px] uppercase', TIER_STYLES[exam.tier])}>{exam.tier}</Badge>
          <Badge variant="outline" className={cn('border text-[9px] uppercase', certified ? 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text' : 'border-sd-line-soft bg-sd-line/60 text-sd-sec')}>
            {certified ? 'CERTIFIED' : exam.difficulty}
          </Badge>
        </div>
      </div>
      <div className="mt-2 text-[14px] font-bold text-sd-ink group-hover:text-sd-cobalt-pale">{exam.name}</div>
      <p className="mt-1 line-clamp-3 flex-1 text-[11.5px] leading-relaxed text-sd-sec-mid">{exam.blurb}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        {exam.topics.slice(0, 4).map((t) => (
          <span key={t} className="rounded-md border border-sd-line bg-sd-surface px-1.5 py-px text-[9px] text-sd-sec-mid">{t}</span>
        ))}
        {exam.topics.length > 4 ? <span className="px-1 text-[9px] text-sd-sec-dim">+{exam.topics.length - 4} more</span> : null}
      </div>
      {readiness != null ? (
        <div className="mt-2.5">
          <div className="flex justify-between text-[9.5px] text-sd-sec-dim">
            <span>course readiness</span><span className="font-mono">{readiness}%</span>
          </div>
          <Progress value={readiness} className="mt-1 h-1 bg-sd-line" />
        </div>
      ) : null}
      <div className="mt-3 flex items-center justify-between border-t border-sd-line pt-2.5 text-[10.5px]">
        <span className="text-sd-sec-dim">{exam.count} questions · pass {passMarkById(exam.id)}</span>
        <span className={cn('font-bold', certified ? 'text-sd-mint' : best != null ? 'text-sd-sevhigh' : 'text-sd-sec-dim')}>
          {certified ? `certified · ${best}/${exam.count}` : best != null ? `best ${best}/${exam.count}` : 'not attempted'}
        </span>
      </div>
    </button>
  )
}

/** v213 (G3) — the signed-in learner's REAL certificate wallet: credential
 *  ids, verify-page links, print. Anonymous visitors see the honest
 *  score-based view (the old block stays). */
/** one wallet row as /api/soc/certificates serves it (G3) */
interface CertWalletRow {
  id: string
  name: string
  courseCode: string
  examName: string
  examTier: string
  scorePct: number
  scaledScore: number | null
  issuedAt: string
}

function MyCertificates() {
  const { user } = useSoc()
  // wallet rows are USER-SCOPED: the render gate only accepts rows fetched
  // for the CURRENT user id, so a login switch can never flash another
  // account's certificates (and the effect body never calls setState
  // synchronously — only the async fetch callbacks do)
  const [wallet, setWallet] = useState<{ userId: string; rows: CertWalletRow[] } | null>(null)
  useEffect(() => {
    if (!user) return
    let alive = true
    fetch('/api/soc/certificates', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('wallet failed'))))
      .then((d: { certificates?: CertWalletRow[] }) => { if (alive) setWallet({ userId: user.id, rows: d.certificates ?? [] }) })
      .catch(() => { if (alive) setWallet({ userId: user.id, rows: [] }) })
    return () => { alive = false }
  }, [user])
  const rows = user && wallet?.userId === user.id ? wallet.rows : null
  if (!user || !rows?.length) return null
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {rows.map((c) => (
        <div key={c.id} className="relative overflow-hidden rounded-xl border border-sd-sevhigh-btn/40 bg-gradient-to-br from-sd-sevhigh-btn/10 to-transparent p-4">
          <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-sd-sevhigh/70" />
          <div className="flex items-center justify-between">
            <Medal className="h-5 w-5 text-sd-sevhigh" />
            <span className="rounded-md bg-sd-sevhigh-btn/15 px-1.5 py-px text-[9px] font-bold uppercase text-sd-sevhigh">issued</span>
          </div>
          <div className="mt-2.5 text-[12.5px] font-bold leading-snug text-sd-sevhigh-ink">{c.name}</div>
          <div className="mt-1 text-[10.5px] text-sd-sec">{c.courseCode} · {c.scorePct}% · scaled {c.scaledScore ?? '—'}/900 · {c.issuedAt.slice(0, 10)}</div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <code className="font-mono text-[10.5px] font-bold tracking-wider text-sd-cobalt-text">{c.id}</code>
            <a href={`/verify/${c.id}`} target="_blank" rel="noreferrer"
              className="shrink-0 rounded-md border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-px text-[10px] font-bold text-sd-cobalt-text hover:border-sd-cobalt-deep">verify →</a>
          </div>
        </div>
      ))}
    </div>
  )
}

export function ExamCenter({ done, scores, onOpenExam }: { done: string[]; scores: Record<string, number>; onOpenExam: (id: ExamId) => void }) {
  const earned = EXAM_CATALOG.filter((e) => examPassedFromProgress(e.id, scores))
  const readinessFor = (code: string): number | null => {
    const t = trackByCode(code)
    return t ? courseStatus(t, { lessonsDone: done, quizScores: scores }).pct : null
  }

  return (
    <div className="space-y-5">
      {/* certificate wallet */}
      <Panel>
        <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold text-sd-ink">
          <Award className="h-4 w-4 text-sd-sevhigh" /> Certificate wallet
          <span className="text-[10.5px] font-normal text-sd-sec-dim">{earned.length}/{EXAM_CATALOG.length} earned — every certificate is backed by a server-graded score</span>
        </h2>
        {earned.length ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {earned.map((e) => (
              <div key={e.id} className="relative overflow-hidden rounded-xl border border-sd-sevhigh-btn/40 bg-gradient-to-br from-sd-sevhigh-btn/10 to-transparent p-4">
                <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-sd-sevhigh/70" />
                <div className="flex items-center justify-between">
                  <Medal className="h-5 w-5 text-sd-sevhigh" />
                  <span className="rounded-md bg-sd-sevhigh-btn/15 px-1.5 py-px text-[9px] font-bold uppercase text-sd-sevhigh">certified</span>
                </div>
                <div className="mt-2.5 text-[12.5px] font-bold leading-snug text-sd-sevhigh-ink">{e.certificate}</div>
                <div className="mt-1 text-[10.5px] text-sd-sec-mid">{e.certifies} · best {scores[examKeyV2ById(e.id)] != null ? `${scores[examKeyV2ById(e.id)]}%` : `${scores[examKeyById(e.id)] ?? 0}/${e.count}`}</div>
                <div className="text-[9.5px] text-sd-sec-dim">{e.name}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-sd-line bg-sd-surface/50 p-4 text-[12px] leading-relaxed text-sd-sec-mid">
            No certificates yet. Pass any exam below at 70% and the certificate lands here — permanently, with the score that earned it.
            Course readiness bars show how close each exam&apos;s curriculum already is to done.
          </p>
        )}
        <MyCertificates />
      </Panel>

      {/* v71: all seven certifications on equal footing — one grid, ordered by
          tier (L1 → L2 → L3). The old "career gates vs specialist assessments"
          split is retired: every exam certifies its course the same way. */}
      <div>
        <h2 className="mb-2.5 flex flex-wrap items-center gap-2 text-sm font-bold text-sd-ink">
          <Trophy className="h-4 w-4 text-sd-cobalt-deep" /> Certification exams
          <span className="text-[10.5px] font-normal text-sd-sec-dim">all seven programs, one standard — server-graded, 70% to pass, hands-on investigation cases included</span>
        </h2>
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {EXAMS_BY_TIER.map((exam) => (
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
  const { setAcademySeed } = useSoc()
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
        <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold text-sd-ink">
          <BookOpen className="h-4 w-4 text-sd-cobalt-deep" /> Field Glossary
          <span className="text-[10.5px] font-normal text-sd-sec-dim">{FIELD_GLOSSARY.length} terms · {GLOSSARY_CATS.length} knowledge areas — the vocabulary of the SOC floor</span>
        </h2>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" />
          <Input
            value={q} onChange={(e) => setQ(e.target.value)} placeholder="search terms…"
            className="h-9 border-sd-line bg-sd-base/60 pl-9 text-[12.5px] text-sd-ink-2 placeholder:text-sd-sec-dim"
          />
        </div>
      </div>

      {/* category chips */}
      <div className="mt-3.5 flex flex-wrap gap-1.5">
        {(['All', ...GLOSSARY_CATS] as string[]).map((c) => (
          <button
            key={c} onClick={() => setCat(c as 'All' | GlossaryCat)}
            className={cn('rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors',
              cat === c ? 'border-sd-cobalt/50 bg-sd-cobalt/10 text-sd-cobalt-text' : 'border-sd-line bg-sd-surface/60 text-sd-sec hover:border-sd-sec-dim hover:text-sd-ink-2')}
          >
            {c}{c === 'All' ? ` · ${FIELD_GLOSSARY.length}` : ` · ${catCounts.get(c) ?? 0}`}
          </button>
        ))}
      </div>

      {/* see-also pivots for an exact term */}
      {seeAlso.length ? (
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 rounded-xl border border-sd-line bg-sd-surface/50 p-2.5 text-[11px]">
          <span className="font-bold uppercase tracking-wider text-sd-sec-mid">See also:</span>
          {seeAlso.map((r) => (
            <button key={r} onClick={() => setQ(r)} className="rounded-md border border-sd-cobalt/30 bg-sd-cobalt/5 px-2 py-px font-semibold text-sd-cobalt-text hover:border-sd-cobalt/60">{r}</button>
          ))}
        </div>
      ) : null}

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {hits.map((g) => (
          <div key={g.term} className="flex flex-col rounded-xl border border-sd-line bg-sd-surface/40 p-3.5 transition-colors hover:border-sd-line-soft">
            <div className="flex items-start justify-between gap-2">
              <div className="text-[12px] font-bold text-sd-cobalt-text">{g.term}</div>
              <span className="shrink-0 rounded-md bg-sd-line/80 px-1.5 py-px text-[8.5px] font-semibold uppercase tracking-wide text-sd-sec-mid">{g.cat}</span>
            </div>
            <p className="mt-1.5 flex-1 text-[11.5px] leading-relaxed text-sd-sec-mid">{g.def}</p>
            {g.related?.length ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {g.related.map((r) => (
                  <button key={r} onClick={() => setQ(r)} className="rounded-md border border-sd-line-soft/70 bg-sd-line/50 px-1.5 py-px text-[9.5px] font-semibold text-sd-sec hover:border-sd-cobalt/40 hover:text-sd-cobalt-text">↳ {r}</button>
                ))}
              </div>
            ) : null}

            {/* G5 — the lessons that teach this term (deep-link into the course) */}
            {(() => {
              const ls = lessonsTeachingTerm(g.term, 2)
              return ls.length ? (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {ls.map((l) => (
                    <button key={l.lessonId} onClick={() => setAcademySeed({ trackCode: l.trackCode, lessonId: l.lessonId })}
                      className="rounded-md border border-sd-cobalt/25 bg-sd-cobalt/[0.06] px-1.5 py-px text-[9.5px] font-semibold text-sd-cobalt-text/90 hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-pale"
                      title={`Open the lesson — ${l.trackCode}, ${l.mins} min`}>
                      → {l.title.length > 34 ? l.title.slice(0, 34) + '…' : l.title}
                    </button>
                  ))}
                </div>
              ) : null
            })()}
          </div>
        ))}
        {!hits.length ? <p className="col-span-full py-6 text-center text-[13px] text-sd-sec-dim">No glossary terms match &ldquo;{q}&rdquo;{cat !== 'All' ? ` in ${cat}` : ''}.</p> : null}
      </div>
    </Panel>
  )
}
