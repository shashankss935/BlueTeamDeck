'use client'

// ============================================================
// CyberRange SOC — SOC ACADEMY 3.0
// Four pillars, one learning hub:
//   1. CAREER PATHS   — role-first study plans chaining the real
//                       courses, drills and certification exams
//   2. COURSES        — the full Academy 2.0 pedagogy: objectives,
//                       worked investigations, guided practice,
//                       server-graded knowledge checks (+ hints),
//                       module rewinds, hands-on SOC labs, capstones
//   3. CERTIFICATION EXAMS — career gates + specialist assessments,
//                       delivered and graded SERVER-SIDE: questions
//                       ship stripped (no answer keys in the bundle),
//                       explanations unlock only after submission
//   4. FIELD GLOSSARY — 260+ categorized, cross-linked terms
// Quiz/exam answers live ONLY in the server-side banks; the
// grading APIs strip them from every GET and reveal them
// exclusively after submission.
// ============================================================

import { useEffect, useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { ACADEMY_TRACKS, TOTAL_LESSONS, TOTAL_MINUTES, trackByCode } from '@/lib/soc/academy-curriculum'
import { trackExtras, type AcademyModule, type TrackExtras } from '@/lib/soc/academy-modules'
import { courseStatus } from '@/lib/soc/academy-progress'
import {
  EXAM_CATALOG, CAREER_EXAMS, SPECIALIST_EXAMS,
  examMetaById, examKeyById, passMarkById, isExamPassedById, DIFFICULTY_STYLES,
  type ExamId, type AcademyExamMeta,
} from '@/lib/soc/academy-exam-registry'
import { CAREER_PATHS, pathById, type CareerPath, type PathStep, type PathAccent } from '@/lib/soc/academy-paths'
import type {
  AcademyTrack, WorkedInvestigation, LessonPractice, KillChainStage, GlossaryCat,
  BaselineRow, EvidenceArtifact, LessonRef, LessonSummary,
} from '@/lib/soc/academy-types'
import { GLOSSARY_CATS } from '@/lib/soc/academy-types'
import {
  LESSON_KC_QUESTIONS, REWIND_QUESTIONS, QUIZ_PASS_PCT,
  lessonKcKey, rewindKey,
  type QuizQuestionView, type QuizGradeResult,
} from '@/lib/soc/academy-quiz-types'
import { modeSpec } from '@/lib/soc/training/types'
import { FIELD_GLOSSARY } from '@/lib/soc/academy-glossary'
import { Panel, EmptyState, KpiCard } from './bits'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Input } from '@/components/ui/input'
import {
  GraduationCap, ChevronLeft, ChevronRight, ChevronDown, CheckCircle2, Circle, Trophy, BookOpen,
  Clock, Lightbulb, Award, Search, FileSignature, RotateCcw, Timer, Target, ListChecks,
  FlaskConical, Route, Play, Puzzle, RefreshCw, HelpCircle, Download, Compass, AlertTriangle,
  PenLine, Zap, Medal, Milestone, Map as MapIcon, Flag, Layers, Sparkles, ArrowRight, BookMarked,
  Scale, FileCode, MessagesSquare, Link2, ExternalLink,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// Offline course book (generated from the same curriculum source by
// scripts/export/generate_book.py — rerun that script after lesson edits).
// One volume covering the four core career paths: SOC-101 · SOC-201 ·
// SOC-301 · NET-401. The specialist electives (CLOUD-401, DET-401,
// CTI-401) are in-app only until the next book export.
const COURSE_BOOK = {
  file: 'CyberRange-SOC-Academy-Complete-Coursework.pdf',
  label: 'Complete coursework — the four core paths · PDF',
}

// ---------- tier badge styles ----------
const TIER_STYLES: Record<string, string> = {
  L1: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  L2: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  L3: 'border-red-500/40 bg-red-500/10 text-red-300',
  SPECIALIST: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
}

// ---------- tiny markdown renderer ----------
function inline(s: string): string {
  return s
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/`([^`]+)`/g, '<code class="rounded bg-zinc-800 px-1 py-px font-mono text-[12px] text-sky-300">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-zinc-100">$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em class="italic text-zinc-300">$1</em>')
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
            return <h4 key={i} className="pt-1 text-[12px] font-bold uppercase tracking-wider text-cyan-300/90" dangerouslySetInnerHTML={{ __html: inline(b.content[0]) }} />
          case 'code':
            return (
              <pre key={i} className="overflow-x-auto rounded-md border border-[#20304E] bg-black/70 p-3 font-mono text-[11.5px] leading-relaxed text-[#a5c8ff]">
{b.content.join('\n')}
              </pre>
            )
          case 'table':
            return (
              <div key={i} className="overflow-x-auto rounded-md border border-zinc-800">
                <table className="w-full text-left text-[12px]">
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
                  <li key={j} className="flex gap-2 text-[13px] leading-relaxed text-zinc-300">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-cyan-400/70" />
                    <span dangerouslySetInnerHTML={{ __html: inline(li) }} />
                  </li>
                ))}
              </ul>
            )
          default:
            return <p key={i} className="text-[13px] leading-7 text-zinc-300" dangerouslySetInnerHTML={{ __html: inline(b.content.join(' ')) }} />
        }
      })}
    </div>
  )
}

// ---------- circular progress ring ----------
function Ring({ value, size = 72, stroke = 6.5, label }: { value: number; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-zinc-800" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          className="stroke-cyan-400 transition-all duration-700"
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-[13px] font-bold tabular-nums text-zinc-100">{Math.round(pct)}%</span>
        {label ? <span className="text-[7.5px] font-bold uppercase tracking-[0.14em] text-zinc-500">{label}</span> : null}
      </div>
    </div>
  )
}

// ---------- learning-path helpers (client-side status mirror of server rule) ----------
const KC_PASS = Math.ceil(LESSON_KC_QUESTIONS * QUIZ_PASS_PCT)   // 4 of 5 correct
const REWIND_PASS = Math.ceil(REWIND_QUESTIONS * QUIZ_PASS_PCT)  // 4 of 5 correct

export interface PathStatus {
  complete: boolean
  lessonsOk: boolean
  kcsOk: boolean
  rewindsOk: boolean
  kcsPassed: number
  rewindsPassed: number
}

export function pathStatus(track: AcademyTrack, extras: TrackExtras | undefined, done: string[], scores: Record<string, number>): PathStatus {
  const kcsPassed = track.lessons.filter((l) => (scores[lessonKcKey(l.id)] ?? 0) >= KC_PASS).length
  const rewindsPassed = extras ? extras.modules.filter((m) => (scores[rewindKey(m.id)] ?? 0) >= REWIND_PASS).length : 0
  const lessonsOk = track.lessons.every((l) => done.includes(l.id))
  const kcsOk = kcsPassed === track.lessons.length
  const rewindsOk = extras ? rewindsPassed === extras.modules.length : true
  return { complete: lessonsOk && kcsOk && rewindsOk, lessonsOk, kcsOk, rewindsOk, kcsPassed, rewindsPassed }
}

/** module (and position) a lesson belongs to */
function moduleOfLesson(extras: TrackExtras | undefined, lessonId: string): { mod: AcademyModule; idx: number } | null {
  if (!extras) return null
  for (let idx = 0; idx < extras.modules.length; idx++) {
    if (extras.modules[idx].lessonIds.includes(lessonId)) return { mod: extras.modules[idx], idx }
  }
  return null
}

// ---------- server-graded quiz (knowledge check + rewind quiz) ----------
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

function KnowledgeCheck({ kind, id }: { kind: 'lesson' | 'rewind'; id: string }) {
  const { progress, refresh } = useSoc()
  const [questions, setQuestions] = useState<QuizQuestionView[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [result, setResult] = useState<QuizPostResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [showHint, setShowHint] = useState<Record<number, boolean>>({})
  const [retaking, setRetaking] = useState(false)

  const key = kind === 'rewind' ? rewindKey(id) : lessonKcKey(id)
  const best = progress?.quizScores?.[key]
  const total = questions?.length ?? 0
  const passMarkQ = Math.ceil(total * QUIZ_PASS_PCT)
  const bestPassed = best != null && total > 0 && best >= passMarkQ
  const allAnswered = questions != null && questions.every((_, i) => answers[i] != null)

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

  const title = kind === 'rewind' ? 'Topic Rewind Quiz' : 'Knowledge Check'
  const accent = kind === 'rewind' ? 'text-teal-300' : 'text-amber-300'
  const icon = kind === 'rewind' ? <Route className={cn('h-4 w-4', accent)} /> : <HelpCircle className={cn('h-4 w-4', accent)} />

  return (
    <div className={cn('rounded-xl border p-4', kind === 'rewind' ? 'border-teal-500/25 bg-teal-500/5' : 'border-zinc-800 bg-zinc-900/60')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {icon}
          <span className={cn('text-xs font-bold', accent)}>{title}</span>
          <span className="hidden text-[10px] text-zinc-600 sm:inline">{kind === 'rewind' ? 'mixed across the module — pass to close it out' : 'answer all, learn from the explanations'}</span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px]">
          {bestPassed ? (
            <span className="flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-px font-bold text-emerald-400"><CheckCircle2 className="h-3 w-3" /> passed · best {best}/{total}</span>
          ) : best != null ? (
            <span className="rounded bg-amber-500/15 px-1.5 py-px font-bold text-amber-400">best {best}/{total} — retry to pass</span>
          ) : (
            <span className="rounded bg-zinc-800 px-1.5 py-px text-zinc-500">not attempted</span>
          )}
        </div>
      </div>

      {/* loading / error states */}
      {!questions && !loadError ? (
        <p className="mt-3 text-[11px] text-zinc-600">Loading questions…</p>
      ) : null}
      {loadError ? (
        <p className="mt-3 text-[11px] text-red-400">Could not load this quiz — check your connection and reopen the lesson.</p>
      ) : null}

      {/* retake entry when already passed */}
      {questions && bestPassed && !result && !retaking ? (
        <div className="mt-3 flex items-center justify-between rounded-md border border-emerald-500/25 bg-emerald-500/5 px-3 py-2">
          <span className="text-[11px] text-emerald-300">You already nailed this one. New questions are not needed — but you can re-run it anytime.</span>
          <Button size="sm" variant="outline" className="h-7 shrink-0 border-zinc-700 bg-zinc-900 px-2 text-[10.5px] hover:text-zinc-100" onClick={() => setRetaking(true)}>
            <RefreshCw className="mr-1 h-3 w-3" /> Retake
          </Button>
        </div>
      ) : null}

      {/* questions */}
      {questions && (!bestPassed || retaking || result) ? (
        <div className="mt-3 space-y-3">
          {questions.map((q, qi) => {
            const res = result?.results[qi]
            return (
              <div key={qi} className="rounded-md border border-zinc-800 bg-zinc-950/50 p-3">
                <div className="text-[12.5px] font-semibold leading-snug text-zinc-200">
                  <span className="mr-1.5 font-mono text-[10px] text-zinc-500">Q{qi + 1}.</span>{q.q}
                </div>
                <div className="mt-2 space-y-1">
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
                          'flex w-full items-start gap-2 rounded border px-2 py-1.5 text-left text-[12px] leading-snug transition-colors',
                          result
                            ? isAnswer ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                              : isWrongPick ? 'border-red-500/40 bg-red-500/10 text-red-300'
                              : 'border-zinc-800 text-zinc-500'
                            : chosen ? 'border-amber-500/50 bg-amber-500/10 text-amber-200'
                              : 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
                        )}
                      >
                        <span className={cn('font-mono text-[10px] font-bold', chosen && !result ? 'text-amber-400' : 'opacity-70')}>{String.fromCharCode(65 + oi)}</span>
                        <span className="flex-1">{o}</span>
                      </button>
                    )
                  })}
                </div>
                {!result && q.hint ? (
                  <div className="mt-1.5">
                    {showHint[qi] ? (
                      <p className="flex items-start gap-1.5 rounded border border-amber-500/20 bg-amber-500/5 px-2 py-1 text-[11px] text-amber-300/90">
                        <Lightbulb className="mt-0.5 h-3 w-3 shrink-0" /> {q.hint}
                      </p>
                    ) : (
                      <button className="text-[10px] font-semibold text-zinc-500 hover:text-amber-300" onClick={() => setShowHint((h) => ({ ...h, [qi]: true }))}>
                        + show hint
                      </button>
                    )}
                  </div>
                ) : null}
                {res ? (
                  <p className="mt-2 rounded border border-zinc-800/70 bg-zinc-900/60 p-2 text-[11.5px] leading-relaxed text-zinc-400">
                    <span className={cn('font-semibold', res.correct ? 'text-emerald-400' : 'text-red-400')}>{res.correct ? 'Correct — ' : 'Why: '}</span>
                    {res.explain}
                  </p>
                ) : null}
              </div>
            )
          })}

          {/* footer */}
          {result ? (
            <div className={cn('flex flex-wrap items-center justify-between gap-2 rounded-md border p-2.5',
              result.passed ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-amber-500/30 bg-amber-500/5')}>
              <span className={cn('text-[11px] font-bold', result.passed ? 'text-emerald-300' : 'text-amber-300')}>
                {result.score}/{result.total} {result.passed ? '— passed ✓' : `— pass needs ${result.passMark}/${result.total}`}
                {result.xpDelta > 0 ? <span className="ml-1 font-normal text-zinc-400">+{result.xpDelta} XP</span> : null}
              </span>
              <Button size="sm" variant="outline" className="h-7 border-zinc-700 bg-zinc-900 px-2 text-[10.5px] hover:text-zinc-100"
                onClick={() => { setAnswers({}); setResult(null); setShowHint({}) }}>
                <RotateCcw className="mr-1 h-3 w-3" /> {result.passed ? 'Run it again' : 'Retry — best score is kept'}
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-zinc-600">{allAnswered ? 'ready to submit — graded on the server' : 'answer every question to submit'}</span>
              <Button size="sm" disabled={!allAnswered || busy} className="h-8 bg-cyan-500 px-3 text-[11px] font-bold text-zinc-950 hover:bg-cyan-400" onClick={() => void submit()}>
                Submit answers
              </Button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}

// ---------- hands-on SOC lab card (Launches Training Lab with preset) ----------
function LabCard({ lab, title, tone = 'amber' }: { lab: AcademyModule['lab']; title: string; tone?: 'amber' | 'teal' | 'red' }) {
  const { setTrainingPreset, setView } = useSoc()
  const toneCls = tone === 'teal'
    ? 'border-teal-500/30 bg-teal-500/5 hover:border-teal-500/50'
    : tone === 'red'
      ? 'border-red-500/30 bg-red-500/5 hover:border-red-500/50'
      : 'border-amber-500/30 bg-amber-500/5 hover:border-amber-500/50'
  const toneText = tone === 'teal' ? 'text-teal-300' : tone === 'red' ? 'text-red-300' : 'text-amber-300'
  return (
    <div className={cn('rounded-xl border p-4 transition-colors', toneCls)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className={cn('flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider', toneText)}>
            <FlaskConical className="h-3.5 w-3.5" /> Hands-on lab — practice in the SOC
          </div>
          <p className="mt-1 text-[12px] leading-snug text-zinc-300">{title}</p>
          <p className="mt-0.5 font-mono text-[9.5px] text-zinc-600">
            {lab.level} · {modeSpec(lab.mode).name} · {lab.difficulty} · {lab.length} · {lab.categories.join(', ')}
          </p>
        </div>
        <Button size="sm" className={cn('h-8 shrink-0 text-[11px] font-bold text-black', tone === 'red' ? 'bg-red-500 hover:bg-red-400' : tone === 'teal' ? 'bg-teal-500 hover:bg-teal-400' : 'bg-amber-500 hover:bg-amber-400')}
          onClick={() => { setTrainingPreset(lab); setView('training') }}>
          <Play className="mr-1 h-3.5 w-3.5" /> Open Training Lab
        </Button>
      </div>
    </div>
  )
}

// ---------- module rewind: recap takeaways + rewind quiz + module lab ----------
function ModuleRewind({ track, mod, modIdx, count }: { track: AcademyTrack; mod: AcademyModule; modIdx: number; count: number }) {
  const lessons = mod.lessonIds.map((id) => track.lessons.find((l) => l.id === id)).filter(Boolean) as AcademyTrack['lessons']
  const takeaways = lessons.flatMap((l) => l.tips.slice(0, 1))
  return (
    <div className="rounded-xl border border-teal-500/25 bg-teal-500/[0.03] p-4">
      <div className="flex items-center gap-2">
        <Route className="h-4 w-4 text-teal-300" />
        <span className="text-xs font-bold text-teal-300">Topic Rewind — Module {modIdx + 1}/{count}: {mod.title}</span>
      </div>
      <p className="mt-1 text-[11px] text-zinc-500">Before moving on, lock in the key field lessons from this module:</p>
      <div className="mt-2 space-y-1.5">
        {takeaways.map((t, i) => (
          <p key={i} className="flex gap-2 text-[12px] leading-relaxed text-zinc-300">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-400" />
            <span>{t}</span>
          </p>
        ))}
      </div>
      <KnowledgeCheck kind="rewind" id={mod.id} />
      <LabCard lab={mod.lab} title={mod.labTitle} tone="teal" />
    </div>
  )
}

// ---------- capstone card (end of track) ----------
// Two capstone shapes exist: lab-based (SOC-101/201/301) and
// exam-based (NET-401 — the server-graded wire assessment).
function CapstoneCard({ capstone, onOpenExam }: { capstone: TrackExtras['capstone']; onOpenExam: (id: ExamId) => void }) {
  const examId = capstone.examId
  const exam = examId ? examMetaById(examId) : undefined
  return (
    <div className="rounded-xl border border-red-500/30 bg-red-500/[0.04] p-4">
      <div className="flex items-center gap-2">
        <Puzzle className="h-4 w-4 text-red-300" />
        <span className="text-xs font-bold text-red-300">Capstone Challenge</span>
        <span className="rounded bg-red-500/15 px-1.5 py-px text-[9px] font-bold uppercase text-red-300">no hand-holding</span>
      </div>
      <p className="mt-1.5 text-[12px] font-semibold text-zinc-200">{capstone.title}</p>
      <p className="mt-1 text-[12px] leading-relaxed text-zinc-400">{capstone.blurb}</p>
      {capstone.lab ? (
        <LabCard lab={capstone.lab} title="Everything from this path, under real shift conditions." tone="red" />
      ) : exam ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-red-300">
                <FileSignature className="h-3.5 w-3.5" /> Final assessment — graded on the server
              </div>
              <p className="mt-1 text-[12px] leading-snug text-zinc-300">Everything from this path, scored in one sitting.</p>
              <p className="mt-0.5 font-mono text-[9.5px] text-zinc-600">
                {exam.name} · {exam.count} questions · pass {passMarkById(exam.id)}
              </p>
            </div>
            <Button size="sm" className="h-8 shrink-0 bg-red-500 text-[11px] font-bold text-black hover:bg-red-400" onClick={() => onOpenExam(exam.id)}>
              <Play className="mr-1 h-3.5 w-3.5" /> Start the assessment
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

// ============================================================
// Lesson pedagogy blocks — objectives, worked investigation,
// common mistakes, guided practice, takeaway, kill-chain
// ============================================================

function ObjectivesPanel({ objectives }: { objectives: string[] }) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-4">
      <div className="flex items-center gap-2">
        <Target className="h-4 w-4 text-cyan-400" />
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-300">What you will be able to do</span>
      </div>
      <ul className="mt-2.5 space-y-2">
        {objectives.map((o, i) => (
          <li key={i} className="flex gap-2.5 text-[13px] leading-relaxed text-zinc-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400/80" />
            <span>{o}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function WorkedPanel({ worked }: { worked: WorkedInvestigation }) {
  return (
    <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.03] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Search className="h-4 w-4 text-cyan-300" />
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-cyan-300">Worked investigation</span>
        <span className="text-[10px] text-zinc-600">watch the reasoning, then repeat it on shift</span>
      </div>

      {/* the situation */}
      <div className="mt-3 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
        <div className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-zinc-500">The situation handed to you</div>
        <p className="mt-1 text-[13px] leading-relaxed text-zinc-300">{worked.scenario}</p>
      </div>

      {/* reasoning timeline */}
      <ol className="relative ml-3 mt-3 space-y-3 border-l border-zinc-800 pl-0">
        {worked.steps.map((st, i) => (
          <li key={i} className="relative ml-4">
            <span className="absolute -left-[25px] flex h-[18px] w-[18px] items-center justify-center rounded-full border border-cyan-500/40 bg-zinc-950 font-mono text-[9px] font-bold text-cyan-300">
              {i + 1}
            </span>
            <div className="text-[12.5px] font-bold text-zinc-200">{st.action}</div>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-zinc-400">{st.detail}</p>
          </li>
        ))}
      </ol>

      {/* verdict */}
      <div className="mt-3 rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3">
        <div className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" /> Verdict — and the evidence behind it
        </div>
        <p className="mt-1 text-[12.5px] leading-relaxed text-zinc-300">{worked.verdict}</p>
      </div>
    </div>
  )
}

function MistakesPanel({ mistakes }: { mistakes: string[] }) {
  return (
    <div className="rounded-xl border border-red-500/20 bg-red-500/[0.03] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-red-400" />
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-red-300">Common mistakes</span>
        <span className="text-[10px] text-zinc-600">traps that burn new analysts</span>
      </div>
      <ul className="mt-2.5 space-y-2">
        {mistakes.map((m, i) => (
          <li key={i} className="flex gap-2.5 text-[12.5px] leading-relaxed text-zinc-300">
            <span className="mt-0.5 font-mono text-[10px] font-bold text-red-400/70">✕</span>
            <span>{m}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function PracticePanel({ practice }: { practice: LessonPractice }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="rounded-xl border border-teal-500/25 bg-teal-500/[0.03] p-4">
        <div className="flex items-center gap-2">
          <PenLine className="h-4 w-4 text-teal-300" />
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-300">Guided practice</span>
        </div>
        <p className="mt-0.5 text-[10px] text-zinc-600">use the worked investigation above as scaffolding</p>
        <p className="mt-2 text-[12.5px] leading-relaxed text-zinc-300">{practice.guided}</p>
      </div>
      <div className="rounded-xl border border-violet-500/25 bg-violet-500/[0.03] p-4">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-violet-300" />
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-violet-300">Your challenge</span>
        </div>
        <p className="mt-0.5 text-[10px] text-zinc-600">solo rep — the knowledge check confirms the answer</p>
        <p className="mt-2 text-[12.5px] leading-relaxed text-zinc-300">{practice.challenge}</p>
      </div>
    </div>
  )
}

function TakeawayBlock({ takeaway }: { takeaway: string }) {
  return (
    <div className="rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-500/[0.08] via-amber-500/[0.03] to-transparent p-4">
      <div className="flex items-center gap-2">
        <Zap className="h-4 w-4 text-cyan-400" />
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-300">Key takeaway — how you will use this on shift</span>
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-zinc-200">{takeaway}</p>
    </div>
  )
}

// ============================================================
// Academy 5.0 lesson-workspace panels — the enrichment overlay
// rendered as structured learning sections: practical intro +
// prerequisites, in-lesson navigation, normal-vs-suspicious
// baseline, evidence artifacts, interview preparation,
// references and the summary/next-lesson close.
// ============================================================

/** Why this lesson exists — the on-shift problem it solves. */
function LessonIntro({ intro, prereqs, track, onJump }: {
  intro: string
  prereqs?: string[]
  track: AcademyTrack
  onJump: (lessonIdx: number) => void
}) {
  // prereq chips: clickable when the string is a lesson id in this course
  const chips = (prereqs ?? []).map((p) => {
    const idx = track.lessons.findIndex((l) => l.id === p)
    return { label: idx >= 0 ? track.lessons[idx].title : p, idx }
  })
  return (
    <div id="ls-intro" className="scroll-mt-24 rounded-xl border border-zinc-800 bg-zinc-900/30 p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Compass className="h-4 w-4 text-cyan-400" />
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-300">Why this lesson exists</span>
      </div>
      <p className="mt-2 text-[13.5px] leading-relaxed text-zinc-300">{intro}</p>
      {chips.length ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-zinc-600">Builds on</span>
          {chips.map((c, i) =>
            c.idx >= 0 ? (
              <button
                key={i}
                onClick={() => onJump(c.idx)}
                className="rounded-full border border-cyan-500/30 bg-cyan-500/5 px-2 py-0.5 text-[10.5px] text-cyan-300 transition-colors hover:border-cyan-400 hover:text-cyan-200"
                title="jump to this lesson"
              >
                {c.label}
              </button>
            ) : (
              <span key={i} className="rounded-full border border-zinc-700 bg-zinc-800/60 px-2 py-0.5 text-[10.5px] text-zinc-400">{c.label}</span>
            ),
          )}
        </div>
      ) : null}
    </div>
  )
}

/** In-lesson section navigation — jump chips under the lesson header. */
function SectionNav({ items }: { items: Array<{ id: string; label: string }> }) {
  if (items.length < 2) return null
  return (
    <nav aria-label="Lesson sections" className="flex flex-wrap gap-1.5 border-b border-zinc-800 bg-zinc-950/30 px-4 py-2.5 sm:px-5">
      {items.map((it, i) => (
        <a
          key={it.id}
          href={`#${it.id}`}
          className="rounded-md px-2 py-1 text-[10.5px] font-semibold text-zinc-500 transition-colors hover:bg-zinc-800/60 hover:text-cyan-300"
        >
          <span className="mr-1 font-mono text-[9px] text-zinc-600">{String(i + 1).padStart(2, '0')}</span>{it.label}
        </a>
      ))}
    </nav>
  )
}

