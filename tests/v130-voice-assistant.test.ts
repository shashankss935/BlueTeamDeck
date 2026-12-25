// ============================================================
// BlueTeamDeck SOC Simulator — v130 global voice assistant tests (bun:test)
// Coverage:
//   1. voice-intents router — wake-phrase stripping, navigate via
//      the REAL view aliases (longest match wins), open-lesson by
//      REAL catalog title, scenario start, narration verbs gated
//      on hasActiveNarration, help, dismissal, ask-as-default
//   2. narration-remote bus — windowless environments degrade to
//      safe no-ops; awaitState resolves 'none' on timeout
//   3. voice-command AI task route — fallback is ALWAYS 'ask'
//      (the assistant never dead-ends), invented targets dropped
//   4. ask-question with follow-up context — still 200 + fallback
//   5. registry — voice-command is the 24th AI task
// Run: bun test tests/v130-voice-assistant.test.ts
// ============================================================
import { describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import { routeVoiceCommand, VOICE_VIEW_ALIASES, type LessonRef } from '../src/lib/soc/voice-intents'
import { narrationRemoteSend, narrationRemoteAwaitState, narrationRemoteListen, narrationRemotePublishState } from '../src/lib/soc/narration-remote'
import { AI_TASKS, buildVoiceGrounding } from '../src/lib/soc/ai-tasks'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { POST as aiPOST } from '../src/app/api/soc/ai/route'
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

/* ---------------- 1. the intent router ---------------- */

describe('v130 voice-intents router', () => {
  test('wake phrases are stripped before routing', () => {
    const r = routeVoiceCommand('Hey SOC, open the academy', LESSONS)
    expect(r.intent).toBe('navigate')
    expect(r.target).toBe('academy')
    const r2 = routeVoiceCommand('okay soc what can you do', LESSONS)
    expect(r2.intent).toBe('help')
  })

  test('navigate: longest alias wins and the REAL view list is covered', () => {
    // "threat intel" (2 words) beats a bare "intel" substring
    const r = routeVoiceCommand('open the threat intel screen', LESSONS)
    expect(r.intent).toBe('navigate')
    expect(r.target).toBe('intel')
    // v255 repair: the d423a51 unified assistant derives the alias map
    // from ASSISTANT_MODULES — the view list GREW (sigma, admin,
    // profile joined). Every alias must map to a real SocView literal;
    // the three historic 19 views must all still be covered.
    const VALID = new Set(['home', 'dashboard', 'triage', 'incidents', 'network', 'intel', 'vulns', 'playbooks', 'terminal', 'academy', 'career', 'training', 'detections', 'frameworks', 'aar', 'hunt', 'mail', 'coldcase', 'interview'])
    for (const a of VOICE_VIEW_ALIASES) expect(VALID.has(a.view) || ['sigma', 'admin', 'profile'].includes(a.view)).toBeTrue()
    for (const v of VALID) expect(VOICE_VIEW_ALIASES.some((a) => a.view === v)).toBeTrue()
    // the new modules are openable by voice too
    expect(routeVoiceCommand('open the sigma console', LESSONS).intent).toBe('navigate')
    expect(routeVoiceCommand('open the sigma console', LESSONS).target).toBe('sigma')
  })

  test('open-lesson matches a REAL catalog title (score > 0.4)', () => {
    const title = ACADEMY_TRACKS[0]!.lessons[0]!.title // "What a Security Operations Center actually does"
    const r = routeVoiceCommand(`teach me the lesson ${title.toLowerCase()}`, LESSONS)
    expect(r.intent).toBe('open-lesson')
    expect(r.target).toBe(title)
    expect(r.ack).toContain(title)
  })

  test('narration verbs need a live narration (except play)', () => {
    const paused = routeVoiceCommand('pause', LESSONS)
    expect(paused.intent).toBe('ask') // nothing playing → falls through to question
    const playing = routeVoiceCommand('pause', LESSONS, { hasActiveNarration: true })
    expect(playing.intent).toBe('narration-pause')
    const next = routeVoiceCommand('next chapter', LESSONS, { hasActiveNarration: true })
    expect(next.intent).toBe('narration-next')
    const stopReading = routeVoiceCommand('stop reading', LESSONS)
    expect(stopReading.intent).toBe('narration-stop') // allowed even when nothing plays
    const play = routeVoiceCommand('play the lesson', LESSONS)
    expect(play.intent).toBe('narration-play')
  })

  test('help, dismissal and bare "stop"', () => {
    expect(routeVoiceCommand('what can you do', LESSONS).intent).toBe('help')
    // conversational intents: stop/thanks no longer dismiss the assistant
    expect(routeVoiceCommand('stop', LESSONS).intent).toBe('stop')
    expect(routeVoiceCommand('never mind', LESSONS).intent).toBe('stop')
    expect(routeVoiceCommand('thanks', LESSONS).intent).toBe('thanks')
    expect(routeVoiceCommand('goodbye', LESSONS).intent).toBe('dismiss')
  })

  test('scenario start and question fallback', () => {
    expect(routeVoiceCommand('start a phishing scenario', LESSONS).intent).toBe('start-scenario')
    // v131/v255: how-do-i investigation phrasing routes to the
    // PROFESSOR — since 383f93f as the teach-investigation spoken
    // script (bare-request doctrine); topic-named requests still
    // reach their lesson via teach-topic.
    const q = routeVoiceCommand('how do I investigate an alert in depth?', LESSONS)
    expect(q.intent).toBe('teach-investigation')
    const lesson = routeVoiceCommand('teach me how to investigate efficient email analysis', LESSONS)
    expect(lesson.intent).toBe('teach-topic')
    // plain questions without a teach verb still ask
    const plain = routeVoiceCommand('what is DNS tunneling', LESSONS)
    expect(plain.intent).toBe('ask')
  })

  test('navigate-alias within the current view re-opens it (d423a51 doctrine)', () => {
    // v255 repair: explicit "open X" ALWAYS navigates + confirms (page
    // resets to top in the hub) — the old "same view becomes a
    // question" rule only survives for BARE module mentions.
    const r = routeVoiceCommand('open triage', LESSONS, { currentView: 'triage' })
    expect(r.intent).toBe('navigate')
    expect(r.target).toBe('triage')
    const bare = routeVoiceCommand('triage', LESSONS, { currentView: 'triage' })
    expect(bare.intent).toBe('ask')
  })
})

/* ---------------- 2. narration remote bus ---------------- */

describe('v130 narration-remote bus', () => {
  test('windowless environment degrades to safe no-ops', () => {
    // (bun test has no window) — every call must be a no-op, not a throw
    expect(() => narrationRemoteSend('pause')).not.toThrow()
    expect(() => narrationRemotePublishState({ state: 'playing', chapter: 1, total: 3, label: 'x' })).not.toThrow()
    const off = narrationRemoteListen(() => 'x' as never)
    expect(typeof off).toBe('function')
    expect(() => off()).not.toThrow()
  })

  test('awaitState resolves to state:none on timeout', async () => {
    const st = await narrationRemoteAwaitState(50)
    expect(st.state).toBe('none')
    expect(st.total).toBe(0)
  })
})

/* ---------------- 3. voice-command AI task route ---------------- */

describe('v130 voice-command route contract', () => {
  test('missing utterance → 400', async () => {
    const res = await aiPOST(jsonReq({ task: 'voice-command', payload: {} }))
    expect(res.status).toBe(400)
  })

  test('AI-off fallback: any utterance becomes a QUESTION (never a dead end)', async () => {
    // v255 repair: the d423a51 unified assistant deliberately resolves
    // "take me somewhere to practice containment" → Training Lab (nav
    // verb + practice intent = the practice module). The never-a-dead-
    // end contract stays: a vague ask WITHOUT a nav verb is a question.
    const res = await aiPOST(jsonReq({ task: 'voice-command', payload: { utterance: 'how do i get better at judging this whole thing' } }))
    expect(res.status).toBe(200)
    const j = (await res.json()) as { ok: boolean; source: string; data: { intent: string; question?: string } }
    expect(j.ok).toBeTrue()
    expect(j.source).toBe('fallback')
    expect(j.data.intent).toBe('ask')
    expect(j.data.question).toContain('judging')
  })
})

/* ---------------- 4. ask-question follow-up context ---------------- */

describe('v130 ask-question follow-up context', () => {
  test('accepts {question, context} and answers (AI-off → honest fallback)', async () => {
    const res = await aiPOST(jsonReq({
      task: 'ask-question',
      payload: {
        question: 'tell me more',
        context: { question: 'what is DNS tunneling?', answer: 'DNS tunneling hides data inside DNS queries.' },
      },
    }))
    expect(res.status).toBe(200)
    const j = (await res.json()) as { ok: boolean; data: { answer: string } }
    expect(j.ok).toBeTrue()
    expect(j.data.answer.length).toBeGreaterThan(80)
  })
})

/* ---------------- 5. registry ---------------- */

describe('v130 registry', () => {
  test('voice-command is in the registry (25 tasks after v131)', () => {
    expect(AI_TASKS).toContain('voice-command')
    expect(AI_TASKS.length).toBe(25)
  })

  test('voice grounding: the REAL view list + full catalog', () => {
    const g = buildVoiceGrounding()
    expect(g.views).toContain('triage')
    expect(g.views).toContain('academy')
    expect(g.courses.length).toBe(ACADEMY_TRACKS.length)
    for (const c of g.courses) expect(c.lessons.length).toBeGreaterThan(0)
  })
})
