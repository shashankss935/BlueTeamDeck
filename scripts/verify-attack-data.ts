// One-shot validation of the updated ATT&CK data model.
import { ATTACK_TACTICS, ATTACK_TECHNIQUES, ATTACK_META, KILL_CHAIN_BRIDGE, FRAMEWORK_COMPARE } from '../src/lib/soc/frameworks'

const errors: string[] = []

// 1. Official v20 counts
if (ATTACK_TACTICS.length !== 15) errors.push(`tactics = ${ATTACK_TACTICS.length}, expected 15`)
if (ATTACK_META.tactics !== 15 || ATTACK_META.techniques !== 227 || ATTACK_META.subTechniques !== 479) {
  errors.push(`ATTACK_META wrong: ${JSON.stringify(ATTACK_META)}`)
}

// 2. Official tactic order & IDs
const expected = ['TA0043', 'TA0042', 'TA0001', 'TA0002', 'TA0003', 'TA0004', 'TA0005', 'TA0112', 'TA0006', 'TA0007', 'TA0008', 'TA0009', 'TA0011', 'TA0010', 'TA0040']
const ids = ATTACK_TACTICS.map((t) => t.id)
if (JSON.stringify(ids) !== JSON.stringify(expected)) errors.push(`tactic order/IDs: ${ids.join(',')}`)
if (ATTACK_TACTICS[6]!.name !== 'Stealth') errors.push('position 7 is not Stealth')
if (ATTACK_TACTICS[7]!.name !== 'Defense Impairment') errors.push('position 8 is not Defense Impairment')
if (ATTACK_TACTICS.some((t) => t.name === 'Defense Evasion')) errors.push('Defense Evasion still present')

// 3. Every technique maps to a real tactic
const names = new Set(ATTACK_TACTICS.map((t) => t.name))
for (const tech of ATTACK_TECHNIQUES) {
  if (!names.has(tech.tactic)) errors.push(`${tech.id} has unknown tactic "${tech.tactic}"`)
}

// 4. No deprecated IDs in the catalog
for (const bad of ['T1562', 'T1562.001', 'T1562.002', 'T1070.001']) {
  if (ATTACK_TECHNIQUES.some((t) => t.id === bad)) errors.push(`deprecated id ${bad} still in catalog`)
}

// 5. New techniques present with correct tactics
const need = [
  ['T1036', 'Stealth'], ['T1027', 'Stealth'], ['T1564', 'Stealth'], ['T1070', 'Stealth'],
  ['T1685', 'Defense Impairment'], ['T1685.001', 'Defense Impairment'], ['T1685.005', 'Defense Impairment'],
  ['T1112', 'Defense Impairment'], ['T1553', 'Defense Impairment'],
]
for (const [id, tac] of need) {
  const t = ATTACK_TECHNIQUES.find((x) => x.id === id)
  if (!t) errors.push(`${id} missing from catalog`)
  else if (t.tactic !== tac) errors.push(`${id} tactic is "${t.tactic}", expected "${tac}"`)
}

// 6. Bridge & compare updated
if (!KILL_CHAIN_BRIDGE.find((b) => b.stage === 'Installation')!.tactics.includes('Defense Impairment')) errors.push('bridge Installation row not updated')
if (!FRAMEWORK_COMPARE.find((r) => r.aspect === 'Granularity')!.attack.includes('15 tactics, 227 techniques')) errors.push('compare table not updated')

// 7. Every tactic has at least one technique in the catalog
for (const tac of ATTACK_TACTICS) {
  if (!ATTACK_TECHNIQUES.some((t) => t.tactic === tac.name)) errors.push(`tactic ${tac.name} has no catalog techniques`)
}

console.log(`tactics: ${ATTACK_TACTICS.length}, techniques curated: ${ATTACK_TECHNIQUES.length}`)
console.log(`per-tactic counts: ${ATTACK_TACTICS.map((t) => `${t.name.split(' ')[0]}=${ATTACK_TECHNIQUES.filter((x) => x.tactic === t.name).length}`).join(' ')}`)
if (errors.length) {
  console.error('FAIL:\n' + errors.join('\n'))
  process.exit(1)
}
console.log('ALL DATA CHECKS PASS ✓')
