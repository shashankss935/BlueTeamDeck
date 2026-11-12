import { describe, expect, test } from 'bun:test'
import {
  isSpeechKind,
  kindFactor,
  speechSpeed,
  speakable,
  speechPauseMs,
  pauseJitterMs,
  gapPauseMs,
  TAIL_MS,
} from '@/lib/soc/interview-speech'
import { concatWavs, encodeWav, wavDurationSec, splitTtsChunks } from '@/lib/soc/interview-wav'

// ============================================================
// v46 Interview Room — speech-text shaping + humanized delivery.
// The interviewer must sound like a person, not a metronome:
// kinds pace the delivery, punctuation decides the pauses,
// dashes/ellipsis never reach the engine, and everything stays
// deterministic so the TTS cache keeps hitting.
// ============================================================

describe('speech kinds — delivery pacing (v46)', () => {
  test('kind guard accepts only the three real kinds', () => {
    expect(isSpeechKind('question')).toBe(true)
    expect(isSpeechKind('ack')).toBe(true)
    expect(isSpeechKind('bridge')).toBe(true)
    expect(isSpeechKind('shout')).toBe(false)
    expect(isSpeechKind('')).toBe(false)
    expect(isSpeechKind(null)).toBe(false)
    expect(isSpeechKind(undefined)).toBe(false)
  })

  test('acks are quicker, bridges deliberate, questions untouched', () => {
    expect(kindFactor('ack')).toBeGreaterThan(kindFactor('question'))
    expect(kindFactor('bridge')).toBeLessThan(kindFactor('question'))
    expect(kindFactor('question')).toBe(1)
    // the personas' measured base speeds ride through unharmed
    expect(speechSpeed('question', 1.02)).toBe(1.02)
    expect(speechSpeed('question', 0.98)).toBe(0.98)
    expect(speechSpeed('ack', 1.0)).toBeGreaterThan(1.0)
    expect(speechSpeed('bridge', 1.0)).toBeLessThan(1.0)
  })

  test('extreme persona speeds clamp into the engine-safe range', () => {
    expect(speechSpeed('bridge', 0.5)).toBeGreaterThanOrEqual(0.75)
    expect(speechSpeed('ack', 2.0)).toBeLessThanOrEqual(1.35)
    // non-finite / zero persona speed falls back to neutral
    expect(speechSpeed('question', NaN)).toBe(1)
    expect(speechSpeed('question', 0)).toBe(1)
  })
})

describe('speakable — text → speakable text', () => {
  test('em-dashes and ellipses become spoken clause breaks', () => {
    expect(speakable('Exactly — you attacked the assumption')).toBe('Exactly, you attacked the assumption')
    expect(speakable('scoping – containment')).toBe('scoping, containment')
    expect(speakable('wait… then pivot')).toBe('wait, then pivot')
    expect(speakable('wait ... then pivot')).toBe('wait, then pivot')
    // no dash or dot-trio may survive into the engine
    const out = speakable('Mm-hm — that tracks… good')
    expect(out).not.toMatch(/[—–]|…|\.\.\./)
  })

  test('markdown emphasis ships nothing into the voice', () => {
    expect(speakable('*key* point')).toBe('key point')
    expect(speakable('use `kql` here')).toBe('use kql here')
    expect(speakable('__underline__')).toBe('underline')
  })

  test('technical tokens pronounce naturally (v38 contract preserved)', () => {
    expect(speakable('MITRE ATT&CK')).toBe('MITRE ATT and CK')
    expect(speakable('R&D team')).toBe('R and D team')
    expect(speakable('85% of hosts')).toBe('85 percent of hosts')
    expect(speakable('issue #4625')).toContain('number 4625')
    expect(speakable('e.g. ransomware')).toBe('for example, ransomware')
    expect(speakable('SIEM vs EDR')).toBe('SIEM versus EDR')
    expect(speakable('C2 beacon')).toBe('C-two beacon')
    expect(speakable('phishing → credential theft')).toBe('phishing to credential theft')
  })

  test('plain prose passes through with collapsed whitespace', () => {
    expect(speakable('a  quiet   answer')).toBe('a quiet answer')
    expect(speakable('')).toBe('')
  })
})

