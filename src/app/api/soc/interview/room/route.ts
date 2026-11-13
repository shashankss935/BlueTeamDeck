import { NextRequest, NextResponse } from 'next/server'
import { getZai } from '@/lib/soc/zai'
import { db } from '@/lib/db'
import {
  LEVEL_PERSONA, TRACK_PROBES, TRACK_META, bankStats, buildProcess, processLength, rubricScore,
  type BankQuestion, type BuiltProcess, type InterviewLevel, type ProcessRound, type RoundKind,
} from '@/lib/soc/interview-bank'
import { HANDS_ON_PROBES } from '@/lib/soc/interview-bank-hands-on'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

// ============================================================
// v40 Interview Room — the MERGED 3-round interview process.
// Each level (L1/L2/L3) runs its OWN multi-round interview:
// Round 1 knowledge screen → Round 2 hands-on lab → Round 3
// capstone deep-dive (advanced knowledge interleaved with a
// final hands-on case). Knowledge and hands-on are one
// continuous process now — no separate formats. The full bank
// (goodAnswer/rubric) lives ONLY here, server-side; the client
// receives prompts, ids and round metadata, never grading
// material.
//
// v40 GRADING — SEMANTIC, NOT TEXTBOOK-MATCHING: candidates in
// a live SPOKEN interview never answer in book language, and
// the panel grades UNDERSTANDING — paraphrases, synonyms,
// analogies and war stories earn full credit; only missing
// CONCEPTS lose points. ASR-transcript artifacts (filler words,
// homophones, missing punctuation) are explicitly ignored.
//
// v40 CONVERSATION — ONE LLM call per answer returns score,
// coaching AND the interviewer's spoken acknowledgement that
// REFERENCES what the candidate actually said (plus the
// follow-up probe when the answer was imperfect) — the panel
// sounds like a senior human listening, not a quiz tape, and
// the LLM call count per answer drops from two to one.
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
  length: string
  process: BuiltProcess // server-only: rounds + questions with goodAnswer + rubric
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

/** Which round does a question belong to? */
function roundOfQuestion(process: BuiltProcess, questionId: string): { index: number; round: ProcessRound } | null {
  for (let i = 0; i < process.rounds.length; i++) {
    const r = process.rounds[i]!
    if (r.questions.some((q) => q.id === questionId)) return { index: i, round: r }
  }
  return null
}

/** Client-safe projection of a question. */
function publicQuestion(q: BankQuestion, roundIndex: number, kind: RoundKind) {
  return {
    id: q.id,
    prompt: q.prompt,
    track: q.track,
    trackLabel: TRACK_META[q.track] ?? q.track,
    difficulty: q.difficulty,
    source: q.source,
    round: roundIndex,
    kind,
  }
}

function sessionPayload(s: RoomSession) {
  const persona = LEVEL_PERSONA[s.level]
  return {
    id: s.id,
    level: s.level,
    length: s.length,
    count: s.process.questions.length,
    persona: {
      name: persona.name,
      role: persona.role,
      intro: persona.intro,
    },
    rounds: s.process.rounds.map((r) => ({
      key: r.key,
      label: r.label,
      kind: r.kind,
      brief: r.brief,
      count: r.questions.length,
    })),
    questions: s.process.questions.map((q) => {
      const hit = roundOfQuestion(s.process, q.id)
      return publicQuestion(q, hit?.index ?? 0, hit?.round.kind ?? 'knowledge')
    }),
    answered: s.answers.length,
  }
}

/* ---------------- AI panel ---------------- */

/** v40 — THE core grading contract. Real interviewers grade UNDERSTANDING,
 *  not wording: a candidate who explains the concept correctly in their own
 *  words, with a synonym or a war story, scores the same as one who quotes
 *  the textbook verbatim. Expecting book language from a spoken answer is a
 *  GRADING ERROR, and this directive makes that explicit. */
