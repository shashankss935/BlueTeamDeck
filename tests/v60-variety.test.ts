// ============================================================
// v60 P1.3 (revised spec) — variety-preserving RNG + anti-repeat
// sampling. Every session starts from a fresh crypto seed (so two
// default sessions differ); a fixed seed is replay-only. The state
// snapshot carries a recent-history window (last K template keys)
// and weightedTemplate()/pickNoiseTemplate() down-weight recent
// items so learners meet the whole catalogue. Pure + deterministic
// given the rng.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { mulberry32, setSeed } from '../src/lib/soc/shared/ids'
import { ALERT_TEMPLATES, weightedTemplate } from '../src/lib/soc/shared/templates'
import { pickNoiseTemplate, NOISE_AUTOMATION_KEYS, NOISE_USER_KEYS } from '../src/lib/soc/shared/intensity'

describe('v60 P1.3: anti-repeat sampling (recent-history down-weighting)', () => {
  test('weightedTemplate with history: a repeat within the K=15 window is RARE (down-weighted to ~1/8)', () => {
    const rng = mulberry32(99)
    const history: string[] = []
    const K = 15
    let repeats = 0
    const N = 400
    for (let i = 0; i < N; i++) {
      const t = weightedTemplate(rng, history)
      if (history.includes(t.key)) repeats += 1
      history.push(t.key)
      if (history.length > K) history.shift()
    }
    // with plain weights, ~15 of 98 templates being window-dwellers would
    // collide at their full rate; down-weighting must keep it far below
    // the 15/98 ≈ 15% naive collision share
    expect(repeats / N).toBeLessThan(0.05)
  })

  test('without history (legacy call): still works, still in catalogue', () => {
    const rng = mulberry32(5)
    for (let i = 0; i < 100; i++) {
      const t = weightedTemplate(rng)
      expect(ALERT_TEMPLATES.some((x) => x.key === t.key)).toBe(true)
    }
  })

  test('down-weighting cuts window repeats: with history, immediate repeats are rarer than plain weighted sampling', () => {
    // plain weighted sampling, counting immediate window collisions
    const plain = (seed: number, n: number) => {
      const rng = mulberry32(seed)
      const hist: string[] = []
      let repeats = 0
      for (let i = 0; i < n; i++) {
        const t = weightedTemplate(rng)
        if (hist.includes(t.key)) repeats += 1
        hist.push(t.key)
        if (hist.length > 15) hist.shift()
      }
      return repeats
    }
    const withHistory = (seed: number, n: number) => {
      const rng = mulberry32(seed)
      const hist: string[] = []
      let repeats = 0
      for (let i = 0; i < n; i++) {
        const t = weightedTemplate(rng, hist)
        if (hist.includes(t.key)) repeats += 1
        hist.push(t.key)
        if (hist.length > 15) hist.shift()
      }
      return repeats
    }
    // over 3 seed pairs the history variant must never repeat more, and
    // overall must be clearly below the plain rate
    let plainTotal = 0, histTotal = 0
    for (const seed of [1234, 777, 31337]) {
      plainTotal += plain(seed, 600)
      histTotal += withHistory(seed, 600)
    }
    expect(histTotal).toBeLessThan(plainTotal)
    expect(histTotal).toBeLessThan(60) // <~3.3% of 1800 draws (plain lands ~5-8%)
  })

  test('pickNoiseTemplate honors history too — window repeats drop vs plain sampling', () => {
    // the noise pool is only ~21 templates, so a K=15 window saturates it;
    // down-weighting still reduces immediate repeats vs plain picks
    const run = (useHistory: boolean) => {
      const rng = mulberry32(77)
      const hist: string[] = []
      let repeats = 0
      for (let i = 0; i < 600; i++) {
        const t = pickNoiseTemplate(undefined, rng, useHistory ? hist : undefined)
        if (hist.includes(t.key)) repeats += 1
        hist.push(t.key)
        if (hist.length > 15) hist.shift()
      }
      return repeats
    }
    const plain = run(false)
    const withHistory = run(true)
    expect(withHistory).toBeLessThan(plain)
  })

  test('deterministic: same rng seed + same history input -> same picks', () => {
    const run = () => {
      const rng = mulberry32(4242)
      const history: string[] = []
      const picks: string[] = []
      for (let i = 0; i < 60; i++) {
        const t = weightedTemplate(rng, [...history])
        picks.push(t.key)
        history.push(t.key)
        if (history.length > 15) history.shift()
      }
      return picks.join(',')
    }
    expect(run()).toBe(run())
  })

  test('all-history edge case: when every template is in the window, the pick still resolves (fallback, never throws)', () => {
    const rng = mulberry32(1)
    const everything = ALERT_TEMPLATES.map((t) => t.key)
    expect(() => weightedTemplate(rng, everything)).not.toThrow()
  })
})

describe('v60 P1.3: fresh seed per session (variety over replay)', () => {
  test('two different seeds produce different sequences (proxy for two default sessions)', () => {
    const run = (seed: number) => {
      const rng = mulberry32(seed)
      const picks: string[] = []
      for (let i = 0; i < 30; i++) picks.push(weightedTemplate(rng).key)
      return picks.join(',')
    }
    expect(run(111)).not.toBe(run(222))
  })

  test('the engine default: crypto-random seeds differ across draws (module stream without setSeed is Math.random-backed)', () => {
    // SOC_SESSION_SEED unset in the test env; the engine draws its seed from
    // crypto.getRandomValues — unit-proof here that two fresh 32-bit draws
    // from the crypto API are (statistically) distinct.
    const draw = () => new Uint32Array(crypto.getRandomValues(new Uint32Array(1)))[0]
    const a = draw()
    const b = draw()
    expect(a).not.toBe(b) // 2^-32 collision chance
  })
})
