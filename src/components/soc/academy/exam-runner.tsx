'use client'

// ============================================================
// CyberRange SOC — Academy 6.1 · certification exam runner
// (v213: the C1–C4 + A1 learner contract)
//
//   • DUAL MODE (C2): practice (open, untimed, banks your best)
//     vs certification (signed-in, 90-minute countdown, official
//     attempt with the two-fail 24h cooldown).
//   • PBQ FIRST (C1): performance questions open the paper —
//     L1 serves 4, L2 five, L3 six — then 60 scenario MCQs.
//   • AUTOSAVE (C1): signed-in attempts persist answers/flags/
//     elapsed to their server row every 15s and on changes.
//   • FLAG + REVIEW (C1): any item can be flagged; the review
//     screen lists unanswered + flagged before submit.
//   • HONEST GRADING (A1/C3): server-side, partial credit on the
//     PBQ rubrics; pass = the level's overall line (G1: L1 70/L2 60/L3 50%)
//     AND ≥60% of PBQ points.
//     Scaled 100–900, 750 = pass (G4).
//   • Answer keys NEVER ship: the GET payload is stripped of
//     answers/explanations/rubrics; everything unlocks at grading.
// ============================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useDeskDialog } from '../confirm-dialog'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { DIFFICULTY_STYLES, examKeyV2ById, type ExamId } from '@/lib/soc/academy-exam-registry'
import type { QuizGradeResult } from '@/lib/soc/academy-quiz-types'
import type { ExamCaseFile } from '@/lib/soc/academy-types'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Panel } from '../bits'
import { AiButton, AiPanel, useAiTask } from '../ai/ai-kit'
import type {  QuizCoachData  } from '@/lib/soc/ai-task-types'
import { PbqCard, PBQ_TYPE_META, type PbqAnswers } from './pbq-renderers'
import { studyPlanFor } from '@/lib/soc/academy-exam-remediation'
import { benchmarkForExam } from '@/lib/soc/academy-cert-benchmarks'
import { CertBenchmarkPanel } from './panels'
import {
  AlertTriangle, Award, CheckCircle2, ChevronLeft, ClipboardCheck, Clock, FileSearch,
  Flag, FolderOpen, ListChecks, Lock, RefreshCw, RotateCcw, ShieldCheck, Target, Timer,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 10

/** v53 — the case file an investigation question is answered from. */
/** Renders prose + optional fenced code/log exhibit blocks cleanly inside MCQ stems (SC-200 / CySA+ style). */
function QuestionStem({ text, className }: { text: string; className?: string }) {
  if (!text.includes('```')) {
    return <p className={cn('leading-relaxed', className)}>{text}</p>
  }
  const parts = text.split(/(```[\s\S]*?```)/g).filter(Boolean)
  return (
    <div className={cn('space-y-2', className)}>
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const inner = part.slice(3, -3).replace(/^\n/, '')
          const nl = inner.indexOf('\n')
          const firstLine = nl >= 0 ? inner.slice(0, nl).trim() : ''
          const hasLang = /^[a-z0-9_+-]{1,18}$/i.test(firstLine)
          const lang = hasLang ? firstLine.toUpperCase() : 'EXHIBIT'
          const code = hasLang ? inner.slice(nl + 1).replace(/\n$/, '') : inner.replace(/\n$/, '')
          return (
            <div key={idx} className="overflow-hidden rounded-lg border border-sd-line bg-sd-base/80">
              <div className="flex items-center justify-between border-b border-sd-line/80 bg-sd-surface/60 px-3 py-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-sd-sec-mid">
                <span>{lang}</span>
                <span>synthetic exhibit</span>
              </div>
              <pre className="overflow-x-auto px-3 py-2 font-mono text-[11.5px] font-normal leading-relaxed text-sd-ink">{code}</pre>
            </div>
          )
        }
        const trimmed = part.trim()
        return trimmed ? <p key={idx} className="leading-relaxed">{trimmed}</p> : null
      })}
    </div>
  )
}

