'use client'

// ============================================================
// CyberRange SOC — v40 Interview Room: the merged interview
// process. Each level (L1 / L2 / L3) is its own COMPLETE job
// interview with THREE separate rounds, and knowledge +
// hands-on are one continuous flow now:
//   Round 1 — knowledge screen (per-level rapid-fire technical)
//   Round 2 — hands-on investigation lab (per-level live cases)
//   Round 3 — capstone deep-dive (advanced knowledge interleaved
//             with a final hands-on case — the hiring round)
// A round scorecard closes every round before the next opens,
// exactly like a real multi-round interview day.
//
// v40 mic process (the quota-aware redesign): the whole answer
// is recorded locally and uploaded ONCE after the candidate
// stops — zero ASR traffic while speaking (the v39 in-flight
// pipeline tripped the upstream rate limit mid-answer and
// returned "transcription came back empty"). If transcription
// is rate-limited, the recorded audio is KEPT and a single
// "Try again" re-sends it — no re-recording. Spoken leads
// before questions and the LLM-written, answer-referencing
// acknowledgements make the panel feel like a conversation
// with a senior human interviewer, not a quiz tape.
//
// NOTE: this module must never import interview-bank* — the
// bank (goodAnswer/rubric) is server-only and must not ship
// in the client bundle. Personas/round copy live in the
// client-safe interview-persona.ts instead.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Panel, EmptyState } from '../bits'
import { Confetti, useRevealText } from '../interaction'
import { useInterviewVoice, useVoiceRecorder } from './voice'
import { useLocalAsr } from './local-asr'
import { AiButton, AiPanel, useAiTask } from '../ai/ai-kit'
import type {  InterviewCoachData  } from '@/lib/soc/ai-task-types'
import { cn } from '@/lib/utils'
import { interviewReportMd, downloadText } from '@/lib/soc/report-export'
import { PERSONA_COPY, ROUND_SPECS, PROCESS_LENGTHS, processTotal, roundMix, type RoundKind } from '@/lib/soc/interview-persona'
import {
  Mic, MicOff, RotateCcw, Keyboard, Send, PhoneOff, Volume2, User, ShieldCheck,
  Sparkles, AlertTriangle, XCircle, Clock, Copy, Check, ChevronRight, History, Loader2, SkipForward, FileText,
  Briefcase, MessagesSquare, SearchCheck, Award,
} from 'lucide-react'

/* ---------------- client-side process constants (no bank import) ---------------- */

type Level = 'L1' | 'L2' | 'L3'
type ExperienceBand = 'fresher' | 'junior' | 'mid' | 'senior'

interface BandOption {
  key: ExperienceBand
  label: string
  years: string
  blurb: string
}

/** Client-safe mirror of the public band DTO metadata (no mix/rubric).
 *  Canonical labels from GET /api/soc/interview/room?view=stats override these. */
const BAND_META_CLIENT: Record<ExperienceBand, BandOption> = {
  fresher: {
    key: 'fresher',
    label: 'Fresher / Intern',
    years: '0 – 1 yrs',
    blurb: 'First SOC seat: warms up on basics, guides through the lab, and caps the capstone at intermediate.',
  },
  junior: {
    key: 'junior',
    label: 'Junior (1 – 2 yrs)',
    years: '1 – 2 yrs',
    blurb: 'Some queue time logged: basic-to-intermediate screen, ramping lab, and advanced capstone mix.',
  },
  mid: {
    key: 'mid',
    label: 'Mid-level (2 – 5 yrs)',
    years: '2 – 5 yrs',
    blurb: 'Independent case ownership expected: intermediate floor with advanced cases carrying half the process.',
  },
  senior: {
    key: 'senior',
    label: 'Senior (5+ yrs)',
    years: '5+ yrs',
    blurb: 'Advanced material across every round, advanced-only capstone, no basic warm-up crutches.',
  },
}

const BAND_KEYS_BY_LEVEL: Record<Level, ExperienceBand[]> = {
  L1: ['fresher', 'junior'],
  L2: ['mid'],
  L3: ['senior'],
}

function isExperienceBand(v: unknown): v is ExperienceBand {
  return v === 'fresher' || v === 'junior' || v === 'mid' || v === 'senior'
}

const LEVEL_CARDS: Array<{
  level: Level
  title: string
  role: string
  /** v38 job-prep framing: the hiring titles this level maps to. */
  jobLine: string
  desc: string
  focus: string[]
  ring: string
  text: string
  chipBg: string
}> = [
  {
    level: 'L1',
    title: 'L1 interview',
    role: 'SOC Analyst — Tier 1 · Entry Level',
    jobLine: 'Hiring titles: SOC Analyst L1 · Security Analyst · Cyber Defense (Entry)',
    desc: 'The complete entry-level interview: technical screen on fundamentals, the hands-on triage lab with live alerts, then the judgment & escalation panel.',
    focus: ['Fundamentals', 'Alert triage', 'Hands-on lab', 'Escalation', 'Judgment'],
    ring: 'border-sd-mint/40',
    text: 'text-sd-mint-text',
    chipBg: 'bg-sd-mint/15 text-sd-mint-text border-sd-mint/30',
  },
  {
    level: 'L2',
    title: 'L2 interview',
    role: 'Incident Investigator — Tier 2 · Mid-Level',
    jobLine: 'Hiring titles: Incident Responder · SOC Analyst L2 · Threat Investigator',
    desc: 'The complete mid-level interview: investigation screen, the hands-on case lab (scope → pivots → containment), then the senior judgment panel.',
    focus: ['Investigations', 'Lateral movement', 'Hands-on cases', 'Forensics', 'Judgment'],
    ring: 'border-sd-sevhigh-btn/40',
    text: 'text-sd-sevhigh',
    chipBg: 'bg-sd-sevhigh-btn/15 text-sd-sevhigh border-sd-sevhigh-btn/30',
  },
  {
    level: 'L3',
    title: 'L3 interview',
    role: 'Threat Hunter / Detection Engineer — Tier 3 · Senior',
    jobLine: 'Hiring titles: Senior SOC Analyst · Threat Hunter · Detection Engineer',
    desc: 'The complete senior interview: methodology screen, the hunt & detection lab built live, then the principal deep-dive that decides the hire.',
    focus: ['Hunt design', 'Detection engineering', 'Hands-on lab', 'C2 tradecraft', 'Program'],
    ring: 'border-sd-cobalt/40',
    text: 'text-sd-cobalt-fixed-text',
    chipBg: 'bg-sd-cobalt/15 text-sd-cobalt-fixed-text border-sd-cobalt/30',
  },
]

/** Round-kind presentation (color chip + icon). The round NAMES and briefs
 *  come from ROUND_SPECS — the same source the server assembles panels from. */
const KIND_META: Record<RoundKind, { chip: string; icon: typeof Mic; label: string }> = {
  knowledge: { chip: 'bg-sd-cobalt-deep/15 text-sd-cobalt-text border-sd-cobalt-deep/30', icon: MessagesSquare, label: 'knowledge' },
  'hands-on': { chip: 'bg-sd-sevhigh/15 text-sd-sevhigh border-sd-sevhigh/30', icon: SearchCheck, label: 'hands-on' },
  capstone: { chip: 'bg-sd-cobalt-mid/15 text-sd-cobalt-fixed-text border-sd-cobalt-mid/30', icon: Award, label: 'capstone' },
}

/** Spoken round-closing lines, by level and round key (safe copy). */
const ROUND_CLOSE: Record<Level, Record<string, string>> = {
  L1: { screen: 'That closes the technical screen.', lab: 'That closes the hands-on lab.' },
  L2: { screen: 'That closes the investigation screen.', lab: 'That closes the case lab.' },
  L3: { screen: 'That closes the methodology screen.', lab: 'That closes the hunt and detection lab.' },
}

/** v40 conversational leads — short human transitions spoken BEFORE a
 *  question (never before the first question, never before a round bridge,
 *  which already carries its own transition). Deterministic per question
 *  index so the TTS prefetch key matches what is actually spoken. */
const QUESTION_LEADS = [
  'Alright — next one.',
  'Okay, let us keep going.',
  'Good. Now this.',
  'Moving on.',
  'Here is another.',
  'Next question.',
  'Let me push a little deeper.',
  'Same drill, new topic.',
  'Carry that energy into this one.',
  'Right — on to the next.',
]

/** Spoken bridges into the next round — one utterance with the next
 *  question so the process flows like natural speech. */
const ROUND_BRIDGE: Record<Level, Record<string, string>> = {
  L1: {
    'screen-lab':
      'Nice work. Now the part I enjoy most — the hands-on lab. I will put real alerts in front of you; walk me through exactly what you do at the console, out loud, step by step.',
    'lab-capstone':
      'Good hands. Last round now — the judgment panel. This is where the hire gets decided: escalations, close calls, and how you finish the job. Take your time.',
  },
  L2: {
    'screen-lab':
      'Solid. Now the hands-on case lab — real cases, live consoles. Walk me through your scope, your pivots, your artifacts, in order, with the why at every step.',
    'lab-capstone':
      'Good work on the bench. Last round — the senior judgment panel. Ransomware calls, cloud identity, stakeholders while everything is on fire. Show me the judgment.',
  },
  L3: {
    'screen-lab':
      'Right. Now the hunt and detection lab — we build together, live. Hypotheses, telemetry, validation, measurement. Whiteboard thinking allowed.',
    'lab-capstone':
      'Strong hands. Last round — the principal deep-dive. Evasion tradecraft, program leadership, the decisions that decide the hire. Push back where you disagree.',
  },
}

const DIFF_LABEL: Record<RoundKind, Record<string, string>> = {
  knowledge: { basic: 'warm-up', intermediate: 'core', advanced: 'deep dive' },
  'hands-on': { basic: 'case · warm-up', intermediate: 'case · core', advanced: 'case · deep dive' },
  capstone: { basic: 'warm-up', intermediate: 'core', advanced: 'deep dive' },
}

const SRC_LABEL: Record<string, string> = {
  guide: 'from your L1 guide',
  playbook: 'from your playbook',
  field: 'field-tested',
  resume: 'from your resume',
}

const MODE_HISTORY_LABEL: Record<string, string> = {
  process: '3-round process',
  knowledge: 'knowledge panel',
  'hands-on': 'hands-on lab',
}

/* ---------------- types (wire DTOs) ---------------- */

interface QPub {
  id: string
  prompt: string
  track: string
  trackLabel: string
  difficulty: string
  source: string
  /** 0-based round index this question belongs to. */
  round: number
  kind: RoundKind
}

interface RoundPub {
  key: string
  label: string
  kind: RoundKind
  brief: string
  count: number
}

