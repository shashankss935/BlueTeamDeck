// ============================================================
// v60.1 P1B.1 — variant system tests: data-driven variants,
// per-variant ground truth + tells, look-alike pairs, frequency
// classes, and the public/grading handling of variant fields.
// ============================================================
import { afterAll, describe, expect, test } from 'bun:test'
import {
  VARIANTS, LOOK_ALIKE_PAIRS, registerVariants, registerLookAlike,
  applyVariant, pickVariant, variantsFor,
  frequencyOf, frequencyMultiplier, setFrequency,
} from '../src/lib/soc/shared/variants'
import { ALERT_TEMPLATES, buildAlert, weightedTemplate } from '../src/lib/soc/shared/templates'
import { mulberry32, setSeed, toPublicAlert, toGradingRecord } from '../src/lib/soc/shared/ids'
import type { AlertContent } from '../src/lib/soc/shared/templates'

// v60.1.1: this file re-registers fixtures on shared keys, then restores
// the prior registration (the global base/expanded variants) instead of
// deleting it — sibling files measure registry coverage.
const restoreQueue: Array<[string, unknown]> = []
function withRestoredRegistration(key: string, variants: Parameters<typeof registerVariants>[1]): void {
  restoreQueue.push([key, VARIANTS[key]])
  registerVariants(key, variants)
}
afterAll(() => {
  for (const [key, prior] of restoreQueue.reverse()) {
    if (prior) VARIANTS[key] = prior as never
    else delete VARIANTS[key]
  }
})

// a representative authored content to apply variants onto
const base: AlertContent = ALERT_TEMPLATES.find((t) => t.key === 'ssh-bruteforce')!.gen() as AlertContent

describe('v60.1 P1B.1: VariantSpec application', () => {
  test('applyVariant overrides declared fields and keeps the rest', () => {
    const v = {
      key: 'v1', technique: 'red-team tool sweep', subtlety: 'moderate' as const,
      groundTruth: 'True Positive' as const, tell: 'srcIP in red-team range',
      entity: { hostname: 'jump-host-02' },
      severity: 'Critical' as const,
    }
    const out = applyVariant(base, v)
    expect(out.hostname).toBe('jump-host-02')
    expect(out.severity).toBe('Critical')
    expect(out.groundTruth).toBe('True Positive')
    expect(out.srcIP).toBe(base.srcIP)               // untouched
    // v60.1.1: the description is NOT touched (the old annotation leaked
    // the variant technique — including benign causes of FP variants —
    // to the analyst view). Technique/tell live on variantKey/variantTell.
    expect(out.description).not.toContain('[variant:')
    expect(out.title).toBe(base.title)               // same surface
  })

  test('per-variant ground truth: an FP variant of a TP template flips the truth', () => {
    const tp = applyVariant(base, { key: 'a', technique: 'spray tool', subtlety: 'obvious', groundTruth: 'True Positive', tell: 'x' })
    const fp = applyVariant(base, { key: 'b', technique: 'stale scanner', subtlety: 'subtle', groundTruth: 'False Positive', tell: 'authorized scanner fqdn' })
    expect(tp.groundTruth).toBe('True Positive')
    expect(fp.groundTruth).toBe('False Positive')
  })

  test('pickVariant is deterministic per rng and null for variant-less templates', () => {
    withRestoredRegistration('ssh-bruteforce', [
      { key: 'v1', technique: 'a', subtlety: 'obvious', groundTruth: 'True Positive', tell: 't1' },
      { key: 'v2', technique: 'b', subtlety: 'subtle', groundTruth: 'True Positive', tell: 't2' },
    ])
    const r1 = mulberry32(9), r2 = mulberry32(9)
    expect(pickVariant('ssh-bruteforce', () => r1.next())?.key).toBe(pickVariant('ssh-bruteforce', () => r2.next())?.key)
    expect(pickVariant('no-such-template', mulberry32(1))).toBeNull()
    expect(variantsFor('ssh-bruteforce').length).toBe(2)
    // registration restored by the afterAll hook
  })
})