function CaseFileBlock({ caseFile }: { caseFile: ExamCaseFile }) {
  return (
    <div className="mt-2.5 rounded-xl border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-3">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-sd-cobalt-fixed-text">
        <FolderOpen className="h-3.5 w-3.5" /> Case file — investigation
      </div>
      <p className="mt-1.5 text-[12px] leading-relaxed text-sd-sec-strong">{caseFile.scenario}</p>
      <div className="mt-2.5 space-y-2">
        {caseFile.artifacts.map((a, ai) => (
          <div key={ai} className="overflow-hidden rounded-lg border border-sd-line bg-sd-base/80">
            <div className="flex items-center justify-between gap-2 border-b border-sd-line px-2.5 py-1.5">
              <span className="text-[10.5px] font-semibold leading-snug text-sd-sec-strong">{a.label}</span>
              <span className="shrink-0 rounded bg-sd-line px-1.5 py-px font-mono text-[9px] uppercase text-sd-sec-mid">{a.kind}</span>
            </div>
            <pre className="overflow-x-auto px-2.5 py-2 font-mono text-[10.5px] leading-relaxed text-sd-sec">{a.content}</pre>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[10.5px] italic text-sd-sec-dim">All evidence above is synthetic training data authored for this exam.</p>
    </div>
  )
}

// ---------------- wire shapes ----------------
interface McqView { q: string; options: string[]; topic: string; caseFile?: ExamCaseFile }
interface PbqWire { id: string; type: string; topic: string; points: number; stem: string }

interface ExamWire {
  ok: boolean
  id: string
  level: string | null
  name: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  tier: string
  mode: 'practice' | 'cert'
  reused?: boolean
  attemptId: string | null
  startedAt?: string | null
  remainingSec?: number | null
  modeSeparated?: { mcq: boolean; pbq: boolean }
  timeLimitSec: number | null
  blurb: string
  passPct: number
  passMark: number
  pbqPassMark: number
  xpPerCorrect: number
  total: number
  mcqCount: number
  pbqPoints: number
  pbq: Array<{ id: string; type: string; topic: string; points: number; stem: string; exhibit?: ExamCaseFile } & Record<string, unknown>>
  topics: string[]
  seed: string
  questions: McqView[]
}

interface PbqGradeWire {
  id: string; type: string; earned: number; possible: number; explain: string
  // per-interaction correctness from the server grader (row/field/blank
  // ids -> correct?). Computed by gradePbq and already on the wire;
  // the debrief below renders it so learners see WHICH interactions
  // scored, not just the total (2027-01-02 counts audit §5).
  detail?: Record<string, boolean>
}
interface ExamPostResponse {
  ok: boolean
  mode: string
  score: number
  total: number
  scaledScore: number
  passPct?: number
  passMark: number
  passed: boolean
  credential?: { id: string; issuedAt: string; isNew: boolean } | null
  certificatePending?: { reason: 'signin' | 'course' | 'guest'; coursePct?: number } | null
  // specialist level variants: completion record, never a certificate
  levelCheck?: boolean
  issuesCertificate?: boolean
  levelCheckRecord?: { recorded: true; examId: string; level: string | null; certificateIssued: false; message: string } | null
  sections: { mcq: { got: number; total: number }; pbq: { got: number; total: number; passPct: number } }
  results: QuizGradeResult[]
  pbqGrades: PbqGradeWire[]
  topics: Array<{ topic: string; got: number; total: number }>
  xpDelta: number
  message: string
}

type Phase = 'start' | 'cert-entry' | 'running' | 'review' | 'result'

export function ExamRunner({ examId, onBack }: { examId: ExamId; onBack: () => void }) {
  const desk = useDeskDialog()
  const { progress, user, authReady, refresh, setAcademySeed } = useSoc(useShallow((s) => ({ progress: s.progress, user: s.user, authReady: s.authReady, refresh: s.refresh, setAcademySeed: s.setAcademySeed })))
  const [phase, setPhase] = useState<Phase>('start')
  const [mode, setMode] = useState<'practice' | 'cert'>('practice')
  const [exam, setExam] = useState<ExamWire | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [mcqAnswers, setMcqAnswers] = useState<Record<number, number>>({})
  const [pbqAnswers, setPbqAnswers] = useState<PbqAnswers>({})
  const [flags, setFlags] = useState<Record<string, boolean>>({})
  const [page, setPage] = useState(0)
  const [section, setSection] = useState<'pbq' | 'mcq'>('pbq')
  const [result, setResult] = useState<ExamPostResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [certChecks, setCertChecks] = useState({ identity: false, rules: false, noHelp: false })
  const [history, setHistory] = useState<Array<{ id: string; mode: string; status: string; score: number | null; total: number | null; passed: boolean | null; scaledScore: number | null; startedAt: string; durationSec: number | null }> | null>(null)
  const savedRef = useRef<string>('')
  // v47: AI exam debrief on the graded result
  const coach = useAiTask<QuizCoachData>('quiz-coach')

  // Specialist level variants (id@level) are shared-pool level checks:
  // timed and graded like the core paper, but they record a completion
  // only and never issue a certificate (7 core exams only).
  const isLevelCheck = examId.includes('@')
  const bestKey = examKeyV2ById(examId)
  const best = progress?.quizScores?.[bestKey]

  // ---------------- fetch the paper ----------------
  const startExam = useCallback((chosen: 'practice' | 'cert') => {
    setBusy(true); setLoadError(null); setCooldownUntil(null)
    fetch(`/api/soc/academy/exam?id=${encodeURIComponent(examId)}&mode=${chosen}`, { cache: 'no-store' })
      .then(async (r) => {
        if (r.status === 429) {
          const d = (await r.json()) as { cooldownUntil?: number | null }
          setCooldownUntil(d.cooldownUntil ?? Date.now() + 24 * 3600_000)
          throw new Error('cooldown')
        }
        if (r.status === 401) throw new Error('sign-in required for certification attempts')
        if (!r.ok) throw new Error('exam fetch failed')
        return r.json()
      })
      .then((d: ExamWire) => {
        if (!d?.questions?.length || !d.ok) throw new Error('exam fetch failed')
        const serverElapsed = chosen === 'cert' && d.timeLimitSec != null && d.remainingSec != null
          ? Math.max(0, d.timeLimitSec - d.remainingSec)
          : 0
        setExam(d); setMode(chosen)
        setMcqAnswers({}); setPbqAnswers({}); setFlags({}); setPage(0); setSection('pbq')
        setResult(null); setElapsed(serverElapsed); setSavedAt(null); savedRef.current = ''
        setPhase('running')
        // Restore autosaved answers when resuming an active server-locked cert attempt.
        if (chosen === 'cert' && d.reused && d.attemptId) {
          fetch(`/api/soc/academy/exam-attempt?open=${encodeURIComponent(d.attemptId)}`, { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .then((draft: { ok?: boolean; attempt?: { answers?: number[] | null; pbq?: PbqAnswers | null; flags?: Record<string, boolean> | null; elapsedSec?: number } } | null) => {
              if (!draft?.ok || !draft.attempt) return
              if (Array.isArray(draft.attempt.answers)) {
                const restored: Record<number, number> = {}
                draft.attempt.answers.forEach((v, idx) => { if (typeof v === 'number' && v >= 0) restored[idx] = v })
                setMcqAnswers(restored)
              }
              if (draft.attempt.pbq && typeof draft.attempt.pbq === 'object') setPbqAnswers(draft.attempt.pbq)
              if (draft.attempt.flags && typeof draft.attempt.flags === 'object') setFlags(draft.attempt.flags)
              if (typeof draft.attempt.elapsedSec === 'number') setElapsed((prev) => Math.max(prev, draft.attempt!.elapsedSec!))
            })
            .catch(() => {})
        }
        document.querySelector('main[role="main"]')?.scrollTo({ top: 0, behavior: 'smooth' })
      })
      .catch((e: Error) => { if (e.message !== 'cooldown') setLoadError(e.message) })
      .finally(() => setBusy(false))
  }, [examId])

  // G4: the signed-in learner's attempt history for this exam (the start
  // screen shows the recent runs + the cooldown context)
  useEffect(() => {
    if (!user) { setHistory(null); return }
    let alive = true
    fetch(`/api/soc/academy/exam-attempt?exam=${encodeURIComponent(examId)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('history failed'))))
      .then((d: { attempts?: typeof history }) => { if (alive) setHistory(d.attempts ?? null) })
      .catch(() => { if (alive) setHistory(null) })
    return () => { alive = false }
  }, [user, examId, attempt, phase])

  // v222 P0-3: mark the document while a timed exam session is live —
  // the heads-up rail, voice hub, copilot, and any coaching chrome observe
  // this and stay locked/silent for the full session (running + review).
  useEffect(() => {
    if (phase !== 'running' && phase !== 'review') return
    document.documentElement.setAttribute('data-session-live', 'exam')
    return () => document.documentElement.removeAttribute('data-session-live')
  }, [phase])

  useEffect(() => {
    if (exam?.mode !== 'cert' || (phase !== 'running' && phase !== 'review')) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = 'Certification attempt in progress — leaving may lose time. Answers autosave.' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [exam?.mode, phase])

  // ---------------- timers ----------------
  useEffect(() => {
    if (phase !== 'running' && phase !== 'review') return
    const t = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [phase])

  const timeLeft = exam?.timeLimitSec ? Math.max(0, exam.timeLimitSec - elapsed) : null
  // auto-submit when the certification clock runs out (honest: the server
  // keeps the attempt, we submit whatever is answered)
  useEffect(() => {
    if (phase === 'running' && timeLeft === 0 && exam?.mode === 'cert') void submit()
  }, [timeLeft])

  // ---------------- autosave (signed-in attempts) ----------------
  const draftRef = useRef({ exam, mcqAnswers, pbqAnswers, flags, elapsed })
  draftRef.current = { exam, mcqAnswers, pbqAnswers, flags, elapsed }
  const persistDraft = useCallback(() => {
    const cur = draftRef.current
    if (!cur.exam?.attemptId || cur.exam.mode !== 'cert') return
    const answers = cur.exam.questions.map((_, i) => cur.mcqAnswers[i] ?? -1)
    fetch('/api/soc/academy/exam-attempt', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'save', attemptId: cur.exam.attemptId,
        answers, pbq: cur.pbqAnswers, flags: cur.flags, elapsedSec: cur.elapsed,
      }),
    }).then((r) => { if (r.ok) setSavedAt(Date.now()) }).catch(() => {})
  }, [])

  useEffect(() => {
    if (phase !== 'running' || !exam?.attemptId || exam.mode !== 'cert') return
    const t = setInterval(persistDraft, 15_000)
    return () => clearInterval(t)
  }, [phase, exam?.attemptId, exam?.mode, persistDraft])

  // ---------------- grading ----------------
  const submit = useCallback(async () => {
    if (!exam || busy) return
    setBusy(true)
    try {
      const answers = exam.questions.map((_, i) => mcqAnswers[i] ?? -1)
      const r = await fetch('/api/soc/academy/exam', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: exam.id, mode: exam.mode, seed: exam.seed,
          ...(exam.attemptId ? { attemptId: exam.attemptId } : {}),
          answers, pbq: pbqAnswers,
        }),
      })
      const d = (await r.json()) as ExamPostResponse
      if (d?.ok) {
        setResult(d)
        setPhase('result')
        coach.clear()
        void refresh()
        document.querySelector('main[role="main"]')?.scrollTo({ top: 0, behavior: 'smooth' })
      } else {
        setLoadError(d.message || 'grading failed')
      }
    } finally {
      setBusy(false)
    }
  }, [exam, mcqAnswers, pbqAnswers, busy, refresh, coach])

  const retake = () => { setPhase('start'); setExam(null); setAttempt((a) => a + 1) }

  const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
  const mmssLong = (s: number) => `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`

  const answeredCount = Object.keys(mcqAnswers).length
  const pbqAnswered = Object.keys(pbqAnswers).length
  const flaggedCount = Object.values(flags).filter(Boolean).length

  if (phase === 'cert-entry') {
    const ready = certChecks.identity && certChecks.rules && certChecks.noHelp && !!user
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-sd-base p-4 sm:p-8" role="dialog" aria-modal="true" aria-label={isLevelCheck ? 'Level-check entry check' : 'Certification exam entry check'}>
        <div className="mx-auto max-w-2xl rounded-2xl border border-sd-sevhigh-btn/40 bg-sd-surface p-6 shadow-2xl">
          <h2 className="flex items-center gap-2 text-lg font-bold text-sd-ink"><ShieldCheck className="h-5 w-5 text-sd-sevhigh" /> {isLevelCheck ? 'Level check — secure entry' : 'Certification exam — secure entry'}</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-sd-sec-mid">Timed 90 minutes (enforced by the server). {isLevelCheck ? 'Fresh shuffled paper every attempt; smaller specialist level variants draw practice and this timed attempt from a shared pool (disjoint practice/cert pools apply on the 7 core exams). Passing records a level-check completion only — it does not issue a certificate.' : 'Fresh shuffled paper every attempt from the certification-only question pool — practice questions never appear here.'} Guide, hints, voice, and AI are locked until you submit. Answers autosave.</p>
          <div className="mt-4 space-y-3 text-[13px] text-sd-sec-strong">
            <label className="flex gap-2"><input type="checkbox" checked={certChecks.identity} onChange={(e) => setCertChecks((c) => ({ ...c, identity: e.target.checked }))} /> This is my account and my attempt.</label>
            <label className="flex gap-2"><input type="checkbox" checked={certChecks.rules} onChange={(e) => setCertChecks((c) => ({ ...c, rules: e.target.checked }))} /> I understand the 90-minute server timer and cooldown rules.</label>
            <label className="flex gap-2"><input type="checkbox" checked={certChecks.noHelp} onChange={(e) => setCertChecks((c) => ({ ...c, noHelp: e.target.checked }))} /> No guide, hints, voice, or AI help during the exam.</label>
          </div>
          {cooldownUntil ? <p className="mt-3 text-[12px] text-sd-sevcrit">On cooldown until {new Date(cooldownUntil).toLocaleString()}. Practice stays open.</p> : loadError ? <p className="mt-3 text-[12px] text-sd-sevcrit">{loadError}</p> : null}
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Button disabled={!ready || busy} onClick={() => { try { const fs = document.documentElement.requestFullscreen?.() as Promise<void> | undefined; fs?.catch?.(() => {}) } catch { /* fullscreen denied — exam still opens */ } startExam('cert') }} className="h-10 bg-sd-sevhigh-btn px-5 text-[13px] font-bold text-white hover:opacity-90"><Lock className="mr-1.5 h-4 w-4" /> {isLevelCheck ? 'Begin level check' : 'Begin certification'}</Button>
            <Button variant="outline" onClick={() => setPhase('start')} className="h-10 border-sd-line-soft bg-sd-surface px-4 text-[13px]">Cancel</Button>
          </div>
        </div>
      </div>
    )
  }


  // ================= START SCREEN =================
  if (phase === 'start' || !exam) {
    return (
      <div className="space-y-3">
        <Button size="sm" variant="outline" className="h-8 border-sd-line-soft bg-sd-surface text-xs hover:text-sd-ink" onClick={onBack}>
          <ChevronLeft className="mr-1.5 h-3.5 w-3.5" /> Exam Center
        </Button>
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-sd-ink">
              <Target className="h-4 w-4 text-sd-cobalt-text" /> {examId.toUpperCase()} — choose practice or official exam
            </h2>
            {best != null ? <Badge className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text">best {best}%</Badge> : null}
          </div>
          <p className="mt-2 max-w-3xl text-[12px] leading-relaxed text-sd-sec-mid">
            Every attempt gives you {examId === 'easy' ? '4' : '5–6'} hands-on tasks first, then {examId.includes('@') ? 'up to 60' : '60'} scenario MCQs (multiple-choice questions) in a fresh shuffled order — questions and choices shuffle every time.
            {examId.includes('@')
              ? ' Note: smaller specialist level variants draw practice and the timed attempt from a shared shuffled pool; the 7 core exams keep disjoint 0%-overlap pools. A variant pass records a level-check completion only and does not issue a certificate.'
              : ' Practice and certification draw from separate question banks: the two pools are disjoint, so no practice question can appear on your certification paper; consecutive attempts also avoid repeating your last paper where the pool allows.'}
            {' '}To pass, you need both the overall score (L1: 70% · L2: 60% · L3: 50%) and at least 60% on the hands-on tasks. Scores are shown on a 100–900 scale where 750 is a pass.
          </p>

          {cooldownUntil ? (
            <div className="mt-3 rounded-xl border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 p-3">
              <p className="flex items-center gap-2 text-[12px] font-semibold text-sd-sevhigh">
                <Lock className="h-4 w-4" /> Certification on cooldown until {new Date(cooldownUntil).toLocaleString()}
              </p>
              <p className="mt-1 text-[11px] text-sd-sec-mid">Two failed attempts in a row lock the official exam for 24 hours — practice runs stay open.</p>
            </div>
          ) : null}

          {loadError ? (
            <p className="mt-3 flex items-center gap-2 text-[12px] text-sd-sevcrit"><AlertTriangle className="h-4 w-4" /> {loadError}</p>
          ) : null}

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <button onClick={() => startExam('practice')} disabled={busy}
              className="group rounded-lg border border-sd-line-soft bg-sd-surface/60 p-4 text-left transition-colors hover:border-sd-cobalt/50">
              <div className="flex items-center gap-2 text-[13px] font-bold text-sd-ink">
                <RefreshCw className="h-4 w-4 text-sd-cobalt-text" /> Practice run
                <span className="rounded-md bg-sd-line px-1.5 py-px text-[9px] font-bold uppercase text-sd-sec">no timer</span>
              </div>
              <ul className="mt-2 space-y-1 text-[11.5px] leading-relaxed text-sd-sec-mid">
                <li>· take your time — no countdown clock</li>
                <li>· unlimited tries, no waiting period</li>
                <li>· full answer explanations after you finish</li>
                <li>· saves your best score and XP{user ? ' to your account' : ' (sign in to save privately)'}</li>
              </ul>
            </button>
            <button onClick={() => { setCertChecks({ identity: false, rules: false, noHelp: false }); setPhase('cert-entry') }} disabled={busy || !user}
              className={cn('group rounded-lg border p-4 text-left transition-colors',
                !user ? 'border-sd-line bg-sd-surface/30 opacity-60' : 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/[0.06] hover:border-sd-sevhigh')}>
              <div className="flex items-center gap-2 text-[13px] font-bold text-sd-ink">
                <ShieldCheck className="h-4 w-4 text-sd-sevhigh" /> {isLevelCheck ? 'Timed level-check attempt' : 'Certification attempt'}
                {!user ? <span className="rounded-md bg-sd-line px-1.5 py-px text-[9px] font-bold uppercase text-sd-sec">sign in required</span> : null}
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-sd-sec-mid">90 minutes · fresh paper · no help (guide, voice, and AI locked). {isLevelCheck ? 'Records a level-check completion — does not count toward a certificate.' : 'Counts toward your certificate.'}</p>
            </button>
          </div>

          {/* G4 — attempt history (signed-in learners; the rows are per-user) */}
          {user && history?.length ? (
            <div className="mt-4 rounded-xl border border-sd-line bg-sd-base/40 p-3">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-sd-sec-mid">Your attempts on this exam</div>
              <div className="mt-2 space-y-1.5">
                {history.slice(0, 3).map((h) => (
                  <div key={h.id} className="flex flex-wrap items-center gap-2.5 text-[11.5px]">
                    <span className={cn('rounded px-1.5 py-px text-[9px] font-bold uppercase',
                      h.mode === 'cert' ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh' : 'bg-sd-line-soft/60 text-sd-sec')}>
                      {h.mode === 'cert' ? 'official' : 'practice'}
                    </span>
                    <span className="font-mono text-sd-sec">{h.startedAt.slice(0, 16).replace('T', ' ')}</span>
                    {h.status === 'submitted' ? (
                      <>
                        <span className={cn('font-mono font-bold', h.passed ? 'text-sd-mint-text' : 'text-sd-sevcrit')}>
                          {h.scaledScore != null ? `${h.scaledScore}/900` : `${h.score}/${h.total}`}
                        </span>
                        <span className={cn('text-[10.5px] font-bold uppercase', h.passed ? 'text-sd-mint' : 'text-sd-sevcrit')}>
                          {h.passed ? 'passed' : 'not passed'}
                        </span>
                        {h.durationSec != null ? <span className="text-[10.5px] text-sd-sec-dim">{Math.round(h.durationSec / 60)} min</span> : null}
                      </>
                    ) : (
                      <span className="text-[10.5px] italic text-sd-sec-dim">in progress — autosaved</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </Panel>
      </div>
    )
  }


  // ================= RESULT SCREEN =================
  if (phase === 'result' && result) {
    // G4: weakest-first topics → the modules that teach them
    const studyPlan = studyPlanFor(examId, result.topics)
    const pbqPct = result.sections.pbq.total > 0 ? result.sections.pbq.got / result.sections.pbq.total : 0
    const pbqGateOk = pbqPct >= result.sections.pbq.passPct
    const overallPct = result.score / result.total
    const failedGateOnly = !result.passed && overallPct >= 0.7
    const missed = result.results.map((r, i) => ({ r, i })).filter(({ r }) => !r.correct)
    const reviewList = missed.length ? missed : []
    return (
      <div className="space-y-4">
        <Button size="sm" variant="outline" className="h-8 border-sd-line-soft bg-sd-surface text-xs hover:text-sd-ink" onClick={onBack}>
          <ChevronLeft className="mr-1.5 h-3.5 w-3.5" /> Exam Center
        </Button>

        {/* hero */}
        <Panel>
          <div className={cn('rounded-lg border p-5', result.passed ? 'border-sd-mint/40 bg-sd-mint/[0.06]' : 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/[0.05]')}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  {result.passed
                    ? <Award className="h-8 w-8 text-sd-mint-text" />
                    : <AlertTriangle className="h-8 w-8 text-sd-sevcrit" />}
                  <div>
                    <div className="text-lg font-bold tracking-tight text-sd-ink">
                      {result.passed ? (isLevelCheck ? 'Level check passed' : 'Certification passed') : 'Not passed'}
                      <span className={cn('ml-2.5 rounded-md border px-2 py-0.5 align-middle text-[10px] font-bold uppercase tracking-[0.12em]',
                        exam.mode === 'cert' ? 'border-sd-sevhigh-btn/50 bg-sd-sevhigh-btn/10 text-sd-sevhigh' : 'border-sd-sec-dim bg-sd-line text-sd-sec')}>
                        {exam.mode === 'cert' ? 'official attempt' : 'practice'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-sd-sec-mid">
                      Scaled score {result.scaledScore}/900 · pass line 750 · {Math.round(overallPct * 100)}% overall
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex items-end gap-1.5">
                <span className={cn('font-mono text-4xl font-bold', result.scaledScore >= 750 ? 'text-sd-mint-text' : 'text-sd-sec')}>{result.scaledScore}</span>
                <span className="pb-1.5 text-[12px] font-bold text-sd-sec-dim">/ 900</span>
              </div>
            </div>

            {/* sections */}
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl border border-sd-line bg-sd-base/60 p-3">
                <div className="flex items-center justify-between text-[11px] font-bold text-sd-sec">
                  <span className="flex items-center gap-1.5"><ListChecks className="h-3.5 w-3.5 text-sd-cobalt-text" /> Scenario MCQs</span>
                  <span>{result.sections.mcq.got}/{result.sections.mcq.total}</span>
                </div>
                <Progress className="mt-2 h-1.5" value={(result.sections.mcq.got / Math.max(1, result.sections.mcq.total)) * 100} />
              </div>
              <div className="rounded-xl border border-sd-line bg-sd-base/60 p-3">
                <div className="flex items-center justify-between text-[11px] font-bold text-sd-sec">
                  <span className="flex items-center gap-1.5"><ClipboardCheck className="h-3.5 w-3.5 text-sd-cobalt-fixed-text" /> Performance tasks</span>
                  <span className={pbqGateOk ? 'text-sd-mint-text' : 'text-sd-sevcrit'}>{result.sections.pbq.got}/{result.sections.pbq.total} · gate {Math.round(result.sections.pbq.passPct * 100)}%</span>
                </div>
                <Progress className="mt-2 h-1.5" value={pbqPct * 100} />
                {!pbqGateOk ? (
                  <p className="mt-1.5 text-[10.5px] text-sd-sevcrit">The performance gate failed this attempt — ≥60% of the hands-on points is required to pass.</p>
                ) : null}
              </div>
            </div>
            {failedGateOnly && pbqGateOk ? (
              <p className="mt-3 text-[11.5px] text-sd-sec">Overall {Math.round(overallPct * 100)}% — the pass line is {Math.round((result.passPct ?? 0.7) * 100)}%.</p>
            ) : null}
            <p className="mt-3 text-[11px] text-sd-sec-dim">{result.message}</p>
          </div>
        </Panel>

        {/* G3/C6 — the certificate outcome (core) / level-check record (variant) */}
        {result.passed ? (
          result.levelCheckRecord ? (
            <Panel>
              <p className="flex items-center gap-2 text-[12.5px] text-sd-sec">
                <Award className="h-4 w-4 text-sd-sevhigh/70" /> {result.levelCheckRecord.message}
              </p>
            </Panel>
          ) : result.credential ? (
            <Panel>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/[0.06] p-4">
                <div className="flex items-center gap-3">
                  <Award className="h-7 w-7 text-sd-sevhigh" />
                  <div>
                    <div className="text-[13px] font-bold text-sd-sevhigh">{result.credential.isNew ? 'Certificate issued — course, capstone and exam all complete' : 'Certificate already on your record'}</div>
                    <div className="mt-0.5 font-mono text-[12px] font-bold tracking-wider text-sd-cobalt-pale">{result.credential.id}</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={`/verify/${result.credential.id}`} target="_blank" rel="noreferrer"
                    className="rounded-lg border border-sd-cobalt/40 bg-sd-cobalt/10 px-3 py-1.5 text-[11.5px] font-bold text-sd-cobalt-text hover:border-sd-cobalt-deep">Verify page →</a>
                </div>
              </div>
            </Panel>
          ) : result.certificatePending?.reason === 'signin' ? (
            <Panel>
              <p className="flex items-center gap-2 text-[12.5px] text-sd-sec">
                <Award className="h-4 w-4 text-sd-sevhigh/70" /> Exam passed — <b className="text-sd-ink-2">sign in</b> to claim the certificate on a passing course record (sign in from the Academy header, then re-run this exam in certification mode).
              </p>
            </Panel>
          ) : result.certificatePending ? (
            <Panel>
              <p className="flex items-center gap-2 text-[12.5px] text-sd-sec">
                <Award className="h-4 w-4 text-sd-sevhigh/70" /> Exam passed. The {examId.toUpperCase()} certificate unlocks when the certifying course is complete — currently <b className="text-sd-ink-2">{result.certificatePending.coursePct ?? 0}%</b> (every module + the capstone at ≥70%).
              </p>
            </Panel>
          ) : null
        ) : null}

        {/* PBQ debrief */}
        {result.pbqGrades.length ? (
          <Panel>
            <h3 className="flex items-center gap-2 text-[13px] font-bold text-sd-ink">
              <ClipboardCheck className="h-4 w-4 text-sd-cobalt-fixed-text" /> Performance debrief — {result.pbqGrades.length} tasks, server-graded with partial credit
            </h3>
            <div className="mt-3 space-y-2.5">
              {result.pbqGrades.map((g, gi) => {
                const meta = PBQ_TYPE_META[g.type]
                const pct = g.possible > 0 ? g.earned / g.possible : 0
                return (
                  <div key={g.id} className="rounded-xl border border-sd-line bg-sd-base/50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-[12px] font-semibold text-sd-ink-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-sd-cobalt/15 font-mono text-[10.5px] font-bold text-sd-cobalt-fixed-text">P{gi + 1}</span>
                        {meta?.label ?? g.type}
                      </span>
                      <span className={cn('font-mono text-[12px] font-bold', pct >= 0.6 ? 'text-sd-mint-text' : 'text-sd-sevcrit')}>{g.earned}/{g.possible} pts</span>
                    </div>
                    {g.detail && Object.keys(g.detail).length ? (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-label="Per-interaction results">
                        <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-sd-sec-mid">
                          {Object.values(g.detail).filter(Boolean).length}/{Object.keys(g.detail).length} interactions
                        </span>
                        {Object.entries(g.detail).map(([key, ok]) => (
                          <span key={key} title={key}
                            className={cn('rounded-md border px-1.5 py-px font-mono text-[10px] font-semibold',
                              ok ? 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text'
                                 : 'border-sd-sevcrit/40 bg-sd-sevcrit/10 text-sd-sevcrit')}>
                            {ok ? '✓' : '✗'} {key.replace(':cls', ' class').replace(':escalate', ' escalate').replace(':sev', ' severity').replace(':act', ' handling')}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <p className="mt-1.5 text-[11.5px] leading-relaxed text-sd-sec">{g.explain}</p>
                  </div>
                )
              })}
            </div>
          </Panel>
        ) : null}

        {/* topic breakdown */}
        {result.topics.length ? (
          <Panel>
            <h3 className="text-[13px] font-bold text-sd-ink">Knowledge areas — weakest first</h3>
            <div className="mt-3 space-y-2">
              {result.topics.slice(0, 8).map((t) => (
                <div key={t.topic} className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 break-words text-[11.5px] text-sd-sec">{t.topic}</span>
                  <Progress className="h-1.5 flex-1" value={(t.got / Math.max(1, t.total)) * 100} />
                  <span className="w-12 shrink-0 text-right font-mono text-[11px] text-sd-sec-mid">{t.got}/{t.total}</span>
                </div>
              ))}
            </div>
          </Panel>
        ) : null}

        {/* G4 — retake advice: weakest topics → the modules that teach them */}
        {studyPlan.length ? (
          <Panel>
            <h3 className="flex items-center gap-2 text-[13px] font-bold text-sd-ink">
              <Target className="h-4 w-4 text-sd-cobalt-text" /> Study plan — review these before the next attempt
            </h3>
            <div className="mt-3 space-y-2">
              {studyPlan.slice(0, 5).map((s) => (
                <div key={s.topic} className="flex flex-wrap items-center gap-2.5 rounded-lg border border-sd-line bg-sd-base/50 px-3 py-2.5">
                  <span className="min-w-0 flex-1 break-words text-[12px] font-semibold text-sd-ink-2">{s.topic}</span>
                  <span className={cn('w-12 shrink-0 font-mono text-[12px] font-bold', s.pct >= 60 ? 'text-sd-mint-text' : 'text-sd-sevcrit')}>{s.pct}%</span>
                  <div className="flex flex-1 flex-wrap gap-1.5">
                    {s.refs.map((ref) => (
                      <button key={ref.moduleId} type="button"
                        onClick={() => { setAcademySeed({ trackCode: ref.trackCode }); onBack() }}
                        className="rounded-md border border-sd-cobalt/30 bg-sd-cobalt/[0.08] px-2 py-1 text-[11px] font-semibold text-sd-cobalt-text transition-colors hover:border-sd-cobalt-deep/60">
                        {ref.title}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        ) : null}

        {/* missed MCQ review */}
        {reviewList.length ? (
          <Panel>
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-[13px] font-bold text-sd-ink">
                <FileSearch className="h-4 w-4 text-sd-cobalt-text" /> Missed questions — {reviewList.length}
              </h3>
              <AiButton
                label="Coach me"
                busy={coach.busy}
                onClick={() => coach.run({
                  scope: `${examId} exam debrief`,
                  items: reviewList.slice(0, 12).map(({ r, i }) => ({
                    i,
                    q: exam.questions[i]?.q ?? '',
                    picked: mcqAnswers[i] != null && mcqAnswers[i] >= 0 ? (exam.questions[i]?.options[mcqAnswers[i]] ?? '(unanswered)') : '(unanswered)',
                    correct: exam.questions[i]?.options[r.answerIndex] ?? '',
                    explain: r.explain,
                  })),
                })}
              />
            </div>
            <div className="mt-3 space-y-2.5">
              {reviewList.slice(0, 12).map(({ r, i }) => (
                <div key={i} className="rounded-xl border border-sd-line bg-sd-base/50 p-3">
                  <QuestionStem text={exam.questions[i]?.q ?? 'question'} className="text-[12px] text-sd-sec-strong" />
                  {exam.questions[i]?.caseFile ? <CaseFileBlock caseFile={exam.questions[i]!.caseFile!} /> : null}
                  <p className="mt-2 text-[11.5px] leading-relaxed text-sd-mint-text/90">{r.explain}</p>
                </div>
              ))}
            </div>
            <AiPanel title="AI coach — your debrief" busy={coach.busy} error={coach.error} onRetry={undefined} onClose={() => coach.clear()} source={coach.source}>
              {coach.data ? (
                <div className="space-y-2">
                  <p className="text-[11.5px] leading-relaxed text-sd-sec-strong">{coach.data.summary}</p>
                  {coach.data.coaching.map((c, i) => (
                    <p key={i} className="text-[11.5px] leading-relaxed text-sd-sec"><CheckCircle2 className="mr-1.5 inline h-3.5 w-3.5 text-sd-cobalt-deep" />{c.diagnosis} — <span className="text-sd-sec-mid">{c.remember}</span></p>
                  ))}
                </div>
              ) : null}
            </AiPanel>
          </Panel>
        ) : (
          <Panel><p className="py-4 text-center text-[13px] text-sd-mint">Every MCQ correct — perfect knowledge run.</p></Panel>
        )}

        {benchmarkForExam(examId) ? (
          <CertBenchmarkPanel benchmark={benchmarkForExam(examId)!} defaultOpen={!result.passed} />
        ) : null}

        <div className="flex flex-wrap gap-2.5">
          <Button onClick={retake} className="h-9 bg-sd-cobalt-btn px-4 text-[12.5px] font-bold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep">
            <RotateCcw className="mr-1.5 h-4 w-4" /> {exam.mode === 'cert' ? 'New attempt' : 'Practice again'}
          </Button>
          <Button onClick={onBack} variant="outline" className="h-9 border-sd-line-soft bg-sd-surface px-4 text-[12.5px] hover:text-sd-ink">Back to the Exam Center</Button>
        </div>
      </div>
    )
  }

  // ================= REVIEW SCREEN (pre-submit) =================
  if (phase === 'review') {
    const mcqUnanswered = exam.questions.length - answeredCount
    return (
      <div className={exam.mode === 'cert' ? 'fixed inset-0 z-50 overflow-y-auto bg-sd-base p-3 sm:p-5' : ''}>
      <div className="mx-auto max-w-4xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button size="sm" variant="outline" className="h-8 border-sd-line-soft bg-sd-surface text-xs hover:text-sd-ink" onClick={() => setPhase('running')}>
            <ChevronLeft className="mr-1.5 h-3.5 w-3.5" /> Back to questions
          </Button>
          <span className={cn('flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[13px] font-bold tabular-nums',
            timeLeft != null && timeLeft < 300 ? 'border-sd-sevcrit/50 bg-sd-sevcrit/12 text-sd-sevcrit' : 'border-sd-line bg-sd-surface2 text-sd-cobalt-text')}>
            <Timer className="h-3.5 w-3.5" />
            {timeLeft != null ? mmss(timeLeft) : mmss(elapsed)}
          </span>
        </div>
        <Panel>
          <h2 className="flex items-center gap-2 text-sm font-bold text-sd-ink"><ListChecks className="h-4 w-4 text-sd-cobalt-text" /> Review before submitting</h2>
          <p className="mt-1.5 text-[11.5px] text-sd-sec-mid">
            {mcqUnanswered > 0 ? <><b className="text-sd-sevhigh">{mcqUnanswered} unanswered questions</b> — blank answers count as wrong. </> : 'All multiple-choice questions answered. '}
            {flaggedCount > 0 ? <>{flaggedCount} flagged to double-check.</> : null}
          </p>
          <div className="mt-4 grid grid-cols-10 gap-1.5 sm:grid-cols-15">
            {exam.questions.map((_, i) => (
              <button key={i} onClick={() => { setPage(Math.floor(i / PAGE_SIZE)); setSection('mcq'); setPhase('running') }}
                className={cn('flex h-8 items-center justify-center rounded-md border font-mono text-[10.5px] font-bold',
                  flags[`m${i}`] ? 'border-sd-sevhigh-btn/60 bg-sd-sevhigh-btn/15 text-sd-sevhigh'
                    : mcqAnswers[i] != null ? 'border-sd-cobalt/50 bg-sd-cobalt/10 text-sd-cobalt-text'
                      : 'border-sd-line-soft bg-sd-surface text-sd-sec-mid')}>
                {i + 1}
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button onClick={() => void submit()} disabled={busy} className="h-9 bg-sd-cobalt px-4 text-[12.5px] font-bold text-sd-base hover:bg-sd-cobalt-deep">
              <CheckCircle2 className="mr-1.5 h-4 w-4" /> Submit answers
            </Button>
          </div>
        </Panel>
      </div>
      </div>
    )
  }

  // ================= RUNNING PAPER =================
  const pages = Math.max(1, Math.ceil(exam.questions.length / PAGE_SIZE))
  const pageQs = exam.questions.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  return (
    <div className={exam.mode === 'cert' ? 'fixed inset-0 z-50 overflow-y-auto bg-sd-base p-3 sm:p-5' : ''}>
    <div className="mx-auto max-w-6xl space-y-4">
      {/* sticky exam HUD — timer and section nav stay reachable while scrolling tasks/MCQs */}
      <div className="glass sticky top-0 z-20 -mx-2 space-y-2 rounded-lg border border-sd-line px-3 py-2.5 shadow-[var(--glass-shadow)] sm:mx-0">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <Button size="sm" variant="outline" className="h-8 border-sd-line bg-sd-surface text-xs hover:text-sd-ink"
            onClick={async () => {
              if (exam.mode === 'cert' && !(await desk.confirm({ title: 'Leave certification attempt', message: 'Timer keeps running and answers are autosaved.', confirmLabel: 'Leave attempt', tone: 'danger' }))) return
              if (exam.attemptId) persistDraft()
              if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
              onBack()
            }}>
            <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Leave
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {exam.mode === 'cert' && exam.attemptId ? (
              <Badge className="border-sd-mint/40 bg-sd-mint-wash text-sd-mint-text">
                <ShieldCheck className="mr-1 h-3 w-3" /> autosave {savedAt ? `· ${mmssLong(Math.max(0, Math.floor((Date.now() - savedAt) / 1000)))} ago` : 'armed'}
              </Badge>
            ) : null}
            <Badge className={cn(DIFFICULTY_STYLES[exam.difficulty], 'gap-1')}>
              {exam.mode === 'cert' ? 'Official' : 'Practice'} · {exam.name}
            </Badge>
            <span className={cn('flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[13px] font-bold tabular-nums',
              timeLeft != null && timeLeft < 300 ? 'border-sd-sevcrit/50 bg-sd-sevcrit/12 text-sd-sevcrit' : 'border-sd-line bg-sd-surface2 text-sd-cobalt-text')}>
              <Timer className="h-3.5 w-3.5" />
              {timeLeft != null ? mmss(timeLeft) : mmss(elapsed)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-sd-line/70 pt-2">
          <span className={cn('flex items-center gap-1.5 text-[11px] font-bold', section === 'pbq' ? 'text-sd-cobalt-text' : 'text-sd-sec-mid')}>
            <ClipboardCheck className="h-3.5 w-3.5" /> Hands-on tasks {pbqAnswered}/{exam.pbq.length}
          </span>
          <span className={cn('flex items-center gap-1.5 text-[11px] font-bold', section === 'mcq' ? 'text-sd-cobalt-text' : 'text-sd-sec-mid')}>
            <ListChecks className="h-3.5 w-3.5" /> Multiple choice {answeredCount}/{exam.questions.length}
          </span>
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-sd-sevhigh"><Flag className="h-3.5 w-3.5" /> {flaggedCount}</span>
          <div className="ml-auto flex gap-1.5">
            <button type="button" onClick={() => setSection('pbq')}
              className={cn('rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                section === 'pbq' ? 'border-sd-cobalt/50 bg-sd-cobalt-wash text-sd-cobalt-text' : 'border-sd-line bg-sd-surface text-sd-sec hover:text-sd-ink')}>
              Tasks
            </button>
            <button type="button" onClick={() => setSection('mcq')}
              className={cn('rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                section === 'mcq' ? 'border-sd-cobalt/50 bg-sd-cobalt-wash text-sd-cobalt-text' : 'border-sd-line bg-sd-surface text-sd-sec hover:text-sd-ink')}>
              Questions
            </button>
            <button type="button" onClick={() => { persistDraft(); setPhase('review') }}
              className="rounded-md bg-sd-orange-btn px-2.5 py-1 text-[11px] font-bold text-sd-on-orange hover:opacity-90">
              Review
            </button>
          </div>
        </div>
      </div>

      {/* Hands-on tasks section */}
      {section === 'pbq' ? (
        <div className="space-y-4">
          <p className="text-[11px] text-sd-sec-mid">These hands-on tasks are worth {exam.pbqPoints} of {exam.total} total points. To pass, you need {Math.round(exam.passPct * 100)}% overall and at least 60% on these tasks.</p>
          {exam.pbq.map((p, i) => (
            <PbqCard key={p.id} index={i} view={p as never}
              answer={pbqAnswers[p.id]}
              onAnswer={(next) => setPbqAnswers((prev) => ({ ...prev, [p.id]: next }))}
              flagged={!!flags[`p${p.id}`]}
              onFlag={() => setFlags((f) => ({ ...f, [`p${p.id}`]: !f[`p${p.id}`] }))}
            />
          ))}
          <div className="flex justify-end">
            <Button onClick={() => setSection('mcq')} className="h-9 bg-sd-cobalt px-4 text-[12.5px] font-bold text-sd-base hover:bg-sd-cobalt-deep">
              Continue to the MCQ section <ChevronLeft className="ml-1.5 h-4 w-4 rotate-180" />
            </Button>
          </div>
        </div>
      ) : null}

      {/* MCQ section */}
      {section === 'mcq' ? (
        <div className="space-y-4">
          {pageQs.map((q, qi) => {
            const i = page * PAGE_SIZE + qi
            return (
              <div key={i} className="rounded-lg border border-sd-line bg-sd-surface/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sd-cobalt/15 font-mono text-[12px] font-bold text-sd-cobalt-text">{i + 1}</span>
                  <button type="button" onClick={() => setFlags((f) => ({ ...f, [`m${i}`]: !f[`m${i}`] }))}
                    className={cn('flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition-colors',
                      flags[`m${i}`] ? 'border-sd-sevhigh-btn/60 bg-sd-sevhigh-btn/15 text-sd-sevhigh' : 'border-sd-line-soft bg-sd-surface text-sd-sec-mid hover:text-sd-sec-strong')}>
                    <Flag className="h-3.5 w-3.5" /> {flags[`m${i}`] ? 'Flagged' : 'Flag'}
                  </button>
                </div>
                <QuestionStem text={q.q} className="mt-2.5 text-[13.5px] font-semibold text-sd-ink" />
                {q.caseFile ? <CaseFileBlock caseFile={q.caseFile} /> : null}
                <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                  {q.options.map((opt, oi) => (
                    <button key={oi} type="button" onClick={() => setMcqAnswers((prev) => ({ ...prev, [i]: oi }))}
                      className={cn('flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-[12.5px] leading-snug transition-colors',
                        mcqAnswers[i] === oi ? 'border-sd-cobalt/60 bg-sd-cobalt/[0.12] text-sd-cobalt-text' : 'border-sd-line bg-sd-base/50 text-sd-sec-strong hover:border-sd-line-soft hover:text-sd-ink')}>
                      <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-md border font-mono text-[11px] font-bold',
                        mcqAnswers[i] === oi ? 'border-sd-cobalt-deep bg-sd-cobalt/20 text-sd-cobalt-pale' : 'border-sd-line-soft text-sd-sec-mid')}>
                        {'ABCD'[oi] ?? String(oi + 1)}
                      </span>
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}
              className="h-8 border-sd-line-soft bg-sd-surface px-3 text-xs hover:text-sd-ink">
              <ChevronLeft className="mr-1.5 h-3.5 w-3.5" /> Previous
            </Button>
            <span className="font-mono text-[11px] text-sd-sec-mid">page {page + 1}/{pages}</span>
            {page < pages - 1 ? (
              <Button variant="outline" onClick={() => setPage((p) => p + 1)}
                className="h-8 border-sd-line-soft bg-sd-surface px-3 text-xs hover:text-sd-ink">
                Next <ChevronLeft className="ml-1.5 h-3.5 w-3.5 rotate-180" />
              </Button>
            ) : (
              <Button onClick={() => { persistDraft(); setPhase('review') }} className="h-8 bg-sd-cobalt px-3.5 text-xs font-bold text-sd-base hover:bg-sd-cobalt-deep">
                <Clock className="mr-1.5 h-3.5 w-3.5" /> Review + submit
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </div>
    {desk.dialog}
    </div>
  )
}
