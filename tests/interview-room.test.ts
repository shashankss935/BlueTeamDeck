// ============================================================
// CyberRange SOC — v38 Interview Room tests (bun:test)
// Coverage:
//   1. bank integrity — unique ids, required fields, rubric
//      length, difficulty ordering, per-level minimums
//   2. buildProcess — the MERGED 3-round interview process:
//      per-level round structure, per-round composition,
//      difficulty ramps, no dupes, seeded determinism
//   3. rubricScore — thin vs substantive answers
//   4. WAV utilities — header correctness, downsampling,
//      concatenation (incl. lead-in breath), TTS chunking
//   5. API contract — POST start/answer/followup/skip/finish
//      via the REAL route handlers (AI forced off in tests →
//      deterministic rubric grading), leak scan: goodAnswer
//      and rubric NEVER cross to the client, per-round report
//      rows, persistence to InterviewRun, history view
// Run: bun test tests/
// ============================================================
import { describe, expect, test, beforeEach } from 'bun:test'
import { NextRequest } from 'next/server'
// v211.1: the room route is per-IP throttled (40/min) — tests share the
// 'local' IP bucket across the whole suite run, so each contract test
// resets the sliding window (same isolation pattern as the v202 suite).
import { resetThrottlesForTests } from '../src/lib/soc/shared/rate-limit'
import {
  BANKS, CURRICULUM, HANDS_ON_BANKS, PROCESS_LENGTHS, TRACK_META, bankStats, buildProcess, mulberry32, processLength, processTotal, roundMix, rubricScore,
  type InterviewLevel,
} from '../src/lib/soc/interview-bank'
import { concatWavs, downsample, encodeWav, findCutIndex, normalizeWavLoudness, splitTtsChunks, splitWavForAsr, wavDurationSec } from '../src/lib/soc/interview-wav'
import { GET, POST } from '../src/app/api/soc/interview/room/route'
import { POST as POST_TRANSCRIBE } from '../src/app/api/soc/interview/transcribe/route'
import { TEST_COOKIE } from './authed'

const BASE = 'http://localhost:3000/api/soc/interview/room'

