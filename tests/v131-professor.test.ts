// ============================================================
// BlueTeamDeck SOC Simulator — v131 the professor tests (bun:test)
// Coverage:
//   1. teach intents — teach-topic/teach-course routing, lecture
//      control verbs, quiz-answer gating (letter + freeform)
//   2. course aliases map to REAL track codes; level derivation
//      bands (fresher/intermediate/advanced) from Progress
//   3. professor route contracts — grade + lecture (AI off → the
//      lesson's own sections still become the lecture, its own
//      quiz becomes the check: the professor NEVER refuses to teach)
//   4. lecture fallback discipline — parts exist, quiz options are
//      real, study names REAL catalog names only
//   5. registry — professor is the 25th AI task
// Run: bun test tests/v131-professor.test.ts
// ============================================================
import { describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import { routeVoiceCommand, VOICE_COURSE_ALIASES, VOICE_VIEW_ALIASES, type LessonRef } from '../src/lib/soc/voice-intents'
import { AI_TASKS } from '../src/lib/soc/ai-tasks'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { TEST_COOKIE } from './authed'

const AI_URL = 'http://localhost:3000/api/soc/ai'

function jsonReq(body: unknown): NextRequest {
  return new NextRequest(AI_URL, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
  }) as NextRequest
}

const LESSONS: LessonRef[] = ACADEMY_TRACKS.flatMap((t) => t.lessons.map((l) => ({ code: t.code, title: l.title })))
const { POST } = await import('../src/app/api/soc/ai/route')

/* ---------------- 1. teach intents ---------------- */

describe('v131 teach intents', () => {
  test('"teach me how to investigate an alert" → the investigation script (383f93f doctrine)', () => {
    // v255 repair: the 383f93f fresher-flows release deliberately
    // routes BARE investigation requests to the teach-investigation
    // spoken script (pinned by voice-nemotron.test.ts "fresher flows");
    // a request naming a real topic object still reaches its lesson
    // (see the phishing test below).
    const r = routeVoiceCommand('teach me how to investigate an alert', LESSONS)
    expect(r.intent).toBe('teach-investigation')
    // and the alert-triage lesson is still reachable with topic words
    const lesson = routeVoiceCommand('teach me the alert triage workflow', LESSONS)
    expect(lesson.intent).toBe('teach-topic')
    expect(lesson.target).toBeTruthy()
    const t = ACADEMY_TRACKS.find((tr) => tr.lessons.some((l) => l.title === lesson.target))
    expect(t).toBeTruthy() // always a REAL lesson
  })

  test('"how do I investigate an alert in depth?" → teach-investigation (how-do-i phrasing)', () => {
    // v255 repair: same doctrine as above — the generic how-do-i
    // investigation phrase belongs to the spoken script.
    const r = routeVoiceCommand('how do I investigate an alert in depth?', LESSONS)
    expect(r.intent).toBe('teach-investigation')
  })

  test('"teach me phishing analysis step by step" → the real email/phishing lesson', () => {
    const r = routeVoiceCommand('teach me phishing analysis step by step', LESSONS)
    expect(r.intent).toBe('teach-topic')
    // v151: the real curriculum teaches phishing in the L1 email lesson
    expect(String(r.target).toLowerCase()).toMatch(/email|phishing/)
  })

  test('"teach me the tier one course" → teach-course on the L1 track', () => {
    const r = routeVoiceCommand('teach me the tier one course', LESSONS)
    expect(r.intent).toBe('teach-course')
    expect(r.target).toBe('SOC-101')
    const r2 = routeVoiceCommand('teach me everything from scratch', LESSONS)
    expect(r2.intent).toBe('teach-course')
    expect(r2.target).toBe('SOC-101')
  })

  test('lecture control verbs only while a lecture is live', () => {
    expect(routeVoiceCommand('next', LESSONS).intent).not.toBe('lecture-next') // no lecture → falls through (ask/navigate)
    expect(routeVoiceCommand('next', LESSONS, { lectureLive: true }).intent).toBe('lecture-next')
    // v255 repair: "say that again" is a CONVERSATIONAL repeat (the
    // 1e06784 intents-first doctrine) — and its handler re-speaks the
    // live lecture part anyway (voice-hub case 'repeat'), so the
    // behavior the v131 test wanted is preserved under the new intent.
    expect(['repeat', 'lecture-repeat']).toContain(routeVoiceCommand('say that again', LESSONS, { lectureLive: true }).intent)
    expect(routeVoiceCommand('explain it simpler', LESSONS, { lectureLive: true }).intent).toBe('lecture-easier')
    expect(routeVoiceCommand('go deeper', LESSONS, { lectureLive: true }).intent).toBe('lecture-harder')
  })

  test('quiz-answer gating: letters, spoken numbers, freeform', () => {
    expect(routeVoiceCommand('b', LESSONS, { awaitingAnswer: true }).intent).toBe('lecture-answer')
    expect(routeVoiceCommand('b', LESSONS, { awaitingAnswer: true }).target).toBe('1') // option index
    expect(routeVoiceCommand('the second one', LESSONS, { awaitingAnswer: true }).question).toBe('the second one')
    expect(routeVoiceCommand('b', LESSONS).intent).not.toBe('lecture-answer') // no gate → not an answer
  })

  test('teach does not hijack navigation or narration', () => {
    expect(routeVoiceCommand('open the training lab', LESSONS).intent).toBe('navigate')
    expect(routeVoiceCommand('pause', LESSONS, { hasActiveNarration: true }).intent).toBe('narration-pause')
    expect(routeVoiceCommand('teach me the phishing lesson', LESSONS).intent).toBe('open-lesson') // lesson noun → open, falls to lecture via UI
  })
})

