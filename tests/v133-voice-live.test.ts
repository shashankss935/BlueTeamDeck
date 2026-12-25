// BlueTeamDeck SOC Simulator — v133 voice assistant tests (bun:test)
//
// The v133 upgrade: the assistant talks FREELY for learning —
//   1. NO WAKE WORD — nothing waits for "Hey SOC"; the router
//      treats every utterance directly (old wake prefixes are
//      still stripped for muscle-memory compat).
//   2. The live engine — one continuous recognition with interim
//      results; the dead-end "Listening… with nothing running"
//      bug (srTurnCapture resolving on Chrome's routine
//      no-speech onend and never re-arming) is structurally gone:
//      onend restarts while micLive, turns route during capture.
//   3. These tests cover the pure router surface + the persistent
//      contracts the UI depends on. (The SR event loop itself is
//      browser-only and is verified live with Playwright.)
// Run: bun test tests/v133-voice-live.test.ts

import { describe, expect, test } from 'bun:test'
import { routeVoiceCommand, VOICE_VIEW_ALIASES, VOICE_COURSE_ALIASES, type LessonRef } from '../src/lib/soc/voice-intents'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'

const LESSONS: LessonRef[] = ACADEMY_TRACKS.flatMap((t) => t.lessons.map((l) => ({ code: t.code, title: l.title })))

describe('v133 no-wake-word routing', () => {
  test('a bare utterance routes directly — no wake prefix needed anywhere', () => {
    // the core upgrade: speak like a person, get routed like a command
    expect(routeVoiceCommand('open the academy', LESSONS).intent).toBe('navigate')
    expect(routeVoiceCommand('what is DNS tunneling', LESSONS).intent).toBe('ask')
    expect(routeVoiceCommand('teach me phishing analysis', LESSONS).intent).toBe('teach-topic')
    expect(routeVoiceCommand('play the lesson', LESSONS).intent).toBe('narration-play')
    expect(routeVoiceCommand('what can you do', LESSONS).intent).toBe('help')
  })

  test('old "Hey SOC" prefixes still work — stripped, never required', () => {
    // compat: muscle memory from v130 must not break, but nothing WAITS on it
    const r = routeVoiceCommand('hey soc, open the training lab', LESSONS)
    expect(r.intent).toBe('navigate')
    expect(r.target).toBe('training')
    const q = routeVoiceCommand('hey soc, what is a SIEM', LESSONS)
    expect(q.intent).toBe('ask')
    expect((q.question ?? '').toLowerCase()).not.toContain('hey soc')
  })

  test('learning requests route to the professor without any wake phrase', () => {
    const t = routeVoiceCommand('teach me the tier one course', LESSONS)
    expect(t.intent).toBe('teach-course')
    expect(t.target).toBe('SOC-101')
    const topic = routeVoiceCommand('teach me how to investigate an alert', LESSONS)
    // v255 repair: bare investigation request → the 383f93f spoken
    // script doctrine; a topic-named teach request still reaches its
    // lesson (both pinned in voice-nemotron / v140 tests).
    expect(topic.intent).toBe('teach-investigation')
    const lesson = routeVoiceCommand('teach me how to investigate efficient email analysis', LESSONS)
    expect(lesson.intent).toBe('teach-topic')
    // lecture controls while teaching
    const next = routeVoiceCommand('next', LESSONS, { lectureLive: true })
    expect(next.intent).toBe('lecture-next')
    const easier = routeVoiceCommand('explain it simpler', LESSONS, { lectureLive: true })
    expect(easier.intent).toBe('lecture-easier')
    // a quiz answer while awaiting one
    const ans = routeVoiceCommand('b', LESSONS, { lectureLive: true, awaitingAnswer: true })
    expect(ans.intent).toBe('lecture-answer')
    expect(ans.target).toBe('1')
  })

  test('the view/course alias tables stay complete (18 views, 7 courses)', () => {
    expect(VOICE_VIEW_ALIASES.length).toBeGreaterThanOrEqual(18)
    expect(VOICE_COURSE_ALIASES.length).toBe(7)
    for (const a of VOICE_COURSE_ALIASES) {
      expect(ACADEMY_TRACKS.some((t) => t.code === a.code)).toBeTrue()
    }
  })
})

describe('v133 conversation coverage (the dead-end fix)', () => {
  test('follow-ups and chit-chat all route as questions — a free conversation', () => {
    expect(routeVoiceCommand('tell me more', LESSONS).intent).toBe('ask')
    expect(routeVoiceCommand('why though', LESSONS).intent).toBe('ask')
    expect(routeVoiceCommand('continue', LESSONS).intent).toBe('ask')
    expect(routeVoiceCommand('and what about l1', LESSONS).intent).toBe('ask')
  })

  test('dismiss stays a first-class exit from the free conversation', () => {
    expect(routeVoiceCommand('stop', LESSONS).intent).toBe('stop')
    expect(routeVoiceCommand('goodbye', LESSONS).intent).toBe('dismiss')
    expect(routeVoiceCommand('thank you', LESSONS).intent).toBe('thanks')
  })

  test('narration control works without a wake word when a player is live', () => {
    expect(routeVoiceCommand('pause', LESSONS, { hasActiveNarration: true }).intent).toBe('narration-pause')
    expect(routeVoiceCommand('next chapter', LESSONS, { hasActiveNarration: true }).intent).toBe('narration-next')
    // and honestly falls through when nothing plays
    expect(routeVoiceCommand('pause', LESSONS).intent).toBe('ask')
  })
})
