// ============================================================
// BlueTeamDeck SOC Simulator — v129 voice tutor tests (bun:test)
// Coverage:
//   1. narrationText / lessonNarration / scenarioNarration —
//      markdown-lite folds to speakable prose, every chapter is
//      non-empty and under the TTS route's char limit, lesson
//      chapters cover the real pedagogy blocks
//   2. buildStudyGrounding — glossary slice relevant to the
//      question, real course catalog
//   3. ask-question fallback — keyword-routed study picks point
//      at REAL (course, lesson) pairs; askQuestionFallback for
//      the canonical questions (how to investigate an alert in
//      depth; network basics)
//   4. ask-question route contract — POST /api/soc/ai: short
//      question 400, real question 200 with fallback data (AI
//      off in tests), study picks are real catalog pairs
//   5. tutor routes — POST /api/soc/tutor/voice: no text 400;
//      POST /api/soc/tutor/ask: bad audio 400, valid WAV → stub
//      transcription (NODE_ENV=test), quota-shaped response
//   6. registry — ask-question is the 23rd AI task
// Run: bun test tests/v129-voice-tutor.test.ts
// ============================================================
import { describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import {
  narrationText, lessonNarration, scenarioNarration, tutorSpeed, isTutorKind, VOICE_TUTOR_MAX_TTS_CHARS,
} from '../src/lib/soc/tutor-voice'
import { buildStudyGrounding } from '../src/lib/soc/ai-tasks'
import { AI_TASKS } from '../src/lib/soc/ai-tasks'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { POST as aiPOST } from '../src/app/api/soc/ai/route'
import { POST as voicePOST } from '../src/app/api/soc/tutor/voice/route'
// v150 no-speech path: the ask route's TEST_STUB honors SOC_TUTOR_ASR_EMPTY
// (checked at CALL time, not module scope), so the stub can simulate BOTH
// outcomes — spoken text (ok:true) and 200-but-empty (code:'no-speech') —
// without env flags needing to be set before the import is evaluated.
import { POST as askPOST } from '../src/app/api/soc/tutor/ask/route'
import { TEST_COOKIE } from './authed'

const AI_URL = 'http://localhost:3000/api/soc/ai'
const VOICE_URL = 'http://localhost:3000/api/soc/tutor/voice'
const ASK_URL = 'http://localhost:3000/api/soc/tutor/ask'

function jsonReq(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
  }) as NextRequest
}

/** minimal WAV with 1s of near-silence (enough for the route's
 *  wavDurationSec + splitWavForAsr to be exercised) */
function tinyWavBase64(): string {
  const rate = 16000
  const samples = new Float32Array(rate) // 1 s
  const buf = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buf)
  const w = (o: string, s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)) }
  w(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); w(8, 'WAVE')
  w(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true)
  w(36, 'data'); view.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) view.setInt16(44 + i * 2, Math.round((samples[i] ?? 0) * 8000), true)
  return Buffer.from(buf).toString('base64')
}

/* ---------------- 1. narration builders ---------------- */

