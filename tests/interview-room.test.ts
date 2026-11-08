// ============================================================
// CyberRange SOC — v31 Interview Room tests (bun:test)
// Coverage:
//   1. bank integrity — unique ids, required fields, rubric
//      length, difficulty ordering, per-level minimums
//   2. buildPanel — composition, difficulty ramp, no dupes,
//      seeded determinism
//   3. rubricScore — thin vs substantive answers
//   4. WAV utilities — header correctness, downsampling,
//      concatenation, TTS chunking
//   5. API contract — POST start/answer/followup/skip/finish
//      via the REAL route handlers (AI forced off in tests →
//      deterministic rubric grading), leak scan: goodAnswer
//      and rubric NEVER cross to the client, persistence to
//      InterviewRun, history view
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import {
  BANKS, HANDS_ON_BANKS, PANEL_LENGTHS, TRACK_META, bankStats, buildPanel, mulberry32, panelLength, rubricScore,
  type InterviewLevel,
} from '../src/lib/soc/interview-bank'
import { concatWavs, downsample, encodeWav, normalizeWavLoudness, splitTtsChunks } from '../src/lib/soc/interview-wav'
import { GET, POST } from '../src/app/api/soc/interview/room/route'

const BASE = 'http://localhost:3000/api/soc/interview/room'

function req(method: 'GET' | 'POST', url: string, body?: unknown): NextRequest {
  return new NextRequest(BASE + url, {
    method,
    ...(body !== undefined
      ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }
      : {}),
  }) as NextRequest
}

/** deep-walk a JSON value and collect every object KEY */
function allKeys(v: unknown, out: Set<string> = new Set()): Set<string> {
  if (Array.isArray(v)) for (const x of v) allKeys(x, out)
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      out.add(k)
      allKeys(x, out)
    }
  }
  return out
}

/* ---------------- 1. bank integrity ---------------- */

describe('interview bank integrity', () => {
  const all = [...BANKS.L1, ...BANKS.L2, ...BANKS.L3]

  test('every id is unique across the whole bank', () => {
    const ids = all.map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('every question has a real prompt, good answer and rubric of >=5 stems', () => {
    for (const q of all) {
      expect(q.prompt.length).toBeGreaterThan(30)
      expect(q.goodAnswer.length).toBeGreaterThan(60)
      expect(q.rubric.length).toBeGreaterThanOrEqual(5)
      for (const r of q.rubric) expect(r.length).toBeGreaterThan(1)
    }
  })

  test('levels, difficulties, sources and tracks are all valid', () => {
    const levels: InterviewLevel[] = ['L1', 'L2', 'L3']
    for (const q of all) {
      expect(levels).toContain(q.level)
      expect(['basic', 'intermediate', 'advanced']).toContain(q.difficulty)
      expect(['guide', 'playbook', 'field']).toContain(q.source)
      expect(TRACK_META[q.track]).toBeTruthy()
    }
  })

  test('bank size per level meets the designed minimums', () => {
    expect(BANKS.L1.length).toBeGreaterThanOrEqual(50)
    expect(BANKS.L2.length).toBeGreaterThanOrEqual(30)
    expect(BANKS.L3.length).toBeGreaterThanOrEqual(25)
    expect(all.length).toBeGreaterThanOrEqual(105)
  })

  test('every level has at least 2 basic / 2 intermediate / 2 advanced questions', () => {
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      for (const d of ['basic', 'intermediate', 'advanced'] as const) {
        expect(BANKS[lvl].filter((q) => q.difficulty === d).length).toBeGreaterThanOrEqual(2)
      }
    }
  })

  test('every level mixes the user guides with field questions', () => {
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      const sources = new Set(BANKS[lvl].map((q) => q.source))
      expect(sources.has('field')).toBeTrue()
    }
    expect(bankStats().bySource.guide).toBeGreaterThan(0)
    expect(bankStats().bySource.playbook).toBeGreaterThan(0)
    expect(bankStats().bySource.field).toBeGreaterThan(0)
  })

  test('bankStats totals are consistent', () => {
    const s = bankStats()
    expect(s.total).toBe(all.length)
    expect(s.byLevel.L1 + s.byLevel.L2 + s.byLevel.L3).toBe(all.length)
    expect(s.bySource.guide + s.bySource.playbook + s.bySource.field).toBe(all.length)
  })
})

