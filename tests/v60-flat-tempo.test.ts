// ============================================================
// v60 P1.4 (revised spec) — flat tempo. The business-day rhythm
// is now OPTIONAL and OFF by default: SOC_ACTIVITY_RHYTHM=off|on.
// off (default): activityFactor() returns 1.0, tier intervals
// apply as written, and noise draws from the WHOLE FP/benign
// slice — no night-automation / office-user preference.
// on: the v59 rhythm (kept for later use).
// No COMPANY_TZ in the engine env anymore.
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  activityFactor, resolveRhythm, rhythmOn, withRhythm,
  companyClock, INTENSITIES, decideNextAlert, pickNoiseTemplate,
} from '../src/lib/soc/shared/intensity'
import { mulberry32 } from '../src/lib/soc/shared/ids'
import { ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'

describe('v60 P1.4: SOC_ACTIVITY_RHYTHM — off by default', () => {
  test('resolveRhythm: unset/off/OFF/garbage -> off; on/ON/1 -> on', () => {
    expect(resolveRhythm(undefined)).toBe('off')
    expect(resolveRhythm('')).toBe('off')
    expect(resolveRhythm('off')).toBe('off')
    expect(resolveRhythm('OFF')).toBe('off')
    expect(resolveRhythm('banana')).toBe('off')   // unknown values degrade to the default, never throw
    expect(resolveRhythm('on')).toBe('on')
    expect(resolveRhythm('ON')).toBe('on')
    expect(resolveRhythm('1')).toBe('on')
  })

  test('rhythm OFF: activityFactor is exactly 1.0 at every hour, weekday and weekend', () => {
    for (const hour of [0, 3, 6, 9, 12, 15, 18, 21, 23]) {
      expect(activityFactor(hour, false, 0.8, false)).toBe(1.0)
      expect(activityFactor(hour, true, 0.8, false)).toBe(1.0)
    }
  })

  test('rhythm OFF ignores even the highest bias — Table 3 intervals apply as written', () => {
    expect(activityFactor(10, false, 1.0, false)).toBe(1.0)
    expect(activityFactor(3, false, 1.0, false)).toBe(1.0)
  })

  test('rhythm ON: the v59 curve still works (kept for later use)', () => {
    expect(activityFactor(10, false, 0.8, true)).toBeGreaterThan(1.0)   // office peak
    expect(activityFactor(3, false, 0.8, true)).toBeLessThan(1.0)      // night trough
    expect(activityFactor(10, true, 0.8, true)).toBeLessThan(activityFactor(10, false, 0.8, true)) // weekend damp
  })

  test('rhythm OFF: decideNextAlert noise picks draw from the WHOLE FP/benign slice (no night-automation preference)', () => {
    // night hour + rhythm off -> prefer must be undefined (whole slice)
    const d = decideNextAlert(INTENSITIES.advance, {
      now: 1_000_000, hour: 3, weekend: false, lastCampaignAt: -1e12, lastBurstAt: -1e12,
    }, mulberry32(7), false)
    expect(d.kind === 'noise-single' ? d.prefer : undefined).toBeUndefined()
  })

  test('rhythm ON: night hours still prefer automation noise (v59 behavior kept)', () => {
    let sawNightPrefer: string | undefined
    const rng = mulberry32(11)
    for (let i = 0; i < 200; i++) {
      const d = decideNextAlert(INTENSITIES.calm, {
        now: 1_000_000 + i * 20_000, hour: 3, weekend: false, lastCampaignAt: -1e12, lastBurstAt: -1e12,
      }, rng, true)
      if (d.kind === 'noise-single') { sawNightPrefer = d.prefer; break }
    }
    expect(sawNightPrefer).toBe('automation')
  })

  test('withRhythm: contextual factor is 1.0 when off, the curve when on', () => {
    expect(withRhythm('off', 0.8)(10, false)).toBe(1.0)
    expect(withRhythm('on', 0.8)(10, false)).toBeGreaterThan(1.0)
  })

  test('rhythmOn(): reads process.env.SOC_ACTIVITY_RHYTHM, off by default', () => {
    const saved = process.env.SOC_ACTIVITY_RHYTHM
    delete process.env.SOC_ACTIVITY_RHYTHM
    expect(rhythmOn()).toBe(false)
    process.env.SOC_ACTIVITY_RHYTHM = 'on'
    expect(rhythmOn()).toBe(true)
    process.env.SOC_ACTIVITY_RHYTHM = 'banana'
    expect(rhythmOn()).toBe(false)
    if (saved === undefined) delete process.env.SOC_ACTIVITY_RHYTHM; else process.env.SOC_ACTIVITY_RHYTHM = saved
  })
})

describe('v60 P1.4: companyClock stays exported (rhythm code kept for later)', () => {
  test('local and IANA forms still resolve hours/weekend correctly', () => {
    const local = companyClock(Date.UTC(2026, 0, 13, 23, 30), undefined)
    expect(local.hour).toBeGreaterThanOrEqual(0)
    expect(local.hour).toBeLessThanOrEqual(23)
    const sh = companyClock(Date.UTC(2026, 0, 13, 23, 30), 'Asia/Shanghai')
    expect(sh.hour).toBe(7) // 23:30Z = 07:30 next day in UTC+8
  })
})