describe('v129 narration builders', () => {
  test('narrationText folds markdown-lite to speakable prose', () => {
    const out = narrationText('## Header\n\nSome **bold** and `code` and [link](http://x).\n\n- point one\n- point two\n')
    expect(out).not.toContain('##')
    expect(out).not.toContain('**')
    expect(out).not.toContain('`')
    expect(out).not.toContain('](http')
    expect(out).toContain('point:')
    expect(out.length).toBeGreaterThan(10)
  })

  test('lessonNarration: every chapter non-empty and under the TTS limit, sections covered', () => {
    // the live academy-tracks shape: sections + tips + quiz (the richer
    // enrichment blocks are optional and absent on this build) — the
    // narration builder must speak whatever the lesson actually HAS
    const track = ACADEMY_TRACKS[0]!
    const lesson = track.lessons.find((l) => l.sections.length > 1) ?? track.lessons[0]!
    const chapters = lessonNarration(lesson as never)
    expect(chapters.length).toBeGreaterThanOrEqual(2)
    for (const ch of chapters) {
      expect(ch.trim().length).toBeGreaterThan(15)
      expect(ch.length).toBeLessThanOrEqual(VOICE_TUTOR_MAX_TTS_CHARS)
    }
    // section headings become chapter openers (the core narration surface)
    expect(chapters.some((c) => lesson.sections.some((s) => c.startsWith(`${s.h}.`)))).toBeTrue()
    // and when the richer blocks ARE present they narrate too
    const rich = ACADEMY_TRACKS.flatMap((t) => t.lessons).find((l) => (l as { worked?: unknown }).worked) as (typeof lesson & { worked?: unknown }) | undefined
    if (rich) {
      const richChapters = lessonNarration(rich as never)
      expect(richChapters.some((c) => /Worked investigation/i.test(c))).toBeTrue()
    }
  })

  test('scenarioNarration: mission + objectives chapters', () => {
    const chapters = scenarioNarration('Credential misuse on a finance endpoint. Multiple failures then a success from a new subnet.', ['pivot on the strongest entity', 'scope the blast radius'])
    expect(chapters.length).toBe(2)
    expect(chapters[0]!).toContain('Your mission')
    expect(chapters[1]!).toContain('You will practice')
    for (const c of chapters) expect(c.length).toBeLessThanOrEqual(VOICE_TUTOR_MAX_TTS_CHARS)
  })

  test('tutor pacing vocabulary', () => {
    expect(isTutorKind('lecture')).toBeTrue()
    expect(isTutorKind('nonsense')).toBeFalse()
    expect(tutorSpeed('lecture')).toBeLessThan(tutorSpeed('ack'))
  })
})

/* ---------------- 2. grounding ---------------- */

describe('v129 buildStudyGrounding', () => {
  test('carries the real catalog and a relevant glossary slice', () => {
    // v255 repair: relevance-only grounding (the 1e06784 doctrine) means
    // a question containing NO glossary term grounds ZERO terms — the
    // old probe phrase ("…in depth?") matched nothing. A question that
    // actually names a term ("false positive triage") grounds the slice.
    const g = buildStudyGrounding('how do I triage a false positive alert?')
    expect(g.courses.length).toBe(ACADEMY_TRACKS.length)
    for (const c of g.courses) expect(c.lessons.length).toBeGreaterThan(0)
    expect(g.glossary.length).toBeGreaterThan(0)
    expect(g.glossary.length).toBeLessThanOrEqual(12)
  })

  test('networking question surfaces network glossary terms', () => {
    const g = buildStudyGrounding('what is DNS tunneling in networking basics?')
    const hay = g.glossary.map((x) => `${x.term} ${x.def}`).join(' ').toLowerCase()
    expect(hay.length).toBeGreaterThan(0)
    expect(/dns|tunnel|network|domain/.test(hay)).toBeTrue()
  })
})

/* ---------------- 3. fallback discipline ---------------- */

describe('v129 ask-question fallback (AI off)', () => {
  test('"how to investigate an alert in depth" routes to a real SOC-201 lesson', async () => {
    const g = buildStudyGrounding('how do I investigate an alert in depth')
    const res = await aiPOST(jsonReq(AI_URL, { task: 'ask-question', payload: { question: 'how do I investigate an alert in depth?' } }))
    expect(res.status).toBe(200)
    const j = (await res.json()) as { ok: boolean; source: string; data: { answer: string; study: Array<{ course: string; lesson: string }>; terms: Array<{ term: string; def: string }> } }
    expect(j.ok).toBeTrue()
    expect(j.source).toBe('fallback')
    expect(j.data.answer.length).toBeGreaterThan(80)
    expect(j.data.study.length).toBeGreaterThanOrEqual(1)
    for (const s of j.data.study) {
      const track = ACADEMY_TRACKS.find((t) => t.code === s.course)
      expect(track).toBeTruthy()
      expect(track!.lessons.some((l) => l.title === s.lesson)).toBeTrue()
    }
    expect(g.courses.length).toBe(ACADEMY_TRACKS.length)
  })

  test('networking basics question routes to a real networking lesson', async () => {
    const res = await aiPOST(jsonReq(AI_URL, { task: 'ask-question', payload: { question: 'basics of network traffic and DNS logs?' } }))
    const j = (await res.json()) as { ok: boolean; data: { study: Array<{ course: string; lesson: string }> } }
    expect(j.ok).toBeTrue()
    // v151: the real curriculum puts networking in NET-401 / SOC-101
    expect(j.data.study.some((s) => /network/i.test(s.lesson))).toBeTrue()
  })
})

