'use client'

// ============================================================
// BlueTeamDeck SOC — SOC ACADEMY (6.0 · Lesson Studio)
// The Academy shell: one learning hub, four pillars —
//   1. CAREER PATHS   — role-first study plans chaining the real
//                       courses, drills and certification exams
//   2. COURSES        — the Lesson Studio player: chapter
//                       timeline, scroll-spy, reading progress,
//                       server-graded checkpoints, module
//                       rewinds, hands-on labs, capstones
//   3. CERTIFICATION EXAMS — all seven certifications
//                       on equal footing, delivered and graded
//                       SERVER-SIDE: questions ship stripped
//                       (no answer keys in the bundle),
//                       explanations unlock only after submission
//   4. FIELD GLOSSARY — 300+ categorized, cross-linked terms
// This file is the state router only — the surfaces live in
// ./academy/* (catalog, lesson-studio, exam-runner).
// Quiz/exam answers live ONLY in the server-side banks; the
// grading APIs strip them from every GET and reveal them
// exclusively after submission.
// ============================================================

import { useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { ACADEMY_TRACKS, TOTAL_LESSONS, TOTAL_MINUTES } from '@/lib/soc/academy-curriculum'
import { trackExtras } from '@/lib/soc/academy-modules'
import {
  EXAM_CATALOG, examPassedFromProgress,
  type ExamId,
} from '@/lib/soc/academy-exam-registry'
import { CAREER_PATHS, pathById } from '@/lib/soc/academy-paths'
import { FIELD_GLOSSARY } from '@/lib/soc/academy-glossary'
import { lessonKcKey, rewindKey } from '@/lib/soc/academy-quiz-types'
import { certBySlug } from '@/lib/soc/academy-cert-catalog'
import { Panel } from './bits'
import { Segmented } from './interaction'
import { LessonStudio } from './academy/lesson-studio'
import { ExamRunner } from './academy/exam-runner'
import { CourseCard, ExamCenter, Glossary, PathConsole, PathsTab } from './academy/catalog'
import { CourseMap } from './academy/course-map'
import { CertPrep } from './academy/cert-prep'
import { AcademyAccountBar } from './academy/account-bar'
import dynamic from 'next/dynamic'

// Labs panel (~290KB with datasets/engine/packs) loads only when
// the Labs tab is opened, not with the Academy shell.
const AcademyLabsPanel = dynamic(
  () => import('./academy/labs-panel').then((m) => m.AcademyLabsPanel),
  {
    ssr: false,
    loading: () => (
      <p className="rounded-lg border border-sd-line bg-sd-surface px-4 py-6 text-[12.5px] text-sd-sec-mid" aria-live="polite">
        Loading labs, artifact packs and capstones…
      </p>
    ),
  },
)
import { KC_PASS, REWIND_PASS, pathStatus, moduleOfLesson, type PathStatus } from './academy/bits'
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type {  StudyPlanData  } from '@/lib/soc/ai-task-types'
import {
  Award, Download, GraduationCap, Play, Route,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// Offline course book (generated from the same curriculum source by
// scripts/export/generate_book.py — rerun that script after lesson edits).
// One volume covering all seven Academy courses on equal footing: the three
// tier courses (SOC-101 · SOC-201 · SOC-301) and the four advanced courses
// (NET-401 · CLOUD-401 · DET-401 · CTI-401) — 214 lessons, one PDF.
const COURSE_BOOK = {
  file: 'CyberRange-SOC-Academy-Complete-Coursework.pdf',
}

type AcademyTab = 'paths' | 'courses' | 'labs' | 'map' | 'cert-prep' | 'exams' | 'glossary'

interface CertSummaryRow {
  id: string
  courseCode: string
}

// ============================================================
// AcademyView — 6.0 shell: Career Paths / Courses / Map / Cert Prep / Exams / Glossary
// ============================================================
export function AcademyView() {
  const { user, progress, academySeed, setAcademySeed } = useSoc(useShallow((s) => ({ user: s.user, progress: s.progress, academySeed: s.academySeed, setAcademySeed: s.setAcademySeed })))
  const [tab, setTab] = useState<AcademyTab>('paths')
  const [pathId, setPathId] = useState<string | null>(null)
  const [trackCode, setTrackCode] = useState<string | null>(null)
  const [mapTrackCode, setMapTrackCode] = useState<string>(ACADEMY_TRACKS[0]?.code ?? 'SOC-101')
  const [startLessonId, setStartLessonId] = useState<string | undefined>(undefined)
  const [examId, setExamId] = useState<ExamId | null>(null)
  const [certWallet, setCertWallet] = useState<{ userId: string; rows: CertSummaryRow[] } | null>(null)
  // v39 fix (preserved): opening a course from a career path must clear
  // `pathId`, or the path console keeps render priority and the course never
  // appears. We remember the origin path so the course's own back button
  // returns to the path console, not the catalog.
  const [courseFromPath, setCourseFromPath] = useState<string | null>(null)
  // v41: AI study coach — a personalized next-steps plan from real progress data
  const plan = useAiTask<StudyPlanData>('study-plan')
  const [confirmAbandon, setConfirmAbandon] = useState(false)
  const abandonCertAndPlan = async () => {
    if (!plan.certLock) return
    await fetch('/api/soc/academy/exam-attempt', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'abandon', attemptId: plan.certLock.id }),
    }).catch(() => null)
    setConfirmAbandon(false)
    plan.clear()
    void plan.run()
  }

  useEffect(() => {
    if (!user) return
    let alive = true
    fetch('/api/soc/certificates', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('certificates failed'))))
      .then((d: { certificates?: CertSummaryRow[] }) => {
        if (alive) setCertWallet({ userId: user.id, rows: d.certificates ?? [] })
      })
      .catch(() => {
        if (alive) setCertWallet({ userId: user.id, rows: [] })
      })
    return () => { alive = false }
  }, [user])

  // v26: deep link from the Career roadmaps — open the exact exam or the
  // module's first lesson, then clear the seed so back-navigation is natural.
  // Applied on a timeout (async) so no setState fires synchronously in the body.
  useEffect(() => {
    if (!academySeed) return
    const t = setTimeout(() => {
      if (academySeed.examId) setExamId(academySeed.examId as ExamId)
      else {
        if (academySeed.trackCode) { setTrackCode(academySeed.trackCode); setTab('courses') }
        if (academySeed.lessonId) { setStartLessonId(academySeed.lessonId); setTab('courses') }
      }
      setAcademySeed(null)
    }, 0)
    return () => clearTimeout(t)
  }, [academySeed, setAcademySeed])

  const done = progress?.lessonsDone ?? []
  const scores = progress?.quizScores ?? {}

  if (examId) {
    return <ExamRunner examId={examId} onBack={() => setExamId(null)} />
  }
  if (pathId) {
    const p = pathById(pathId)
    if (p) {
      return (
        <PathConsole
          path={p}
          onBack={() => setPathId(null)}
          onOpenCourse={(code) => {
            setCourseFromPath(pathId)
            setPathId(null)
            setTrackCode(code)
            setStartLessonId(undefined)
            document.querySelector('main[role="main"]')?.scrollTo({ top: 0 })
          }}
          onOpenExam={(id) => { setExamId(id); document.querySelector('main[role="main"]')?.scrollTo({ top: 0 }) }}
        />
      )
    }
  }
  if (trackCode) {
    const track = ACADEMY_TRACKS.find((t) => t.code === trackCode)
    if (track) {
      return (
        <LessonStudio
          track={track}
          initialLessonId={startLessonId}
          backLabel={courseFromPath ? 'Back to path' : undefined}
          onBack={() => {
            setTrackCode(null)
            setStartLessonId(undefined)
            // opened from a career path → return to that path console
            if (courseFromPath) {
              setPathId(courseFromPath)
              setCourseFromPath(null)
              document.querySelector('main[role="main"]')?.scrollTo({ top: 0 })
            }
          }}
          onOpenExam={(id) => setExamId(id)}
        />
      )
    }
  }

  const lessonsRead = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.filter((l) => done.includes(l.id)).length, 0)
  const earnedCourseCodes = new Set<string>(
    EXAM_CATALOG.filter((e) => examPassedFromProgress(e.id, scores)).map((e) => e.certifies),
  )
  const walletRows = user && certWallet?.userId === user.id ? certWallet.rows : []
  for (const row of walletRows) earnedCourseCodes.add(row.courseCode)
  const examsPassed = earnedCourseCodes.size
  const kcsPassed = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.filter((l) => (scores[lessonKcKey(l.id)] ?? 0) >= KC_PASS).length, 0)
  const rewindsPassed = ACADEMY_TRACKS.reduce((s, t) => {
    const extras = trackExtras(t.code)
    return s + (extras ? extras.modules.filter((m) => (scores[rewindKey(m.id)] ?? 0) >= REWIND_PASS).length : 0)
  }, 0)
  const totalModules = ACADEMY_TRACKS.reduce((s, t) => s + (trackExtras(t.code)?.modules.length ?? 0), 0)

  // "Continue where you left off" — first lesson not read, else first unpassed rewind (jump to its last lesson)
  const continueStep = (() => {
    for (const t of ACADEMY_TRACKS) {
      const extras = trackExtras(t.code)
      const st = pathStatus(t, extras, done, scores)
      if (st.complete) continue
      const nextLesson = t.lessons.find((l) => !done.includes(l.id))
      if (nextLesson) {
        const mi = moduleOfLesson(extras, nextLesson.id)
        return { track: t, lessonId: nextLesson.id, label: mi ? `Module ${mi.idx + 1} · ${nextLesson.title}` : nextLesson.title }
      }
      const modPending = extras?.modules.find((m) => (scores[rewindKey(m.id)] ?? 0) < REWIND_PASS)
      if (modPending) {
        const lastId = modPending.lessonIds[modPending.lessonIds.length - 1]
        return { track: t, lessonId: lastId, label: `Topic Rewind · ${modPending.title}` }
      }
    }
    return null
  })()

  const mapTrack = ACADEMY_TRACKS.find((t) => t.code === mapTrackCode) ?? ACADEMY_TRACKS[0]
  const mapNextLessonId = mapTrack?.lessons.find((l) => !done.includes(l.id))?.id

  const TABS = [
    { key: 'paths', label: 'Paths', desc: 'Career Paths' },
    { key: 'courses', label: 'Courses', desc: 'Course catalog' },
    { key: 'labs', label: 'Labs & Capstones', desc: 'VM-like hands-on labs' },
    { key: 'map', label: 'Course Map', desc: 'Chapter-by-chapter map' },
    { key: 'cert-prep', label: 'Cert Prep', desc: 'External exam blueprints' },
    { key: 'exams', label: 'Exams', desc: 'Certification Exams' },
    { key: 'glossary', label: 'Glossary', desc: 'Field Glossary' },
  ]

  return (
    <div className="space-y-5">
      {/* header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sd-line pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-[20px] font-semibold tracking-tight text-sd-ink">
            <GraduationCap className="h-5 w-5 text-sd-cobalt-text" />
            Academy
          </h1>
          <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-sd-sec-mid">
            {CAREER_PATHS.length} career paths · {ACADEMY_TRACKS.length} courses — {TOTAL_LESSONS} lessons in {totalModules} modules (~{TOTAL_MINUTES} min) with worked
            investigations, server-graded checkpoints, hands-on labs, {EXAM_CATALOG.length} exams, and a {FIELD_GLOSSARY.length}-term glossary.
          </p>
        </div>
        <a
          href={`/courses/${COURSE_BOOK.file}`}
          download={COURSE_BOOK.file}
          className="flex items-center gap-2 rounded-lg border border-sd-line bg-sd-surface px-3 py-2 text-[11.5px] font-medium text-sd-ink transition-colors hover:border-sd-sec-dim"
        >
          <Download className="h-3.5 w-3.5 text-sd-cobalt-text" /> Offline course book
        </a>
      </div>

      {/* v213 (MULTIUSER): learner account bar */}
      <AcademyAccountBar />

      {/* tabs */}
      <Segmented options={TABS} active={tab} onSelect={(k) => setTab(k as AcademyTab)} className="w-fit" />

      {tab === 'paths' ? (
        <PathsTab done={done} scores={scores} onOpenPath={(id) => { setPathId(id); document.querySelector('main[role="main"]')?.scrollTo({ top: 0 }) }} />
      ) : null}

      {tab === 'courses' ? (
        <>
          {/* continue bar */}
          {continueStep ? (
            <button
              onClick={() => { setTrackCode(continueStep.track.code); setStartLessonId(continueStep.lessonId); document.querySelector('main[role="main"]')?.scrollTo({ top: 0 }) }}
              className="group flex w-full flex-wrap items-center justify-between gap-4 rounded-lg border border-sd-line bg-sd-surface px-4 py-3.5 text-left transition-colors hover:border-sd-cobalt/60"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sd-cobalt-btn text-sd-on-cobalt">
                  <Play className="h-4 w-4 fill-current" />
                </span>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-sd-sec-dim">Continue where you left off</div>
                  <div className="mt-0.5 text-[14px] font-semibold text-sd-ink">{continueStep.track.code} — {continueStep.track.name}</div>
                  <div className="text-[11.5px] text-sd-sec-mid">Up next: {continueStep.label}</div>
                </div>
              </div>
              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-sd-cobalt-text">
                Resume <Route className="h-4 w-4" />
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2.5 rounded-lg border border-sd-mint/30 bg-sd-mint-wash/50 px-4 py-3 text-[12.5px] text-sd-mint-text">
              <Award className="h-4 w-4 shrink-0" /> Every course is complete — keep certifying in the Exam Center or run the capstones again.
            </div>
          )}

          {/* KPI strip */}
          <div className="grid grid-cols-2 divide-y divide-sd-line overflow-hidden rounded-lg border border-sd-line bg-sd-surface xl:grid-cols-4 xl:divide-x xl:divide-y-0">
            <div className="px-4 py-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-sd-sec-dim">Lessons read</div>
              <div className="mt-1 font-mono text-[22px] font-semibold tabular-nums text-sd-ink">{lessonsRead}</div>
              <div className="text-[11px] text-sd-sec-mid">of {TOTAL_LESSONS} across curriculum</div>
            </div>
            <div className="px-4 py-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-sd-sec-dim">Checkpoints passed</div>
              <div className="mt-1 font-mono text-[22px] font-semibold tabular-nums text-sd-ink">{kcsPassed}</div>
              <div className="text-[11px] text-sd-sec-mid">of {TOTAL_LESSONS} server-graded</div>
            </div>
            <div className="px-4 py-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-sd-sec-dim">Module rewinds</div>
              <div className="mt-1 font-mono text-[22px] font-semibold tabular-nums text-sd-ink">{rewindsPassed}</div>
              <div className="text-[11px] text-sd-sec-mid">of {totalModules} assessments</div>
            </div>
            <div className="px-4 py-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-sd-sec-dim">Certifications</div>
              <div className="mt-1 font-mono text-[22px] font-semibold tabular-nums text-sd-ink">{examsPassed}</div>
              <div className="text-[11px] text-sd-sec-mid">of {EXAM_CATALOG.length} earned</div>
            </div>
          </div>

          {/* v41: AI study plan — what to study next and why, from real scores */}
          {plan.certLock && !plan.busy ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sd-line bg-sd-surface/40 px-4 py-3">
              <div className="text-[12px] text-sd-sec">
                <span className="font-semibold text-sd-ink-2">Certification exam in progress.</span>{' '}
                AI help is locked during the live exam ({Math.max(1, Math.round(plan.certLock.remainingSec / 60))} min left). Resume it, or abandon it to unlock your study plan. Abandoning counts as a failed attempt.
              </div>
              <div className="flex flex-wrap gap-2">
                <AiButton busy={false} label="Resume exam" onClick={() => setExamId(plan.certLock!.examId as ExamId)} />
                {confirmAbandon ? (
                  <AiButton busy={false} label="Confirm abandon" onClick={() => void abandonCertAndPlan()} />
                ) : (
                  <AiButton busy={false} label="Abandon exam" onClick={() => setConfirmAbandon(true)} />
                )}
              </div>
            </div>
          ) : (!plan.data && !plan.busy && !plan.error) ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sd-line bg-sd-surface/40 px-4 py-3">
              <div className="text-[12px] text-sd-sec">
                <span className="font-semibold text-sd-ink-2">Not sure what to study next?</span> The AI coach builds a plan from your checkpoint scores, rewind results and unfinished lessons.
              </div>
              <AiButton busy={plan.busy} label="Build my AI study plan" onClick={() => void plan.run()} />
            </div>
          ) : (
            <AiPanel
              title="AI study plan"
              busy={plan.busy}
              error={plan.error}
              onRetry={() => void plan.run()}
              onClose={() => plan.clear()}
              source={plan.source}
            >
              {plan.data ? (
                <div className="space-y-2.5">
                  <p className="text-[13px] font-semibold leading-snug text-sd-ink">{plan.data.focus}</p>
                  <div className="space-y-1.5">
                    {plan.data.steps.map((s, i) => (
                      <div key={i} className="flex items-start gap-2 rounded-lg border border-sd-line/70 bg-sd-base/50 px-3 py-2">
                        <span className="mt-px font-mono text-[10px] font-bold text-sd-cobalt-deep">{i + 1}.</span>
                        <div>
                          <div className="text-[12.5px] font-semibold text-sd-ink">{s.title}</div>
                          <div className="text-[11.5px] leading-snug text-sd-sec-mid">{s.detail}{s.track ? <span className="ml-1.5 rounded bg-sd-line/80 px-1.5 py-px font-mono text-[9px] uppercase text-sd-sec">{s.track}</span> : null}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] italic text-sd-sec-mid">Milestone: {plan.data.milestone}</p>
                </div>
              ) : null}
            </AiPanel>
          )}

          {/* courses */}
          <div>
            <h2 className="mb-3 flex flex-wrap items-center gap-2 text-sm font-bold text-sd-ink">
              <Route className="h-4 w-4 text-sd-cobalt-deep" /> Course catalog
              <span className="hidden text-[10.5px] font-normal text-sd-sec-dim sm:inline">lesson → checkpoint → rewind quiz → hands-on lab → capstone → certification</span>
            </h2>
            <div className="grid gap-4 xl:grid-cols-2">
              {ACADEMY_TRACKS.map((t) => (
                <CourseCard
                  key={t.code} track={t} done={done} scores={scores}
                  onOpen={() => { setTrackCode(t.code); setStartLessonId(undefined); document.querySelector('main[role="main"]')?.scrollTo({ top: 0 }) }}
                />
              ))}
            </div>
          </div>
        </>
      ) : null}

      {tab === 'labs' ? <AcademyLabsPanel /> : null}

      {tab === 'map' && mapTrack ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {ACADEMY_TRACKS.map((t) => {
              const active = t.code === mapTrack.code
              return (
                <button
                  key={t.code}
                  type="button"
                  onClick={() => setMapTrackCode(t.code)}
                  className={cn(
                    'rounded-lg border px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors',
                    active
                      ? 'border-sd-cobalt/60 bg-sd-cobalt/15 text-sd-cobalt-pale'
                      : 'border-sd-line bg-sd-surface text-sd-sec hover:border-sd-sec-dim hover:text-sd-ink',
                  )}
                >
                  {t.code} <span className="ml-1 font-sans text-[10px] font-normal opacity-75">{t.tier}</span>
                </button>
              )
            })}
          </div>
          <CourseMap
            track={mapTrack}
            extras={trackExtras(mapTrack.code)}
            done={done}
            currentLessonId={mapNextLessonId}
            scores={scores}
            onOpenLesson={(i) => {
              const lesson = mapTrack.lessons[i]
              setTrackCode(mapTrack.code)
              setStartLessonId(lesson?.id)
              document.querySelector('main[role="main"]')?.scrollTo({ top: 0 })
            }}
            onOpenLab={(moduleId) => {
              const extras = trackExtras(mapTrack.code)
              const mod = extras?.modules.find((m) => m.id === moduleId)
              const lastLessonId = mod?.lessonIds?.[mod.lessonIds.length - 1]
              setTrackCode(mapTrack.code)
              setStartLessonId(lastLessonId)
              document.querySelector('main[role="main"]')?.scrollTo({ top: 0 })
            }}
          />
        </div>
      ) : null}

      {tab === 'cert-prep' ? (
        <CertPrep
          done={done}
          scores={scores}
          onOpenDrill={(ref) => {
            const slug = ref.replace(/^cert:/, '')
            const cert = certBySlug(slug)
            if (cert) {
              setExamId(cert.readiness.source)
              document.querySelector('main[role="main"]')?.scrollTo({ top: 0 })
            }
          }}
          onOpenCourse={(code, lessonId) => {
            setTrackCode(code)
            setStartLessonId(lessonId)
            document.querySelector('main[role="main"]')?.scrollTo({ top: 0 })
          }}
        />
      ) : null}

      {tab === 'exams' ? (
        <ExamCenter done={done} scores={scores} onOpenExam={(id) => { setExamId(id); document.querySelector('main[role="main"]')?.scrollTo({ top: 0 }) }} />
      ) : null}

      {tab === 'glossary' ? <Glossary /> : null}

      {ACADEMY_TRACKS.length === 0 ? (
        <Panel><p className="p-4 text-center text-sm text-sd-sec-mid">No tracks configured.</p></Panel>
      ) : null}
    </div>
  )
}

// re-exported for any external consumer (kept stable across the 6.0 split)
export { pathStatus, type PathStatus }
