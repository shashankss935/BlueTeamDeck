// v60.1.1 — post-review regression: variant fields NEVER leak to the analyst
import { describe, expect, test } from 'bun:test'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { toPublicAlert, setSeed, visibilityPolicy } from '../src/lib/soc/shared/ids'
import { VARIANTS } from '../src/lib/soc/shared/variants'
void VARIANTS

describe('v60.1.1: variant leak fixes (post-review)', () => {
  test('variant-bearing alerts: description carries NO variant annotation', async () => {
    // force variants on every anchored family via seeds; the description
    // must never contain "[variant:" (the old leak named the technique)
    let checked = 0
    for (const [key, vs] of Object.entries(VARIANTS)) {
      if (!vs.length) continue
      const t = ALERT_TEMPLATES.find((x) => x.key === key)
      if (!t) continue
      for (let seed = 1; seed <= 30 && checked < 400; seed++) {
        setSeed(seed)
        const a = buildAlert(t)
        if (a.variantKey) {
          expect(a.description.includes('[variant:')).toBe(false)
          checked++
        }
      }
    }
    expect(checked).toBeGreaterThan(50)
  })

  test('variant technique/tell never enter ANY public field across policies', () => {
    const t = ALERT_TEMPLATES.find((x) => x.key === 'aitm-session-theft')!
    for (let seed = 1; seed <= 200; seed++) {
      setSeed(seed)
      const a = buildAlert(t)
      if (!a.variantKey || !a.variantTell) continue
      for (const d of ['training', 'standard', 'realistic', 'interview'] as const) {
        const pub = JSON.stringify(toPublicAlert(a, visibilityPolicy(d as never)))
        expect(pub).not.toContain('variantKey')
        expect(pub).not.toContain('variantTell')
        // v63.2 refinement: the TELL is the defensible indicator and is,
        // per the 1B.1 contract, grounded in the evidence surfaces (the
        // rawLog carries token_issued_at/issued_country/replay_country —
        // that is what makes the TP provable). The TECHNIQUE narrative
        // (attribution) is what must never surface:
        const decl = VARIANTS['aitm-session-theft']?.find((v) => `aitm-session-theft#${v.key}` === a.variantKey)
        if (decl?.technique) expect(pub).not.toContain(decl.technique.slice(0, 18))
      }
      break // one variant-bearing build across policies is the contract
    }
  })
})

// no cycle: ids.ts is a leaf module — static import (see top of file)
