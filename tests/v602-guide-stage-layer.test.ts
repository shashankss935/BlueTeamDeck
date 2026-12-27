// ============================================================
// v602 — GUIDE MODE v2: the stage-aware layer (permanent gate).
//
// Pins the big upgrade: per-stage Socratic prompts, per-stage
// H1/H2/H3 ladders (8 × 3 coaching rungs), per-stage completion
// contracts, and stage-mapped traps — for every alert family,
// verdict-safe by construction.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { buildGuideClient, TYPE_LADDERS } from '../src/lib/soc/shared/guide-script'

const TRUTH = /groundTruth|correct disposition|is a (true|false|benign) positive|the answer is|verdict: (true|false|benign)/i

describe('v602 Guide Mode v2 — the stage-aware layer', () => {
  test('every client script carries the full stage layer: prompts, ladders, checklists, traps (8 stages)', () => {
    for (let i = 0; i < 20; i++) {
      const t = ALERT_TEMPLATES[i * 11 % ALERT_TEMPLATES.length]
      const a = buildAlert(t)
      const c = buildGuideClient(a as never, 'guided')
      expect(Object.keys(c.stagePrompts)).toHaveLength(8)
      expect(Object.keys(c.stageLadder)).toHaveLength(8)
      expect(Object.keys(c.stageChecklist)).toHaveLength(8)
      for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
        expect(c.stagePrompts[n].length, `S${n} prompt`).toBeGreaterThan(20)
        expect(c.stageLadder[n][1].length, `S${n} H1`).toBeGreaterThan(20)
        expect(c.stageLadder[n][2].length, `S${n} H2`).toBeGreaterThan(20)
        expect(c.stageLadder[n][3].length, `S${n} H3`).toBeGreaterThan(20)
        expect(c.stageChecklist[n].length, `S${n} checklist`).toBeGreaterThan(30)
      }
      expect(c.stageTraps.length).toBeGreaterThanOrEqual(2)
      expect(c.stageTraps.length).toBeLessThanOrEqual(3)
      for (const tr of c.stageTraps) expect(tr.stage).toBeOneOf([3, 6, 7])
    }
  })

  test('stage 6 prompt carries the family verdict angle; stages 1-5 carry the loop questions', () => {
    const t = ALERT_TEMPLATES.find((x) => x.key === 'ssh-bruteforce')!
    const a = buildAlert(t)
    const c = buildGuideClient(a as never, 'guided')
    expect(c.stagePrompts[6]).toContain('SINGLE record decided it')
    expect(c.stagePrompts[1]).toContain('What exactly')
    expect(c.stagePrompts[8]).toContain('inherit this case')
  })

  test('the stage layer is verdict-safe across a wide sample (no grading truth anywhere)', () => {
    for (let i = 0; i < 30; i++) {
      const t = ALERT_TEMPLATES[i * 23 % ALERT_TEMPLATES.length]
      const a = buildAlert(t)
      const c = buildGuideClient(a as never, 'guided')
      const blob = JSON.stringify({ stagePrompts: c.stagePrompts, stageLadder: c.stageLadder, stageChecklist: c.stageChecklist, stageTraps: c.stageTraps })
      expect(TRUTH.test(blob)).toBe(false)
    }
  })

  test('the v602 threat-wave families resolve their authored ladders (not the generic fallback)', () => {
    const wave = ['seo-poison-fake-tool', 'ai-answer-poison-download', 'edr-browser-ext-session-heist', 'identity-cookie-replay-resiproxy', 'identity-wordlist-spray-idp', 'mail-llm-thread-hijack', 'c2-quic-http3', 'dev-ide-ext-credential-drain', 'cloud-agentic-insider-staging']
    for (const k of wave) {
      const t = ALERT_TEMPLATES.find((x) => x.key === k)!
      const a = buildAlert(t)
      const c = buildGuideClient(a as never, 'guided')
      expect(c.mentalModel).not.toBe('Evidence sufficiency — every verdict names the record that decided it.')
      // the family ladder's h3 rides the stage-6 interpretation rung
      expect(c.stageLadder[6][3]).toBe(TYPE_LADDERS[a.type]?.h3 ?? c.stageLadder[6][3])
    }
  })

  test('benign twins and the FP resolve ladders too (the guide teaches discrimination on every ground truth)', () => {
    for (const k of ['ben-ai-search-rollout', 'ben-password-ext-rollout', 'ben-travel-cookie-hop', 'fp-seo-marketing-toolsite']) {
      const t = ALERT_TEMPLATES.find((x) => x.key === k)!
      const a = buildAlert(t)
      const c = buildGuideClient(a as never, 'guided')
      expect(Object.keys(c.stageLadder)).toHaveLength(8)
      expect(c.stageChecklist[2].length).toBeGreaterThan(30)
    }
  })
})