interface SessionPub {
  id: string
  level: Level
  length: string
  count: number
  persona: { name: string; role: string; intro: string }
  band?: BandOption
  /** v78: public resume summary when the panel was started with one */
  resume: {
    name: string | null
    title: string | null
    years: number | null
    tools: string[]
    certs: string[]
    skills: string[]
    resumeQuestionCount: number
  } | null
  rounds: RoundPub[]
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
  round?: number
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

interface RoundScoreRow {
  round: number
  label: string
  kind: RoundKind
  avg: number
  n: number
}

interface RunReport {
  id: string
  level: Level
  band?: { key: string; label: string }
  length: string
  avg: number
  perRound: RoundScoreRow[]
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
  mode: string
  band?: string | null
  avgScore: number
  durationSec: number
  voiceUsed: boolean
  completedAt: string
  questionCount: number
}

type Phase =
  | 'idle' | 'starting' | 'intro' | 'question'
  | 'listening' | 'transcribing' | 'review' | 'grading' | 'graded' | 'round-break' | 'report'

/** Re-typing subtitle line (remounts per text via key). */
function Typed({ text }: { text: string }) {
  const t = useRevealText(text, 12)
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
  // v222 P0-3: session-live document flag — active while the interview
  // is actually running (started..report) so the heads-up rail stays
  // silent through the session. Presentation-only coordination.
  useEffect(() => {
    const live = phase !== 'idle' && phase !== 'starting'
    if (live) document.documentElement.setAttribute('data-session-live', 'interview')
    else document.documentElement.removeAttribute('data-session-live')
    return () => document.documentElement.removeAttribute('data-session-live')
  }, [phase])
  const [level, setLevel] = useState<Level>('L1')
  // v124: selected experience band (tunes difficulty mix + rubric calibration, never count)
  const [band, setBand] = useState<ExperienceBand>('fresher')
  const [bandCatalog, setBandCatalog] = useState<Partial<Record<Level, Array<{ key: ExperienceBand; label: string }>>>>({})
  // 'deep' = the FULL PROCESS (4 screen · 3 lab cases · 2+2 capstone) — the designed interview, on by default
  const [lengthKey, setLengthKey] = useState('deep')

  const handleLevelChange = useCallback((nextLevel: Level) => {
    setLevel(nextLevel)
    setBand((prev) => {
      const serverKeys = bandCatalog[nextLevel]?.map((b) => b.key)
      const allowed = serverKeys?.length ? serverKeys : BAND_KEYS_BY_LEVEL[nextLevel]
      return allowed.includes(prev) ? prev : allowed[0]!
    })
  }, [bandCatalog])
  const [session, setSession] = useState<SessionPub | null>(null)
  const [qIndex, setQIndex] = useState(0)
  const [transcript, setTranscript] = useState('')
  const [typedMode, setTypedMode] = useState(false)
  const [graded, setGraded] = useState<GradedItem[]>([])
  const [lastResp, setLastResp] = useState<AnswerResp | null>(null)
  const [followUp, setFollowUp] = useState<string | null>(null)
  const [report, setReport] = useState<RunReport | null>(null)
  // v47: AI interview coach — the post-report drill plan, coached from the
  // score SHAPE only (no question or answer content crosses the gateway)
  const coach = useAiTask<InterviewCoachData>('interview-coach')
  const [stats, setStats] = useState<{
    total: number
    byLevel: Record<string, number>
    bySource: Record<string, number>
    bandsByLevel?: Record<string, { basic: number; intermediate: number; advanced: number }>
    handsOn?: { total: number; byLevel: Record<string, number>; bandsByLevel?: Record<string, { basic: number; intermediate: number; advanced: number }> }
  } | null>(null)
  const [history, setHistory] = useState<HistoryRow[]>([])
  const [error, setError] = useState<string | null>(null)
  /* v78 resume layer: the candidate's uploaded resume file + the parsed
   * summary echoed back by the server when the panel starts. */
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [resumePasted, setResumePasted] = useState('')
  const [resumeOpen, setResumeOpen] = useState(false)
  const [autoListen, setAutoListen] = useState(true)
  const [elapsed, setElapsed] = useState(0)
  const [confetti, setConfetti] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  /** the round that just closed (round-break screen) */
  const [breakRound, setBreakRound] = useState(0)

  const voiceUsedRef = useRef(false)
  const startedAtRef = useRef(0)
  const autoListenRef = useRef(autoListen)
  const pendingListenRef = useRef(false)
  const busyRef = useRef(false)
  /** set when the current review/edit came from "fix the transcript" — the
   *  next submit re-grades instead of double-answering. */
  const regradeRef = useRef(false)
  /** v40: the last recorded take's audio, kept while its transcription is
   *  pending/failed so "Try transcription again" can re-send it without
   *  forcing the candidate to re-record. */
  const pendingAudioRef = useRef<string | null>(null)
  const [retryInSec, setRetryInSec] = useState<number | null>(null)

  const voice = useInterviewVoice()
  const rec = useVoiceRecorder()
  // v203: the local streaming engine runs ALONGSIDE the WAV recorder —
  // live captions while speaking + a zero-quota transcript fallback
  const localAsr = useLocalAsr()
  const [voiceCheck, setVoiceCheck] = useState<{ aiConfigured: boolean; model: string; asrState: string } | null>(null)
  /** v203: latest local-transcript text, mirrored into a ref so the
   *  quota-rescue paths inside transcribeTake read fresh text without
   *  re-creating the callback on every caption. */
  const localFinalRef = useRef('')
  useEffect(() => { localFinalRef.current = localAsr.snapshot.final }, [localAsr.snapshot.final])

  /** late-bound so runGrading can chain into listening regardless of order */
  const beginListeningRef = useRef<() => void>(() => {})

  useEffect(() => { autoListenRef.current = autoListen }, [autoListen])

  // v203: one free read-only call on mount — the Open Skydive-style
  // voice connection test (config + chat model + ASR bucket health)
  useEffect(() => {
    let alive = true
    fetch('/api/soc/interview/voice-check', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (alive && j?.ok) setVoiceCheck({ aiConfigured: !!j.aiConfigured, model: j.chat?.model ?? 'sdk-default', asrState: j.asr?.state ?? 'unknown' })
      })
      .catch(() => {})
    return () => { alive = false }
  }, [])

  const q = session?.questions[qIndex] ?? null

  /* ---------------- data loads ---------------- */

  const loadIdle = useCallback(async () => {
    try {
      const [s, h] = await Promise.all([
        fetch('/api/soc/interview/room?view=stats', { cache: 'no-store' }).then((r) => r.json()),
        fetch('/api/soc/interview/room?view=history', { cache: 'no-store' }).then((r) => r.json()),
      ])
      if (s?.ok) {
        setStats(s.stats)
        const rawBands = s.bandsByLevel as Record<string, Array<{ key: string; label: string }>> | undefined
        if (rawBands && typeof rawBands === 'object') {
          const parsed: Partial<Record<Level, Array<{ key: ExperienceBand; label: string }>>> = {}
          for (const lvl of ['L1', 'L2', 'L3'] as Level[]) {
            const list = rawBands[lvl]
            if (Array.isArray(list)) {
              const valid = list
                .filter((entry): entry is { key: ExperienceBand; label: string } => isExperienceBand(entry?.key) && typeof entry?.label === 'string')
              if (valid.length) parsed[lvl] = valid
            }
          }
          setBandCatalog(parsed)
        }
      }
      if (h?.ok) setHistory(h.runs ?? [])
    } catch { /* idle screen degrades gracefully */ }
  }, [])

  useEffect(() => { if (phase === 'idle') void loadIdle() }, [phase, loadIdle])

  // v38: while the candidate reads the idle screen, pre-render the chosen
  // interviewer's welcome audio — pressing Begin speaks instantly
  useEffect(() => {
    if (phase === 'idle' && voiceCheck?.aiConfigured) voice.prefetch(PERSONA_COPY[level].intro, level)
  }, [level, phase, voice, voiceCheck?.aiConfigured])

