import { BANKS, HANDS_ON_BANKS } from '../src/lib/soc/interview-bank'
import { PROCESS_LENGTHS } from '../src/lib/soc/interview-persona'

const diffCount = (arr: any[]) => {
  const c: Record<string, number> = { basic: 0, intermediate: 0, advanced: 0 }
  for (const q of arr) c[q.difficulty] = (c[q.difficulty] ?? 0) + 1
  return c
}

console.log('=== KNOWLEDGE BANKS ===')
for (const lvl of ['L1', 'L2', 'L3'] as const) {
  console.log(lvl, 'total:', BANKS[lvl].length, JSON.stringify(diffCount(BANKS[lvl])))
}
console.log('=== HANDS-ON BANKS ===')
for (const lvl of ['L1', 'L2', 'L3'] as const) {
  console.log(lvl, 'total:', HANDS_ON_BANKS[lvl].length, JSON.stringify(diffCount(HANDS_ON_BANKS[lvl])))
}
console.log('=== DEEP MIX (user spec: 4 / 3 / 2+2) per level ===')
const deep = PROCESS_LENGTHS.find(p => p.key === 'deep')!.mix
console.log('mix:', JSON.stringify(deep))
console.log('knowledge needs: basic', Math.ceil(deep.r1/2), '+ intermediate', deep.r1 - Math.ceil(deep.r1/2), '+ advanced', deep.r3k)
console.log('hands-on needs: 1 basic + 1 intermediate +', deep.r2 - 2 + deep.r3h, 'advanced')