function req(method: 'GET' | 'POST', url: string, body?: unknown): NextRequest {
  return new NextRequest(BASE + url, {
    method,
    ...(body !== undefined
      ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json', cookie: TEST_COOKIE } }
      : { headers: { cookie: TEST_COOKIE } }),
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

  test('bank size per level meets the designed minimums (v39 expanded pools)', () => {
    expect(BANKS.L1.length).toBeGreaterThanOrEqual(85)
    expect(BANKS.L2.length).toBeGreaterThanOrEqual(44)
    expect(BANKS.L3.length).toBeGreaterThanOrEqual(35)
    expect(all.length).toBeGreaterThanOrEqual(165)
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

  test('bankStats exposes per-level difficulty bands (the room pool-depth lines)', () => {
    const s = bankStats()
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      const bands = s.bandsByLevel[lvl]!
      const sum = bands.basic + bands.intermediate + bands.advanced
      expect(sum).toBe(BANKS[lvl].length)
      expect(bands.basic).toBeGreaterThanOrEqual(2)
      expect(bands.intermediate).toBeGreaterThanOrEqual(2)
      expect(bands.advanced).toBeGreaterThanOrEqual(2)
      const ho = s.handsOn.bandsByLevel[lvl]!
      expect(ho.basic + ho.intermediate + ho.advanced).toBe(HANDS_ON_BANKS[lvl].length)
    }
    // v39: the L1 bank carries the field-tested classics — new tracks present
    expect(s.tracksByLevel.L1).toContain('webapp')
    expect(s.tracksByLevel.L1).toContain('crypto')
    expect(s.tracksByLevel.L1).toContain('intel')
  })
})

/* ---------------- 2. session builder: the merged process ---------------- */

describe('buildProcess — v38 merged 3-round process', () => {
  test('every level × length yields exactly 3 rounds: screen → lab → capstone', () => {
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      for (const len of PROCESS_LENGTHS) {
        const p = buildProcess(lvl, len.key, mulberry32(42))
        expect(p.rounds.length).toBe(3)
        expect(p.rounds.map((r) => r.kind)).toEqual(['knowledge', 'hands-on', 'capstone'])
        expect(p.questions.length).toBe(processTotal(roundMix(lvl, len.key)))
        expect(new Set(p.questions.map((q) => q.id)).size).toBe(p.questions.length) // no dupes
        expect(p.questions.every((q) => q.level === lvl)).toBeTrue()
      }
    }
  })

  test('per-round counts match the length mix', () => {
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      for (const len of PROCESS_LENGTHS) {
        const mix = roundMix(lvl, len.key)
        const p = buildProcess(lvl, len.key, mulberry32(42))
        expect(p.rounds[0]!.questions.length).toBe(mix.r1)
        expect(p.rounds[1]!.questions.length).toBe(mix.r2)
        expect(p.rounds[2]!.questions.length).toBe(mix.r3k + mix.r3h)
        expect(p.questions.length).toBe(mix.r1 + mix.r2 + mix.r3k + mix.r3h)
      }
    }
  })

  test('screen = knowledge tracks only, lab = hands-on tracks only, capstone = advanced mix of both', () => {
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      for (const len of PROCESS_LENGTHS) {
        const p = buildProcess(lvl, len.key, mulberry32(11))
        const [screen, lab, capstone] = p.rounds
        expect(screen!.questions.every((q) => !q.track.startsWith('ho-'))).toBeTrue()
        expect(lab!.questions.every((q) => q.track.startsWith('ho-'))).toBeTrue()
        expect(capstone!.questions.every((q) => q.difficulty === 'advanced')).toBeTrue()
        expect(capstone!.questions.some((q) => q.track.startsWith('ho-'))).toBeTrue()
        expect(capstone!.questions.some((q) => !q.track.startsWith('ho-'))).toBeTrue()
      }
    }
  })

  test('difficulty ramps inside the screen and lab rounds', () => {
    const order = { basic: 0, intermediate: 1, advanced: 2 }
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      const p = buildProcess(lvl, 'deep', mulberry32(7))
      for (const r of p.rounds) {
        const seq = r.questions.map((q) => order[q.difficulty])
        for (let i = 1; i < seq.length; i++) expect(seq[i]!).toBeGreaterThanOrEqual(seq[i - 1]!)
      }
    }
  })

  test('same seed → identical process; different seed → (almost certainly) different process', () => {
    const a = buildProcess('L2', 'standard', mulberry32(99)).questions.map((q) => q.id)
    const b = buildProcess('L2', 'standard', mulberry32(99)).questions.map((q) => q.id)
    expect(a).toEqual(b)
    const c = buildProcess('L2', 'standard', mulberry32(100)).questions.map((q) => q.id)
    expect(a).not.toEqual(c)
  })

  test('unknown length falls back to the FULL process (the designed default)', () => {
    expect(processLength('nonsense').key).toBe('deep')
    expect(buildProcess('L1', 'nonsense', mulberry32(1)).questions.length).toBe(21)
  })

  test('v39 RAMP — the FULL process is basics-of-everything → lab climb → advanced capstone, in curriculum order', () => {
    const deep = processLength('deep')
    expect(deep.mix).toEqual({ r1: 12, r2: 4, r3k: 3, r3h: 2, r1ByLevel: { L2: 7, L3: 7 } })
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      const p = buildProcess(lvl, 'deep', mulberry32(21))
      expect(p.rounds.map((r) => r.questions.length)).toEqual([roundMix(lvl, 'deep').r1, 4, 5])
      const [screen, lab, capstone] = p.rounds
      // Round 1 — the basics of EVERYTHING: one basic per topic area, in
      // curriculum order, never shuffled, never mixed with harder material
      expect(screen!.questions.every((q) => q.difficulty === 'basic')).toBeTrue()
      const tracks = [...new Set(screen!.questions.map((q) => q.track))]
      expect(tracks.length).toBe(screen!.questions.length) // one question per topic area
      const pos = tracks.map((t) => CURRICULUM[lvl].indexOf(t))
      expect(pos).toEqual([...pos].sort((a, b) => a - b)) // curriculum order
      // Round 2 — the lab climbs: basic, basic, intermediate, advanced
      expect(lab!.questions.map((q) => q.difficulty)).toEqual(['basic', 'basic', 'intermediate', 'advanced'])
      // Round 3 — the capstone stays advanced: 3 knowledge + 2 cases, interleaved
      const ck = capstone!.questions.filter((q) => !q.track.startsWith('ho-'))
      const ch = capstone!.questions.filter((q) => q.track.startsWith('ho-'))
      expect(ck.length).toBe(3)
      expect(ch.length).toBe(2)
      expect(capstone!.questions.map((q) => q.track.startsWith('ho-'))).toEqual([false, true, false, true, false])
    }
  })

  test('v39 RAMP — Standard rehearsal is the classic 11-item plan; Round 1 walks the first 4 curriculum topics', () => {
    const std = processLength('standard')
    expect(std.mix).toEqual({ r1: 4, r2: 3, r3k: 2, r3h: 2 })
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      const p = buildProcess(lvl, 'standard', mulberry32(21))
      expect(p.rounds.map((r) => r.questions.length)).toEqual([4, 3, 4])
      expect(p.questions.length).toBe(11)
      // Round 1 = the opening four topics of the curriculum, one basic each, in order
      expect(p.rounds[0]!.questions.map((q) => q.track)).toEqual(CURRICULUM[lvl].filter((t) => !t.startsWith('ho-')).slice(0, 4))
      expect(p.rounds[0]!.questions.every((q) => q.difficulty === 'basic')).toBeTrue()
      // Round 2 climbs basic → intermediate → advanced
      expect(p.rounds[1]!.questions.map((q) => q.difficulty)).toEqual(['basic', 'intermediate', 'advanced'])
      // Round 3: 2 advanced questions + 2 advanced cases, interleaved
      expect(p.rounds[2]!.questions.map((q) => q.track.startsWith('ho-'))).toEqual([false, true, false, true])
    }
  })

  test('v39 RAMP — Quick rehearsal is the 7-item coffee-break cut, same 3-round shape', () => {
    expect(processLength('quick').mix).toEqual({ r1: 3, r2: 2, r3k: 1, r3h: 1 })
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      const p = buildProcess(lvl, 'quick', mulberry32(5))
      expect(p.rounds.map((r) => r.questions.length)).toEqual([3, 2, 2])
      expect(p.questions.length).toBe(7)
      expect(p.rounds[0]!.questions.every((q) => q.difficulty === 'basic')).toBeTrue()
    }
  })

  test('each level runs its OWN named rounds (separate processes, not shared rounds)', () => {
    const l1 = buildProcess('L1', 'standard', mulberry32(3)).rounds.map((r) => r.label)
    const l2 = buildProcess('L2', 'standard', mulberry32(3)).rounds.map((r) => r.label)
    const l3 = buildProcess('L3', 'standard', mulberry32(3)).rounds.map((r) => r.label)
    expect(l1).not.toEqual(l2)
    expect(l2).not.toEqual(l3)
    expect(l1[0]!.toLowerCase()).toContain('screen')
    expect(l1[1]!.toLowerCase()).toContain('triage')
    expect(l2[1]!.toLowerCase()).toContain('case')
    expect(l3[1]!.toLowerCase()).toContain('hunt')
  })
})

