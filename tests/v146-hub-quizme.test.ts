// v146 tests — hub layout persistence + the quiz-me intent + topic→lesson mapping
import { describe, test, expect } from 'bun:test'
import { readHubLayout, writeHubLayout, DEFAULT_HUB_LAYOUT } from '../src/lib/soc/hub-layout'
import { routeVoiceCommand } from '../src/lib/soc/voice-intents'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { lessonQuiz } from '../src/lib/soc/academy-quiz-bank'

const lessons = ACADEMY_TRACKS.flatMap((t) => t.lessons.map((l) => ({ code: t.code, title: l.title })))

describe('v146 hub layout persistence', () => {
  // bun has no window/localStorage — polyfill both so the test exercises
  // the REAL storage path (same as the browser)
  const store = new Map<string, string>()
  ;(globalThis as { window?: unknown }).window = { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) } }

  test('write→read round-trips a dragged position + minimized', () => {
    const clean = writeHubLayout({ x: 240, y: 160, minimized: true })
    expect(clean).toEqual({ x: 240, y: 160, minimized: true })
    expect(readHubLayout()).toEqual({ x: 240, y: 160, minimized: true })
  })
  test('update writes merge with what is stored (drag then minimize)', () => {
    writeHubLayout({ x: 100, y: 80, minimized: false })
    writeHubLayout({ x: 100, y: 80, minimized: true })
    expect(readHubLayout()).toEqual({ x: 100, y: 80, minimized: true })
  })
  test('corrupt row falls back to defaults (never bricks the hub)', () => {
    ;(globalThis as { window?: unknown }).window = { localStorage: { getItem: () => '{nonsense', setItem: () => {} } }
    expect(readHubLayout()).toEqual(DEFAULT_HUB_LAYOUT)
    delete (globalThis as { window?: unknown }).window
  })
})

describe('v146 quiz-me intent routing', () => {
  test('"quiz me" / "test me" / "bank it" route to quiz-me', () => {
    expect(routeVoiceCommand('quiz me', lessons).intent).toBe('quiz-me')
    expect(routeVoiceCommand('test me', lessons).intent).toBe('quiz-me')
    expect(routeVoiceCommand('run the knowledge check', lessons).intent).toBe('quiz-me')
    expect(routeVoiceCommand('bank it', lessons).intent).toBe('quiz-me')
  })
  test('questions still route to ask (not quiz-me)', () => {
    expect(routeVoiceCommand('what is a DMARC record', lessons).intent).toBe('ask')
    expect(routeVoiceCommand('how do I read headers', lessons).intent).not.toBe('quiz-me')
  })
  test('teach requests still route to teach-topic', () => {
    expect(routeVoiceCommand('teach me phishing analysis', lessons).intent).toBe('teach-topic')
  })
})

describe('v146 walkthrough topics map to lessons WITH graded checks', () => {
  test('every topic lesson exists and has a 5-question quiz', () => {
    // the TOPIC_LESSON map lives in the component; verify the ids it
    // uses all resolve to real lessons with real quizzes
    for (const id of ['l1-12', 'l1-26', 'l1-25', 'l1-01']) {
      const l = ACADEMY_TRACKS.flatMap((t) => t.lessons).find((x) => x.id === id)
      expect(l).toBeTruthy()
      const q = lessonQuiz(id)
      expect(q).toBeTruthy()
      expect(q!.questions.length).toBeGreaterThanOrEqual(5)
    }
  })
})
