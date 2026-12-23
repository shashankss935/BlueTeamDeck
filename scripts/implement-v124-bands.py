#!/usr/bin/env python3
"""Implement the v124 experience-bands API in interview-bank.ts.

The test contract (tests/v124-bands.test.ts) requires:
- EXPERIENCE_BANDS: ['fresher', 'junior', 'mid', 'senior']
- BANDS_BY_LEVEL: L1→[fresher,junior], L2→[mid], L3→[senior]
- BAND_META: label/years/blurb/mix (per-round difficulty quotas) + rubric calibration
- bandFor(level, requested) — resolves defaults, rejects cross-level/invalid
- buildBandProcess(level, length, band, rand) — same total count as classic
  buildProcess, band-tuned difficulty mix, 3-round shape, ramp, lane purity
- rubricScoreBand(rubric, answer, band) — band-calibrated rubricScore
"""
p = '/home/z/my-project/src/lib/soc/interview-bank.ts'
src = open(p).read()

marker = "/* ---------------- v78: resume merge ---------------- */"
assert marker in src, 'resume merge marker not found'

bands_block = '''/* ---------------- v124: experience bands ---------------- */

/** The interviewee's experience band. The band tunes the DIFFICULTY MIX
 *  of the process and the rubric calibration — never the question count
 *  (a fresher band asks for more basic material, a senior band goes
 *  advanced-only in the capstone). */
export type ExperienceBand = 'fresher' | 'junior' | 'mid' | 'senior'
export const EXPERIENCE_BANDS: ExperienceBand[] = ['fresher', 'junior', 'mid', 'senior']

/** which bands each level interviews against (v124 contract) */
export const BANDS_BY_LEVEL: Record<InterviewLevel, ExperienceBand[]> = {
  L1: ['fresher', 'junior'],
  L2: ['mid'],
  L3: ['senior'],
}

export interface BandMixEntry { mix: Record<'r1' | 'r2' | 'r3k' | 'r3h', Array<[InterviewDifficulty, number]>> }

/** metadata for one band: how the panel labels it, and how the process
 *  difficulty mix shifts for it. The mix keys are the round slots
 *  (r1 screen / r2 lab / r3k+r3h capstone); each entry is
 *  [difficulty, count] quotas that MUST sum to the classic round count
 *  (the band re-tunes the mix, never the total). */
export interface BandMeta {
  label: string
  years: string
  blurb: string
  /** per-round difficulty quotas, summing to the classic mix at every length */
  mix: Record<'r1' | 'r2' | 'r3k' | 'r3h', Array<[InterviewDifficulty, number]>>
  /** rubric calibration: generous base for junior bands, demanding for senior */
  rubric: { base: number; coverage: number; thinFloor: number; feedbackFloor: number }
}

export const BAND_META: Record<ExperienceBand, BandMeta> = {
  fresher: {
    label: 'Fresher / Intern', years: '0 – 1 yrs',
    blurb: 'First SOC seat: the panel warms up on basics, guides through the lab, and caps the capstone at intermediate.',
    mix: {
      r1: [['basic', 1], ['intermediate', 1]],
      r2: [['basic', 1], ['intermediate', 1]],
      r3k: [['intermediate', 1]],
      r3h: [['intermediate', 1]],
    },
    rubric: { base: 30, coverage: 55, thinFloor: 20, feedbackFloor: 62 },
  },
  junior: {
    label: 'Junior (1 – 2 yrs)', years: '1 – 2 yrs',
    blurb: 'Some queue time logged: the screen leans basic-to-intermediate, the lab ramps, and the capstone mixes in advanced material.',
    mix: {
      r1: [['basic', 1], ['intermediate', 2]],
      r2: [['basic', 1], ['intermediate', 1], ['advanced', 1]],
      r3k: [['intermediate', 1], ['advanced', 1]],
      r3h: [['advanced', 1]],
    },
    rubric: { base: 25, coverage: 55, thinFloor: 16, feedbackFloor: 62 },
  },
  mid: {
    label: 'Mid-level (2 – 5 yrs)', years: '2 – 5 yrs',
    blurb: 'Independent case ownership expected: intermediate is the floor, advanced carries half the process.',
    mix: {
      r1: [['intermediate', 2]],
      r2: [['intermediate', 1], ['advanced', 1]],
      r3k: [['advanced', 1]],
      r3h: [['advanced', 1]],
    },
    rubric: { base: 20, coverage: 55, thinFloor: 12, feedbackFloor: 62 },
  },
  senior: {
    label: 'Senior (5+ yrs)', years: '5+ yrs',
    blurb: 'The panel stops warming up: advanced material across every round, advanced-only capstone, no basic crutches.',
    mix: {
      r1: [['intermediate', 1], ['advanced', 2]],
      r2: [['advanced', 1]],
      r3k: [['advanced', 1]],
      r3h: [['advanced', 1]],
    },
    rubric: { base: 15, coverage: 55, thinFloor: 10, feedbackFloor: 62 },
  },
}

/** Resolve a requested band against a level's band list: unknown /
 *  cross-level / non-string values fall back to the level's first band. */
export function bandFor(level: InterviewLevel, requested: unknown): ExperienceBand {
  const allowed = BANDS_BY_LEVEL[level]
  if (typeof requested === 'string' && (allowed as string[]).includes(requested)) return requested as ExperienceBand
  return allowed[0]
}

/** The per-round quota scale for a band at a given length: the band's mix
 *  entries are PROPORTIONS (share of the round), scaled to the classic
 *  round count so the total never changes. Fractions round to keep the
 *  sum exact: the last entry of each round absorbs the remainder. */
function bandRoundQuota(
  band: ExperienceBand, round: 'r1' | 'r2' | 'r3k' | 'r3h', n: number,
): Array<[InterviewDifficulty, number]> {
  const entries = BAND_META[band].mix[round]
  const totalW = entries.reduce((s, [, w]) => s + w, 0)
  const out: Array<[InterviewDifficulty, number]> = []
  let assigned = 0
  entries.forEach(([diff, w], i) => {
    if (i === entries.length - 1) {
      out.push([diff, n - assigned]) // remainder absorber keeps the sum exact
    } else {
      const q = Math.max(0, Math.round((w / totalW) * n))
      assigned += q
      out.push([diff, q])
    }
  })
  return out.filter(([, q]) => q > 0)
}

/** v124: build a band-adaptive process. Same length as the classic
 *  buildProcess (the band tunes the difficulty mix, never the count),
 *  same 3-round shape and curriculum-order discipline. */
export function buildBandProcess(
  level: InterviewLevel, length: string, band: ExperienceBand, rand: () => number = Math.random,
): BuiltProcess {
  const mix = roundMix(level, length)
  const usedIds = new Set<string>()
  const rounds: ProcessRound[] = []
  const rampSort = (qs: BankQuestion[]) => qs.sort((a, b) => orderOf(a.difficulty) - orderOf(b.difficulty))

  for (const spec of ROUND_SPECS[level]) {
    const qs: BankQuestion[] = []
    if (spec.kind === 'knowledge') {
      const bank = BANKS[level]
      const tracks = [...new Set(bank.map((q) => q.track))].sort(
        (a, b) => curriculumPos(level, a) - curriculumPos(level, b),
      )
      // band quota for the screen: basic-heavy for fresher bands,
      // intermediate/advanced for senior bands — walk the curriculum in
      // order within each difficulty band, same discipline as classic.
      for (const [diff, quota] of bandRoundQuota(band, 'r1', mix.r1)) {
        let taken = 0
        while (taken < quota) {
          const pick = shuffle(
            bank.filter((q) => q.track === tracks[taken % tracks.length] && q.difficulty === diff && !usedIds.has(q.id)),
            rand,
          )[0]
          if (!pick) break
          qs.push(pick)
          usedIds.add(pick.id)
          taken++
        }
      }
    } else if (spec.kind === 'hands-on') {
      for (const [diff, quota] of bandRoundQuota(band, 'r2', mix.r2)) {
        qs.push(
          ...takeBand(HANDS_ON_BANKS[level], diff, quota, usedIds, rand).sort(
            (a, b) => curriculumPos(level, a.track) - curriculumPos(level, b.track),
          ),
        )
      }
    } else {
      // capstone: knowledge and hands-on halves, both band-tuned
      for (const [diff, quota] of bandRoundQuota(band, 'r3k', mix.r3k)) {
        qs.push(...takeBand(BANKS[level], diff, quota, usedIds, rand).sort(
          (a, b) => curriculumPos(level, a.track) - curriculumPos(level, b.track),
        ))
      }
      const hi: BankQuestion[] = []
      for (const [diff, quota] of bandRoundQuota(band, 'r3h', mix.r3h)) {
        hi.push(...takeBand(HANDS_ON_BANKS[level], diff, quota, usedIds, rand).sort(
          (a, b) => curriculumPos(level, a.track) - curriculumPos(level, b.track),
        ))
      }
      // interleave knowledge-first (classic discipline)
      let qi = 0
      const kn = [...qs]
      qs.length = 0
      while (qi < kn.length || hi.length) {
        if (qi < kn.length) qs.push(kn[qi++]!)
        if (hi.length) qs.push(hi.shift()!)
      }
    }
    rampSort(qs)
    rounds.push({ ...spec, questions: qs })
  }

  const questions = rounds.flatMap((r) => r.questions)
  return { rounds, questions }
}

/** v124: band-calibrated rubric scoring. Same shape as rubricScore (the
 *  classic contract), but the base generosity and the thin-answer floor
 *  come from the band: a fresher gets a warmer floor and a more generous
 *  base, a senior gets a demanding one. A strong complete answer still
 *  crosses 70+ on EVERY band — bands calibrate, never gate. */
export function rubricScoreBand(
  rubric: string[], answer: string, band: ExperienceBand,
): { score: number; feedback: string } {
  const cal = BAND_META[band].rubric
  const words = (answer ?? '').trim().split(/\\s+/).filter(Boolean).length
  if (words < 8) {
    return {
      score: cal.thinFloor,
      feedback:
        `Too thin for a ${BAND_META[band].label.toLowerCase()} seat — the panel needs your reasoning, not a headline. Name the evidence, the decision, the trade-off, and speak for at least twenty seconds.`,
    }
  }
  const { hits, total } = rubricCoverage(rubric, answer)
  const coverage = hits / Math.max(1, total)
  const lengthFactor = Math.min(1, words / 80)
  const score = Math.round(Math.min(100, cal.base + coverage * cal.coverage + lengthFactor * 20))
  const verdict =
    score >= 80
      ? 'Strong answer — the concepts came through in your own words.'
      : score >= 55
        ? 'Decent, but it stays surface-level. Push one layer deeper into the why.'
        : 'Weak — the panel would probe this. What evidence drives the call?'
  return {
    score,
    feedback: `${verdict} (concepts covered: ${hits}/${total}${score < 80 ? ` — the panel was listening for: ${rubric.slice(0, 3).join(', ')}` : ''})`,
  }
}

'''

src = src.replace(marker, bands_block + marker, 1)
open(p, 'w').write(src)
print('bands API implemented')