/* ---------------- 2b. v32 hands-on investigation bank ---------------- */

describe('v32 hands-on investigation bank', () => {
  const allHandsOn = [...HANDS_ON_BANKS.L1, ...HANDS_ON_BANKS.L2, ...HANDS_ON_BANKS.L3]

  test('fourteen/fifteen/fourteen hands-on cases per level, all field-sourced', () => {
    expect(HANDS_ON_BANKS.L1.length).toBe(14)
    expect(HANDS_ON_BANKS.L2.length).toBe(15)
    expect(HANDS_ON_BANKS.L3.length).toBe(14)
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

  test('every level has at least 2 basic / 3 intermediate / 6 advanced cases (full-process headroom)', () => {
    for (const lvl of ['L1', 'L2', 'L3'] as InterviewLevel[]) {
      expect(HANDS_ON_BANKS[lvl].filter((q) => q.difficulty === 'basic').length).toBeGreaterThanOrEqual(2)
      expect(HANDS_ON_BANKS[lvl].filter((q) => q.difficulty === 'intermediate').length).toBeGreaterThanOrEqual(3)
      expect(HANDS_ON_BANKS[lvl].filter((q) => q.difficulty === 'advanced').length).toBeGreaterThanOrEqual(6)
    }
  })

  test('bankStats reports the hands-on banks separately', () => {
    const s = bankStats()
    expect(s.handsOn.total).toBe(43)
    expect(s.handsOn.byLevel).toEqual({ L1: 14, L2: 15, L3: 14 })
    expect(s.total).toBe([...BANKS.L1, ...BANKS.L2, ...BANKS.L3].length) // knowledge total unchanged
  })
})

/* ---------------- 2c. v38 merged process API contract ---------------- */

describe('v38 merged process room API contract', () => {
  test('start returns the 3-round process: round metadata + questions carry round and kind', async () => {
    const res = await POST(req('POST', '', { type: 'start', level: 'L1', length: 'standard' }))
    expect(res.status).toBe(200)
    const json = (await res.json()) as {
      ok: boolean; session: {
        id: string; level: string; count: number
        persona: { role: string; intro: string }
        rounds: Array<{ key: string; label: string; kind: string; brief: string; count: number }>
        questions: Array<{ id: string; round: number; kind: string; trackLabel: string }>
      }
    }
    expect(json.ok).toBe(true)
    const s = json.session
    expect(s.level).toBe('L1')
    expect(s.count).toBe(11)
    expect(s.rounds.length).toBe(3)
    expect(s.rounds.map((r) => r.kind)).toEqual(['knowledge', 'hands-on', 'capstone'])
    expect(s.rounds.map((r) => r.count)).toEqual([4, 3, 4])
    expect(s.persona.intro).toContain('three rounds')
    expect(s.questions.length).toBe(11)
    expect(s.questions.map((q) => q.round)).toEqual([0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2])
    expect(s.questions.every((q) => typeof q.kind === 'string' && ['knowledge', 'hands-on', 'capstone'].includes(q.kind))).toBeTrue()
    // round 1 is the knowledge screen; round 2 the hands-on lab
    expect(s.questions.filter((q) => q.round === 0).every((q) => !q.trackLabel.startsWith('Hands-on:'))).toBeTrue()
    expect(s.questions.filter((q) => q.round === 1).every((q) => q.trackLabel.startsWith('Hands-on:'))).toBeTrue()
    // a legacy `mode` field in the request is IGNORED — the process is merged now
    const legacy = await POST(req('POST', '', { type: 'start', level: 'L1', length: 'standard', mode: 'hands-on' }))
    expect(legacy.status).toBe(200)
    const lj = (await legacy.json()) as { ok: boolean; session: { rounds: Array<{ kind: string }>; questions: Array<{ kind: string }> } }
    expect(lj.ok).toBe(true)
    expect(lj.session.rounds.map((r) => r.kind)).toEqual(['knowledge', 'hands-on', 'capstone'])
    const keys = allKeys(json)
    for (const banned of ['goodAnswer', 'rubric', 'correct', 'grading']) expect(keys.has(banned)).toBeFalse()
  })

  test('full L1 quick flow grades with the rubric, closes every round, persists the process', async () => {
    const start = await POST(req('POST', '', { type: 'start', level: 'L1', length: 'quick' }))
    const s = ((await start.json()) as { session: { id: string; questions: Array<{ id: string; round: number }> } }).session
    expect(s.questions.length).toBe(7)

    const thin = 'I would look at the alert and ask my team lead what to do about it I guess'
    const r1 = (await (await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: s.questions[0]!.id, answer: thin }))).json()) as {
      ok: boolean; score: number; followUp?: { text: string }; goodAnswer: string; round?: number
    }
    expect(r1.ok).toBe(true)
    expect(r1.score).toBeLessThan(85)
    expect(r1.followUp).toBeTruthy() // weak walk-through earns a probe
    expect(r1.goodAnswer.length).toBeGreaterThan(120)
    expect(r1.round).toBe(0)

    // resolve the probe with substance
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

    // answer + skip the remaining questions to close the process
    for (let i = 1; i < 7; i++) {
      await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: s.questions[i]!.id, answer: thin }))
      const sk = (await (await POST(req('POST', '', { type: 'skip', sessionId: s.id, questionId: s.questions[i]!.id }))).json()) as { ok: boolean; progress: { answered: number } }
      expect(sk.ok).toBe(true)
    }

    const fin = (await (await POST(req('POST', '', { type: 'finish', sessionId: s.id, durationSec: 420, voiceUsed: true }))).json()) as {
      ok: boolean; run: { level: string; avg: number; perRound: Array<{ round: number; label: string; kind: string; avg: number; n: number }>; verdict: { line: string; tone: string }; shareText: string }
    }
    expect(fin.ok).toBe(true)
    expect(fin.run.level).toBe('L1')
    expect(fin.run.avg).toBeGreaterThan(0)
    expect(fin.run.perRound.length).toBe(3)
    expect(fin.run.perRound.map((r) => r.kind)).toEqual(['knowledge', 'hands-on', 'capstone'])
    expect(fin.run.perRound.every((r) => r.n > 0)).toBeTrue()
    expect(fin.run.verdict.tone).toBeOneOf(['good', 'ok', 'warn', 'bad'])
    expect(fin.run.verdict.line).toContain('Tier 1')

    const hist = (await (await GET(req('GET', '?view=history'))).json()) as { ok: boolean; runs: Array<{ id: string; mode: string }> }
    const found = hist.runs.find((r) => r.id === fin.run.id)
    expect(found).toBeTruthy()
    expect(found!.mode).toBe('process')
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

  test('REGRESSION: a render already at the target RMS still returns a COMPLETE wav (never bare PCM)', () => {
    // RMS ≈ 0.1 → gain ≈ 1 → the old sweet-spot pass-through returned bare
    // PCM without the RIFF header — unplayable in the browser, which is what
    // intermittently killed the interviewer's voice in v31-v37.
    const atTarget = new Float32Array(24000)
    for (let i = 0; i < atTarget.length; i++) atTarget[i] = Math.sin((i / 24000) * Math.PI * 2 * 220) * 0.1414 // RMS = 0.1
    const out = normalizeWavLoudness(new Uint8Array(encodeWav(atTarget, 24000)), 0.1)
    expect(out.length).toBeGreaterThan(44)
    expect(out.toString('ascii', 0, 4)).toBe('RIFF')
    expect(out.toString('ascii', 8, 12)).toBe('WAVE')
    expect(out.toString('ascii', 36, 40)).toBe('data')
    // the same must hold for the silent input path
    const silent = new Float32Array(24000)
    const out2 = normalizeWavLoudness(new Uint8Array(encodeWav(silent, 24000)), 0.1)
    expect(out2.toString('ascii', 0, 4)).toBe('RIFF')
    // and concatWavs must never emit a headerless stream either
    const merged = concatWavs([new Uint8Array(encodeWav(atTarget, 24000))], { leadInMs: 90, targetRms: 0.1 })
    expect(merged.toString('ascii', 0, 4)).toBe('RIFF')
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
    // v38 lead-in breath: 90 ms of silence before the first part
    // (90 ms @ 24 kHz mono 16-bit = 2160 frames = 4320 bytes)
    const led = concatWavs([a, b], { leadInMs: 90 })
    expect(led.length).toBe(44 + 7200 + 4320)
  })
})

