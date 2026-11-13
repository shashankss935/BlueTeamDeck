// ============================================================
// v58 — engine intensity ladder regression tests
//
// The engine service itself boots a socket server on import, so
// the ladder + advance-tier adversary behavior live in the shared
// lib and are pinned here. The engine's persistence wiring (env →
// intensity.json → default) is verified live in ROADMAP v58 and
// the restart probe below ships in scripts/ as a manual check.
//
// Run: bun test tests/engine-intensity-v58.test.ts
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  INTENSITIES, DEFAULT_INTENSITY, resolveIntensityKey, intensityLadder,
  advanceSevereTemplate, advanceChainPick, ADVANCE_RETURN_CHANCE,
} from '../src/lib/soc/shared/intensity'
import { ALERT_TEMPLATES, CHAINS } from '../src/lib/soc/shared/templates'

describe('v58: intensity ladder', () => {
  test('5 tiers: calm, normal, busy, advance, storm — in escalation order', () => {
    const ladder = intensityLadder().map((i) => i.key)
    expect(ladder).toEqual(['calm', 'normal', 'busy', 'advance', 'storm'])
  })

  test('existing tiers keep their historical numbers (no silent rebalancing)', () => {
    expect(INTENSITIES.calm.alertEvery).toEqual([14000, 26000])
    expect(INTENSITIES.calm.chainChance).toBe(0.08)
    expect(INTENSITIES.normal.alertEvery).toEqual([7000, 14000])
    expect(INTENSITIES.normal.chainChance).toBe(0.14)
    expect(INTENSITIES.busy.alertEvery).toEqual([3500, 7000])
    expect(INTENSITIES.busy.chainChance).toBe(0.22)
    expect(INTENSITIES.storm.alertEvery).toEqual([1600, 3600])
    expect(INTENSITIES.storm.chainChance).toBe(0.30)
  })

  test('advance sits between busy and storm on tempo, and above storm on chain share', () => {
    expect(INTENSITIES.advance.alertEvery[0]).toBeLessThan(INTENSITIES.busy.alertEvery[0])
    expect(INTENSITIES.advance.alertEvery[1]).toBeGreaterThan(INTENSITIES.storm.alertEvery[1])
    expect(INTENSITIES.advance.chainChance).toBeGreaterThan(INTENSITIES.storm.chainChance)
  })

  test('the default is ADVANCE — the engine trains at the advanced tier from now on', () => {
    expect(DEFAULT_INTENSITY).toBe('advance')
    expect(INTENSITIES[DEFAULT_INTENSITY]).toBeDefined()
  })

  test('every tier ships a key, label, desc and valid ranges', () => {
    for (const i of intensityLadder()) {
      expect(i.key).toBeTruthy()
      expect(i.label).toBeTruthy()
      expect(i.desc.length).toBeGreaterThan(10)
      expect(i.alertEvery[0]).toBeLessThanOrEqual(i.alertEvery[1])
      expect(i.chainChance).toBeGreaterThanOrEqual(0)
      expect(i.chainChance).toBeLessThanOrEqual(1)
    }
  })
})

describe('v58: key resolution (env + persisted file + default)', () => {
  test('known keys pass through', () => {
    for (const k of ['calm', 'normal', 'busy', 'advance', 'storm']) {
      expect(resolveIntensityKey(k)).toBe(k)
    }
  })

  test('case/whitespace variants resolve to the canonical key', () => {
    expect(resolveIntensityKey('  ADVANCE ')).toBe('advance')
    expect(resolveIntensityKey('Storm')).toBe('storm')
  })

  test('unknown, empty and missing values resolve to the default (advance)', () => {
    expect(resolveIntensityKey('extreme')).toBe('advance')
    expect(resolveIntensityKey('')).toBe('advance')
    expect(resolveIntensityKey(null)).toBe('advance')
    expect(resolveIntensityKey(undefined)).toBe('advance')
  })
})

describe('v58: advance-tier adversary behavior', () => {
  test('single alerts bias toward severe detections (Critical/High)', () => {
    for (let n = 0; n < 200; n++) {
      expect(['Critical', 'High']).toContain(advanceSevereTemplate().severity)
    }
  })

  test('advance chain pick prefers multi-step campaigns (4+ steps)', () => {
    // run enough picks that random tie-breaks can't fake a pass
    for (let n = 0; n < 100; n++) {
      expect(advanceChainPick(CHAINS).steps.length).toBeGreaterThanOrEqual(4)
    }
  })

  test('advance chain pick degrades gracefully on short-only chain sets', () => {
    const short: Array<{ steps: Array<unknown> }> = [
      { steps: [1, 2] },
      { steps: [1, 2, 3] },
    ]
    const picked = advanceChainPick(short)
    expect(short).toContain(picked)
  })

  test('advance chain pick throws on an empty chain set (fail loud, not fake)', () => {
    expect(() => advanceChainPick([])).toThrow()
  })

  test('returning-adversary chance doubles the historical 30%', () => {
    expect(ADVANCE_RETURN_CHANCE).toBe(0.6)
  })
})
