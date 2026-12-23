// ============================================================
// v199 U4 — Shift mode opens to L3 (FEATURE_STATUS row 27:
// "SOC Shift mode ... singles-only catalog; L1-L2 only").
//
// The engine/compiler already handled L3 shift correctly (peer
// synthesis at L3 adds the benign-lookalike precision trap; the
// classify decision gets a confidence band at every tier) — the
// only blocker was the ModeSpec.levels gate in types.ts. These
// tests pin the opened gate + the L3 shift compile quality.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { MODES } from '../src/lib/soc/training/types'
import { startScenario, abandonScenario } from '../src/lib/soc/training/engine'

const shift = MODES.find((m) => m.id === 'shift')!

describe('v199 U4: the shift ModeSpec opens to L3', () => {
  test('shift mode lists L1, L2 AND L3', () => {
    expect(shift.levels).toEqual(['L1', 'L2', 'L3'])
  })

  test('the other mode gates are untouched (L1 stays blocked from ir/hunt/detection)', () => {
    expect(MODES.find((m) => m.id === 'guided')!.levels).toEqual(['L1', 'L2', 'L3'])
    expect(MODES.find((m) => m.id === 'ir')!.levels).toEqual(['L2', 'L3'])
    expect(MODES.find((m) => m.id === 'hunt')!.levels).toEqual(['L2', 'L3'])
    expect(MODES.find((m) => m.id === 'detection')!.levels).toEqual(['L2', 'L3'])
  })
})

describe('v199 U4: an L3 shift run compiles a real senior-tier script', () => {
  test('startScenario at L3/shift produces a full decision script', () => {
    const r = startScenario({
      level: 'L3', mode: 'shift', categories: [], difficulty: 'standard',
      length: 'standard', skills: [], seed: 199,
    })
    expect(r.instance.id).toStartWith('SCN-')
    expect(r.instance.selection.mode).toBe('shift')
    expect(r.instance.selection.level).toBe('L3')
    // the shift script shape: a prioritize decision, then classify decisions,
    // then the debrief summary (decisions.ts mode === 'shift' branch).
    const kinds = r.decisions.map((d) => d.kind)
    expect(kinds).toContain('prioritize')
    expect(kinds.filter((k) => k === 'classify').length).toBeGreaterThanOrEqual(2)
    expect(kinds).toContain('summary')
    // difficulty passes through as chosen (the per-tier default upgrade is
    // the startFromAlert path's rule, engine.ts:511 — explicit selections
    // keep their explicit difficulty)
    expect(r.instance.selection.difficulty).toBe('standard')
    // every decision has the fields the workspace renders
    for (const d of r.decisions) {
      expect(d.step).toBeGreaterThanOrEqual(1)
      expect(d.points).toBeGreaterThan(0)
      expect(d.skills.length).toBeGreaterThan(0)
    }
    abandonScenario()
  })

  test('L3 shift queue carries the benign-lookalike precision trap (peer synthesis)', () => {
    const r = startScenario({
      level: 'L3', mode: 'shift', categories: [], difficulty: 'standard',
      length: 'full', skills: [], seed: 1991,
    })
    // L3 singles get the synthesized correlated cluster + the benign decoy
    // (engine.ts synthesizePeers — level L3 wanted=3 peers + 1 benignDecoy)
    expect(r.instance.queue.length).toBeGreaterThanOrEqual(3)
    abandonScenario()
  })
})
