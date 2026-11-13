// V6 + V8 — seeded simulation of the EXACT v59 decision path.
//   V6: inter-campaign and inter-burst spacing per tier over 100k ticks
//   V8: severity distribution and true-positive share per tier
// Uses a seeded mulberry32 in place of Math.random (measurement only —
// production rng injection is P1.3). Clock: rr(alertEvery) between ticks,
// activity factor 1.0 (spacing in engine-ms; cooldowns are wall-clock ms).
// Usage: bun scripts/v60-spacing-sim.ts [ticksPerTier]
import { INTENSITIES, decideNextAlert, type IntensitySpec, type QueueModelState, type QueueDecision } from '../src/lib/soc/shared/intensity'
import { ALERT_TEMPLATES, CHAINS, weightedTemplate } from '../src/lib/soc/shared/templates'

// deterministic PRNG plugged into Math.random for the simulation window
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
  campaigns: number
  bursts: number
  noise: number
  attack: number
  campBlocked: number
  burstBlockedByCampaign: number
  campaignGaps: number[]
  burstGaps: number[]
  sev: Record<string, number>
  tp: number
  nongt: number
  refireCopies: number
}

// severity/ground-truth per template, computed ONCE (templates are static;
// gen() output for these fields is deterministic) — keeps 100k ticks fast
const truthOf = new Map(ALERT_TEMPLATES.map((t) => [t.key, t.gen().groundTruth]))
const NOISE_POOL = ALERT_TEMPLATES.filter((t) => {
  const g = truthOf.get(t.key)
  return g === 'False Positive' || g === 'Benign True Positive'
})
const AUTO_KEYS = new Set(['batch-logins', 'backup-exfil-lookalike', 'scheduled-egress-lookalike', 'patch-wave-fleet', 'legacy-scanner-bug'])
const USER_KEYS = new Set(['marketing-blast', 'new-hire-anomaly', 'vpn-geo-change', 'saas-oauth-approved', 'devtools-api-testing', 'usb-charge-mount', 'onboarding-lockout', 'crm-quarter-export', 'mail-autoresponder-links', 'vpn-mfa-flaky', 'pentest'])
// replica of pickNoiseTemplate's selection (weighted within preferred pool,
// fall back to full noise pool) — avoids re-running 98 gen() calls per pick
function replicateNoisePick(prefer?: 'automation' | 'user'): { key: string; severity: string } {
  const keys = prefer === 'automation' ? AUTO_KEYS : prefer === 'user' ? USER_KEYS : null
  const pool = keys ? NOISE_POOL.filter((t) => keys.has(t.key)) : NOISE_POOL
  const chosen = pool.length ? pool : NOISE_POOL
  const total = chosen.reduce((s, t) => s + t.weight, 0)
  let roll = Math.random() * total
  for (const t of chosen) { roll -= t.weight; if (roll <= 0) return { key: t.key, severity: t.severity } }
  const fb = chosen[0]
  return { key: fb.key, severity: fb.severity }
}

function simulate(spec: IntensitySpec, seed: number): Stats {
  Math.random = mulberry32(seed)
  const s: Stats = { campaigns: 0, bursts: 0, noise: 0, attack: 0, campBlocked: 0, burstBlockedByCampaign: 0, campaignGaps: [], burstGaps: [], sev: {}, tp: 0, nongt: 0, refireCopies: 0 }
  let now = 0
  let lastCampaignAt = -1e12
  let lastBurstAt = -1e12
  const [lo, hi] = spec.alertEvery
  for (let i = 0; i < TICKS; i++) {
    now += (lo + Math.floor(Math.random() * (hi - lo + 1)))
    const hour = 10, weekend = false
    const st: QueueModelState = { now, hour, weekend, lastCampaignAt, lastBurstAt }
    const decision: QueueDecision = decideNextAlert(spec, st)
    if (decision.kind === 'campaign') {
      s.campaigns += 1
      if (lastCampaignAt > 0) s.campaignGaps.push(now - lastCampaignAt)
      lastCampaignAt = now
      // a chain's alerts: pick a chain the way startChain does (uniform)
      const chain = CHAINS[Math.floor(Math.random() * CHAINS.length)]
      for (const step of chain.steps) {
        const sev = g_sev(step.template)
        s.sev[sev] = (s.sev[sev] ?? 0) + 1
        if (truthOf.get(step.template) === 'True Positive') s.tp += 1; else s.nongt += 1
      }
    } else if (decision.kind === 'burst') {
      s.bursts += 1
      if (lastBurstAt > 0) s.burstGaps.push(now - lastBurstAt)
      lastBurstAt = now
      for (const k of decision.burstFamily!.templateKeys) {
        const sev = g_sev(k)
        s.sev[sev] = (s.sev[sev] ?? 0) + 1
        if (truthOf.get(k) === 'True Positive') s.tp += 1; else s.nongt += 1
      }
    } else if (decision.kind === 'noise-single') {
      s.noise += 1
      const t = replicateNoisePick(decision.prefer)
      s.sev[t.severity] = (s.sev[t.severity] ?? 0) + 1
      if (truthOf.get(t.key) === 'True Positive') s.tp += 1; else s.nongt += 1
      s.refireCopies += decision.repeats
    } else {
      s.attack += 1
      const t = weightedTemplate()
      s.sev[t.severity] = (s.sev[t.severity] ?? 0) + 1
      if (truthOf.get(t.key) === 'True Positive') s.tp += 1; else s.nongt += 1
      s.refireCopies += decision.repeats
    }
  }
  return s
}

// severity of a template without paying for gen(): template objects carry severity
function g_sev(key: string): string {
  const t = ALERT_TEMPLATES.find((x) => x.key === key)!
  return t.severity
}

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
const median = (a: number[]) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[b.length >> 1] }
const pct = (a: number[], p: number) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[Math.floor((a.length - 1) * p)] }

console.log(`== V6/V8 simulation: ${TICKS} ticks/tier, seeded (20261113) ==`)
for (const spec of Object.values(INTENSITIES)) {
  const s = simulate(spec, 20261113)
  const ticksSec = mean([spec.alertEvery[0], spec.alertEvery[1]]) / 1000
  console.log(`\n[${spec.key}] ticks=${TICKS} meanTick=${ticksSec.toFixed(1)}s`)
  console.log(`  campaign starts: ${s.campaigns}  meanGap=${(mean(s.campaignGaps) / 1000).toFixed(1)}s  median=${(median(s.campaignGaps) / 1000).toFixed(1)}s  p90=${(pct(s.campaignGaps, 0.9) / 1000).toFixed(1)}s`)
  console.log(`  burst starts:    ${s.bursts}  meanGap=${(mean(s.burstGaps) / 1000).toFixed(1)}s  median=${(median(s.burstGaps) / 1000).toFixed(1)}s  p90=${(pct(s.burstGaps, 0.9) / 1000).toFixed(1)}s`)
  const singles = s.noise + s.attack
  console.log(`  singles: noise=${(s.noise / Math.max(1, singles) * 100).toFixed(1)}% of singles  refireCopies/single=${(s.refireCopies / Math.max(1, singles)).toFixed(2)}`)
  console.log(`  true-positive share of all generated alerts: ${(s.tp / Math.max(1, s.tp + s.nongt) * 100).toFixed(1)}%`)
  console.log(`  severity: ${Object.entries(s.sev).map(([k, v]) => `${k}=${(v / (s.tp + s.nongt) * 100).toFixed(1)}%`).join('  ')}`)
}
Math.random = realRandom
console.log('\n== V6 blocked-roll note: counting requires decision-level instrumentation; see verify report ==')
