'use client'

// ============================================================
// CyberRange SOC — Academy 6.0 · certification exam runner
// Paginated, timed, server-graded. The behavioral contract is
// EXACTLY the Academy 2.0 one:
//   • GET /api/soc/academy/exam returns questions STRIPPED of
//     answer/explain — the browser never holds an answer key
//   • POST /api/soc/academy/exam grades server-side and returns
//     score, per-question explanations, topic breakdown, XP
//   • best score is kept; only improvement pays XP
// Restyled for Academy 6.0: question cards with letter keys, a
// cleaner palette + topic breakdown, and a results hero.
// ============================================================

import { useEffect, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { DIFFICULTY_STYLES, isExamPassedById, examKeyById, type ExamId } from '@/lib/soc/academy-exam-registry'
import type { QuizGradeResult } from '@/lib/soc/academy-quiz-types'
import type { ExamCaseFile } from '@/lib/soc/academy-types'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Panel } from '../bits'
import { AiButton, AiPanel, useAiTask } from '../ai/ai-kit'
import type { QuizCoachData } from '@/lib/soc/ai-tasks'
import {
  AlertTriangle, Award, CheckCircle2, ChevronLeft, FileSignature, FolderOpen, ListChecks,
  RefreshCw, RotateCcw, Target, Timer,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 10

/** v53 — the case file an investigation question is answered from: scenario + synthetic evidence artifacts. */
function CaseFileBlock({ caseFile }: { caseFile: ExamCaseFile }) {
  return (
    <div className="mt-2.5 rounded-xl border border-violet-500/25 bg-violet-500/[0.04] p-3">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-violet-300">
        <FolderOpen className="h-3.5 w-3.5" /> Case file — investigation
      </div>
      <p className="mt-1.5 text-[12px] leading-relaxed text-zinc-300">{caseFile.scenario}</p>
      <div className="mt-2.5 space-y-2">
        {caseFile.artifacts.map((a, ai) => (
          <div key={ai} className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950/80">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 px-2.5 py-1.5">
              <span className="text-[10.5px] font-semibold leading-snug text-zinc-300">{a.label}</span>
              <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-px font-mono text-[9px] uppercase text-zinc-500">{a.kind}</span>
            </div>
            <pre className="overflow-x-auto px-2.5 py-2 font-mono text-[10.5px] leading-relaxed text-zinc-400">{a.content}</pre>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[10.5px] italic text-zinc-600">All evidence above is synthetic training data authored for this exam.</p>
    </div>
  )
}

/** Wire shape of GET /api/soc/academy/exam — questions with answers/explanations stripped. */
interface ExamWire {
  id: string
  name: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  tier: string
  blurb: string
  passPct: number
  passMark: number
  xpPerCorrect: number
  total: number
  topics: string[]
  questions: Array<{ q: string; options: string[]; topic: string; caseFile?: ExamCaseFile }>
}

/** Wire shape of POST /api/soc/academy/exam — the server's authoritative grading result. */
interface ExamPostResponse {
  ok: boolean
  score: number
  total: number
  passMark: number
  passed: boolean
  results: QuizGradeResult[]
  topics: Array<{ topic: string; got: number; total: number }>
  xpDelta: number
  message: string
}

export function ExamRunner({ examId, onBack }: { examId: ExamId; onBack: () => void }) {
  const { progress, refresh } = useSoc()
  const [exam, setExam] = useState<ExamWire | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [started, setStarted] = useState(false)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [page, setPage] = useState(0)
  const [result, setResult] = useState<ExamPostResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [showAllReview, setShowAllReview] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  // v47: AI exam debrief — quiz-coach reused on the graded result (the guard
  // caps items at 12; larger miss counts coach the first 12 honestly)
  const coach = useAiTask<QuizCoachData>('quiz-coach')

  const key = examKeyById(examId)
  const best = progress?.quizScores?.[key]
  const passedBefore = isExamPassedById(examId, best)

  // server-authoritative delivery: fetch the STRIPPED question set
  useEffect(() => {
    let alive = true
    setExam(null); setLoadError(false); setStarted(false)
    setAnswers({}); setPage(0); setResult(null); setConfirmOpen(false); setShowAllReview(false); setElapsed(0)
    fetch(`/api/soc/academy/exam?id=${encodeURIComponent(examId)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('exam fetch failed'))))
      .then((d: ExamWire) => { if (alive && d?.questions?.length) setExam(d); else if (alive) setLoadError(true) })
      .catch(() => { if (alive) setLoadError(true) })
    return () => { alive = false }
  }, [examId, attempt])

  useEffect(() => {
    if (!started || result) return
    const t = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [started, result])

  const total = exam?.questions.length ?? 0
  // v53: the investigation part — questions that carry a case file
  const invCount = exam?.questions.filter((q) => q.caseFile).length ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const answered = Object.keys(answers).length
  const need = exam?.passMark ?? 0
  const unanswered = total - answered

  // server-side grading — the POST returns the score, per-question
  // explanations and the topic breakdown; persistence + XP live server-side
  const submit = async () => {
    if (!exam) return
    setBusy(true)
    try {
      const ordered = exam.questions.map((_, i) => answers[i] ?? -1) // -1 = unanswered (graded wrong)
      const r = await fetch('/api/soc/academy/exam', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: examId, answers: ordered }),
      })
      const d = (await r.json()) as ExamPostResponse
      if (d?.ok) {
        setResult(d)
        coach.clear() // v47: a new attempt gets a fresh debrief
        void refresh()
        document.querySelector('main[role="main"]')?.scrollTo({ top: 0, behavior: 'smooth' })
      }
    } finally { setBusy(false) }
  }

  const retake = () => {
    setAnswers({}); setPage(0); setResult(null); setConfirmOpen(false); setShowAllReview(false); setElapsed(0); setStarted(false)
    coach.clear() // v47: stale debrief must not survive into the retake
  }

  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`

  // ---------- loading / error ----------
  if (!exam) {
    return (
      <div className="space-y-3">
        <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
          <ChevronLeft className="mr-1.5 h-3.5 w-3.5" /> Exam Center
        </Button>
        <Panel>
          {loadError ? (
            <div className="flex flex-col items-start gap-2.5 p-2">
              <p className="flex items-center gap-2 text-[12.5px] text-red-400"><AlertTriangle className="h-4 w-4" /> Could not load this exam from the server.</p>
              <p className="text-[11.5px] text-zinc-600">Check your connection and retry — exam questions are served stripped of answers, so they come from the API every time.</p>
              <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 px-2.5 text-[11px] hover:text-zinc-100" onClick={() => setAttempt((a) => a + 1)}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retry
              </Button>
            </div>
          ) : (
            <p className="flex items-center gap-2 p-2 text-[11.5px] text-zinc-500">
              <Timer className="h-3.5 w-3.5 animate-pulse text-cyan-400" /> Loading exam from the server — answer keys never ship to the browser.
            </p>
          )}
        </Panel>
      </div>
    )
  }

  // ---------- intro ----------
  if (!started && !result) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
          <ChevronLeft className="mr-1.5 h-3.5 w-3.5" /> Exam Center
        </Button>
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2.5 text-lg font-bold text-zinc-100">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10">
                <FileSignature className="h-5 w-5 text-cyan-300" />
              </span>
              {exam.name}
            </h2>
            <Badge variant="outline" className={cn('border text-[10px] uppercase', DIFFICULTY_STYLES[exam.difficulty])}>{exam.difficulty} · {exam.tier}</Badge>
          </div>
          <p className="mt-2.5 text-[12.5px] leading-relaxed text-zinc-500">{exam.blurb}</p>

          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { l: 'Questions', v: String(total) },
              { l: 'Pass mark', v: `${need}/${total} (${Math.round(exam.passPct * 100)}%)` },
              { l: 'XP per correct', v: `+${exam.xpPerCorrect}` },
              { l: 'Your best', v: best != null ? `${best}/${total}` : '—' },
            ].map((s) => (
              <div key={s.l} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5 text-center">
                <div className="text-xl font-bold tabular-nums text-zinc-100">{s.v}</div>
                <div className="mt-0.5 text-[10px] uppercase tracking-wider text-zinc-600">{s.l}</div>
              </div>
            ))}
          </div>

          {passedBefore ? (
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-teal-500/30 bg-teal-500/5 p-3.5 text-[12px] text-teal-300">
              <Award className="h-4 w-4 shrink-0" /> You already passed this certification (best {best}/{total}). Retake to improve — only improvement earns XP.
            </div>
          ) : null}

          {/* knowledge areas */}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Knowledge areas:</span>
            {exam.topics.map((t) => (
              <span key={t} className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10.5px] text-zinc-400">{t}</span>
            ))}
          </div>

          {/* v53: the investigation part */}
          {invCount > 0 ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-violet-500/30 bg-violet-500/5 p-3.5 text-[12px] leading-relaxed text-violet-200">
              <FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
              <span>
                <span className="font-bold text-violet-300">Part B — investigation ({invCount} case-file question{invCount > 1 ? 's' : ''}):</span> these hand you the
                artifacts a real analyst works from — logs, email headers, event timelines, sandbox reports — and ask for the call you would make on shift.
                Same server-side grading, same pass mark; the case files are marked violet in the question palette.
              </span>
            </div>
          ) : null}

          <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5 text-[11.5px] leading-relaxed text-zinc-500">
            <span className="font-bold text-zinc-300">How it works:</span> {total} questions served {PAGE_SIZE} per page ({invCount > 0 ? `${total - invCount} knowledge + ${invCount} investigation` : 'all knowledge'}),
            delivered and graded on the server — the correct answers never exist in your browser until you submit. Unanswered questions count as wrong. After submitting you get a full
            answer review with explanations and a per-topic score breakdown. Your best score is kept; only the improvement pays XP.
          </div>

          <Button size="sm" className="mt-5 h-11 w-full bg-cyan-500 text-sm font-bold text-zinc-950 hover:bg-cyan-400" onClick={() => setStarted(true)}>
            <Timer className="mr-2 h-4 w-4" /> Start the exam
          </Button>
        </Panel>
      </div>
    )
  }

  // ---------- results (server truth) ----------
  if (result) {
    const wrong = result.total - result.score
    const reviewList = exam.questions
      .map((q, i) => ({ q, i, res: result.results[i] }))
      .filter(({ res }) => showAllReview || !res.correct)
    // v47: debrief payload — only MISSED questions, answer text from the graded
    // result (public post-grading), capped to the quiz-coach guard's 12 items
    const missedList = exam.questions
      .map((q, i) => ({ q, i, res: result.results[i] }))
      .filter(({ res }) => !res.correct)
    const wrongItems = missedList
    const coachItems = missedList.slice(0, 12).map(({ q, i, res }) => ({
      i,
      q: q.q,
      options: q.options,
      picked: answers[i] !== undefined && q.options[answers[i]] ? q.options[answers[i]]! : '(left unanswered)',
      correct: q.options[res.answerIndex] ?? '(n/a)',
      explain: res.explain,
    }))
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
          <ChevronLeft className="mr-1.5 h-3.5 w-3.5" /> Exam Center
        </Button>

        <Panel>
          <div className={cn('rounded-2xl border p-6 text-center',
            result.passed ? 'border-teal-500/30 bg-teal-500/5' : 'border-red-500/30 bg-red-500/5')}>
            {result.passed ? <Award className="mx-auto h-10 w-10 text-teal-400" /> : <Target className="mx-auto h-10 w-10 text-red-400" />}
            <div className="mt-2 text-3xl font-bold tabular-nums text-zinc-100">{result.score}/{result.total}</div>
            <div className={cn('mt-1 text-sm font-bold uppercase tracking-[0.14em]', result.passed ? 'text-teal-300' : 'text-red-300')}>
              {result.passed ? 'Certified' : 'Not passed'}
            </div>
            <div className="mx-auto mt-2 max-w-md text-[12px] leading-relaxed text-zinc-500">
              {result.passed
                ? `You passed the ${exam.name} (needed ${result.passMark}/${result.total}).${result.xpDelta > 0 ? ` +${result.xpDelta} XP earned for this attempt` : ' · best score already banked'} · time ${mmss}`
                : `You needed ${result.passMark}/${result.total} to pass. Review the missed areas below and retake when ready.`}
            </div>
          </div>

          {/* topic breakdown — computed server-side */}
          <div className="mt-5">
            <div className="mb-2.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <ListChecks className="h-3.5 w-3.5 text-cyan-400" /> Score by knowledge area — weakest first
            </div>
            <div className="space-y-2">
              {result.topics.map((t) => {
                const pct = Math.round((t.got / t.total) * 100)
                return (
                  <div key={t.topic} className="flex items-center gap-2.5">
                    <span className="w-40 shrink-0 truncate text-[11px] text-zinc-400" title={t.topic}>{t.topic}</span>
                    <Progress value={pct} className={cn('h-1.5 flex-1 bg-zinc-800', pct >= 70 ? '[&>div]:bg-teal-500' : pct >= 50 ? '[&>div]:bg-amber-500' : '[&>div]:bg-red-500')} />
                    <span className="w-12 shrink-0 text-right font-mono text-[11px] tabular-nums text-zinc-500">{t.got}/{t.total}</span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* review controls */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-4">
            <div className="flex items-center gap-2 text-[11.5px] text-zinc-500">
              <span className={cn('rounded-md px-2 py-0.5 font-bold', wrong ? 'bg-red-500/15 text-red-400' : 'bg-teal-500/15 text-teal-400')}>
                {wrong === 0 ? 'Perfect run — all correct' : `${wrong} wrong`}
              </span>
              <span className="text-zinc-600">every answer explained below</span>
            </div>
            <div className="flex items-center gap-1.5">
              {/* v47: AI exam debrief — the tutor reads the graded result and coaches
                  the misconception behind the misses (post-grading: answers are public) */}
              {wrongItems.length ? (
                <AiButton
                  className="h-8"
                  busy={coach.busy}
                  label={coach.data ? 'Hide debrief' : 'AI debrief'}
                  onClick={() => void (coach.data ? coach.clear() : coach.run({ items: coachItems }))}
                />
              ) : null}
              <Button size="sm" variant="outline" className={cn('h-8 border-zinc-700 bg-zinc-900 px-2.5 text-[11px]', !showAllReview && 'border-cyan-500/50 text-cyan-300')} onClick={() => setShowAllReview(false)}>
                Wrong only
              </Button>
              <Button size="sm" variant="outline" className={cn('h-8 border-zinc-700 bg-zinc-900 px-2.5 text-[11px]', showAllReview && 'border-cyan-500/50 text-cyan-300')} onClick={() => setShowAllReview(true)}>
                All {result.total}
              </Button>
            </div>
          </div>

          {/* v47: the AI debrief panel — summary + per-miss coaching */}
          {(coach.data || coach.busy || coach.error) ? (
            <AiPanel
              title="AI exam debrief"
              className="mt-4"
              busy={coach.busy}
              error={coach.error}
              onRetry={() => void coach.run({ items: coachItems })}
              onClose={() => coach.clear()}
              source={coach.source}
              note={wrong > coachItems.length ? `coaching the first ${coachItems.length} misses` : undefined}
            >
              {coach.data ? (
                <div className="space-y-2.5">
                  <p className="text-[12.5px] font-semibold leading-snug text-zinc-100">{coach.data.summary}</p>
                  {coach.data.coaching.length ? (
                    <div className="space-y-1.5">
                      {coach.data.coaching.map((c) => (
                        <div key={c.i} className="flex items-start gap-2">
                          <span className="mt-px font-mono text-[10px] font-bold text-cyan-400">Q{c.i + 1}</span>
                          <p className="text-[12px] leading-snug text-zinc-300">
                            {c.diagnosis}{c.remember ? <span className="block text-[11px] text-zinc-500">Remember: {c.remember}</span> : null}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </AiPanel>
          ) : null}

          {/* R19 (shipped v84): the review list mounts up to 110 question
              cards (all-questions mode) — cv-list skips layout/paint for
              cards scrolled outside the ScrollArea viewport */}
          <ScrollArea className="mt-4 max-h-[calc(100vh-560px)] pr-2">
            <div className="cv-list space-y-3">
              {reviewList.map(({ q, i, res }) => {
                const chosen = answers[i]
                return (
                  <div key={i} className={cn('rounded-xl border bg-zinc-900/40 p-4', q.caseFile ? 'border-violet-500/30' : 'border-zinc-800')}>
                    <div className="text-[13px] font-semibold leading-snug text-zinc-200">
                      <span className="mr-2 font-mono text-[10px] text-zinc-500">Q{i + 1}</span>
                      <span className={cn('mr-2 rounded px-1.5 py-px text-[9px] uppercase tracking-wide',
                        q.caseFile ? 'bg-violet-500/15 text-violet-300' : 'bg-zinc-800 text-zinc-500')}>{q.topic}</span>
                      {q.q}
                    </div>
                    {q.caseFile ? <CaseFileBlock caseFile={q.caseFile} /> : null}
                    <div className="mt-2.5 space-y-1.5">
                      {q.options.map((o, oi) => {
                        const isAnswer = res.answerIndex === oi
                        const isChosen = chosen === oi
                        return (
                          <div key={oi} className={cn(
                            'flex w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left text-[12px] leading-snug',
                            isAnswer ? 'border-teal-500/40 bg-teal-500/10 text-teal-300'
                              : isChosen ? 'border-red-500/40 bg-red-500/10 text-red-300' : 'border-zinc-800 text-zinc-500',
                          )}>
                            <span className="font-mono text-[10px] font-bold opacity-70">{String.fromCharCode(65 + oi)}</span>
                            <span className="flex-1">{o}</span>
                            {isAnswer ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : null}
                          </div>
                        )
                      })}
                    </div>
                    <p className="mt-2.5 rounded-lg border border-zinc-800/70 bg-zinc-900/50 p-2.5 text-[12px] leading-relaxed text-zinc-500">
                      <span className="font-semibold text-zinc-300">Why:</span> {res.explain}
                    </p>
                  </div>
                )
              })}
              {!reviewList.length ? <p className="py-8 text-center text-[13px] text-teal-400">Nothing to review — every question correct.</p> : null}
            </div>
          </ScrollArea>

          <Button size="sm" variant="outline" className="mt-4 h-10 w-full border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={retake}>
            <RotateCcw className="mr-2 h-3.5 w-3.5" /> Retake exam (best score is kept)
          </Button>
        </Panel>
      </div>
    )
  }

  // ---------- active exam ----------
  const pageQs = exam.questions.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      {/* exam header */}
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button size="sm" variant="outline" className="h-8 shrink-0 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
              <ChevronLeft className="mr-1.5 h-3.5 w-3.5" /> Exit
            </Button>
            <h2 className="truncate text-sm font-bold text-zinc-100">{exam.name}</h2>
            <Badge variant="outline" className={cn('shrink-0 border text-[9px] uppercase', DIFFICULTY_STYLES[exam.difficulty])}>{exam.difficulty}</Badge>
          </div>
          <div className="flex items-center gap-3 text-[11.5px] text-zinc-500">
            <span className="flex items-center gap-1.5"><Timer className="h-3.5 w-3.5 text-cyan-400" /> {mmss}</span>
            <span className={cn('font-mono tabular-nums', answered === total ? 'text-teal-400' : 'text-zinc-400')}>{answered}/{total} answered</span>
          </div>
        </div>
        <Progress value={(answered / total) * 100} className="mt-2.5 h-1 bg-zinc-800" />

        {/* question palette — investigation items marked violet */}
        <div className="mt-3 grid grid-cols-10 gap-1 sm:grid-cols-[repeat(20,minmax(0,1fr))]">
          {exam.questions.map((q, i) => {
            const onPage = i >= page * PAGE_SIZE && i < (page + 1) * PAGE_SIZE
            const isInv = q.caseFile != null
            return (
              <button
                key={i}
                onClick={() => setPage(Math.floor(i / PAGE_SIZE))}
                className={cn(
                  'h-6 rounded-md text-[9.5px] font-mono font-bold transition-colors',
                  answers[i] != null
                    ? isInv ? 'bg-violet-500/25 text-violet-300 hover:bg-violet-500/40' : 'bg-teal-500/20 text-teal-300 hover:bg-teal-500/30'
                    : onPage ? 'bg-cyan-500 text-zinc-950' : 'bg-zinc-800 text-zinc-500 hover:bg-zinc-700 hover:text-zinc-300',
                )}
              >
                {i + 1}
              </button>
            )
          })}
        </div>
      </Panel>

      {/* questions on current page */}
      <div className="space-y-3">
        {pageQs.map((q) => {
          const qi = page * PAGE_SIZE + pageQs.indexOf(q)
          const chosen = answers[qi]
          return (
            <Panel key={qi} className={cn(q.caseFile && 'border-violet-500/30')}>
              <div className="flex items-start justify-between gap-2.5">
                <div className="text-[13px] font-semibold leading-snug text-zinc-200">
                  <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-md border border-zinc-700 bg-zinc-900 font-mono text-[10px] font-bold text-cyan-300">{qi + 1}</span>
                  {q.q}
                </div>
                <span className={cn('shrink-0 rounded-md px-1.5 py-px text-[9px] uppercase tracking-wide',
                  q.caseFile ? 'bg-violet-500/15 text-violet-300' : 'bg-zinc-800 text-zinc-500')}>{q.topic}</span>
              </div>
              {q.caseFile ? <CaseFileBlock caseFile={q.caseFile} /> : null}
              <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                {q.options.map((o, oi) => {
                  const isChosen = chosen === oi
                  return (
                    <button
                      key={oi}
                      onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                      className={cn(
                        'flex w-full items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left text-[12px] leading-snug transition-all',
                        isChosen ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-100' : 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:bg-zinc-900/60 hover:text-zinc-200',
                      )}
                    >
                      <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-md border font-mono text-[10px] font-bold',
                        isChosen ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-300' : 'border-zinc-700 text-zinc-500')}>
                        {String.fromCharCode(65 + oi)}
                      </span>
                      <span className="flex-1">{o}</span>
                    </button>
                  )
                })}
              </div>
            </Panel>
          )
        })}
      </div>

      {/* page nav + submit */}
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" disabled={page === 0} className="h-8 border-zinc-700 bg-zinc-900 text-xs" onClick={() => { setPage((p) => Math.max(0, p - 1)); document.querySelector('main[role="main"]')?.scrollTo({ top: 0 }) }}>
              <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Prev
            </Button>
            <span className="self-center px-1.5 text-[11px] text-zinc-500">page {page + 1}/{pages}</span>
            <Button size="sm" variant="outline" disabled={page === pages - 1} className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={() => { setPage((p) => Math.min(pages - 1, p + 1)); document.querySelector('main[role="main"]')?.scrollTo({ top: 0 }) }}>
              Next <ChevronLeft className="ml-1 h-3.5 w-3.5 rotate-180" />
            </Button>
          </div>

          {confirmOpen && unanswered > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/5 p-2.5 text-[11.5px] text-red-300">
              <span>{unanswered} unanswered — they will count as wrong.</span>
              <Button size="sm" variant="outline" className="h-7 border-zinc-600 bg-zinc-900 px-2.5 text-[11px] hover:text-zinc-100" onClick={() => setConfirmOpen(false)}>
                Keep working
              </Button>
              <Button size="sm" disabled={busy} className="h-7 bg-red-500 px-2.5 text-[11px] font-bold text-zinc-950 hover:bg-red-400" onClick={() => void submit()}>
                Submit anyway
              </Button>
            </div>
          ) : (
            <Button
              size="sm" disabled={busy}
              className="h-9 bg-cyan-500 px-4 text-xs font-bold text-zinc-950 hover:bg-cyan-400"
              onClick={() => (unanswered > 0 ? setConfirmOpen(true) : void submit())}
            >
              <FileSignature className="mr-1.5 h-3.5 w-3.5" /> Submit exam ({answered}/{total})
            </Button>
          )}
        </div>
        <p className="mt-2.5 text-[10.5px] text-zinc-600">Graded on the server — your browser never holds an answer key at any point during the exam.</p>
      </Panel>
    </div>
  )
}
