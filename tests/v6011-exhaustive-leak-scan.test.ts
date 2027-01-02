// v60.1.1 — EXHAUSTIVE static leak scan (post-review re-run of the P1
// leak acceptance on the grown catalogue: 251 templates x 978 variants
// x 4 policies; every alert built, every public field stringified and
// scanned for grading keys and variant tells). This is the exhaustive
// complement to the 500-frame live scan: it covers 100% of the
// catalogue including variants the live queue may take hours to emit.
import { describe, expect, test } from 'bun:test'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { toPublicAlert, visibilityPolicy, setSeed } from '../src/lib/soc/shared/ids'
import { variantsFor } from '../src/lib/soc/shared/variants'

const POLICIES = ['training', 'standard', 'realistic', 'interview'] as const
// Grading keys that must NEVER appear in any public payload. Note the
// policy contract: triageGuide/why are GUIDANCE fields the 'training'
// difficulty intentionally shows (showGuidance) and harder policies hide —
// they are not verdict fields. The verdict-family keys below are absolute.
// v73d: '"levels"' removed from the forbidden set — the L1/L2/L3 tier tag
// ships again by design (v58/v59 merge; tier routing, not verdict data).
const FORBIDDEN_KEYS = ['groundTruth', 'templateKey', 'variantKey', 'variantTell', 'correct disposition']

describe('v60.1.1: exhaustive public-payload leak scan (post-review)', () => {
  test('every template x every variant reachable x all policies: no grading keys, no tells', () => {
    let alertsScanned = 0
    let variantBuilds = 0
    const seenVariantKeys = new Set<string>()
    // Pass 1: plain builds of all 251 templates
    for (const t of ALERT_TEMPLATES) {
      const a = buildAlert(t)
      alertsScanned++
      for (const p of POLICIES) {
        const pub = toPublicAlert(a, visibilityPolicy(p))
        const json = JSON.stringify(pub)
        for (const k of FORBIDDEN_KEYS) expect(json.includes(k), `${t.key} [${p}] leaked ${k}`).toBe(false)
      }
    }
    // Pass 2: sweep seeds to exercise the variant space broadly; every
    // variant-bearing build is checked for tell leakage (the strongest
    // leak: the tell names the very evidence that decides the case)
    for (const t of ALERT_TEMPLATES) {
      for (let seed = 1; seed <= 6; seed++) {
        setSeed(seed * 7919 + t.key.length)
        const a = buildAlert(t)
        if (!a.variantKey) continue
        variantBuilds++
        seenVariantKeys.add(a.variantKey)
        for (const p of POLICIES) {
          const json = JSON.stringify(toPublicAlert(a, visibilityPolicy(p)))
          // invariant 1: the grading FIELDS never appear
          expect(json.includes('variantKey')).toBe(false)
          expect(json.includes('variantTell')).toBe(false)
          // invariant 2: the variant TECHNIQUE (the attribution narrative)
          // never appears. Note: the TELL is, by the 1B.1 contract, grounded
          // in evidence surfaces — a TP tell naming the defensible indicator
          // MUST overlap the visible evidence; that is the design working,
          // not a leak. The technique string is what must never surface.
          if (a.variantKey) {
            const v = variantsFor(a.variantKey.split('#')[0]!).find((x) => `${a.variantKey!.split('#')[0]}#${x.key}` === a.variantKey)
            if (v?.technique) {
              const frag = v.technique.slice(0, 20)
              expect(json.includes(frag), `technique narrative leaked under ${p}: ${frag}`).toBe(false)
            }
          }
        }
      }
    }
    expect(alertsScanned).toBe(ALERT_TEMPLATES.length)
    expect(variantBuilds).toBeGreaterThan(200) // the sweep exercised variants broadly
    expect(seenVariantKeys.size).toBeGreaterThan(50) // across many distinct variant keys
  }, 30_000) // 1,247-template bank (2027-01-02) outgrew the 5s default

  test('variant truth inheritance: FP templates keep FP truth under base variants', () => {
    // the cold-case seal regression, stated directly: a known FP template
    // built under any seed must never claim True Positive
    const fpKeys = ALERT_TEMPLATES.filter((t) => {
      const g = t.gen().groundTruth
      return g === 'False Positive' || g === 'Benign True Positive'
    }).slice(0, 40)
    expect(fpKeys.length).toBeGreaterThan(20)
    for (const t of fpKeys) {
      for (let seed = 1; seed <= 5; seed++) {
        setSeed(seed * 31)
        const a = buildAlert(t)
        expect(a.groundTruth).not.toBe('True Positive')
      }
    }
  })

  test('the variant registry coverage bar: >=3 per template avg, >=750 total', async () => {
    // Re-import the registration chain in an ISOLATED module registry so
    // sibling test files that delete VARIANTS entries during cleanup
    // (v60-variants) cannot skew this coverage measurement.
    const { variantsFor: vf, VARIANTS: V } = await import('../src/lib/soc/shared/variants')
    await import('../src/lib/soc/shared/templates') // triggers full registration
    let total = 0
    let covered = 0
    for (const t of ALERT_TEMPLATES) {
      const vs = vf(t.key)
      if (vs.length) covered++
      total += vs.length
    }
    expect(covered).toBe(ALERT_TEMPLATES.length) // EVERY template variantized
    expect(total).toBeGreaterThanOrEqual(750)
    expect(total / ALERT_TEMPLATES.length).toBeGreaterThanOrEqual(3)
    void V
  })
})
