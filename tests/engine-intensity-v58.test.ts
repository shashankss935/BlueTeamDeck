// ============================================================
// v58/v59 — engine intensity + queue-model regression tests.
//
// v58 pinned the 5-tier ladder (calm→normal→busy→advance→storm,
// advance default, persisted choice). v59 upgraded the GENERATION
// MODEL on top of the same ladder: noise-dominated singles, burst
// families, near-duplicate refires, business-day rhythm. This file
// pins both: the ladder contract (v58) and the company-realistic
// queue model (v59).
//
// The engine service boots a socket server on import, so everything
// lives in the shared lib and is tested here; the engine wiring is
// verified live (ROADMAP v59 + scripts/engine-intensity-probe.ts).
//
// Run: bun test tests/engine-intensity-v58.test.ts
// ============================================================
import { describe, expect, test } from 'bun:test'
import { mulberry32 } from '../src/lib/soc/shared/ids'
import {
  INTENSITIES, DEFAULT_INTENSITY, resolveIntensityKey, intensityLadder,
  advanceChainPick, ADVANCE_RETURN_CHANCE,
  decideNextAlert, pickBurstFamily, BURST_FAMILIES, pickNoiseTemplate,
  activityFactor, NOISE_AUTOMATION_KEYS, NOISE_USER_KEYS,
  CAMPAIGN_MIN_GAP_MS, BURST_MIN_GAP_MS,
} from '../src/lib/soc/shared/intensity'
import { ALERT_TEMPLATES, CHAINS } from '../src/lib/soc/shared/templates'

describe('v58: intensity ladder', () => {
  test('5 tiers: calm, normal, busy, advance, storm — in escalation order', () => {
    const ladder = intensityLadder().map((i) => i.key)
    expect(ladder).toEqual(['calm', 'normal', 'busy', 'advance', 'storm'])
  })

  test('the default is ADVANCE — the engine trains at the advanced tier from now on', () => {
    expect(DEFAULT_INTENSITY).toBe('advance')
    expect(INTENSITIES[DEFAULT_INTENSITY]).toBeDefined()
  })

  test('advance is faster than busy, slower than storm', () => {
    expect(INTENSITIES.advance.alertEvery[0]).toBeLessThan(INTENSITIES.busy.alertEvery[0])
    expect(INTENSITIES.advance.alertEvery[1]).toBeGreaterThan(INTENSITIES.storm.alertEvery[1])
  })

  test('every tier ships a key, label, desc and valid parameters', () => {
    for (const i of intensityLadder()) {
      expect(i.key).toBeTruthy()
      expect(i.label).toBeTruthy()
      expect(i.desc.length).toBeGreaterThan(10)
      expect(i.alertEvery[0]).toBeLessThanOrEqual(i.alertEvery[1])
      expect(i.noiseShare).toBeGreaterThan(0)
      expect(i.noiseShare).toBeLessThan(1)
      expect(i.campaignChance).toBeGreaterThanOrEqual(0)
      expect(i.campaignChance + i.burstChance).toBeLessThan(1)
      expect(i.repeatChance).toBeGreaterThanOrEqual(0)
      expect(i.activityBias).toBeGreaterThanOrEqual(0)
      expect(i.activityBias).toBeLessThanOrEqual(1)
    }
  })
})

describe('v58: key resolution (env + persisted file + default)', () => {
  test('known keys pass through; unknown/empty/null resolve to the default', () => {
    for (const k of ['calm', 'normal', 'busy', 'advance', 'storm']) {
      expect(resolveIntensityKey(k)).toBe(k)
    }
    expect(resolveIntensityKey('  ADVANCE ')).toBe('advance')
    expect(resolveIntensityKey('extreme')).toBe('advance')
    expect(resolveIntensityKey('')).toBe('advance')
    expect(resolveIntensityKey(null)).toBe('advance')
    expect(resolveIntensityKey(undefined)).toBe('advance')
  })
})