/* ---------------- 4b. v39 ASR segmentation (0–30 s upstream limit) ----------------
 * The upstream ASR service rejects any file longer than 30 s (error 1214).
 * This is what produced "transcription unavailable — type your answer
 * instead" whenever a spoken answer ran long. These tests pin the fix. */

describe('v39 ASR segmentation (0-30s upstream limit)', () => {
  /** synthetic speech-like audio: tone bursts with pauses, `sec` long */
  function speechWav(sec: number, rate = 16000, opts?: { silenceAtSec?: number; silenceLenSec?: number }): Uint8Array {
    const n = Math.floor(sec * rate)
    const s = new Float32Array(n)
    const silAt = opts?.silenceAtSec
    const silLen = Math.floor((opts?.silenceLenSec ?? 1.2) * rate)
    for (let i = 0; i < n; i++) {
      const t = i / rate
      if (silAt !== undefined && t >= silAt && t < silAt + silLen / rate) {
        s[i] = 0 // a known digital-silence gap
        continue
      }
      // 4 Hz tone bursts with short gaps = speech-like envelope
      const burst = Math.sin(t * Math.PI * 2 * 4) > -0.3
      s[i] = burst ? Math.sin(t * Math.PI * 2 * 220) * 0.4 : 0
    }
    return new Uint8Array(encodeWav(s, rate))
  }

  test('a WAV within the limit passes through as ONE canonical segment', () => {
    const wav = speechWav(20)
    const segs = splitWavForAsr(wav)
    expect(segs.length).toBe(1)
    expect(segs[0]!.toString('ascii', 0, 4)).toBe('RIFF')
    expect(wavDurationSec(segs[0]!)).toBeCloseTo(20, 1)
  })

  test('a 75 s answer splits into segments that each respect the 28 s ceiling', () => {
    const segs = splitWavForAsr(speechWav(75))
    expect(segs.length).toBeGreaterThanOrEqual(3)
    let sum = 0
    for (const seg of segs) {
      expect(seg.toString('ascii', 0, 4)).toBe('RIFF')
      expect(seg.toString('ascii', 36, 40)).toBe('data')
      const d = wavDurationSec(seg)
      expect(d).toBeLessThanOrEqual(28.001) // the ASR limit, with margin
      expect(d).toBeGreaterThanOrEqual(1) // no degenerate crumbs
      sum += d
    }
    expect(sum).toBeCloseTo(75, 1) // nothing lost, nothing duplicated
  })

  test('cuts land in the known silence gap, not mid-word', () => {
    // 60 s of speech with a guaranteed 1.2 s silence starting at 26.0 s —
    // inside the first segment's tail search zone [25.5, 28]
    const segs = splitWavForAsr(speechWav(60, 16000, { silenceAtSec: 26.0, silenceLenSec: 1.2 }))
    expect(segs.length).toBeGreaterThanOrEqual(2)
    const first = wavDurationSec(segs[0]!)
    // the cut must fall inside the silent window [26.0, 27.2]
    expect(first).toBeGreaterThanOrEqual(26.0)
    expect(first).toBeLessThanOrEqual(27.21)
  })

  test('extremely long input (150 s hard cap) yields well-formed parts only', () => {
    const segs = splitWavForAsr(speechWav(150, 16000, { silenceAtSec: 3, silenceLenSec: 0 }))
    for (const seg of segs) {
      expect(wavDurationSec(seg)).toBeLessThanOrEqual(28.001)
      expect(seg.length).toBeGreaterThan(44)
    }
    const total = segs.reduce((a, s) => a + wavDurationSec(s), 0)
    expect(total).toBeCloseTo(150, 0)
  })

  test('findCutIndex picks the quietest window in the search range (client-side hard cut)', () => {
    const rate = 16000
    const s = new Float32Array(rate * 10) // 10 s
    // loud everywhere except [6.0, 6.4)
    for (let i = 0; i < s.length; i++) {
      const t = i / rate
      s[i] = t >= 6.0 && t < 6.4 ? 0 : Math.sin(t * Math.PI * 2 * 200) * 0.5
    }
    const cut = findCutIndex(s, rate, { fromSec: 4, toSec: 9 })
    expect(cut / rate).toBeGreaterThanOrEqual(5.9)
    expect(cut / rate).toBeLessThan(6.4)
  })

  test('transcribe route: a 66 s WAV transcribes as joined multi-part text (stub ASR)', async () => {
    // NODE_ENV=test forces the deterministic stub — each part answers with
    // its position, proving the route split, transcribed every part in
    // order and joined the texts (the real service 400s anything > 30 s).
    const wav = speechWav(66)
    const b64 = Buffer.from(wav).toString('base64')
    const r = await POST_TRANSCRIBE(
      new NextRequest('http://localhost:3000/api/soc/interview/transcribe', {
        method: 'POST',
        body: JSON.stringify({ audio_base64: b64 }),
        headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
      }) as NextRequest,
    )
    expect(r.status).toBe(200)
    const j = (await r.json()) as { ok: boolean; text: string; segments: number; durationSec: number }
    expect(j.ok).toBe(true)
    expect(j.segments).toBeGreaterThanOrEqual(3)
    expect(j.durationSec).toBeCloseTo(66, 0)
    for (let i = 1; i <= j.segments; i++) expect(j.text).toContain(`stub part ${i} of ${j.segments}`)
  })

  test('transcribe route: rejects missing audio and non-WAV payloads', async () => {
    const mk = (body: unknown) =>
      new NextRequest('http://localhost:3000/api/soc/interview/transcribe', {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
      }) as NextRequest
    const noAudio = await POST_TRANSCRIBE(mk({}))
    expect(noAudio.status).toBe(400)
    const notWav = await POST_TRANSCRIBE(mk({ audio_base64: Buffer.from('definitely not a wav file at all').toString('base64') }))
    expect(notWav.status).toBe(400)
  })
})