const SEMANTIC_GRADING_DIRECTIVE = [
  'SEMANTIC GRADING — NOT TEXTBOOK MATCHING: grade the candidate\'s UNDERSTANDING, never their wording. Nobody answers in textbook language in a live spoken interview — and that is fine. Paraphrases, synonyms, analogies, plain-language explanations, personal war stories and first-principles reasoning earn FULL credit. A candidate who says "the bad guy moved sideways to other machines" has demonstrated the concept of lateral movement just as much as one who says "lateral movement". Only missing or wrong CONCEPTS lose points — never unusual phrasing.',
  'SPOKEN TRANSCRIPT AWARENESS: this answer was transcribed from speech by ASR. Completely ignore filler words (um, uh, like, you know), grammar slips, missing punctuation, run-ons, self-corrections, and obvious ASR homophones (their/there, lead/led, through/threw). Read for MEANING. Never penalize transcription artifacts.',
  'LENGTH: a short, dense, correct answer beats a long padded one; a medium answer with structure beats a ramble. But NEVER reward length itself — a confident two-sentence answer that nails the concept can score 90+.',
].join(' ')

/** The hands-on work grades OPERATIONAL SPECIFICITY highest: exact log
 *  sources, event IDs, ordered steps, artifacts, containment calls — in the
 *  candidate's OWN words. */
const HANDS_ON_GRADE_DIRECTIVE =
  'FORMAT — HANDS-ON INVESTIGATION: the candidate is walking you through a LIVE case, spoken, out loud. Grade operational specificity highest: exact log sources and event IDs (any naming style counts — "4624 failed logon event" = "the Windows login failure event"), queries, ordered steps, artifacts collected, containment and escalation calls with their reasons. Theory without the how, or steps out of order without justification, scores under 40. A precise, ordered, evidence-first walk-through in plain words scores over 80.'

/** The capstone round is the hiring decision: stretch for judgment. */
const CAPSTONE_GRADE_DIRECTIVE =
  'FORMAT — CAPSTONE DEEP-DIVE: this is the final round of the interview, where the hire is decided. Grade judgment and depth: trade-offs and second-order effects, what they would measure, how they handle the unknown, and whether they know where their answer breaks. Confident-but-shallow answers score under 50; methodical answers with named failure modes score over 80.'

interface PanelVerdict {
  score: number
  feedback: string
  ack: string | null
  followUp: string | null
}

/** ONE LLM call per answer: score + coaching + the interviewer's spoken
 *  acknowledgement (referencing what the candidate actually said) + the
 *  follow-up probe for imperfect answers. Falls back to null so the
 *  deterministic rubric + canned ack/probe keep the session alive offline. */
async function aiPanelTurn(
  level: InterviewLevel,
  q: BankQuestion,
  kind: RoundKind,
  answer: string,
  opts?: { followUp?: string },
): Promise<PanelVerdict | null> {
  if (AI_FORCED_OFF) return null
  try {
    const zai = await getZai()
    const persona = LEVEL_PERSONA[level]
    const directive = kind === 'capstone' ? CAPSTONE_GRADE_DIRECTIVE : kind === 'hands-on' ? HANDS_ON_GRADE_DIRECTIVE : ''
    const secondTurn = opts?.followUp
    const system = `${persona.gradeStyle}
${SEMANTIC_GRADING_DIRECTIVE}
${directive}
${secondTurn ? "This is the candidate's SECOND TURN — they answered a follow-up after an imperfect first answer. Judge whether the follow-up shows genuine depth or just recovery. " : ''}You are ${persona.name}, speaking OUT LOUD to the candidate in a voice interview. Respond with EXACTLY five lines and nothing else:
SCORE: <integer 0-100>
VERDICT: <one short sentence, interviewer voice, about their answer's substance>
NOTE: <one sentence, the single most valuable coaching point>
ACK: <one short conversational sentence you would actually SAY to the candidate right now, acknowledging their specific answer — reference what they said, natural human spoken tone, no praise inflation, no buzzwords. Example: "Got it — the way you scoped that to the domain controller first makes sense.">
FOLLOWUP: <if their answer left a gap, ONE sharp follow-up question a real interviewer would ask next; otherwise write none>`
    const concepts = q.rubric.slice(0, 8).map((r) => `• ${r}`).join('\n')
    const user = `Interview question (${q.track}):
${q.prompt}

What a strong answer contains (CONCEPTS to look for — credit them in ANY wording, paraphrase or synonym; this is guidance for you, not a checklist the candidate must recite):
${q.goodAnswer}

Key concepts (match them semantically, any phrasing counts):
${concepts}

${secondTurn ? `Follow-up you asked: ${secondTurn}\nCandidate's follow-up answer:\n${answer.slice(0, 3000)}\n\n(Their first answer scored low; judge the recovery.)` : `Candidate answer (spoken, ASR-transcribed — read for meaning, ignore transcript artifacts):\n${answer.slice(0, 4000)}`}`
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
    const ackM = /ACK:\s*(.+)/i.exec(reply)
    const fuM = /FOLLOWUP:\s*(.+)/i.exec(reply)
    if (!m) return null
    const score = Math.max(0, Math.min(100, parseInt(m[1]!, 10)))
    const feedback = [v?.[1]?.trim(), note?.[1]?.trim()].filter(Boolean).join(' — ') || 'Graded.'
    // ACK: must be a sayable sentence, not "none" — otherwise the canned
    // rotation takes over (still human, just not answer-referencing)
    const ackRaw = ackM?.[1]?.trim() ?? ''
    const ack = ackRaw && !/^none\b/i.test(ackRaw) && ackRaw.length >= 12 && ackRaw.length <= 220 ? ackRaw : null
    // FOLLOWUP: only meaningful while there is a gap to probe
    const fuRaw = fuM?.[1]?.trim() ?? ''
    const followUp = score < 85 && fuRaw && !/^none\b/i.test(fuRaw) && fuRaw.length > 10 && fuRaw.length < 400 ? fuRaw : null
    return { score, feedback, ack, followUp }
  } catch {
    return null // AI unavailable → rubric fallback
  }
}

