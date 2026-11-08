import { NextRequest, NextResponse } from 'next/server'
import ZAI from 'z-ai-web-dev-sdk'
import { db } from '@/lib/db'
import {
  LEVEL_PERSONA, TRACK_PROBES, TRACK_META, bankStats, buildPanel, panelLength, panelMode, rubricScore,
  type BankQuestion, type InterviewLevel, type PanelMode,
} from '@/lib/soc/interview-bank'
import { HANDS_ON_PROBES } from '@/lib/soc/interview-bank-hands-on'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

// ============================================================
// v32 Interview Room — L1/L2/L3 voice panel sessions in TWO
// formats: the knowledge panel (rapid-fire technical questions)
// and the v32 HANDS-ON LAB (the interviewer hands the candidate
// a live case and grades the walk-through of the actual
// investigation). The full bank (goodAnswer/rubric) lives ONLY
// here, server-side; the client receives prompts and ids, never
// grading material. AI grades like a real panel when available;
// a deterministic rubric scorer keeps sessions working offline.
// Weaker answers earn a spoken follow-up probe — one per
// question, like a real interviewer digging in.
// ============================================================

const AI_FORCED_OFF = process.env.NODE_ENV === 'test' && process.env.SOC_INTERVIEW_AI_TEST !== '1'

interface AnswerRecord {
  questionId: string
  answer: string
  score: number
  feedback: string
  aiScored: boolean
  followUp?: { text: string; aiGenerated: boolean; answer?: string; score?: number }
  done: boolean
}

interface RoomSession {
  id: string
  createdAt: number
  level: InterviewLevel
  mode: PanelMode
  length: string
  questions: BankQuestion[] // server-only: includes goodAnswer + rubric
  answers: AnswerRecord[]
  followUpOpen: { questionId: string; text: string; aiGenerated: boolean } | null
  finished: boolean
}

const g = globalThis as unknown as { __socInterviewRooms?: Map<string, RoomSession> }
function rooms(): Map<string, RoomSession> {
  if (!g.__socInterviewRooms) g.__socInterviewRooms = new Map()
  return g.__socInterviewRooms
}

const SESSION_TTL_MS = 60 * 60 * 1000
const SESSION_CAP = 3
const MAX_ANSWER_CHARS = 6000

