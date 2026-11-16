// ITEM 6b: Realistic-profile TP share + mix (fixed seeds, 100k draws)
import { INTENSITIES, decideNextAlert, pickBurstFamily, pickNoiseTemplate } from '../src/lib/soc/shared/intensity'
import { ALERT_TEMPLATES, CHAINS, weightedTemplate } from '../src/lib/soc/shared/templates'
import { mulberry32 } from '../src/lib/soc/shared/ids'
import { REALISTIC_OVERLAY } from '../src/lib/soc/investigation/expansion'

function sim(specKey: string, seed: number, realistic: boolean, N = 100000) {
  const base = INTENSITIES[specKey]!
  const spec = realistic ? { ...base, ...REALISTIC_OVERLAY } : base
  const rng = mulberry32(seed)
  let now = 0, lastC: number | null = null, lastB: number | null = null
  let noise = 0, atk = 0, tp = 0, tot = 0, camps = 0, bursts = 0
  const [lo, hi] = spec.alertEvery as [number, number]
  for (let i = 0; i < N; i++) {
    now += lo + Math.floor(rng.next() * (hi - lo + 1))
    const d = decideNextAlert(spec as never, { now, hour: 10, weekend: false, lastCampaignAt: lastC ?? -1e12, lastBurstAt: lastB ?? -1e12 }, rng)
    const count = (gt: string, n = 1) => { tot += n; if (gt === 'True Positive') tp += n }
    if (d.kind === 'campaign') {
      lastC = now; camps++
      const c = CHAINS[Math.floor(rng.next() * CHAINS.length)]!
      for (const s of c.steps) count('True Positive')
    } else if (d.kind === 'burst') {
      lastB = now; bursts++
      const f = pickBurstFamily(rng)
      const templates = f.templateKeys.map((k: string) => ALERT_TEMPLATES.find((x) => x.key === k)).filter(Boolean)
      if (!templates.length) continue
      for (let k = 0; k < f.count[0]!; k++) {
        const t = templates[Math.floor(rng.next() * templates.length)]!
        count(t.gen().groundTruth)
      }
    } else if (d.kind === 'noise-single') {
      noise++
      const t = pickNoiseTemplate((d as { prefer?: string }).prefer, rng)
      count(t.gen().groundTruth, 1 + (d as { repeats?: number }).repeats!)
    } else {
      atk++
      const t = weightedTemplate(rng)
      count(t.gen().groundTruth, 1 + (d as { repeats?: number }).repeats!)
    }
  }
  return { tpShare: tp / tot, noiseShareSingles: noise / (noise + atk), camps, bursts, singles: noise + atk, tot }
}

console.log('tier      | REALISTIC TP | noise(singles) | campaigns | bursts | singles | total alerts')
for (const tier of ['calm', 'normal', 'busy', 'advance', 'storm']) {
  const r = sim(tier, 20261113, true)
  console.log(
    tier.padEnd(8) + ' | ' +
    (r.tpShare * 100).toFixed(1).padStart(6) + '%      | ' +
    (r.noiseShareSingles * 100).toFixed(1).padStart(6) + '%        | ' +
    String(r.camps).padStart(4) + '     | ' +
    String(r.bursts).padStart(4) + '  | ' +
    String(r.singles).padStart(6) + ' | ' + r.tot,
  )
}
console.log('')
console.log('cross-seed stability (realistic advance):')
for (const s of [111, 222, 333]) {
  const r = sim('advance', s, true, 50000)
  console.log('  seed', s, '-> TP', (r.tpShare * 100).toFixed(1) + '%', 'noise', (r.noiseShareSingles * 100).toFixed(1) + '%')
}