/** Offline probe: pick from the track's canned probes deterministically
 *  (knowledge tracks first, then the hands-on tracks). */
function cannedProbe(level: InterviewLevel, q: BankQuestion): string {
  const probes = TRACK_PROBES[level][q.track] ?? HANDS_ON_PROBES[level][q.track]
  if (probes?.length) return probes[q.id.length % probes.length]!
  return 'Interesting — now give me the concrete steps you would take, in order.'
}

/* ---------------- report ---------------- */

function verdictFor(level: InterviewLevel, avg: number, answered: number, total: number): { line: string; tone: 'good' | 'ok' | 'warn' | 'bad' } {
  if (answered < total) {
    return { line: `Interview ended early — ${answered} of ${total} answered across the rounds. Sit the full ${level} process for the complete verdict.`, tone: 'ok' }
  }
  const tier = level === 'L1' ? 'Tier 1' : level === 'L2' ? 'Tier 2' : 'Tier 3'
  if (avg >= 85) return { line: `Strong hire signal for ${tier} — evidence-driven reasoning and clean hands-on execution across all three rounds.`, tone: 'good' }
  if (avg >= 70) return { line: `Solid ${tier} performance — the reasoning holds across rounds; the weakest round below is the gap to close.`, tone: 'ok' }
  if (avg >= 50) return { line: `Developing for ${tier} — some rounds landed, others need the specifics: queries, event IDs, ordered steps.`, tone: 'warn' }
  return { line: `Not ready for ${tier} yet — drill the weakest round below, then sit the full process again.`, tone: 'bad' }
}

