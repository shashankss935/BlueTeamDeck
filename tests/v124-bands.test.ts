// ============================================================
// BlueTeamDeck SOC Simulator — v124 Interview Room experience bands tests
// Coverage:
//   1. band metadata — every level offers its bands, meta fields real
//   2. buildBandProcess — the SAME length for every band (the interview
//      length never changes with the band; only the DIFFICULTY MIX
//      shifts), rounds keep the 3-round shape, difficulty ramps,
//      curriculum order preserved, determinism per seed
//   3. band-calibrated rubricScoreBand — fresher generous base vs
//      senior demanding base; SAME answer, SAME relative standing;
//      thin floors; parity within a band
//   4. room route — start carries the band, unknown band falls back to
//      the level's default, band never leaks grading material, finish
//      persists the band (InterviewRun.band), history shows it
// Run: bun test tests/v124-bands.test.ts
// ============================================================
import { describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import {
  BAND_META, BANDS_BY_LEVEL, EXPERIENCE_BANDS, bandFor, buildBandProcess, buildProcess,
  mulberry32, rubricScore, rubricScoreBand,
  type InterviewLevel,
} from '../src/lib/soc/interview-bank'
import { POST, GET } from '../src/app/api/soc/interview/room/route'
import { TEST_COOKIE } from './authed'

const BASE = 'http://localhost:3000/api/soc/interview/room'

function req(body?: unknown): NextRequest {
  return new NextRequest(BASE, {
    method: 'POST',
    ...(body !== undefined
      ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json', cookie: TEST_COOKIE } }
      : {}),
  }) as NextRequest
}

function getReq(url: string): NextRequest {
  // 50x-upgrade (Part 1.6): history is per-account now — the GET carries the
  // same session cookie as every POST in this suite.
  return new NextRequest(BASE + url, { method: 'GET', headers: { cookie: TEST_COOKIE } }) as NextRequest
}

const LEVELS: InterviewLevel[] = ['L1', 'L2', 'L3']
const LENGTHS = ['quick', 'standard', 'deep'] as const

/* ---------------- 1. band metadata ---------------- */

describe('v124 band metadata', () => {
  test('every level offers at least one band; L1 offers fresher AND junior', () => {
    for (const lvl of LEVELS) expect(BANDS_BY_LEVEL[lvl].length).toBeGreaterThanOrEqual(1)
    expect(BANDS_BY_LEVEL.L1).toEqual(['fresher', 'junior'])
    expect(BANDS_BY_LEVEL.L2).toEqual(['mid'])
    expect(BANDS_BY_LEVEL.L3).toEqual(['senior'])
  })

  test('every band meta entry is real: label, years, blurb, mix, rubric calibration', () => {
    for (const key of EXPERIENCE_BANDS) {
      const b = BAND_META[key]
      expect(b.label.length).toBeGreaterThan(3)
      expect(b.years.length).toBeGreaterThan(3)
      expect(b.blurb.length).toBeGreaterThan(30)
      for (const round of ['r1', 'r2', 'r3k', 'r3h'] as const) {
        expect(b.mix[round].length).toBeGreaterThanOrEqual(1)
        for (const [diff, n] of b.mix[round]) {
          expect(['basic', 'intermediate', 'advanced']).toContain(diff)
          expect(n).toBeGreaterThanOrEqual(1)
        }
      }
      expect(b.rubric.base).toBeGreaterThanOrEqual(15)
      expect(b.rubric.coverage).toBeGreaterThan(0)
      expect(b.rubric.thinFloor).toBeGreaterThan(5)
    }
  })

  test('senior bands never ask for basic-heavy labs; fresher bands never go advanced-only', () => {
    const fresherR2 = BAND_META.fresher.mix.r2
    expect(fresherR2.some(([d]) => d === 'basic')).toBeTrue()
    const seniorR2 = BAND_META.senior.mix.r2
    expect(seniorR2.every(([d]) => d === 'advanced')).toBeTrue()
  })

  test('bandFor resolves the level bands and rejects cross-level/out-of-band keys', () => {
    expect(bandFor('L1', 'junior')).toBe('junior')
    expect(bandFor('L1', 'senior')).toBe('fresher') // senior is not an L1 band → default
    expect(bandFor('L2', 'mid')).toBe('mid')
    expect(bandFor('L2', 'fresher')).toBe('mid') // fresher is not an L2 band → default
    expect(bandFor('L3', undefined)).toBe('senior')
    expect(bandFor('L3', 42)).toBe('senior')
    expect(bandFor('L1', null)).toBe('fresher')
  })
})

/* ---------------- 2. band-adaptive process ---------------- */

describe('v124 buildBandProcess', () => {
  test('the SAME length for every band — the band tunes the mix, never the count', () => {
    for (const lvl of LEVELS) {
      for (const len of LENGTHS) {
        const counts = new Set<number>()
        for (const band of BANDS_BY_LEVEL[lvl]) {
          counts.add(buildBandProcess(lvl, len, band, mulberry32(42)).questions.length)
        }
        // every band of this level yields the SAME question count
        expect(counts.size).toBe(1)
      }
    }
  })

  test('the 3-round shape survives for every level × length × band', () => {
    for (const lvl of LEVELS) {
      for (const len of LENGTHS) {
        for (const band of BANDS_BY_LEVEL[lvl]) {
          const p = buildBandProcess(lvl, len, band, mulberry32(7))
          expect(p.rounds.length).toBe(3)
          expect(p.rounds.map((r) => r.kind)).toEqual(['knowledge', 'hands-on', 'capstone'])
          expect(p.rounds.every((r) => r.questions.length > 0)).toBeTrue()
        }
      }
    }
  })

  test('difficulty still ramps inside every round (never zig-zags)', () => {
    const order = { basic: 0, intermediate: 1, advanced: 2 } as const
    for (const lvl of LEVELS) {
      for (const band of BANDS_BY_LEVEL[lvl]) {
        const p = buildBandProcess(lvl, 'deep', band, mulberry32(11))
        for (const r of p.rounds) {
          for (let i = 1; i < r.questions.length; i++) {
            expect(order[r.questions[i]!.difficulty]).toBeGreaterThanOrEqual(order[r.questions[i - 1]!.difficulty])
          }
        }
      }
    }
  })

  test('a junior L1 process draws MORE advanced material than a fresher L1 process', () => {
    const adv = (b: 'fresher' | 'junior') =>
      buildBandProcess('L1', 'deep', b, mulberry32(3)).questions.filter((q) => q.difficulty === 'advanced').length
    expect(adv('junior')).toBeGreaterThan(adv('fresher'))
  })

  test('a senior L3 capstone is advanced-only; an L1 capstone under a fresher band is intermediate-capped', () => {
    const l3 = buildBandProcess('L3', 'deep', 'senior', mulberry32(5))
    expect(l3.rounds[2]!.questions.every((q) => q.difficulty === 'advanced')).toBeTrue()
    const l1f = buildBandProcess('L1', 'deep', 'fresher', mulberry32(5))
    expect(l1f.rounds[2]!.questions.every((q) => q.difficulty !== 'advanced')).toBeTrue()
  })

  test('round tracks stay in their lanes (screen = knowledge, lab = hands-on, capstone = advanced mix of both)', () => {
    for (const lvl of LEVELS) {
      const p = buildBandProcess(lvl, 'deep', BANDS_BY_LEVEL[lvl][0]!, mulberry32(21))
      expect(p.rounds[0]!.questions.every((q) => !q.track.startsWith('ho-'))).toBeTrue()
      expect(p.rounds[1]!.questions.every((q) => q.track.startsWith('ho-'))).toBeTrue()
    }
  })

  test('deterministic per seed; no duplicate questions within a process', () => {
    const a = buildBandProcess('L1', 'standard', 'junior', mulberry32(99)).questions.map((q) => q.id)
    const b = buildBandProcess('L1', 'standard', 'junior', mulberry32(99)).questions.map((q) => q.id)
    expect(a).toEqual(b)
    expect(new Set(a).size).toBe(a.length)
  })

  test('the level default band keeps the classic process count parity (regression guard)', () => {
    // fresher L1 standard must still be 11 items — the v38/v39 contract
    expect(buildBandProcess('L1', 'standard', 'fresher', mulberry32(1)).questions.length).toBe(11)
    expect(buildProcess('L1', 'standard', mulberry32(1)).questions.length).toBe(11)
  })
})

/* ---------------- 3. band-calibrated rubric ---------------- */

describe('v124 rubricScoreBand', () => {
  const rubric = ['4625', '4624', 'ip', 'block', 'reset', 'disable', 'session', 'source']
  const good =
    'First I check whether any attempt succeeded by filtering 4625 failures and 4624 successes from the same source ip. ' +
    'If a success exists I disable the account, force a reset, revoke sessions and block the ip at the firewall before investigating further.'

  test('the SAME answer scores higher on a fresher band than a senior band (calibrated expectations)', () => {
    const f = rubricScoreBand(rubric, good, 'fresher').score
    const j = rubricScoreBand(rubric, good, 'junior').score
    const m = rubricScoreBand(rubric, good, 'mid').score
    const s = rubricScoreBand(rubric, good, 'senior').score
    expect(f).toBeGreaterThanOrEqual(j)
    expect(j).toBeGreaterThanOrEqual(m)
    expect(m).toBeGreaterThanOrEqual(s)
  })

  test('a strong complete answer still crosses 70+ on EVERY band — bands calibrate, never gate', () => {
    for (const band of EXPERIENCE_BANDS) {
      expect(rubricScoreBand(rubric, good, band).score).toBeGreaterThanOrEqual(70)
    }
  })

  test('one-liners hit the band thin floor, not the old flat 15', () => {
    for (const band of EXPERIENCE_BANDS) {
      const r = rubricScoreBand(rubric, 'yes basically', band)
      expect(r.score).toBe(BAND_META[band].rubric.thinFloor)
      expect(r.feedback.length).toBeGreaterThan(60)
    }
  })

  test('feedback parity: the same shape as the classic rubricScore contract', () => {
    const band = rubricScoreBand(rubric, good, 'junior')
    const classic = rubricScore(rubric, good)
    expect(band.feedback).toContain('concepts covered:')
    expect(classic.feedback).toContain('concepts covered:')
    expect(band.score).toBeGreaterThan(0)
  })
})

/* ---------------- 4. room route contract ---------------- */

describe('v124 room route — band plumbing', () => {
  test('start with a band returns the band DTO on the session (no grading material)', async () => {
    const res = await POST(req({ type: 'start', level: 'L1', length: 'quick', band: 'junior' }))
    expect(res.status).toBe(200)
    const j = (await res.json()) as {
      ok: boolean; session: {
        id: string; band: { key: string; label: string; years: string; blurb: string }; questions: Array<{ id: string }>
      }
    }
    expect(j.ok).toBe(true)
    expect(j.session.band.key).toBe('junior')
    expect(j.session.band.label).toBe('Junior (1 – 2 yrs)')
    expect(j.session.band.years.length).toBeGreaterThan(3)
    expect(j.session.band.blurb.length).toBeGreaterThan(30)
  })

  test('start with an UNKNOWN band falls back to the level default band', async () => {
    const res = await POST(req({ type: 'start', level: 'L1', length: 'quick', band: 'senior' }))
    expect(res.status).toBe(200)
    const j = (await res.json()) as { ok: boolean; session: { band: { key: string } } }
    expect(j.session.band.key).toBe('fresher')
  })

  test('start with NO band also falls back to the default (legacy clients)', async () => {
    const res = await POST(req({ type: 'start', level: 'L3', length: 'quick' }))
    expect(res.status).toBe(200)
    const j = (await res.json()) as { ok: boolean; session: { band: { key: string } } }
    expect(j.session.band.key).toBe('senior')
  })

  test('GET ?view=stats carries the client-safe band catalogue per level', async () => {
    const res = await GET(getReq('?view=stats'))
    const j = (await res.json()) as {
      ok: boolean; bandsByLevel: Record<string, Array<{ key: string; label: string }>>
    }
    expect(j.ok).toBe(true)
    expect(j.bandsByLevel.L1.map((b) => b.key)).toEqual(['fresher', 'junior'])
    expect(j.bandsByLevel.L2.map((b) => b.key)).toEqual(['mid'])
    expect(j.bandsByLevel.L3.map((b) => b.key)).toEqual(['senior'])
    // no grading material on the catalogue
    const raw = JSON.stringify(j)
    for (const banned of ['goodAnswer', 'rubric', 'gradeStyle']) expect(raw.includes(banned)).toBeFalse()
  })

  test('band grading path: a full fresher L1 quick flow grades, finishes and persists the band', async () => {
    const start = await POST(req({ type: 'start', level: 'L1', length: 'quick', band: 'fresher' }))
    const s = ((await start.json()) as { session: { id: string; questions: Array<{ id: string }> } }).session
    expect(s.questions.length).toBe(7)

    const thin = 'I would look at the alert and ask my team lead what to do about it I guess'
    const r1 = (await (await POST(req({ type: 'answer', sessionId: s.id, questionId: s.questions[0]!.id, answer: thin }))).json()) as {
      ok: boolean; score: number; followUp?: { text: string }
    }
    // a vague 18-word answer on the fresher band stays sub-strong (well under
    // 85), earns the follow-up probe — the floor path is covered separately
    expect(r1.ok).toBe(true)
    expect(r1.score).toBeLessThan(60)
    expect(r1.followUp).toBeTruthy()

    for (let i = 1; i < s.questions.length; i++) {
      await POST(req({ type: 'answer', sessionId: s.id, questionId: s.questions[i]!.id, answer: thin }))
      await POST(req({ type: 'skip', sessionId: s.id, questionId: s.questions[i]!.id }))
    }

    const fin = (await (await POST(req({ type: 'finish', sessionId: s.id, durationSec: 240, voiceUsed: false }))).json()) as {
      ok: boolean; run: { level: string; band: { key: string; label: string }; avg: number }
    }
    expect(fin.ok).toBe(true)
    expect(fin.run.band.key).toBe('fresher')
    expect(fin.run.band.label).toBe('Fresher / Intern')
    expect(fin.run.avg).toBeGreaterThan(0)

    const hist = (await (await GET(new NextRequest(BASE + '?view=history', { method: 'GET', headers: { cookie: TEST_COOKIE } }))).json()) as {
      ok: boolean; runs: Array<{ id: string; band?: string | null }>
    }
    // history rows carry the band (new rows; the column default '' = legacy)
    const found = hist.runs.find((r) => r.band === 'fresher')
    expect(found).toBeTruthy()
  })

  test('a band question mix differs from the level default band (the picker is real, not cosmetic)', async () => {
    const jr = (await (await POST(req({ type: 'start', level: 'L1', length: 'deep', band: 'junior' }))).json()) as {
      session: { questions: Array<{ difficulty: string }> }
    }
    const fr = (await (await POST(req({ type: 'start', level: 'L1', length: 'deep', band: 'fresher' }))).json()) as {
      session: { questions: Array<{ difficulty: string }> }
    }
    const advOf = (qs: Array<{ difficulty: string }>) => qs.filter((q) => q.difficulty === 'advanced').length
    expect(advOf(jr.session.questions)).toBeGreaterThan(advOf(fr.session.questions))
  })
})
