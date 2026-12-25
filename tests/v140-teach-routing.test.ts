// v140 regression tests: the teach-me routing failure the user hit —
// "teach me how to investigate efficient email analysis" must route to
// the phishing LESSON (teach-topic), never to narration-play's
// "Nothing is playing right now" dead end. Plus module-phrasing
// coverage and the new lesson-matching helpers.
import { describe, test, expect } from 'bun:test'
import { routeVoiceCommand, bestLessonForUtterance, findLessonByTitle, type LessonRef } from '../src/lib/soc/voice-intents'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'

const LESSONS: LessonRef[] = ACADEMY_TRACKS.flatMap((t) =>
  t.lessons.map((l) => ({ code: t.code, title: l.title })),
)

describe('v140 teach routing — the exact user failure', () => {
  test('the user utterance routes to the phishing lesson, not narration', () => {
    const r = routeVoiceCommand('teach me how to investigate efficient email analysis', LESSONS, {})
    expect(r.intent).toBe('teach-topic')
    expect(r.target).toBe('Email analysis fundamentals')
  })

  test('email-analysis phrasings all reach the phishing lesson', () => {
    for (const u of [
      'teach me how to analyze emails',
      'teach me email analysis',
      'teach me the module on email analysis',
      'teach me how to analyze an email',
      'teach me analyzing emails efficiently',
    ]) {
      const r = routeVoiceCommand(u, LESSONS, {})
      expect(r.intent).toBe('teach-topic')
      expect(r.target).toBe('Email analysis fundamentals')
    }
  })

  test('module wording without a topic → full curriculum (teach-course)', () => {
    for (const u of ['teach me the whole module', 'teach me everything in this module', 'teach me all modules', 'teach me everything', 'teach me from the beginning', 'teach me from scratch', 'teach me the basics']) {
      const r = routeVoiceCommand(u, LESSONS, {})
      expect(r.intent).toBe('teach-course')
      expect(r.target).toBe('SOC-101')
    }
  })

  test('course aliases still route to their course', () => {
    expect(routeVoiceCommand('teach me the tier one course', LESSONS, {}).target).toBe('SOC-101')
    expect(routeVoiceCommand('teach me the tier two course', LESSONS, {}).target).toBe('SOC-201')
    expect(routeVoiceCommand('teach me the tier three course', LESSONS, {}).target).toBe('SOC-301')
  })

  test('other topics keep their exact lessons', () => {
    // v151: expectations re-pointed at the real seven-course lesson titles
    // (verified empirically against the live router)
    const cases: Array<[string, string]> = [
      ['teach me malware analysis', 'Advanced malware analysis'],
      ['teach me network forensics', 'Network traffic analysis: pcap, Wireshark and Zeek'],
      ['teach me threat intelligence', 'Threat intelligence operations'],
      ['teach me incident response', 'Incident response basics: NIST 800-61'],
      ['teach me siem queries', 'SIEM fundamentals: from search to detection'],
      // v255 repair: "teach me how to investigate an alert" is the
      // BARE investigation request — since 383f93f it routes to the
      // teach-investigation spoken script (pinned in voice-nemotron);
      // the alert-triage LESSON is still reachable with topic words:
      ['teach me the alert triage workflow', 'The alert triage workflow end to end'],
    ]
    for (const [u, title] of cases) {
      const r = routeVoiceCommand(u, LESSONS, {})
      expect(r.intent).toBe('teach-topic')
      expect(r.target).toBe(title)
    }
    expect(routeVoiceCommand('teach me how to investigate an alert', LESSONS, {}).intent).toBe('teach-investigation')
  })

  test('narration verbs unaffected (play/read still narration-play)', () => {
    expect(routeVoiceCommand('play the lesson', LESSONS, {}).intent).toBe('narration-play')
    expect(routeVoiceCommand('read it aloud', LESSONS, {}).intent).toBe('narration-play')
    expect(routeVoiceCommand('pause', LESSONS, { hasActiveNarration: true }).intent).toBe('narration-pause')
    expect(routeVoiceCommand('resume', LESSONS, { hasActiveNarration: true }).intent).toBe('narration-resume')
  })

  test('a teach verb with NO lesson match falls to ask (never dead-ends to narration)', () => {
    const r = routeVoiceCommand('teach me quantum chromodynamics', LESSONS, {})
    expect(r.intent).not.toBe('narration-play')
  })
})

describe('v140 lesson-matching helpers', () => {
  test('bestLessonForUtterance recovers the phishing lesson from rough phrasing', () => {
    const best = bestLessonForUtterance('efficient email analysis investigation', LESSONS)
    expect(best?.title).toBe('Email analysis fundamentals')
  })

  test('bestLessonForUtterance returns null for unrelated content', () => {
    expect(bestLessonForUtterance('quantum chromodynamics', LESSONS)).toBeNull()
  })

  test('findLessonByTitle is exact and case-insensitive', () => {
    const found = findLessonByTitle('email analysis fundamentals', LESSONS)
    expect(found?.code).toBe('SOC-101')
    expect(findLessonByTitle('no such lesson', LESSONS)).toBeNull()
    expect(findLessonByTitle(undefined, LESSONS)).toBeNull()
  })
})
