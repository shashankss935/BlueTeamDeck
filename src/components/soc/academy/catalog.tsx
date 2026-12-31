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
    <div className="space-y-5">
      {/* Compact editorial intro + single hairline 4-metric bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sd-line pb-4">
        <div className="max-w-2xl">
          <h2 className="font-display text-[17px] font-bold tracking-[-0.02em] text-sd-ink">Pick the role, follow the path</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-sd-sec-mid">
            Seven role-first study plans chaining courses, practice stations, and server-graded exams — every percentage is computed from real platform progress.
          </p>
        </div>
        <div className="grid grid-cols-2 divide-x divide-sd-line overflow-hidden rounded-lg border border-sd-line bg-sd-surface sm:grid-cols-4">
          {[
            { label: 'Complete', val: `${complete}/${CAREER_PATHS.length}` },
            { label: 'In progress', val: active },
            { label: 'Certs earned', val: `${certs}/${EXAM_CATALOG.length}` },
            { label: 'Lessons read', val: `${lessonsRead}/${TOTAL_LESSONS}` },
          ].map((m) => (
            <div key={m.label} className="px-3.5 py-2">
              <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-sd-sec-dim">{m.label}</div>
              <div className="mt-0.5 font-display text-[16px] font-bold tabular-nums text-sd-ink">{m.val}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {stats.map(({ p, pct, complete: c }) => (
          <PathCard key={p.id} path={p} pct={pct} complete={c} onOpen={() => onOpenPath(p.id)} />
        ))}
      </div>
    </div>
  )
}

function PathCard({ path, pct, complete, onOpen }: { path: CareerPath; pct: number; complete: boolean; onOpen: () => void }) {
  const certs = path.steps.filter((s) => s.kind === 'exam').length
  const drills = path.steps.filter((s) => s.kind === 'practice').length

  return (
    <button
      onClick={onOpen}
      className={cn(
        'group flex flex-col rounded-lg border bg-sd-surface p-5 text-left transition-colors hover:border-sd-soft',
        complete ? 'border-sd-mint/40' : 'border-sd-line',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[10.5px] text-sd-sec-dim">
          <span className="font-semibold text-sd-sec-strong">{path.code}</span>
          <span>·</span>
          <span>{certs} cert{certs > 1 ? 's' : ''}</span>
          {drills > 0 ? <><span>·</span><span>{drills} drill{drills > 1 ? 's' : ''}</span></> : null}
        </div>
        <span className={cn('font-mono text-[11px] font-semibold tabular-nums', complete ? 'text-sd-mint-text' : 'text-sd-sec-mid')}>
          {complete ? 'Complete' : `${pct}%`}
        </span>
      </div>

      <h3 className="mt-3 font-display text-[16px] font-bold leading-snug tracking-[-0.015em] text-sd-ink">{path.name}</h3>
      <p className="mt-1 text-[12.5px] leading-relaxed text-sd-sec-mid">{path.tagline}</p>

      <p className="mt-3 line-clamp-2 text-[11.5px] leading-relaxed text-sd-sec">{path.outcome}</p>
      <div className="mt-2 truncate font-mono text-[10.5px] text-sd-sec-dim">{path.outcomeRoles.slice(0, 3).join(' · ')}</div>

      <div className="flex-1" />

      <div className="mt-5 space-y-2 border-t border-sd-line pt-3">
        <Progress value={pct} className={cn('h-1 bg-sd-surface2', complete && '[&>div]:bg-sd-mint')} />
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-mono text-sd-sec-dim">{path.steps.filter((s) => s.kind === 'course').map((s) => s.ref).join(' · ')}</span>
          <span className="inline-flex items-center gap-1 font-semibold text-sd-ink transition-transform group-hover:translate-x-0.5">
            {complete ? 'Review' : pct > 0 ? 'Continue' : 'Start path'}
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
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
  const nextStep = steps.find((s) => !s.done)

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-sd-sec-mid transition-colors hover:text-sd-ink"
      >
        <ChevronRight className="h-3.5 w-3.5 rotate-180" /> Back to Career Paths
      </button>

      {/* clean editorial hero — zero nested cards */}
      <div className="flex flex-wrap items-start justify-between gap-6 border-b border-sd-line pb-5">
        <div className="min-w-0 flex-1 max-w-3xl">
          <div className="flex items-center gap-2 font-mono text-[11px] text-sd-sec-dim">
            <span className="font-semibold text-sd-sec-strong">{path.code}</span>
            <span>·</span>
            <span>{complete ? 'Path complete' : `${pct}% earned`}</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.025em] text-sd-ink">{path.name}</h1>
          <p className="mt-1.5 text-[14px] text-sd-sec">{path.tagline}</p>
          <p className="mt-3 text-[12.5px] leading-relaxed text-sd-sec-mid"><span className="font-semibold text-sd-ink">Outcome:</span> {path.outcome}</p>
          <p className="mt-1 text-[12px] leading-relaxed text-sd-sec-mid"><span className="font-semibold text-sd-ink">Audience:</span> {path.audience}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {path.outcomeRoles.map((r) => (
              <span key={r} className="rounded border border-sd-line bg-sd-surface2 px-2 py-0.5 text-[10.5px] text-sd-sec-strong">{r}</span>
            ))}
          </div>
        </div>
        <div className="w-40 shrink-0 space-y-1.5">
          <div className="flex items-baseline justify-between">
            <span className="text-[10.5px] font-medium uppercase tracking-wider text-sd-sec-dim">Progress</span>
            <span className="font-display text-2xl font-bold tabular-nums text-sd-ink">{pct}%</span>
          </div>
          <Progress value={pct} className={cn('h-1.5 bg-sd-surface2', complete && '[&>div]:bg-sd-mint')} />
          <div className="text-[10.5px] text-sd-sec-dim">{steps.filter((s) => s.done).length} of {steps.length} milestones</div>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* refined syllabus timeline — hairline rows inside one quiet surface */}
        <div className="lg:col-span-2">
          <h2 className="mb-3 flex items-baseline gap-2 font-display text-[14px] font-bold text-sd-ink">
            Milestones
            <span className="font-sans text-[11px] font-normal text-sd-sec-dim">completed in order from real progress</span>
          </h2>
          <div className="divide-y divide-sd-line overflow-hidden rounded-lg border border-sd-line bg-sd-surface">
            {steps.map((s, i) => {
              const isNext = nextStep === s && !complete
              return (
                <div key={i} className={cn('p-4 sm:p-5', isNext && 'bg-sd-surface2/35')}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span className={cn(
                        'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-semibold',
                        s.done ? 'border-sd-mint bg-sd-mint/15 text-sd-mint-text'
                          : isNext ? 'border-sd-orange-btn bg-sd-orange-btn text-sd-on-orange'
                          : 'border-sd-line bg-sd-surface2 text-sd-sec-mid',
                      )}>
                        {s.done ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-sd-sec-dim">
                          {s.kind === 'course' ? 'Course' : s.kind === 'exam' ? 'Certification exam' : 'Practice station'}
                          {s.step.viewLabel ? ` · ${s.step.viewLabel}` : ''}
                        </div>
                        <div className="mt-0.5 font-display text-[15px] font-bold text-sd-ink">{s.step.label}</div>
                        <p className="mt-1.5 text-[12.5px] leading-relaxed text-sd-sec-mid">{s.step.detail}</p>
                        {s.sub ? <p className="mt-2 font-mono text-[10.5px] text-sd-sec-dim">{s.sub}</p> : null}
                        {s.pct != null ? <Progress value={s.pct} className={cn('mt-2 h-1 max-w-sm bg-sd-surface2', s.done && '[&>div]:bg-sd-mint')} /> : null}
                      </div>
                    </div>
                    {s.kind === 'course' && s.step.ref ? (
                      <Button size="sm" variant={isNext ? 'default' : 'outline'} className="h-8 shrink-0 px-3 text-[11.5px]" onClick={() => onOpenCourse(s.step.ref!)}>
                        Open course <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                      </Button>
                    ) : s.kind === 'exam' && s.step.ref ? (
                      <Button size="sm" variant={isNext ? 'default' : 'outline'} className="h-8 shrink-0 px-3 text-[11.5px]" onClick={() => onOpenExam(s.step.ref as ExamId)}>
                        Open exam <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                      </Button>
                    ) : s.step.view ? (
                      <Button size="sm" variant="outline" className="h-8 shrink-0 px-3 text-[11.5px]" onClick={() => setView(s.step.view!)}>
                        Open station <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* right column — quiet hairline-divided editorial notes */}
        <div className="space-y-6">
          <div>
            <h3 className="flex items-center gap-2 border-b border-sd-line pb-2 font-display text-[13px] font-bold text-sd-ink">
              <BookMarked className="h-3.5 w-3.5 text-sd-sec-mid" /> Skills you can defend
            </h3>
            <ul className="mt-3 divide-y divide-sd-line/60">
              {path.skills.map((sk) => (
                <li key={sk} className="flex items-start gap-2.5 py-2 text-[12px] leading-relaxed text-sd-sec">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sd-mint-text" />
                  <span>{sk}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="flex items-center gap-2 border-b border-sd-line pb-2 font-display text-[13px] font-bold text-sd-ink">
              <Compass className="h-3.5 w-3.5 text-sd-sec-mid" /> How progress is measured
            </h3>
            <p className="mt-2.5 text-[12px] leading-relaxed text-sd-sec-mid">
              Course milestones read real lesson completions, knowledge checks, labs, capstone, and final exam state.
              Exam milestones reflect your best server-graded score. Nothing on this page is self-reported.
            </p>
          </div>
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
  const certified = exam ? examPassedFromProgress(exam.id, scores) : false
  const nextLesson = track.lessons.find((l) => !done.includes(l.id))
  const readPct = Math.round((lessonsDone / track.lessons.length) * 100)

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'group flex flex-col rounded-lg border bg-sd-surface p-5 text-left transition-colors hover:border-sd-soft',
        st.complete ? 'border-sd-mint/45' : 'border-sd-line',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[10.5px] text-sd-sec-dim">
          <span className="font-semibold text-sd-sec-strong">{track.code}</span>
          <span>·</span>
          <span>{track.tier}</span>
          {st.complete ? <><span>·</span><span className="font-semibold text-sd-mint-text">Complete</span></> : null}
          {certified ? <><span>·</span><span className="font-semibold text-sd-mint-text">Certified</span></> : null}
        </div>
        <span className="font-mono text-[11px] font-semibold tabular-nums text-sd-sec-mid">{readPct}%</span>
      </div>

      <h3 className="mt-3 font-display text-[16px] font-bold leading-snug tracking-[-0.015em] text-sd-ink">{track.name}</h3>
      <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-sd-sec-mid">{track.blurb}</p>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-sd-sec-dim">
        <span>{track.meta.difficulty}</span>
        <span>·</span>
        <span>{modulesN} modules · {track.lessons.length} lessons</span>
        <span>·</span>
        <span>~{mins} min</span>
      </div>

      <div className="flex-1" />

      <div className="mt-5 space-y-2 border-t border-sd-line pt-3">
        <div className="flex items-center justify-between font-mono text-[10.5px] text-sd-sec-dim">
          <span>Checks {st.kcsPassed}/{track.lessons.length} · Rewinds {st.rewindsPassed}/{modulesN}</span>
          <span className="text-sd-sec-strong">{lessonsDone}/{track.lessons.length}</span>
        </div>
        <Progress value={readPct} className={cn('h-1 bg-sd-surface2', st.complete && '[&>div]:bg-sd-mint')} />
        <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
          <span className="min-w-0 truncate text-sd-sec-dim">
            {nextLesson ? nextLesson.title : exam ? `Exam: ${exam.name}` : 'All lessons read'}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-sd-ink transition-transform group-hover:translate-x-0.5">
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
  return (
    <button
      onClick={onOpen}
      className={cn(
        'card-hover group flex flex-col rounded-lg border p-4 text-left transition-colors',
        certified ? 'border-sd-mint/30 bg-sd-surface' : 'border-sd-line bg-sd-surface hover:border-sd-soft',
      )}
    >
      <div className="flex items-start justify-between">
        <FileSignature className={cn('h-4 w-4', certified ? 'text-sd-mint' : 'text-sd-sec-dim group-hover:text-sd-ink')} />
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" className={cn('rounded-md border text-[9px] uppercase', TIER_STYLES[exam.tier])}>{exam.tier}</Badge>
          <Badge variant="outline" className={cn('rounded-md border text-[9px] uppercase', certified ? 'border-sd-mint/35 bg-sd-mint/10 text-sd-mint-text' : 'border-sd-line bg-sd-surface2 text-sd-sec-mid')}>
            {certified ? 'CERTIFIED' : exam.difficulty}
          </Badge>
        </div>
      </div>
      <div className="font-display mt-2.5 text-[14px] font-semibold text-sd-ink group-hover:text-sd-cobalt-text">{exam.name}</div>
      <p className="mt-1 line-clamp-3 flex-1 text-[11.5px] leading-relaxed text-sd-sec-mid">{exam.blurb}</p>
      <div className="mt-2.5 flex flex-wrap gap-1">
        {exam.topics.slice(0, 4).map((t) => (
          <span key={t} className="rounded border border-sd-line bg-sd-surface2/60 px-1.5 py-px text-[9.5px] text-sd-sec-mid">{t}</span>
        ))}
        {exam.topics.length > 4 ? <span className="px-1 text-[9.5px] text-sd-sec-dim">+{exam.topics.length - 4} more</span> : null}
      </div>
      {readiness != null ? (
        <div className="mt-3">
          <div className="flex justify-between text-[10px] text-sd-sec-dim">
            <span>course readiness</span><span className="font-mono tabular-nums">{readiness}%</span>
          </div>
          <Progress value={readiness} className="mt-1 h-1 bg-sd-line" />
        </div>
      ) : null}
      <div className="mt-3 flex items-center justify-between border-t border-sd-line pt-2.5 text-[10.5px]">
        <span className="text-sd-sec-dim">{exam.count} questions · pass {passMarkById(exam.id)}</span>
        <span className={cn('font-semibold tabular-nums', certified ? 'text-sd-mint-text' : best != null ? 'text-sd-ink-2' : 'text-sd-sec-dim')}>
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
        <div key={c.id} className="rounded-lg border border-sd-line bg-sd-surface2/40 p-4">
          <div className="flex items-center justify-between">
            <Medal className="h-4 w-4 text-sd-mint-text" />
            <span className="rounded border border-sd-mint/30 bg-sd-mint/10 px-1.5 py-px text-[9px] font-semibold uppercase text-sd-mint-text">issued</span>
          </div>
          <div className="mt-2.5 text-[12.5px] font-semibold leading-snug text-sd-ink">{c.name}</div>
          <div className="mt-1 text-[10.5px] text-sd-sec-mid">{c.courseCode} · {c.scorePct}% · scaled {c.scaledScore ?? '—'}/900 · {c.issuedAt.slice(0, 10)}</div>
          <div className="mt-2 flex items-center justify-between gap-2 border-t border-sd-line pt-2">
            <code className="font-mono text-[10px] font-semibold tracking-wider text-sd-cobalt-text">{c.id}</code>
            <a href={`/verify/${c.id}`} target="_blank" rel="noreferrer"
              className="shrink-0 rounded-md border border-sd-line bg-sd-surface px-2 py-0.5 text-[10px] font-medium text-sd-ink-2 hover:border-sd-soft">verify →</a>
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
        <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-sd-ink">
          <Award className="h-4 w-4 text-sd-sec-mid" /> Certificate wallet
          <span className="text-[11px] font-normal text-sd-sec-dim">{earned.length}/{EXAM_CATALOG.length} earned — backed by server-graded scores</span>
        </h2>
        {earned.length ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {earned.map((e) => (
              <div key={e.id} className="rounded-lg border border-sd-line bg-sd-surface2/40 p-4">
                <div className="flex items-center justify-between">
                  <Medal className="h-4 w-4 text-sd-mint-text" />
                  <span className="rounded border border-sd-mint/30 bg-sd-mint/10 px-1.5 py-px text-[9px] font-semibold uppercase text-sd-mint-text">certified</span>
                </div>
                <div className="mt-2.5 text-[12.5px] font-semibold leading-snug text-sd-ink">{e.certificate}</div>
                <div className="mt-1 text-[10.5px] text-sd-sec-mid">{e.certifies} · best {scores[examKeyV2ById(e.id)] != null ? `${scores[examKeyV2ById(e.id)]}%` : `${scores[examKeyById(e.id)] ?? 0}/${e.count}`}</div>
                <div className="text-[9.5px] text-sd-sec-dim">{e.name}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-lg border border-sd-line bg-sd-surface2/30 p-4 text-[12px] leading-relaxed text-sd-sec-mid">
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
