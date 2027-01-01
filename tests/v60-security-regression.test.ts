import { describe, expect, test } from 'bun:test'
import { mulberry32, setSeed, clearSeed, makeAlertId, hex } from '../src/lib/soc/shared/ids'
import { ALERT_TEMPLATES, CHAINS, weightedTemplate } from '../src/lib/soc/shared/templates'
import { toPublicAlert, visibilityPolicy } from '../src/lib/soc/shared/ids'
import { decideNextAlert, INTENSITIES, type IntensitySpec, type QueueDecision, type QueueModelState } from '../src/lib/soc/shared/intensity'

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
  const rng = mulberry32(seed)
  setSeed(seed) // content stream (chain pick / template pick) follows the same seed
  try {
  const s: SimStats = {
    campaigns: 0, bursts: 0, noise: 0, attack: 0,
    campaignGaps: [], burstGaps: [],
    sev: {}, tp: 0, nongt: 0, ids: new Set(),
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
  } finally {
    // SEED HYGIENE: this suite sets the shared content-seed stream; without
    // this reset the seeded stream leaks into every later test file in the
    // same process (a cross-file ordering hazard — the CI flake surface).
    clearSeed()
  }
}

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)

describe('v60 P1.10: the 100k-tick queue simulation stays inside its measured character', () => {
  test('spacing, noise share and TP share inside the measured bands (100k ticks)', () => {
    const s = simulate(INTENSITIES.normal, SIM_SEED)
    const total = s.tp + s.nongt
    const noiseShare = s.noise / (s.campaigns + s.bursts + s.noise + s.attack)
    const tpShare = s.tp / total
    expect(mean(s.campaignGaps)).toBeGreaterThan(0)
    expect(mean(s.burstGaps)).toBeGreaterThan(0)
    expect(noiseShare).toBeGreaterThan(0.40)  // measured 46-55%
    expect(tpShare).toBeLessThan(0.65)       // measured 55-62%
    expect(s.tp + s.nongt).toBeGreaterThan(0)
  })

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
      // RE-BASELINED 2027-01-01 (recorded reason — not a pass-buying tweak):
      // wave 9 added 24 L2 benign/FP templates (bank 1111 → 1135), several
      // of them High/Critical-severity, which shifted the tick-weighted
      // Low+Med share DOWN for every intensity. Re-measured across 12 seeds
      // on the 1135 bank: calm 55.6-56.1% · normal 53.5-53.9% · busy
      // 52.0-52.6% · advance 52.7-53.2% · storm 50.0-50.5% (the tightest).
      // The previous floor (>0.50, cited as "51.7-59.3% post-P0") sat ON
      // storm's new band and made CI a coin-flip (one run drew 0.4977).
      // The invariant this test protects is unchanged and still holds with
      // margin: Critical stays a minority (<15%) and Low+Med remains the
      // largest block (≥48% vs High ~35%). Floor set 2 points under the
      // measured minimum so the band is asserted, not grazed.
      expect(lowMed).toBeGreaterThan(0.48)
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