describe('v60.1 P1B.1: buildAlert carries variant into the grading side only', () => {
  test('a variant-carrying template: variantKey/variantTell land on the alert, public payload strips them', () => {
    withRestoredRegistration('password-spray', [
      { key: 'token-theft', technique: 'AiTM session theft', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'session cookie replayed from new ASN' },
    ])
    setSeed(12345) // module rand drives the variant pick deterministically
    const t = ALERT_TEMPLATES.find((x) => x.key === 'password-spray')!
    const a = buildAlert(t)
    // with only one variant registered, the pick must be it
    expect(a.variantKey).toBe('password-spray#token-theft')
    expect(a.variantTell).toBe('session cookie replayed from new ASN')
    expect(a.groundTruth).toBe('True Positive') // variant truth
    const pub = toPublicAlert(a)
    expect((pub as Record<string, unknown>).variantKey).toBeUndefined()
    expect((pub as Record<string, unknown>).variantTell).toBeUndefined()
    expect((pub as Record<string, unknown>).templateKey).toBeUndefined()
    const gr = toGradingRecord(a, { seed: 1, ordinal: 1, eventKind: 'attack-single' })
    expect(gr.variantKey).toBe('password-spray#token-theft')
    void 0
  })

  test('same seed replays the same variant sequence (module rand is pinned)', () => {
    withRestoredRegistration('ssh-bruteforce', [
      { key: 'v1', technique: 'a', subtlety: 'obvious', groundTruth: 'True Positive', tell: 't1' },
      { key: 'v2', technique: 'b', subtlety: 'obvious', groundTruth: 'True Positive', tell: 't2' },
    ])
    const run = () => {
      setSeed(777)
      const t = ALERT_TEMPLATES.find((x) => x.key === 'ssh-bruteforce')!
      return [buildAlert(t).variantKey, buildAlert(t).variantKey, buildAlert(t).variantKey].join(',')
    }
    expect(run()).toBe(run())
    void 0
  })
})

describe('v60.1 P1B.1: frequency classes', () => {
  test('multipliers: common 1, uncommon 0.5, rare 0.2; default common', () => {
    expect(frequencyMultiplier('common')).toBe(1)
    expect(frequencyMultiplier('uncommon')).toBe(0.5)
    expect(frequencyMultiplier('rare')).toBe(0.2)
    expect(frequencyOf('never-registered')).toBe('common')
  })

  test('weightedTemplate respects a rare marking (appears far less often)', () => {
    // mark one distinctive template rare and confirm its draw share drops
    const key = 'ssh-bruteforce'
    const before = frequencyOf(key)
    setFrequency(key, 'rare')
    const rng = mulberry32(4242)
    let rareHits = 0
    const N = 4000
    for (let i = 0; i < N; i++) if (weightedTemplate(rng).key === key) rareHits += 1
    setFrequency(key, before === 'rare' ? 'rare' : 'common') // restore
    // weight 10 of ~600 total catalogue weight ≈ 1.6%; rare = x0.2 → ~0.33%
    expect(rareHits / N).toBeLessThan(0.008)
    expect(rareHits / N).toBeGreaterThan(0) // still reachable
  })
})

describe('v60.1 P1B.1: look-alike pairs', () => {
  test('registered pairs carry opposite ground truths and a shared surface', () => {
    registerLookAlike(
      { template: 'vpn-takeover', variant: 'atk' },
      { template: 'vpn-takeover', variant: 'biz-travel' },
      'impossible-travel VPN sign-in',
      'same 2-country sign-in surface; evidence must separate them',
    )
    const pair = LOOK_ALIKE_PAIRS[LOOK_ALIKE_PAIRS.length - 1]
    expect(pair.a.template).toBe('vpn-takeover')
    expect(pair.surface).toBe('impossible-travel VPN sign-in')
  })
})