/* ---------------- 2. session builder ---------------- */

describe('buildPanel', () => {
  test('panel sizes match the length definitions for every level', () => {
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      for (const len of PANEL_LENGTHS) {
        const panel = buildPanel(lvl, len.key, mulberry32(42))
        const want = len.mix.basic + len.mix.intermediate + len.mix.advanced
        expect(panel.length).toBe(want)
        expect(new Set(panel.map((q) => q.id)).size).toBe(panel.length) // no dupes
        expect(panel.every((q) => q.level === lvl)).toBeTrue()
      }
    }
  })

  test('difficulty ramps basic -> intermediate -> advanced (never decreases)', () => {
    const order = { basic: 0, intermediate: 1, advanced: 2 }
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      const panel = buildPanel(lvl, 'deep', mulberry32(7))
      const seq = panel.map((q) => order[q.difficulty])
      for (let i = 1; i < seq.length; i++) expect(seq[i]!).toBeGreaterThanOrEqual(seq[i - 1]!)
    }
  })

  test('same seed → identical panel; different seed → (almost certainly) different panel', () => {
    const a = buildPanel('L2', 'standard', mulberry32(99)).map((q) => q.id)
    const b = buildPanel('L2', 'standard', mulberry32(99)).map((q) => q.id)
    expect(a).toEqual(b)
    const c = buildPanel('L2', 'standard', mulberry32(100)).map((q) => q.id)
    expect(a).not.toEqual(c)
  })

  test('unknown length falls back to standard', () => {
    expect(panelLength('nonsense').key).toBe('standard')
    expect(buildPanel('L1', 'nonsense', mulberry32(1)).length).toBe(6)
  })
})

/* ---------------- 2b. v32 hands-on investigation bank ---------------- */

describe('v32 hands-on investigation bank', () => {
  const allHandsOn = [...HANDS_ON_BANKS.L1, ...HANDS_ON_BANKS.L2, ...HANDS_ON_BANKS.L3]

  test('ten hands-on cases per level, all field-sourced', () => {
    expect(HANDS_ON_BANKS.L1.length).toBe(10)
    expect(HANDS_ON_BANKS.L2.length).toBe(10)
    expect(HANDS_ON_BANKS.L3.length).toBe(10)
    for (const q of allHandsOn) expect(q.source).toBe('field')
  })

  test('hands-on ids are unique AND disjoint from the knowledge bank', () => {
    const ids = allHandsOn.map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
    const knowledgeIds = new Set([...BANKS.L1, ...BANKS.L2, ...BANKS.L3].map((q) => q.id))
    for (const id of ids) expect(knowledgeIds.has(id)).toBeFalse()
  })

  test('every hands-on case has a real prompt, good answer and rubric of >=5 stems', () => {
    for (const q of allHandsOn) {
      expect(q.prompt.length).toBeGreaterThan(60)
      expect(q.goodAnswer.length).toBeGreaterThan(120)
      expect(q.rubric.length).toBeGreaterThanOrEqual(5)
      for (const r of q.rubric) expect(r.length).toBeGreaterThan(1)
    }
  })

  test('levels, difficulties and tracks are valid (tracks resolve in TRACK_META)', () => {
    const levels: InterviewLevel[] = ['L1', 'L2', 'L3']
    for (const q of allHandsOn) {
      expect(levels).toContain(q.level)
      expect(['basic', 'intermediate', 'advanced']).toContain(q.difficulty)
      expect(q.track.startsWith('ho-')).toBeTrue()
      expect(TRACK_META[q.track]).toBeTruthy()
    }
  })

  test('every level has at least 2 basic / 3 intermediate / 3 advanced cases (deep-panel floor)', () => {
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      expect(HANDS_ON_BANKS[lvl].filter((q) => q.difficulty === 'basic').length).toBeGreaterThanOrEqual(2)
      expect(HANDS_ON_BANKS[lvl].filter((q) => q.difficulty === 'intermediate').length).toBeGreaterThanOrEqual(3)
      expect(HANDS_ON_BANKS[lvl].filter((q) => q.difficulty === 'advanced').length).toBeGreaterThanOrEqual(3)
    }
  })

  test('buildPanel(mode=hands-on) draws ONLY hands-on cases with the same panel rules', () => {
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      for (const len of PANEL_LENGTHS) {
        const panel = buildPanel(lvl, len.key, mulberry32(11), 'hands-on')
        const want = len.mix.basic + len.mix.intermediate + len.mix.advanced
        expect(panel.length).toBe(want)
        expect(new Set(panel.map((q) => q.id)).size).toBe(panel.length)
        expect(panel.every((q) => q.level === lvl)).toBeTrue()
        expect(panel.every((q) => q.track.startsWith('ho-'))).toBeTrue()
        const order = { basic: 0, intermediate: 1, advanced: 2 }
        const seq = panel.map((q) => order[q.difficulty])
        for (let i = 1; i < seq.length; i++) expect(seq[i]!).toBeGreaterThanOrEqual(seq[i - 1]!)
      }
    }
  })

  test('hands-on panels are seed-deterministic; default mode stays knowledge', () => {
    const a = buildPanel('L3', 'standard', mulberry32(5), 'hands-on').map((q) => q.id)
    const b = buildPanel('L3', 'standard', mulberry32(5), 'hands-on').map((q) => q.id)
    expect(a).toEqual(b)
    const knowledge = buildPanel('L3', 'standard', mulberry32(5))
    expect(knowledge.every((q) => !q.track.startsWith('ho-'))).toBeTrue()
    expect(knowledge.map((q) => q.id)).not.toEqual(a)
  })

  test('bankStats reports the hands-on banks separately', () => {
    const s = bankStats()
    expect(s.handsOn.total).toBe(30)
    expect(s.handsOn.byLevel).toEqual({ L1: 10, L2: 10, L3: 10 })
    expect(s.total).toBe([...BANKS.L1, ...BANKS.L2, ...BANKS.L3].length) // knowledge total unchanged
  })
})

