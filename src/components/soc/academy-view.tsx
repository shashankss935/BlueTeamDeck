'use client'

// ============================================================
// SOC Simulator — Academy (lessons + quizzes, markdown-lite)
// ============================================================

import { useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { ACADEMY_MODULES } from '@/lib/soc/academy'
import { Panel, EmptyState } from './bits'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  GraduationCap, ChevronLeft, CheckCircle2, Circle, Trophy, BookOpen, Clock,
} from 'lucide-react'
import { cn } from '@/lib/utils'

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

// ---------- quiz ----------
function Quiz({ moduleId }: { moduleId: string }) {
  const mod = ACADEMY_MODULES.find((m) => m.id === moduleId)!
  const { act, progress } = useSoc()
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [submitted, setSubmitted] = useState(false)
  const best = progress?.quizScores?.[moduleId]

  const score = mod.quiz.reduce((s, q, i) => s + (answers[i] === q.answer ? 1 : 0), 0)

  return (
    <div className="space-y-3">
      {mod.quiz.map((q, qi) => (
        <div key={qi} className={cn('rounded-lg border p-3', submitted ? 'border-zinc-800 bg-zinc-900/40' : 'border-zinc-800 bg-zinc-900/50')}>
          <div className="text-xs font-semibold text-zinc-200">{qi + 1}. {q.q}</div>
          <div className="mt-2 space-y-1.5">
            {q.options.map((o, oi) => {
              const chosen = answers[qi] === oi
              const isAnswer = q.answer === oi
              return (
                <button
                  key={oi}
                  disabled={submitted}
                  onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                  className={cn(
                    'flex w-full items-start gap-2 rounded-md border px-2.5 py-1.5 text-left text-[11px] leading-snug transition-colors',
                    submitted
                      ? isAnswer ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        : chosen ? 'border-red-500/40 bg-red-500/10 text-red-300' : 'border-zinc-800 text-zinc-500'
                      : chosen ? 'border-amber-500/50 bg-amber-500/10 text-amber-200' : 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
                  )}
                >
                  <span className="font-mono text-[10px] font-bold opacity-70">{String.fromCharCode(65 + oi)}</span>
                  <span className="flex-1">{o}</span>
                  {submitted && isAnswer ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : null}
                </button>
              )
            })}
          </div>
          {submitted ? (
            <p className="mt-2 rounded border border-zinc-800/70 bg-black/30 p-2 text-[11px] leading-relaxed text-zinc-500">
              <span className="font-semibold text-zinc-300">Why:</span> {q.explain}
            </p>
          ) : null}
        </div>
      ))}

      {!submitted ? (
        <Button
          size="sm" disabled={Object.keys(answers).length < mod.quiz.length}
          className="h-9 bg-amber-500 text-xs font-bold text-black hover:bg-amber-400"
          onClick={async () => {
            setSubmitted(true)
            await act({ type: 'quiz-complete', moduleId, score, total: mod.quiz.length })
          }}
        >
          Submit quiz ({Object.keys(answers).length}/{mod.quiz.length} answered)
        </Button>
      ) : (
        <div className={cn('rounded-lg border p-3 text-center', score === mod.quiz.length ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-amber-500/30 bg-amber-500/5')}>
          <Trophy className={cn('mx-auto h-6 w-6', score === mod.quiz.length ? 'text-emerald-400' : 'text-amber-400')} />
          <div className="mt-1 text-sm font-bold text-zinc-100">Score: {score}/{mod.quiz.length}</div>
          <div className="text-[11px] text-zinc-500">+{score * 6} XP earned{best != null ? ` · best: ${best}/${mod.quiz.length}` : ''}</div>
        </div>
      )}
    </div>
  )
}

// ---------- module reader ----------
function ModuleReader({ moduleId, onBack }: { moduleId: string; onBack: () => void }) {
  const mod = ACADEMY_MODULES.find((m) => m.id === moduleId)!
  const { act, progress } = useSoc()
  const [lessonIdx, setLessonIdx] = useState(0)
  const [showQuiz, setShowQuiz] = useState(false)
  const lesson = mod.lessons[lessonIdx]
  const done = progress?.lessonsDone ?? []
  const quizScore = progress?.quizScores?.[moduleId]

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
          <ChevronLeft className="mr-1 h-3.5 w-3.5" /> All modules
        </Button>
        <div className="flex items-center gap-2 text-[10px] text-zinc-500">
          <Badge variant="outline" className="border-zinc-700 text-[9px] uppercase text-zinc-400">{mod.level}</Badge>
          {quizScore != null ? <span className="rounded bg-emerald-500/15 px-1.5 py-px font-bold text-emerald-400">quiz {quizScore}/{mod.quiz.length}</span> : null}
        </div>
      </div>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-zinc-100">{mod.title}</h2>
            <p className="text-[11px] text-zinc-500">{mod.desc}</p>
          </div>
          {!showQuiz ? (
            <div className="flex items-center gap-2 text-[10px] text-zinc-600">
              <Clock className="h-3 w-3" /> {lesson.minutes} min read
            </div>
          ) : null}
        </div>

        {/* lesson tabs */}
        <div className="mt-3 flex flex-wrap gap-1">
          {mod.lessons.map((l, i) => (
            <button
              key={l.id}
              onClick={() => { setLessonIdx(i); setShowQuiz(false) }}
              className={cn(
                'flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-medium transition-colors',
                !showQuiz && lessonIdx === i ? 'bg-amber-500 text-black' : done.includes(l.id) ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25' : 'bg-zinc-800/70 text-zinc-400 hover:text-zinc-200',
              )}
            >
              {done.includes(l.id) ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
              Lesson {i + 1}
            </button>
          ))}
          <button
            onClick={() => setShowQuiz(true)}
            className={cn(
              'flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-semibold transition-colors',
              showQuiz ? 'bg-amber-500 text-black' : quizScore != null ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25' : 'bg-zinc-800/70 text-zinc-400 hover:text-zinc-200',
            )}
          >
            <Trophy className="h-3 w-3" /> Knowledge check
          </button>
        </div>

        <ScrollArea className="mt-4 max-h-[calc(100vh-360px)] pr-2">
          {showQuiz ? (
            <Quiz moduleId={moduleId} />
          ) : (
            <article>
              <h3 className="mb-2 text-sm font-bold text-zinc-100">{lesson.title}</h3>
              <Markdown text={lesson.content} />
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
          )}
        </ScrollArea>

        {/* prev/next */}
        {!showQuiz ? (
          <div className="mt-3 flex justify-between border-t border-zinc-800 pt-3">
            <Button size="sm" variant="outline" disabled={lessonIdx === 0} className="h-8 border-zinc-700 bg-zinc-900 text-xs" onClick={() => setLessonIdx((i) => Math.max(0, i - 1))}>
              <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Previous
            </Button>
            {lessonIdx < mod.lessons.length - 1 ? (
              <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={() => setLessonIdx((i) => i + 1)}>
                Next lesson <ChevronLeft className="ml-1 h-3.5 w-3.5 rotate-180" />
              </Button>
            ) : (
              <Button size="sm" className="h-8 bg-amber-500 text-xs font-bold text-black hover:bg-amber-400" onClick={() => setShowQuiz(true)}>
                Take the knowledge check <Trophy className="ml-1 h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        ) : null}
      </Panel>
    </div>
  )
}

// ---------- main view ----------
export function AcademyView() {
  const { progress } = useSoc()
  const [selected, setSelected] = useState<string | null>(null)
  const done = progress?.lessonsDone ?? []
  const scores = progress?.quizScores ?? {}

  if (selected) return <ModuleReader moduleId={selected} onBack={() => setSelected(null)} />

  const totalLessons = ACADEMY_MODULES.reduce((s, m) => s + m.lessons.length, 0)
  const completedModules = ACADEMY_MODULES.filter((m) => scores[m.id] != null).length

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-zinc-100">
          <GraduationCap className="h-5 w-5 text-amber-400" /> Academy
        </h1>
        <p className="text-xs text-zinc-500">The curriculum behind the simulation: SOC fundamentals, triage methodology, NIST IR, networking, threat intel, vulnerability management, tooling languages, and job-readiness.</p>
      </div>

      <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
        <div className="flex-1">
          <div className="mb-1 flex justify-between text-[10px] text-zinc-500">
            <span>{done.length}/{totalLessons} lessons · {completedModules}/{ACADEMY_MODULES.length} modules certified</span>
          </div>
          <Progress value={(done.length / totalLessons) * 100} className="h-1.5 bg-zinc-800" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {ACADEMY_MODULES.map((m) => {
          const lessonsDone = m.lessons.filter((l) => done.includes(l.id)).length
          const certified = scores[m.id] != null
          return (
            <button
              key={m.id}
              onClick={() => setSelected(m.id)}
              className={cn(
                'group flex flex-col rounded-lg border p-4 text-left transition-all hover:-translate-y-0.5',
                certified ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900/50 hover:border-amber-500/40',
              )}
            >
              <div className="flex items-start justify-between">
                <div className={cn('flex h-9 w-9 items-center justify-center rounded-lg', certified ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/10 text-amber-400')}>
                  <BookOpen className="h-4 w-4" />
                </div>
                <Badge variant="outline" className={cn('border text-[9px] uppercase', certified ? 'border-emerald-500/40 text-emerald-300' : 'border-zinc-700 text-zinc-500')}>{m.level}</Badge>
              </div>
              <div className="mt-2.5 text-sm font-bold text-zinc-100 group-hover:text-amber-200">{m.title}</div>
              <p className="mt-1 flex-1 text-[11px] leading-relaxed text-zinc-500">{m.desc}</p>
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-[9px] text-zinc-600">
                  <span>{m.lessons.length} lessons · {m.quiz.length}-question check</span>
                  <span>{lessonsDone}/{m.lessons.length}</span>
                </div>
                <Progress value={(lessonsDone / m.lessons.length) * 100} className="h-1 bg-zinc-800" />
              </div>
            </button>
          )
        })}
      </div>

      {ACADEMY_MODULES.length === 0 ? <EmptyState title="No modules" /> : null}
    </div>
  )
}
