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
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { ACADEMY_TRACKS, TOTAL_LESSONS, trackByCode } from '@/lib/soc/academy-curriculum'
import { trackExtras } from '@/lib/soc/academy-modules'
import { courseStatus } from '@/lib/soc/academy-progress'
import {
  EXAM_CATALOG, EXAMS_BY_TIER,
  examKeyById, examKeyV2ById, passMarkById, examPassedFromProgress, type ExamId, type AcademyExamMeta,
} from '@/lib/soc/academy-exam-registry'
import { CAREER_PATHS, type CareerPath, type PathStep } from '@/lib/soc/academy-paths'
import { FIELD_GLOSSARY } from '@/lib/soc/academy-glossary'
import { lessonsTeachingTerm } from '@/lib/soc/academy-glossary-links'
import { GLOSSARY_CATS, type GlossaryCat } from '@/lib/soc/academy-types'
import { Panel } from '../bits'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Input } from '@/components/ui/input'
import { pathStatus, Ring } from './bits'
import { CertBenchmarkPanel } from './panels'
import { ReportLabPanel } from './report-lab-panel'
import { CERT_BENCHMARKS, benchmarkForExam, benchmarkForTrack, parseDomainWeight } from '@/lib/soc/academy-cert-benchmarks'
import {
  ArrowRight, Award, BookOpen, CheckCircle2, ChevronRight,
  ExternalLink, FileSignature, FlaskConical, Medal, Milestone, Package, Search, Trophy,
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
      <div className="space-y-4">
        <p className="max-w-3xl text-[13px] leading-relaxed text-sd-sec-mid">
          {CAREER_PATHS.length} role-first study plans chaining real courses, practice stations, and certification exams.
          Every percentage is earned from actual server-tracked progress.
        </p>

        <div className="grid grid-cols-2 divide-y divide-sd-line overflow-hidden rounded-lg border border-sd-line bg-sd-surface xl:grid-cols-4 xl:divide-x xl:divide-y-0">
          <div className="px-4 py-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-sd-sec-dim">Paths complete</div>
            <div className="mt-1 font-mono text-[22px] font-semibold tabular-nums text-sd-ink">{complete}</div>
            <div className="text-[11px] text-sd-sec-mid">of {CAREER_PATHS.length} role paths</div>
          </div>
          <div className="px-4 py-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-sd-sec-dim">In progress</div>
            <div className="mt-1 font-mono text-[22px] font-semibold tabular-nums text-sd-ink">{active}</div>
            <div className="text-[11px] text-sd-sec-mid">started, unfinished</div>
          </div>
          <div className="px-4 py-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-sd-sec-dim">Certifications</div>
            <div className="mt-1 font-mono text-[22px] font-semibold tabular-nums text-sd-ink">{certs}</div>
            <div className="text-[11px] text-sd-sec-mid">of {EXAM_CATALOG.length} exams</div>
          </div>
          <div className="px-4 py-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-sd-sec-dim">Lessons read</div>
            <div className="mt-1 font-mono text-[22px] font-semibold tabular-nums text-sd-ink">{lessonsRead}</div>
            <div className="text-[11px] text-sd-sec-mid">of {TOTAL_LESSONS} lessons</div>
          </div>
        </div>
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
  const certs = path.steps.filter((s) => s.kind === 'exam').length
  const drills = path.steps.filter((s) => s.kind === 'practice').length

  return (
    <button
      onClick={onOpen}
      className="group flex flex-col rounded-lg border border-sd-line bg-sd-surface p-5 text-left transition-colors hover:border-sd-sec-dim/70 hover:bg-sd-surface2/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-sd-sec-dim">
          <span className="font-medium text-sd-sec">{path.code}</span>
          <span>·</span>
          <span>{certs} cert{certs > 1 ? 's' : ''}</span>
          {drills > 0 ? <><span>·</span><span>{drills} drill{drills > 1 ? 's' : ''}</span></> : null}
          {complete ? <span className="rounded bg-sd-mint/10 px-1.5 py-px font-semibold text-sd-mint-text">Complete</span> : null}
        </div>
        <span className="font-mono text-[11px] font-semibold tabular-nums text-sd-ink">{pct}%</span>
      </div>

      <h3 className="mt-2.5 text-[15px] font-semibold leading-snug tracking-tight text-sd-ink group-hover:text-sd-cobalt-text">
        {path.name}
      </h3>
      <p className="mt-1 text-[12.5px] leading-relaxed text-sd-sec-mid">{path.tagline}</p>

      <div className="flex-1" />

      <div className="mt-5 space-y-2.5 border-t border-sd-line-soft pt-3.5">
        <Progress value={pct} className={cn('h-1 bg-sd-surface2', complete ? '[&>div]:bg-sd-mint' : '[&>div]:bg-sd-cobalt')} />
        <div className="flex items-center justify-between gap-2 text-[11.5px]">
          <span className="truncate font-mono text-[10.5px] text-sd-sec-dim">
            {path.steps.length} milestones · {path.steps.filter((s) => s.kind === 'course').map((s) => s.ref).join(', ')}
          </span>
          <span className={cn('inline-flex shrink-0 items-center gap-1 font-medium', complete ? 'text-sd-mint-text' : 'text-sd-cobalt-text')}>
            {complete ? 'Review' : pct > 0 ? 'Continue' : 'Open path'}
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </button>
  )
}

