'use client'

// ============================================================
// CyberRange SOC — Academy
// Career curriculum: L1 → L2 → L3 deep lesson tracks (pure
// reading, no per-lesson quizzes) + ONE certification exam
// program: Easy / Medium / Hard, 100 questions each, taken in
// the Exam Center. Expanded field glossary.
// ============================================================

import { useEffect, useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { ACADEMY_TRACKS, TOTAL_LESSONS, TOTAL_MINUTES } from '@/lib/soc/academy-curriculum'
import { SOC_EXAMS, passMark, examKey, isExamPassed, DIFFICULTY_STYLES } from '@/lib/soc/academy-exams'
import type { AcademyTrack, SocExam } from '@/lib/soc/academy-types'
import { FIELD_GLOSSARY } from '@/lib/soc/academy-glossary'
import { Panel, EmptyState } from './bits'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Input } from '@/components/ui/input'
import {
  GraduationCap, ChevronLeft, CheckCircle2, Circle, Trophy, BookOpen, Clock,
  Lightbulb, Award, Search, FileSignature, RotateCcw, Timer, Target, ListChecks,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ---------- tier badge styles ----------
const TIER_STYLES: Record<string, string> = {
  L1: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  L2: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  L3: 'border-red-500/40 bg-red-500/10 text-red-300',
}

// ---------- tiny markdown renderer ----------
function inline(s: string): string {
  return s
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/`([^`]+)`/g, '<code class="rounded bg-zinc-800 px-1 py-px font-mono text-[11px] text-amber-300">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-zinc-100">$1</strong>')
}

function Markdown({ text }: { text: string }) {
  const blocks = useMemo(() => {
    const lines = text.split('\n')
    const out: Array<{ type: 'p' | 'h' | 'li' | 'code' | 'table'; content: string[] }> = []
    let i = 0
    while (i < lines.length) {
      const l = lines[i]
      if (l.startsWith('## ')) { out.push({ type: 'h', content: [l.slice(3)] }); i++ }
      else if (l.startsWith('```')) {
        const buf: string[] = []
        i++
        while (i < lines.length && !lines[i].startsWith('```')) { buf.push(lines[i]); i++ }
        i++
        out.push({ type: 'code', content: buf })
      } else if (l.startsWith('| ')) {
        const buf: string[] = []
        while (i < lines.length && lines[i].startsWith('|')) { buf.push(lines[i]); i++ }
        out.push({ type: 'table', content: buf })
      } else if (l.startsWith('- ')) {
        const buf: string[] = []
        while (i < lines.length && lines[i].startsWith('- ')) { buf.push(lines[i].slice(2)); i++ }
        out.push({ type: 'li', content: buf })
      } else if (l.trim() === '') { i++ }
      else {
        const buf: string[] = []
        while (i < lines.length && lines[i].trim() !== '' && !lines[i].startsWith('## ') && !lines[i].startsWith('- ') && !lines[i].startsWith('```') && !lines[i].startsWith('| ')) { buf.push(lines[i]); i++ }
        out.push({ type: 'p', content: buf })
      }
    }
    return out
  }, [text])

  return (
    <div className="space-y-3">
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'h':
            return <h3 key={i} className="pt-2 text-sm font-bold uppercase tracking-wider text-amber-300" dangerouslySetInnerHTML={{ __html: inline(b.content[0]) }} />
          case 'code':
            return (
              <pre key={i} className="overflow-x-auto rounded-md border border-zinc-800 bg-black/70 p-3 font-mono text-[11px] leading-relaxed text-teal-200">
{b.content.join('\n')}
              </pre>
            )
          case 'table':
            return (
              <div key={i} className="overflow-x-auto rounded-md border border-zinc-800">
                <table className="w-full text-left text-[11px]">
                  <tbody>
                    {b.content.filter((r) => !/^\|[\s-|]+\|$/.test(r)).map((r, j) => (
                      <tr key={j} className={cn('border-b border-zinc-800/60 last:border-0', j === 0 && 'bg-zinc-900/70')}>
                        {r.split('|').slice(1, -1).map((c, k) => (
                          <td key={k} className={cn('px-2.5 py-1.5', j === 0 ? 'font-semibold text-zinc-300' : 'text-zinc-400')} dangerouslySetInnerHTML={{ __html: inline(c.trim()) }} />
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          case 'li':
            return (
              <ul key={i} className="space-y-1.5 pl-1">
                {b.content.map((li, j) => (
                  <li key={j} className="flex gap-2 text-xs leading-relaxed text-zinc-400">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-400/70" />
                    <span dangerouslySetInnerHTML={{ __html: inline(li) }} />
                  </li>
                ))}
              </ul>
            )
          default:
            return <p key={i} className="text-xs leading-relaxed text-zinc-400" dangerouslySetInnerHTML={{ __html: inline(b.content.join(' ')) }} />
        }
      })}
    </div>
  )
}

// ---------- lesson reader (pure reading — no quiz, no per-track exam) ----------
function TrackReader({ track, onBack, onOpenExam }: { track: AcademyTrack; onBack: () => void; onOpenExam: (id: 'easy' | 'medium' | 'hard') => void }) {
  const { act, progress } = useSoc()
  const [lessonIdx, setLessonIdx] = useState(0)
  const lesson = track.lessons[lessonIdx]
  const done = progress?.lessonsDone ?? []

  const lessonMd = lesson.sections.map((s) => `## ${s.h}\n\n${s.md}`).join('\n\n')
  const lessonsDoneCount = track.lessons.filter((l) => done.includes(l.id)).length
  const certified = isExamPassed(
    SOC_EXAMS.find((e) => e.id === track.examId)!,
    progress?.quizScores?.[examKey(SOC_EXAMS.find((e) => e.id === track.examId)!)],
  )

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
          <ChevronLeft className="mr-1 h-3.5 w-3.5" /> All tracks
        </Button>
        <div className="flex items-center gap-2 text-[10px] text-zinc-500">
          <Badge variant="outline" className={cn('border text-[9px] uppercase', TIER_STYLES[track.tier])}>{track.tier} track</Badge>
          {certified ? <span className="flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-px font-bold text-emerald-400"><Award className="h-3 w-3" /> CERTIFIED</span> : null}
        </div>
      </div>

      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-bold text-zinc-100">
              <span className="rounded border border-zinc-700 bg-zinc-800/80 px-1.5 py-px font-mono text-[11px] text-amber-300">{track.code}</span>
              {track.name}
            </h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">{track.blurb}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-[10px] text-zinc-600">
            <Clock className="h-3 w-3" /> {lesson.mins} min read · lesson {lessonIdx + 1}/{track.lessons.length}
          </div>
        </div>

        {/* lesson tabs */}
        <div className="mt-3 flex flex-wrap gap-1">
          {track.lessons.map((l, i) => (
            <button
              key={l.id}
              onClick={() => setLessonIdx(i)}
              className={cn(
                'flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-medium transition-colors',
                lessonIdx === i ? 'bg-amber-500 text-black' : done.includes(l.id) ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25' : 'bg-zinc-800/70 text-zinc-400 hover:text-zinc-200',
              )}
            >
              {done.includes(l.id) ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
              {i + 1}
            </button>
          ))}
        </div>

        <ScrollArea className="mt-4 max-h-[calc(100vh-360px)] pr-2">
          <article>
            <h3 className="mb-2 text-sm font-bold text-zinc-100">{lesson.title}</h3>
            <Markdown text={lessonMd} />

            {lesson.tips.length ? (
              <div className="mt-4 rounded-lg border border-amber-500/25 bg-amber-500/5 p-3">
                {lesson.tips.map((tip, i) => (
                  <p key={i} className="flex gap-2 text-[11px] leading-relaxed text-zinc-300">
                    <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span><span className="font-bold text-amber-300">Field tip:</span> {tip}</span>
                  </p>
                ))}
              </div>
            ) : null}

            <div className="mt-4 flex items-center justify-between border-t border-zinc-800 pt-3">
              <span className="text-[10px] text-zinc-600">{done.includes(lesson.id) ? '✓ completed' : 'read it, then mark complete'}</span>
              <Button
                size="sm" disabled={done.includes(lesson.id)}
                className="h-8 bg-amber-500 text-xs font-bold text-black hover:bg-amber-400"
                onClick={() => void act({ type: 'lesson-complete', lessonId: lesson.id })}
              >
                {done.includes(lesson.id) ? 'Completed ✓' : 'Mark complete (+8 XP)'}
              </Button>
            </div>
          </article>
        </ScrollArea>

        {/* prev/next */}
        <div className="mt-3 flex justify-between border-t border-zinc-800 pt-3">
          <Button size="sm" variant="outline" disabled={lessonIdx === 0} className="h-8 border-zinc-700 bg-zinc-900 text-xs" onClick={() => setLessonIdx((i) => Math.max(0, i - 1))}>
            <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Previous
          </Button>
          <span className="self-center text-[10px] text-zinc-600">{lessonsDoneCount}/{track.lessons.length} lessons done</span>
          {lessonIdx < track.lessons.length - 1 ? (
            <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={() => setLessonIdx((i) => i + 1)}>
              Next lesson <ChevronLeft className="ml-1 h-3.5 w-3.5 rotate-180" />
            </Button>
          ) : (
            <Button size="sm" className="h-8 bg-amber-500 text-xs font-bold text-black hover:bg-amber-400" onClick={() => onOpenExam(track.examId)}>
              Take the {track.code} certification exam <FileSignature className="ml-1 h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </Panel>
    </div>
  )
}

// ---------- certification exam runner (paginated, timed, topic-scored) ----------
const PAGE_SIZE = 10

function ExamRunner({ exam, onBack }: { exam: SocExam; onBack: () => void }) {
  const { act, progress } = useSoc()
  const [started, setStarted] = useState(false)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [page, setPage] = useState(0)
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [showAllReview, setShowAllReview] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const key = examKey(exam)
  const best = progress?.quizScores?.[key]
  const passedBefore = isExamPassed(exam, best)

  useEffect(() => {
    if (!started || submitted) return
    const t = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [started, submitted])

  const total = exam.questions.length
  const pages = Math.ceil(total / PAGE_SIZE)
  const answered = Object.keys(answers).length
  const score = exam.questions.reduce((s, q, i) => s + (answers[i] === q.answer ? 1 : 0), 0)
  const need = passMark(exam)
  const passed = score >= need
  const unanswered = total - answered

  const topicBreakdown = useMemo(() => {
    if (!submitted) return []
    const m = new Map<string, { got: number; total: number }>()
    exam.questions.forEach((q, i) => {
      const t = m.get(q.topic) ?? { got: 0, total: 0 }
      t.total++
      if (answers[i] === q.answer) t.got++
      m.set(q.topic, t)
    })
    return [...m.entries()].map(([topic, v]) => ({ topic, ...v })).sort((a, b) => a.got / a.total - b.got / b.total)
  }, [submitted, exam, answers])

  const submit = async () => {
    setBusy(true)
    setSubmitted(true)
    await act({ type: 'quiz-complete', moduleId: key, score, total })
    setBusy(false)
  }

  const retake = () => {
    setAnswers({}); setPage(0); setSubmitted(false); setConfirmOpen(false); setShowAllReview(false); setElapsed(0); setStarted(false)
  }

  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`

  // ---------- intro ----------
  if (!started) {
    return (
      <div className="space-y-3">
        <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
          <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Exam Center
        </Button>
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-zinc-100">
              <FileSignature className="h-5 w-5 text-amber-400" /> {exam.name}
            </h2>
            <Badge variant="outline" className={cn('border text-[10px] uppercase', DIFFICULTY_STYLES[exam.difficulty])}>{exam.difficulty} · {exam.tier}</Badge>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">{exam.blurb}</p>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { l: 'Questions', v: String(total) },
              { l: 'Pass mark', v: `${need}/${total} (${Math.round(exam.passPct * 100)}%)` },
              { l: 'XP per correct', v: `+${exam.xpPerCorrect}` },
              { l: 'Your best', v: best != null ? `${best}/${total}` : '—' },
            ].map((s) => (
              <div key={s.l} className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 text-center">
                <div className="text-lg font-bold text-zinc-100">{s.v}</div>
                <div className="text-[10px] uppercase tracking-wider text-zinc-600">{s.l}</div>
              </div>
            ))}
          </div>

          {passedBefore ? (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-[11px] text-emerald-300">
              <Award className="h-4 w-4" /> You already passed this certification (best {best}/{total}). Retake to improve — only improvement earns XP.
            </div>
          ) : null}

          <div className="mt-4 rounded-lg border border-zinc-800 bg-black/30 p-3 text-[11px] leading-relaxed text-zinc-500">
            <span className="font-bold text-zinc-300">How it works:</span> {total} multiple-choice questions served {PAGE_SIZE} per page. Unanswered questions count as wrong.
            After submitting you get a full answer review with explanations and a per-topic score breakdown. Your best score is kept.
          </div>

          <Button size="sm" className="mt-4 h-10 w-full bg-amber-500 text-sm font-bold text-black hover:bg-amber-400" onClick={() => setStarted(true)}>
            <Timer className="mr-1.5 h-4 w-4" /> Start the exam
          </Button>
        </Panel>
      </div>
    )
  }

  // ---------- results ----------
  if (submitted) {
    const wrong = exam.questions.filter((q, i) => answers[i] !== q.answer).length
    const reviewList = exam.questions
      .map((q, i) => ({ q, i }))
      .filter(({ q, i }) => showAllReview || answers[i] !== q.answer)
    return (
      <div className="space-y-3">
        <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
          <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Exam Center
        </Button>

        <Panel>
          <div className={cn('rounded-lg border p-4 text-center',
            passed ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5')}>
            {passed ? <Award className="mx-auto h-8 w-8 text-emerald-400" /> : <Target className="mx-auto h-8 w-8 text-red-400" />}
            <div className="mt-1 text-2xl font-bold text-zinc-100">{score}/{total} — {passed ? 'CERTIFIED' : 'Not passed'}</div>
            <div className="mt-1 text-[11px] text-zinc-500">
              {passed
                ? `You passed the ${exam.name} (needed ${need}/${total}). +${score * exam.xpPerCorrect > (best ?? 0) * exam.xpPerCorrect ? ((score - (best ?? 0)) * exam.xpPerCorrect) : 0} XP earned for this attempt · time ${mmss}`
                : `You needed ${need}/${total} to pass. Review the missed areas below and retake when ready.`}
            </div>
          </div>

          {/* topic breakdown */}
          <div className="mt-4">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <ListChecks className="h-3.5 w-3.5 text-amber-400" /> Score by knowledge area — weakest first
            </div>
            <div className="space-y-1.5">
              {topicBreakdown.map((t) => {
                const pct = Math.round((t.got / t.total) * 100)
                return (
                  <div key={t.topic} className="flex items-center gap-2">
                    <span className="w-36 shrink-0 truncate text-[10.5px] text-zinc-400" title={t.topic}>{t.topic}</span>
                    <Progress value={pct} className={cn('h-1.5 flex-1 bg-zinc-800', pct >= 70 ? '[&>div]:bg-emerald-500' : pct >= 50 ? '[&>div]:bg-amber-500' : '[&>div]:bg-red-500')} />
                    <span className="w-12 shrink-0 text-right font-mono text-[10.5px] text-zinc-500">{t.got}/{t.total}</span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* review controls */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-3">
            <div className="flex items-center gap-2 text-[11px] text-zinc-500">
              <span className={cn('rounded px-1.5 py-px font-bold', wrong ? 'bg-red-500/15 text-red-400' : 'bg-emerald-500/15 text-emerald-400')}>
                {wrong === 0 ? 'Perfect run — all correct' : `${wrong} wrong`}
              </span>
              <span className="text-zinc-600">every answer explained below</span>
            </div>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" className={cn('h-7 border-zinc-700 bg-zinc-900 px-2 text-[10.5px]', !showAllReview && 'border-amber-500/50 text-amber-300')} onClick={() => setShowAllReview(false)}>
                Wrong only
              </Button>
              <Button size="sm" variant="outline" className={cn('h-7 border-zinc-700 bg-zinc-900 px-2 text-[10.5px]', showAllReview && 'border-amber-500/50 text-amber-300')} onClick={() => setShowAllReview(true)}>
                All {total}
              </Button>
            </div>
          </div>

          <ScrollArea className="mt-3 max-h-[calc(100vh-560px)] pr-2">
            <div className="space-y-3">
              {reviewList.map(({ q, i }) => {
                const chosen = answers[i]
                return (
                  <div key={i} className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
                    <div className="text-xs font-semibold text-zinc-200">
                      <span className="mr-1.5 font-mono text-[10px] text-zinc-500">Q{i + 1}</span>
                      <span className="mr-1.5 rounded bg-zinc-800 px-1 py-px text-[9px] uppercase tracking-wide text-zinc-500">{q.topic}</span>
                      {q.q}
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {q.options.map((o, oi) => {
                        const isAnswer = q.answer === oi
                        const isChosen = chosen === oi
                        return (
                          <div key={oi} className={cn(
                            'flex w-full items-start gap-2 rounded-md border px-2.5 py-1.5 text-left text-[11px] leading-snug',
                            isAnswer ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                              : isChosen ? 'border-red-500/40 bg-red-500/10 text-red-300' : 'border-zinc-800 text-zinc-500',
                          )}>
                            <span className="font-mono text-[10px] font-bold opacity-70">{String.fromCharCode(65 + oi)}</span>
                            <span className="flex-1">{o}</span>
                            {isAnswer ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : null}
                          </div>
                        )
                      })}
                    </div>
                    <p className="mt-2 rounded border border-zinc-800/70 bg-black/30 p-2 text-[11px] leading-relaxed text-zinc-500">
                      <span className="font-semibold text-zinc-300">Why:</span> {q.explain}
                    </p>
                  </div>
                )
              })}
              {!reviewList.length ? <p className="py-6 text-center text-xs text-emerald-400">Nothing to review — every question correct.</p> : null}
            </div>
          </ScrollArea>

          <Button size="sm" variant="outline" className="mt-3 h-9 w-full border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={retake}>
            <RotateCcw className="mr-1 h-3.5 w-3.5" /> Retake exam (best score is kept)
          </Button>
        </Panel>
      </div>
    )
  }

  // ---------- active exam ----------
  const pageQs = exam.questions.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)
  return (
    <div className="space-y-3">
      {/* exam header */}
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
              <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Exit
            </Button>
            <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-100">
              {exam.name}
            </h2>
            <Badge variant="outline" className={cn('border text-[9px] uppercase', DIFFICULTY_STYLES[exam.difficulty])}>{exam.difficulty}</Badge>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-zinc-500">
            <span className="flex items-center gap-1"><Timer className="h-3.5 w-3.5 text-amber-400" /> {mmss}</span>
            <span className={cn('font-mono', answered === total ? 'text-emerald-400' : 'text-zinc-400')}>{answered}/{total} answered</span>
          </div>
        </div>
        <Progress value={(answered / total) * 100} className="mt-2 h-1 bg-zinc-800" />

        {/* question palette */}
        <div className="mt-3 grid grid-cols-10 gap-1 sm:grid-cols-[repeat(20,minmax(0,1fr))]">
          {exam.questions.map((_, i) => {
            const onPage = i >= page * PAGE_SIZE && i < (page + 1) * PAGE_SIZE
            return (
              <button
                key={i}
                onClick={() => setPage(Math.floor(i / PAGE_SIZE))}
                className={cn(
                  'h-6 rounded text-[9.5px] font-mono font-bold transition-colors',
                  answers[i] != null ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                    : onPage ? 'bg-amber-500 text-black' : 'bg-zinc-800 text-zinc-500 hover:bg-zinc-700 hover:text-zinc-300',
                )}
              >
                {i + 1}
              </button>
            )
          })}
        </div>
      </Panel>

      {/* questions on current page */}
      <div className="space-y-2.5">
        {pageQs.map((q) => {
          const qi = page * PAGE_SIZE + pageQs.indexOf(q)
          const chosen = answers[qi]
          return (
            <Panel key={qi}>
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-semibold leading-snug text-zinc-200">
                  <span className="mr-1.5 font-mono text-[10px] text-zinc-500">Q{qi + 1}.</span>{q.q}
                </div>
                <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-px text-[9px] uppercase tracking-wide text-zinc-500">{q.topic}</span>
              </div>
              <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                {q.options.map((o, oi) => {
                  const isChosen = chosen === oi
                  return (
                    <button
                      key={oi}
                      onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                      className={cn(
                        'flex w-full items-start gap-2 rounded-md border px-2.5 py-2 text-left text-[11px] leading-snug transition-colors',
                        isChosen ? 'border-amber-500/50 bg-amber-500/10 text-amber-200' : 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
                      )}
                    >
                      <span className={cn('font-mono text-[10px] font-bold', isChosen ? 'text-amber-400' : 'text-zinc-600')}>{String.fromCharCode(65 + oi)}</span>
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" disabled={page === 0} className="h-8 border-zinc-700 bg-zinc-900 text-xs" onClick={() => { setPage((p) => Math.max(0, p - 1)); window.scrollTo({ top: 0 }) }}>
              <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Prev
            </Button>
            <span className="self-center px-1 text-[11px] text-zinc-500">page {page + 1}/{pages}</span>
            <Button size="sm" variant="outline" disabled={page === pages - 1} className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={() => { setPage((p) => Math.min(pages - 1, p + 1)); window.scrollTo({ top: 0 }) }}>
              Next <ChevronLeft className="ml-1 h-3.5 w-3.5 rotate-180" />
            </Button>
          </div>

          {confirmOpen && unanswered > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/5 p-2 text-[11px] text-red-300">
              <span>{unanswered} unanswered — they will count as wrong.</span>
              <Button size="sm" variant="outline" className="h-7 border-zinc-600 bg-zinc-900 px-2 text-[10.5px] hover:text-zinc-100" onClick={() => setConfirmOpen(false)}>
                Keep working
              </Button>
              <Button size="sm" disabled={busy} className="h-7 bg-red-500 px-2 text-[10.5px] font-bold text-black hover:bg-red-400" onClick={() => void submit()}>
                Submit anyway
              </Button>
            </div>
          ) : (
            <Button
              size="sm" disabled={busy}
              className="h-9 bg-amber-500 px-4 text-xs font-bold text-black hover:bg-amber-400"
              onClick={() => (unanswered > 0 ? setConfirmOpen(true) : void submit())}
            >
              <FileSignature className="mr-1 h-3.5 w-3.5" /> Submit exam ({answered}/{total})
            </Button>
          )}
        </div>
      </Panel>
    </div>
  )
}

// ---------- field glossary ----------
function Glossary() {
  const [q, setQ] = useState('')
  const hits = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return FIELD_GLOSSARY
    return FIELD_GLOSSARY.filter((g) => (g.term + ' ' + g.def).toLowerCase().includes(needle))
  }, [q])

  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-100">
          <BookOpen className="h-4 w-4 text-amber-400" /> Field Glossary
          <span className="text-[10px] font-normal text-zinc-600">{FIELD_GLOSSARY.length} terms — the vocabulary of the SOC floor, L1 → L3</span>
        </h2>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
          <Input
            value={q} onChange={(e) => setQ(e.target.value)} placeholder="search terms…"
            className="h-8 border-zinc-800 bg-zinc-900 pl-8 text-xs text-zinc-200 placeholder:text-zinc-600"
          />
        </div>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {hits.map((g) => (
          <div key={g.term} className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-2.5">
            <div className="text-[11px] font-bold text-amber-300">{g.term}</div>
            <p className="mt-1 text-[10.5px] leading-relaxed text-zinc-500">{g.def}</p>
          </div>
        ))}
        {!hits.length ? <p className="col-span-full py-4 text-center text-xs text-zinc-600">No glossary terms match &ldquo;{q}&rdquo;.</p> : null}
      </div>
    </Panel>
  )
}

// ---------- main view ----------
export function AcademyView() {
  const { progress } = useSoc()
  const [trackCode, setTrackCode] = useState<string | null>(null)
  const [examId, setExamId] = useState<'easy' | 'medium' | 'hard' | null>(null)
  const done = progress?.lessonsDone ?? []
  const scores = progress?.quizScores ?? {}

  if (examId) {
    const exam = SOC_EXAMS.find((e) => e.id === examId)!
    return <ExamRunner exam={exam} onBack={() => setExamId(null)} />
  }
  if (trackCode) {
    const track = ACADEMY_TRACKS.find((t) => t.code === trackCode)
    if (track) return <TrackReader track={track} onBack={() => setTrackCode(null)} onOpenExam={(id) => setExamId(id)} />
  }

  const lessonsRead = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.filter((l) => done.includes(l.id)).length, 0)
  const examsPassed = SOC_EXAMS.filter((e) => isExamPassed(e, scores[examKey(e)])).length

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-zinc-100">
          <GraduationCap className="h-5 w-5 text-amber-400" /> SOC Academy
        </h1>
        <p className="text-xs text-zinc-500">
          Career curriculum — L1 Foundations → L2 Investigation → L3 Hunting &amp; Detection Engineering. {TOTAL_LESSONS} deep lessons (~{TOTAL_MINUTES} min), one certification exam program: Easy / Medium / Hard, 100 questions each.
        </p>
      </div>

      <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
        <div className="flex-1">
          <div className="mb-1 flex justify-between text-[10px] text-zinc-500">
            <span>{lessonsRead}/{TOTAL_LESSONS} lessons read · {examsPassed}/{SOC_EXAMS.length} certifications earned</span>
            <span>quiz-free curriculum — prove it in the Exam Center</span>
          </div>
          <Progress value={(lessonsRead / TOTAL_LESSONS) * 100} className="h-1.5 bg-zinc-800" />
        </div>
      </div>

      {/* curriculum tracks */}
      <div>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-zinc-100">
          <BookOpen className="h-4 w-4 text-amber-400" /> Career curriculum
          <span className="text-[10px] font-normal text-zinc-600">study each level, then certify at the matching exam</span>
        </h2>
        <div className="grid gap-3 lg:grid-cols-3">
          {ACADEMY_TRACKS.map((t) => {
            const lessonsDone = t.lessons.filter((l) => done.includes(l.id)).length
            const mins = t.lessons.reduce((s, l) => s + l.mins, 0)
            const exam = SOC_EXAMS.find((e) => e.id === t.examId)!
            const certified = isExamPassed(exam, scores[examKey(exam)])
            return (
              <button
                key={t.code}
                onClick={() => setTrackCode(t.code)}
                className={cn(
                  'group flex flex-col rounded-lg border p-4 text-left transition-all hover:-translate-y-0.5',
                  certified ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900/50 hover:border-amber-500/40',
                )}
              >
                <div className="flex items-start justify-between">
                  <span className="rounded border border-zinc-700 bg-zinc-800/80 px-1.5 py-px font-mono text-[10px] font-bold text-amber-300">{t.code}</span>
                  <Badge variant="outline" className={cn('border text-[9px] uppercase', certified ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : TIER_STYLES[t.tier])}>
                    {certified ? 'CERTIFIED' : `${t.tier} track`}
                  </Badge>
                </div>
                <div className="mt-2.5 text-sm font-bold text-zinc-100 group-hover:text-amber-200">{t.name}</div>
                <p className="mt-1 flex-1 text-[11px] leading-relaxed text-zinc-500">{t.blurb}</p>
                <div className="mt-3">
                  <div className="mb-1 flex justify-between text-[9px] text-zinc-600">
                    <span>{t.lessons.length} lessons · ~{mins} min</span>
                    <span>{lessonsDone}/{t.lessons.length}</span>
                  </div>
                  <Progress value={(lessonsDone / t.lessons.length) * 100} className="h-1 bg-zinc-800" />
                  <div className="mt-1.5 flex justify-between text-[9px] text-zinc-600">
                    <span>certifies at: {exam.difficulty} exam</span>
                    <span>{certified ? 'passed ✓' : scores[examKey(exam)] != null ? `best ${scores[examKey(exam)]}/${exam.questions.length}` : 'not attempted'}</span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* exam center */}
      <div>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-zinc-100">
          <Trophy className="h-4 w-4 text-amber-400" /> Exam Center
          <span className="text-[10px] font-normal text-zinc-600">one program, three levels — 100 questions each, pass at 70%</span>
        </h2>
        <div className="grid gap-3 lg:grid-cols-3">
          {SOC_EXAMS.map((exam) => {
            const best = scores[examKey(exam)]
            const certified = isExamPassed(exam, best)
            return (
              <button
                key={exam.id}
                onClick={() => setExamId(exam.id)}
                className={cn(
                  'group flex flex-col rounded-lg border p-4 text-left transition-all hover:-translate-y-0.5',
                  certified ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900/50 hover:border-amber-500/40',
                )}
              >
                <div className="flex items-start justify-between">
                  <FileSignature className={cn('h-5 w-5', certified ? 'text-emerald-400' : 'text-zinc-600 group-hover:text-amber-400')} />
                  <Badge variant="outline" className={cn('border text-[9px] uppercase', certified ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : DIFFICULTY_STYLES[exam.difficulty])}>
                    {certified ? 'CERTIFIED' : exam.difficulty}
                  </Badge>
                </div>
                <div className="mt-2 text-sm font-bold text-zinc-100 group-hover:text-amber-200">{exam.name}</div>
                <p className="mt-1 flex-1 text-[11px] leading-relaxed text-zinc-500">{exam.blurb}</p>
                <div className="mt-3 flex items-center justify-between border-t border-zinc-800 pt-2 text-[10px]">
                  <span className="text-zinc-600">{exam.questions.length} questions · pass {passMark(exam)}</span>
                  <span className={cn('font-bold', certified ? 'text-emerald-400' : best != null ? (best >= passMark(exam) ? 'text-emerald-400' : 'text-amber-400') : 'text-zinc-600')}>
                    {certified ? `certified · ${best}/${exam.questions.length}` : best != null ? `best ${best}/${exam.questions.length}` : 'not attempted'}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {ACADEMY_TRACKS.length === 0 ? <EmptyState title="No tracks" /> : null}

      <Glossary />
    </div>
  )
}