/** Normal versus suspicious — the baseline before any verdict. */
function BaselinePanel({ baseline }: { baseline: BaselineRow[] }) {
  return (
    <section id="ls-baseline" className="scroll-mt-24">
      <h3 className="flex items-baseline gap-2.5">
        <Scale className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
        <span className="text-[15px] font-bold text-zinc-100">Normal versus suspicious — build the baseline first</span>
      </h3>
      <p className="mt-1 text-[12px] leading-relaxed text-zinc-500">
        No single row below is evidence of compromise on its own. The analyst&apos;s job is to know what the left column
        looks like in this environment, then demand the corroborating evidence named in the last column before moving
        an activity toward the right column.
      </p>
      {/* table on md+, stacked cards below */}
      <div className="mt-3 hidden overflow-hidden rounded-xl border border-zinc-800 md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-zinc-900/70 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500">
              <th className="w-[18%] px-3 py-2">Activity</th>
              <th className="w-[27%] px-3 py-2 text-emerald-500/90">Normal looks like</th>
              <th className="w-[27%] px-3 py-2 text-amber-500/90">Suspicious looks like</th>
              <th className="w-[28%] px-3 py-2 text-cyan-500/90">What settles it</th>
            </tr>
          </thead>
          <tbody>
            {baseline.map((b, i) => (
              <tr key={i} className="border-t border-zinc-800/70 align-top text-[12px] leading-relaxed">
                <td className="px-3 py-2.5 font-semibold text-zinc-300">{b.context}</td>
                <td className="px-3 py-2.5 text-zinc-400">{b.normal}</td>
                <td className="px-3 py-2.5 text-zinc-400">{b.suspicious}</td>
                <td className="px-3 py-2.5 text-zinc-500">{b.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 space-y-2 md:hidden">
        {baseline.map((b, i) => (
          <div key={i} className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-3">
            <div className="text-[12px] font-bold text-zinc-200">{b.context}</div>
            <dl className="mt-1.5 space-y-1.5 text-[11.5px] leading-relaxed">
              <div className="flex gap-2"><dt className="w-[74px] shrink-0 font-bold uppercase tracking-wide text-emerald-500/90">Normal</dt><dd className="text-zinc-400">{b.normal}</dd></div>
              <div className="flex gap-2"><dt className="w-[74px] shrink-0 font-bold uppercase tracking-wide text-amber-500/90">Suspicious</dt><dd className="text-zinc-400">{b.suspicious}</dd></div>
              <div className="flex gap-2"><dt className="w-[74px] shrink-0 font-bold uppercase tracking-wide text-cyan-500/90">Settles it</dt><dd className="text-zinc-500">{b.note}</dd></div>
            </dl>
          </div>
        ))}
      </div>
    </section>
  )
}

/** The artifact label shown on every evidence block — always synthetic. */
const EVIDENCE_KIND_LABEL: Record<EvidenceArtifact['kind'], string> = {
  winevent: 'Windows Event Log', sysmon: 'Sysmon', linux: 'Linux log', edr: 'EDR telemetry',
  netflow: 'NetFlow', dns: 'DNS', pcap: 'PCAP', proxy: 'Proxy log', firewall: 'Firewall log',
  email: 'Email header', entra: 'Entra ID log', cloudtrail: 'CloudTrail', m365: 'M365 audit',
  registry: 'Registry artifact', forensic: 'Forensic artifact', rule: 'Detection rule',
  query: 'Query', zeek: 'Zeek log', dhcp: 'DHCP', other: 'Artifact',
}

/** Realistic evidence artifacts with field-by-field reading. */
function EvidencePanel({ evidence }: { evidence: EvidenceArtifact[] }) {
  return (
    <section id="ls-evidence" className="scroll-mt-24">
      <h3 className="flex items-baseline gap-2.5">
        <FileCode className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
        <span className="text-[15px] font-bold text-zinc-100">The evidence you will actually see</span>
      </h3>
      <p className="mt-1 text-[12px] leading-relaxed text-zinc-500">
        Every artifact below is <span className="font-semibold text-amber-300">synthetic training data</span> written
        for this lesson — realistic in structure and field semantics, but not a real capture. Learn to read the fields,
        then learn what the record can and cannot prove on its own.
      </p>
      <div className="mt-3 space-y-3">
        {evidence.map((ev, i) => (
          <article key={i} className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/30">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/50 px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-zinc-200">{ev.label}</div>
                <div className="mt-0.5 text-[10.5px] text-zinc-500">{ev.source}</div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="rounded border border-zinc-700 bg-zinc-800/70 px-1.5 py-px font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                  {EVIDENCE_KIND_LABEL[ev.kind]}
                </span>
                <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-px font-mono text-[9px] font-bold uppercase tracking-wider text-amber-300">
                  synthetic
                </span>
              </div>
            </header>
            <pre className="overflow-x-auto px-3.5 py-3 font-mono text-[11px] leading-relaxed text-zinc-300">{ev.content}</pre>
            {ev.fields?.length ? (
              <div className="border-t border-zinc-800/70 px-3.5 py-3">
                <div className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-zinc-500">Reading the fields</div>
                <dl className="mt-1.5 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                  {ev.fields.map((f, j) => (
                    <div key={j} className="flex gap-2 text-[11.5px] leading-relaxed">
                      <dt className="shrink-0 font-mono font-bold text-cyan-300/90">{f.name}</dt>
                      <dd className="text-zinc-400">{f.meaning}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
            <div className="grid gap-px border-t border-zinc-800/70 bg-zinc-800/60 sm:grid-cols-2">
              <div className="bg-zinc-900/40 px-3.5 py-2.5">
                <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-emerald-400/90">Supports (when correlated)</div>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-zinc-400">{ev.proves}</p>
              </div>
              <div className="bg-zinc-900/40 px-3.5 py-2.5">
                <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-red-400/90">Does not prove alone</div>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-zinc-400">{ev.doesNotProve}</p>
              </div>
            </div>
            {ev.correlateWith?.length ? (
              <footer className="flex flex-wrap items-center gap-1.5 border-t border-zinc-800/70 px-3.5 py-2">
                <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-600"><Link2 className="h-3 w-3" /> correlate with</span>
                {ev.correlateWith.map((c, j) => (
                  <span key={j} className="rounded-full border border-zinc-700 bg-zinc-800/50 px-2 py-0.5 text-[10px] text-zinc-400">{c}</span>
                ))}
              </footer>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  )
}

/** Interview preparation at the lesson's level. */
function InterviewPanel({ interview, tier }: { interview: string[]; tier: string }) {
  return (
    <section id="ls-interview" className="scroll-mt-24 rounded-xl border border-violet-500/20 bg-violet-500/[0.03] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <MessagesSquare className="h-4 w-4 text-violet-300" />
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-violet-300">Interview preparation</span>
        <span className="text-[10px] text-zinc-600">realistic {tier}-level questions — answer out loud, with evidence</span>
      </div>
      <ol className="mt-2.5 space-y-2.5">
        {interview.map((q, i) => (
          <li key={i} className="flex gap-2.5 text-[12.5px] leading-relaxed text-zinc-300">
            <span className="mt-px flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-violet-500/40 bg-zinc-950 font-mono text-[9px] font-bold text-violet-300">{i + 1}</span>
            <span>{q}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2.5 text-[11px] leading-relaxed text-zinc-600">
        Strong answers name the evidence, state what it cannot prove, and finish with the next action — practice that
        shape rather than memorizing sentences.
      </p>
    </section>
  )
}

/** Authoritative references for further study. */
function ReferencesPanel({ refs }: { refs: LessonRef[] }) {
  return (
    <section id="ls-refs" className="scroll-mt-24 rounded-xl border border-zinc-800 bg-zinc-950/30 p-4">
      <div className="flex items-center gap-2">
        <BookMarked className="h-4 w-4 text-cyan-400" />
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-300">References — verify it at the source</span>
      </div>
      <ul className="mt-2.5 space-y-2">
        {refs.map((r, i) => (
          <li key={i} className="flex gap-2.5 text-[12px] leading-relaxed">
            <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-600" />
            <div>
              <span className="font-semibold text-zinc-300">{r.label}</span>
              {r.note ? <span className="text-zinc-500"> — {r.note}</span> : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Structured summary + explicit next-lesson connection. */
function SummaryPanel({ summary, nextLesson, done }: { summary: LessonSummary; nextLesson?: { title: string; onJump: () => void }; done: boolean }) {
  return (
    <section id="ls-summary" className="scroll-mt-24 rounded-xl border border-cyan-500/25 bg-gradient-to-r from-cyan-500/[0.06] via-cyan-500/[0.02] to-transparent p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-cyan-300" />
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-cyan-300">Lesson summary — what you can now do</span>
        </div>
        {done ? (
          <span className="flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-px text-[9.5px] font-bold text-emerald-400"><CheckCircle2 className="h-3 w-3" /> completed</span>
        ) : null}
      </div>
      <ul className="mt-2.5 space-y-1.5">
        {summary.keyPoints.map((k, i) => (
          <li key={i} className="flex gap-2.5 text-[12.5px] leading-relaxed text-zinc-300">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400/70" />
            <span>{k}</span>
          </li>
        ))}
      </ul>
      {nextLesson ? (
        <button
          onClick={nextLesson.onJump}
          className="group mt-3 flex w-full items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/50 px-3.5 py-2.5 text-left transition-colors hover:border-cyan-500/40"
        >
          <div className="min-w-0">
            <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-600">Where this goes next</div>
            <div className="mt-0.5 text-[12.5px] font-bold text-zinc-200">{nextLesson.title}</div>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-zinc-500">{summary.next}</p>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-cyan-400 transition-transform group-hover:translate-x-0.5" />
        </button>
      ) : (
        <p className="mt-3 border-t border-zinc-800/70 pt-2.5 text-[11.5px] leading-relaxed text-zinc-500">{summary.next}</p>
      )}
    </section>
  )
}

function KillChainChips({ stages }: { stages: KillChainStage[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-600">
        <Milestone className="h-3 w-3" /> kill-chain evidence
      </span>
      {stages.map((s) => (
        <span key={s} className="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[9.5px] text-zinc-400">{s}</span>
      ))}
    </div>
  )
}

// ============================================================
// Course navigator — sticky curriculum sidebar (desktop) and
// collapsible panel (mobile). Modules → lessons with live
// status, plus rewind status and the certification jump.
// ============================================================
function CourseNavigator({ track, extras, lessonIdx, done, scores, onJump, onOpenExam }: {
  track: AcademyTrack
  extras: TrackExtras | undefined
  lessonIdx: number
  done: string[]
  scores: Record<string, number>
  onJump: (i: number) => void
  onOpenExam: (id: ExamId) => void
}) {
  const exam = track.examId ? examMetaById(track.examId) : undefined
  const lessonsDone = track.lessons.filter((l) => done.includes(l.id)).length
  const kcsDone = track.lessons.filter((l) => (scores[lessonKcKey(l.id)] ?? 0) >= KC_PASS).length
  const rewindsDone = extras ? extras.modules.filter((m) => (scores[rewindKey(m.id)] ?? 0) >= REWIND_PASS).length : 0

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
      {/* identity + progress */}
      <div className="border-b border-zinc-800 bg-gradient-to-br from-cyan-500/[0.07] to-transparent p-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded border border-zinc-700 bg-zinc-800/80 px-1.5 py-px font-mono text-[10px] font-bold text-cyan-300">{track.code}</span>
              <Badge variant="outline" className={cn('border text-[8.5px] uppercase', TIER_STYLES[track.tier])}>{track.tier}</Badge>
            </div>
            <h3 className="mt-1.5 text-[13px] font-bold leading-snug text-zinc-100">{track.name}</h3>
          </div>
          <Ring value={(lessonsDone / track.lessons.length) * 100} size={62} stroke={6} label="read" />
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
          {[
            { v: `${lessonsDone}/${track.lessons.length}`, l: 'lessons' },
            { v: `${kcsDone}/${track.lessons.length}`, l: 'checks' },
            { v: `${rewindsDone}/${extras?.modules.length ?? 0}`, l: 'rewinds' },
          ].map((s) => (
            <div key={s.l} className="rounded-md border border-zinc-800 bg-zinc-900/60 px-1 py-1.5 text-center">
              <div className="font-mono text-[11px] font-bold tabular-nums text-zinc-200">{s.v}</div>
              <div className="text-[8px] font-bold uppercase tracking-wider text-zinc-600">{s.l}</div>
            </div>
          ))}
        </div>
      </div>

      {/* curriculum map */}
      <div className="max-h-[42vh] space-y-1 overflow-y-auto p-2 lg:max-h-[40vh]">
        {(extras?.modules ?? []).map((mod, mi) => {
          const modLessonsDone = mod.lessonIds.filter((id) => done.includes(id)).length
          const modKcOk = mod.lessonIds.every((id) => (scores[lessonKcKey(id)] ?? 0) >= KC_PASS)
          const modRewindOk = (scores[rewindKey(mod.id)] ?? 0) >= REWIND_PASS
          return (
            <div key={mod.id} className="rounded-lg bg-zinc-900/60 p-1">
              <div className="flex items-center justify-between gap-2 px-1.5 pb-1 pt-0.5">
                <span className="flex min-w-0 items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-wider text-zinc-500">
                  <Route className="h-3 w-3 shrink-0 text-zinc-600" />
                  <span className="truncate">M{mi + 1} — {mod.title}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-[8.5px] text-zinc-600">
                  {modLessonsDone}/{mod.lessonIds.length}
                  {modKcOk ? <CheckCircle2 className="h-2.5 w-2.5 text-cyan-400" /> : null}
                  {modRewindOk ? <CheckCircle2 className="h-2.5 w-2.5 text-teal-400" /> : null}
                </span>
              </div>
              {mod.lessonIds.map((id) => {
                const i = track.lessons.findIndex((l) => l.id === id)
                if (i < 0) return null
                const isDone = done.includes(id)
                const isCurrent = lessonIdx === i
                return (
                  <button
                    key={id}
                    onClick={() => onJump(i)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors',
                      isCurrent ? 'bg-cyan-500/15 ring-1 ring-inset ring-cyan-500/40' : 'hover:bg-zinc-800/60',
                    )}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : isCurrent ? (
                      <Play className="h-3.5 w-3.5 shrink-0 fill-current text-cyan-400" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 shrink-0 text-zinc-600" />
                    )}
                    <span className={cn(
                      'flex-1 truncate text-[11.5px]',
                      isCurrent ? 'font-semibold text-cyan-200' : isDone ? 'text-zinc-500' : 'text-zinc-300',
                    )}>
                      <span className="mr-1.5 font-mono text-[9px] text-zinc-600">{String(i + 1).padStart(2, '0')}</span>
                      {track.lessons[i].title}
                    </span>
                    <span className="shrink-0 font-mono text-[9px] text-zinc-600">{track.lessons[i].mins}m</span>
                  </button>
                )
              })}
            </div>
          )
        })}

        {/* capstone jump */}
        {extras ? (
          <button
            onClick={() => onJump(track.lessons.length - 1)}
            className={cn(
              'flex w-full items-center gap-2 rounded-md px-2 py-2 text-left transition-colors',
              lessonIdx === track.lessons.length - 1 ? 'bg-red-500/10 ring-1 ring-inset ring-red-500/30' : 'hover:bg-zinc-800/60',
            )}
          >
            <Puzzle className="h-3.5 w-3.5 shrink-0 text-red-400" />
            <span className="flex-1 truncate text-[11.5px] font-semibold text-zinc-300">Capstone Challenge</span>
            <span className="shrink-0 rounded bg-red-500/15 px-1 py-px text-[8px] font-bold uppercase text-red-300">final</span>
          </button>
        ) : null}
      </div>

      {/* certification card */}
      {exam ? (
        <button
          onClick={() => onOpenExam(exam.id)}
          className="group flex w-full items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-950/40 p-3 text-left transition-colors hover:bg-zinc-900"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-zinc-500">
              <Medal className="h-3 w-3 text-cyan-400" /> certification
            </div>
            <div className="truncate text-[11.5px] font-bold text-zinc-200 group-hover:text-cyan-200">{exam.name}</div>
            <div className="text-[9.5px] text-zinc-600">
              {exam.count} questions · pass {passMarkById(exam.id)}
              {scores[examKeyById(exam.id)] != null ? ` · best ${scores[examKeyById(exam.id)]}/${exam.count}` : ''}
            </div>
          </div>
          {isExamPassedById(exam.id, scores[examKeyById(exam.id)]) ? (
            <span className="flex shrink-0 items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-1 text-[9px] font-bold uppercase text-emerald-300">
              <Award className="h-3 w-3" /> certified
            </span>
          ) : (
            <span className="flex shrink-0 items-center gap-1 rounded bg-amber-500/15 px-1.5 py-1 text-[9px] font-bold uppercase text-amber-300">
              <FileSignature className="h-3 w-3" /> take exam
            </span>
          )}
        </button>
      ) : null}
    </div>
  )
}

// ============================================================
// TrackReader — the redesigned course page:
// navigator sidebar + lesson reader with full pedagogy.
// ============================================================
function TrackReader({ track, onBack, onOpenExam, initialLessonId, backLabel }: {
  track: AcademyTrack
  onBack: () => void
  onOpenExam: (id: ExamId) => void
  initialLessonId?: string
  backLabel?: string
}) {
  const { act, progress } = useSoc()
  const extras = trackExtras(track.code)
  const [lessonIdx, setLessonIdx] = useState(() => {
    const i = initialLessonId ? track.lessons.findIndex((l) => l.id === initialLessonId) : -1
    return i >= 0 ? i : 0
  })
  const [navOpen, setNavOpen] = useState(false)
  const lesson = track.lessons[lessonIdx]
  const done = progress?.lessonsDone ?? []
  const scores = progress?.quizScores ?? {}
  const status = pathStatus(track, extras, done, scores)

  const modInfo = moduleOfLesson(extras, lesson.id)
  const isModuleEnd = !!modInfo && modInfo.mod.lessonIds[modInfo.mod.lessonIds.length - 1] === lesson.id
  const isTrackEnd = lessonIdx === track.lessons.length - 1
  const exam = track.examId ? examMetaById(track.examId) : undefined
  const certified = exam ? isExamPassedById(exam.id, scores[examKeyById(exam.id)]) : false
  const prevLesson = lessonIdx > 0 ? track.lessons[lessonIdx - 1] : undefined
  const nextLesson = lessonIdx < track.lessons.length - 1 ? track.lessons[lessonIdx + 1] : undefined

  const jump = (i: number) => {
    setLessonIdx(i)
    setNavOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Academy 5.0 — in-lesson section navigation (only the sections this lesson has)
  const sectionNavItems = [
    lesson.intro ? { id: 'ls-intro', label: 'Intro' } : null,
    { id: 'ls-objectives', label: 'Objectives' },
    lesson.sections.length ? { id: 'ls-concepts', label: 'Concepts' } : null,
    lesson.baseline?.length ? { id: 'ls-baseline', label: 'Normal vs suspicious' } : null,
    lesson.evidence?.length ? { id: 'ls-evidence', label: 'Evidence' } : null,
    lesson.worked ? { id: 'ls-worked', label: 'Worked investigation' } : null,
    lesson.mistakes?.length ? { id: 'ls-mistakes', label: 'Mistakes' } : null,
    lesson.practice ? { id: 'ls-practice', label: 'Practice' } : null,
    lesson.interview?.length ? { id: 'ls-interview', label: 'Interview' } : null,
    lesson.summary ? { id: 'ls-summary', label: 'Summary' } : null,
    { id: 'ls-kc', label: 'Knowledge check' },
  ].filter((x): x is { id: string; label: string } => !!x)

  const navigator = (
    <CourseNavigator
      track={track} extras={extras} lessonIdx={lessonIdx} done={done} scores={scores}
      onJump={jump} onOpenExam={onOpenExam}
    />
  )

  return (
    <div>
      {/* top bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
          <ChevronLeft className="mr-1 h-3.5 w-3.5" /> {backLabel ?? 'All courses'}
        </Button>
        <div className="flex items-center gap-2 text-[10px]">
          {status.complete ? (
            <span className="flex items-center gap-1 rounded bg-teal-500/15 px-1.5 py-px font-bold text-teal-400"><Route className="h-3 w-3" /> PATH COMPLETE</span>
          ) : null}
          {certified ? (
            <span className="flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-px font-bold text-emerald-400"><Award className="h-3 w-3" /> CERTIFIED</span>
          ) : null}
          <a
            href={`/courses/${COURSE_BOOK.file}`}
            download={COURSE_BOOK.file}
            className="flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-2 py-1 font-semibold text-zinc-400 transition-colors hover:border-cyan-500/40 hover:text-cyan-300"
          >
            <Download className="h-3 w-3" /> Course book PDF
          </a>
        </div>
      </div>

      <div className="mt-3 grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* desktop navigator */}
        <aside className="hidden lg:sticky lg:top-4 lg:block">
          <div className="max-h-[calc(100vh-2rem)] overflow-y-auto pr-1">{navigator}</div>
        </aside>

        {/* content column */}
        <div className="min-w-0">
          {/* mobile navigator toggle */}
          <div className="lg:hidden">
            <button
              onClick={() => setNavOpen((o) => !o)}
              className="flex w-full items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-2.5"
            >
              <span className="flex items-center gap-2 text-[11.5px] font-bold text-zinc-200">
                <Compass className="h-4 w-4 text-cyan-400" /> Course navigator
                <span className="font-mono text-[10px] font-normal text-zinc-500">
                  {track.lessons.filter((l) => done.includes(l.id)).length}/{track.lessons.length}
                </span>
              </span>
              <ChevronDown className={cn('h-4 w-4 text-zinc-500 transition-transform', navOpen && 'rotate-180')} />
            </button>
            {navOpen ? <div className="mt-2">{navigator}</div> : null}
          </div>

          {/* lesson header */}
          <div className="mt-3 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40 lg:mt-0">
            <div className="border-b border-zinc-800 bg-gradient-to-r from-zinc-900/90 via-zinc-900/50 to-transparent p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-500">
                <span className="font-mono font-bold text-cyan-300/90">{track.code}</span>
                <ChevronRight className="h-3 w-3 text-zinc-600" />
                {modInfo ? (
                  <>
                    <span>Module {modInfo.idx + 1}/{extras!.modules.length} — {modInfo.mod.title}</span>
                    <ChevronRight className="h-3 w-3 text-zinc-600" />
                  </>
                ) : null}
                <span>Lesson {lessonIdx + 1} of {track.lessons.length}</span>
              </div>
              <h1 className="mt-1.5 text-lg font-bold leading-snug text-zinc-100 sm:text-xl">{lesson.title}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-zinc-500">
                <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {lesson.mins} min read</span>
                <span className="flex items-center gap-1"><ListChecks className="h-3 w-3" /> {LESSON_KC_QUESTIONS}-question knowledge check below</span>
                {done.includes(lesson.id) ? (
                  <span className="flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-px font-bold text-emerald-400"><CheckCircle2 className="h-3 w-3" /> completed</span>
                ) : null}
              </div>
            </div>

            {/* Academy 5.0 — in-lesson navigation */}
            <SectionNav items={sectionNavItems} />

            <div className="space-y-5 p-4 sm:p-6">
              {/* why this lesson exists (enrichment) */}
              {lesson.intro ? (
                <LessonIntro intro={lesson.intro} prereqs={lesson.prereqs} track={track} onJump={jump} />
              ) : null}

              {/* objectives */}
              <div id="ls-objectives" className="scroll-mt-24">
                {lesson.objectives.length ? <ObjectivesPanel objectives={lesson.objectives} /> : null}
              </div>

              {/* numbered sections — the core concepts */}
              <div id="ls-concepts" className="space-y-5 scroll-mt-24">
                {lesson.sections.map((s, si) => (
                  <section key={si} className="scroll-mt-20">
                    <h3 className="flex items-baseline gap-2.5">
                      <span className="font-mono text-[11px] font-bold text-cyan-500/80">{String(si + 1).padStart(2, '0')}</span>
                      <span className="text-[15px] font-bold text-zinc-100">{s.h}</span>
                    </h3>
                    <div className="mt-2"><Markdown text={s.md} /></div>
                  </section>
                ))}
              </div>

              {/* normal vs suspicious (enrichment) */}
              {lesson.baseline?.length ? <BaselinePanel baseline={lesson.baseline} /> : null}

              {/* evidence artifacts (enrichment) */}
              {lesson.evidence?.length ? <EvidencePanel evidence={lesson.evidence} /> : null}

              {/* pedagogy blocks */}
              <div id="ls-worked" className="scroll-mt-24">{lesson.worked ? <WorkedPanel worked={lesson.worked} /> : null}</div>
              <div id="ls-mistakes" className="scroll-mt-24">{lesson.mistakes?.length ? <MistakesPanel mistakes={lesson.mistakes} /> : null}</div>
              <div id="ls-practice" className="scroll-mt-24">{lesson.practice ? <PracticePanel practice={lesson.practice} /> : null}</div>

              {/* interview preparation (enrichment) */}
              {lesson.interview?.length ? <InterviewPanel interview={lesson.interview} tier={track.tier} /> : null}

              {/* field tips */}
              {lesson.tips.length ? (
                <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4">
                  <div className="flex items-center gap-2">
                    <Lightbulb className="h-4 w-4 text-cyan-400" />
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-300">Field tips</span>
                  </div>
                  <div className="mt-2 space-y-2">
                    {lesson.tips.map((tip, i) => (
                      <p key={i} className="flex gap-2 text-[13px] leading-relaxed text-zinc-300">
                        <span className="font-bold text-amber-300/80">›</span>
                        <span>{tip}</span>
                      </p>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* references (enrichment) */}
              {lesson.refs?.length ? <ReferencesPanel refs={lesson.refs} /> : null}

              {/* takeaway + kill chain */}
              {lesson.takeaway ? <TakeawayBlock takeaway={lesson.takeaway} /> : null}
              {lesson.killChain?.length ? <KillChainChips stages={lesson.killChain} /> : null}

              {/* structured summary + next lesson (enrichment) */}
              {lesson.summary ? (
                <SummaryPanel
                  summary={lesson.summary}
                  done={done.includes(lesson.id)}
                  nextLesson={nextLesson ? { title: nextLesson.title, onJump: () => jump(lessonIdx + 1) } : undefined}
                />
              ) : null}

              {/* server-graded knowledge check */}
              <div id="ls-kc" className="scroll-mt-24">
                <KnowledgeCheck kind="lesson" id={lesson.id} />
              </div>

              {/* module rewind at the end of every module */}
              {isModuleEnd && modInfo ? (
                <ModuleRewind track={track} mod={modInfo.mod} modIdx={modInfo.idx} count={extras!.modules.length} />
              ) : null}

              {/* capstone + certification at the end of the track */}
              {isTrackEnd && extras ? (
                <>
                  <CapstoneCard capstone={extras.capstone} onOpenExam={onOpenExam} />
                  {status.complete ? (
                    <div className="flex items-center gap-2 rounded-xl border border-teal-500/30 bg-teal-500/5 p-4 text-[12px] text-teal-300">
                      <Route className="h-4 w-4 shrink-0" />
                      {exam
                        ? `Learning path complete — every lesson read, every knowledge check and rewind quiz passed. Finish the ${exam.difficulty} certification exam to be fully certified at this tier.`
                        : 'Learning path complete — every lesson read, every knowledge check and rewind quiz passed. Specialist elective mastered.'}
                    </div>
                  ) : null}
                </>
              ) : null}

              {/* complete bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950/40 p-3.5">
                <span className="text-[11.5px] text-zinc-500">
                  {done.includes(lesson.id) ? 'This lesson is marked complete — the next one is waiting.' : 'Read it, run the knowledge check, then mark it complete.'}
                </span>
                {done.includes(lesson.id) ? (
                  <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-emerald-400"><CheckCircle2 className="h-4 w-4" /> Completed</span>
                ) : (
                  <Button size="sm" className="h-8 bg-cyan-500 text-xs font-bold text-zinc-950 hover:bg-cyan-400"
                    onClick={() => void act({ type: 'lesson-complete', lessonId: lesson.id })}>
                    Mark complete (+8 XP)
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* prev / next */}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {prevLesson ? (
              <button
                onClick={() => jump(lessonIdx - 1)}
                className="group flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/40 p-3 text-left transition-colors hover:border-zinc-600"
              >
                <ChevronLeft className="h-4 w-4 shrink-0 text-zinc-600 group-hover:text-zinc-300" />
                <div className="min-w-0">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-600">Previous</div>
                  <div className="truncate text-xs font-semibold text-zinc-300 group-hover:text-zinc-100">{prevLesson.title}</div>
                </div>
              </button>
            ) : <div className="hidden sm:block" />}

            {nextLesson ? (
              <button
                onClick={() => jump(lessonIdx + 1)}
                className="group flex items-center justify-end gap-3 rounded-xl border border-zinc-800 bg-zinc-900/40 p-3 text-right transition-colors hover:border-cyan-500/40"
              >
                <div className="min-w-0">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-600">Up next</div>
                  <div className="truncate text-xs font-semibold text-zinc-300 group-hover:text-cyan-200">{nextLesson.title}</div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-600 group-hover:text-cyan-300" />
              </button>
            ) : exam ? (
              <Button className="h-auto justify-start bg-cyan-500 p-3 text-xs font-bold text-zinc-950 hover:bg-cyan-400" onClick={() => onOpenExam(exam.id)}>
                <span className="flex items-center gap-2">
                  <FileSignature className="h-4 w-4" /> Take the {track.code} certification exam
                </span>
              </Button>
            ) : (
              <Button variant="outline" className="h-auto justify-start border-zinc-700 bg-zinc-900 p-3 text-xs hover:text-zinc-100" onClick={onBack}>
                <span className="flex items-center gap-2">
                  Path complete <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                </span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------- certification exam runner (paginated, timed, topic-scored) ----------
const PAGE_SIZE = 10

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
  questions: Array<{ q: string; options: string[]; topic: string }>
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

function ExamRunner({ examId, onBack }: { examId: ExamId; onBack: () => void }) {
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

  const key = examKeyById(examId)
  const best = progress?.quizScores?.[key]
  const passedBefore = isExamPassedById(examId, best)

  // server-authoritative delivery: fetch the STRIPPED question set
  // (answer/explain fields are removed server-side and never ship)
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
        void refresh()
        window.scrollTo({ top: 0 })
      }
    } finally { setBusy(false) }
  }

  const retake = () => {
    setAnswers({}); setPage(0); setResult(null); setConfirmOpen(false); setShowAllReview(false); setElapsed(0); setStarted(false)
  }

  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`

  // ---------- loading / error ----------
  if (!exam) {
    return (
      <div className="space-y-3">
        <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
          <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Exam Center
        </Button>
        <Panel>
          {loadError ? (
            <div className="flex flex-col items-start gap-2 p-2">
              <p className="flex items-center gap-2 text-[12px] text-red-400"><AlertTriangle className="h-4 w-4" /> Could not load this exam from the server.</p>
              <p className="text-[11px] text-zinc-600">Check your connection and retry — exam questions are served stripped of answers, so they come from the API every time.</p>
              <Button size="sm" variant="outline" className="h-7 border-zinc-700 bg-zinc-900 px-2 text-[10.5px] hover:text-zinc-100" onClick={() => setAttempt((a) => a + 1)}>
                <RefreshCw className="mr-1 h-3 w-3" /> Retry
              </Button>
            </div>
          ) : (
            <p className="flex items-center gap-2 p-2 text-[11px] text-zinc-500">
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
      <div className="space-y-3">
        <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
          <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Exam Center
        </Button>
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-zinc-100">
              <FileSignature className="h-5 w-5 text-cyan-400" /> {exam.name}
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

          {/* knowledge areas */}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Knowledge areas:</span>
            {exam.topics.map((t) => (
              <span key={t} className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-px text-[10px] text-zinc-400">{t}</span>
            ))}
          </div>

          <div className="mt-4 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 text-[11px] leading-relaxed text-zinc-500">
            <span className="font-bold text-zinc-300">How it works:</span> {total} multiple-choice questions served {PAGE_SIZE} per page, delivered and graded on the server —
            the correct answers never exist in your browser until you submit. Unanswered questions count as wrong. After submitting you get a full answer review with
            explanations and a per-topic score breakdown. Your best score is kept; only the improvement pays XP.
          </div>

          <Button size="sm" className="mt-4 h-10 w-full bg-cyan-500 text-sm font-bold text-zinc-950 hover:bg-cyan-400" onClick={() => setStarted(true)}>
            <Timer className="mr-1.5 h-4 w-4" /> Start the exam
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
    return (
      <div className="space-y-3">
        <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
          <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Exam Center
        </Button>

        <Panel>
          <div className={cn('rounded-lg border p-4 text-center',
            result.passed ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5')}>
            {result.passed ? <Award className="mx-auto h-8 w-8 text-emerald-400" /> : <Target className="mx-auto h-8 w-8 text-red-400" />}
            <div className="mt-1 text-2xl font-bold text-zinc-100">{result.score}/{result.total} — {result.passed ? 'CERTIFIED' : 'Not passed'}</div>
            <div className="mt-1 text-[11px] text-zinc-500">
              {result.passed
                ? `You passed the ${exam.name} (needed ${result.passMark}/${result.total}).${result.xpDelta > 0 ? ` +${result.xpDelta} XP earned for this attempt` : ' · best score already banked'} · time ${mmss}`
                : `You needed ${result.passMark}/${result.total} to pass. Review the missed areas below and retake when ready.`}
            </div>
          </div>

          {/* topic breakdown — computed server-side */}
          <div className="mt-4">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <ListChecks className="h-3.5 w-3.5 text-cyan-400" /> Score by knowledge area — weakest first
            </div>
            <div className="space-y-1.5">
              {result.topics.map((t) => {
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
              <Button size="sm" variant="outline" className={cn('h-7 border-zinc-700 bg-zinc-900 px-2 text-[10.5px]', !showAllReview && 'border-cyan-500/50 text-cyan-300')} onClick={() => setShowAllReview(false)}>
                Wrong only
              </Button>
              <Button size="sm" variant="outline" className={cn('h-7 border-zinc-700 bg-zinc-900 px-2 text-[10.5px]', showAllReview && 'border-cyan-500/50 text-cyan-300')} onClick={() => setShowAllReview(true)}>
                All {result.total}
              </Button>
            </div>
          </div>

          <ScrollArea className="mt-3 max-h-[calc(100vh-560px)] pr-2">
            <div className="space-y-3">
              {reviewList.map(({ q, i, res }) => {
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
                        const isAnswer = res.answerIndex === oi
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
                    <p className="mt-2 rounded border border-zinc-800/70 bg-zinc-900/50 p-2 text-[11px] leading-relaxed text-zinc-500">
                      <span className="font-semibold text-zinc-300">Why:</span> {res.explain}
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
            <span className="flex items-center gap-1"><Timer className="h-3.5 w-3.5 text-cyan-400" /> {mmss}</span>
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
              className="h-9 bg-cyan-500 px-4 text-xs font-bold text-zinc-950 hover:bg-cyan-400"
              onClick={() => (unanswered > 0 ? setConfirmOpen(true) : void submit())}
            >
              <FileSignature className="mr-1 h-3.5 w-3.5" /> Submit exam ({answered}/{total})
            </Button>
          )}
        </div>
        <p className="mt-2 text-[10px] text-zinc-600">Graded on the server — your browser never holds an answer key at any point during the exam.</p>
      </Panel>
    </div>
  )
}

// ---------- field glossary ----------
// ---------- field glossary (Academy 3.0: categories + cross-links) ----------
function Glossary() {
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold text-zinc-100">
          <BookOpen className="h-4 w-4 text-cyan-400" /> Field Glossary
          <span className="text-[10px] font-normal text-zinc-600">{FIELD_GLOSSARY.length} terms · {GLOSSARY_CATS.length} knowledge areas — the vocabulary of the SOC floor</span>
        </h2>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
          <Input
            value={q} onChange={(e) => setQ(e.target.value)} placeholder="search terms…"
            className="h-8 border-zinc-800 bg-zinc-900 pl-8 text-xs text-zinc-200 placeholder:text-zinc-600"
          />
        </div>
      </div>

      {/* category chips */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(['All', ...GLOSSARY_CATS] as string[]).map((c) => (
          <button
            key={c} onClick={() => setCat(c as 'All' | GlossaryCat)}
            className={cn('rounded-md border px-2 py-1 text-[10.5px] font-semibold transition-colors',
              cat === c ? 'border-amber-500/50 bg-amber-500/10 text-amber-300' : 'border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200')}
          >
            {c}{c === 'All' ? ` · ${FIELD_GLOSSARY.length}` : ` · ${catCounts.get(c) ?? 0}`}
          </button>
        ))}
      </div>

      {/* see-also pivots for an exact term */}
      {seeAlso.length ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/50 p-2 text-[10.5px]">
          <span className="font-bold uppercase tracking-wider text-zinc-500">See also:</span>
          {seeAlso.map((r) => (
            <button key={r} onClick={() => setQ(r)} className="rounded border border-amber-500/30 bg-amber-500/5 px-1.5 py-px font-semibold text-amber-300 hover:border-amber-500/60">{r}</button>
          ))}
        </div>
      ) : null}

      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {hits.map((g) => (
          <div key={g.term} className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/40 p-2.5">
            <div className="flex items-start justify-between gap-1.5">
              <div className="text-[11px] font-bold text-amber-300">{g.term}</div>
              <span className="shrink-0 rounded bg-zinc-800/80 px-1 py-px text-[8.5px] font-semibold uppercase tracking-wide text-zinc-500">{g.cat}</span>
            </div>
            <p className="mt-1 flex-1 text-[10.5px] leading-relaxed text-zinc-500">{g.def}</p>
            {g.related?.length ? (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {g.related.map((r) => (
                  <button key={r} onClick={() => setQ(r)} className="rounded border border-zinc-700/70 bg-zinc-800/50 px-1 py-px text-[9px] font-semibold text-zinc-400 hover:border-amber-500/40 hover:text-amber-300">↳ {r}</button>
                ))}
              </div>
            ) : null}
          </div>
        ))}
        {!hits.length ? <p className="col-span-full py-4 text-center text-xs text-zinc-600">No glossary terms match &ldquo;{q}&rdquo;{cat !== 'All' ? ` in ${cat}` : ''}.</p> : null}
      </div>
    </Panel>
  )
}

// ============================================================
// Main view — Academy 3.0: Career Paths / Courses / Exams / Glossary
// ============================================================
type AcademyTab = 'paths' | 'courses' | 'exams' | 'glossary'

// ---------- path accent styles ----------
const PATH_ACCENTS: Record<PathAccent, { text: string; chip: string; bar: string; border: string; glow: string }> = {
  cyan: { text: 'text-cyan-300', chip: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300', bar: 'bg-cyan-500', border: 'hover:border-cyan-500/40', glow: 'from-cyan-400/60 via-cyan-400/20 to-transparent' },
  teal: { text: 'text-teal-300', chip: 'border-teal-500/40 bg-teal-500/10 text-teal-300', bar: 'bg-teal-500', border: 'hover:border-teal-500/40', glow: 'from-teal-400/60 via-teal-400/20 to-transparent' },
  amber: { text: 'text-amber-300', chip: 'border-amber-500/40 bg-amber-500/10 text-amber-300', bar: 'bg-amber-500', border: 'hover:border-amber-500/40', glow: 'from-amber-400/60 via-amber-400/20 to-transparent' },
  violet: { text: 'text-violet-300', chip: 'border-violet-500/40 bg-violet-500/10 text-violet-300', bar: 'bg-violet-500', border: 'hover:border-violet-500/40', glow: 'from-violet-400/60 via-violet-400/20 to-transparent' },
  fuchsia: { text: 'text-fuchsia-300', chip: 'border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-300', bar: 'bg-fuchsia-500', border: 'hover:border-fuchsia-500/40', glow: 'from-fuchsia-400/60 via-fuchsia-400/20 to-transparent' },
  emerald: { text: 'text-emerald-300', chip: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300', bar: 'bg-emerald-500', border: 'hover:border-emerald-500/40', glow: 'from-emerald-400/60 via-emerald-400/20 to-transparent' },
}

// ---------- shared path progress (client-safe: course status + exam meta only) ----------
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
    const meta = examMetaById(id)
    const best = scores[examKeyById(id)]
    const passed = isExamPassedById(id, best)
    const need = passMarkById(id)
    const count = meta?.count ?? 0
    const pct = passed ? 100 : best != null && need > 0 ? Math.min(99, Math.round((best / need) * 100)) : 0
    const sub = best != null ? `best ${best}/${count} · pass ${need}` : `${count} questions · pass ${need} (${Math.round((meta?.passPct ?? 0.7) * 100)}%)`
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

// ---------- career paths tab ----------
function PathsTab({ done, scores, onOpenPath }: { done: string[]; scores: Record<string, number>; onOpenPath: (id: string) => void }) {
  const stats = CAREER_PATHS.map((p) => ({ p, ...pathProgress(p, done, scores) }))
  const complete = stats.filter((s) => s.complete).length
  const active = stats.filter((s) => !s.complete && s.pct > 0).length
  const certs = EXAM_CATALOG.filter((e) => isExamPassedById(e.id, scores[examKeyById(e.id)])).length
  const lessonsRead = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.filter((l) => done.includes(l.id)).length, 0)

  return (
    <>
      <div className="rounded-xl border border-cyan-500/25 bg-gradient-to-r from-cyan-500/10 via-cyan-500/5 to-transparent p-4">
        <div className="flex items-center gap-2 text-[13px] font-bold text-cyan-100">
          <MapIcon className="h-4 w-4 text-cyan-300" /> Pick the job, follow the path
        </div>
        <p className="mt-1 max-w-3xl text-[11px] leading-relaxed text-zinc-400">
          Seven role-first study plans chaining real courses, practice stations and certification exams — the same order a mentor would assign them.
          Every milestone is measured from your actual platform progress, so the percentage is earned, never self-reported.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard label="Paths complete" value={complete} sub={`of ${CAREER_PATHS.length} role paths`} icon={<Flag className="h-4 w-4 text-cyan-400" />} />
        <KpiCard label="Paths in progress" value={active} sub="started but unfinished" icon={<Compass className="h-4 w-4 text-teal-300" />} />
        <KpiCard label="Certifications earned" value={certs} sub={`of ${EXAM_CATALOG.length} exams in the program`} icon={<Award className="h-4 w-4 text-amber-300" />} />
        <KpiCard label="Lessons read" value={lessonsRead} sub={`of ${TOTAL_LESSONS} across the curriculum`} icon={<BookOpen className="h-4 w-4 text-violet-300" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {stats.map(({ p, pct, complete: c }) => (
          <PathCard key={p.id} path={p} pct={pct} complete={c} onOpen={() => onOpenPath(p.id)} />
        ))}
      </div>
    </>
  )
}

// ---------- path card (catalog) ----------
function PathCard({ path, pct, complete, onOpen }: { path: CareerPath; pct: number; complete: boolean; onOpen: () => void }) {
  const a = PATH_ACCENTS[path.accent]
  const certs = path.steps.filter((s) => s.kind === 'exam').length
  const drills = path.steps.filter((s) => s.kind === 'practice').length

  return (
    <button
      onClick={onOpen}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-xl border p-5 text-left transition-all hover:-translate-y-0.5',
        complete ? 'border-emerald-500/30 bg-emerald-500/5' : cn('border-zinc-800 bg-zinc-900/50', a.border, 'hover:bg-zinc-900/80'),
      )}
    >
      <span aria-hidden className={cn('absolute inset-x-0 top-0 h-px',
        complete ? 'bg-gradient-to-r from-emerald-400/60 via-emerald-400/20 to-transparent' : cn('bg-gradient-to-r', a.glow))} />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded border border-zinc-700 bg-zinc-800/80 px-1.5 py-px font-mono text-[10px] font-bold text-zinc-300">{path.code}</span>
            <Badge variant="outline" className={cn('border text-[9px] uppercase', a.chip)}>{certs} cert{certs > 1 ? 's' : ''}</Badge>
            {drills > 0 ? <Badge variant="outline" className="border-zinc-700 bg-zinc-800/60 text-[9px] uppercase text-zinc-400">{drills} drill{drills > 1 ? 's' : ''}</Badge> : null}
            {complete ? <Badge variant="outline" className="border border-emerald-500/40 bg-emerald-500/10 text-[9px] uppercase text-emerald-300">COMPLETE</Badge> : null}
          </div>
          <h3 className="mt-2 text-[15px] font-bold leading-snug text-zinc-100 group-hover:text-cyan-200">{path.name}</h3>
          <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-500">{path.tagline}</p>
        </div>
        <Ring value={pct} size={62} stroke={6} label="path" />
      </div>

      <div className="mt-3 space-y-1.5 text-[10.5px] leading-relaxed text-zinc-500">
        <div className="flex items-start gap-1.5">
          <Target className="mt-0.5 h-3 w-3 shrink-0 text-zinc-600" />
          <span className="line-clamp-2">{path.outcome}</span>
        </div>
        <div className="flex items-start gap-1.5">
          <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-zinc-600" />
          <span className="line-clamp-1">{path.outcomeRoles.slice(0, 3).join(' · ')}</span>
        </div>
      </div>

      <div className="flex-1" />

      <div className="mt-3 rounded-lg border border-zinc-800/80 bg-zinc-900/60 p-2.5">
        <div className="mb-1.5 flex flex-wrap justify-between gap-1 text-[9.5px] text-zinc-500">
          <span>{path.steps.length} milestones · {path.skills.length} skills</span>
          <span className="font-mono">{pct}%</span>
        </div>
        <Progress value={pct} className={cn('h-1.5 bg-zinc-800', complete && '[&>div]:bg-emerald-500')} />
        <div className="mt-1.5 flex flex-wrap justify-between gap-1 text-[9px] text-zinc-600">
          <span>{path.steps.filter((s) => s.kind === 'course').map((s) => s.ref).join(' · ')}</span>
          <span>{complete ? 'review any milestone' : 'open for the full plan'}</span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-end">
        <span className={cn('flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-bold text-zinc-950 opacity-80 transition-opacity group-hover:opacity-100', a.bar)}>
          {complete ? 'Review path' : pct > 0 ? 'Continue path' : 'Start path'}
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  )
}

// ---------- path console (detail) ----------
function PathConsole({ path, onBack, onOpenCourse, onOpenExam }: {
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
    <div className="space-y-3">
      <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100" onClick={onBack}>
        <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Career Paths
      </Button>

      {/* hero */}
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded border border-zinc-700 bg-zinc-800/80 px-1.5 py-px font-mono text-[10px] font-bold text-zinc-300">{path.code}</span>
              <Badge variant="outline" className={cn('border text-[9px] uppercase', a.chip)}>{complete ? 'path complete' : `${pct}% earned`}</Badge>
            </div>
            <h1 className="mt-2 text-lg font-bold text-zinc-100">{path.name}</h1>
            <p className="mt-0.5 text-[12px] text-zinc-400">{path.tagline}</p>
            <p className="mt-2 text-[11.5px] leading-relaxed text-zinc-500"><span className="font-semibold text-zinc-400">Outcome:</span> {path.outcome}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {path.outcomeRoles.map((r) => (
                <span key={r} className="rounded border border-zinc-700 bg-zinc-800/60 px-1.5 py-px text-[10px] text-zinc-300">{r}</span>
              ))}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-zinc-500"><span className="font-semibold text-zinc-400">Who it is for:</span> {path.audience}</p>
          </div>
          <Ring value={pct} size={86} stroke={7} label="path" />
        </div>
      </Panel>

      <div className="grid gap-3 lg:grid-cols-3">
        {/* milestones */}
        <div className="space-y-2.5 lg:col-span-2">
          <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold text-zinc-100">
            <Route className="h-4 w-4 text-cyan-400" /> Milestones
            <span className="text-[10px] font-normal text-zinc-600">in order — each measured from real progress</span>
          </h2>
          {steps.map((s, i) => {
            const isNext = nextStep === s && !complete
            return (
              <div key={i} className={cn('rounded-xl border p-4',
                s.done ? 'border-emerald-500/30 bg-emerald-500/5' : isNext ? 'border-cyan-500/40 bg-cyan-500/5' : 'border-zinc-800 bg-zinc-900/50')}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-bold',
                      s.done ? 'bg-emerald-500 text-zinc-950' : isNext ? 'bg-cyan-500 text-zinc-950' : 'bg-zinc-800 text-zinc-400')}>
                      {s.done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-bold text-zinc-100">{s.step.label}</div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                        {s.kind === 'course' ? 'course' : s.kind === 'exam' ? 'certification exam' : 'practice station'}
                        {s.step.viewLabel ? ` · ${s.step.viewLabel}` : ''}
                      </div>
                    </div>
                  </div>
                  {s.kind === 'course' && s.step.ref ? (
                    <Button size="sm" variant="outline" className="h-7 shrink-0 border-zinc-700 bg-zinc-900 px-2 text-[10.5px] hover:text-zinc-100" onClick={() => onOpenCourse(s.step.ref!)}>
                      Open course <ArrowRight className="ml-1 h-3 w-3" />
                    </Button>
                  ) : s.kind === 'exam' && s.step.ref ? (
                    <Button size="sm" variant="outline" className="h-7 shrink-0 border-zinc-700 bg-zinc-900 px-2 text-[10.5px] hover:text-zinc-100" onClick={() => onOpenExam(s.step.ref as ExamId)}>
                      Open exam <ArrowRight className="ml-1 h-3 w-3" />
                    </Button>
                  ) : s.step.view ? (
                    <Button size="sm" variant="outline" className="h-7 shrink-0 border-zinc-700 bg-zinc-900 px-2 text-[10.5px] hover:text-zinc-100" onClick={() => setView(s.step.view!)}>
                      Open station <ArrowRight className="ml-1 h-3 w-3" />
                    </Button>
                  ) : null}
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">{s.step.detail}</p>
                {s.sub ? <p className="mt-1.5 font-mono text-[10px] text-zinc-600">{s.sub}</p> : null}
                {s.pct != null ? <Progress value={s.pct} className={cn('mt-2 h-1 bg-zinc-800', s.done && '[&>div]:bg-emerald-500')} /> : null}
              </div>
            )
          })}
        </div>

        {/* skills + method */}
        <div className="space-y-3">
          <Panel>
            <h3 className="flex items-center gap-1.5 text-[12px] font-bold text-zinc-100">
              <BookMarked className="h-3.5 w-3.5 text-cyan-400" /> Skills you can defend in an interview
            </h3>
            <ul className="mt-2.5 space-y-1.5">
              {path.skills.map((sk) => (
                <li key={sk} className="flex gap-2 text-[11px] leading-relaxed text-zinc-400">
                  <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400/70" />
                  {sk}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <h3 className="flex items-center gap-1.5 text-[12px] font-bold text-zinc-100">
              <Compass className="h-3.5 w-3.5 text-cyan-400" /> How progress is measured
            </h3>
            <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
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

// ---------- exam card + exam center ----------
function ExamCard({ exam, scores, readiness, onOpen }: {
  exam: AcademyExamMeta
  scores: Record<string, number>
  readiness: number | null
  onOpen: () => void
}) {
  const best = scores[examKeyById(exam.id)]
  const certified = isExamPassedById(exam.id, best)
  return (
    <button
      onClick={onOpen}
      className={cn(
        'group flex flex-col rounded-xl border p-4 text-left transition-all hover:-translate-y-0.5',
        certified ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900/50 hover:border-amber-500/40',
      )}
    >
      <div className="flex items-start justify-between">
        <FileSignature className={cn('h-5 w-5', certified ? 'text-emerald-400' : 'text-zinc-600 group-hover:text-amber-400')} />
        <Badge variant="outline" className={cn('border text-[9px] uppercase', certified ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : DIFFICULTY_STYLES[exam.difficulty])}>
          {certified ? 'CERTIFIED' : exam.difficulty}
        </Badge>
      </div>
      <div className="mt-2 text-sm font-bold text-zinc-100 group-hover:text-cyan-200">{exam.name}</div>
      <p className="mt-1 line-clamp-3 flex-1 text-[11px] leading-relaxed text-zinc-500">{exam.blurb}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        {exam.topics.slice(0, 4).map((t) => (
          <span key={t} className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-px text-[9px] text-zinc-500">{t}</span>
        ))}
        {exam.topics.length > 4 ? <span className="rounded px-1 text-[9px] text-zinc-600">+{exam.topics.length - 4} more</span> : null}
      </div>
      {readiness != null ? (
        <div className="mt-2">
          <div className="flex justify-between text-[9px] text-zinc-600">
            <span>course readiness</span><span className="font-mono">{readiness}%</span>
          </div>
          <Progress value={readiness} className="mt-0.5 h-1 bg-zinc-800" />
        </div>
      ) : null}
      <div className="mt-3 flex items-center justify-between border-t border-zinc-800 pt-2 text-[10px]">
        <span className="text-zinc-600">{exam.count} questions · pass {passMarkById(exam.id)}</span>
        <span className={cn('font-bold', certified ? 'text-emerald-400' : best != null ? (certified ? 'text-emerald-400' : 'text-amber-400') : 'text-zinc-600')}>
          {certified ? `certified · ${best}/${exam.count}` : best != null ? `best ${best}/${exam.count}` : 'not attempted'}
        </span>
      </div>
    </button>
  )
}

function ExamCenter({ done, scores, onOpenExam }: { done: string[]; scores: Record<string, number>; onOpenExam: (id: ExamId) => void }) {
  const earned = EXAM_CATALOG.filter((e) => isExamPassedById(e.id, scores[examKeyById(e.id)]))
  const readinessFor = (code: string): number | null => {
    const t = trackByCode(code)
    return t ? courseStatus(t, { lessonsDone: done, quizScores: scores }).pct : null
  }

  return (
    <div className="space-y-4">
      {/* certificate wallet */}
      <Panel>
        <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold text-zinc-100">
          <Award className="h-4 w-4 text-amber-300" /> Certificate wallet
          <span className="text-[10px] font-normal text-zinc-600">{earned.length}/{EXAM_CATALOG.length} earned — every certificate is backed by a server-graded score</span>
        </h2>
        {earned.length ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {earned.map((e) => (
              <div key={e.id} className="rounded-lg border border-amber-500/40 bg-gradient-to-br from-amber-500/10 to-transparent p-3">
                <div className="flex items-center justify-between">
                  <Medal className="h-5 w-5 text-amber-300" />
                  <span className="rounded bg-amber-500/15 px-1.5 py-px text-[9px] font-bold uppercase text-amber-300">certified</span>
                </div>
                <div className="mt-2 text-[12px] font-bold leading-snug text-amber-100">{e.certificate}</div>
                <div className="mt-0.5 text-[10px] text-zinc-500">{e.certifies} · best {scores[examKeyById(e.id)]}/{e.count}</div>
                <div className="text-[9.5px] text-zinc-600">{e.name}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 text-[11px] leading-relaxed text-zinc-500">
            No certificates yet. Pass any exam below at 70% and the certificate lands here — permanently, with the score that earned it.
            Course readiness bars show how close each exam's curriculum already is to done.
          </p>
        )}
      </Panel>

      {/* career certifications */}
      <div>
        <h2 className="mb-2 flex flex-wrap items-center gap-2 text-sm font-bold text-zinc-100">
          <Trophy className="h-4 w-4 text-cyan-400" /> Career certifications
          <span className="text-[10px] font-normal text-zinc-600">one gate per level — 100 questions each, pass at 70%</span>
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {CAREER_EXAMS.map((exam) => (
            <ExamCard key={exam.id} exam={exam} scores={scores} readiness={readinessFor(exam.certifies)} onOpen={() => onOpenExam(exam.id)} />
          ))}
        </div>
      </div>

      {/* specialist assessments */}
      <div>
        <h2 className="mb-2 flex flex-wrap items-center gap-2 text-sm font-bold text-zinc-100">
          <Layers className="h-4 w-4 text-violet-300" /> Specialist assessments
          <span className="text-[10px] font-normal text-zinc-600">40-question finals for the electives — same 70% bar, same server-side grading</span>
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {SPECIALIST_EXAMS.map((exam) => (
            <ExamCard key={exam.id} exam={exam} scores={scores} readiness={readinessFor(exam.certifies)} onOpen={() => onOpenExam(exam.id)} />
          ))}
        </div>
      </div>
    </div>
  )
}

// ---------- course catalog card ----------
function CourseCard({ track, done, scores, onOpen }: {
  track: AcademyTrack
  done: string[]
  scores: Record<string, number>
  onOpen: () => void
}) {
  const extras = trackExtras(track.code)
  const st = pathStatus(track, extras, done, scores)
  const lessonsDone = track.lessons.filter((l) => done.includes(l.id)).length
  const mins = track.lessons.reduce((s, l) => s + l.mins, 0)
  const modulesN = extras?.modules.length ?? 0
  const exam = track.examId ? examMetaById(track.examId) : undefined
  const certified = exam ? isExamPassedById(exam.id, scores[examKeyById(exam.id)]) : false
  const nextLesson = track.lessons.find((l) => !done.includes(l.id))

  return (
    <button
      onClick={onOpen}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-xl border p-5 text-left transition-all hover:-translate-y-0.5',
        st.complete ? 'border-teal-500/30 bg-teal-500/5' : 'border-zinc-800 bg-zinc-900/50 hover:border-amber-500/40 hover:bg-zinc-900/80',
      )}
    >
      <span aria-hidden className={cn('absolute inset-x-0 top-0 h-px',
        st.complete ? 'bg-gradient-to-r from-teal-400/60 via-teal-400/20 to-transparent' : 'bg-gradient-to-r from-cyan-400/60 via-cyan-400/20 to-transparent')} />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded border border-zinc-700 bg-zinc-800/80 px-1.5 py-px font-mono text-[10px] font-bold text-cyan-300">{track.code}</span>
            <Badge variant="outline" className={cn('border text-[9px] uppercase', TIER_STYLES[track.tier])}>{track.tier}</Badge>
            {st.complete ? <Badge variant="outline" className="border border-teal-500/40 bg-teal-500/10 text-[9px] uppercase text-teal-300">PATH COMPLETE</Badge> : null}
            {certified ? <Badge variant="outline" className="border border-emerald-500/40 bg-emerald-500/10 text-[9px] uppercase text-emerald-300">CERTIFIED</Badge> : null}
          </div>
          <h3 className="mt-2 text-[15px] font-bold leading-snug text-zinc-100 group-hover:text-cyan-200">{track.name}</h3>
          <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-zinc-500">{track.blurb}</p>
        </div>
        <Ring value={(lessonsDone / track.lessons.length) * 100} size={64} stroke={6} label="read" />
      </div>

      {/* course facts */}
      <div className="mt-3 space-y-1.5 text-[10.5px] leading-relaxed text-zinc-500">
        <div className="flex items-start gap-1.5">
          <Target className="mt-0.5 h-3 w-3 shrink-0 text-zinc-600" />
          <span className="line-clamp-1"><span className="font-semibold text-zinc-400">{track.meta.difficulty}</span> — {track.meta.audience}</span>
        </div>
        <div className="flex items-start gap-1.5">
          <Milestone className="mt-0.5 h-3 w-3 shrink-0 text-zinc-600" />
          <span className="line-clamp-1">prerequisites: {track.meta.prerequisites}</span>
        </div>
        <div className="flex items-start gap-1.5">
          <Medal className="mt-0.5 h-3 w-3 shrink-0 text-zinc-600" />
          <span className="line-clamp-1">certificate: <span className="font-semibold text-zinc-400">{track.meta.certificate}</span></span>
        </div>
      </div>

      <div className="flex-1" />

      {/* progress block */}
      <div className="mt-3 rounded-lg border border-zinc-800/80 bg-zinc-900/60 p-2.5">
        <div className="mb-1.5 flex flex-wrap justify-between gap-1 text-[9.5px] text-zinc-500">
          <span>{modulesN} modules · {track.lessons.length} lessons · ~{mins} min</span>
          <span className="font-mono">{lessonsDone}/{track.lessons.length} read</span>
        </div>
        <Progress value={(lessonsDone / track.lessons.length) * 100} className="h-1.5 bg-zinc-800" />
        <div className="mt-1.5 flex flex-wrap justify-between gap-1 text-[9px] text-zinc-600">
          <span>checks {st.kcsPassed}/{track.lessons.length} · rewinds {st.rewindsPassed}/{modulesN}</span>
          <span>{exam ? `certifies via ${exam.difficulty} exam` : 'specialist elective'}</span>
        </div>
      </div>

      {/* CTA */}
      <div className="mt-3 flex items-center justify-end">
        <span className="flex items-center gap-1 rounded-md bg-cyan-500 px-2.5 py-1.5 text-[11px] font-bold text-zinc-950 opacity-80 transition-opacity group-hover:opacity-100">
          {st.complete ? 'Review course' : nextLesson ? (lessonsDone > 0 ? 'Continue course' : 'Start course') : 'Open course'}
          <ChevronRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  )
}

// ============================================================
// AcademyView — 3.0 shell: Career Paths / Courses / Exams / Glossary
// ============================================================
export function AcademyView() {
  const { progress, academySeed, setAcademySeed } = useSoc()
  const [tab, setTab] = useState<AcademyTab>('paths')
  const [pathId, setPathId] = useState<string | null>(null)
  const [trackCode, setTrackCode] = useState<string | null>(null)
  const [startLessonId, setStartLessonId] = useState<string | undefined>(undefined)
  const [examId, setExamId] = useState<ExamId | null>(null)
  // v39 fix: opening a course from a career path must clear `pathId`, or the
  // path console keeps render priority and the course never appears (it only
  // surfaced after the user clicked back). We remember the origin path so the
  // course's own back button returns to the path console, not the catalog.
  const [courseFromPath, setCourseFromPath] = useState<string | null>(null)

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
            window.scrollTo({ top: 0 })
          }}
          onOpenExam={(id) => { setExamId(id); window.scrollTo({ top: 0 }) }}
        />
      )
    }
  }
  if (trackCode) {
    const track = ACADEMY_TRACKS.find((t) => t.code === trackCode)
    if (track) {
      return (
        <TrackReader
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
              window.scrollTo({ top: 0 })
            }
          }}
          onOpenExam={(id) => setExamId(id)}
        />
      )
    }
  }

  const lessonsRead = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.filter((l) => done.includes(l.id)).length, 0)
  const examsPassed = EXAM_CATALOG.filter((e) => isExamPassedById(e.id, scores[examKeyById(e.id)])).length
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

  const TABS: Array<{ id: AcademyTab; label: string; icon: typeof BookOpen }> = [
    { id: 'paths', label: 'Career Paths', icon: MapIcon },
    { id: 'courses', label: 'Courses', icon: Route },
    { id: 'exams', label: 'Certification Exams', icon: FileSignature },
    { id: 'glossary', label: 'Field Glossary', icon: BookOpen },
  ]

  return (
    <div className="space-y-4">
      {/* header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-zinc-100">
            <GraduationCap className="h-5 w-5 text-cyan-400" /> SOC Academy
            <Badge variant="outline" className="border-cyan-500/40 bg-cyan-500/10 text-[9px] uppercase tracking-wider text-cyan-300">Academy 3.0</Badge>
          </h1>
          <p className="mt-0.5 max-w-3xl text-xs leading-relaxed text-zinc-500">
            {CAREER_PATHS.length} career paths · {ACADEMY_TRACKS.length} courses — {TOTAL_LESSONS} lessons in {totalModules} modules (~{TOTAL_MINUTES} min) with learning objectives, worked
            investigations, guided practice, server-graded knowledge checks and hands-on SOC labs · {EXAM_CATALOG.length} certification assessments · {FIELD_GLOSSARY.length}-term field glossary.
          </p>
        </div>
        <a
          href={`/courses/${COURSE_BOOK.file}`}
          download={COURSE_BOOK.file}
          className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-[11px] font-bold text-cyan-300 transition-colors hover:border-cyan-500/40 hover:text-cyan-200"
        >
          <Download className="h-3.5 w-3.5" /> Offline course book
          <span className="font-normal text-zinc-600">· all four core courses, one PDF</span>
        </a>
      </div>

      {/* tabs — segmented control */}
      <div className="flex w-fit flex-wrap gap-1 rounded-lg border border-zinc-800 bg-zinc-900/60 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition-colors',
              tab === t.id ? 'bg-cyan-500 text-zinc-950' : 'text-zinc-400 hover:text-zinc-100',
            )}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'paths' ? (
        <PathsTab done={done} scores={scores} onOpenPath={(id) => { setPathId(id); window.scrollTo({ top: 0 }) }} />
      ) : null}

      {tab === 'courses' ? (
        <>
          {/* continue banner */}
          {continueStep ? (
            <button
              onClick={() => { setTrackCode(continueStep.track.code); setStartLessonId(continueStep.lessonId); window.scrollTo({ top: 0 }) }}
              className="group relative flex w-full flex-wrap items-center justify-between gap-3 overflow-hidden rounded-xl border border-cyan-500/40 bg-gradient-to-r from-cyan-500/15 via-cyan-500/5 to-transparent p-4 text-left transition-colors hover:border-cyan-400"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-500 text-zinc-950">
                  <Play className="h-4 w-4 fill-current" />
                </span>
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-cyan-400/80">Continue where you left off</div>
                  <div className="text-[13px] font-bold text-cyan-100">{continueStep.track.code} — {continueStep.track.name}</div>
                  <div className="text-[10.5px] text-zinc-400">up next: {continueStep.label}</div>
                </div>
              </div>
              <span className="flex items-center gap-1 text-[11px] font-bold text-cyan-300 group-hover:text-cyan-200">
                Resume <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-[12px] text-emerald-300">
              <Award className="h-4 w-4 shrink-0" /> Every course is complete — keep certifying in the Exam Center or run the capstones again.
            </div>
          )}

          {/* KPI strip */}
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <KpiCard label="Lessons read" value={lessonsRead} sub={`of ${TOTAL_LESSONS} across the curriculum`} icon={<BookOpen className="h-4 w-4 text-cyan-400" />} />
            <KpiCard label="Knowledge checks passed" value={kcsPassed} sub={`of ${TOTAL_LESSONS} — graded on the server`} icon={<ListChecks className="h-4 w-4 text-teal-300" />} />
            <KpiCard label="Module rewinds passed" value={rewindsPassed} sub={`of ${totalModules} module assessments`} icon={<Route className="h-4 w-4 text-violet-300" />} />
            <KpiCard label="Certifications earned" value={examsPassed} sub={`of ${EXAM_CATALOG.length} in the exam program`} icon={<Award className="h-4 w-4 text-emerald-400" />} />
          </div>

          {/* courses */}
          <div>
            <h2 className="mb-2.5 flex flex-wrap items-center gap-2 text-sm font-bold text-zinc-100">
              <Route className="h-4 w-4 text-cyan-400" /> Course catalog
              <span className="hidden text-[10px] font-normal text-zinc-600 sm:inline">lesson → knowledge check → rewind quiz → hands-on lab → capstone → certification</span>
            </h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {ACADEMY_TRACKS.map((t) => (
                <CourseCard
                  key={t.code} track={t} done={done} scores={scores}
                  onOpen={() => { setTrackCode(t.code); setStartLessonId(undefined); window.scrollTo({ top: 0 }) }}
                />
              ))}
            </div>
          </div>
        </>
      ) : null}

      {tab === 'exams' ? (
        <ExamCenter done={done} scores={scores} onOpenExam={(id) => { setExamId(id); window.scrollTo({ top: 0 }) }} />
      ) : null}

      {tab === 'glossary' ? <Glossary /> : null}

      {ACADEMY_TRACKS.length === 0 ? <EmptyState title="No tracks" /> : null}
    </div>
  )
}