/* ---------------- 2c. v32 hands-on API contract ---------------- */

describe('v32 hands-on room API contract', () => {
  test('start with mode=hands-on serves the hands-on persona and hands-on tracks', async () => {
    const res = await POST(req('POST', '', { type: 'start', level: 'L1', length: 'standard', mode: 'hands-on' }))
    expect(res.status).toBe(200)
    const json = (await res.json()) as {
      ok: boolean; session: { id: string; mode: string; count: number; persona: { role: string; intro: string }; questions: Array<{ id: string; trackLabel: string }> }
    }
    expect(json.ok).toBe(true)
    expect(json.session.mode).toBe('hands-on')
    expect(json.session.count).toBe(6)
    expect(json.session.persona.role).toContain('Hands-on')
    expect(json.session.persona.intro).toContain('hands-on')
    expect(json.session.questions.every((q) => q.trackLabel.startsWith('Hands-on:'))).toBeTrue()
    const keys = allKeys(json)
    for (const banned of ['goodAnswer', 'rubric', 'correct', 'grading']) expect(keys.has(banned)).toBeFalse()
  })

  test('unknown mode safely falls back to the knowledge panel', async () => {
    const res = await POST(req('POST', '', { type: 'start', level: 'L2', length: 'standard', mode: 'nonsense' }))
    expect(res.status).toBe(200)
    const json = (await res.json()) as { ok: boolean; session: { mode: string; questions: Array<{ trackLabel: string }> } }
    expect(json.ok).toBe(true)
    expect(json.session.mode).toBe('knowledge')
    expect(json.session.questions.every((q) => !q.trackLabel.startsWith('Hands-on:'))).toBeTrue()
  })

  test('full hands-on quick flow grades with the rubric and persists mode to history', async () => {
    const start = await POST(req('POST', '', { type: 'start', level: 'L1', length: 'quick', mode: 'hands-on' }))
    const s = ((await start.json()) as { session: { id: string; questions: Array<{ id: string }> } }).session
    expect(s.questions.length).toBe(4)

    const thin = 'I would look at the alert and ask my team lead what to do about it I guess'
    const r1 = (await (await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: s.questions[0]!.id, answer: thin }))).json()) as {
      ok: boolean; score: number; followUp?: { text: string }; goodAnswer: string
    }
    expect(r1.ok).toBe(true)
    expect(r1.score).toBeLessThan(85)
    expect(r1.followUp).toBeTruthy() // weak walk-through earns a probe
    expect(r1.goodAnswer.length).toBeGreaterThan(120)

    // resolve the probe with substance, or skip
    const strong =
      'First I isolate the host at the EDR preserving memory, then I pull the raw event logs — 4625 and 4624 failures and successes ' +
      'from the same source, decode the command line, check the process tree with Sysmon 1 and 3, search the tenant for the same hash, ' +
      'then document the timeline in the ticket and escalate to Tier 2 with the artifacts attached.'
    const r2 = (await (await POST(req('POST', '', { type: 'followup', sessionId: s.id, questionId: s.questions[0]!.id, answer: strong }))).json()) as {
      ok: boolean; score: number; progress: { answered: number }
    }
    expect(r2.ok).toBe(true)
    expect(r2.score).toBeGreaterThanOrEqual(r1.score)
    expect(r2.progress.answered).toBe(1)

    // answer + skip the remaining questions to close the panel
    for (let i = 1; i < 4; i++) {
      await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: s.questions[i]!.id, answer: thin }))
      const sk = (await (await POST(req('POST', '', { type: 'skip', sessionId: s.id, questionId: s.questions[i]!.id }))).json()) as { ok: boolean; progress: { answered: number } }
      expect(sk.ok).toBe(true)
    }

    const fin = (await (await POST(req('POST', '', { type: 'finish', sessionId: s.id, durationSec: 420, voiceUsed: true }))).json()) as {
      ok: boolean; run: { level: string; mode: string; avg: number; verdict: { line: string; tone: string }; shareText: string }
    }
    expect(fin.ok).toBe(true)
    expect(fin.run.mode).toBe('hands-on')
    expect(fin.run.avg).toBeGreaterThan(0)
    expect(fin.run.verdict.tone).toBeOneOf(['good', 'ok', 'warn', 'bad'])

    const hist = (await (await GET(req('GET', '?view=history'))).json()) as { ok: boolean; runs: Array<{ id: string; mode: string }> }
    const found = hist.runs.find((r) => r.id === fin.run.id)
    expect(found).toBeTruthy()
    expect(found!.mode).toBe('hands-on')
  })
})

