// Which template families dominate? 609 template families × 120 seeds is huge.
// Hypothesis: the grid expansion (~registerExpandedVariants) exploded VARIANTS.
import { VARIANTS } from '/home/z/my-project/src/lib/soc/shared/variants'
const entries = Object.entries(VARIANTS)
console.log('families:', entries.length)
let total = 0, big: Array<[string, number]> = []
for (const [k, v] of entries) { total += v.length; if (v.length >= 8) big.push([k, v.length]) }
console.log('total declared variants:', total)
console.log('families with >=8 variants:', big.length)
console.log('largest 10:', big.sort((a, b) => b[1] - a[1]).slice(0, 10))
