// ============================================================
// v69 — lane tier resolution (the Alert Volume fix).
//
// Defect history: the sidebar selector emitted a bare-string
// intensity:set — the GLOBAL form, admin-only since v60 P1.2 — so
// every analyst click was rejected 'forbidden' and silently
// dropped. And even the correct per-session form could not work:
// the engine honored a session tier only when EXACTLY one session
// was connected, while every browser tab minted its own
// sessionStorage id (three tabs = three sessions = dead selector).
//
// v69 rule: the LAST tier write owns the lane. resolveLaneTier() is
// the pure, shared resolution the engine now uses; these tests pin
// every branch of it.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { resolveLaneTier, INTENSITIES, intensityLadder } from '../src/lib/soc/shared/intensity'

describe('v69: resolveLaneTier — last tier write owns the lane', () => {
  test('no session write: global tier drives the lane', () => {
    expect(resolveLaneTier('advance', null, {})).toEqual({ key: 'advance', source: 'global' })
  })

  test('session retune: that session drives the lane (even with OTHER sessions connected)', () => {
    // the exact scenario that was broken: 3 tabs, one clicks a tier
    const tiers = { 'sess-a': undefined, 'sess-b': 'calm', 'sess-c': undefined }
    expect(resolveLaneTier('advance', 'sess-b', tiers)).toEqual({ key: 'calm', source: 'session' })
  })

  test('a LATER write by another session takes the lane (last writer wins)', () => {
    const tiers = { 'sess-a': 'calm', 'sess-b': 'storm' }
    expect(resolveLaneTier('advance', 'sess-b', tiers)).toEqual({ key: 'storm', source: 'session' })
    // ...until the first writer writes again
    expect(resolveLaneTier('advance', 'sess-a', tiers)).toEqual({ key: 'calm', source: 'session' })
  })

  test('driver leaving (id no longer live) reverts to global — never throws', () => {
    expect(resolveLaneTier('advance', 'sess-gone', { 'sess-x': 'calm' })).toEqual({ key: 'advance', source: 'global' })
  })

  test('driver with no tier stored degrades to global', () => {
    expect(resolveLaneTier('busy', 'sess-a', { 'sess-a': undefined })).toEqual({ key: 'busy', source: 'global' })
  })

  test('unknown tier value degrades to the resolved global key, never throws', () => {
    expect(resolveLaneTier('advance', 'sess-a', { 'sess-a': 'not-a-tier' })).toEqual({ key: 'advance', source: 'global' })
  })

  test('invalid global key resolves to the default tier (advance)', () => {
    expect(resolveLaneTier('garbage', null, {})).toEqual({ key: 'advance', source: 'global' })
  })

  test('every ladder tier can drive the lane', () => {
    for (const spec of intensityLadder()) {
      expect(resolveLaneTier('advance', 's', { s: spec.key })).toEqual({ key: spec.key, source: 'session' })
      expect(INTENSITIES[spec.key].key).toBe(spec.key)
    }
  })
})