/* ---------------- 3. deterministic scorer ---------------- */

describe('rubricScore', () => {
  test('one-liners are rejected with a floor score', () => {
    const r = rubricScore(['tcp', 'udp', 'port'], 'yes basically')
    expect(r.score).toBeLessThanOrEqual(20)
  })

  test('rubric-rich long answers clearly outscore thin ones', () => {
    const rubric = ['4625', '4624', 'ip', 'block', 'reset', 'disable', 'session', 'source']
    const good =
      'First I check whether any attempt succeeded by filtering 4625 failures and 4624 successes from the same source ip. ' +
      'If a success exists I disable the account, force a reset, revoke sessions and block the ip at the firewall before investigating further.'
    const thin = 'I would look at the logs and tell my manager about the problem probably today.'
    expect(rubricScore(rubric, good).score).toBeGreaterThan(rubricScore(rubric, thin).score)
    expect(rubricScore(rubric, good).score).toBeGreaterThanOrEqual(70)
  })
})

/* ---------------- 4. audio utilities ---------------- */

describe('WAV utilities', () => {
  test('encodeWav writes a valid canonical 16-bit mono PCM header', () => {
    const samples = new Float32Array(1600)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.sin(i / 20) * 0.5
    const buf = new DataView(encodeWav(samples, 16000))
    const ascii = (off: number, len: number) => String.fromCharCode(...new Array(len).fill(0).map((_, i) => buf.getUint8(off + i)))
    expect(ascii(0, 4)).toBe('RIFF')
    expect(ascii(8, 4)).toBe('WAVE')
    expect(ascii(36, 4)).toBe('data')
    expect(buf.getUint32(16, true)).toBe(16) // fmt size
    expect(buf.getUint16(20, true)).toBe(1) // PCM
    expect(buf.getUint16(22, true)).toBe(1) // mono
    expect(buf.getUint32(24, true)).toBe(16000)
    expect(buf.getUint16(34, true)).toBe(16) // bits
    expect(buf.getUint32(40, true)).toBe(3200) // data bytes
    expect(buf.byteLength).toBe(44 + 3200)
  })

  test('downsample reduces length by the rate ratio and preserves waveform', () => {
    const input = new Float32Array(48000)
    for (let i = 0; i < input.length; i++) input[i] = Math.sin((i / 48000) * Math.PI * 2 * 440) // 440Hz
    const out = downsample(input, 48000, 16000)
    expect(out.length).toBe(16000)
    expect(Math.abs(out[100]! - input[300]!)).toBeLessThan(0.01)
    expect(() => downsample(input, 16000, 16000)).not.toThrow() // no-op path
  })

  test('concatWavs merges two WAVs into one valid WAV with summed data', () => {
    const mk = (n: number, freq: number) => {
      const s = new Float32Array(n)
      for (let i = 0; i < n; i++) s[i] = Math.sin((i / n) * freq)
      return new Uint8Array(encodeWav(s, 24000))
    }
    const a = mk(2400, 10)
    const b = mk(1200, 20)
    const merged = concatWavs([a, b])
    const dv = new DataView(merged.buffer, merged.byteOffset, merged.byteLength)
    expect(merged.toString('ascii', 0, 4)).toBe('RIFF')
    expect(merged.toString('ascii', 36, 40)).toBe('data')
    expect(dv.getUint32(24, true)).toBe(24000)
    expect(dv.getUint32(40, true)).toBe(2400 * 2 + 1200 * 2)
    expect(merged.length).toBe(44 + 7200)
    expect(() => concatWavs([new Uint8Array([1, 2, 3])])).toThrow()
  })

  test('splitTtsChunks respects the 1024-char limit and prefers sentence boundaries', () => {
    const sentence = 'This is one complete sentence that the interviewer would speak aloud. '
    const long = sentence.repeat(80) // ~7.6k chars
    const chunks = splitTtsChunks(long)
    expect(chunks.length).toBeGreaterThan(1)
    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(1024)
      expect(c.length).toBeGreaterThan(0)
    }
    // every chunk ends at a sentence boundary when possible
    for (const c of chunks) expect(c.endsWith('.')).toBeTrue()
    // short text returns a single chunk
    expect(splitTtsChunks('Hello there.')).toEqual(['Hello there.'])
  })

  test('normalizeWavLoudness lifts quiet voices to the target RMS without clipping', () => {
    // a quiet sine (RMS ≈ 0.05)
    const quiet = new Float32Array(24000)
    for (let i = 0; i < quiet.length; i++) quiet[i] = Math.sin((i / 24000) * Math.PI * 2 * 220) * 0.05
    const lifted = normalizeWavLoudness(new Uint8Array(encodeWav(quiet, 24000)), 0.1)
    const dv = new DataView(lifted.buffer, lifted.byteOffset, lifted.byteLength)
    let sumSq = 0
    let peak = 0
    const n = (lifted.length - 44) / 2
    for (let i = 0; i < n; i++) {
      const s = dv.getInt16(44 + i * 2, true) / 32768
      sumSq += s * s
      peak = Math.max(peak, Math.abs(s))
    }
    const rms = Math.sqrt(sumSq / n)
    expect(rms).toBeGreaterThan(0.08) // ~2× the input
    expect(rms).toBeLessThan(0.13)
    expect(peak).toBeLessThanOrEqual(0.96) // never clips past the cap
  })

  test('normalizeWavLoudness leaves loud audio alone (no clipping, no over-boost)', () => {
    const loud = new Float32Array(24000)
    for (let i = 0; i < loud.length; i++) loud[i] = Math.sin((i / 24000) * Math.PI * 2 * 220) * 0.6
    const raw = new Uint8Array(encodeWav(loud, 24000))
    const out = normalizeWavLoudness(new Uint8Array(encodeWav(loud, 24000)), 0.1)
    // RMS 0.42 → gain would push peak past 0.95 → peak-clamped, not RMS-matched
    const dv = new DataView(out.buffer, out.byteOffset, out.byteLength)
    let peak = 0
    const n = (out.length - 44) / 2
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(dv.getInt16(44 + i * 2, true) / 32768))
    expect(peak).toBeLessThanOrEqual(0.96)
  })

  test('concatWavs inserts breathing pauses between parts and normalizes the stream', () => {
    const mk = (n: number, freq: number) => {
      const s = new Float32Array(n)
      for (let i = 0; i < n; i++) s[i] = Math.sin((i / n) * freq)
      return new Uint8Array(encodeWav(s, 24000))
    }
    const a = mk(2400, 10)
    const b = mk(1200, 20)
    // 260ms pause at 24kHz mono 16-bit = 2400*2 bytes = 12480
    const merged = concatWavs([a, b], { pauseMs: 260 })
    expect(merged.length).toBe(44 + 7200 + 12480)
    // data bytes reflect the pause too
    const dv = new DataView(merged.buffer, merged.byteOffset, merged.byteLength)
    expect(dv.getUint32(40, true)).toBe(7200 + 12480)
    // targetRms path returns a valid wav (loudness normalized)
    const norm = concatWavs([a, b], { pauseMs: 0, targetRms: 0.1 })
    expect(norm.toString('ascii', 0, 4)).toBe('RIFF')
    expect(norm.length).toBe(44 + 7200)
  })
})