// ============================================================
// Path console (detail — clean editorial milestone ledger)
// ============================================================

export function PathConsole({ path, onBack, onOpenCourse, onOpenExam }: {
  path: CareerPath
  onBack: () => void
  onOpenCourse: (code: string) => void
  onOpenExam: (id: ExamId) => void
}) {
  const { progress, setView } = useSoc(useShallow((s) => ({ progress: s.progress, setView: s.setView })))
  const done = progress?.lessonsDone ?? []
  const scores = progress?.quizScores ?? {}
  const { pct, complete, steps } = pathProgress(path, done, scores)
  const nextStep = steps.find((s) => !s.done)

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-sd-sec-mid transition-colors hover:text-sd-ink"
      >
        <ChevronRight className="h-3.5 w-3.5 rotate-180" /> All career paths
      </button>

      <div className="flex flex-wrap items-start justify-between gap-6 border-b border-sd-line pb-5">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.06em] text-sd-sec-dim">
            <span>{path.code}</span>
            <span>·</span>
            <span>{complete ? 'Complete' : `${pct}% earned`}</span>
          </div>
          <h1 className="text-[22px] font-semibold tracking-tight text-sd-ink">{path.name}</h1>
          <p className="max-w-[66ch] text-[13.5px] leading-relaxed text-sd-sec">{path.tagline}</p>
          <p className="max-w-[68ch] text-[12.5px] leading-relaxed text-sd-sec-mid">
            <span className="font-medium text-sd-ink-2">Outcome:</span> {path.outcome}
          </p>
          <p className="text-[12px] text-sd-sec-dim">
            {path.outcomeRoles.join(' · ')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Ring value={pct} size={64} stroke={5} label="done" />
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-[13px] font-semibold text-sd-ink">Milestones</h2>
            <span className="text-[11px] text-sd-sec-dim">Measured automatically from real progress</span>
          </div>
          <ol className="divide-y divide-sd-line border-y border-sd-line">
            {steps.map((s, i) => {
              const isNext = nextStep === s && !complete
              return (
                <li key={i} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span className={cn(
                        'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-semibold',
                        s.done
                          ? 'border-sd-mint bg-sd-mint/10 text-sd-mint-text'
                          : isNext
                            ? 'border-sd-cobalt bg-sd-cobalt-wash text-sd-cobalt-text'
                            : 'border-sd-line bg-sd-surface2 text-sd-sec-mid',
                      )}>
                        {s.done ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-[14px] font-semibold text-sd-ink">{s.step.label}</span>
                          <span className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-dim">
                            {s.kind === 'course' ? 'Course' : s.kind === 'exam' ? 'Exam' : 'Practice'}
                          </span>
                        </div>
                        <p className="max-w-[62ch] text-[12.5px] leading-relaxed text-sd-sec-mid">{s.step.detail}</p>
                        {s.sub ? <p className="font-mono text-[10.5px] text-sd-sec-dim">{s.sub}</p> : null}
                        {s.pct != null ? (
                          <Progress value={s.pct} className={cn('mt-2 h-1 max-w-xs bg-sd-surface2', s.done ? '[&>div]:bg-sd-mint' : '[&>div]:bg-sd-cobalt')} />
                        ) : null}
                      </div>
                    </div>
                    {s.kind === 'course' && s.step.ref ? (
                      <Button size="sm" variant="outline" className="h-8 shrink-0 border-sd-line bg-sd-surface px-3 text-[11.5px] font-medium hover:bg-sd-surface2" onClick={() => onOpenCourse(s.step.ref!)}>
                        Open course <ArrowRight className="ml-1.5 h-3 w-3" />
                      </Button>
                    ) : s.kind === 'exam' && s.step.ref ? (
                      <Button size="sm" variant="outline" className="h-8 shrink-0 border-sd-line bg-sd-surface px-3 text-[11.5px] font-medium hover:bg-sd-surface2" onClick={() => onOpenExam(s.step.ref as ExamId)}>
                        Open exam <ArrowRight className="ml-1.5 h-3 w-3" />
                      </Button>
                    ) : s.step.view ? (
                      <Button size="sm" variant="outline" className="h-8 shrink-0 border-sd-line bg-sd-surface px-3 text-[11.5px] font-medium hover:bg-sd-surface2" onClick={() => setView(s.step.view!)}>
                        Open station <ArrowRight className="ml-1.5 h-3 w-3" />
                      </Button>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ol>
        </div>

        <aside className="space-y-6">
          <div className="border-t border-sd-line pt-4">
            <h3 className="text-[12.5px] font-semibold text-sd-ink">Skills you can defend</h3>
            <ul className="mt-2.5 space-y-2">
              {path.skills.map((sk) => (
                <li key={sk} className="flex items-start gap-2 text-[12px] leading-relaxed text-sd-sec">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sd-mint-text" />
                  <span>{sk}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="border-t border-sd-line pt-4">
            <h3 className="text-[12.5px] font-semibold text-sd-ink">How progress works</h3>
            <p className="mt-2 text-[12px] leading-relaxed text-sd-sec-mid">
              Course milestones read real lessons, checkpoints, labs, and capstone status.
              Exams read server-graded scores. Practice stations track your reps directly.
            </p>
          </div>
        </aside>
      </div>

      {(() => {
        const trackCodes = [...new Set(path.steps.filter((s) => s.kind === 'course' && s.ref).map((s) => s.ref!))]
        const benches = trackCodes.map((c) => benchmarkForTrack(c)).filter((b): b is NonNullable<typeof b> => !!b)
        if (!benches.length) return null
        return (
          <section className="space-y-2.5 border-t border-sd-line pt-5">
            <h3 className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-sd-ink">
              <FileSignature className="h-4 w-4 text-sd-cobalt-text" /> Exam learning blueprints & high-yield traps
              <span className="font-mono text-[10.5px] font-normal text-sd-sec-dim">SC-200 · CySA+ V4 · Security+ · GIAC</span>
            </h3>
            {benches.map((b) => (
              <CertBenchmarkPanel key={b.trackCode} benchmark={b} />
            ))}
          </section>
        )
      })()}
    </div>
  )
}

// ============================================================
// Course card (catalog — clean flat hairline card)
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
  const workedCount = track.lessons.filter((l) => Boolean(l.worked)).length
  const artifactCount = track.lessons.reduce((s, l) => s + (l.evidence?.length ?? 0), 0)
  const previewTopics = track.lessons.slice(0, 3)
  const modulesN = extras?.modules.length ?? 0
  const exam = track.examId ? EXAM_CATALOG.find((e) => e.id === track.examId) : undefined
  const certified = exam ? examPassedFromProgress(exam.id, scores) : false
  const nextLesson = track.lessons.find((l) => !done.includes(l.id))
  const readPct = Math.round((lessonsDone / track.lessons.length) * 100)
  const bench = benchmarkForTrack(track.code)
  const barColors = ['bg-sd-cobalt', 'bg-sd-mint', 'bg-sd-accent', 'bg-sd-sec-mid']

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex flex-col rounded-xl border border-sd-line bg-sd-surface p-5 text-left shadow-sm transition-all hover:border-sd-cobalt/60 hover:bg-sd-surface2/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] text-sd-sec-dim">
            <span className="rounded bg-sd-cobalt-btn px-1.5 py-px text-[10px] font-bold text-sd-on-cobalt">{track.code}</span>
            <span>{track.tier}</span>
            <span>·</span>
            <span>{track.meta.difficulty}</span>
            {st.complete ? <span className="rounded bg-sd-mint/10 px-1.5 py-px font-medium text-sd-mint-text">Complete</span> : null}
            {certified ? <span className="rounded bg-sd-cobalt-wash px-1.5 py-px font-medium text-sd-cobalt-text">Certified</span> : null}
          </div>
          <h3 className="mt-2.5 text-[16px] font-semibold leading-snug tracking-tight text-sd-ink group-hover:text-sd-cobalt-text">{track.name}</h3>
          <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-sd-sec-mid">{track.blurb}</p>
        </div>
        <span className="shrink-0 font-mono text-[13px] font-bold tabular-nums text-sd-ink">{readPct}%</span>
      </div>

      {/* Study / lab / pack / exam resource chips */}
      <div className="mt-3.5 flex flex-wrap items-center gap-1.5 text-[10.5px]">
        <span className="inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-base px-2 py-0.5 font-mono text-sd-sec">
          <Milestone className="h-3 w-3 text-sd-sec-dim" />
          {modulesN} modules · {track.lessons.length} lessons
        </span>
        <span className="inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-base px-2 py-0.5 font-mono text-sd-sec">
          <Medal className="h-3 w-3 text-sd-sec-dim" />
          {bench ? `~${bench.syllabusHours.totalHours.toFixed(1)}h total` : `~${mins} min`}
        </span>
        {bench ? (
          <span className="inline-flex items-center gap-1 rounded border border-sd-cobalt/30 bg-sd-cobalt-wash/60 px-2 py-0.5 font-mono text-sd-cobalt-text">
            <FlaskConical className="h-3 w-3" />
            {bench.syllabusHours.vmLabCount} VM lab{bench.syllabusHours.vmLabCount === 1 ? '' : 's'} · {bench.syllabusHours.capstoneCount} capstone
          </span>
        ) : null}
        {bench && bench.syllabusHours.artifactPackCount > 0 ? (
          <span className="inline-flex items-center gap-1 rounded border border-sd-mint/30 bg-sd-mint/10 px-2 py-0.5 font-mono text-sd-mint-text">
            <Package className="h-3 w-3" />
            {bench.syllabusHours.artifactPackCount} pack{bench.syllabusHours.artifactPackCount === 1 ? '' : 's'} ({bench.syllabusHours.artifactTaskCount} tasks)
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-base px-2 py-0.5 font-mono text-sd-sec-mid">
          <BookOpen className="h-3 w-3 text-sd-cobalt-text" />
          {workedCount} worked · {artifactCount} logs
        </span>
      </div>

      {/* Domain weight micro-bar + market alignment */}
      {bench ? (
        <div className="mt-3 space-y-1.5 rounded-lg border border-sd-line-soft bg-sd-base/60 p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px]">
            <span className="truncate text-sd-sec-mid">{bench.primaryEquivalents.slice(0, 3).join(' · ')}</span>
            <span className="shrink-0 font-semibold text-sd-mint-text">
              {bench.examPool.mcqPool} MCQ · {bench.examPool.pbqPool} PBQ · {bench.examPool.overlap} overlap
            </span>
          </div>
          <div
            role="img"
            aria-label={`${track.code} domain weights: ${bench.domains.map((d) => `${d.name} ${d.weight}`).join(', ')}`}
            className="flex h-1.5 w-full overflow-hidden rounded-full bg-sd-surface2"
          >
            {bench.domains.map((d, i) => (
              <div
                key={d.name}
                style={{ width: `${parseDomainWeight(d.weight)}%` }}
                className={cn(barColors[i % barColors.length], 'h-full')}
                title={`${d.name}: ${d.weight}`}
              />
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {previewTopics.map((pl) => (
          <span key={pl.id} className="max-w-[230px] truncate rounded border border-sd-line-soft bg-sd-surface2 px-2 py-0.5 text-[10.5px] text-sd-sec">
            {pl.title}
          </span>
        ))}
        {track.lessons.length > 3 ? (
          <span className="self-center font-mono text-[10px] text-sd-sec-dim">+{track.lessons.length - 3} more</span>
        ) : null}
      </div>

      <div className="flex-1" />

      <div className="mt-4 space-y-2.5 border-t border-sd-line-soft pt-3.5">
        <div className="flex items-center justify-between font-mono text-[10.5px] text-sd-sec-dim">
          <span>Checks {st.kcsPassed}/{track.lessons.length} · Rewinds {st.rewindsPassed}/{modulesN}</span>
          <span className="tabular-nums text-sd-ink">{lessonsDone}/{track.lessons.length} read</span>
        </div>
        <Progress value={readPct} className={cn('h-1.5 bg-sd-surface2', st.complete ? '[&>div]:bg-sd-mint' : '[&>div]:bg-sd-cobalt')} />
        <div className="flex items-center justify-between gap-2 text-[11.5px]">
          <span className="min-w-0 truncate text-sd-sec-dim">
            {nextLesson ? <>Next: <span className="text-sd-ink-2">{nextLesson.title}</span></> : 'Every lesson read'}
          </span>
          <span className={cn('inline-flex shrink-0 items-center gap-1 font-semibold', st.complete ? 'text-sd-mint-text' : 'text-sd-cobalt-text')}>
            {st.complete ? 'Review' : lessonsDone > 0 ? 'Continue' : 'Start course'}
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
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
  const bench = benchmarkForExam(exam.id)
  const barColors = ['bg-sd-cobalt', 'bg-sd-mint', 'bg-sd-accent', 'bg-sd-sec-mid']
  return (
    <button
      onClick={onOpen}
      className="group flex flex-col rounded-xl border border-sd-line bg-sd-surface p-4 text-left shadow-sm transition-all hover:border-sd-cobalt/60 hover:bg-sd-surface2/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt"
    >
      <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-sd-sec-dim">
        <span className="inline-flex items-center gap-1.5">
          <FileSignature className={cn('h-3.5 w-3.5', certified ? 'text-sd-mint-text' : 'text-sd-cobalt-text')} />
          {exam.tier}
        </span>
        <span className={cn('rounded px-1.5 py-px uppercase', certified ? 'bg-sd-mint/10 font-semibold text-sd-mint-text' : 'bg-sd-surface2 text-sd-sec-dim')}>
          {certified ? 'Certified' : exam.difficulty}
        </span>
      </div>
      <div className="mt-2.5 text-[14.5px] font-semibold text-sd-ink group-hover:text-sd-cobalt-text">{exam.name}</div>
      <p className="mt-1 line-clamp-2 flex-1 text-[12px] leading-relaxed text-sd-sec-mid">{exam.blurb}</p>

      {bench ? (
        <div className="mt-2.5 space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[9.5px]">
            <span className="truncate text-sd-sec-dim">{bench.primaryEquivalents.slice(0, 2).join(' · ')}</span>
            <span className="shrink-0 font-semibold text-sd-mint-text">{bench.examPool.mcqPool} MCQ · {bench.examPool.pbqPool} PBQ</span>
          </div>
          <div
            role="img"
            aria-label={`${exam.name} domain weights: ${bench.domains.map((d) => `${d.name} ${d.weight}`).join(', ')}`}
            className="flex h-1.5 w-full overflow-hidden rounded-full bg-sd-surface2"
          >
            {bench.domains.map((d, i) => (
              <div
                key={d.name}
                style={{ width: `${parseDomainWeight(d.weight)}%` }}
                className={cn(barColors[i % barColors.length], 'h-full')}
                title={`${d.name}: ${d.weight}`}
              />
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-2.5 flex flex-wrap gap-1">
        {exam.topics.slice(0, 4).map((t) => (
          <span key={t} className="rounded border border-sd-line-soft bg-sd-surface2 px-1.5 py-px text-[9.5px] text-sd-sec">{t}</span>
        ))}
        {exam.topics.length > 4 ? <span className="px-1 text-[9.5px] text-sd-sec-dim">+{exam.topics.length - 4}</span> : null}
      </div>
      {readiness != null ? (
        <div className="mt-3">
          <div className="flex justify-between font-mono text-[9.5px] text-sd-sec-dim">
            <span>course readiness</span><span>{readiness}%</span>
          </div>
          <Progress value={readiness} className="mt-1 h-1.5 bg-sd-surface2" />
        </div>
      ) : null}
      <div className="mt-3 flex items-center justify-between border-t border-sd-line-soft pt-2.5 text-[11px]">
        <span className="text-sd-sec-dim">{exam.count} pool · pass {passMarkById(exam.id)} · 0% overlap</span>
        <span className={cn('font-mono font-semibold', certified ? 'text-sd-mint-text' : best != null ? 'text-sd-sevhigh' : 'text-sd-sec-dim')}>
          {v2 != null
            ? `${v2}%`
            : certified
              ? `${best}/${exam.count}`
              : best != null
                ? `best ${best}/${exam.count}`
                : 'Not attempted'}
        </span>
      </div>
    </button>
  )
}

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

function CredentialFooter({ cert }: { cert: CertWalletRow }) {
  return (
    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-sd-line-soft pt-2">
      <span className="inline-flex min-w-0 items-center gap-1 truncate rounded border border-sd-mint/30 bg-sd-mint/10 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold tracking-wider text-sd-mint-text">
        {cert.id}
      </span>
      <a
        href={`/verify/${cert.id}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-medium text-sd-cobalt-text hover:underline"
      >
        Verify <ExternalLink className="h-3 w-3" />
      </a>
    </div>
  )
}

export function ExamCenter({ done, scores, onOpenExam }: { done: string[]; scores: Record<string, number>; onOpenExam: (id: ExamId) => void }) {
  const user = useSoc((s) => s.user)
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

  const walletRows = user && wallet?.userId === user.id ? wallet.rows : []
  const walletByCourse = new Map(walletRows.map((c) => [c.courseCode, c]))
  const earned = EXAM_CATALOG.filter((e) => examPassedFromProgress(e.id, scores))
  const earnedCourseCodes = new Set(earned.map((e) => e.certifies))
  const walletOnly = walletRows.filter((c) => !earnedCourseCodes.has(c.courseCode))
  const totalEarned = earned.length + walletOnly.length

  const readinessFor = (code: string): number | null => {
    const t = trackByCode(code)
    return t ? courseStatus(t, { lessonsDone: done, quizScores: scores }).pct : null
  }

  return (
    <div className="space-y-5">
      <Panel>
        <h2 className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold text-sd-ink">
          <Award className="h-4 w-4 text-sd-cobalt-text" /> Certificate wallet
          <span className="font-mono text-[11px] font-normal text-sd-sec-dim">{totalEarned}/{EXAM_CATALOG.length} earned · server-graded</span>
        </h2>
        {totalEarned > 0 ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {earned.map((e) => {
              const issued = walletByCourse.get(e.certifies)
              return (
                <div key={e.id} className="flex flex-col rounded-lg border border-sd-line bg-sd-surface2/50 p-4">
                  <div className="flex items-center justify-between">
                    <Medal className="h-4 w-4 text-sd-mint-text" />
                    <span className="font-mono text-[9.5px] font-medium uppercase text-sd-mint-text">
                      {issued ? 'issued' : 'certified'}
                    </span>
                  </div>
                  <div className="mt-2 text-[13px] font-semibold leading-snug text-sd-ink">{issued?.name ?? e.certificate}</div>
                  <div className="mt-1 font-mono text-[10px] text-sd-sec-dim">
                    {e.certifies} · {issued
                      ? `${issued.scorePct}% · ${issued.scaledScore ?? '—'}/900 · ${issued.issuedAt.slice(0, 10)}`
                      : `best ${scores[examKeyV2ById(e.id)] != null ? `${scores[examKeyV2ById(e.id)]}%` : `${scores[examKeyById(e.id)] ?? 0}/${e.count}`}`}
                  </div>
                  <div className="flex-1 text-[10.5px] text-sd-sec-mid">{e.name}</div>
                  {issued ? <CredentialFooter cert={issued} /> : null}
                </div>
              )
            })}
            {walletOnly.map((c) => (
              <div key={c.id} className="flex flex-col rounded-lg border border-sd-line bg-sd-surface2/50 p-4">
                <div className="flex items-center justify-between">
                  <Medal className="h-4 w-4 text-sd-mint-text" />
                  <span className="font-mono text-[9.5px] font-medium uppercase text-sd-mint-text">issued</span>
                </div>
                <div className="mt-2 text-[13px] font-semibold leading-snug text-sd-ink">{c.name}</div>
                <div className="mt-1 font-mono text-[10px] text-sd-sec-dim">{c.courseCode} · {c.scorePct}% · {c.scaledScore ?? '—'}/900 · {c.issuedAt.slice(0, 10)}</div>
                <div className="flex-1 text-[10.5px] text-sd-sec-mid">{c.examName}</div>
                <CredentialFooter cert={c} />
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-[12.5px] leading-relaxed text-sd-sec-mid">
            No certificates yet. Pass any of the 7 core exams below in certification mode with its course complete (L1 70% / L2 60% / L3 50% plus ≥60% on hands-on PBQs) and the credential lands here permanently. Specialist level variants are shared-pool level checks — they record a completion, not a certificate.
          </p>
        )}
      </Panel>

      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold text-sd-ink">
            <Trophy className="h-4 w-4 text-sd-cobalt-text" /> Certification exams
            <span className="font-mono text-[11px] font-normal text-sd-sec-dim">7 programs · server-graded · L1 70% / L2 60% / L3 50% + PBQ ≥60%</span>
          </h2>
        </div>
        <div className="mb-3.5 grid grid-cols-2 divide-y divide-sd-line overflow-hidden rounded-xl border border-sd-line bg-sd-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          {[
            { label: 'Total MCQ Bank', val: CERT_BENCHMARKS.reduce((s, b) => s + b.examPool.mcqPool, 0).toLocaleString(), sub: '220–225 per exam' },
            { label: 'Hands-on PBQs', val: String(CERT_BENCHMARKS.reduce((s, b) => s + b.examPool.pbqPool, 0)), sub: '24 per exam (12 types/half)' },
            { label: 'Practice/Cert Overlap', val: '0%', sub: '7 core exams · level variants shared' },
            { label: 'Study Budget', val: `${CERT_BENCHMARKS.reduce((s, b) => s + b.syllabusHours.totalHours, 0).toFixed(0)}h`, sub: 'lessons + labs + prep' },
          ].map((k) => (
            <div key={k.label} className="px-4 py-2.5">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-sd-sec-dim">{k.label}</div>
              <div className="mt-0.5 font-mono text-[18px] font-bold tabular-nums text-sd-ink">{k.val}</div>
              <div className="text-[10.5px] text-sd-sec-mid">{k.sub}</div>
            </div>
          ))}
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {EXAMS_BY_TIER.map((exam) => (
            <ExamCard key={exam.id} exam={exam} scores={scores} readiness={readinessFor(exam.certifies)} onOpen={() => onOpenExam(exam.id)} />
          ))}
        </div>
        <div className="mt-3 rounded-lg border border-sd-line bg-sd-surface p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
              Practice vs cert pool audit (60-Q target paper)
            </span>
            <span className="font-mono text-[10px] text-sd-sec-dim">
              Core exams: disjoint pools, practice and certification never share a question, and only they issue certificates. Specialist level variants (36–115 questions) share one shuffled pool — level checks, not unseen-paper certifications, and passing one does not issue a certificate.
            </span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
            {EXAMS_BY_TIER.map((exam) => {
              const half = Math.floor(exam.count / 2)
              const need = Math.max(0, 220 - exam.count)
              return (
                <div key={exam.id} className="rounded border border-sd-line-soft bg-sd-surface2/60 px-2.5 py-1.5 font-mono text-[10px]">
                  <div className="font-semibold uppercase text-sd-ink">{exam.id}</div>
                  <div className="tabular-nums text-sd-sec-strong">{exam.count} MCQs</div>
                  <div className="text-[9.5px] text-sd-sec-dim">
                    {need === 0 ? `disjoint split ${exam.count - half}/${half}` : `+${need} for disjoint pools`}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <section className="space-y-2.5 border-t border-sd-line pt-5">
        <ReportLabPanel />
      </section>

      <section className="space-y-2.5 border-t border-sd-line pt-5">
        <h2 className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold text-sd-ink">
          <FileSignature className="h-4 w-4 text-sd-cobalt-text" /> Market certification blueprints & high-yield traps
          <span className="font-mono text-[11px] font-normal text-sd-sec-dim">Microsoft SC-200 · SAL1/SAL2 · BTL1/BTL2 · HTB CDSA · CySA+ · Security+</span>
        </h2>
        {CERT_BENCHMARKS.map((b) => (
          <CertBenchmarkPanel key={b.trackCode} benchmark={b} />
        ))}
      </section>
    </div>
  )
}

// ============================================================
// Field glossary
// ============================================================

export function Glossary() {
  const setAcademySeed = useSoc((s) => s.setAcademySeed)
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

  const seeAlso = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return []
    const exact = FIELD_GLOSSARY.find((g) => g.term.toLowerCase() === needle)
    return exact?.related ?? []
  }, [q])

  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold text-sd-ink">
          <BookOpen className="h-4 w-4 text-sd-cobalt-text" /> Field Glossary
          <span className="font-mono text-[11px] font-normal text-sd-sec-dim">{FIELD_GLOSSARY.length} terms · {GLOSSARY_CATS.length} areas</span>
        </h2>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" />
          <Input
            value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search terms…"
            className="h-8 border-sd-line bg-sd-base pl-9 text-[12px] text-sd-ink placeholder:text-sd-sec-dim"
          />
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap gap-1.5">
        {(['All', ...GLOSSARY_CATS] as string[]).map((c) => (
          <button
            key={c} onClick={() => setCat(c as 'All' | GlossaryCat)}
            className={cn('rounded border px-2 py-0.5 text-[11px] font-medium transition-colors',
              cat === c ? 'border-sd-ink bg-sd-ink text-sd-base' : 'border-sd-line bg-sd-surface text-sd-sec hover:border-sd-sec-dim hover:text-sd-ink')}
          >
            {c} <span className="opacity-70">{c === 'All' ? FIELD_GLOSSARY.length : catCounts.get(c) ?? 0}</span>
          </button>
        ))}
      </div>

      {seeAlso.length ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-y border-sd-line-soft py-2 text-[11px]">
          <span className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-dim">See also:</span>
          {seeAlso.map((r) => (
            <button key={r} onClick={() => setQ(r)} className="rounded border border-sd-line bg-sd-surface2 px-2 py-px font-medium text-sd-cobalt-text hover:border-sd-cobalt/60">{r}</button>
          ))}
        </div>
      ) : null}

      <div className="mt-4 divide-y divide-sd-line-soft border-t border-sd-line sm:grid sm:grid-cols-2 sm:gap-px sm:divide-y-0 sm:bg-sd-line xl:grid-cols-3">
        {hits.map((g) => (
          <div key={g.term} className="flex flex-col bg-sd-surface p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="text-[12.5px] font-semibold text-sd-ink">{g.term}</div>
              <span className="shrink-0 font-mono text-[9px] uppercase tracking-wide text-sd-sec-dim">{g.cat}</span>
            </div>
            <p className="mt-1 flex-1 text-[11.5px] leading-relaxed text-sd-sec-mid">{g.def}</p>
            {g.related?.length ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {g.related.map((r) => (
                  <button key={r} onClick={() => setQ(r)} className="rounded border border-sd-line-soft px-1.5 py-px text-[9.5px] text-sd-sec hover:border-sd-cobalt/50 hover:text-sd-cobalt-text">↳ {r}</button>
                ))}
              </div>
            ) : null}
            {(() => {
              const ls = lessonsTeachingTerm(g.term, 2)
              return ls.length ? (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {ls.map((l) => (
                    <button key={l.lessonId} onClick={() => setAcademySeed({ trackCode: l.trackCode, lessonId: l.lessonId })}
                      className="text-[10px] font-medium text-sd-cobalt-text hover:underline"
                      title={`Open the lesson — ${l.trackCode}, ${l.mins} min`}>
                      → {l.title.length > 34 ? l.title.slice(0, 34) + '…' : l.title}
                    </button>
                  ))}
                </div>
              ) : null
            })()}
          </div>
        ))}
        {!hits.length ? <p className="col-span-full bg-sd-surface py-6 text-center text-[13px] text-sd-sec-dim">No glossary terms match &ldquo;{q}&rdquo;{cat !== 'All' ? ` in ${cat}` : ''}.</p> : null}
      </div>
    </Panel>
  )
}
