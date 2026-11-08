'use client'

// ============================================================
// CyberRange SOC — v31 Interview Room: the live voice panel
// L1 / L2 / L3 face-to-face interviews. The AI interviewer
// speaks each question (TTS); the candidate answers out loud —
// mic capture with silence detection, transcription, then a
// review step before the panel grades. Weak answers earn a
// spoken follow-up probe, exactly like a real panel. Typed
// input is always available as a fallback — voice is the
// primary path, never the only one.
//
// NOTE: this module must never import interview-bank* — the
// bank (goodAnswer/rubric) is server-only and must not ship
// in the client bundle.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Panel, EmptyState } from '../bits'
import { Confetti, useTypewriter } from '../interaction'
import { useInterviewVoice, useVoiceRecorder } from './voice'
import { cn } from '@/lib/utils'
import { interviewReportMd, downloadText } from '@/lib/soc/report-export'
import {
  Mic, MicOff, RotateCcw, Keyboard, Send, PhoneOff, Volume2, User, ShieldCheck,
  Sparkles, AlertTriangle, XCircle, Clock, Copy, Check, ChevronRight, History, Loader2, SkipForward, FileText,
  Briefcase, MessagesSquare, SearchCheck,
} from 'lucide-react'

/* ---------------- client-side panel constants (no bank import) ---------------- */

type Level = 'L1' | 'L2' | 'L3'
type PanelMode = 'knowledge' | 'hands-on'

