'use client'

// ============================================================
// CyberRange SOC — v30 #6: the Interview Grill
// A hiring-manager panel built from the analyst's REAL record:
// every question anchors to a graded decision, a weakest
// skill, or a judgment scenario. Free-text answers scored by
// the AI panel (keyword-rubric fallback offline), verdict at
// the end — hire signal or coaching plan.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Panel, EmptyState } from '../bits'
import { cn } from '@/lib/utils'
import {
  Mic, RotateCcw, Send, ChevronRight, GraduationCap, MessageSquareText,
  ShieldCheck, AlertTriangle, XCircle, Sparkles, Dumbbell,
} from 'lucide-react'

interface InterviewQuestion {
  id: string
  kind: string
  prompt: string
  points: number
}

interface AnsweredItem {
  questionId: string
  answer: string
  score: number
  feedback: string
  aiScored: boolean
}

interface SessionResp {
  session?: {
    id: string
    questions: InterviewQuestion[]
    answers: AnsweredItem[]
  }
  needsHistory?: boolean
  message?: string
}

interface PostResp {
  ok: boolean
  score: number
  feedback: string
  aiScored: boolean
  goodAnswer: string
  progress: { answered: number; total: number }
  verdict?: { line: string; tone: 'good' | 'ok' | 'warn' | 'bad' }
  message?: string
}

const KIND_LABEL: Record<string, string> = {
  'defend-call': 'Defend your call',
  'weak-skill': 'Weakness probe',
  priority: 'Judgment under pressure',
  calibration: 'Calibration & self-awareness',
  reporting: 'Reporting standards',
  growth: 'Growth plan',
}

async function readErrorDetail(res: Response): Promise<string> {
  try {
    const payload = (await res.json()) as { message?: string; error?: string } | null
    return payload?.message ?? payload?.error ?? ''
  } catch {
    return ''
  }
}

