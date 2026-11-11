'use client'

// ============================================================
// CyberRange SOC — Academy 6.0 · server-graded quiz
// KnowledgeCheck is used for both the per-lesson knowledge
// check (kind='lesson') and the module Topic Rewind (kind=
// 'rewind'). Behavior contract (unchanged from Academy 2.0):
//   • questions are fetched STRIPPED from /api/soc/academy/quiz
//     (answers/explanations never exist in the client bundle)
//   • answers are POSTed to the same endpoint — grading,
//     persistence and XP all happen server-side
//   • explanations unlock only in the POST response
// Restyled for the Lesson Studio: bigger question typography,
// letter-keyed options with hover states, a results banner with
// score ring, and a per-question progress indicator.
// ============================================================

import { useEffect, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { QUIZ_PASS_PCT, type QuizQuestionView, type QuizGradeResult } from '@/lib/soc/academy-quiz-types'
import { lessonKcKey, rewindKey } from '@/lib/soc/academy-quiz-types'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { CheckCircle2, HelpCircle, Lightbulb, RefreshCw, RotateCcw, Route, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { AiButton, AiPanel, useAiTask } from '../ai/ai-kit'
import type { QuizCoachData } from '@/lib/soc/ai-tasks'

interface QuizPostResponse {
  ok: boolean
  score: number
  total: number
  passMark: number
  passed: boolean
  results: QuizGradeResult[]
  xpDelta: number
  message: string
}

export function KnowledgeCheck({ kind, id }: { kind: 'lesson' | 'rewind'; id: string }) {
  const { progress, refresh } = useSoc()
  const [questions, setQuestions] = useState<QuizQuestionView[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [result, setResult] = useState<QuizPostResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [showHint, setShowHint] = useState<Record<number, boolean>>({})
  const [retaking, setRetaking] = useState(false)
  // v41: the Academy AI tutor — teaches the misconception behind every miss
  const coach = useAiTask<QuizCoachData>('quiz-coach')

  const key = kind === 'rewind' ? rewindKey(id) : lessonKcKey(id)
  const best = progress?.quizScores?.[key]
  const total = questions?.length ?? 0
  const passMarkQ = Math.ceil(total * QUIZ_PASS_PCT)
  const bestPassed = best != null && total > 0 && best >= passMarkQ
  const allAnswered = questions != null && questions.every((_, i) => answers[i] != null)
  const answeredCount = questions ? questions.filter((_, i) => answers[i] != null).length : 0

  useEffect(() => {
    let alive = true
    setQuestions(null); setAnswers({}); setResult(null); setShowHint({}); setRetaking(false); setLoadError(false)
    fetch(`/api/soc/academy/quiz?kind=${kind}&id=${encodeURIComponent(id)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('quiz fetch failed'))))
      .then((d: { questions: QuizQuestionView[] }) => { if (alive) setQuestions(d.questions) })
      .catch(() => { if (alive) setLoadError(true) })
    return () => { alive = false }
  }, [kind, id])

  async function submit() {
    if (!questions || !allAnswered) return
    setBusy(true)
    try {
      const ordered = questions.map((_, i) => answers[i] ?? -1)
      const r = await fetch('/api/soc/academy/quiz', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, id, answers: ordered }),
      })
      const d = (await r.json()) as QuizPostResponse
      if (d?.ok) { setResult(d); void refresh() }
    } finally { setBusy(false) }
  }

  const isRewind = kind === 'rewind'
  const accent = isRewind ? 'text-teal-300' : 'text-cyan-300'

  // v41: missed questions → the AI tutor payload (sent only AFTER grading,
  // when the server has already revealed the explanations)
  const wrongItems = result && questions
    ? result.results.flatMap((res, qi) => {
        const q = questions[qi]
        if (!q || res.correct) return []
        return [{ i: qi, q: q.q, options: q.options, picked: q.options[answers[qi] ?? -1] ?? '(none)', correct: q.options[res.answerIndex] ?? '', explain: res.explain }]
      })
    : []

  return (
    <div className={cn('rounded-2xl border p-5', isRewind ? 'border-teal-500/25 bg-teal-500/[0.04]' : 'border-cyan-500/25 bg-cyan-500/[0.03]')}>
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg border',
            isRewind ? 'border-teal-500/30 bg-teal-500/10' : 'border-cyan-500/30 bg-cyan-500/10')}>
            {isRewind ? <Route className="h-4 w-4 text-teal-300" /> : <HelpCircle className="h-4 w-4 text-cyan-300" />}
          </span>
          <div>
            <div className={cn('text-[12.5px] font-bold', accent)}>{isRewind ? 'Topic Rewind Quiz' : 'Knowledge Check'}</div>
            <div className="text-[10.5px] text-zinc-500">
              {isRewind ? 'mixed across the module — pass to close it out' : 'answer all, learn from the explanations'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[10.5px]">
          {bestPassed ? (
            <span className="flex items-center gap-1 rounded-md bg-teal-500/15 px-2 py-1 font-bold text-teal-300">
              <ShieldCheck className="h-3.5 w-3.5" /> passed · best {best}/{total}
            </span>
          ) : best != null ? (
            <span className="rounded-md bg-amber-500/15 px-2 py-1 font-bold text-amber-300">best {best}/{total} — retry to pass</span>
          ) : (
            <span className="rounded-md bg-zinc-800/70 px-2 py-1 text-zinc-500">not attempted</span>
          )}
        </div>
      </div>

      {/* loading / error states */}
      {!questions && !loadError ? (
        <div className="mt-4 space-y-2">
          <div className="h-4 w-2/3 animate-pulse rounded bg-zinc-800/70" />
          <div className="h-4 w-1/3 animate-pulse rounded bg-zinc-800/50" />
        </div>
      ) : null}
      {loadError ? (
        <p className="mt-4 text-[12px] text-red-400">Could not load this quiz — check your connection and reopen the lesson.</p>
      ) : null}

      {/* retake entry when already passed */}
      {questions && bestPassed && !result && !retaking ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-500/25 bg-teal-500/5 px-4 py-3">
          <span className="text-[12px] text-teal-300">You already nailed this one — retake anytime for reps, your pass is banked.</span>
          <Button size="sm" variant="outline" className="h-8 shrink-0 border-zinc-700 bg-zinc-900 px-2.5 text-[11px] hover:text-zinc-100" onClick={() => setRetaking(true)}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retake
          </Button>
        </div>
      ) : null}

      {/* questions */}
      {questions && (!bestPassed || retaking || result) ? (
        <div className="mt-4 space-y-4">
          {/* answer progress */}
          {!result ? (
            <div className="flex items-center gap-3">
              <Progress value={total ? (answeredCount / total) * 100 : 0} className="h-1 flex-1 bg-zinc-800" />
              <span className="font-mono text-[10.5px] tabular-nums text-zinc-500">{answeredCount}/{total}</span>
            </div>
          ) : null}

          {questions.map((q, qi) => {
            const res = result?.results[qi]
            return (
              <div key={qi} className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-4">
                <div className="text-[13.5px] font-semibold leading-snug text-zinc-200">
                  <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-md border border-zinc-700 bg-zinc-900 font-mono text-[10px] font-bold text-cyan-300">{qi + 1}</span>
                  {q.q}
                </div>
                <div className="mt-3 space-y-1.5">
                  {q.options.map((o, oi) => {
                    const chosen = answers[qi] === oi
                    const isAnswer = res ? res.answerIndex === oi : false
                    const isWrongPick = res ? chosen && !res.correct : false
                    return (
                      <button
                        key={oi}
                        disabled={!!result || busy}
                        onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                        className={cn(
                          'flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left text-[13px] leading-snug transition-all',
                          result
                            ? isAnswer ? 'border-teal-500/50 bg-teal-500/10 text-teal-200'
                              : isWrongPick ? 'border-red-500/50 bg-red-500/10 text-red-300'
                              : 'border-zinc-800 text-zinc-500 opacity-70'
                            : chosen ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-100 shadow-[0_0_0_3px_rgba(99,102,241,0.08)]'
                              : 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:bg-zinc-900/60 hover:text-zinc-200',
                        )}
                      >
                        <span className={cn(
                          'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border font-mono text-[10px] font-bold',
                          result
                            ? isAnswer ? 'border-teal-500/50 bg-teal-500/20 text-teal-300'
                              : isWrongPick ? 'border-red-500/50 bg-red-500/20 text-red-300'
                              : 'border-zinc-700 text-zinc-600'
                            : chosen ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-300' : 'border-zinc-700 text-zinc-500',
                        )}>{String.fromCharCode(65 + oi)}</span>
                        <span className="flex-1">{o}</span>
                        {result && isAnswer ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" /> : null}
                      </button>
                    )
                  })}
                </div>
                {!result && q.hint ? (
                  <div className="mt-2.5">
                    {showHint[qi] ? (
                      <p className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-[11.5px] leading-relaxed text-amber-300/90">
                        <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {q.hint}
                      </p>
                    ) : (
                      <button className="text-[10.5px] font-semibold text-zinc-500 transition-colors hover:text-amber-300" onClick={() => setShowHint((h) => ({ ...h, [qi]: true }))}>
                        + show hint
                      </button>
                    )}
                  </div>
                ) : null}
                {res ? (
                  <p className="mt-3 rounded-lg border border-zinc-800/70 bg-zinc-900/60 p-3 text-[12px] leading-relaxed text-zinc-400">
                    <span className={cn('font-bold', res.correct ? 'text-teal-400' : 'text-red-400')}>{res.correct ? 'Correct — ' : 'Why: '}</span>
                    {res.explain}
                  </p>
                ) : null}
              </div>
            )
          })}

          {/* footer */}
          {result ? (
            <div className={cn('flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4',
              result.passed ? 'border-teal-500/30 bg-teal-500/5' : 'border-amber-500/30 bg-amber-500/5')}>
              <div className="flex items-center gap-3">
                <span className={cn('flex h-11 w-11 items-center justify-center rounded-full border-2 font-mono text-[12px] font-bold',
                  result.passed ? 'border-teal-500/50 text-teal-300' : 'border-amber-500/50 text-amber-300')}>
                  {result.score}/{result.total}
                </span>
                <div>
                  <div className={cn('text-[13px] font-bold', result.passed ? 'text-teal-300' : 'text-amber-300')}>
                    {result.passed ? 'Passed' : 'Not passed'}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    pass mark {result.passMark}/{result.total}
                    {result.xpDelta > 0 ? <span className="ml-1.5 font-semibold text-cyan-400">+{result.xpDelta} XP earned</span> : null}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {wrongItems.length > 0 ? (
                  <AiButton
                    busy={coach.busy}
                    label={coach.data ? 'Hide AI tutor' : `AI tutor — explain ${wrongItems.length} miss${wrongItems.length > 1 ? 'es' : ''}`}
                    onClick={() => void (coach.data ? coach.clear() : coach.run({ items: wrongItems }))}
                  />
                ) : null}
                <Button size="sm" variant="outline" className="h-9 border-zinc-700 bg-zinc-900 px-3 text-[11.5px] hover:text-zinc-100"
                  onClick={() => { setAnswers({}); setResult(null); setShowHint({}); coach.clear() }}>
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> {result.passed ? 'Run it again' : 'Retry — best score is kept'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10.5px] text-zinc-500">{allAnswered ? 'ready to submit — graded on the server' : 'answer every question to submit'}</span>
              <Button size="sm" disabled={!allAnswered || busy} className="h-9 bg-cyan-500 px-4 text-[12px] font-bold text-zinc-950 hover:bg-cyan-400" onClick={() => void submit()}>
                Submit answers
              </Button>
            </div>
          )}

          {/* v41: the Academy AI tutor — one diagnosis per missed question */}
          {result && (coach.data || coach.busy || coach.error) ? (
            <AiPanel
              title="AI tutor — why you missed these"
              busy={coach.busy}
              error={coach.error}
              onRetry={() => void coach.run({ items: wrongItems })}
              onClose={() => coach.clear()}
              source={coach.source}
            >
              {coach.data ? (
                <div className="space-y-2.5">
                  <p className="text-[12.5px] leading-relaxed text-zinc-300">{coach.data.summary}</p>
                  {coach.data.coaching.map((c) => {
                    const q = questions?.[c.i]
                    if (!q) return null
                    return (
                      <div key={c.i} className="rounded-lg border border-zinc-800/70 bg-zinc-950/50 p-3">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Q{c.i + 1} · {q.q.slice(0, 90)}{q.q.length > 90 ? '…' : ''}</div>
                        <p className="mt-1.5 text-[12.5px] leading-relaxed text-zinc-300">{c.diagnosis}</p>
                        <p className="mt-1.5 flex items-start gap-1.5 text-[11.5px] italic text-cyan-300/90">
                          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Remember: {c.remember}
                        </p>
                      </div>
                    )
                  })}
                </div>
              ) : null}
            </AiPanel>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
