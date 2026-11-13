// V6 + V8 (v59 "before" measurement) — seeded simulation of the exact v59
// decision path with the activity factor forced to 1.0 (flat tempo, as the
// reference specifies) over 100k ticks per tier:
//   V6: inter-campaign and inter-burst spacing (mean/median/p90)
//   V8: severity distribution and true-positive share per tier
// Seeds Math.random with mulberry32 — measurement only (v59 decideNextAlert
// reads Math.random directly; V4).
// Usage: bun scripts/v60-spacing-sim-v59.ts [ticksPerTier]
import { INTENSITIES, decideNextAlert, pickBurstFamily, pickNoiseTemplate, type IntensitySpec, type QueueModelState, type QueueDecision } from '../src/lib/soc/shared/intensity'
import { ALERT_TEMPLATES, CHAINS, weightedTemplate } from '../src/lib/soc/shared/templates'

function mulberry32(a: number): () => number {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TICKS = Number(process.argv[2] ?? 100_000)
const realRandom = Math.random

interface Stats {
  campaigns: number; bursts: number; noise: number; attack: number
  campBlocked: number; burstBlocked: number; burstBlockedByCampaign: number
  campaignGaps: number[]; burstGaps: number[]
  sev: Record<string, number>; tp: number; nongt: number; refireCopies: number
}

// severity/ground-truth per template, computed ONCE (templates are static;
// gen() output for these fields is deterministic) — keeps 100k ticks fast
const truthOf = new Map(ALERT_TEMPLATES.map((t) => [t.key, t.gen().groundTruth]))
const NOISE_POOL = ALERT_TEMPLATES.filter((t) => {
  const g = truthOf.get(t.key)
  return g === 'False Positive' || g === 'Benign True Positive'
})

function simulate(spec: IntensitySpec, seed: number): Stats {
  Math.random = mulberry32(seed)
  const s: Stats = {
    campaigns: 0, bursts: 0, noise: 0, attack: 0,
    campBlocked: 0, burstBlocked: 0, burstBlockedByCampaign: 0,
    campaignGaps: [], burstGaps: [],
    sev: {}, tp: 0, nongt: 0, refireCopies: 0,
  }
  let now = 0
  let lastCampaignAt = -1e12
  let lastBurstAt = -1e12
  const [lo, hi] = spec.alertEvery
  for (let i = 0; i < TICKS; i++) {
    now += lo + Math.floor(Math.random() * (hi - lo + 1))   // flat tempo: factor 1.0
    const st: QueueModelState = { now, hour: 10, weekend: false, lastCampaignAt, lastBurstAt }
    const d: QueueDecision = decideNextAlert(spec, st)
    const count = (groundTruth: string, severity: string, n = 1) => {
      s.sev[severity] = (s.sev[severity] ?? 0) + n
      if (groundTruth === 'True Positive') s.tp += n; else s.nongt += n
    }
    if (d.kind === 'campaign') {
      s.campaigns += 1
      if (lastCampaignAt > 0) s.campaignGaps.push(now - lastCampaignAt)
      lastCampaignAt = now
      const chain = CHAINS[Math.floor(Math.random() * CHAINS.length)]
      for (const step of chain.steps) count(truthOf.get(step.template) ?? 'True Positive', ALERT_TEMPLATES.find((x) => x.key === step.template)?.severity ?? 'Medium')
    } else if (d.kind === 'burst') {
      s.bursts += 1
      if (lastBurstAt > 0) s.burstGaps.push(now - lastBurstAt)
      lastBurstAt = now
      const fam = pickBurstFamily()
      for (let k = 0; k < fam.count[0]; k++) {
        const t = fam.templateKeys[Math.floor(Math.random() * fam.templateKeys.length)]
        count(truthOf.get(t) ?? 'False Positive', ALERT_TEMPLATES.find((x) => x.key === t)?.severity ?? 'Medium')
      }
    } else if (d.kind === 'noise-single') {
      s.noise += 1
      const t = pickNoiseTemplate(d.prefer)
      count(truthOf.get(t.key) ?? 'False Positive', t.severity, 1 + d.repeats)
      s.refireCopies += d.repeats
    } else {
      s.attack += 1
      const t = weightedTemplate()
      count(truthOf.get(t.key) ?? 'True Positive', t.severity, 1 + d.repeats)
      s.refireCopies += d.repeats
    }
  }
  return s
}

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
const median = (a: number[]) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[b.length >> 1] }
const pct = (a: number[], p: number) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[Math.floor((a.length - 1) * p)] }

console.log(`== V6/V8 v59 before-measurement: ${TICKS} ticks/tier, seeded (20261113), flat tempo (factor 1.0) ==`)
for (const spec of Object.values(INTENSITIES)) {
  const s = simulate(spec, 20261113)
  const totalAlerts = s.tp + s.nongt
  console.log(`\n[${spec.key}] meanTick=${((spec.alertEvery[0] + spec.alertEvery[1]) / 2 / 1000).toFixed(1)}s`)
  console.log(`  campaign starts: ${s.campaigns}  meanGap=${(mean(s.campaignGaps) / 1000).toFixed(1)}s  median=${(median(s.campaignGaps) / 1000).toFixed(1)}s  p90=${(pct(s.campaignGaps, 0.9) / 1000).toFixed(1)}s`)
  console.log(`  burst starts:    ${s.bursts}  meanGap=${(mean(s.burstGaps) / 1000).toFixed(1)}s  median=${(median(s.burstGaps) / 1000).toFixed(1)}s  p90=${(pct(s.burstGaps, 0.9) / 1000).toFixed(1)}s`)
  const singles = s.noise + s.attack
  console.log(`  singles: noise=${(s.noise / Math.max(1, singles) * 100).toFixed(1)}% of singles  refireCopies/single=${(s.refireCopies / Math.max(1, singles)).toFixed(2)}`)
  console.log(`  true-positive share of all generated alerts: ${(s.tp / Math.max(1, totalAlerts) * 100).toFixed(1)}%`)
  console.log(`  severity: ${Object.entries(s.sev).sort().map(([k, v]) => `${k}=${(v / totalAlerts * 100).toFixed(1)}%`).join('  ')}`)
}
Math.random = realRandom