describe('pauses — punctuation-aware, breathing, deterministic', () => {
  test('sentence ends breathe longest, clauses take a half breath', () => {
    expect(speechPauseMs('That closes the round.')).toBe(300)
    expect(speakableReady('?')).toBe(300)
    expect(speechPauseMs('First,')).toBe(200)
    expect(speechPauseMs('the why:')).toBe(200)
    expect(speechPauseMs('no terminator here')).toBe(260)
    expect(speechPauseMs('')).toBe(260)
  })

  test('jitter is deterministic, bounded and not stuck at zero', () => {
    for (const seed of ['alpha', 'beta gamma', 'the second part of a long line.']) {
      const j = pauseJitterMs(seed)
      expect(j).toBe(pauseJitterMs(seed)) // same input → same wobble (cache-safe)
      expect(j).toBeGreaterThanOrEqual(-40)
      expect(j).toBeLessThanOrEqual(40)
    }
    const set = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'part one.', 'part two,'].map(pauseJitterMs))
    expect(set.size).toBeGreaterThan(1) // it actually wobbles
  })

  test('gap pause floors at 120ms and stays inside the sentence band', () => {
    expect(gapPauseMs('Sentence end.')).toBeGreaterThanOrEqual(260) // 300 - 40
    expect(gapPauseMs('Sentence end.')).toBeLessThanOrEqual(340) // 300 + 40
    expect(gapPauseMs('clause,')).toBeGreaterThanOrEqual(160) // 200 - 40
    expect(gapPauseMs('')).toBeGreaterThanOrEqual(120) // hard floor
  })
})

describe('concatWavs — per-gap pauses + tail (v46)', () => {
  const R = 24000
  const tone = (n: number) => encodeWav(new Float32Array(n).fill(0.5), R)
  const framesOf = (buf: Buffer) => Math.round(wavDurationSec(buf) * R)

  test('an explicit pauses array sizes each gap individually', () => {
    const a = tone(2400) // 100 ms
    const b = tone(4800) // 200 ms
    const c = tone(1200) // 50 ms
    const out = concatWavs([a, b, c], { pauses: [400, 100] })
    // data = 100ms + 400ms + 200ms + 100ms + 50ms
    expect(framesOf(out)).toBe(2400 + 9600 + 4800 + 2400 + 1200)
  })

  test('the tail adds silence after the LAST part only', () => {
    const a = tone(2400)
    const out = concatWavs([a], { tailMs: 140 })
    expect(framesOf(out)).toBe(2400 + Math.round((140 / 1000) * R))
  })

  test('uniform pauseMs still applies when no array is passed (v38 path intact)', () => {
    const a = tone(2400)
    const b = tone(2400)
    const out = concatWavs([a, b], { pauseMs: 260 })
    expect(framesOf(out)).toBe(2400 + Math.round((260 / 1000) * R) + 2400)
  })

  test('lead-in + pauses + tail compose into one valid WAV', () => {
    const a = tone(2400)
    const b = tone(2400)
    const out = concatWavs([a, b], { pauses: [300], leadInMs: 90, tailMs: TAIL_MS })
    expect(framesOf(out)).toBe(
      Math.round((90 / 1000) * R) + 2400 + 300 * 24 + 2400 + Math.round((TAIL_MS / 1000) * R),
    )
    // still a parseable WAV header
    expect(out.toString('ascii', 0, 4)).toBe('RIFF')
    expect(out.toString('ascii', 8, 12)).toBe('WAVE')
  })
})

describe('delivery chain — the room real lines shape correctly', () => {
  test('a round close gets the slow bridge pace and a sentence-long pause', () => {
    const line = 'That closes the technical screen.'
    const chunks = splitTtsChunks(speakable(line), 950)
    expect(chunks.length).toBe(1) // short lines are one part — no machine-gun
    expect(speechSpeed('bridge', 0.98)).toBeLessThan(0.98)
  })

  test('a long intro splits on sentence boundaries and pauses breathe per sentence', () => {
    const intro =
      'Good morning, thanks for coming in. I am Priya, the team lead on the SOC floor. Round one is the technical screen; we start easy. Let us begin.'
    const chunks = splitTtsChunks(speakable(intro), 120)
    expect(chunks.length).toBeGreaterThan(1)
    const gaps = chunks.slice(0, -1).map((c) => speechPauseMs(c))
    expect(gaps.every((g) => g === 300 || g === 200 || g === 260)).toBe(true)
    expect(gaps[0]).toBe(300) // "...coming in." ends with a period
  })

  test('an AI ack full of em-dashes never speaks a dash or a star', () => {
    const ack = 'Got it — the way you *scoped* that to the DC first… makes sense.'
    const spoken = speakable(ack)
    expect(spoken).not.toMatch(/[—–*_]|…|\.\.\./)
    expect(spoken).toContain('Got it, the way you scoped that to the DC first, makes sense.')
  })
})

/** helper: pause measured on an already-speakable chunk (test readability) */
function speakableReady(s: string): number {
  return speechPauseMs(s)
}