export function RecordGrill() {
  const setView = useSoc((s) => s.setView)
  const [session, setSession] = useState<SessionResp['session'] | null>(null)
  const [needsHistory, setNeedsHistory] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const [last, setLast] = useState<PostResp | null>(null)
  const [finished, setFinished] = useState(false)
  const answerRef = useRef<HTMLDivElement>(null)

  const start = useCallback(async (deleteSessionId?: string) => {
    setLoading(true)
    setError(null)
    if (deleteSessionId) {
      try {
        const del = await fetch(`/api/soc/interview?session=${encodeURIComponent(deleteSessionId)}`, {
          method: 'DELETE',
          cache: 'no-store',
        })
        if (!del.ok) {
          const detail = await readErrorDetail(del)
          setError(`Could not reset the current interview (${del.status})${detail ? `: ${detail}` : '.'}`)
          setLoading(false)
          return
        }
      } catch {
        setError('Could not reach the server to reset your current interview. Check your connection and try again.')
        setLoading(false)
        return
      }
    }
    setSession(null); setNeedsHistory(false); setLast(null); setFinished(false); setAnswer('')
    try {
      const r = await fetch('/api/soc/interview', { cache: 'no-store' })
      if (!r.ok) {
        const detail = await readErrorDetail(r)
        setError(`Could not start a new interview (${r.status})${detail ? `: ${detail}` : '.'}`)
        setSession(null)
        return
      }
      const j = (await r.json()) as SessionResp
      if (j.needsHistory) setNeedsHistory(true)
      else setSession(j.session ?? null)
    } catch {
      setError('Could not reach the interview panel. Check your connection and try again.')
      setSession(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void start() }, [start])

  const answered = session?.answers ?? []
  const current = session?.questions.find((q) => !answered.some((a) => a.questionId === q.id)) ?? null
  const total = session?.questions.length ?? 0
  const avg = answered.length ? Math.round(answered.reduce((s, a) => s + a.score, 0) / answered.length) : 0

  async function submit() {
    if (!session || !current || busy || answer.trim().length < 5) return
    setBusy(true)
    try {
      const r = await fetch('/api/soc/interview', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: session.id, questionId: current.id, answer: answer.trim() }),
      })
      const j = (await r.json()) as PostResp
      if (j.ok) {
        setLast(j)
        setSession({ ...session, answers: [...session.answers, { questionId: current.id, answer: answer.trim(), score: j.score, feedback: j.feedback, aiScored: j.aiScored }] })
        setAnswer('')
        if (j.progress && j.progress.answered >= j.progress.total) setFinished(true)
        setTimeout(() => answerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50)
      }
    } catch {
      /* network hiccup — keep the answer in the box */
    } finally {
      setBusy(false)
    }
  }

  const verdictIcon = finished && last?.verdict
    ? last.verdict.tone === 'good' ? <ShieldCheck className="h-4 w-4 text-sd-mint" />
      : last.verdict.tone === 'ok' ? <Sparkles className="h-4 w-4 text-sd-cobalt-text" />
        : last.verdict.tone === 'warn' ? <AlertTriangle className="h-4 w-4 text-sd-sevhigh" />
          : <XCircle className="h-4 w-4 text-sd-sevcrit" />
    : null

  return (
    <div className="space-y-4">
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-sd-ink">
            <GraduationCap className="h-5 w-5 text-sd-cobalt-text" /> Record Grill
          </h1>
          <p className="text-xs text-sd-sec-mid">
            A written panel built from your actual record — the calls you made, the skills you missed. Defend them in writing.
          </p>
        </div>
        {session ? (
          <Button size="sm" variant="outline" className="press h-8 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text" onClick={() => void start(session.id)} disabled={loading}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> New interview
          </Button>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5 px-3 py-2 text-xs text-sd-sevcrit">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            className="rounded border border-sd-sevcrit-btn-soft/30 px-2 py-0.5 text-[10px] font-semibold hover:bg-sd-sevcrit-btn-soft/10"
            onClick={() => setError(null)}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {loading ? (
        <Panel><p className="p-4 text-center text-xs text-sd-sec-mid">The panel is reviewing your file…</p></Panel>
      ) : needsHistory ? (
        <Panel>
          <EmptyState
            icon={<Dumbbell className="h-8 w-8" />}
            title={session ? '' : 'The grill needs material'}
            hint={session ? '' : 'Complete a few Training Lab scenarios first — the interviewer wants YOUR graded calls to interrogate.'}
          />
          <div className="flex justify-center pb-3">
            <Button size="sm" className="press h-8 bg-sd-cobalt-deep text-xs font-bold text-sd-base hover:bg-sd-cobalt-text" onClick={() => setView('training')}>
              <Dumbbell className="mr-1.5 h-3.5 w-3.5" /> Go to Training Lab
            </Button>
          </div>
        </Panel>
      ) : !session || !total ? (
        <Panel>
          <EmptyState icon={<Mic className="h-8 w-8" />} title="Interview unavailable" hint={error ?? 'Could not build a session — try again.'} />
          <div className="flex justify-center pb-3">
            <Button size="sm" variant="outline" className="press h-8 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text" onClick={() => void start()} disabled={loading}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Try again
            </Button>
          </div>
        </Panel>
      ) : (
        <>
          {/* progress + running average */}
          <div className="border border-sd-line bg-sd-surface flex flex-wrap items-center gap-3 rounded-xl px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sd-cobalt-deep/25 bg-sd-cobalt-deep/10">
                <MessageSquareText className="h-4 w-4 text-sd-cobalt-text" />
              </div>
              <div>
                <div className="font-mono text-[10px] font-bold text-sd-sec">QUESTION {Math.min(answered.length + 1, total)} / {total}</div>
                <div className="text-[9px] text-sd-sec-dim">{answered.length ? `running average ${avg}%` : 'panel is warmed up'}</div>
              </div>
            </div>
            <div className="ml-auto flex gap-1">
              {session.questions.map((q, i) => {
                const a = answered.find((x) => x.questionId === q.id)
                return (
                  <div
                    key={q.id}
                    title={KIND_LABEL[q.kind] ?? q.kind}
                    className={cn(
                      'h-1.5 w-8 rounded-full transition-colors',
                      a ? (a.score >= 80 ? 'bg-sd-mint' : a.score >= 55 ? 'bg-sd-sevhigh' : 'bg-sd-sevcrit')
                        : i === answered.length ? 'bg-sd-cobalt-deep/60' : 'bg-sd-line',
                    )}
                  />
                )
              })}
            </div>
          </div>

          {/* question card */}
          {current && !finished ? (
            <Panel title={<span className="flex items-center gap-2"><span className="rounded bg-sd-cobalt-deep/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-text">{KIND_LABEL[current.kind] ?? current.kind}</span></span>}>
              <div className="space-y-3">
                <p className="text-sm font-medium leading-relaxed text-sd-ink-2">{current.prompt}</p>
                <Textarea
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  rows={6}
                  placeholder="Answer like you're in the room — name the evidence, the trade-off, the decision…"
                  className="border-sd-line-soft bg-sd-surface/70 text-sm leading-relaxed placeholder:text-sd-sec-dim focus-visible:ring-sd-cobalt-deep/40"
                  disabled={busy}
                />
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] text-sd-sec-dim">{answer.trim().split(/\s+/).filter(Boolean).length} words · graded on evidence, structure and honesty</span>
                  <Button size="sm" className="press h-8 bg-sd-cobalt-deep text-xs font-bold text-sd-base hover:bg-sd-cobalt-text" disabled={busy || answer.trim().length < 5} onClick={() => void submit()}>
                    <Send className="mr-1.5 h-3.5 w-3.5" /> {busy ? 'Panel is grading…' : 'Submit answer'} <ChevronRight className="ml-0.5 h-3 w-3" />
                  </Button>
                </div>
              </div>
            </Panel>
          ) : null}

          {/* last graded answer */}
          {last ? (
            <div ref={answerRef} className={cn('rounded-xl border p-4', last.score >= 80 ? 'border-sd-mint/30 bg-sd-mint/5' : last.score >= 55 ? 'border-sd-sevhigh-btn-yellow/30 bg-sd-sevhigh-btn-yellow/5' : 'border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5')}>
              <div className="flex items-center gap-2">
                <span className={cn('font-mono text-2xl font-black leading-none', last.score >= 80 ? 'text-sd-mint' : last.score >= 55 ? 'text-sd-sevhigh' : 'text-sd-sevcrit')}>{last.score}</span>
                <span className="text-[10px] uppercase tracking-wider text-sd-sec-mid">/ 100 · {last.aiScored ? 'AI panel' : 'rubric'}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-sd-sec-strong">{last.feedback}</p>
              <details className="group mt-2">
                <summary className="cursor-pointer text-[10px] font-semibold text-sd-cobalt-text">What a strong answer contains</summary>
                <p className="mt-1 text-[11px] leading-relaxed text-sd-sec">{last.goodAnswer}</p>
              </details>
            </div>
          ) : null}

          {/* final verdict */}
          {finished && last?.verdict ? (
            <div className="border border-sd-line bg-sd-surface rounded-xl p-5 text-center">
              <div className="flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] text-sd-cobalt-text">
                {verdictIcon} Panel verdict
              </div>
              <div className={cn('mt-1 font-mono text-4xl font-black', avg >= 85 ? 'text-sd-mint' : avg >= 70 ? 'text-sd-cobalt-text' : avg >= 50 ? 'text-sd-sevhigh' : 'text-sd-sevcrit')}>{avg}%</div>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-sd-sec">{last.verdict.line}</p>
              <div className="mt-3 flex justify-center gap-2">
                <Button size="sm" variant="outline" className="press h-8 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text" onClick={() => void start(session.id)} disabled={loading}>
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Run another panel
                </Button>
                <Button size="sm" variant="outline" className="press h-8 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-sevhigh/50 hover:text-sd-sevhigh" onClick={() => setView('training')}>
                  <Dumbbell className="mr-1.5 h-3.5 w-3.5" /> Drill the gaps
                </Button>
              </div>
            </div>
          ) : null}

          {/* transcript of earlier answers */}
          {answered.length > 1 ? (
            <Panel title={<span className="flex items-center gap-2"><GraduationCap className="h-4 w-4 text-sd-cobalt-deep" /> Earlier answers</span>}>
              <div className="space-y-2">
                {answered.map((a) => {
                  const q = session.questions.find((x) => x.id === a.questionId)
                  return (
                    <div key={a.questionId} className="rounded-lg border border-sd-line bg-sd-surface/40 p-2.5">
                      <div className="flex items-center gap-2">
                        <span className={cn('font-mono text-xs font-bold', a.score >= 80 ? 'text-sd-mint' : a.score >= 55 ? 'text-sd-sevhigh' : 'text-sd-sevcrit')}>{a.score}</span>
                        <span className="truncate text-[10px] font-semibold text-sd-sec">{KIND_LABEL[q?.kind ?? ''] ?? q?.kind}</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-sd-sec-mid">{a.answer}</p>
                    </div>
                  )
                })}
              </div>
            </Panel>
          ) : null}
        </>
      )}
    </div>
  )
}
