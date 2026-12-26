// v50x Part G — P1.10 re-measurement: per-tier Low+Med and Critical
// shares after the legacy severity normalization (raw evidence for
// re-basing the queue-shape band; same simulation + seed as the
// P1.10 test: 100k ticks/tier, SIM_SEED 20261113).
import {
  INTENSITIES, decideNextAlert, pickNoiseTemplate,
  type IntensitySpec, type QueueModelState, type QueueDecision,
} from '../src/lib/soc/shared/intensity'
import { mulberry32, setSeed } from '../src/lib/soc/shared/ids'
import { ALERT_TEMPLATES, CHAINS, weightedTemplate } from '../src/lib/soc/shared/templates'
// self-booting: assembly + severity normalization run on import (this
// measures the POST-pass queue shape; raw pre/post evidence lives in
// the Part G commit message)
import '../src/lib/soc/shared/severity-normalize'

const TICKS = 100_000
const SIM_SEED = 20261113

const truthOf = new Map(ALERT_TEMPLATES.map((t) => [t.key, String(t.gen(undefined).groundTruth)]))
const sevOf = new Map(ALERT_TEMPLATES.map((t) => [t.key, t.severity]))

function simulate(spec: IntensitySpec, seed: number) {
  const rng = mulberry32(seed)
  setSeed(seed)
  const s = { sev: {} as Record<string, number>, tp: 0, nongt: 0 }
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
      lastCampaignAt = now
      const chain = CHAINS[Math.floor(rng.next() * CHAINS.length)]!
      for (const step of chain.steps) {
        countAlert(truthOf.get(step.template) ?? 'True Positive', sevOf.get(step.template) ?? 'Medium')
      }
    } else if (d.kind === 'burst') {
      lastBurstAt = now
      for (const k of d.burstFamily!.templateKeys) {
        countAlert(truthOf.get(k) ?? 'False Positive', sevOf.get(k) ?? 'Medium')
      }
    } else if (d.kind === 'noise-single') {
      const t = pickNoiseTemplate(d.prefer, rng)
      countAlert(truthOf.get(t.key) ?? 'False Positive', sevOf.get(t.key) ?? 'Medium', 1 + d.repeats)
    } else {
      const t = weightedTemplate()
      countAlert(truthOf.get(t.key) ?? 'True Positive', sevOf.get(t.key) ?? 'Medium', 1 + d.repeats)
    }
  }
  return s
}

console.log('tier      total   Low+Med%  Critical%')
for (const spec of Object.values(INTENSITIES)) {
  const s = simulate(spec, SIM_SEED)
  const total = s.tp + s.nongt
  const lowMed = ((s.sev['Low'] ?? 0) + (s.sev['Medium'] ?? 0)) / total
  const critical = (s.sev['Critical'] ?? 0) / total
  console.log(`${spec.key.padEnd(9)} ${String(total).padStart(6)}  ${(lowMed * 100).toFixed(2)}%    ${(critical * 100).toFixed(2)}%`)
}