describe('v59: the queue decision model', () => {
  // far past → spacing gates open; now-1ms → gates closed
  const open = { now: 10_000_000, hour: 14, weekend: false, lastCampaignAt: 0, lastBurstAt: 0 }
  const closed = {
    now: 10_000_000, hour: 14, weekend: false,
    lastCampaignAt: 10_000_000 - CAMPAIGN_MIN_GAP_MS + 1,
    lastBurstAt: 10_000_000 - BURST_MIN_GAP_MS + 1,
  }

  test('singles dominate: over 400 decisions, campaigns+bursts stay a small minority', () => {
    let camp = 0, burst = 0, singles = 0
    for (let n = 0; n < 400; n++) {
      const d = decideNextAlert(INTENSITIES.advance, open)
      if (d.kind === 'campaign') camp += 1
      else if (d.kind === 'burst') burst += 1
      else singles += 1
    }
    // advance: campaignChance 0.045, burstChance 0.035 → ~90% singles
    expect(singles).toBeGreaterThan(300)
    expect(camp + burst).toBeLessThan(100)
  })

  test('campaign starts respect the minimum gap — a closed gate never fires', () => {
    for (let n = 0; n < 300; n++) {
      expect(decideNextAlert(INTENSITIES.advance, closed).kind).not.toBe('campaign')
      expect(decideNextAlert(INTENSITIES.advance, closed).kind).not.toBe('burst')
    }
  })

  test('noise singles dominate the calm→advance tiers; storm stays incident-day hot but never noise-free', () => {
    // v60 P1.3: pinned seeded rng — a statistical test over Math.random was
    // ~3% flaky at advance (noiseShare 0.52 is barely above half)
    for (const spec of intensityLadder()) {
      const rng = mulberry32(20261113)
      let noise = 0, atk = 0
      for (let n = 0; n < 2000; n++) {
        const d = decideNextAlert(spec, open, rng)
        if (d.kind === 'noise-single') noise += 1
        if (d.kind === 'attack-single') atk += 1
      }
      if (spec.key === 'storm') {
        // incident-day: attacks may lead, but the baseline noise never
        // stops — it still floods in on top of the incident
        const noiseShare = noise / (noise + atk)
        expect(noiseShare).toBeGreaterThan(0.3)
      } else {
        expect(noise).toBeGreaterThan(atk)
      }
    }
  })

  test('night hours prefer automation noise, day prefers user noise (rhythm ON — the kept v59 behavior)', () => {
    let nightAuto = 0, dayUser = 0
    for (let n = 0; n < 500; n++) {
      const d = decideNextAlert(INTENSITIES.normal, { ...open, hour: 3 }, undefined, true)
      if (d.kind === 'noise-single' && d.prefer === 'automation') nightAuto += 1
    }
    for (let n = 0; n < 500; n++) {
      const d = decideNextAlert(INTENSITIES.normal, { ...open, hour: 14 }, undefined, true)
      if (d.kind === 'noise-single' && d.prefer === 'user') dayUser += 1
    }
    expect(nightAuto).toBeGreaterThan(0)
    expect(dayUser).toBeGreaterThan(0)
  })

  test('v60 P1.4: rhythm OFF (default) — noise draws from the whole slice, no clock preference', () => {
    for (let n = 0; n < 500; n++) {
      const d = decideNextAlert(INTENSITIES.normal, { ...open, hour: 3 })
      if (d.kind === 'noise-single') expect(d.prefer).toBeUndefined()
      const d2 = decideNextAlert(INTENSITIES.normal, { ...open, hour: 14 })
      if (d2.kind === 'noise-single') expect(d2.prefer).toBeUndefined()
    }
  })

  test('refires: some singles spawn near-duplicate clusters', () => {
    let withRepeats = 0
    for (let n = 0; n < 1000; n++) {
      const d = decideNextAlert(INTENSITIES.normal, open)
      if ((d.kind === 'noise-single' || d.kind === 'attack-single') && d.repeats > 0) withRepeats += 1
    }
    expect(withRepeats).toBeGreaterThan(30) // ~8% at normal (tuned down to cut near-duplicate floods)
    expect(withRepeats).toBeLessThan(150)
  })
})

describe('v59: burst families', () => {
  test('burst families ship with valid shapes (5 core + 6 added in v60.1 P1B)', () => {
    expect(BURST_FAMILIES.length).toBeGreaterThanOrEqual(9) // spec 1B.2: at least 9
    for (const f of BURST_FAMILIES) {
      expect(f.key).toBeTruthy()
      expect(f.label).toBeTruthy()
      expect(f.count[0]).toBeLessThan(f.count[1])
      expect(f.windowSec[0]).toBeLessThan(f.windowSec[1])
      expect(f.templateKeys.length).toBeGreaterThan(0)
      for (const k of f.templateKeys) {
        expect(ALERT_TEMPLATES.some((t) => t.key === k)).toBeTrue()
      }
    }
  })

  test('pickBurstFamily returns only defined families', () => {
    for (let n = 0; n < 50; n++) {
      expect(BURST_FAMILIES).toContain(pickBurstFamily())
    }
  })
})

