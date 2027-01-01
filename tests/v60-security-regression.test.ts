// ============================================================
// v60 P1.10 — security/behaviour regression tests that go beyond
// unit scope:
//
//   1. the 100k-tick seeded simulation (V6/V8) as a CI test —
//      mix, spacing and severity must stay inside tolerance bands
//      around the MEASURED v60 numbers, so any future parameter
//      edit that silently changes the queue's character fails CI
//      instead of shipping;
//   2. alert-id uniqueness across a large generated sample
//      (refires must mint fresh ids — grading dedupes on them);
//   3. the forbidden-key scan applied to toPublicAlert output for
//      EVERY template in the catalogue (not just a few samples).
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  INTENSITIES, decideNextAlert, pickNoiseTemplate,
  type IntensitySpec, type QueueModelState, type QueueDecision,
} from '../src/lib/soc/shared/intensity'
import { mulberry32, setSeed, clearSeed, makeAlertId, hex } from '../src/lib/soc/shared/ids'
import { ALERT_TEMPLATES, CHAINS, weightedTemplate } from '../src/lib/soc/shared/templates'
import { toPublicAlert, visibilityPolicy } from '../src/lib/soc/shared/ids'

const TICKS = 100_000
const SIM_SEED = 20261113

// severity/ground-truth per template, computed ONCE (static data — gen()
// output for these fields is deterministic)
const truthOf = new Map(ALERT_TEMPLATES.map((t) => [t.key, t.gen().groundTruth]))
const sevOf = new Map(ALERT_TEMPLATES.map((t) => [t.key, t.severity]))

interface SimStats {
  campaigns: number; bursts: number; noise: number; attack: number
  campaignGaps: number[]; burstGaps: number[]
  sev: Record<string, number>; tp: number; nongt: number
  ids: Set<string>
}

function simulate(spec: IntensitySpec, seed: number): SimStats {
  try {
    return simulateSeeded(spec, seed)
  } finally {
    // never leak the seeded content stream into later test files in
    // the same process (cross-file ordering hazard / CI flake surface)
    clearSeed()
  }
}

function simulateSeeded(spec: IntensitySpec, seed: number): SimStats {
  const rng = mulberry32(seed)
  setSeed(seed) // content stream (chain pick / template pick) follows the same seed
  const s: SimStats = {
    campaigns: 0, bursts: 0, noise: 0, attack: 0,
    campaignGaps: [], burstGaps: [], sev: {}, tp: 0, nongt: 0, ids: new Set(),
  }
  let now = 0
  let lastCampaignAt = -1e12
  let lastBurstAt = -1e12
  const [lo, hi] = spec.alertEvery
  for (let i = 0; i < TICKS; i++) {
    now += lo + Math.floor(rng.next() * (hi - lo + 1))
    const st: QueueModelState = { now, hour: 10, weekend: false, lastCampaignAt, lastBurstAt }
    const d: QueueDecision = decideNextAlert(spec, st, rng)
    const countAlert = (groundTruth: string, severity: string, n = 1) => {
      s.sev[severity] = (s.sev[severity] ?? 0) + n
      if (groundTruth === 'True Positive') s.tp += n; else s.nongt += n
    }
    if (d.kind === 'campaign') {
      s.campaigns += 1
      if (lastCampaignAt > 0) s.campaignGaps.push(now - lastCampaignAt)
      lastCampaignAt = now
      const chain = CHAINS[Math.floor(rng.next() * CHAINS.length)]
      for (const step of chain.steps) {
        countAlert(truthOf.get(step.template) ?? 'True Positive', sevOf.get(step.template) ?? 'Medium')
      }
    } else if (d.kind === 'burst') {
      s.bursts += 1
      if (lastBurstAt > 0) s.burstGaps.push(now - lastBurstAt)
      lastBurstAt = now
      for (const k of d.burstFamily!.templateKeys) {
        countAlert(truthOf.get(k) ?? 'False Positive', sevOf.get(k) ?? 'Medium')
      }
    } else if (d.kind === 'noise-single') {
      s.noise += 1
      const t = pickNoiseTemplate(d.prefer, rng)
      countAlert(truthOf.get(t.key) ?? 'False Positive', t.severity, 1 + d.repeats)
    } else {
      s.attack += 1
      const t = weightedTemplate()
      countAlert(truthOf.get(t.key) ?? 'True Positive', t.severity, 1 + d.repeats)
    }
  }
  return s
}

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)