function buildReport(s: RoomSession, durationSec: number) {
  const answered = s.answers
  const avg = answered.length ? Math.round(answered.reduce((acc, a) => acc + a.score, 0) / answered.length) : 0
  // per-round breakdown — the heart of the 3-round process report
  const perRound = s.process.rounds.map((r, idx) => {
    const scores = r.questions
      .map((q) => answered.find((a) => a.questionId === q.id)?.score)
      .filter((x): x is number => typeof x === 'number')
    return {
      round: idx + 1,
      label: r.label,
      kind: r.kind,
      avg: scores.length ? Math.round(scores.reduce((x, y) => x + y, 0) / scores.length) : 0,
      n: scores.length,
    }
  })
  // per-track breakdown
  const byTrack = new Map<string, { got: number; n: number }>()
  for (const a of answered) {
    const q = s.process.questions.find((x) => x.id === a.questionId)
    if (!q) continue
    const t = byTrack.get(q.track) ?? { got: 0, n: 0 }
    t.got += a.score
    t.n += 1
    byTrack.set(q.track, t)
  }
  const perTrack = [...byTrack.entries()]
    .map(([track, v]) => ({ track, label: TRACK_META[track] ?? track, avg: Math.round(v.got / v.n), n: v.n }))
    .sort((a, b) => b.avg - a.avg)
  const verdict = verdictFor(s.level, avg, answered.length, s.process.questions.length)
  const label = processLength(s.length).label
  const scoredRounds = perRound.filter((r) => r.n > 0)
  const best = [...scoredRounds].sort((a, b) => b.avg - a.avg)[0]
  const worst = [...scoredRounds].sort((a, b) => a.avg - b.avg)[0]
  const shareText =
    `🎤 CyberRange Interview — ${s.level} ${label} process: ${avg}% · ` +
    (verdict.tone === 'good' ? 'strong hire signal' : verdict.tone === 'ok' ? 'solid, gaps identified' : verdict.tone === 'warn' ? 'developing' : 'needs more drilling') +
    (best && worst && best !== worst ? ` · best round: ${best.label.toLowerCase()} ${best.avg}% · weakest: ${worst.label.toLowerCase()} ${worst.avg}%` : '') +
    (perTrack[0] ? ` · strongest track: ${perTrack[0].label.toLowerCase()}` : '')
  return { avg, perRound, perTrack, verdict, shareText, count: s.process.questions.length, answered: answered.length }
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
          id: r.id, level: r.level, mode: r.mode, avgScore: r.avgScore, durationSec: r.durationSec,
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
      // v38: ONE merged process per level — knowledge screen + hands-on lab
      // + capstone. Any legacy `mode` field in the request is ignored.
      // Default = 'deep', the full process (4 screen · 3 cases · 2+2 capstone).
      const length = typeof body.length === 'string' ? body.length : 'deep'
      if (!isLevel(level)) return NextResponse.json({ ok: false, message: 'level must be L1, L2 or L3' }, { status: 400 })
      const process = buildProcess(level, length, Math.random)
      if (!process.questions.length) return NextResponse.json({ ok: false, message: 'bank empty for this level' }, { status: 500 })
      const session: RoomSession = {
        id: newId(),
        createdAt: Date.now(),
        level,
        length,
        process,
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
      const q = session.process.questions.find((x) => x.id === questionId)
      if (!q) return NextResponse.json({ ok: false, message: 'Unknown question' }, { status: 400 })
      if (answer.length < 3) return NextResponse.json({ ok: false, message: 'Answer too short — speak your reasoning.' }, { status: 400 })
      if (answer.length > MAX_ANSWER_CHARS) return NextResponse.json({ ok: false, message: 'Answer too long.' }, { status: 400 })
      const roundHit = roundOfQuestion(session.process, questionId)
      const kind: RoundKind = roundHit?.round.kind ?? 'knowledge'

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
        let ack: string | null = null
        let followUp: string | null = null
        let followUpAi = false
        // v40: ONE call returns the score, the coaching, the spoken ack that
        // references the candidate's answer, AND the follow-up probe
        const verdict = await aiPanelTurn(session.level, q, kind, answer)
        if (verdict) {
          score = verdict.score
          feedback = verdict.feedback
          ack = verdict.ack
          aiScored = true
          followUp = verdict.followUp
          followUpAi = verdict.followUp != null
        }
        if (!aiScored) {
          const fb = rubricScore(q.rubric, answer)
          score = fb.score
          feedback = fb.feedback
        }
        // follow-up probe on imperfect answers (like a real panel digging in)
        if (score < 85 && !followUp) {
          followUp = cannedProbe(session.level, q)
        } else if (score >= 85) {
          followUp = null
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
        const total = session.process.questions.length
        return NextResponse.json({
          ok: true,
          score,
          feedback,
          aiScored,
          goodAnswer: q.goodAnswer,
          round: roundHit?.index ?? 0,
          ...(followUp
            ? { followUp: { text: followUp, aiGenerated: followUpAi } }
            : { ack: ack ?? ackFor(session.level, questionId + answer.slice(0, 64)) }),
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
      const verdict = await aiPanelTurn(session.level, q, kind, answer, { followUp: open.text })
      if (verdict) {
        secondScore = verdict.score
        secondFeedback = verdict.feedback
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
      const total = session.process.questions.length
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
      const total = session.process.questions.length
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
            mode: 'process', // v38: the merged 3-round interview process
            questionIds: JSON.stringify(session.process.questions.map((q) => q.id)),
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
