// Sanity check: same alert, three levels → show compiled decision scripts
import { compileScript } from '../src/lib/soc/training/decisions'
import { ALERT_TEMPLATES, CHAINS, buildAlert } from '../src/lib/soc/shared/templates'
import type { TrainingSelection, DecisionDef } from '../src/lib/soc/training/types'
import type { PlatformAlert } from '../src/lib/soc/store'

const mk = (key: string, id: string): PlatformAlert => {
  const t = ALERT_TEMPLATES.find((x) => x.key === key)!
  return buildAlert(t, undefined, undefined, undefined) as unknown as PlatformAlert
}

const primary = mk('phishing-attachment', 'ALR-CHECK-1')
const noise = ['ddos', 'batch-logins', 'port-scan'].map((k, i) => mk(k, `ALR-NOISE-${i}`))

const SEL = (o: Partial<TrainingSelection>): TrainingSelection => ({
  level: 'L1', mode: 'guided', categories: ['phishing'], difficulty: 'standard', length: 'standard', skills: [], ...o,
})

function show(label: string, sel: TrainingSelection, withChain: boolean) {
  const chain = withChain ? [mk("malware-dropper", "ALR-CHAIN-1")] : []
  const script = compileScript({ alerts: { primary, chain, noise }, selection: sel }) as DecisionDef[]

  console.log(`\n== ${label} (difficulty=${sel.difficulty}, length=${sel.length}, chain=${withChain}) — ${script.length} decisions ==`)
  for (const d of script) console.log(`  step ${d.step}: ${d.kind.padEnd(18)} ${d.points}pts`)

}

show('L1 practice (per-tier default difficulty)', SEL({ level: 'L1' }), false)
show('L2 practice single (per-tier default difficulty)', SEL({ level: 'L2', difficulty: 'intermediate' }), false)
show('L2 practice CHAIN (per-tier default difficulty)', SEL({ level: 'L2', difficulty: 'intermediate' }), true)
show('L3 practice (per-tier default difficulty)', SEL({ level: 'L3', difficulty: 'advanced' }), false)
show('L1 scenario lab standard', SEL({ level: 'L1', mode: 'guided' }), false)
show('L2 scenario lab independent single', SEL({ level: 'L2', mode: 'independent' }), false)
show('L3 scenario lab independent', SEL({ level: 'L3', mode: 'independent' }), false)
show('L3 quick drill', SEL({ level: 'L3', length: 'quick' }), false)
show('L2 extended chain', SEL({ level: 'L2', length: 'extended' }), true)