const LEVEL_CARDS: Array<{
  level: Level
  title: string
  round: string
  role: string
  /** v32 job-prep framing: the hiring titles this level maps to. */
  jobLine: string
  persona: string
  desc: string
  /** v32: what the interview at this level actually tests. */
  focus: string[]
  ring: string
  text: string
  chipBg: string
}> = [
  {
    level: 'L1',
    title: 'Round 1 · Basic',
    round: 'Technical Round 1',
    role: 'SOC Analyst — Tier 1 · Entry Level',
    jobLine: 'Hiring titles: SOC Analyst L1 · Security Analyst · Cyber Defense (Entry)',
    persona: 'Priya Sharma · SOC Team Lead',
    desc: 'How the entry-level interview starts: fundamentals — CIA triad, ports, SIEM basics — then live alert calls: phishing, brute force, ransomware response.',
    focus: ['Fundamentals', 'Alert triage', 'SIEM queries', 'Phishing', 'Escalation'],
    ring: 'border-teal-500/40',
    text: 'text-teal-300',
    chipBg: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  },
  {
    level: 'L2',
    title: 'Round 2 · Mid-Level',
    round: 'Technical Round 2',
    role: 'Incident Investigator — Tier 2 · Mid-Level',
    jobLine: 'Hiring titles: Incident Responder · SOC Analyst L2 · Threat Investigator',
    persona: 'Marcus Webb · Senior Incident Responder',
    desc: 'The mid-level panel: investigations end to end — lateral movement, containment trade-offs, cloud identity cases, forensics artifacts, detection queries.',
    focus: ['Investigations', 'Lateral movement', 'Containment', 'Forensics', 'Cloud identity'],
    ring: 'border-amber-500/40',
    text: 'text-amber-300',
    chipBg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  {
    level: 'L3',
    title: 'Round 3 · Advanced',
    round: 'Technical Round 3',
    role: 'Threat Hunter / Detection Engineer — Tier 3 · Senior',
    jobLine: 'Hiring titles: Senior SOC Analyst · Threat Hunter · Detection Engineer',
    persona: 'Dr. Elena Vasquez · Principal Hunter',
    desc: 'The advanced round: hunt methodology, detection engineering, Pyramid of Pain, C2 tradecraft, EDR evasion, program leadership judgments.',
    focus: ['Hunt design', 'Detection engineering', 'C2 tradecraft', 'Purple team', 'Program'],
    ring: 'border-fuchsia-500/40',
    text: 'text-fuchsia-300',
    chipBg: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
  },
]

/** v32 interview FORMAT — the knowledge panel or the hands-on lab. */
const MODE_OPTIONS: Array<{
  key: PanelMode
  label: string
  tagline: string
  desc: string
  icon: typeof Mic
  activeCls: string
  iconCls: string
}> = [
  {
    key: 'knowledge',
    label: 'Knowledge panel',
    tagline: 'Rapid-fire technical interview',
    desc: 'Fundamentals, judgment and scenario calls across every track for that job level — the classic question round of a real technical interview.',
    icon: MessagesSquare,
    activeCls: 'border-cyan-400/50 bg-cyan-400/5',
    iconCls: 'border-cyan-400/40 bg-cyan-400/10 text-cyan-300',
  },
  {
    key: 'hands-on',
    label: 'Hands-on investigation',
    tagline: 'Live cases — walk the actual investigation',
    desc: 'The interviewer hands you a real alert or case and you talk through the hands-on work out loud: your queries, artifacts, pivots, containment and escalation — step by step.',
    icon: SearchCheck,
    activeCls: 'border-amber-400/50 bg-amber-400/5',
    iconCls: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
  },
]

const MODE_LABEL: Record<PanelMode, string> = {
  knowledge: 'Knowledge panel',
  'hands-on': 'Hands-on lab',
}

/** The difficulty bands map to the classic 3-round structure of a real
 *  technical interview — every panel warms up before it digs in. The
 *  hands-on lab runs the same ramp as investigation CASES. */
const ROUND_META: Record<PanelMode, Record<string, { round: number; label: string }>> = {
  knowledge: {
    basic: { round: 1, label: 'Warm-up' },
    intermediate: { round: 2, label: 'Core' },
    advanced: { round: 3, label: 'Deep dive' },
  },
  'hands-on': {
    basic: { round: 1, label: 'Warm-up case' },
    intermediate: { round: 2, label: 'Core case' },
    advanced: { round: 3, label: 'Deep-dive case' },
  },
}

/** Spoken transitions when the panel steps up a round (generic copy — no
 *  grading material, safe to ship client-side). */
const ROUND_BRIDGE: Record<PanelMode, Record<string, string>> = {
  knowledge: {
    '1-2': 'Good. Let us step it up — round two, the core of the role.',
    '2-3': 'Last part now — round three, the deep dive. Take your time with these.',
  },
  'hands-on': {
    '1-2': 'Good. Close that case — the next one is the core of the job.',
    '2-3': 'Last case now — the deep dive. Take your time with it.',
  },
}

function roundOf(difficulty: string): number {
  return ROUND_META.knowledge[difficulty]?.round ?? 2
}

const LENGTH_OPTIONS = [
  { key: 'quick', label: 'Quick', desc: '4 questions · ~10 min' },
  { key: 'standard', label: 'Standard', desc: '6 questions · ~15 min' },
  { key: 'deep', label: 'Deep', desc: '8 questions · ~25 min' },
]

const DIFF_LABEL: Record<PanelMode, Record<string, string>> = {
  knowledge: {
    basic: 'Round 1 · warm-up',
    intermediate: 'Round 2 · core',
    advanced: 'Round 3 · deep dive',
  },
  'hands-on': {
    basic: 'Case 1 · warm-up',
    intermediate: 'Case 2 · core',
    advanced: 'Case 3 · deep dive',
  },
}

const SRC_LABEL: Record<string, string> = {
  guide: 'from your L1 guide',
  playbook: 'from your playbook',
  field: 'field-tested',
}

/* ---------------- types (wire DTOs) ---------------- */

interface QPub {
  id: string
  prompt: string
  track: string
  trackLabel: string
  difficulty: string
  source: string
}

interface SessionPub {
  id: string
  level: Level
  mode: PanelMode
  length: string
  count: number
  persona: { name: string; role: string; intro: string }
  questions: QPub[]
}

interface AnswerResp {
  ok: boolean
  message?: string
  score: number
  firstScore?: number
  secondScore?: number
  feedback: string
  aiScored: boolean
  goodAnswer: string
  followUp?: { text: string; aiGenerated: boolean }
  ack?: string
  progress: { answered: number; total: number }
  verdict?: { line: string; tone: 'good' | 'ok' | 'warn' | 'bad' }
}

interface GradedItem {
  questionId: string
  prompt: string
  answer: string
  score: number
  feedback: string
  aiScored: boolean
  goodAnswer: string
  followUp?: { text: string; answer?: string; score?: number }
}

interface RunReport {
  id: string
  level: Level
  mode: PanelMode
  length: string
  avg: number
  perTrack: Array<{ track: string; label: string; avg: number; n: number }>
  verdict: { line: string; tone: 'good' | 'ok' | 'warn' | 'bad' }
  shareText: string
  count: number
  answered: number
  durationSec: number
  voiceUsed: boolean
}

interface HistoryRow {
  id: string
  level: Level
  mode: PanelMode
  avgScore: number
  durationSec: number
  voiceUsed: boolean
  completedAt: string
  questionCount: number
}

type Phase =
  | 'idle' | 'starting' | 'intro' | 'question'
  | 'listening' | 'transcribing' | 'review' | 'grading' | 'graded' | 'report'

/** Re-typing subtitle line (remounts per text via key). */
function Typed({ text }: { text: string }) {
  const t = useTypewriter(text, 12)
  return <>{t}</>
}

function fmtElapsed(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/* ============================================================ */

export function InterviewRoom() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [level, setLevel] = useState<Level>('L1')
  const [mode, setMode] = useState<PanelMode>('knowledge')
  const [lengthKey, setLengthKey] = useState('standard')
  const [session, setSession] = useState<SessionPub | null>(null)
  const [qIndex, setQIndex] = useState(0)
  const [transcript, setTranscript] = useState('')
  const [typedMode, setTypedMode] = useState(false)
  const [graded, setGraded] = useState<GradedItem[]>([])
  const [lastResp, setLastResp] = useState<AnswerResp | null>(null)
  const [followUp, setFollowUp] = useState<string | null>(null)
  const [report, setReport] = useState<RunReport | null>(null)
  const [stats, setStats] = useState<{ total: number; byLevel: Record<string, number>; bySource: Record<string, number>; handsOn?: { total: number; byLevel: Record<string, number> } } | null>(null)
  const [history, setHistory] = useState<HistoryRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [autoListen, setAutoListen] = useState(true)
  const [elapsed, setElapsed] = useState(0)
  const [confetti, setConfetti] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)

  const voiceUsedRef = useRef(false)
  const startedAtRef = useRef(0)
  const autoListenRef = useRef(autoListen)
  const pendingListenRef = useRef(false)
  const busyRef = useRef(false)
  /** set when the current review/edit came from "fix the transcript" — the
   *  next submit re-grades instead of double-answering. */
  const regradeRef = useRef(false)

  const voice = useInterviewVoice()
  const rec = useVoiceRecorder()

  /** late-bound so runGrading can chain into listening regardless of order */
  const beginListeningRef = useRef<() => void>(() => {})

  useEffect(() => { autoListenRef.current = autoListen }, [autoListen])

  const q = session?.questions[qIndex] ?? null

  /* ---------------- data loads ---------------- */

  const loadIdle = useCallback(async () => {
    try {
      const [s, h] = await Promise.all([
        fetch('/api/soc/interview/room?view=stats', { cache: 'no-store' }).then((r) => r.json()),
        fetch('/api/soc/interview/room?view=history', { cache: 'no-store' }).then((r) => r.json()),
      ])
      if (s?.ok) setStats(s.stats)
      if (h?.ok) setHistory(h.runs ?? [])
    } catch { /* idle screen degrades gracefully */ }
  }, [])

  useEffect(() => { if (phase === 'idle') void loadIdle() }, [phase, loadIdle])

  // session timer
  useEffect(() => {
    if (!session || phase === 'idle' || phase === 'report') return
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000)), 1000)
    return () => clearInterval(t)
  }, [session, phase])

  /* ---------------- flow ---------------- */

  /** Grade an answer. Voice answers flow STRAIGHT here after transcription —
   *  no typing step, exactly like answering across the desk. Re-grade
   *  (regrade=true) re-listens to a corrected transcript for the same
   *  question when the ASR misheard a word. */
  const runGrading = useCallback(
    async (answer: string, regrade = false) => {
      if (!session || !q || busyRef.current) return
      if (answer.trim().length < 3) return
      busyRef.current = true
      setPhase('grading')
      const isFollowUp = followUp != null && !regrade
      try {
        const r = await fetch('/api/soc/interview/room', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            type: isFollowUp ? 'followup' : 'answer',
            sessionId: session.id,
            questionId: q.id,
            answer,
            ...(regrade ? { regrade: true } : {}),
          }),
        })
        const j = (await r.json()) as AnswerResp
        if (!j.ok) {
          setError(j.message ?? 'grading failed')
          setPhase('review')
          return
        }
        setLastResp(j)
        if (j.followUp && !isFollowUp) {
          // the panel digs in — spoken follow-up, then listen again
          // (also reached via a re-grade that still scores below the bar:
          // the panel asks a fresh probe on the corrected transcript)
          setGraded((prev) => {
            const hit = prev.find((g) => g.questionId === q.id)
            if (hit) {
              return prev.map((g) =>
                g.questionId === q.id ? { ...g, answer, score: j.score, feedback: j.feedback, aiScored: j.aiScored, goodAnswer: j.goodAnswer, followUp: undefined } : g,
              )
            }
            return [...prev, { questionId: q.id, prompt: q.prompt, answer, score: j.score, feedback: j.feedback, aiScored: j.aiScored, goodAnswer: j.goodAnswer }]
          })
          setFollowUp(j.followUp.text)
          setPhase('question')
          voice.speak(`Fair enough — follow-up. ${j.followUp.text}`, session.level, () => {
            if (autoListenRef.current || pendingListenRef.current) {
              pendingListenRef.current = false
              beginListeningRef.current()
            }
          })
        } else {
          if (isFollowUp) {
            setGraded((prev) =>
              prev.map((g) =>
                g.questionId === q.id
                  ? { ...g, score: j.score, feedback: j.feedback, followUp: { text: followUp!, answer, score: j.secondScore ?? j.score } }
                  : g,
              ),
            )
          } else {
            setGraded((prev) => {
              const hit = prev.find((g) => g.questionId === q.id)
              if (hit) {
                return prev.map((g) =>
                  g.questionId === q.id
                    ? { ...g, answer, score: j.score, feedback: j.feedback, aiScored: j.aiScored, goodAnswer: j.goodAnswer, followUp: undefined }
                    : g,
                )
              }
              return [...prev, { questionId: q.id, prompt: q.prompt, answer, score: j.score, feedback: j.feedback, aiScored: j.aiScored, goodAnswer: j.goodAnswer }]
            })
          }
          setFollowUp(null)
          setPhase('graded')
          voice.speak(j.ack ?? 'Noted. Let us move on.', session.level)
        }
      } catch {
        setError('grading failed — check your connection')
        setPhase('review')
      } finally {
        busyRef.current = false
      }
    },
    [session, q, followUp, voice],
  )

  const runGradingRef = useRef(runGrading)
  useEffect(() => {
    runGradingRef.current = runGrading
  }, [runGrading])

  const transcribe = useCallback(async (wavBase64: string) => {
    setPhase('transcribing')
    try {
      const r = await fetch('/api/soc/interview/transcribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ audio_base64: wavBase64 }),
      })
      const j = (await r.json()) as { ok: boolean; text?: string; message?: string }
      if (j.ok && (j.text ?? '').trim().length >= 3) {
        voiceUsedRef.current = true
        setTranscript(j.text ?? '')
        setTypedMode(false)
        // straight to the panel — the spoken answer submits itself,
        // exactly like finishing a sentence in a face-to-face interview
        const rg = regradeRef.current
        regradeRef.current = false
        void runGradingRef.current(j.text ?? '', rg)
      } else {
        setError(j.message ?? 'transcription came back empty — type or re-record your answer')
        setTypedMode(true)
        setTranscript('')
        setPhase('review')
      }
    } catch {
      setError('transcription failed — type your answer instead')
      setTypedMode(true)
      setPhase('review')
    }
  }, [])

  const transcribeRef = useRef(transcribe)
  useEffect(() => { transcribeRef.current = transcribe }, [transcribe])

  const beginListening = useCallback(() => {
    if (rec.state !== 'idle') return
    // NOTE: regradeRef is intentionally NOT reset here — a fresh take after
    // "fix the transcript" is still a correction of the same graded answer.
    setTranscript('')
    setTypedMode(false)
    setPhase('listening')
    rec.start({
      autoStop: true,
      onFinish: (res, reason) => {
        if (res) {
          void transcribeRef.current(res.wavBase64)
          return
        }
        if (reason === 'fail') {
          // mic denied/absent — drop straight into typed input, never hang
          setTypedMode(true)
          setTranscript('')
          setPhase('review')
          return
        }
        setPhase('question')
      },
    })
  }, [rec])

  useEffect(() => { beginListeningRef.current = beginListening }, [beginListening])

  const speakQuestion = useCallback(
    (question: QPub, idx: number, isFollowUp = false) => {
      if (!isFollowUp) setQIndex(idx)
      setPhase('question')
      voice.speak(question.prompt, session?.level ?? level, () => {
        if (autoListenRef.current || pendingListenRef.current) {
          pendingListenRef.current = false
          beginListening()
        }
      })
    },
    [voice, session, level, beginListening],
  )

  const startPanel = useCallback(async () => {
    if (busyRef.current) return
    busyRef.current = true
    setError(null)
    setGraded([])
    setReport(null)
    setLastResp(null)
    setFollowUp(null)
    setQIndex(0)
    setElapsed(0)
    setTranscript('')
    regradeRef.current = false
    voiceUsedRef.current = false
    setPhase('starting')
    try {
      const r = await fetch('/api/soc/interview/room', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'start', level, length: lengthKey, mode }),
      })
      const j = (await r.json()) as { ok: boolean; session?: SessionPub; message?: string }
      if (!j.ok || !j.session) {
        setError(j.message ?? 'could not start the panel')
        setPhase('idle')
        return
      }
      setSession(j.session)
      startedAtRef.current = Date.now()
      setPhase('intro')
      voice.speak(j.session.persona.intro, level, () => {
        speakQuestion(j.session!.questions[0]!, 0)
      })
    } catch {
      setError('could not reach the panel — try again')
      setPhase('idle')
    } finally {
      busyRef.current = false
    }
  }, [level, lengthKey, mode, voice, speakQuestion])

  /** Typed-input submit (voice answers bypass this — they auto-submit). */
  const submitAnswer = useCallback(() => {
    const regrade = regradeRef.current
    regradeRef.current = false
    void runGradingRef.current(transcript.trim(), regrade)
  }, [transcript])

  /** Fix a mangled transcript: reopen the editor pre-filled with the graded
   *  answer; submitting it re-grades with regrade:true. Only offered while
   *  no follow-up has been answered on top (that would entangle scores). */
  const fixTranscript = useCallback(() => {
    if (!q) return
    const item = graded.find((g) => g.questionId === q.id)
    if (!item) return
    regradeRef.current = true
    setTranscript(item.answer)
    setTypedMode(false)
    setPhase('review')
  }, [q, graded])

  const skipFollowUp = useCallback(async () => {
    if (!session || !q) return
    try {
      await fetch('/api/soc/interview/room', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'skip', sessionId: session.id, questionId: q.id }),
      })
    } catch { /* the first score already stands */ }
    setFollowUp(null)
    setPhase('graded')
    voice.speak('Understood — let us move on.', session.level)
  }, [session, q, voice])

  const finishPanel = useCallback(async () => {
    if (!session || busyRef.current) return
    busyRef.current = true
    try {
      const r = await fetch('/api/soc/interview/room', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          type: 'finish',
          sessionId: session.id,
          durationSec: Math.round((Date.now() - startedAtRef.current) / 1000),
          voiceUsed: voiceUsedRef.current,
        }),
      })
      const j = (await r.json()) as { ok: boolean; run?: RunReport; message?: string }
      if (j.ok && j.run) {
        setReport(j.run)
        setPhase('report')
        if (j.run.avg >= 70) setConfetti(Date.now())
        void loadIdle()
      } else {
        setError(j.message ?? 'could not close the panel')
      }
    } catch {
      setError('could not close the panel')
    } finally {
      busyRef.current = false
    }
  }, [session, loadIdle])

  const nextQuestion = useCallback(() => {
    if (!session) return
    const next = qIndex + 1
    if (next >= session.questions.length) {
      void finishPanel()
      return
    }
    setLastResp(null)
    setTranscript('')
    regradeRef.current = false
    const cur = session.questions[qIndex]
    const nxt = session.questions[next]!
    const bridge = cur ? ROUND_BRIDGE[session.mode][`${roundOf(cur.difficulty)}-${roundOf(nxt.difficulty)}`] : undefined
    setQIndex(next)
    setPhase('question')
    // bridge + question in ONE utterance so it flows like natural speech
    voice.speak(bridge ? `${bridge} ${nxt.prompt}` : nxt.prompt, session.level, () => {
      if (autoListenRef.current || pendingListenRef.current) {
        pendingListenRef.current = false
        beginListening()
      }
    })
  }, [session, qIndex, finishPanel, voice, beginListening])

  const exitPanel = useCallback(() => {
    voice.stop()
    rec.cancel()
    if (session) {
      void fetch(`/api/soc/interview/room?session=${session.id}`, { method: 'DELETE' }).catch(() => {})
    }
    setSession(null)
    setReport(null)
    setFollowUp(null)
    setLastResp(null)
    setPhase('idle')
  }, [session, voice, rec])

  const answerNow = useCallback(() => {
    if (voice.speaking || voice.loading) {
      pendingListenRef.current = true
      voice.stop()
      return
    }
    beginListening()
  }, [voice, beginListening])

  const typeInstead = useCallback(() => {
    if (rec.state === 'listening') rec.cancel()
    voice.stop()
    if (!typedMode) setTranscript('')
    setTypedMode(true)
    setPhase('review')
  }, [rec, voice, typedMode])

  const copyShare = useCallback(() => {
    if (!report) return
    try {
      void navigator.clipboard.writeText(report.shareText)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch { /* clipboard blocked */ }
  }, [report])

  /* ---------------- derived ---------------- */

  const card = LEVEL_CARDS.find((c) => c.level === (session?.level ?? level))!
  const curMode: PanelMode = session?.mode ?? mode
  const isLast = session ? qIndex >= session.questions.length - 1 : false
  const subtitle =
    phase === 'intro' ? (session?.persona.intro ?? '')
      : phase === 'question' && followUp != null ? followUp
        : phase === 'question' || phase === 'listening' || phase === 'transcribing' || phase === 'review' || phase === 'grading' || phase === 'graded'
          ? (q?.prompt ?? '')
          : ''

  /* ---------------- render ---------------- */

  if (phase === 'idle' || phase === 'starting') {
    return (
      <div className="space-y-4">
        <Confetti fire={confetti} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-zinc-100">
              <Mic className="h-5 w-5 text-cyan-300" /> Interview Room — Voice Panels
            </h1>
            <p className="text-xs text-zinc-500">
              Pick the job level you are preparing for, choose your format — knowledge or hands-on — and sit the panel. The AI interviewer talks, you answer out loud.
            </p>
          </div>
        </div>

        {error ? (
          <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs text-red-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {error}
          </div>
        ) : null}

        {/* level cards — v32 job-prep: choose the JOB level you are preparing for */}
        <div className="flex items-center gap-2 px-1">
          <Briefcase className="h-3.5 w-3.5 text-cyan-300" />
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Which job are you preparing for?</span>
          <span className="h-px flex-1 bg-zinc-800" />
          <span className="text-[10px] text-zinc-600">the panel mirrors the real interview for that level</span>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {LEVEL_CARDS.map((c) => (
            <button
              key={c.level}
              onClick={() => setLevel(c.level)}
              className={cn(
                'glass-card card-hover rounded-xl border p-4 text-left transition-all',
                level === c.level ? cn(c.ring, 'ring-1 ring-cyan-400/30') : 'border-zinc-800/60 hover:border-zinc-700',
              )}
            >
              <div className="flex items-center justify-between">
                <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider', c.chipBg)}>{c.title}</span>
                {stats ? <span className="font-mono text-[10px] text-zinc-500">{(stats.byLevel[c.level] ?? 0) + (stats.handsOn?.byLevel[c.level] ?? 0)} Qs</span> : null}
              </div>
              <div className="mt-2 text-sm font-semibold text-zinc-100">{c.role}</div>
              <div className="mt-0.5 text-[10px] font-medium leading-snug text-zinc-400">{c.jobLine}</div>
              <div className={cn('mt-0.5 text-[10px] font-medium', c.text)}>{c.persona}</div>
              <p className="mt-1.5 text-[11px] leading-snug text-zinc-500">{c.desc}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {c.focus.map((f) => (
                  <span key={f} className="rounded bg-zinc-800/70 px-1.5 py-0.5 text-[9px] font-medium text-zinc-400">{f}</span>
                ))}
              </div>
            </button>
          ))}
        </div>

        {/* v32 format selector — knowledge panel or hands-on investigation */}
        <div className="flex items-center gap-2 px-1">
          <SearchCheck className="h-3.5 w-3.5 text-amber-300" />
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Interview format</span>
          <span className="h-px flex-1 bg-zinc-800" />
          <span className="text-[10px] text-zinc-600">both formats run basic → advanced, with spoken follow-ups</span>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {MODE_OPTIONS.map((m) => (
            <button
              key={m.key}
              onClick={() => setMode(m.key)}
              className={cn(
                'glass-card card-hover rounded-xl border p-4 text-left transition-all',
                mode === m.key ? cn(m.activeCls, 'ring-1 ring-cyan-400/30') : 'border-zinc-800/60 hover:border-zinc-700',
              )}
            >
              <div className="flex items-center gap-2.5">
                <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border', mode === m.key ? m.iconCls : 'border-zinc-800 bg-zinc-900/60 text-zinc-500')}>
                  <m.icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-zinc-100">{m.label}</div>
                  <div className="text-[10px] font-medium text-zinc-500">{m.tagline}</div>
                </div>
                {mode === m.key ? <Check className="ml-auto h-4 w-4 shrink-0 text-cyan-300" /> : null}
              </div>
              <p className="mt-2 text-[11px] leading-snug text-zinc-500">{m.desc}</p>
            </button>
          ))}
        </div>

        {/* length + begin */}
        <div className="glass-card flex flex-wrap items-center gap-3 rounded-xl px-4 py-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-cyan-300" />
            <span className="text-xs font-semibold text-zinc-300">Panel length</span>
          </div>
          <div className="flex gap-1">
            {LENGTH_OPTIONS.map((o) => (
              <button
                key={o.key}
                onClick={() => setLengthKey(o.key)}
                title={o.desc}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  lengthKey === o.key ? 'bg-cyan-400 text-zinc-950' : 'glass-inset border border-zinc-800/60 text-zinc-400 hover:text-zinc-200',
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-3">
            {stats ? (
              <span className="hidden font-mono text-[10px] text-zinc-500 sm:block">
                bank: {stats.total} knowledge + {stats.handsOn?.total ?? 0} hands-on Qs · L1 {(stats.byLevel.L1 ?? 0) + (stats.handsOn?.byLevel.L1 ?? 0)} / L2 {(stats.byLevel.L2 ?? 0) + (stats.handsOn?.byLevel.L2 ?? 0)} / L3 {(stats.byLevel.L3 ?? 0) + (stats.handsOn?.byLevel.L3 ?? 0)}
              </span>
            ) : null}
            <Button size="sm" className="press h-9 bg-cyan-400 text-xs font-bold text-zinc-950 hover:bg-cyan-300" onClick={() => void startPanel()} disabled={phase === 'starting'}>
              {phase === 'starting' ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Mic className="mr-1.5 h-4 w-4" />}
              {phase === 'starting' ? 'Seating the panel…' : 'Begin voice panel'}
            </Button>
          </div>
        </div>

        <p className="text-center text-[11px] text-zinc-600">
          <Volume2 className="mr-1 inline h-3.5 w-3.5" /> The interviewer speaks — answer with your microphone. Your answer sends itself when you stop speaking.
          <Keyboard className="mx-1 inline h-3.5 w-3.5" /> No mic? Typed input is one click away. Hands-on cases walk the real investigation, query by query.
        </p>

        {/* history */}
        {history.length ? (
          <Panel title={<span className="flex items-center gap-2"><History className="h-4 w-4 text-cyan-400" /> Previous panels</span>}>
            <div className="space-y-1.5">
              {history.map((h) => (
                <div key={h.id} className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/40 px-3 py-2">
                  <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold', LEVEL_CARDS.find((c) => c.level === h.level)?.chipBg)}>{h.level}</span>
                  <span className={cn('rounded px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider', h.mode === 'hands-on' ? 'bg-amber-500/15 text-amber-300' : 'bg-zinc-800 text-zinc-500')}>{h.mode === 'hands-on' ? 'hands-on' : 'knowledge'}</span>
                  <span className={cn('font-mono text-sm font-bold', h.avgScore >= 85 ? 'text-emerald-400' : h.avgScore >= 70 ? 'text-cyan-300' : h.avgScore >= 50 ? 'text-amber-400' : 'text-red-400')}>{h.avgScore}%</span>
                  <span className="text-[10px] text-zinc-500">{h.questionCount} questions · {fmtElapsed(h.durationSec)} · {h.voiceUsed ? 'voice' : 'typed'}</span>
                  <span className="ml-auto font-mono text-[9px] text-zinc-600">{new Date(h.completedAt).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          </Panel>
        ) : null}
      </div>
    )
  }

  if (phase === 'report' && report) {
    const tone = report.verdict.tone
    const vIcon = tone === 'good' ? <ShieldCheck className="h-4 w-4 text-emerald-400" />
      : tone === 'ok' ? <Sparkles className="h-4 w-4 text-cyan-300" />
        : tone === 'warn' ? <AlertTriangle className="h-4 w-4 text-amber-400" />
          : <XCircle className="h-4 w-4 text-red-400" />
    return (
      <div className="space-y-4">
        <Confetti fire={confetti} />
        <div className="glass-card rounded-xl p-6 text-center">
          <div className="flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] text-cyan-300">
            {vIcon} Panel verdict — {report.level} · {MODE_LABEL[report.mode]}
          </div>
          <div className={cn('mt-1 font-mono text-5xl font-black', report.avg >= 85 ? 'text-emerald-400' : report.avg >= 70 ? 'text-cyan-300' : report.avg >= 50 ? 'text-amber-400' : 'text-red-400')}>
            {report.avg}%
          </div>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-zinc-400">{report.verdict.line}</p>
          <p className="mt-1 font-mono text-[10px] text-zinc-600">
            {report.answered}/{report.count} answered · {fmtElapsed(report.durationSec)} · {report.voiceUsed ? 'voice answers' : 'typed answers'}
          </p>
        </div>

        {report.perTrack.length ? (
          <Panel title={<span className="flex items-center gap-2"><User className="h-4 w-4 text-cyan-400" /> Performance by track</span>}>
            <div className="space-y-2">
              {report.perTrack.map((t) => (
                <div key={t.track} className="flex items-center gap-3">
                  <span className="w-36 shrink-0 truncate text-[11px] font-medium text-zinc-300">{t.label}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className={cn('h-full rounded-full transition-all duration-700', t.avg >= 80 ? 'bg-emerald-400' : t.avg >= 55 ? 'bg-cyan-400' : t.avg >= 40 ? 'bg-amber-400' : 'bg-red-400')}
                      style={{ width: `${t.avg}%` }}
                    />
                  </div>
                  <span className="w-10 text-right font-mono text-xs font-bold text-zinc-400">{t.avg}%</span>
                </div>
              ))}
            </div>
          </Panel>
        ) : null}

        <Panel title={<span className="flex items-center gap-2"><Mic className="h-4 w-4 text-cyan-400" /> Transcript</span>}>
          <div className="space-y-2.5">
            {graded.map((g, i) => (
              <div key={g.questionId} className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 font-mono text-[9px] font-bold text-cyan-400">Q{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] leading-snug text-zinc-400">{g.prompt}</p>
                    <p className="mt-1.5 border-l-2 border-zinc-700 pl-2 text-[11px] leading-relaxed text-zinc-300">{g.answer}</p>
                    {g.followUp ? (
                      <div className="mt-1.5">
                        <p className="text-[10px] italic leading-snug text-amber-300/80">↳ {g.followUp.text}</p>
                        {g.followUp.answer ? <p className="mt-1 border-l-2 border-amber-500/30 pl-2 text-[11px] leading-relaxed text-zinc-300">{g.followUp.answer}</p> : null}
                      </div>
                    ) : null}
                  </div>
                  <span className={cn('shrink-0 font-mono text-sm font-bold', g.score >= 80 ? 'text-emerald-400' : g.score >= 55 ? 'text-yellow-400' : 'text-red-400')}>{g.score}</span>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <div className="flex flex-wrap justify-center gap-2">
          <Button size="sm" className="press h-9 bg-cyan-400 text-xs font-bold text-zinc-950 hover:bg-cyan-300" onClick={() => { setPhase('idle'); setReport(null) }}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Run another panel
          </Button>
          <Button size="sm" variant="outline" className="press h-9 border-zinc-700 bg-zinc-900 text-xs hover:border-cyan-400/50 hover:text-cyan-300" onClick={copyShare}>
            {copied ? <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-400" /> : <Copy className="mr-1.5 h-3.5 w-3.5" />} {copied ? 'Copied' : 'Copy result card'}
          </Button>
          {/* v33: full transcript + scores as a Markdown report */}
          <Button size="sm" variant="outline" className="press h-9 border-zinc-700 bg-zinc-900 text-xs hover:border-cyan-400/50 hover:text-cyan-300"
            onClick={() => downloadText(
              `interview-${report.level}-${new Date().toISOString().slice(0, 10)}.md`,
              interviewReportMd(
                {
                  level: report.level,
                  persona: session?.persona?.name ?? 'SOC panel',
                  avg: report.avg,
                  count: report.count,
                  answered: report.answered,
                  durationSec: report.durationSec,
                  voiceUsed: report.voiceUsed,
                  verdict: report.verdict.line,
                },
                graded.map((g) => ({ prompt: g.prompt, answer: g.answer, score: g.score, feedback: g.feedback, followUp: g.followUp })),
              ),
              'text/markdown;charset=utf-8',
            )}>
            <FileText className="mr-1.5 h-3.5 w-3.5" /> Download report
          </Button>
        </div>
      </div>
    )
  }

  /* ---------------- live room ---------------- */

  return (
    <div className="space-y-4">
      <Confetti fire={confetti} />

      {/* room header */}
      <div className="glass-card flex flex-wrap items-center gap-3 rounded-xl px-4 py-2.5">
        <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider', card.chipBg)}>{session?.level}</span>
        <span className={cn('rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider', curMode === 'hands-on' ? 'bg-amber-500/15 text-amber-300' : 'bg-zinc-800 text-zinc-400')}>
          {MODE_LABEL[curMode]}
        </span>
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-zinc-200">{session?.persona.name}</div>
          <div className="truncate text-[9px] text-zinc-500">{session?.persona.role}</div>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span className="font-mono text-[10px] text-zinc-500">
            Q{Math.min(qIndex + 1, session?.count ?? 1)}/{session?.count} · {fmtElapsed(elapsed)}
          </span>
          <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-zinc-500" title="Automatically start listening when the interviewer finishes speaking">
            <input type="checkbox" checked={autoListen} onChange={(e) => setAutoListen(e.target.checked)} className="h-3 w-3 accent-cyan-400" />
            auto-listen
          </label>
          <Button size="sm" variant="outline" className="press h-7 border-zinc-700 bg-zinc-900 text-[10px] hover:border-red-400/50 hover:text-red-300" onClick={exitPanel}>
            <PhoneOff className="mr-1 h-3 w-3" /> Leave
          </Button>
        </div>
      </div>

      {/* progress chips, segmented by technical round */}
      {session ? (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {([1, 2, 3] as const).map((r) => {
              const qs = session.questions.filter((qq) => roundOf(qq.difficulty) === r)
              if (!qs.length) return null
              const active = q ? roundOf(q.difficulty) === r : roundOf(session.questions[Math.min(qIndex, session.questions.length - 1)]!.difficulty) === r
              const doneCount = qs.filter((qq) => graded.find((g) => g.questionId === qq.id)).length
              return (
                <span
                  key={r}
                  className={cn(
                    'rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors',
                    active ? 'border-cyan-400/50 bg-cyan-400/10 text-cyan-300' : 'border-zinc-800 text-zinc-600',
                  )}
                >
                  Round {r} · {ROUND_META[curMode][qs[0]!.difficulty]?.label ?? qs[0]!.difficulty} · {doneCount}/{qs.length}
                </span>
              )
            })}
          </div>
          <div className="flex gap-1">
            {session.questions.map((qq, i) => {
              const g = graded.find((x) => x.questionId === qq.id)
              const gapBefore = i > 0 && roundOf(qq.difficulty) !== roundOf(session.questions[i - 1]!.difficulty)
              return (
                <div
                  key={qq.id}
                  title={`${qq.trackLabel} · ${DIFF_LABEL[qq.difficulty] ?? qq.difficulty}`}
                  className={cn(
                    'h-1.5 flex-1 rounded-full transition-colors',
                    i > 0 && gapBefore ? 'ml-2' : '',
                    g ? (g.score >= 80 ? 'bg-emerald-400' : g.score >= 55 ? 'bg-yellow-400' : 'bg-red-400') : i === qIndex ? 'bg-cyan-400/60' : 'bg-zinc-800',
                  )}
                />
              )
            })}
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs text-red-300">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {error}
        </div>
      ) : null}

      {/* the stage */}
      <div className="glass-card overflow-hidden rounded-xl">
        <div className="grid gap-0 md:grid-cols-[1fr_auto]">
          {/* interviewer side */}
          <div className="border-b border-zinc-800/60 p-5 md:border-b-0 md:border-r">
            <div className="flex items-start gap-4">
              <div className={cn('glass-inset relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border', card.ring, voice.speaking && 'animate-pulse')}>
                <span className={cn('font-mono text-lg font-black', card.text)}>{(session?.persona.name ?? 'P').split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                {voice.speaking ? (
                  <span className="absolute -bottom-1 left-1/2 flex -translate-x-1/2 items-end gap-0.5">
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} className="w-0.5 rounded-full bg-cyan-400" style={{ height: `${4 + (i % 2) * 4}px`, animation: `pulse 0.9s ${i * 0.15}s ease-in-out infinite` }} />
                    ))}
                  </span>
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Interviewer</span>
                  {voice.speaking ? <Volume2 className="h-3 w-3 text-cyan-300" /> : null}
                  {voice.unavailable ? <span className="rounded bg-amber-500/10 px-1 text-[9px] font-semibold text-amber-300">voice off — read the subtitles</span> : null}
                </div>
                <p className="mt-1 min-h-[4.5rem] text-sm font-medium leading-relaxed text-zinc-100">
                  {subtitle ? <Typed key={subtitle} text={subtitle} /> : <span className="text-zinc-600">…</span>}
                </p>
                {q && phase !== 'intro' ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-zinc-800/80 px-1.5 py-0.5 text-[9px] font-semibold text-zinc-400">{q.trackLabel}</span>
                    <span className="rounded bg-cyan-400/10 px-1.5 py-0.5 text-[9px] font-semibold text-cyan-300">{DIFF_LABEL[curMode][q.difficulty] ?? q.difficulty}</span>
                    <span className="text-[9px] text-zinc-600">{SRC_LABEL[q.source] ?? q.source}</span>
                    {followUp ? <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">follow-up</span> : null}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {/* candidate side */}
          <div className="flex flex-col items-center justify-center gap-2 p-5 md:w-52">
            <div
              className={cn(
                'relative flex h-20 w-20 items-center justify-center rounded-full border transition-all duration-100',
                phase === 'listening'
                  ? 'border-cyan-400/50 bg-cyan-400/10'
                  : phase === 'transcribing'
                    ? 'border-zinc-600 bg-zinc-800/50'
                    : 'border-zinc-800 bg-zinc-900/60',
              )}
              style={phase === 'listening' ? { transform: `scale(${1 + rec.level * 0.14})` } : undefined}
            >
              <Mic className={cn('h-8 w-8 transition-colors', phase === 'listening' ? 'text-cyan-300' : 'text-zinc-600')} />
              {phase === 'listening' ? <span className="absolute inset-0 animate-ping rounded-full border border-cyan-400/20" aria-hidden /> : null}
            </div>
            <div className="text-center">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                {phase === 'intro' || phase === 'question' ? 'your turn is coming'
                  : phase === 'listening' ? (rec.speechStarted ? 'listening… speak your answer' : 'listening… start speaking')
                    : phase === 'transcribing' ? 'catching your words…'
                      : phase === 'grading' ? 'sending to the panel…'
                        : phase === 'review' ? 'review your answer'
                          : phase === 'graded' ? 'answer delivered'
                            : 'you'}
              </div>
              {phase === 'listening' ? (
                <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                  {fmtElapsed(rec.elapsedSec)} · {rec.speechStarted ? 'sends itself after a pause' : 'silence is fine'}
                </div>
              ) : null}
              {phase === 'transcribing' || phase === 'grading' ? (
                <div className="mt-0.5 font-mono text-[10px] text-zinc-500">no typing needed</div>
              ) : null}
            </div>
            {/* the panel "hears" you — live caption of the spoken answer */}
            {(phase === 'transcribing' || phase === 'grading' || phase === 'graded') && transcript.trim() ? (
              <div className="w-full rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-2 text-left">
                <div className="text-[8px] font-bold uppercase tracking-[0.2em] text-cyan-400/80">You said</div>
                <p className="mt-0.5 line-clamp-3 text-[10px] leading-snug text-zinc-300">{transcript}</p>
              </div>
            ) : null}
          </div>
        </div>

        {/* control deck */}
        <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800/60 bg-zinc-950/30 px-4 py-3">
          {phase === 'question' || phase === 'intro' ? (
            <>
              {phase === 'intro' ? (
                <Button size="sm" className="press h-9 bg-cyan-400 text-xs font-bold text-zinc-950 hover:bg-cyan-300" onClick={() => voice.stop()} disabled={voice.loading}>
                  <ChevronRight className="mr-1.5 h-3.5 w-3.5" /> Skip intro
                </Button>
              ) : (
                <Button size="sm" className="press h-9 bg-cyan-400 text-xs font-bold text-zinc-950 hover:bg-cyan-300" onClick={answerNow} disabled={voice.loading}>
                  <Mic className="mr-1.5 h-3.5 w-3.5" /> {voice.speaking ? 'Interrupt & answer' : 'Answer now'}
                </Button>
              )}
              {phase === 'question' && q ? (
                <Button size="sm" variant="outline" className="press h-9 border-zinc-700 bg-zinc-900 text-xs hover:border-cyan-400/50 hover:text-cyan-300" onClick={() => speakQuestion(q, qIndex, followUp != null)} disabled={voice.loading}>
                  <Volume2 className="mr-1.5 h-3.5 w-3.5" /> Repeat
                </Button>
              ) : null}
              {phase === 'question' && followUp ? (
                <Button size="sm" variant="outline" className="press h-9 border-amber-500/40 bg-zinc-900 text-xs text-amber-300 hover:border-amber-400/60" onClick={() => void skipFollowUp()}>
                  <SkipForward className="mr-1.5 h-3.5 w-3.5" /> Skip follow-up
                </Button>
              ) : null}
              <Button size="sm" variant="ghost" className="h-9 text-xs text-zinc-500 hover:text-zinc-300" onClick={typeInstead}>
                <Keyboard className="mr-1.5 h-3.5 w-3.5" /> Type instead
              </Button>
            </>
          ) : null}

          {phase === 'listening' ? (
            <>
              <Button size="sm" className="press h-9 bg-cyan-400 text-xs font-bold text-zinc-950 hover:bg-cyan-300" onClick={() => void rec.stop()}>
                <Send className="mr-1.5 h-3.5 w-3.5" /> Done speaking
              </Button>
              <Button size="sm" variant="outline" className="press h-9 border-zinc-700 bg-zinc-900 text-xs hover:border-red-400/50 hover:text-red-300" onClick={() => { rec.cancel(); setPhase('question') }}>
                <MicOff className="mr-1.5 h-3.5 w-3.5" /> Discard
              </Button>
            </>
          ) : null}

          {phase === 'review' ? (
            <span className="font-mono text-[10px] text-zinc-500">
              {typedMode ? 'typed answer' : 'voice transcript — edit any misheard words, then submit'}
            </span>
          ) : null}

          <span className="ml-auto font-mono text-[9px] text-zinc-600">
            {voice.error ? 'voice unavailable' : 'mic + speakers required for the full experience'}
          </span>
        </div>
      </div>

      {/* recorder error */}
      {rec.error ? (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-300">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {rec.error}
        </div>
      ) : null}

      {/* review card — typed fallback, ASR failure, or transcript fix */}
      {phase === 'review' ? (
        <Panel
          title={
            <span className="flex items-center gap-2">
              <span className={cn('rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider', followUp ? 'bg-amber-500/15 text-amber-300' : 'bg-cyan-400/10 text-cyan-300')}>
                {followUp ? 'your follow-up answer' : 'your answer'}
              </span>
              {!typedMode ? <span className="text-[9px] text-zinc-600">from your voice</span> : null}
              {regradeRef.current ? <span className="rounded bg-amber-500/10 px-1.5 text-[9px] font-semibold text-amber-300">re-grade</span> : null}
            </span>
          }
        >
          <div className="space-y-3">
            {followUp ? <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-2.5 text-xs italic leading-relaxed text-amber-200/90">{followUp}</p> : null}
            <Textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              rows={5}
              autoFocus
              placeholder="Your spoken answer appears here — fix any misheard words, or type your answer…"
              className="border-zinc-700 bg-zinc-900/70 text-sm leading-relaxed placeholder:text-zinc-600 focus-visible:ring-cyan-400/40"
            />
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] text-zinc-600">
                {regradeRef.current ? 'corrected transcript — the panel re-grades this answer' : `${transcript.trim().split(/\s+/).filter(Boolean).length} words · graded on evidence, structure and honesty`}
              </span>
              <div className="flex gap-2">
                {!typedMode ? (
                  <Button size="sm" variant="outline" className="press h-8 border-zinc-700 bg-zinc-900 text-xs hover:border-cyan-400/50 hover:text-cyan-300" onClick={beginListening}>
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Redo
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" className="press h-8 border-zinc-700 bg-zinc-900 text-xs hover:border-cyan-400/50 hover:text-cyan-300" onClick={() => { setTypedMode(false); setPhase('question') }}>
                    <Mic className="mr-1.5 h-3.5 w-3.5" /> Use mic instead
                  </Button>
                )}
                <Button size="sm" className="press h-8 bg-cyan-400 text-xs font-bold text-zinc-950 hover:bg-cyan-300" disabled={transcript.trim().length < 3} onClick={submitAnswer}>
                  <Send className="mr-1.5 h-3.5 w-3.5" /> {regradeRef.current ? 'Re-grade this answer' : 'Submit to the panel'}
                </Button>
              </div>
            </div>
          </div>
        </Panel>
      ) : null}

      {/* graded card */}
      {phase === 'graded' && lastResp ? (
        <div className={cn('rounded-xl border p-4', lastResp.score >= 80 ? 'border-emerald-500/30 bg-emerald-500/5' : lastResp.score >= 55 ? 'border-yellow-500/30 bg-yellow-500/5' : 'border-red-500/30 bg-red-500/5')}>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className={cn('font-mono text-3xl font-black leading-none', lastResp.score >= 80 ? 'text-emerald-400' : lastResp.score >= 55 ? 'text-yellow-400' : 'text-red-400')}>{lastResp.score}</span>
              <span className="text-[10px] uppercase tracking-wider text-zinc-500">/ 100 · {lastResp.aiScored ? 'AI panel' : 'rubric'}</span>
            </div>
            <div className="ml-auto flex gap-2">
              <Button size="sm" className="press h-8 bg-cyan-400 text-xs font-bold text-zinc-950 hover:bg-cyan-300" onClick={nextQuestion}>
                {isLast ? 'See the verdict' : 'Next question'} <ChevronRight className="ml-0.5 h-3 w-3" />
              </Button>
            </div>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-zinc-300">{lastResp.feedback}</p>
          <details className="group mt-2">
            <summary className="cursor-pointer text-[10px] font-semibold text-cyan-300/80 hover:text-cyan-300">What a strong answer contains</summary>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">{lastResp.goodAnswer}</p>
          </details>
          {(() => {
            const item = graded.find((g) => g.questionId === q?.id)
            // a transcript fix is offered while no follow-up answer is stacked
            // on top (that would entangle the merged score)
            const canFix = item && !item.followUp?.answer && lastResp.score < 100
            if (!canFix) return null
            return (
              <button
                onClick={fixTranscript}
                className="mt-2.5 flex items-center gap-1.5 text-[10px] font-semibold text-zinc-500 transition-colors hover:text-cyan-300"
              >
                <Keyboard className="h-3 w-3" /> Misheard a word? Fix the transcript — the panel re-grades it.
              </button>
            )
          })()}
        </div>
      ) : null}

      {/* follow-up pending card (first score while the probe is open) */}
      {phase === 'question' && followUp && lastResp ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
          <div className="flex items-center gap-2 text-[10px] font-semibold text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5" /> First answer scored {lastResp.score} — the panel digs in
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">{lastResp.feedback}</p>
        </div>
      ) : null}

      {/* live transcript of earlier answers */}
      {graded.length && phase !== 'graded' ? (
        <Panel title={<span className="flex items-center gap-2"><User className="h-4 w-4 text-cyan-400" /> Transcript so far</span>}>
          <div className="space-y-2">
            {graded.map((g, i) => (
              <div key={g.questionId} className="flex items-start gap-2 rounded-lg border border-zinc-800 bg-zinc-900/40 p-2.5">
                <span className="mt-0.5 font-mono text-[9px] font-bold text-cyan-400">Q{i + 1}</span>
                <p className="min-w-0 flex-1 text-[10px] leading-relaxed text-zinc-500">
                  <span className="text-zinc-600">{g.prompt.slice(0, 110)}{g.prompt.length > 110 ? '…' : ''} </span>
                  <span className="text-zinc-300">— “{g.answer.slice(0, 160)}{g.answer.length > 160 ? '…' : ''}”</span>
                </p>
                <span className={cn('shrink-0 font-mono text-xs font-bold', g.score >= 80 ? 'text-emerald-400' : g.score >= 55 ? 'text-yellow-400' : 'text-red-400')}>{g.score}</span>
              </div>
            ))}
          </div>
        </Panel>
      ) : null}

      {/* empty transcript guard */}
      {!session ? (
        <Panel><EmptyState icon={<Mic className="h-8 w-8" />} title="Panel not found" hint="Start a new interview from the beginning." /></Panel>
      ) : null}
    </div>
  )
}