  // session timer
  useEffect(() => {
    if (!session || phase === 'idle' || phase === 'report') return
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000)), 1000)
    return () => clearInterval(t)
  }, [session, phase])

  /* ---------------- flow helpers ---------------- */

  /** The exact utterance for question `idx` (bridge + prompt when it opens a
   *  new round, conversational lead otherwise). Used for BOTH prefetch and
   *  speak so the cache always hits. */
  const lineForIndex = useCallback(
    (idx: number): string | null => {
      if (!session) return null
      if (idx < 0 || idx >= session.questions.length) return null
      const nxt = session.questions[idx]!
      if (idx === 0) return nxt.prompt
      const cur = session.questions[idx - 1]
      if (cur && nxt.round > cur.round) {
        const fromKey = session.rounds[cur.round]?.key ?? 'screen'
        const toKey = session.rounds[nxt.round]?.key ?? 'lab'
        const bridge = ROUND_BRIDGE[session.level]?.[`${fromKey}-${toKey}`]
        return bridge ? `${bridge} ${nxt.prompt}` : nxt.prompt
      }
      // same-round question: a short human lead, then the prompt
      const lead = QUESTION_LEADS[idx % QUESTION_LEADS.length]!
      return `${lead} ${nxt.prompt}`
    },
    [session],
  )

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
          }, 'question')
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
          // v46: acks are quick conversational interjections — spoken a touch
          // faster than questions, the way a panelist actually responds
          voice.speak(j.ack ?? 'Noted. Let us move on.', session.level, undefined, 'ack')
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

  /* ---------------- v40: one-take, one-upload transcription ----------------
   * The recorder captures the WHOLE answer locally and hands back a single
   * conditioned WAV when the take ends. It is POSTed to the ASR route
   * exactly once — the SERVER splits long takes into ≤ 28 s parts and paces
   * them against the measured upstream quota (see src/lib/soc/asr-quota.ts).
   * Success auto-submits to grading like finishing a sentence across the
   * desk; rate-limit or empty results keep the audio for a one-tap retry. */

  /** take guard — discard results from a discarded/cancelled take */
  const takeIdRef = useRef(0)
  const [asrBusy, setAsrBusy] = useState(false)

  const resetTake = useCallback(() => {
    takeIdRef.current += 1
    pendingAudioRef.current = null
    setRetryInSec(null)
    setAsrBusy(false)
  }, [])

  /** POST the finished take's audio to the ASR route — ONE request; the
   *  server owns segmentation + quota pacing. Hard 4-minute timeout so a
   *  hung request can never wedge the flow. */
  const postTranscribe = useCallback(async (
    wavBase64: string,
  ): Promise<{ ok?: boolean; text?: string; code?: string; message?: string; parts?: { total: number; done: number; failed: number }; retryInSec?: number } | null> => {
    const ctl = new AbortController()
    const to = setTimeout(() => ctl.abort(), 240_000)
    try {
      const r = await fetch('/api/soc/interview/transcribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ audio_base64: wavBase64 }),
        signal: ctl.signal,
      })
      return (await r.json().catch(() => null)) as { ok?: boolean; text?: string; code?: string; message?: string; parts?: { total: number; done: number; failed: number }; retryInSec?: number } | null
    } catch {
      return null
    } finally {
      clearTimeout(to)
    }
  }, [])

  /** Transcribe a finished take and route the outcome. Shared by the live
   *  take path and the "Try transcription again" retry button. */
  const transcribeTake = useCallback(
    (wavBase64: string, myTake: number) => {
      setAsrBusy(true)
      void postTranscribe(wavBase64).then((j) => {
        if (takeIdRef.current !== myTake) return // a newer take owns the flow
        setAsrBusy(false)
        const text = (j?.text ?? '').trim()
        if (j?.ok && text.length >= 3) {
          // the whole answer transcribed — it submits itself, exactly like
          // finishing a sentence in a face-to-face interview
          pendingAudioRef.current = null
          setRetryInSec(null)
          voiceUsedRef.current = true
          setTranscript(text)
          setTypedMode(false)
          const rg = regradeRef.current
          regradeRef.current = false
          void runGradingRef.current(text, rg)
          return
        }
        if (j?.ok && text.length > 0 && (j.parts?.failed ?? 0) > 0) {
          // a part failed but most of the answer survived — let the
          // candidate review/edit instead of auto-submitting a hole
          setError('part of the answer could not be transcribed — check the text, then submit')
          setTranscript(text)
          setTypedMode(false)
          setPhase('review')
          return
        }
        if (j && j.ok === false && j.code === 'quota') {
          // v203 rescue: the local streaming engine captured a transcript
          // while the candidate spoke — the cloud bucket cooling down no
          // longer costs the take. Kept for review, not auto-submitted:
          // local fidelity is good but the cloud remains authoritative.
          const lt = localFinalRef.current.trim()
          if (lt.length >= 3) {
            setError('cloud transcription is cooling down — your live local captions were kept; edit if needed, then submit')
            pendingAudioRef.current = null
            setRetryInSec(null)
            setTranscript(lt)
            setTypedMode(false)
            setPhase('review')
            return
          }
          // rate-limited upstream — the audio is KEPT; retry in a minute
          // or type. Never lose a candidate's spoken answer to a quota.
          setError(j.message ?? 'the transcription service needs a moment — try again shortly')
          pendingAudioRef.current = wavBase64
          setRetryInSec(j.retryInSec ?? 60)
          setTypedMode(true)
          setTranscript('')
          setPhase('review')
          return
        }
        // v46: SERVICE-LEVEL failure (route 502 / network drop / hard
        // timeout → j is null). This is NOT an empty result — the audio was
        // fine but the service never answered, so the copy must say that
        // (not "came back empty") and never blame the candidate's speech.
        // The take is kept: the retry button re-sends it once the service
        // recovers, with no countdown promise.
        // v57: when the server says AI is not configured, show its setup
        // guidance — the #1 downloaded-copy failure, fixable in one minute.
        if (j?.code === 'not-configured' && j.message) {
          const lt = localFinalRef.current.trim()
          if (lt.length >= 3) {
            // v203: even with the cloud unconfigured, a local engine keeps
            // the voice interview alive — the transcript lands for review
            setError('cloud AI is not configured — your live local captions were kept; edit if needed, then submit')
            pendingAudioRef.current = null
            setRetryInSec(null)
            setTranscript(lt)
            setTypedMode(false)
            setPhase('review')
            return
          }
          setError(j.message)
          pendingAudioRef.current = wavBase64
          setRetryInSec(null)
          setTypedMode(true)
          setTranscript('')
          setPhase('review')
          return
        }
        if (!j || j.ok === false) {
          const lt = localFinalRef.current.trim()
          if (lt.length >= 3) {
            // v203: the service never answered but the local captions did
            setError('transcription service did not answer — your live local captions were kept; edit if needed, then submit')
            pendingAudioRef.current = null
            setRetryInSec(null)
            setTranscript(lt)
            setTypedMode(false)
            setPhase('review')
            return
          }
          setError('transcription unavailable — type your answer instead')
          pendingAudioRef.current = wavBase64
          setRetryInSec(null)
          setTypedMode(true)
          setTranscript('')
          setPhase('review')
          return
        }
        if (text.length > 0) {
          // very short but non-empty — treat as reviewable
          setTranscript(text)
          setTypedMode(false)
          setPhase('review')
          return
        }
        // empty result — the service heard nothing usable. The audio is
        // kept for a retry, typed input opens, and re-recording is one
        // tap away — the candidate is never stuck. v203: local captions,
        // if any, rescue the take first.
        {
          const lt = localFinalRef.current.trim()
          if (lt.length >= 3) {
            setError('cloud transcription came back empty — your live local captions were kept; edit if needed, then submit')
            pendingAudioRef.current = null
            setRetryInSec(null)
            setTranscript(lt)
            setTypedMode(false)
            setPhase('review')
            return
          }
        }
        setError('transcription came back empty — type or re-record your answer')
        pendingAudioRef.current = wavBase64
        setRetryInSec(60)
        setTypedMode(true)
        setTranscript('')
        setPhase('review')
      })
    },
    [postTranscribe],
  )

  const beginListening = useCallback(() => {
    if (rec.state !== 'idle') return
    // NOTE: regradeRef is intentionally NOT reset here — a fresh take after
    // "fix the transcript" is still a correction of the same graded answer.
    setTranscript('')
    setTypedMode(false)
    resetTake()
    setPhase('listening')
    // v203: stream local captions for the whole take (live "you said" +
    // zero-quota fallback). The engine no-ops cleanly where unsupported.
    localAsr.reset()
    localAsr.start()
    const myTake = takeIdRef.current
    rec.start({
      autoStop: true,
      onFinish: (info, reason) => {
        // close the local stream FIRST so its final caption lands before
        // any rescue path reads it
        localAsr.stop()
        if (takeIdRef.current !== myTake) return
        if (reason === 'fail') {
          // mic denied/absent — drop straight into typed input, never hang
          setTypedMode(true)
          setTranscript('')
          setPhase('review')
          return
        }
        if (reason === 'cancel' || !info) {
          setPhase('question')
          return
        }
        if (reason === 'nospeech' || !info.take) {
          // the VAD never armed — no point spending an ASR call on silence
          setError('no speech detected — speak up and try again, or type your answer')
          setPhase('review')
          setTypedMode(true)
          setTranscript('')
          return
        }
        // the take is closed — ONE upload, server-paced
        setPhase('transcribing')
        transcribeTake(info.take.wavBase64, myTake)
      },
    })
  }, [rec, resetTake, transcribeTake, localAsr.reset, localAsr.start, localAsr.stop])

  useEffect(() => { beginListeningRef.current = beginListening }, [beginListening])

  /** Ask the current question out loud. The NEXT line's audio is prefetched
   *  the moment this one starts, so the process never sits in dead air. */
  const speakQuestion = useCallback(
    (idx: number, isFollowUp = false) => {
      if (!session) return
      const question = session.questions[idx]!
      if (!isFollowUp) setQIndex(idx)
      setPhase('question')
      const text = isFollowUp ? question.prompt : (lineForIndex(idx) ?? question.prompt)
      voice.speak(text, session.level, () => {
        if (autoListenRef.current || pendingListenRef.current) {
          pendingListenRef.current = false
          beginListeningRef.current()
        }
      })
      // prefetch the following question (skipping ahead over round boundaries)
      if (!isFollowUp) {
        const nextIdx = idx + 1
        if (nextIdx < session.questions.length) {
          const nx = session.questions[nextIdx]!
          const cur = session.questions[idx]!
          // if the next line crosses a round boundary, prefetch the plain
          // prompt now and the bridge utterance at the round-break screen
          voice.prefetch(nx.round > cur.round ? nx.prompt : (lineForIndex(nextIdx) ?? nx.prompt), session.level)
        }
      }
    },
    [session, voice, lineForIndex],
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
    setBreakRound(0)
    regradeRef.current = false
    voiceUsedRef.current = false
    setPhase('starting')
    try {
      // v78: resume upload travels as multipart when a file (or pasted
      // resume text) is on the desk — same start endpoint, richer panel.
      const hasResume = !!resumeFile || resumePasted.trim().length >= 40
      let r: Response
      if (hasResume) {
        const fd = new FormData()
        fd.set('type', 'start')
        fd.set('level', level)
        fd.set('length', lengthKey)
        fd.set('band', band)
        if (resumeFile) fd.set('resume', resumeFile)
        else fd.set('resumeText', resumePasted.trim())
        r = await fetch('/api/soc/interview/room', { method: 'POST', body: fd })
      } else {
        r = await fetch('/api/soc/interview/room', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ type: 'start', level, length: lengthKey, band }),
        })
      }
      const j = (await r.json()) as { ok: boolean; session?: SessionPub; message?: string; warning?: string }
      if (!j.ok || !j.session) {
        setError(j.message ?? 'could not start the interview')
        setPhase('idle')
        return
      }
      // resume parse hiccups (e.g. a DOCX) surface as a warning — the panel
      // still runs bank-only, the candidate is told why
      if (j.warning) setError(j.warning)
      setSession(j.session)
      startedAtRef.current = Date.now()
      setPhase('intro')
      // the intro was prefetched on the idle screen — speak instantly
      voice.speak(j.session.persona.intro, level, () => {
        speakQuestionRef.current(0)
      })
    } catch {
      setError('could not reach the panel — try again')
      setPhase('idle')
    } finally {
      busyRef.current = false
    }
  }, [level, lengthKey, band, voice, resumeFile, resumePasted])

  const speakQuestionRef = useRef<(idx: number, isFollowUp?: boolean) => void>(() => {})
  useEffect(() => { speakQuestionRef.current = speakQuestion }, [speakQuestion])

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
    voice.speak('Understood — let us move on.', session.level, undefined, 'bridge')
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
        setError(j.message ?? 'could not close the interview')
      }
    } catch {
      setError('could not close the interview')
    } finally {
      busyRef.current = false
    }
  }, [session, loadIdle])

  /** Advance from the graded answer. Opens the next question, or the
   *  round-break scorecard when the round just ended, or the report. */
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
    if (cur && nxt.round > cur.round) {
      // round boundary — show the scorecard before the next round opens
      setBreakRound(cur.round)
      setPhase('round-break')
      // v46: round closes/bridges are deliberate transitions — slower pace
      voice.speak(ROUND_CLOSE[session.level]?.[session.rounds[cur.round]?.key ?? 'screen'] ?? 'That closes the round.', session.level, undefined, 'bridge')
      // prefetch the full bridge + first question of the next round NOW
      const fromKey = session.rounds[cur.round]?.key ?? 'screen'
      const toKey = session.rounds[nxt.round]?.key ?? 'lab'
      const bridge = ROUND_BRIDGE[session.level]?.[`${fromKey}-${toKey}`]
      const line = bridge ? `${bridge} ${nxt.prompt}` : nxt.prompt
      voice.prefetch(line, session.level)
      return
    }
    setQIndex(next)
    setPhase('question')
    const line = lineForIndex(next) ?? nxt.prompt
    voice.speak(line, session.level, () => {
      if (autoListenRef.current || pendingListenRef.current) {
        pendingListenRef.current = false
        beginListeningRef.current()
      }
    })
    // prefetch one ahead
    const aheadIdx = next + 1
    if (aheadIdx < session.questions.length) {
      const ahead = session.questions[aheadIdx]!
      const curN = session.questions[next]!
      voice.prefetch(ahead.round > curN.round ? ahead.prompt : (lineForIndex(aheadIdx) ?? ahead.prompt), session.level)
    }
  }, [session, qIndex, finishPanel, voice, lineForIndex])

  /** From the round-break scorecard into the next round: the bridge + first
   *  question in ONE utterance (prefetched — starts instantly). */
  const continueToNextRound = useCallback(() => {
    if (!session) return
    const next = qIndex + 1
    const nxt = session.questions[next]
    if (!nxt) {
      void finishPanel()
      return
    }
    setLastResp(null)
    setTranscript('')
    regradeRef.current = false
    setQIndex(next)
    setPhase('question')
    const line = lineForIndex(next) ?? nxt.prompt
    voice.speak(line, session.level, () => {
      if (autoListenRef.current || pendingListenRef.current) {
        pendingListenRef.current = false
        beginListeningRef.current()
      }
    })
    const aheadIdx = next + 1
    if (aheadIdx < session.questions.length) {
      const ahead = session.questions[aheadIdx]!
      voice.prefetch(ahead.round > nxt.round ? ahead.prompt : (lineForIndex(aheadIdx) ?? ahead.prompt), session.level)
    }
  }, [session, qIndex, finishPanel, voice, lineForIndex])

  const exitPanel = useCallback(() => {
    voice.stop()
    rec.cancel()
    resetTake()
    if (session) {
      void fetch(`/api/soc/interview/room?session=${session.id}`, { method: 'DELETE' }).catch(() => {})
    }
    setSession(null)
    setReport(null)
    setFollowUp(null)
    setLastResp(null)
    setPhase('idle')
  }, [session, voice, rec, resetTake])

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
    resetTake()
    voice.stop()
    if (!typedMode) setTranscript('')
    setTypedMode(true)
    setPhase('review')
  }, [rec, voice, typedMode, resetTake])

  /** v40: re-send the KEPT audio to the ASR route — for quota cool-downs
   *  and transient empty results. No re-recording needed. */
  const retryTranscription = useCallback(() => {
    const wav = pendingAudioRef.current
    if (!wav || asrBusy) return
    setError(null)
    setPhase('transcribing')
    transcribeTake(wav, takeIdRef.current)
  }, [asrBusy, transcribeTake])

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
  const curRoundIdx = session && q ? q.round : breakRound
  const curRoundPub = session?.rounds[curRoundIdx] ?? null
  const isLast = session ? qIndex >= session.questions.length - 1 : false
  const subtitle =
    phase === 'intro' ? (session?.persona.intro ?? '')
      : phase === 'round-break' ? (breakRound >= 0 ? (ROUND_CLOSE[session?.level ?? level]?.[session?.rounds[breakRound]?.key ?? 'screen'] ?? '') : '')
        : phase === 'question' && followUp != null ? followUp
          : phase === 'question' || phase === 'listening' || phase === 'transcribing' || phase === 'review' || phase === 'grading' || phase === 'graded'
            ? (q?.prompt ?? '')
            : ''

  /** per-round scores so far (for the round-break scorecard) */
  const roundScores = useCallback(
    (roundIdx: number): { avg: number; n: number; total: number } => {
      if (!session) return { avg: 0, n: 0, total: 0 }
      const qs = session.questions.filter((qq) => qq.round === roundIdx)
      const scores = qs
        .map((qq) => graded.find((g) => g.questionId === qq.id)?.score)
        .filter((x): x is number => typeof x === 'number')
      return {
        avg: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
        n: scores.length,
        total: qs.length,
      }
    },
    [session, graded],
  )

  /* ---------------- render ---------------- */

  if (phase === 'idle' || phase === 'starting') {
    const selLen = PROCESS_LENGTHS.find((p) => p.key === lengthKey) ?? PROCESS_LENGTHS[1]!
    const selMix = roundMix(level, selLen.key)
    return (
      <div className="space-y-4">
        <Confetti fire={confetti} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-sd-ink">
              <Mic className="h-5 w-5 text-sd-cobalt-text" /> Interview Room — the 3-round process
            </h1>
            <p className="text-xs text-sd-sec-mid">
              Pick the job level you are preparing for. Each level runs its own complete interview — and the questions ramp like a real company interview: Round 1 opens with the basics of EVERY topic area, the hands-on lab climbs from warm-up cases to hard ones, and the capstone is the advanced hiring round. No random topic shuffling — one difficulty band at a time, in interview order. The AI interviewer talks, you answer out loud.
            </p>
          </div>
        </div>

        {error ? (
          <div className="flex items-center gap-2 rounded-lg border border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5 px-3 py-2 text-xs text-sd-sevcrit">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {error}
          </div>
        ) : null}

        {/* level cards — each level is its own multi-round interview */}
        <div className="flex items-center gap-2 px-1">
          <Briefcase className="h-3.5 w-3.5 text-sd-cobalt-text" />
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-sd-sec-mid">Which job are you preparing for?</span>
          <span className="h-px flex-1 bg-sd-line" />
          <span className="text-[10px] text-sd-sec-dim">each level is a separate 3-round interview</span>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {LEVEL_CARDS.map((c) => (
            <button
              key={c.level}
              onClick={() => handleLevelChange(c.level)}
              className={cn(
                'border border-sd-line bg-sd-surface transition-colors hover:border-sd-sec-dim rounded-xl border p-4 text-left transition-all',
                level === c.level ? cn(c.ring, 'ring-1 ring-sd-cobalt-deep/30') : 'border-sd-line/60 hover:border-sd-line-soft',
              )}
            >
              <div className="flex items-center justify-between">
                <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider', c.chipBg)}>{c.title}</span>
                {stats ? <span className="font-mono text-[10px] text-sd-sec-mid">{(stats.byLevel[c.level] ?? 0) + (stats.handsOn?.byLevel[c.level] ?? 0)} Qs</span> : null}
              </div>
              <div className="mt-2 text-sm font-semibold text-sd-ink">{c.role}</div>
              <div className="mt-0.5 text-[10px] font-medium leading-snug text-sd-sec">{c.jobLine}</div>
              <div className={cn('mt-0.5 text-[10px] font-medium', c.text)}>{PERSONA_COPY[c.level].name} · 3 rounds</div>
              <p className="mt-1.5 text-[11px] leading-snug text-sd-sec-mid">{c.desc}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {c.focus.map((f) => (
                  <span key={f} className="rounded bg-sd-line/70 px-1.5 py-0.5 text-[9px] font-medium text-sd-sec">{f}</span>
                ))}
              </div>
            </button>
          ))}
        </div>

        {/* v124: experience band selector — tunes difficulty mix & rubric calibration, never question count */}
        {(() => {
          const levelBands: BandOption[] = (bandCatalog[level]?.length
            ? bandCatalog[level]!.map((b) => ({
                ...BAND_META_CLIENT[b.key],
                label: b.label,
              }))
            : BAND_KEYS_BY_LEVEL[level].map((k) => BAND_META_CLIENT[k]))
          const selectedBand = levelBands.find((b) => b.key === band) ?? levelBands[0]!
          return (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-sd-line bg-sd-surface px-4 py-3">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-sd-cobalt-text" />
                <span className="text-xs font-semibold text-sd-sec-strong">Experience band</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {levelBands.map((b) => {
                  const active = selectedBand.key === b.key
                  return (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setBand(b.key)}
                      aria-pressed={active}
                      className={cn(
                        'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                        active
                          ? 'bg-sd-cobalt-deep text-sd-base'
                          : 'border border-sd-line/60 bg-sd-surface2 text-sd-sec hover:border-sd-cobalt-deep/40 hover:text-sd-ink-2',
                      )}
                    >
                      {b.label}
                      {b.years && !b.label.includes(b.years) ? (
                        <span className="ml-1.5 font-mono text-[9px] font-medium opacity-75">{b.years}</span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
              <span className="text-[11px] leading-snug text-sd-sec-mid sm:ml-auto sm:max-w-md sm:text-right">
                {selectedBand.blurb}
              </span>
            </div>
          )
        })()}

        {/* the selected level's round plan — knowledge + hands-on, merged */}
        <div className="flex items-center gap-2 px-1">
          <Award className="h-3.5 w-3.5 text-sd-cobalt-fixed-text" />
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-sd-sec-mid">
            The {level} interview process — 3 separate rounds
          </span>
          <span className="h-px flex-1 bg-sd-line" />
          <span className="text-[10px] text-sd-sec-dim">knowledge and hands-on merged into one flow · scorecard between rounds</span>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {ROUND_SPECS[level].map((r, i) => {
            const km = KIND_META[r.kind]
            const bands = stats?.bandsByLevel?.[level]
            const hoBands = stats?.handsOn?.bandsByLevel?.[level]
            const countLine =
              r.kind === 'knowledge'
                ? `${selMix.r1} question${selMix.r1 === 1 ? '' : 's'}`
                : r.kind === 'hands-on'
                  ? `${selMix.r2} live case${selMix.r2 === 1 ? '' : 's'}`
                  : `${selMix.r3k} question${selMix.r3k === 1 ? '' : 's'} + ${selMix.r3h} capstone case${selMix.r3h === 1 ? '' : 's'}`
            const poolLine =
              r.kind === 'knowledge'
                ? bands
                  ? `the basics of everything — one warm-up per topic area, walked in interview order, from a pool of ${bands.basic} basic ${level} questions · fresh sample every run`
                  : 'the basics of everything — one warm-up per topic area, walked in interview order · fresh sample every run'
                : r.kind === 'hands-on'
                  ? stats?.handsOn?.byLevel?.[level]
                    ? `sampled from ${stats.handsOn.byLevel[level]} live ${level} cases — climbs warm-up → core → advanced, in order, every run`
                    : 'sampled from the live-case bank — climbs warm-up → core → advanced, in order, every run'
                  : bands && hoBands
                    ? `the hiring round — ${bands.advanced} advanced ${level} questions × ${hoBands.advanced} advanced cases, interleaved`
                    : 'the hiring round — advanced questions interleaved with advanced cases'
            return (
              <div key={r.key} className={cn('border border-sd-line bg-sd-surface relative rounded-xl border p-4', i === 0 ? 'border-sd-line/60' : 'border-sd-line/60')}>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg border', km.chip)}>
                      <km.icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-sd-sec">Round {i + 1}</span>
                  </span>
                  <span className={cn('rounded border px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider', km.chip)}>{km.label}</span>
                </div>
                <div className="mt-2 text-sm font-semibold text-sd-ink">{r.label}</div>
                <p className="mt-1 text-[11px] leading-snug text-sd-sec-mid">{r.brief}</p>
                <div className="mt-2 font-mono text-[11px] font-bold text-sd-sec-strong">{countLine}</div>
                <div className="mt-0.5 text-[10px] leading-snug text-sd-sec-dim">{poolLine}</div>
              </div>
            )
          })}
        </div>

        {/* v78: resume desk — upload before the panel; questions derived from
            it are merged into the rounds (claim deep-dive in the screen,
            tool question in the lab, record reconciliation in the capstone) */}
        <div className="border border-sd-line bg-sd-surface rounded-xl p-4">
          <div className="flex flex-wrap items-center gap-2">
            <FileText className="h-4 w-4 text-sd-sevhigh" />
            <span className="text-xs font-semibold text-sd-ink-2">Resume desk</span>
            <span className="rounded border border-sd-sevhigh/30 bg-sd-sevhigh/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh">optional</span>
            <span className="text-[11px] text-sd-sec-mid">real panels read your resume before you walk in — upload it and the interviewer will quote it back at you</span>
            <button
              onClick={() => setResumeOpen((v) => !v)}
              className="ml-auto rounded-lg border border-sd-line/60 px-2.5 py-1 text-[11px] font-semibold text-sd-sec hover:text-sd-ink-2"
            >
              {resumeOpen ? 'Hide' : resumeFile || resumePasted.trim().length >= 40 ? 'Edit resume' : 'Add resume'}
            </button>
          </div>

          {(resumeFile || resumePasted.trim().length >= 40) && !resumeOpen ? (
            <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-sd-mint/25 bg-sd-mint/5 px-3 py-2">
              <Check className="h-3.5 w-3.5 text-sd-mint" />
              <span className="text-[11px] text-sd-mint-text">
                {resumeFile
                  ? `${resumeFile.name} (${Math.max(1, Math.round(resumeFile.size / 1024))} KB) on the desk`
                  : 'pasted resume on the desk'}
              </span>
              <span className="text-[10px] text-sd-sec-mid">— the panel will ask about your claims, your tools and, at L2/L3, how the resume squares with your simulation record</span>
              <button
                onClick={() => { setResumeFile(null); setResumePasted('') }}
                className="ml-auto rounded border border-sd-line-soft px-2 py-0.5 text-[10px] font-semibold text-sd-sec hover:text-sd-sevcrit"
              >
                Remove
              </button>
            </div>
          ) : null}

          {resumeOpen ? (
            <div className="mt-3 space-y-2.5">
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="group flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-sd-line-soft bg-sd-surface/40 px-4 py-5 text-center transition-colors hover:border-sd-cobalt-deep/50">
                  <FileText className="h-5 w-5 text-sd-sec-mid group-hover:text-sd-cobalt-text" />
                  <span className="text-[11px] font-semibold text-sd-sec-strong">Upload resume file</span>
                  <span className="text-[10px] text-sd-sec-dim">PDF or .txt / .md · max 4 MB · parsed server-side, never stored</span>
                  <input
                    type="file"
                    accept=".pdf,.txt,.md,text/plain,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) { setResumeFile(f); setResumeOpen(false) }
                    }}
                  />
                </label>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold text-sd-sec-strong">…or paste the text</span>
                  <Textarea
                    value={resumePasted}
                    onChange={(e) => setResumePasted(e.target.value)}
                    placeholder={'Jordan Reyes\nSOC Analyst — 5+ years\nBuilt Splunk detections · Led phishing IR · CISSP, Security+…'}
                    className="min-h-[88px] flex-1 rounded-xl border border-sd-line bg-sd-surface/60 text-[11px] leading-relaxed text-sd-sec-strong"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setResumeOpen(false)}
                      disabled={resumePasted.trim().length < 40}
                      className="rounded-lg bg-sd-cobalt-deep px-3 py-1.5 text-[11px] font-bold text-sd-base disabled:opacity-40"
                    >
                      Put it on the desk
                    </button>
                    <span className="font-mono text-[9px] text-sd-sec-dim">{resumePasted.trim().length} chars</span>
                  </div>
                </div>
              </div>
              <p className="text-[10px] leading-relaxed text-sd-sec-dim">
                The parser reads your name, title, years, tools, certifications and claim lines (bullets like “built X”, “led Y”). Nothing is saved — the resume lives only in this interview session. DOCX is not parsed: export as PDF or paste the text.
              </p>
            </div>
          ) : null}
        </div>

        {/* length + begin */}
        <div className="border border-sd-line bg-sd-surface flex flex-wrap items-center gap-3 rounded-xl px-4 py-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-sd-cobalt-text" />
            <span className="text-xs font-semibold text-sd-sec-strong">Process length</span>
          </div>
          <div className="flex gap-1">
            {PROCESS_LENGTHS.map((o) => {
              const om = roundMix(level, o.key)
              return (
                <button
                  key={o.key}
                  onClick={() => setLengthKey(o.key)}
                  title={`${om.r1} screen · ${om.r2} lab cases · ${om.r3k}+${om.r3h} capstone · ${o.minutes}`}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                    lengthKey === o.key ? 'bg-sd-cobalt-deep text-sd-base' : 'bg-sd-surface2 border border-sd-line/60 text-sd-sec hover:text-sd-ink-2',
                  )}
                >
                  {o.label}
                  {o.key === 'deep' ? (
                    <span className="ml-1.5 text-[9px] font-bold uppercase tracking-wider opacity-75">the interview</span>
                  ) : (
                    <span className="ml-1.5 text-[9px] font-medium uppercase tracking-wider opacity-60">rehearsal</span>
                  )}
                </button>
              )
            })}
          </div>
          <span className="font-mono text-[10px] text-sd-sec-mid">
            {processTotal(selMix)} items · {selLen.minutes} · ramp: basic → advanced, never shuffled · scorecard between rounds
          </span>
          <div className="ml-auto flex items-center gap-3">
            {stats ? (
              <span className="hidden font-mono text-[10px] text-sd-sec-mid sm:block">
                bank: {stats.total} knowledge + {stats.handsOn?.total ?? 0} hands-on Qs · L1 {(stats.byLevel.L1 ?? 0) + (stats.handsOn?.byLevel.L1 ?? 0)} / L2 {(stats.byLevel.L2 ?? 0) + (stats.handsOn?.byLevel.L2 ?? 0)} / L3 {(stats.byLevel.L3 ?? 0) + (stats.handsOn?.byLevel.L3 ?? 0)}
              </span>
            ) : null}
            <Button size="sm" className="press h-9 bg-sd-cobalt-deep text-xs font-bold text-sd-base hover:bg-sd-cobalt-text" onClick={() => void startPanel()} disabled={phase === 'starting'}>
              {phase === 'starting' ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Mic className="mr-1.5 h-4 w-4" />}
              {phase === 'starting' ? 'Seating the panel…' : 'Begin interview'}
            </Button>
          </div>
        </div>

        <p className="text-center text-[11px] text-sd-sec-dim">
          <Volume2 className="mr-1 inline h-3.5 w-3.5" /> The interviewer speaks — answer with your microphone. Your answer sends itself when you stop speaking.
          <Keyboard className="mx-1 inline h-3.5 w-3.5" /> No mic? Typed input is one click away.
        </p>

        {/* history */}
        {history.length ? (
          <Panel title={<span className="flex items-center gap-2"><History className="h-4 w-4 text-sd-cobalt-deep" /> Previous interviews</span>}>
            <div className="space-y-1.5">
              {history.map((h) => (
                <div key={h.id} className="flex items-center gap-3 rounded-lg border border-sd-line bg-sd-surface/40 px-3 py-2">
                  <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold', LEVEL_CARDS.find((c) => c.level === h.level)?.chipBg)}>{h.level}</span>
                  {h.band ? (
                    <span className="rounded border border-sd-cobalt-deep/25 bg-sd-cobalt-deep/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-sd-cobalt-text">
                      {isExperienceBand(h.band) ? BAND_META_CLIENT[h.band].label : h.band}
                    </span>
                  ) : null}
                  <span className="rounded bg-sd-line px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-sd-sec">{MODE_HISTORY_LABEL[h.mode] ?? h.mode}</span>
                  <span className="font-mono text-[10px] text-sd-sec-mid">{h.avgScore}%</span>
                  <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">{h.questionCount} Qs · {fmtElapsed(h.durationSec)} · {h.voiceUsed ? 'voice' : 'typed'}</span>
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
    const vIcon = tone === 'good' ? <ShieldCheck className="h-4 w-4 text-sd-mint" />
      : tone === 'ok' ? <Sparkles className="h-4 w-4 text-sd-cobalt-text" />
        : tone === 'warn' ? <AlertTriangle className="h-4 w-4 text-sd-sevhigh" />
          : <XCircle className="h-4 w-4 text-sd-sevcrit" />
    return (
      <div className="space-y-4">
        <Confetti fire={confetti} />
        <div className="border border-sd-line bg-sd-surface rounded-xl p-6 text-center">
          <div className="flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] text-sd-cobalt-text">
            {vIcon} Hiring verdict — {report.level}{report.band ? ` · ${report.band.label}` : ''} interview · {report.count} items across 3 rounds
          </div>
          <div className={cn('mt-1 font-mono text-5xl font-black', report.avg >= 85 ? 'text-sd-mint' : report.avg >= 70 ? 'text-sd-cobalt-text' : report.avg >= 50 ? 'text-sd-sevhigh' : 'text-sd-sevcrit')}>
            {report.avg}%
          </div>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-sd-sec">{report.verdict.line}</p>
          <p className="mt-1 font-mono text-[10px] text-sd-sec-dim">
            {report.answered}/{report.count} answered · {fmtElapsed(report.durationSec)} · {report.voiceUsed ? 'voice answers' : 'typed answers'}
          </p>
        </div>

        {/* per-round breakdown — the 3-round process report */}
        {report.perRound.length ? (
          <Panel title={<span className="flex items-center gap-2"><Award className="h-4 w-4 text-sd-cobalt-mid" /> Score by round</span>}>
            <div className="space-y-2">
              {report.perRound.map((r) => {
                const km = KIND_META[r.kind]
                return (
                  <div key={r.round} className="flex items-center gap-3">
                    <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold', km.chip)}>R{r.round}</span>
                    <span className="w-44 shrink-0 truncate text-[11px] font-medium text-sd-sec-strong">{r.label}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-sd-line">
                      <div
                        className={cn('h-full rounded-full transition-all duration-700', r.avg >= 80 ? 'bg-sd-mint' : r.avg >= 55 ? 'bg-sd-cobalt-deep' : r.avg >= 40 ? 'bg-sd-sevhigh' : 'bg-sd-sevcrit')}
                        style={{ width: `${r.n ? r.avg : 0}%` }}
                      />
                    </div>
                    <span className="w-16 text-right font-mono text-xs font-bold text-sd-sec">{r.n ? `${r.avg}%` : '—'}</span>
                  </div>
                )
              })}
            </div>
          </Panel>
        ) : null}

        {report.perTrack.length ? (
          <Panel title={<span className="flex items-center gap-2"><User className="h-4 w-4 text-sd-cobalt-deep" /> Performance by track</span>}>
            <div className="space-y-2">
              {report.perTrack.map((t) => (
                <div key={t.track} className="flex items-center gap-3">
                  <span className="w-36 shrink-0 truncate text-[11px] font-medium text-sd-sec-strong">{t.label}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-sd-line">
                    <div
                      className={cn('h-full rounded-full transition-all duration-700', t.avg >= 80 ? 'bg-sd-mint' : t.avg >= 55 ? 'bg-sd-cobalt-deep' : t.avg >= 40 ? 'bg-sd-sevhigh' : 'bg-sd-sevcrit')}
                      style={{ width: `${t.avg}%` }}
                    />
                  </div>
                  <span className="w-10 text-right font-mono text-xs font-bold text-sd-sec">{t.avg}%</span>
                </div>
              ))}
            </div>
            {/* v47: the coach reads the score shape and drills the weakest track */}
            <div className="mt-4 border-t border-sd-line pt-3">
              <AiButton
                busy={coach.busy}
                label={coach.data ? 'Hide coach' : 'AI coach — drill plan'}
                onClick={() => void (coach.data ? coach.clear() : coach.run({
                  level: report.level,
                  avg: report.avg,
                  count: report.count,
                  answered: report.answered,
                  verdictLine: report.verdict.line,
                  voiceUsed: report.voiceUsed,
                  perTrack: report.perTrack.map((t) => ({ track: t.track, label: t.label, avg: t.avg, n: t.n })),
                }))}
              />
            </div>
            {(coach.data || coach.busy || coach.error) ? (
              <AiPanel
                className="mt-3"
                title="AI interview coach"
                busy={coach.busy}
                error={coach.error}
                onRetry={() => void coach.run({
                  level: report.level,
                  avg: report.avg,
                  count: report.count,
                  answered: report.answered,
                  verdictLine: report.verdict.line,
                  voiceUsed: report.voiceUsed,
                  perTrack: report.perTrack.map((t) => ({ track: t.track, label: t.label, avg: t.avg, n: t.n })),
                })}
                onClose={() => coach.clear()}
                source={coach.source}
              >
                {coach.data ? (
                  <div className="space-y-2.5">
                    <p className="text-[12.5px] font-semibold leading-snug text-sd-ink">{coach.data.read}</p>
                    {coach.data.drills.length ? (
                      <div className="space-y-1.5">
                        {coach.data.drills.map((d, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <span className="mt-px font-mono text-[10px] font-bold text-sd-cobalt-deep">{i + 1}.</span>
                            <p className="text-[12px] leading-snug"><span className="font-semibold text-sd-ink">{d.title}</span> <span className="text-sd-sec-mid">— {d.detail}</span></p>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {coach.data.focus ? <p className="text-[11px] italic text-sd-cobalt-text">Focus: {coach.data.focus}</p> : null}
                  </div>
                ) : null}
              </AiPanel>
            ) : null}
          </Panel>
        ) : null}

        <Panel title={<span className="flex items-center gap-2"><Mic className="h-4 w-4 text-sd-cobalt-deep" /> Transcript</span>}>
          <div className="space-y-2.5">
            {graded.map((g, i) => {
              const gq = session?.questions.find((qq) => qq.id === g.questionId)
              const gRound = gq ? gq.round + 1 : null
              const gKind = gq?.kind
              const showRoundHeader = gRound !== null && (i === 0 || (session?.questions.find((qq) => qq.id === graded[i - 1]!.questionId)?.round ?? 0) + 1 !== gRound)
              return (
                <div key={g.questionId}>
                  {showRoundHeader && gRound ? (
                    <div className="mb-1.5 mt-2 flex items-center gap-2 first:mt-0">
                      <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-sd-sec-mid">Round {gRound} · {session?.rounds[gRound - 1]?.label}</span>
                      <span className="h-px flex-1 bg-sd-line" />
                    </div>
                  ) : null}
                  <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-3">
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 font-mono text-[9px] font-bold text-sd-cobalt-deep">Q{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] leading-snug text-sd-sec">{g.prompt}</p>
                        <p className="mt-1.5 border-l-2 border-sd-line-soft pl-2 text-[11px] leading-relaxed text-sd-sec-strong">{g.answer}</p>
                        {g.followUp ? (
                          <div className="mt-1.5">
                            <p className="text-[10px] italic leading-snug text-sd-sevhigh/80">↳ {g.followUp.text}</p>
                            {g.followUp.answer ? <p className="mt-1 border-l-2 border-sd-sevhigh-btn/30 pl-2 text-[11px] leading-relaxed text-sd-sec-strong">{g.followUp.answer}</p> : null}
                          </div>
                        ) : null}
                      </div>
                      <span className={cn('shrink-0 font-mono text-sm font-bold', g.score >= 80 ? 'text-sd-mint' : g.score >= 55 ? 'text-sd-sevhigh' : 'text-sd-sevcrit')}>{g.score}</span>
                    </div>
                    {gKind ? <div className="mt-1.5"><span className={cn('rounded border px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider', KIND_META[gKind].chip)}>{gKind}</span></div> : null}
                  </div>
                </div>
              )
            })}
          </div>
        </Panel>

        <div className="flex flex-wrap justify-center gap-2">
          <Button size="sm" className="press h-9 bg-sd-cobalt-deep text-xs font-bold text-sd-base hover:bg-sd-cobalt-text" onClick={() => { setPhase('idle'); setReport(null); setSession(null); coach.clear() }}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Run another interview
          </Button>
          <Button size="sm" variant="outline" className="press h-9 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text" onClick={copyShare}>
            {copied ? <Check className="mr-1.5 h-3.5 w-3.5 text-sd-mint" /> : <Copy className="mr-1.5 h-3.5 w-3.5" />} {copied ? 'Copied' : 'Copy result card'}
          </Button>
          {/* v38: full transcript + scores as a Markdown report */}
          <Button size="sm" variant="outline" className="press h-9 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text"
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
                  perRound: report.perRound.map((r) => ({ label: `Round ${r.round} — ${r.label}`, avg: r.avg, n: r.n })),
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
      <div className="border border-sd-line bg-sd-surface flex flex-wrap items-center gap-3 rounded-xl px-4 py-2.5">
        <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider', card.chipBg)}>{session?.level} interview</span>
        {session?.band ? (
          <span className="rounded border border-sd-cobalt-deep/25 bg-sd-cobalt-deep/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-text">
            {session.band.label}
          </span>
        ) : null}
        {curRoundPub ? (
          <span className={cn('rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider', KIND_META[curRoundPub.kind].chip)}>
            Round {curRoundIdx + 1} · {curRoundPub.label}
          </span>
        ) : null}
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-sd-ink-2">{session?.persona.name}</div>
          <div className="truncate text-[9px] text-sd-sec-mid">{session?.persona.role}</div>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span className="font-mono text-[10px] text-sd-sec-mid">
            Q{Math.min(qIndex + 1, session?.count ?? 1)}/{session?.count} · {fmtElapsed(elapsed)}
          </span>
          <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-sd-sec-mid" title="Automatically start listening when the interviewer finishes speaking">
            <input type="checkbox" checked={autoListen} onChange={(e) => setAutoListen(e.target.checked)} className="h-3 w-3 accent-sd-cobalt-deep" />
            auto-listen
          </label>
          <Button size="sm" variant="outline" className="press h-7 border-sd-line-soft bg-sd-surface text-[10px] hover:border-sd-sevcrit/50 hover:text-sd-sevcrit" onClick={exitPanel}>
            <PhoneOff className="mr-1 h-3 w-3" /> Leave
          </Button>
        </div>
      </div>

      {/* round tracker + progress */}
      {session ? (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {session.rounds.map((r, i) => {
              const qs = session.questions.filter((qq) => qq.round === i)
              const active = q ? q.round === i : phase === 'round-break' ? breakRound === i : false
              const doneCount = qs.filter((qq) => graded.find((g) => g.questionId === qq.id)).length
              return (
                <span
                  key={r.key}
                  className={cn(
                    'rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors',
                    active ? KIND_META[r.kind].chip : 'border-sd-line text-sd-sec-dim',
                  )}
                >
                  R{i + 1} · {r.label} · {doneCount}/{qs.length}
                </span>
              )
            })}
            {session.resume && session.resume.resumeQuestionCount > 0 ? (
              <span className="flex items-center gap-1 rounded-full border border-sd-sevhigh/30 bg-sd-sevhigh/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh">
                <FileText className="h-2.5 w-2.5" />
                {session.resume.resumeQuestionCount} question{session.resume.resumeQuestionCount === 1 ? '' : 's'} from your resume
                {session.resume.name ? <span className="font-medium normal-case tracking-normal text-sd-sevhigh-text/70">· {session.resume.name}</span> : null}
              </span>
            ) : null}
          </div>
          <div className="flex gap-1">
            {session.questions.map((qq, i) => {
              const g = graded.find((x) => x.questionId === qq.id)
              const gapBefore = i > 0 && qq.round !== session.questions[i - 1]!.round
              return (
                <div
                  key={qq.id}
                  title={`${qq.trackLabel} · ${DIFF_LABEL[qq.kind][qq.difficulty] ?? qq.difficulty}`}
                  className={cn(
                    'h-1.5 flex-1 rounded-full transition-colors',
                    i > 0 && gapBefore ? 'ml-2' : '',
                    g ? (g.score >= 80 ? 'bg-sd-mint' : g.score >= 55 ? 'bg-sd-sevhigh' : 'bg-sd-sevcrit') : i === qIndex ? 'bg-sd-cobalt-deep/60' : 'bg-sd-line',
                  )}
                />
              )
            })}
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="flex items-center gap-2 rounded-lg border border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5 px-3 py-2 text-xs text-sd-sevcrit">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {error}
        </div>
      ) : null}

      {/* the stage */}
      <div className="border border-sd-line bg-sd-surface overflow-hidden rounded-xl">
        <div className="grid gap-0 md:grid-cols-[1fr_auto]">
          {/* interviewer side */}
          <div className="border-b border-sd-line/60 p-5 md:border-b-0 md:border-r">
            <div className="flex items-start gap-4">
              <div className={cn('bg-sd-surface2 relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border', card.ring, voice.speaking && 'animate-pulse')}>
                <span className={cn('font-mono text-lg font-black', card.text)}>{(session?.persona.name ?? 'P').split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                {voice.speaking ? (
                  <span className="absolute -bottom-1 left-1/2 flex -translate-x-1/2 items-end gap-0.5">
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} className="w-0.5 rounded-full bg-sd-cobalt-deep" style={{ height: `${4 + (i % 2) * 4}px`, animation: `pulse 0.9s ${i * 0.15}s ease-in-out infinite` }} />
                    ))}
                  </span>
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Interviewer</span>
                  {voice.speaking ? <Volume2 className="h-3 w-3 text-sd-cobalt-text" /> : null}
                  {voice.unavailable ? <span className="rounded bg-sd-sevhigh-btn/10 px-1 text-[9px] font-semibold text-sd-sevhigh">{typeof window !== 'undefined' && 'speechSynthesis' in window ? 'voice: browser fallback' : 'voice off — read the subtitles'}</span> : null}
                </div>
                <p className="mt-1 min-h-[4.5rem] text-sm font-medium leading-relaxed text-sd-ink">
                  {subtitle ? <Typed key={subtitle} text={subtitle} /> : <span className="text-sd-sec-dim">…</span>}
                </p>
                {q && phase !== 'intro' ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {q.source === 'resume' ? (
                      <span className="flex items-center gap-1 rounded bg-sd-sevhigh/15 px-1.5 py-0.5 text-[9px] font-bold text-sd-sevhigh">
                        <FileText className="h-2.5 w-2.5" /> FROM YOUR RESUME
                      </span>
                    ) : null}
                    <span className="rounded bg-sd-line/80 px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec">{q.trackLabel}</span>
                    <span className="rounded bg-sd-cobalt-deep/10 px-1.5 py-0.5 text-[9px] font-semibold text-sd-cobalt-text">{DIFF_LABEL[q.kind][q.difficulty] ?? q.difficulty}</span>
                    <span className="text-[9px] text-sd-sec-dim">{SRC_LABEL[q.source] ?? q.source}</span>
                    {followUp ? <span className="rounded bg-sd-sevhigh-btn/15 px-1.5 py-0.5 text-[9px] font-bold text-sd-sevhigh">follow-up</span> : null}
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
                  ? 'border-sd-cobalt-deep/50 bg-sd-cobalt-deep/10'
                  : phase === 'transcribing'
                    ? 'border-sd-sec-dim bg-sd-line/50'
                    : 'border-sd-line bg-sd-surface/60',
              )}
              style={phase === 'listening' ? { transform: `scale(${1 + rec.level * 0.14})` } : undefined}
            >
              <Mic className={cn('h-8 w-8 transition-colors', phase === 'listening' ? 'text-sd-cobalt-text' : 'text-sd-sec-dim')} />
              {phase === 'listening' ? <span className="absolute inset-0 animate-ping rounded-full border border-sd-cobalt-deep/20" aria-hidden /> : null}
            </div>
            <div className="text-center">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-sd-sec">
                {phase === 'intro' || phase === 'question' ? 'your turn is coming'
                  : phase === 'listening' ? (rec.speechStarted ? 'listening… speak your answer' : 'listening… start speaking')
                    : phase === 'transcribing' ? 'catching your words…'
                      : phase === 'grading' ? 'the panel is considering your answer…'
                        : phase === 'review' ? 'review your answer'
                          : phase === 'graded' ? 'answer delivered'
                            : phase === 'round-break' ? 'round complete'
                              : 'you'}
              </div>
              {phase === 'listening' ? (
                <div className="mt-0.5 font-mono text-[10px] text-sd-sec-mid">
                  {fmtElapsed(rec.elapsedSec)} · {rec.speechStarted ? 'sends itself after a pause' : 'silence is fine'}
                </div>
              ) : null}
              {phase === 'transcribing' || phase === 'grading' ? (
                <div className="mt-0.5 font-mono text-[10px] text-sd-sec-mid">no typing needed</div>
              ) : null}
            </div>
            {/* v203: LOCAL STREAMING CAPTIONS — the panel "hears" you while
                you speak (Open Skydive-style live partials), not only after */}
            {phase === 'listening' && localAsr.snapshot.interim.trim() ? (
              <div className="w-full rounded-lg border border-sd-cobalt/20 bg-sd-cobalt/5 px-2.5 py-2 text-left">
                <div className="text-[8px] font-bold uppercase tracking-[0.2em] text-sd-cobalt-deep/80">You said — live</div>
                <p className="mt-0.5 line-clamp-3 text-[10px] leading-snug text-sd-sec-strong">
                  {localAsr.snapshot.final ? `${localAsr.snapshot.final} ` : ''}{localAsr.snapshot.interim}
                </p>
              </div>
            ) : null}
            {/* the panel "hears" you — live caption of the spoken answer */}
            {(phase === 'transcribing' || phase === 'grading' || phase === 'graded') && transcript.trim() ? (
              <div className="w-full rounded-lg border border-sd-line bg-sd-surface/70 px-2.5 py-2 text-left">
                <div className="text-[8px] font-bold uppercase tracking-[0.2em] text-sd-cobalt-deep/80">You said</div>
                <p className="mt-0.5 line-clamp-3 text-[10px] leading-snug text-sd-sec-strong">{transcript}</p>
              </div>
            ) : null}
          </div>
        </div>

        {/* control deck */}
        <div className="flex flex-wrap items-center gap-2 border-t border-sd-line/60 bg-sd-base/30 px-4 py-3">
          {phase === 'question' || phase === 'intro' ? (
            <>
              {phase === 'intro' ? (
                <Button size="sm" className="press h-9 bg-sd-cobalt-deep text-xs font-bold text-sd-base hover:bg-sd-cobalt-text" onClick={() => voice.stop()} disabled={voice.loading}>
                  <ChevronRight className="mr-1.5 h-3.5 w-3.5" /> Skip intro
                </Button>
              ) : (
                <Button size="sm" className="press h-9 bg-sd-cobalt-deep text-xs font-bold text-sd-base hover:bg-sd-cobalt-text" onClick={answerNow} disabled={voice.loading}>
                  <Mic className="mr-1.5 h-3.5 w-3.5" /> {voice.speaking ? 'Interrupt & answer' : 'Answer now'}
                </Button>
              )}
              {phase === 'question' && q ? (
                <Button size="sm" variant="outline" className="press h-9 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text" onClick={() => speakQuestion(qIndex, followUp != null)} disabled={voice.loading}>
                  <Volume2 className="mr-1.5 h-3.5 w-3.5" /> Repeat
                </Button>
              ) : null}
              {phase === 'question' && followUp ? (
                <Button size="sm" variant="outline" className="press h-9 border-sd-sevhigh-btn/40 bg-sd-surface text-xs text-sd-sevhigh hover:border-sd-sevhigh/60" onClick={() => void skipFollowUp()}>
                  <SkipForward className="mr-1.5 h-3.5 w-3.5" /> Skip follow-up
                </Button>
              ) : null}
              <Button size="sm" variant="ghost" className="h-9 text-xs text-sd-sec-mid hover:text-sd-sec-strong" onClick={typeInstead}>
                <Keyboard className="mr-1.5 h-3.5 w-3.5" /> Type instead
              </Button>
            </>
          ) : null}

          {phase === 'listening' ? (
            <>
              <Button size="sm" className="press h-9 bg-sd-cobalt-deep text-xs font-bold text-sd-base hover:bg-sd-cobalt-text" onClick={() => void rec.stop()}>
                <Send className="mr-1.5 h-3.5 w-3.5" /> Done speaking
              </Button>
              <Button size="sm" variant="outline" className="press h-9 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-sevcrit/50 hover:text-sd-sevcrit" onClick={() => { rec.cancel(); resetTake(); setPhase('question') }}>
                <MicOff className="mr-1.5 h-3.5 w-3.5" /> Discard
              </Button>
            </>
          ) : null}
          {phase === 'round-break' ? (
            <Button size="sm" className="press h-9 bg-sd-cobalt-deep text-xs font-bold text-sd-base hover:bg-sd-cobalt-text" onClick={continueToNextRound} disabled={voice.loading}>
              <ChevronRight className="mr-1.5 h-3.5 w-3.5" /> Continue to {session?.rounds[breakRound + 1] ? `Round ${breakRound + 2} — ${session.rounds[breakRound + 1]!.label}` : 'the next round'}
            </Button>
          ) : null}

          {phase === 'review' ? (
            <span className="font-mono text-[10px] text-sd-sec-mid">
              {typedMode ? 'typed answer' : 'voice transcript — edit any misheard words, then submit'}
            </span>
          ) : null}

          {/* v203: local-captions toggle — 'auto' streams live captions in any
              browser with a recognizer; 'none' turns them off entirely */}
          {localAsr.supported && phase !== 'report' ? (
            <button
              onClick={() => localAsr.setPref(localAsr.pref === 'none' ? 'auto' : 'none')}
              title={localAsr.pref === 'none' ? 'Local live captions are OFF — click to enable streaming captions while you speak' : `Local live captions ${localAsr.snapshot.engine === 'none' ? '(auto)' : `(${localAsr.snapshot.engine})`} — click to turn off`}
              className={cn(
                'rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold transition-colors',
                localAsr.pref === 'none'
                  ? 'border-sd-line-soft bg-sd-surface text-sd-sec-mid hover:text-sd-sec-strong'
                  : 'border-sd-cobalt/30 bg-sd-cobalt/10 text-sd-cobalt-text',
              )}
            >
              captions {localAsr.pref === 'none' ? 'off' : localAsr.snapshot.engine === 'sherpa-local' ? 'local·offline' : 'on'}
            </button>
          ) : null}

          {/* v203: the voice connection test (Open Skydive v0.4.0 parity) —
              one free read on mount: AI config, chat model, ASR bucket */}
          {voiceCheck ? (
            <span
              title={`Voice check — AI ${voiceCheck.aiConfigured ? 'configured' : 'NOT configured'} · chat model ${voiceCheck.model} · cloud ASR ${voiceCheck.asrState}`}
              className="inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-mid"
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', voiceCheck.aiConfigured ? 'bg-sd-mint' : 'bg-sd-sevcrit')} aria-hidden />
              voice check · {voiceCheck.model}
            </span>
          ) : null}

          <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">
            {voice.error ? 'voice unavailable' : 'mic + speakers required for the full experience'}
          </span>
        </div>
      </div>

      {/* round-break scorecard — the round just closed */}
      {phase === 'round-break' && session ? (
        <div className="rounded-xl border border-sd-cobalt-deep/30 bg-sd-cobalt-deep/5 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-sd-cobalt-text">
              <Award className="h-4 w-4" /> Round {breakRound + 1} complete — {session.rounds[breakRound]?.label}
            </span>
            <div className="ml-auto flex items-center gap-2">
              <span className={cn('font-mono text-2xl font-black', roundScores(breakRound).avg >= 80 ? 'text-sd-mint' : roundScores(breakRound).avg >= 55 ? 'text-sd-cobalt-text' : 'text-sd-sevhigh')}>
                {roundScores(breakRound).avg}%
              </span>
              <span className="font-mono text-[9px] text-sd-sec-mid">{roundScores(breakRound).n}/{roundScores(breakRound).total} answered</span>
            </div>
          </div>
          {/* per-question chips for the closed round */}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {session.questions.filter((qq) => qq.round === breakRound).map((qq, i) => {
              const g = graded.find((x) => x.questionId === qq.id)
              return (
                <span
                  key={qq.id}
                  title={`${qq.trackLabel} — ${g?.feedback ?? 'not answered'}`}
                  className={cn(
                    'rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold',
                    g ? (g.score >= 80 ? 'border-sd-mint/30 bg-sd-mint/10 text-sd-mint-text' : g.score >= 55 ? 'border-sd-sevhigh-btn-yellow/30 bg-sd-sevhigh-btn-yellow/10 text-sd-sevhigh' : 'border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit') : 'border-sd-line bg-sd-surface text-sd-sec-dim',
                  )}
                >
                  Q{i + 1}{g ? ` · ${g.score}` : ''}
                </span>
              )
            })}
          </div>
          {breakRound < session.rounds.length - 1 ? (
            <p className="mt-2.5 text-[11px] leading-relaxed text-sd-sec">
              Up next: <span className="font-semibold text-sd-ink-2">Round {breakRound + 2} — {session.rounds[breakRound + 1]?.label}</span>{' '}
              ({session.rounds[breakRound + 1]?.kind === 'hands-on'
                ? `${session.rounds[breakRound + 1]?.count} live case${session.rounds[breakRound + 1]?.count === 1 ? '' : 's'}`
                : `${session.rounds[breakRound + 1]?.count} question${session.rounds[breakRound + 1]?.count === 1 ? '' : 's'}`}).
              {' '}You can also end the interview here and keep the report so far.
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            {breakRound < session.rounds.length - 1 ? (
              <Button size="sm" variant="outline" className="press h-8 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-sevcrit/50 hover:text-sd-sevcrit" onClick={() => void finishPanel()}>
                <PhoneOff className="mr-1.5 h-3 w-3" /> End interview here
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* recorder error */}
      {rec.error ? (
        <div className="flex items-center gap-2 rounded-lg border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/5 px-3 py-2 text-xs text-sd-sevhigh">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {rec.error}
        </div>
      ) : null}

      {/* review card — typed fallback, ASR failure, or transcript fix */}
      {phase === 'review' ? (
        <Panel
          title={
            <span className="flex items-center gap-2">
              <span className={cn('rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider', followUp ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh' : 'bg-sd-cobalt-deep/10 text-sd-cobalt-text')}>
                {followUp ? 'your follow-up answer' : 'your answer'}
              </span>
              {!typedMode ? <span className="text-[9px] text-sd-sec-dim">from your voice</span> : null}
              {regradeRef.current ? <span className="rounded bg-sd-sevhigh-btn/10 px-1.5 text-[9px] font-semibold text-sd-sevhigh">re-grade</span> : null}
            </span>
          }
        >
          <div className="space-y-3">
            {followUp ? <p className="rounded-lg border border-sd-sevhigh-btn/20 bg-sd-sevhigh-btn/5 p-2.5 text-xs italic leading-relaxed text-sd-sevhigh-text/90">{followUp}</p> : null}
            <Textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              rows={5}
              autoFocus
              placeholder="Your spoken answer appears here — fix any misheard words, or type your answer…"
              className="border-sd-line-soft bg-sd-surface/70 text-sm leading-relaxed placeholder:text-sd-sec-dim focus-visible:ring-sd-cobalt-deep/40"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[9px] text-sd-sec-dim">
                {regradeRef.current ? 'corrected transcript — the panel re-grades this answer' : `${transcript.trim().split(/\s+/).filter(Boolean).length} words · graded on evidence, structure and honesty`}
              </span>
              <div className="flex flex-wrap gap-2">
                {pendingAudioRef.current ? (
                  <Button size="sm" variant="outline" className="press h-8 border-sd-cobalt/40 bg-sd-surface text-xs text-sd-cobalt-text hover:border-sd-cobalt-deep/60" onClick={retryTranscription} disabled={asrBusy}>
                    {asrBusy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="mr-1.5 h-3.5 w-3.5" />}
                    {asrBusy ? 'Transcribing…' : 'Try transcription again'}
                    {retryInSec && !asrBusy ? <span className="ml-1.5 font-mono text-[9px] opacity-70">~{retryInSec}s</span> : null}
                  </Button>
                ) : null}
                {!typedMode ? (
                  <Button size="sm" variant="outline" className="press h-8 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text" onClick={beginListening}>
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Redo
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" className="press h-8 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text" onClick={() => { setTypedMode(false); setPhase('question') }}>
                    <Mic className="mr-1.5 h-3.5 w-3.5" /> Use mic instead
                  </Button>
                )}
                <Button size="sm" className="press h-8 bg-sd-cobalt-deep text-xs font-bold text-sd-base hover:bg-sd-cobalt-text" disabled={transcript.trim().length < 3} onClick={submitAnswer}>
                  <Send className="mr-1.5 h-3.5 w-3.5" /> {regradeRef.current ? 'Re-grade this answer' : 'Submit to the panel'}
                </Button>
              </div>
            </div>
          </div>
        </Panel>
      ) : null}

      {/* graded card */}
      {phase === 'graded' && lastResp ? (
        <div className={cn('rounded-xl border p-4', lastResp.score >= 80 ? 'border-sd-mint/30 bg-sd-mint/5' : lastResp.score >= 55 ? 'border-sd-sevhigh-btn-yellow/30 bg-sd-sevhigh-btn-yellow/5' : 'border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5')}>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className={cn('font-mono text-3xl font-black leading-none', lastResp.score >= 80 ? 'text-sd-mint' : lastResp.score >= 55 ? 'text-sd-sevhigh' : 'text-sd-sevcrit')}>{lastResp.score}</span>
              <span className="text-[10px] uppercase tracking-wider text-sd-sec-mid">/ 100 · {lastResp.aiScored ? 'AI panel' : 'rubric'}</span>
            </div>
            <div className="ml-auto flex gap-2">
              <Button size="sm" className="press h-8 bg-sd-cobalt-deep text-xs font-bold text-sd-base hover:bg-sd-cobalt-text" onClick={nextQuestion}>
                {isLast ? 'See the verdict' : session && q && qIndex + 1 < session.questions.length && session.questions[qIndex + 1]!.round > q.round ? 'Close the round' : 'Next question'} <ChevronRight className="ml-0.5 h-3 w-3" />
              </Button>
            </div>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-sd-sec-strong">{lastResp.feedback}</p>
          <details className="group mt-2">
            <summary className="cursor-pointer text-[10px] font-semibold text-sd-cobalt-text">What a strong answer contains</summary>
            <p className="mt-1 text-[11px] leading-relaxed text-sd-sec">{lastResp.goodAnswer}</p>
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
                className="mt-2.5 flex items-center gap-1.5 text-[10px] font-semibold text-sd-sec-mid transition-colors hover:text-sd-cobalt-text"
              >
                <Keyboard className="h-3 w-3" /> Misheard a word? Fix the transcript — the panel re-grades it.
              </button>
            )
          })()}
        </div>
      ) : null}

      {/* follow-up pending card (first score while the probe is open) */}
      {phase === 'question' && followUp && lastResp ? (
        <div className="rounded-xl border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/5 p-3">
          <div className="flex items-center gap-2 text-[10px] font-semibold text-sd-sevhigh">
            <AlertTriangle className="h-3.5 w-3.5" /> First answer scored {lastResp.score} — the panel digs in
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-sd-sec">{lastResp.feedback}</p>
        </div>
      ) : null}

      {/* live transcript of earlier answers */}
      {graded.length && phase !== 'graded' && phase !== 'round-break' ? (
        <Panel title={<span className="flex items-center gap-2"><User className="h-4 w-4 text-sd-cobalt-deep" /> Transcript so far</span>}>
          <div className="space-y-2">
            {graded.map((g, i) => (
              <div key={g.questionId} className="flex items-start gap-2 rounded-lg border border-sd-line bg-sd-surface/40 p-2.5">
                <span className="mt-0.5 font-mono text-[9px] font-bold text-sd-cobalt-deep">Q{i + 1}</span>
                <p className="min-w-0 flex-1 text-[10px] leading-relaxed text-sd-sec-mid">
                  <span className="text-sd-sec-dim">{g.prompt.slice(0, 110)}{g.prompt.length > 110 ? '…' : ''} </span>
                  <span className="text-sd-sec-strong">— “{g.answer.slice(0, 160)}{g.answer.length > 160 ? '…' : ''}”</span>
                </p>
                <span className={cn('shrink-0 font-mono text-xs font-bold', g.score >= 80 ? 'text-sd-mint' : g.score >= 55 ? 'text-sd-sevhigh' : 'text-sd-sevcrit')}>{g.score}</span>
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
