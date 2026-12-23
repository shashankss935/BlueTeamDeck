// Per-variant coverage: how many seeds does it ACTUALLY need to cover all variants?
import { ALERT_TEMPLATES, buildAlert } from '/home/z/my-project/src/lib/soc/shared/templates'
import { setSeed } from '/home/z/my-project/src/lib/soc/shared/ids'
import { VARIANTS } from '/home/z/my-project/src/lib/soc/shared/variants'
let worstSeed = 0
const seedNeeds: Array<[string, number]> = []
for (const [templateKey, variants] of Object.entries(VARIANTS)) {
  const t = ALERT_TEMPLATES.find((x) => x.key === templateKey)
  if (!t) continue
  const targetKeys = new Set((variants as { key: string }[]).map((v) => v.key.split('~')[0]))
  const seen = new Set<string>()
  let seed = 0
  while (seen.size < targetKeys.size && seed < 200) {
    seed++
    setSeed(seed * 7919 + templateKey.length)
    const a = buildAlert(t)
    if (a.variantKey) seen.add(a.variantKey.split('#')[1]!.split('~')[0])
  }
  if (seed > worstSeed) worstSeed = seed
  if (seed >= 200) seedNeeds.push([templateKey, -1])
  else seedNeeds.push([templateKey, seed])
}
const maxNeeded = Math.max(...seedNeeds.map((x) => Math.abs(x[1])))
console.log('worst seeds needed for full variant coverage:', worstSeed)
console.log('families needing >120 seeds:', seedNeeds.filter((x) => x[1] > 120).slice(0, 10))
const total = seedNeeds.reduce((s, x) => s + Math.abs(x[1]), 0)
console.log('sum of needed seeds across all families:', total)