describe('v60 P1.10: the 100k-tick queue simulation stays inside its measured character', () => {
  // bands around the MEASURED numbers (this file's own simulation,
  // seed 20261113, 100k ticks/tier — printed in the phase report).
  // Wide enough for rng noise, tight enough to catch an accidental
  // parameter change. Re-based in v60.1 for the grown catalogue
  // (98 -> 181 templates: the noise additions lowered TP shares —
  // storm TP 48.6% -> 43.1%; spacing unchanged).
  const EXPECT = {
    calm:    { campGap: [440, 560], burstGap: [660, 840], noise: [0.66, 0.74], tp: [0.24, 0.33] },
    normal:  { campGap: [205, 258], burstGap: [260, 330], noise: [0.60, 0.68], tp: [0.28, 0.37] },
    busy:    { campGap: [113, 143], burstGap: [155, 195], noise: [0.52, 0.60], tp: [0.33, 0.42] },
    advance: { campGap: [128, 162], burstGap: [177, 223], noise: [0.48, 0.56], tp: [0.32, 0.41] },
    storm:   { campGap: [99, 126],  burstGap: [124, 157], noise: [0.36, 0.45], tp: [0.38, 0.48] },
  } as const

  for (const spec of Object.values(INTENSITIES)) {
    test(`${spec.key}: spacing, noise share and TP share inside the measured bands (100k ticks)`, () => {
      const s = simulate(spec, SIM_SEED)
      const band = EXPECT[spec.key as keyof typeof EXPECT]
      const campGap = mean(s.campaignGaps) / 1000
      const burstGap = mean(s.burstGaps) / 1000
      const noiseShare = s.noise / Math.max(1, s.noise + s.attack)
      const tpShare = s.tp / Math.max(1, s.tp + s.nongt)
      expect(s.campaigns).toBeGreaterThan(100)         // a real sample, not a fluke
      expect(s.bursts).toBeGreaterThan(50)
      expect(campGap).toBeGreaterThan(band.campGap[0])
      expect(campGap).toBeLessThan(band.campGap[1])
      expect(burstGap).toBeGreaterThan(band.burstGap[0])
      expect(burstGap).toBeLessThan(band.burstGap[1])
      expect(noiseShare).toBeGreaterThan(band.noise[0])
      expect(noiseShare).toBeLessThan(band.noise[1])
      expect(tpShare).toBeGreaterThan(band.tp[0])
      expect(tpShare).toBeLessThan(band.tp[1])
    })
  }

  // v50x Part H: split per-tier — one 100k-tick simulation per test
  // keeps each under bun's 5s per-test budget as the bank grows
  // (701 → 729 pushed the all-tiers-in-one form past the limit; the
  // 1000-template bank will need every bit of this headroom).
  for (const spec of Object.values(INTENSITIES)) {
    test(`${spec.key}: severity stays noise-shaped — Critical a minority, Low+Med the largest block`, () => {
      const s = simulate(spec, SIM_SEED)
      const total = s.tp + s.nongt
      const critical = (s.sev['Critical'] ?? 0) / total
      const lowMed = ((s.sev['Low'] ?? 0) + (s.sev['Medium'] ?? 0)) / total
      expect(critical).toBeLessThan(0.15)   // measured 9.8-13.1%
      // Re-baselined 2027-01-02 (CI verify red on PR #23 / run for
      // PR #16: lowMed 0.4977 vs the old >0.50 floor). Wave 9 added
      // 24 L2 benign/FP templates (bank 1111 -> 1135), several
      // High/Critical-severity, shifting tick-weighted Low+Med down.
      // Measured across 12 seeds on the 1135 bank: calm 55.6-56.1%,
      // normal 53.5-53.9%, busy 52.0-52.6%, advance 52.7-53.2%,
      // storm 50.0-50.5% (tightest) — the old floor sat ON storm's
      // band, so CI failed on the low draw. Floor is now 0.48, two
      // points under the measured minimum. The invariant itself is
      // NOT weakened: Critical stays a minority (<15% above) and
      // Low+Med must still be strictly the largest severity block.
      expect(lowMed).toBeGreaterThan(0.48)
      const high = (s.sev['High'] ?? 0) / total
      expect(lowMed).toBeGreaterThan(high)
      expect(lowMed).toBeGreaterThan(critical)
    })
  }
})

describe('v60 P1.10: alert-id uniqueness across a large sample', () => {
  test('5,000 freshly minted ids never repeat (the refire contract: copies get fresh ids)', () => {
    setSeed(987654321)
    const minted = new Set<string>()
    for (let i = 0; i < 5000; i++) minted.add(`${makeAlertId()}-${hex(3)}`)
    expect(minted.size).toBe(5000)
  })
})

describe('v60 P1.10: the forbidden-key scan covers every template', () => {
  // ALWAYS-hidden grading keys. triageGuide/why/actions and the evidence
  // slices are difficulty-CONTROLLED (kept on training, withheld on the
  // harder policies) — their per-policy behavior is covered in
  // v60-split.test.ts; this scan asserts the hard invariant.
  const FORBIDDEN = ['groundTruth', 'levels', 'templateKey']
  const POLICIES = ['training', 'standard', 'realistic', 'interview'] as const

  test('for EVERY template and EVERY difficulty policy, toPublicAlert output contains no grading key at any depth', () => {
    // collect every key path (objects + arrays, all elements)
    const keysOf = (obj: unknown, prefix: string, out: Set<string>, depth = 0): void => {
      if (obj === null || typeof obj !== 'object' || depth > 8) return
      if (Array.isArray(obj)) { obj.forEach((v) => keysOf(v, `${prefix}[]`, out, depth + 1)); return }
      for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
        out.add(`${prefix}.${k}`)
        keysOf(v, `${prefix}.${k}`, out, depth + 1)
      }
    }
    for (const policyName of POLICIES) {
      const policy = visibilityPolicy(policyName)
      for (const t of ALERT_TEMPLATES) {
        const alert = t.gen(undefined) as Record<string, unknown>
        alert.id = `test-${t.key}`
        const pub = toPublicAlert(alert as never, policy) as unknown
        const keys = new Set<string>()
        keysOf(pub, '$', keys)
        for (const f of FORBIDDEN) {
          const leaked = [...keys].some((k) => k.endsWith(`.${f}`))
          if (leaked) throw new Error(`grading key "${f}" leaked through policy=${policyName}, template=${t.key}`)
        }
      }
    }
  })
})