/* ---------------- 2. aliases + levels ---------------- */

describe('v131 course aliases + view aliases', () => {
  test('every course alias is a REAL track code', () => {
    const codes = new Set(ACADEMY_TRACKS.map((t) => t.code))
    for (const a of VOICE_COURSE_ALIASES) expect(codes.has(a.code)).toBeTrue()
    expect(VOICE_COURSE_ALIASES.length).toBe(ACADEMY_TRACKS.length)
  })

  test('view aliases survive v131 (regression)', () => {
    expect(VOICE_VIEW_ALIASES.length).toBeGreaterThanOrEqual(19)
    expect(routeVoiceCommand('hey soc, open the training lab', LESSONS).target).toBe('training')
  })
})

/* ---------------- 3. professor route contracts ---------------- */

describe('v131 professor route contract', () => {
  test('bad lessonId → 400', async () => {
    const res = await POST(jsonReq({ task: 'professor', payload: { action: 'lecture', lessonId: '999.9' } }))
    expect(res.status).toBe(400)
  })

  test('grade without answer → 400', async () => {
    const res = await POST(jsonReq({ task: 'professor', payload: { action: 'grade' } }))
    expect(res.status).toBe(400)
  })

  test('grade with an answer (AI off → honest fallback grade)', async () => {
    const res = await POST(jsonReq({ task: 'professor', payload: { action: 'grade', answer: 'you check the headers first', question: 'What do you read first?', expected: 'the headers' } }))
    expect(res.status).toBe(200)
    const j = (await res.json()) as { ok: boolean; source: string; data: { score: number; feedback: string; modelAnswer: string; next: string } }
    expect(j.ok).toBeTrue()
    expect(j.data.score).toBeGreaterThanOrEqual(0)
    expect(j.data.score).toBeLessThanOrEqual(100)
    expect(j.data.modelAnswer.length).toBeGreaterThan(0)
  })

  test('lecture (AI off → the lesson itself becomes the lecture)', async () => {
    const lesson = ACADEMY_TRACKS[1]!.lessons[0]! // a real SOC-201 lesson
    const res = await POST(jsonReq({ task: 'professor', payload: { action: 'lecture', lessonId: lesson.id } }))
    expect(res.status).toBe(200)
    const j = (await res.json()) as {
      ok: boolean
      source: string
      data: { topic: string; parts: Array<{ title: string; lecture: string; quiz: string; quizOptions: string[]; quizAnswer: number; quizExplain: string }>; study: Array<{ course: string; lesson: string }>; example?: unknown; level?: string }
    }
    expect(j.ok).toBeTrue()
    expect(j.data.parts.length).toBeGreaterThanOrEqual(2)
    for (const part of j.data.parts) {
      expect(part.lecture.length).toBeGreaterThan(60)      // real teaching prose
      expect(part.quiz.length).toBeGreaterThan(10)        // a check question
      expect(part.quizOptions.length).toBeGreaterThanOrEqual(3)
    }
    // study names must be REAL
    for (const st of j.data.study) {
      const tr = ACADEMY_TRACKS.find((t) => t.code === st.course)
      expect(tr).toBeTruthy()
      expect(tr!.lessons.some((l) => l.title === st.lesson)).toBeTrue()
    }
  })
})

/* ---------------- 4. registry ---------------- */

describe('v131 registry', () => {
  test('professor is the 25th AI task', () => {
    expect(AI_TASKS).toContain('professor')
    expect(AI_TASKS.length).toBe(25)
  })
})
