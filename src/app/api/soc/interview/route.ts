import { NextRequest, NextResponse } from 'next/server'
import { aiChatDetailed } from '@/lib/soc/ai'
import { guard } from '@/lib/soc/request-guard'
import { userForRequest } from '@/lib/soc/auth'
import {
  buildQuestions, fallbackScore, interviewContext, interviewVerdict,
  type InterviewSession,
} from '@/lib/soc/interview'

export const dynamic = 'force-dynamic'

// In-memory session store (same pattern as the training instance store).
const g = globalThis as unknown as { __socInterview?: Map<string, InterviewSession> }
function sessions(): Map<string, InterviewSession> {
  if (!g.__socInterview) g.__socInterview = new Map()
  return g.__socInterview
}

const SESSION_TTL_MS = 45 * 60 * 1000
const PER_USER_SESSION_CAP = 2
const GLOBAL_SESSION_CAP = 100

/** v67: client-safe session projection. goodAnswer + rubric are the grading
 *  basis — the interview route reveals them per-question AFTER that question
 *  is answered (the POST feedback), never up-front in the session payload. */
function publicSession(s: InterviewSession) {
  return {
    ...s,
    questions: s.questions.map(({ goodAnswer: _g, rubric: _r, ...pub }) => pub),
  }
}

function newId(): string {
  return `IV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
}

// GET — start a session (or fetch the live one).
export async function GET(req: NextRequest) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'interview', auth: 'user' })
  if (!g.ok) return g.response!

  try {
    const wanted = req.nextUrl.searchParams.get('session')
    const map = sessions()
    // GC stale sessions
    const now = Date.now()
    for (const [id, s] of map) if (now - s.createdAt > SESSION_TTL_MS) map.delete(id)

    // AUDIT 2026-12-31 (MUST 8 — ownership): sessions are scoped to the
    // signed-in account that started them. A caller only ever sees their
    // own sessions; unowned legacy rows are invisible.
    const actorId = g.actor?.id ?? null
    const owned = (s: InterviewSession) => !!actorId && s.ownerId === actorId

    if (wanted) {
      const s = map.get(wanted)
      if (s && owned(s)) return NextResponse.json({ session: publicSession(s) })
      if (s && !owned(s)) return NextResponse.json({ ok: false, message: 'This interview session belongs to another account.' }, { status: 403 })
    } else {
      const mine = [...map.values()].filter(owned).sort((a, b) => b.createdAt - a.createdAt)
      if (mine.length) return NextResponse.json({ session: publicSession(mine[0]!) })
    }

    const ctx = await interviewContext(g.actor?.id)
    if (!ctx.attempts.length) {
      return NextResponse.json({
        needsHistory: true,
        message: 'The grill needs material: complete a few Training Lab scenarios first — then it can interrogate your real calls.',
      })
    }
    const session: InterviewSession = {
      id: newId(),
      createdAt: Date.now(),
      questions: buildQuestions(ctx),
      answers: [],
      ownerId: actorId ?? undefined,
    }
    if (actorId) {
      const userEntries = [...map.entries()]
        .filter(([, s]) => s.ownerId === actorId)
        .sort((a, b) => a[1].createdAt - b[1].createdAt)
      while (userEntries.length >= PER_USER_SESSION_CAP) {
        const oldestMine = userEntries.shift()!
        map.delete(oldestMine[0])
      }
    }
    while (map.size >= GLOBAL_SESSION_CAP) {
      const oldest = [...map.entries()].sort((a, b) => a[1].createdAt - b[1].createdAt)[0]
      if (!oldest) break
      map.delete(oldest[0])
    }
    map.set(session.id, session)
    return NextResponse.json({ session: publicSession(session) })
  } catch (e) {
    console.error('[api/soc/interview GET]', e)
    return NextResponse.json({ error: 'interview unavailable' }, { status: 500 })
  }
}

// POST — answer one question: AI panel grading with deterministic fallback.
export async function POST(req: NextRequest) {
  try {
  // v223 AUTH WALL: the session gate is the default path.
  // AUDIT 2026-12-31 (MUST 8): signed-in required — answers are scoped to
  // the session OWNER (a session belongs to the account that started it).
  const g = await guard(req, { route: 'interview-post', auth: 'user' })
  if (!g.ok) return g.response!
    const body = g.body as { sessionId: string; questionId: string; answer: string }
    if (!body?.sessionId || !body?.questionId || typeof body.answer !== 'string') {
      return NextResponse.json({ ok: false, message: 'sessionId, questionId and answer are required' }, { status: 400 })
    }
    const map = sessions()
    const session = map.get(body.sessionId)
    if (!session) return NextResponse.json({ ok: false, message: 'Session expired — start a new interview.' }, { status: 404 })
    if (session.ownerId !== g.actor?.id) {
      return NextResponse.json({ ok: false, message: 'This interview session belongs to another account.' }, { status: 403 })
    }
    if (session.answers.some((a) => a.questionId === body.questionId)) {
      return NextResponse.json({ ok: false, message: 'Already answered — move to the next question.' })
    }
    const q = session.questions.find((x) => x.id === body.questionId)
    if (!q) return NextResponse.json({ ok: false, message: 'Unknown question' }, { status: 400 })

    let score = 0
    let feedback = ''
    let aiScored = false
    let provider = 'deterministic'
    try {
      const system = `You are a SOC hiring manager on an interview panel for a tier-${q.kind === 'priority' ? '1' : '1-3'} analyst role, grading one written answer. Grade STRICTLY like a real panel: vague or evasive answers score low (under 40); concrete, evidence-based, self-aware answers score high (over 80).
Respond with EXACTLY three lines and nothing else:
SCORE: <integer 0-100>
VERDICT: <one short sentence, hiring-manager voice>
NOTE: <one sentence of the single most valuable coaching point>`
      const user = `Interview question (${q.kind}):\n${q.prompt}\n\nWhat a strong answer contains:\n${q.goodAnswer}\n\nCandidate answer:\n${body.answer.slice(0, 4000)}`
      // Nemotron-first grading (aiChat ladder); ZAI bounded fallback,
      // deterministic rubric last. Post-answer grading, so Guide OFF
      // zero-help does not block scoring/feedback.
      const { text, provider: pvd } = await aiChatDetailed({
        system, user, prefer: 'nvidia', postVerdict: true, timeoutMs: 45_000,
        userId: g.actor?.id, userRole: g.actor?.role, isGuest: g.actor?.isGuest,
      })
      provider = pvd ?? 'deterministic'
      const reply = text ?? ''
      const m = /SCORE:\s*(\d{1,3})/i.exec(reply)
      const v = /VERDICT:\s*(.+)/i.exec(reply)
      const note = /NOTE:\s*(.+)/i.exec(reply)
      if (m) {
        score = Math.max(0, Math.min(100, parseInt(m[1]!, 10)))
        feedback = [v?.[1]?.trim(), note?.[1]?.trim()].filter(Boolean).join(' — ') || 'Graded.'
        aiScored = true
      }
    } catch {
      // AI unavailable — deterministic rubric scoring
    }
    if (!aiScored) {
      const fb = fallbackScore(q, body.answer)
      score = fb.score
      feedback = fb.feedback
    }

    session.answers.push({ questionId: q.id, answer: body.answer, score, feedback, aiScored })
    const answered = session.answers.length
    const avg = Math.round(session.answers.reduce((s, a) => s + a.score, 0) / answered)
    return NextResponse.json({
      ok: true,
      score,
      feedback,
      aiScored,
      provider,
      goodAnswer: q.goodAnswer,
      progress: { answered, total: session.questions.length },
      ...(answered >= session.questions.length ? { verdict: interviewVerdict(avg, answered, session.questions.length) } : {}),
    })
  } catch (e) {
    console.error('[api/soc/interview POST]', e)
    return NextResponse.json({ ok: false, message: 'answer grading failed' }, { status: 500 })
  }
}

// DELETE — drop the session (restart the interview).
export async function DELETE(req: NextRequest) {
  // v223 AUTH WALL: session required even for teardown.
  const wall = await userForRequest(req)
  if (!wall) return NextResponse.json({ ok: false, message: 'sign in required' }, { status: 401 })
  // AUDIT 2026-12-31 (MUST 8): only the OWNER may drop a session.
  const id = req.nextUrl.searchParams.get('session')
  if (id) {
    const s = sessions().get(id)
    if (s && s.ownerId !== wall.id) {
      return NextResponse.json({ ok: false, message: 'This interview session belongs to another account.' }, { status: 403 })
    }
    sessions().delete(id)
  }
  return NextResponse.json({ ok: true })
}