/* ---------------- 5. API contract (AI off → deterministic) ---------------- */

describe('interview room API contract', () => {
  // v211.1: route throttles are module state — reset per test so the
  // contract assertions measure the CONTRACT, not the rate limiter.
  beforeEach(() => { resetThrottlesForTests() })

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

  test('POST start builds a process; questions carry prompts but ZERO grading keys', async () => {
    const res = await POST(req('POST', '', { type: 'start', level: 'L1', length: 'standard' }))
    expect(res.status).toBe(200)
    const json = (await res.json()) as { ok: boolean; session: { id: string; count: number; questions: Array<Record<string, unknown>>; persona: { intro: string } } }
    expect(json.ok).toBe(true)
    expect(json.session.count).toBe(11)
    expect(json.session.persona.intro.length).toBeGreaterThan(40)
    expect(json.session.questions.length).toBe(11)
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
    expect(json.session.count).toBe(16) // unknown length → the FULL process (the designed default; L3 opens with 7 topic basics)
  })

  test('full L2 flow: answer → follow-up → followup answer → finish persists + history shows it', async () => {
    const start = await POST(req('POST', '', { type: 'start', level: 'L2', length: 'quick' }))
    const s = ((await start.json()) as { session: { id: string; questions: Array<{ id: string }> } }).session
    expect(s.questions.length).toBe(7)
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
    expect(r1.progress).toEqual({ answered: 0, total: 7 }) // question not done — follow-up open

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

    // q3..q6: thin answer always earns a follow-up → skip it (first score stands)
    for (let i = 2; i < 6; i++) {
      await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: s.questions[i]!.id, answer: thin }))
      const rk = (await (await POST(req('POST', '', { type: 'skip', sessionId: s.id, questionId: s.questions[i]!.id }))).json()) as { ok: boolean; progress: { answered: number; total: number } }
      expect(rk.ok).toBe(true)
      expect(rk.progress.answered).toBe(i + 1)
    }

    // last question — resolve whatever the panel does
    const r5 = (await (await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: s.questions[6]!.id, answer: strong }))).json()) as { ok: boolean; followUp?: unknown; progress: { answered: number } }
    expect(r5.ok).toBe(true)
    if (r5.followUp) {
      const sk2 = (await (await POST(req('POST', '', { type: 'skip', sessionId: s.id, questionId: s.questions[6]!.id }))).json()) as { ok: boolean; progress: { answered: number } }
      expect(sk2.progress.answered).toBe(7)
    } else {
      expect(r5.progress.answered).toBe(7)
    }

    // finish → persisted run with report
    const fin = (await (await POST(req('POST', '', { type: 'finish', sessionId: s.id, durationSec: 613, voiceUsed: true }))).json()) as {
      ok: boolean
      run: { level: string; avg: number; perRound: Array<{ round: number; label: string; kind: string; n: number }>; perTrack: Array<{ label: string }>; verdict: { tone: string; line: string }; shareText: string; durationSec: number; voiceUsed: boolean; answered: number; count: number }
    }
    expect(fin.ok).toBe(true)
    expect(fin.run.level).toBe('L2')
    expect(fin.run.avg).toBeGreaterThan(0)
    expect(fin.run.answered).toBe(7)
    expect(fin.run.durationSec).toBe(613)
    expect(fin.run.voiceUsed).toBe(true)
    expect(fin.run.perTrack.length).toBeGreaterThan(0)
    expect(fin.run.perRound.length).toBe(3)
    expect(fin.run.perRound.every((r) => r.n > 0)).toBeTrue()
    expect(fin.run.shareText).toContain('L2')
    expect(fin.run.verdict.tone).toBeOneOf(['good', 'ok', 'warn', 'bad'])

    // history lists the run — sanitized (no answers, no prompts)
    const hist = (await (await GET(req('GET', '?view=history'))).json()) as { ok: boolean; runs: Array<{ level: string; avgScore: number; questionCount: number; durationSec: number }> }
    expect(hist.ok).toBe(true)
    const found = hist.runs.find((r) => r.questionCount === 7 && r.durationSec === 613)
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

    // v67: re-grades are capped at ONE per question — a second regrade would
    // be a re-roll oracle (resubmit until the nondeterministic panel yields ≥85)
    const r3 = (await (await POST(req('POST', '', { type: 'answer', sessionId: s.id, questionId: q1.id, answer: strong, regrade: true }))).json()) as {
      ok: boolean; message?: string
    }
    expect(r3.ok).toBe(false)
    expect(r3.message).toContain('Re-grade already used')
  })
})