/* ---------------- 4. route contracts ---------------- */

describe('v129 ask-question route contract', () => {
  test('too-short question → 400', async () => {
    const res = await aiPOST(jsonReq(AI_URL, { task: 'ask-question', payload: { question: 'a' } }))
    expect(res.status).toBe(400)
  })

  test('missing payload → 400 with guidance', async () => {
    const res = await aiPOST(jsonReq(AI_URL, { task: 'ask-question', payload: {} }))
    expect(res.status).toBe(400)
    const j = (await res.json()) as { error?: string }
    expect(j.error).toContain('question')
  })
})

describe('v129 tutor voice route contract', () => {
  test('no text → 400', async () => {
    const res = await voicePOST(jsonReq(VOICE_URL, { text: '' }))
    expect(res.status).toBe(400)
  })

  test('oversized text → 400 with narrate-by-section guidance', async () => {
    const res = await voicePOST(jsonReq(VOICE_URL, { text: 'x'.repeat(VOICE_TUTOR_MAX_TTS_CHARS + 1) }))
    expect(res.status).toBe(400)
    const j = (await res.json()) as { message?: string }
    expect(j.message).toContain('section')
  })
})

describe('v129 tutor ask route contract', () => {
  test('bad audio → 400', async () => {
    const res = await askPOST(jsonReq(ASK_URL, { audio_base64: 'zzz' }))
    expect(res.status).toBe(400)
  })

  test('missing audio → 400', async () => {
    const res = await askPOST(jsonReq(ASK_URL, {}))
    expect(res.status).toBe(400)
  })

  test('valid WAV → 200 with stub transcription (NODE_ENV=test)', async () => {
    const res = await askPOST(jsonReq(ASK_URL, { audio_base64: tinyWavBase64() }))
    expect(res.status).toBe(200)
    const j = (await res.json()) as { ok: boolean; text: string; parts: { total: number; done: number; failed: number }; durationSec: number }
    expect(j.ok).toBeTrue()
    expect(j.text.length).toBeGreaterThan(0)
    expect(j.parts.done).toBeGreaterThanOrEqual(1)
    expect(j.durationSec).toBeGreaterThan(0)
  })

  // v150: silence must NOT be reported as a quota problem. A 200-but-empty
  // transcript (no speech) gets its own code so the client says "check the
  // mic and record again" instead of "retry in a minute" — a retry that can
  // never succeed and burns real ASR quota on silence.
  test('all parts 200-but-empty → code "no-speech", NOT "quota" (v150)', async () => {
    process.env.SOC_TUTOR_ASR_EMPTY = '1' // stub answers empty — read at CALL time
    try {
      const res = await askPOST(jsonReq(ASK_URL, { audio_base64: tinyWavBase64() }))
      expect(res.status).toBe(200)
      const j = (await res.json()) as { ok: boolean; code?: string; message?: string; retryInSec?: number }
      expect(j.ok).toBeFalse()
      expect(j.code).toBe('no-speech')
      expect(j.message).toContain('no speech')
      expect(j.retryInSec).toBeUndefined() // retrying the same silence is pointless — no countdown
    } finally {
      delete process.env.SOC_TUTOR_ASR_EMPTY
    }
  })
})

/* ---------------- 5. registry ---------------- */

describe('v129 registry', () => {
  test('ask-question is the 23rd AI task', () => {
    expect(AI_TASKS).toContain('ask-question')
    expect(AI_TASKS.length).toBe(25) // v131: +voice-command +professor
  })
})