function newId(): string {
  return `VR-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
}

function gcSessions() {
  const map = rooms()
  const now = Date.now()
  for (const [id, s] of map) if (now - s.createdAt > SESSION_TTL_MS) map.delete(id)
}

function isLevel(v: unknown): v is InterviewLevel {
  return v === 'L1' || v === 'L2' || v === 'L3'
}

/** Rotate the persona's ack lines so the interviewer never repeats the same
 *  acknowledgement twice in a row (deterministic per answer, no state). */
function ackFor(level: InterviewLevel, seed: string): string {
  const variants = LEVEL_PERSONA[level].ackVariants
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0
  return variants[Math.abs(h) % variants.length]!
}

/** Client-safe projection of a question. */
function publicQuestion(q: BankQuestion) {
  return { id: q.id, prompt: q.prompt, track: q.track, trackLabel: TRACK_META[q.track] ?? q.track, difficulty: q.difficulty, source: q.source }
}

function sessionPayload(s: RoomSession) {
  const persona = LEVEL_PERSONA[s.level]
  const handsOn = s.mode === 'hands-on'
  return {
    id: s.id,
    level: s.level,
    mode: s.mode,
    length: s.length,
    count: s.questions.length,
    persona: {
      name: persona.name,
      role: handsOn ? persona.handsOnRole : persona.role,
      intro: handsOn ? persona.handsOnIntro : persona.intro,
    },
    questions: s.questions.map(publicQuestion),
    answered: s.answers.length,
  }
}

/* ---------------- AI panel ---------------- */

/** The hands-on lab grades OPERATIONAL SPECIFICITY highest: exact log
 *  sources, event IDs, ordered steps, artifacts, containment calls. */
const HANDS_ON_GRADE_DIRECTIVE =
  'FORMAT — HANDS-ON LAB: the candidate is walking you through a LIVE investigation. Grade operational specificity highest: exact log sources and event IDs, queries, ordered steps, artifacts collected, containment and escalation calls with their reasons. Theory without the how, or steps out of order without justification, scores under 40. A precise, ordered, evidence-first walk-through scores over 80.'

async function aiGrade(level: InterviewLevel, q: BankQuestion, answer: string, mode: PanelMode, secondTurn?: { followUp: string; answer: string }): Promise<{ score: number; feedback: string } | null> {
  if (AI_FORCED_OFF) return null
  try {
    const zai = await ZAI.create()
    const persona = LEVEL_PERSONA[level]
    const system = `${persona.gradeStyle}
${mode === 'hands-on' ? HANDS_ON_GRADE_DIRECTIVE : ''}
${secondTurn ? "You are grading the candidate's SECOND TURN: they were asked a follow-up after a weak first answer. Judge whether the follow-up answer shows genuine depth or just recovery. " : ''}Respond with EXACTLY three lines and nothing else:
SCORE: <integer 0-100>
VERDICT: <one short sentence, interviewer voice>
NOTE: <one sentence, the single most valuable coaching point>`
    const user = `Interview question (${q.track}):
${q.prompt}

What a strong answer contains:
${q.goodAnswer}

${secondTurn ? `Follow-up you asked: ${secondTurn.followUp}\nCandidate's follow-up answer:\n${secondTurn.answer.slice(0, 3000)}\n\n(Their first answer scored low; judge the recovery.)` : `Candidate answer:\n${answer.slice(0, 4000)}`}`
    const completion = await zai.chat.completions.create({
      messages: [
        { role: 'assistant', content: system },
        { role: 'user', content: user },
      ],
      thinking: { type: 'disabled' },
    })
    const reply = completion.choices[0]?.message?.content ?? ''
    const m = /SCORE:\s*(\d{1,3})/i.exec(reply)
    const v = /VERDICT:\s*(.+)/i.exec(reply)
    const note = /NOTE:\s*(.+)/i.exec(reply)
    if (!m) return null
    const score = Math.max(0, Math.min(100, parseInt(m[1]!, 10)))
    const feedback = [v?.[1]?.trim(), note?.[1]?.trim()].filter(Boolean).join(' — ') || 'Graded.'
    return { score, feedback }
  } catch {
    return null // AI unavailable → rubric fallback
  }
}

async function aiFollowUp(level: InterviewLevel, q: BankQuestion, answer: string): Promise<string | null> {
  if (AI_FORCED_OFF) return null
  try {
    const zai = await ZAI.create()
    const persona = LEVEL_PERSONA[level]
    const system = `You are ${persona.name}, ${persona.role}, conducting a live voice interview. The candidate just gave an imperfect answer. Ask exactly ONE sharp follow-up question a real interviewer would — probe the gap, demand the how, or push for a concrete example. Reference their actual words where useful. Two sentences maximum, conversational spoken tone. Respond with EXACTLY one line:
FOLLOWUP: <the question>`
    const user = `Question asked: ${q.prompt}\n\nCandidate answer: ${answer.slice(0, 3000)}`
    const completion = await zai.chat.completions.create({
      messages: [
        { role: 'assistant', content: system },
        { role: 'user', content: user },
      ],
      thinking: { type: 'disabled' },
    })
    const reply = completion.choices[0]?.message?.content ?? ''
    const m = /FOLLOWUP:\s*(.+)/i.exec(reply)
    const text = m?.[1]?.trim()
    return text && text.length > 10 && text.length < 400 ? text : null
  } catch {
    return null
  }
}

/** Offline probe: pick from the track's canned probes deterministically
 *  (knowledge tracks first, then the v32 hands-on tracks). */
function cannedProbe(level: InterviewLevel, q: BankQuestion): string {
  const probes = TRACK_PROBES[level][q.track] ?? HANDS_ON_PROBES[level][q.track]
  if (probes?.length) return probes[q.id.length % probes.length]!
  return 'Interesting — now give me the concrete steps you would take, in order.'
}

/* ---------------- report ---------------- */

function verdictFor(level: InterviewLevel, avg: number, answered: number, total: number, mode: PanelMode): { line: string; tone: 'good' | 'ok' | 'warn' | 'bad' } {
  if (answered < total) {
    return { line: `Panel ended early at ${answered} of ${total} — a full ${level} panel gives the complete verdict.`, tone: 'ok' }
  }
  const tier = level === 'L1' ? 'entry' : level === 'L2' ? 'Tier 2' : 'Tier 3'
  if (mode === 'hands-on') {
    if (avg >= 85) return { line: `Strong hands-on execution for ${tier} — you walk investigations with the exact steps a live responder needs.`, tone: 'good' }
    if (avg >= 70) return { line: `Solid hands-on work for ${tier} — the method is there; name more exact queries and artifacts to tighten it.`, tone: 'ok' }
    if (avg >= 50) return { line: `Developing hands-on skills for ${tier} — your walk-throughs need ordered steps, named log sources and event IDs.`, tone: 'warn' }
    return { line: `Not ready for ${tier} hands-on yet — practice running the actual console steps out loud, query by query, then sit the lab again.`, tone: 'bad' }
  }
  if (avg >= 85) return { line: `Strong hire signal for ${tier} — you reason with evidence and own your gaps.`, tone: 'good' }
  if (avg >= 70) return { line: `Solid ${tier} performance — the reasoning is there; depth on the weak tracks is the gap to close.`, tone: 'ok' }
  if (avg >= 50) return { line: `Developing for ${tier} — drill the weak tracks below until the specifics come automatically.`, tone: 'warn' }
  return { line: `Not ready for ${tier} yet — slow down, build the fundamentals track by track, then sit the panel again.`, tone: 'bad' }
}

function buildReport(s: RoomSession, durationSec: number) {
  const answered = s.answers
  const avg = answered.length ? Math.round(answered.reduce((acc, a) => acc + a.score, 0) / answered.length) : 0
  // per-track breakdown
  const byTrack = new Map<string, { got: number; n: number }>()
  for (const a of answered) {
    const q = s.questions.find((x) => x.id === a.questionId)
    if (!q) continue
    const t = byTrack.get(q.track) ?? { got: 0, n: 0 }
    t.got += a.score
    t.n += 1
    byTrack.set(q.track, t)
  }
  const perTrack = [...byTrack.entries()]
    .map(([track, v]) => ({ track, label: TRACK_META[track] ?? track, avg: Math.round(v.got / v.n), n: v.n }))
    .sort((a, b) => b.avg - a.avg)
  const verdict = verdictFor(s.level, avg, answered.length, s.questions.length, s.mode)
  const label = panelLength(s.length).label
  const modeLabel = s.mode === 'hands-on' ? 'Hands-on Lab' : 'Voice Panel'
  const shareText = `🎤 CyberRange ${modeLabel} — ${s.level} ${label}: ${avg}% · ${verdict.tone === 'good' ? 'strong hire signal' : verdict.tone === 'ok' ? 'solid, gaps identified' : verdict.tone === 'warn' ? 'developing' : 'needs more drilling'}${perTrack[0] ? ` · strongest: ${perTrack[0].label.toLowerCase()}` : ''}${perTrack.length > 1 ? ` · weakest: ${perTrack[perTrack.length - 1]!.label.toLowerCase()}` : ''}`
  return { avg, perTrack, verdict, shareText, count: s.questions.length, answered: answered.length }
}

/* ---------------- GET: stats + history ---------------- */

export async function GET(req: NextRequest) {
  try {
    const view = req.nextUrl.searchParams.get('view')
    if (view === 'stats') {
      return NextResponse.json({ ok: true, stats: bankStats() })
    }
    if (view === 'history') {
      const rows = await db.interviewRun.findMany({ orderBy: { completedAt: 'desc' }, take: 12 }).catch(() => [])
      return NextResponse.json({
        ok: true,
        runs: rows.map((r) => ({
          id: r.id, level: r.level, mode: r.mode as 'knowledge' | 'hands-on', avgScore: r.avgScore, durationSec: r.durationSec,
          voiceUsed: r.voiceUsed, completedAt: r.completedAt,
          questionCount: (() => { try { return (JSON.parse(r.questionIds) as string[]).length } catch { return 0 } })(),
        })),
      })
    }
    return NextResponse.json({ ok: false, message: 'use ?view=stats or ?view=history' }, { status: 400 })
  } catch (e) {
    console.error('[api/soc/interview/room GET]', e)
    return NextResponse.json({ ok: false, message: 'room unavailable' }, { status: 500 })
  }
}

/* ---------------- POST: session lifecycle ---------------- */

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>
    const type = body?.type
    gcSessions()
    const map = rooms()

    if (type === 'start') {
      const level = body.level
      const length = typeof body.length === 'string' ? body.length : 'standard'
      const mode = panelMode(body.mode) // unknown format safely falls back to the knowledge panel
      if (!isLevel(level)) return NextResponse.json({ ok: false, message: 'level must be L1, L2 or L3' }, { status: 400 })
      const questions = buildPanel(level, length, Math.random, mode)
      if (!questions.length) return NextResponse.json({ ok: false, message: 'bank empty for this level' }, { status: 500 })
      const session: RoomSession = {
        id: newId(),
        createdAt: Date.now(),
        level,
        mode,
        length,
        questions,
        answers: [],
        followUpOpen: null,
        finished: false,
      }
      if (map.size >= SESSION_CAP) {
        const oldest = [...map.entries()].sort((a, b) => a[1].createdAt - b[1].createdAt)[0]!
        map.delete(oldest[0])
      }
      map.set(session.id, session)
      return NextResponse.json({ ok: true, session: sessionPayload(session) })
    }

    const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
    const session = map.get(sessionId)
    if (!session) return NextResponse.json({ ok: false, message: 'Session expired — start a new panel.' }, { status: 404 })

    if (type === 'answer' || type === 'followup') {
      const questionId = typeof body.questionId === 'string' ? body.questionId : ''
      const answer = typeof body.answer === 'string' ? body.answer.trim() : ''
      const q = session.questions.find((x) => x.id === questionId)
      if (!q) return NextResponse.json({ ok: false, message: 'Unknown question' }, { status: 400 })
      if (answer.length < 3) return NextResponse.json({ ok: false, message: 'Answer too short — speak your reasoning.' }, { status: 400 })
      if (answer.length > MAX_ANSWER_CHARS) return NextResponse.json({ ok: false, message: 'Answer too long.' }, { status: 400 })

      if (type === 'answer') {
        const existing = session.answers.find((a) => a.questionId === questionId)
        const regrade = body.regrade === true
        // A done question is closed — unless the candidate explicitly asks for
        // a transcript re-grade (ASR misheard a word; the panel re-listens).
        if (existing?.done && !regrade) {
          return NextResponse.json({ ok: false, message: 'Already answered — move on.' }, { status: 400 })
        }
        if (regrade && existing) {
          // a re-grade supersedes any pending follow-up on the old transcript
          if (session.followUpOpen?.questionId === questionId) session.followUpOpen = null
        }

        let score = 0
        let feedback = ''
        let aiScored = false
        const graded = await aiGrade(session.level, q, answer, session.mode)
        if (graded) {
          score = graded.score
          feedback = graded.feedback
          aiScored = true
        } else {
          const fb = rubricScore(q.rubric, answer)
          score = fb.score
          feedback = fb.feedback
        }

        // follow-up probe on imperfect answers (like a real panel digging in)
        let followUp: string | null = null
        let followUpAi = false
        if (score < 85) {
          followUp = await aiFollowUp(session.level, q, answer)
          if (followUp) followUpAi = true
          else followUp = cannedProbe(session.level, q)
        }

        if (existing) {
          existing.answer = answer
          existing.score = score
          existing.feedback = feedback
          existing.aiScored = aiScored
          existing.done = !followUp
          existing.followUp = followUp ? { text: followUp, aiGenerated: followUpAi } : undefined
        } else {
          session.answers.push({
            questionId, answer, score, feedback, aiScored, done: !followUp,
            ...(followUp ? { followUp: { text: followUp, aiGenerated: followUpAi } } : {}),
          })
        }

        if (followUp) {
          session.followUpOpen = { questionId, text: followUp, aiGenerated: followUpAi }
        } else {
          session.followUpOpen = null
        }

        const answeredDone = session.answers.filter((a) => a.done).length
        const total = session.questions.length
        return NextResponse.json({
          ok: true,
          score,
          feedback,
          aiScored,
          goodAnswer: q.goodAnswer,
          ...(followUp ? { followUp: { text: followUp, aiGenerated: followUpAi } } : { ack: ackFor(session.level, questionId + answer.slice(0, 64)) }),
          progress: { answered: answeredDone, total },
          ...(answeredDone >= total ? { verdict: buildReport(session, 0).verdict } : {}),
        })
      }

      // follow-up turn: merge with a weight — recovery counts, but the first answer stands
      if (session.followUpOpen?.questionId !== questionId) {
        return NextResponse.json({ ok: false, message: 'No open follow-up for this question.' }, { status: 400 })
      }
      const open = session.followUpOpen
      const record = session.answers.find((a) => a.questionId === questionId)
      if (!record) return NextResponse.json({ ok: false, message: 'Missing first answer' }, { status: 400 })
      let secondScore = 0
      let secondFeedback = ''
      let aiScored = false
      const graded = await aiGrade(session.level, q, answer, session.mode, { followUp: open.text, answer })
      if (graded) {
        secondScore = graded.score
        secondFeedback = graded.feedback
        aiScored = true
      } else {
        const fb = rubricScore(q.rubric, answer)
        secondScore = fb.score
        secondFeedback = fb.feedback
      }
      const first = record.score
      const finalScore = Math.round(Math.min(100, first * 0.65 + secondScore * 0.35 + (secondScore > first ? 4 : 0)))
      record.score = finalScore
      record.followUp = { ...(record.followUp ?? { text: open.text, aiGenerated: open.aiGenerated }), answer, score: secondScore }
      record.done = true
      session.followUpOpen = null
      const answeredDone = session.answers.filter((a) => a.done).length
      const total = session.questions.length
      return NextResponse.json({
        ok: true,
        score: finalScore,
        firstScore: first,
        secondScore,
        feedback: secondFeedback,
        aiScored,
        goodAnswer: q.goodAnswer,
        progress: { answered: answeredDone, total },
        ...(answeredDone >= total ? { verdict: buildReport(session, 0).verdict } : {}),
      })
    }

    if (type === 'skip') {
      // decline the follow-up — the first score stands
      const questionId = typeof body.questionId === 'string' ? body.questionId : ''
      if (session.followUpOpen?.questionId === questionId) session.followUpOpen = null
      const record = session.answers.find((a) => a.questionId === questionId)
      if (record) record.done = true
      const answeredDone = session.answers.filter((a) => a.done).length
      const total = session.questions.length
      return NextResponse.json({
        ok: true,
        progress: { answered: answeredDone, total },
        ...(answeredDone >= total ? { verdict: buildReport(session, 0).verdict } : {}),
      })
    }

    if (type === 'finish') {
      if (session.finished) {
        return NextResponse.json({ ok: false, message: 'Already finished.' }, { status: 400 })
      }
      const durationSec = typeof body.durationSec === 'number' ? Math.max(0, Math.round(body.durationSec)) : 0
      const voiceUsed = body.voiceUsed === true
      const report = buildReport(session, durationSec)
      let runId = ''
      try {
        const row = await db.interviewRun.create({
          data: {
            level: session.level,
            mode: session.mode,
            questionIds: JSON.stringify(session.questions.map((q) => q.id)),
            answers: JSON.stringify(session.answers.map((a) => ({
              questionId: a.questionId, answer: a.answer, score: a.score, aiScored: a.aiScored,
              ...(a.followUp ? { followUp: a.followUp } : {}),
            }))),
            avgScore: report.avg,
            voiceUsed,
            durationSec,
          },
        })
        runId = row.id
      } catch (e) {
        console.error('[interview room] persist failed', e)
      }
      session.finished = true
      map.delete(session.id)
      return NextResponse.json({
        ok: true,
        run: {
          id: runId,
          level: session.level,
          mode: session.mode,
          length: session.length,
          ...report,
          durationSec,
          voiceUsed,
        },
      })
    }

    return NextResponse.json({ ok: false, message: 'unknown type' }, { status: 400 })
  } catch (e) {
    console.error('[api/soc/interview/room POST]', e)
    return NextResponse.json({ ok: false, message: 'room action failed' }, { status: 500 })
  }
}

/* ---------------- DELETE: abort ---------------- */

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('session')
  if (id) rooms().delete(id)
  return NextResponse.json({ ok: true })
}
