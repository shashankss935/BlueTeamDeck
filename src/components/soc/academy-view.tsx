'use client'

// ============================================================
// SOC Simulator — Academy
// Professional tier-track curriculum (merged from CyberShield
// v3.6): 5 tracks SOC-100 → SOC-501, 22 lessons, per-lesson
// knowledge checks, certification exams, field glossary.
// ============================================================

import { useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { ACADEMY_TRACKS, FIELD_GLOSSARY, EXAM_PASS_MARGIN, type TrackQuiz } from '@/lib/soc/academy-tracks'
import { Panel, EmptyState } from './bits'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Input } from '@/components/ui/input'
import {
  GraduationCap, ChevronLeft, CheckCircle2, Circle, Trophy, BookOpen, Clock,
  Lightbulb, Award, Search, FileSignature, RotateCcw,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ---------- tier badge styles (zinc/amber palette kept) ----------
const TIER_STYLES: Record<string, string> = {
  'START HERE': 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  L1: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  L2: 'border-orange-500/40 bg-orange-500/10 text-orange-300',
  L3: 'border-red-500/40 bg-red-500/10 text-red-300',
  CAREER: 'border-violet-500/40 bg-violet-500/10 text-violet-300',
}

// ---------- tiny markdown renderer (unchanged from V9) ----------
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

// ---------- reusable quiz / exam runner ----------
function QuizRunner({ questions, storageKey, examMode = false }: {
  questions: TrackQuiz[]
  storageKey: string
  examMode?: boolean
}) {
  const { act, progress } = useSoc()
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const best = progress?.quizScores?.[storageKey]

  const score = questions.reduce((s, q, i) => s + (answers[i] === q.answer ? 1 : 0), 0)
  const passMark = questions.length - EXAM_PASS_MARGIN
  const passed = score >= passMark

  const submit = async () => {
    setBusy(true)
    setSubmitted(true)
    await act({ type: 'quiz-complete', moduleId: storageKey, score, total: questions.length })
    setBusy(false)
  }

  const retake = () => { setAnswers({}); setSubmitted(false) }

  if (submitted) {
    return (
      <div className="space-y-3">
        {questions.map((q, qi) => (
          <div key={qi} className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
            <div className="text-xs font-semibold text-zinc-200">{qi + 1}. {q.q}</div>
            <div className="mt-2 space-y-1.5">
              {q.options.map((o, oi) => {
                const chosen = answers[qi] === oi
                const isAnswer = q.answer === oi
                return (
                  <div
                    key={oi}
                    className={cn(
                      'flex w-full items-start gap-2 rounded-md border px-2.5 py-1.5 text-left text-[11px] leading-snug',
                      isAnswer ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        : chosen ? 'border-red-500/40 bg-red-500/10 text-red-300' : 'border-zinc-800 text-zinc-500',
                    )}
                  >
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
        ))}

        <div className={cn('rounded-lg border p-3 text-center',
          examMode
            ? passed ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5'
            : score === questions.length ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-amber-500/30 bg-amber-500/5')}>
          {examMode ? (
            <Award className={cn('mx-auto h-6 w-6', passed ? 'text-emerald-400' : 'text-red-400')} />
          ) : (
            <Trophy className={cn('mx-auto h-6 w-6', score === questions.length ? 'text-emerald-400' : 'text-amber-400')} />
          )}
          <div className="mt-1 text-sm font-bold text-zinc-100">Score: {score}/{questions.length}</div>
          {examMode ? (
            <div className="text-[11px] text-zinc-500">
              {passed
                ? `CERTIFIED — you passed the certification exam (need ${passMark}/${questions.length}). +${score * 6} XP earned${best != null ? ` · best: ${best}/${questions.length}` : ''}`
                : `Not passed — you need ${passMark}/${questions.length}. Review the flagged answers above and retake any time.`}
            </div>
          ) : (
            <div className="text-[11px] text-zinc-500">+{score * 6} XP earned{best != null ? ` · best: ${best}/${questions.length}` : ''}</div>
          )}
        </div>

        <Button size="sm" variant="outline" className="h-8 w-full border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={retake}>
          <RotateCcw className="mr-1 h-3.5 w-3.5" /> Retake {examMode ? 'exam' : 'quiz'} (best score is kept)
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {examMode ? (
        <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3 text-[11px] leading-relaxed text-zinc-400">
          <span className="font-bold text-amber-300">Certification exam — {questions.length} questions.</span>{' '}
          Pass mark: {passMark}/{questions.length}. Passing certifies this track and awards XP (score × 6). Your best score is kept.
        </div>
      ) : null}
      {questions.map((q, qi) => (
        <div key={qi} className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
          <div className="text-xs font-semibold text-zinc-200">{qi + 1}. {q.q}</div>
          <div className="mt-2 space-y-1.5">
            {q.options.map((o, oi) => {
              const chosen = answers[qi] === oi
              return (
                <button
                  key={oi}
                  onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                  className={cn(
                    'flex w-full items-start gap-2 rounded-md border px-2.5 py-1.5 text-left text-[11px] leading-snug transition-colors',
                    chosen ? 'border-amber-500/50 bg-amber-500/10 text-amber-200' : 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
                  )}
                >
                  <span className="font-mono text-[10px] font-bold opacity-70">{String.fromCharCode(65 + oi)}</span>
                  <span className="flex-1">{o}</span>
                </button>
              )
            })}
          </div>
        </div>
      ))}

      <Button
        size="sm" disabled={busy || Object.keys(answers).length < questions.length}
        className="h-9 w-full bg-amber-500 text-xs font-bold text-black hover:bg-amber-400"
        onClick={() => void submit()}
      >
        Submit {examMode ? 'exam' : 'quiz'} ({Object.keys(answers).length}/{questions.length} answered)
      </Button>
      {examMode ? <p className="text-center text-[10px] text-zinc-600">answer all questions — unanswered counts as wrong</p> : null}
    </div>
  )
}

// ---------- track reader ----------
function TrackReader({ trackCode, onBack }: { trackCode: string; onBack: () => void }) {
  const track = ACADEMY_TRACKS.find((t) => t.code === trackCode)!
  const { act, progress } = useSoc()
  const [lessonIdx, setLessonIdx] = useState(0)
  const [showExam, setShowExam] = useState(false)
  const lesson = track.lessons[lessonIdx]
  const done = progress?.lessonsDone ?? []
  const examKey = track.code + ':exam'
  const examBest = progress?.quizScores?.[examKey]
  const certified = examBest != null && examBest >= track.exam.length - EXAM_PASS_MARGIN

  const lessonMd = lesson.sections.map((s) => `## ${s.h}\n\n${s.md}`).join('\n\n')
  const allLessonsDone = track.lessons.every((l) => done.includes(l.id))

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
          <ChevronLeft className="mr-1 h-3.5 w-3.5" /> All tracks
        </Button>
        <div className="flex items-center gap-2 text-[10px] text-zinc-500">
          <Badge variant="outline" className={cn('border text-[9px] uppercase', TIER_STYLES[track.tier])}>{track.tier}</Badge>
          {certified ? <span className="flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-px font-bold text-emerald-400"><Award className="h-3 w-3" /> CERTIFIED</span>
            : examBest != null ? <span className="rounded bg-amber-500/15 px-1.5 py-px font-bold text-amber-400">exam best {examBest}/{track.exam.length}</span> : null}
        </div>
      </div>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-zinc-100">
              <span className="rounded border border-zinc-700 bg-zinc-800/80 px-1.5 py-px font-mono text-[11px] text-amber-300">{track.code}</span>
              {track.name}
            </h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">{track.blurb}</p>
          </div>
          {!showExam ? (
            <div className="flex items-center gap-2 text-[10px] text-zinc-600">
              <Clock className="h-3 w-3" /> {lesson.mins} min read
            </div>
          ) : null}
        </div>

        {/* lesson tabs */}
        <div className="mt-3 flex flex-wrap gap-1">
          {track.lessons.map((l, i) => (
            <button
              key={l.id}
              onClick={() => { setLessonIdx(i); setShowExam(false) }}
              className={cn(
                'flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-medium transition-colors',
                !showExam && lessonIdx === i ? 'bg-amber-500 text-black' : done.includes(l.id) ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25' : 'bg-zinc-800/70 text-zinc-400 hover:text-zinc-200',
              )}
            >
              {done.includes(l.id) ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
              Lesson {i + 1}
            </button>
          ))}
          <button
            onClick={() => setShowExam(true)}
            className={cn(
              'flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-semibold transition-colors',
              showExam ? 'bg-amber-500 text-black' : certified ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25' : 'bg-zinc-800/70 text-zinc-400 hover:text-zinc-200',
            )}
          >
            <FileSignature className="h-3 w-3" /> Certification exam
          </button>
        </div>

        <ScrollArea className="mt-4 max-h-[calc(100vh-360px)] pr-2">
          {showExam ? (
            <QuizRunner questions={track.exam} storageKey={examKey} examMode />
          ) : (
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

              {/* per-lesson knowledge check */}
              <div className="mt-4 border-t border-zinc-800 pt-3">
                <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  <Trophy className="h-3.5 w-3.5 text-amber-400" /> Lesson {lessonIdx + 1} knowledge check — {lesson.quiz.length} questions
                </div>
                <QuizRunner questions={lesson.quiz} storageKey={lesson.id} />
              </div>
            </article>
          )}
        </ScrollArea>

        {/* prev/next */}
        {!showExam ? (
          <div className="mt-3 flex justify-between border-t border-zinc-800 pt-3">
            <Button size="sm" variant="outline" disabled={lessonIdx === 0} className="h-8 border-zinc-700 bg-zinc-900 text-xs" onClick={() => setLessonIdx((i) => Math.max(0, i - 1))}>
              <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Previous
            </Button>
            {lessonIdx < track.lessons.length - 1 ? (
              <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={() => setLessonIdx((i) => i + 1)}>
                Next lesson <ChevronLeft className="ml-1 h-3.5 w-3.5 rotate-180" />
              </Button>
            ) : (
              <Button size="sm" className="h-8 bg-amber-500 text-xs font-bold text-black hover:bg-amber-400" onClick={() => setShowExam(true)}>
                Take the certification exam <FileSignature className="ml-1 h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        ) : null}

        {showExam && !certified && allLessonsDone ? (
          <p className="mt-2 text-center text-[10px] text-emerald-400/80">All lessons complete — you are ready for this exam.</p>
        ) : null}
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
          <span className="text-[10px] font-normal text-zinc-600">{FIELD_GLOSSARY.length} terms — the vocabulary of the SOC floor</span>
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
  const [selected, setSelected] = useState<string | null>(null)
  const done = progress?.lessonsDone ?? []
  const scores = progress?.quizScores ?? {}

  if (selected) return <TrackReader trackCode={selected} onBack={() => setSelected(null)} />

  const totalLessons = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.length, 0)
  const lessonsRead = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.filter((l) => done.includes(l.id)).length, 0)
  const lessonQuizKeys = new Set(ACADEMY_TRACKS.flatMap((t) => t.lessons.map((l) => l.id)))
  const quizzesPassed = [...Object.keys(scores)].filter((k) => lessonQuizKeys.has(k)).length
  const certified = ACADEMY_TRACKS.filter((t) => {
    const best = scores[t.code + ':exam']
    return best != null && best >= t.exam.length - EXAM_PASS_MARGIN
  }).length

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-zinc-100">
          <GraduationCap className="h-5 w-5 text-amber-400" /> SOC Academy
        </h1>
        <p className="text-xs text-zinc-500">
          Professional curriculum — Foundation → L1 → L2 → L3 → Careers. {totalLessons} lessons, {ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.reduce((n, l) => n + l.quiz.length, 0), 0)} knowledge-check questions and a certification exam per track. Everything inline.
        </p>
      </div>

      <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
        <div className="flex-1">
          <div className="mb-1 flex justify-between text-[10px] text-zinc-500">
            <span>{lessonsRead}/{totalLessons} lessons read · {quizzesPassed}/{totalLessons} knowledge checks passed · {certified}/{ACADEMY_TRACKS.length} tracks certified</span>
          </div>
          <Progress value={(lessonsRead / totalLessons) * 100} className="h-1.5 bg-zinc-800" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {ACADEMY_TRACKS.map((t) => {
          const lessonsDone = t.lessons.filter((l) => done.includes(l.id)).length
          const quizPassed = t.lessons.filter((l) => scores[l.id] != null).length
          const examBest = scores[t.code + ':exam']
          const isCertified = examBest != null && examBest >= t.exam.length - EXAM_PASS_MARGIN
          const mins = t.lessons.reduce((s, l) => s + l.mins, 0)
          return (
            <button
              key={t.code}
              onClick={() => setSelected(t.code)}
              className={cn(
                'group flex flex-col rounded-lg border p-4 text-left transition-all hover:-translate-y-0.5',
                isCertified ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900/50 hover:border-amber-500/40',
              )}
            >
              <div className="flex items-start justify-between">
                <span className="rounded border border-zinc-700 bg-zinc-800/80 px-1.5 py-px font-mono text-[10px] font-bold text-amber-300">{t.code}</span>
                <Badge variant="outline" className={cn('border text-[9px] uppercase', isCertified ? 'border-emerald-500/40 text-emerald-300' : TIER_STYLES[t.tier])}>
                  {isCertified ? 'CERTIFIED' : t.tier}
                </Badge>
              </div>
              <div className="mt-2.5 text-sm font-bold text-zinc-100 group-hover:text-amber-200">{t.name}</div>
              <p className="mt-1 flex-1 text-[11px] leading-relaxed text-zinc-500">{t.blurb}</p>
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-[9px] text-zinc-600">
                  <span>{t.lessons.length} lessons · ~{mins} min · {t.exam.length}-question exam</span>
                  <span>{lessonsDone}/{t.lessons.length}</span>
                </div>
                <Progress value={(lessonsDone / t.lessons.length) * 100} className="h-1 bg-zinc-800" />
                <div className="mt-1 flex justify-between text-[9px] text-zinc-600">
                  <span>knowledge checks: {quizPassed}/{t.lessons.length}</span>
                  <span>exam: {isCertified ? 'passed' : examBest != null ? `best ${examBest}/${t.exam.length}` : 'not attempted'}</span>
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {ACADEMY_TRACKS.length === 0 ? <EmptyState title="No tracks" /> : null}

      <Glossary />
    </div>
  )
}