describe('v59: noise picking', () => {
  test('pickNoiseTemplate only returns FP/BTP templates, ever', () => {
    for (let n = 0; n < 200; n++) {
      const g = pickNoiseTemplate().gen().groundTruth
      expect(g === 'False Positive' || g === 'Benign True Positive').toBeTrue()
    }
  })

  test('automation flavor comes from the automation key set', () => {
    for (let n = 0; n < 100; n++) {
      expect(NOISE_AUTOMATION_KEYS.has(pickNoiseTemplate('automation').key)).toBeTrue()
    }
  })

  test('user flavor comes from the user key set', () => {
    for (let n = 0; n < 100; n++) {
      expect(NOISE_USER_KEYS.has(pickNoiseTemplate('user').key)).toBeTrue()
    }
  })
})

describe('v59: business-day rhythm', () => {
  test('mid-morning is faster than 03:00 (higher factor) — rhythm ON', () => {
    expect(activityFactor(10, false, 1, true)).toBeGreaterThan(activityFactor(3, false, 1, true))
  })

  test('weekends are quieter than the same weekday hour — rhythm ON', () => {
    expect(activityFactor(14, true, 0.8, true)).toBeLessThan(activityFactor(14, false, 0.8, true))
  })

  test('bias 0 flattens the day curve (weekend damp is separate) — rhythm ON', () => {
    for (let h = 0; h < 24; h++) {
      expect(activityFactor(h, false, 0, true)).toBe(1)
      expect(activityFactor(h, true, 0, true)).toBeCloseTo(0.6)
    }
  })

  test('v60 P1.4: rhythm OFF (the default) — the factor is exactly 1.0 everywhere', () => {
    for (let h = 0; h < 24; h++) {
      expect(activityFactor(h, false, 1)).toBe(1)
      expect(activityFactor(h, true, 1)).toBe(1)
    }
  })

  test('factors stay in a sane band for every hour at full bias', () => {
    for (let h = 0; h < 24; h++) {
      const f = activityFactor(h, false, 1)
      expect(f).toBeGreaterThan(0.2)
      expect(f).toBeLessThan(1.4)
    }
  })
})

describe('v58/v59: advance-tier adversary behavior', () => {
  test('advance chain pick prefers multi-step campaigns (4+ steps)', () => {
    for (let n = 0; n < 100; n++) {
      expect(advanceChainPick(CHAINS).steps.length).toBeGreaterThanOrEqual(4)
    }
  })

  test('advance chain pick degrades gracefully on short-only chain sets', () => {
    const short: Array<{ steps: Array<unknown> }> = [{ steps: [1, 2] }, { steps: [1, 2, 3] }]
    expect(short).toContain(advanceChainPick(short))
  })

  test('advance chain pick throws on an empty chain set (fail loud, not fake)', () => {
    expect(() => advanceChainPick([])).toThrow()
  })

  test('returning-adversary chance doubles the historical 30%', () => {
    expect(ADVANCE_RETURN_CHANCE).toBe(0.6)
  })
})

describe('v59: catalogue reality (the numbers behind the model)', () => {
  test('the noise set grew: at least 20 FP/BTP templates now exist', () => {
    const noise = ALERT_TEMPLATES.filter((t) => {
      const g = t.gen().groundTruth
      return g === 'False Positive' || g === 'Benign True Positive'
    })
    expect(noise.length).toBeGreaterThanOrEqual(20)
  })

  test('every noise key in the flavor sets maps to a real noise template', () => {
    const noiseKeys = new Set(
      ALERT_TEMPLATES
        .filter((t) => { const g = t.gen().groundTruth; return g === 'False Positive' || g === 'Benign True Positive' })
        .map((t) => t.key),
    )
    for (const k of [...NOISE_AUTOMATION_KEYS, ...NOISE_USER_KEYS]) {
      expect(noiseKeys.has(k)).toBeTrue()
    }
  })
})