/* ---------------- 5. API contract (AI off → deterministic) ---------------- */

describe('interview room API contract', () => {
  test('GET ?view=stats returns bank stats without prompts or grading material', async () => {
    const res = await GET(req('GET', '?view=stats'))
    expect(res.status).toBe(200)
    const json = (await res.json()) as Record<string, unknown>
    expect(json.ok).toBe(true)
    const keys = allKeys(json)
    expect(keys.has('prompt')).toBeFalse()
    expect(keys.has('goodAnswer')).toBeFalse()
    expect(keys.has('rubric')).toBeFalse()
    expect((json.stats as { total: number }).total).toBeGreaterThan(100)
  })

  test('POST start builds a panel; questions carry prompts but ZERO grading keys', async () => {
    const res = await POST(req('POST', '', { type: 'start', level: 'L1', length: 'standard' }))
    expect(res.status).toBe(200)
    const json = (await res.json()) as { ok: boolean; session: { id: string; count: number; questions: Array<Record<string, unknown>>; persona: { intro: string } } }
    expect(json.ok).toBe(true)
    expect(json.session.count).toBe(6)
    expect(json.session.persona.intro.length).toBeGreaterThan(40)
    expect(json.session.questions.length).toBe(6)
    for (const q of json.session.questions) {
      expect(typeof q.prompt).toBe('string')
      expect((q.prompt as string).length).toBeGreaterThan(30)
      expect(q.trackLabel).toBeTruthy()
    }
    const keys = allKeys(json)
    for (const banned of ['goodAnswer', 'rubric', 'correct', 'grading']) {
      expect(keys.has(banned)).toBeFalse()
    }
  })

  test('start rejects bad levels and unknown lengths fall back safely', async () => {
    const bad = await POST(req('POST', '', { type: 'start', level: 'L9' }))
    expect(bad.status).toBe(400)
    const ok = await POST(req('POST', '', { type: 'start', level: 'L3', length: 'whatever' }))
    expect(ok.status).toBe(200)
    const json = (await ok.json()) as { session: { count: number } }
    expect(json.session.count).toBe(6) // standard fallback
  })

  test('full L2 flow: answer → follow-up → followup answer → finish persists + history shows it', async () => {
    const start = await POST(req('POST', '', { type: 'start', level: 'L2', length: 'quick' }))
    const s = ((await start.json()) as { session: { id: string; questions: Array<{ id: string }> } }).session
    expect(s.questions.length).toBe(4)

    // THIN answer → low rubric score → follow-up must be issued
    const thin = 'I would check some logs and maybe tell someone about it I guess'
    const r1 = (await (await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: s.questions[0]!.id, answer: thin }))).json()) as {
      ok: boolean; score: number; followUp?: { text: string }; ack?: string; aiScored: boolean; goodAnswer: string; progress: { answered: number; total: number }
    }
    expect(r1.ok).toBe(true)
    expect(r1.aiScored).toBeFalse() // rubric fallback in tests
    expect(r1.score).toBeLessThan(85)
    expect(r1.followUp).toBeTruthy()
    expect(r1.followUp!.text.length).toBeGreaterThan(15)
    expect(r1.goodAnswer.length).toBeGreaterThan(60)
    expect(r1.progress).toEqual({ answered: 0, total: 4 }) // question not done — follow-up open

    // answer the follow-up with substance → question done, merged score
    const strong =
      'First I pull process creation events 4688 and sysmon 1 and read the full command line for encoded or base64 payloads. ' +
      'I decode with CyberChef, identify the parent process like winword which means a malicious macro, then use the EDR to isolate ' +
      'the host preserving memory forensics, kill the process tree, and enable script block logging 4104 to catch the next attempt.'
    const r2 = (await (await POST(req('POST', '', { type: 'followup', sessionId: s.id, questionId: s.questions[0]!.id, answer: strong }))).json()) as {
      ok: boolean; score: number; firstScore: number; secondScore: number; progress: { answered: number; total: number }
    }
    expect(r2.ok).toBe(true)
    expect(r2.secondScore).toBeGreaterThan(r1.score)
    expect(r2.score).toBeGreaterThanOrEqual(r1.score) // recovery helps, first answer stands
    expect(r2.progress.answered).toBe(1)

    // skip path: answer q2 with substance; if the panel still probes, skip it
    const r3 = (await (await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: s.questions[1]!.id, answer: strong }))).json()) as {
      ok: boolean; ack?: string; followUp?: { text: string }; progress: { answered: number }
    }
    expect(r3.ok).toBe(true)
    if (r3.followUp) {
      const sk = (await (await POST(req('POST', '', { type: 'skip', sessionId: s.id, questionId: s.questions[1]!.id }))).json()) as { ok: boolean; progress: { answered: number } }
      expect(sk.ok).toBe(true)
      expect(sk.progress.answered).toBe(2)
    } else {
      expect(r3.ack).toBeTruthy()
      expect(r3.progress.answered).toBe(2)
    }

    // q3: thin answer always earns a follow-up → skip it (first score stands)
    await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: s.questions[2]!.id, answer: thin }))
    const r4 = (await (await POST(req('POST', '', { type: 'skip', sessionId: s.id, questionId: s.questions[2]!.id }))).json()) as { ok: boolean; progress: { answered: number; total: number } }
    expect(r4.ok).toBe(true)
    expect(r4.progress.answered).toBe(3)

    // last question — resolve whatever the panel does
    const r5 = (await (await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: s.questions[3]!.id, answer: strong }))).json()) as { ok: boolean; followUp?: unknown; progress: { answered: number } }
    expect(r5.ok).toBe(true)
    if (r5.followUp) {
      const sk2 = (await (await POST(req('POST', '', { type: 'skip', sessionId: s.id, questionId: s.questions[3]!.id }))).json()) as { ok: boolean; progress: { answered: number } }
      expect(sk2.progress.answered).toBe(4)
    } else {
      expect(r5.progress.answered).toBe(4)
    }

    // finish → persisted run with report
    const fin = (await (await POST(req('POST', '', { type: 'finish', sessionId: s.id, durationSec: 613, voiceUsed: true }))).json()) as {
      ok: boolean
      run: { level: string; avg: number; perTrack: Array<{ label: string }>; verdict: { tone: string; line: string }; shareText: string; durationSec: number; voiceUsed: boolean; answered: number; count: number }
    }
    expect(fin.ok).toBe(true)
    expect(fin.run.level).toBe('L2')
    expect(fin.run.avg).toBeGreaterThan(0)
    expect(fin.run.answered).toBe(4)
    expect(fin.run.durationSec).toBe(613)
    expect(fin.run.voiceUsed).toBe(true)
    expect(fin.run.perTrack.length).toBeGreaterThan(0)
    expect(fin.run.shareText).toContain('L2')
    expect(fin.run.verdict.tone).toBeOneOf(['good', 'ok', 'warn', 'bad'])

    // history lists the run — sanitized (no answers, no prompts)
    const hist = (await (await GET(req('GET', '?view=history'))).json()) as { ok: boolean; runs: Array<{ level: string; avgScore: number; questionCount: number; durationSec: number }> }
    expect(hist.ok).toBe(true)
    const found = hist.runs.find((r) => r.questionCount === 4 && r.durationSec === 613)
    expect(found).toBeTruthy()
    expect(found!.level).toBe('L2')
    const hkeys = allKeys(hist)
    expect(hkeys.has('answer')).toBeFalse()
    expect(hkeys.has('prompt')).toBeFalse()
    expect(hkeys.has('goodAnswer')).toBeFalse()
  })

  test('session guards: unknown session 404, unknown question 400, empty answer 400', async () => {
    const r404 = await POST(req('POST', '', { type: 'answer', sessionId: 'NOPE', questionId: 'x', answer: 'some answer here' }))
    expect(r404.status).toBe(404)
    const start = await POST(req('POST', '', { type: 'start', level: 'L1', length: 'quick' }))
    const s = ((await start.json()) as { session: { id: string } }).session
    const badQ = await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: 'nope', answer: 'some answer here' }))
    expect(badQ.status).toBe(400)
    const emptyA = await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: 'nope', answer: '  ' }))
    expect(emptyA.status).toBe(400)
  })

  test('grading keys never leak through any answer response path', async () => {
    const start = await POST(req('POST', '', { type: 'start', level: 'L3', length: 'quick' }))
    const s = ((await start.json()) as { session: { id: string; questions: Array<{ id: string }> } }).session
    const r = await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: s.questions[0]!.id, answer: 'honestly I am not sure, I would probably ask a senior analyst for guidance after checking the documentation' }))
    const json = (await r.json()) as Record<string, unknown>
    // goodAnswer IS allowed here (it is post-answer coaching), but rubric never crosses
    const keys = allKeys(json)
    expect(keys.has('rubric')).toBeFalse()
    expect(keys.has('correct')).toBeFalse()
    expect(keys.has('grading')).toBeFalse()
    expect(keys.has('alertGroundTruth')).toBeFalse()
  })

  test('acks rotate from the persona variants, never repeat-blind', async () => {
    const { LEVEL_PERSONA } = await import('../src/lib/soc/interview-bank')
    const start = await POST(req('POST', '', { type: 'start', level: 'L1', length: 'quick' }))
    const s = ((await start.json()) as { session: { id: string; questions: Array<{ id: string }> } }).session
    const q1 = s.questions[0]!
    const bankQ = BANKS.L1.find((x) => x.id === q1.id)!
    // craft an answer that hits every rubric stem → score ≥ 85 → ack (no follow-up)
    const filler = 'In a live alert I would stay calm and work the queue methodically, writing down what I saw. '
    const strong = filler.repeat(3) + bankQ.rubric.join(' ') + '. That is my approach end to end.'
    const r = (await (await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: q1.id, answer: strong }))).json()) as {
      ok: boolean; score: number; ack?: string; followUp?: { text: string }
    }
    expect(r.ok).toBe(true)
    expect(r.score).toBeGreaterThanOrEqual(85)
    expect(r.followUp).toBeUndefined()
    expect(r.ack).toBeTruthy()
    expect(LEVEL_PERSONA.L1.ackVariants).toContain(r.ack)
  })

  test('transcript re-grade: done question rejects a plain re-answer but accepts regrade:true', async () => {
    const start = await POST(req('POST', '', { type: 'start', level: 'L1', length: 'quick' }))
    const s = ((await start.json()) as { session: { id: string; questions: Array<{ id: string }> } }).session
    const q1 = s.questions[0]!
    const bankQ = BANKS.L1.find((x) => x.id === q1.id)!
    const filler = 'Working the alert I would document each step carefully and stay methodical while the clock runs. '
    const strong = filler.repeat(3) + bankQ.rubric.join(' ') + '. That is how I close it out.'
    const r1 = (await (await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: q1.id, answer: strong }))).json()) as {
      ok: boolean; score: number; followUp?: { text: string }
    }
    expect(r1.ok).toBe(true)
    expect(r1.followUp).toBeUndefined() // ≥85 → no probe → done

    // plain re-answer is rejected — the question is closed
    const dup = await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: q1.id, answer: strong + ' again' }))
    expect(dup.status).toBe(400)

    // regrade:true re-listens: a corrected (weaker) transcript re-grades honestly
    const r2 = (await (await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: q1.id, answer: 'I would check some logs and maybe tell someone I guess', regrade: true }))).json()) as {
      ok: boolean; score: number; followUp?: { text: string }; goodAnswer: string
    }
    expect(r2.ok).toBe(true)
    expect(r2.score).toBeLessThan(50)
    expect(r2.followUp).toBeTruthy() // weak correction re-opens the probe
    const keys = allKeys(r2)
    expect(keys.has('rubric')).toBeFalse()

    // a strong regrade closes it cleanly again
    const r3 = (await (await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: q1.id, answer: strong, regrade: true }))).json()) as {
      ok: boolean; score: number; ack?: string; followUp?: { text: string }
    }
    expect(r3.ok).toBe(true)
    expect(r3.score).toBeGreaterThanOrEqual(85)
    expect(r3.followUp).toBeUndefined()
    expect(r3.ack).toBeTruthy()
  })
})
