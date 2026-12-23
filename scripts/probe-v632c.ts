// VARIANTS populates only after templates.ts import side effects
import { ALERT_TEMPLATES } from '/home/z/my-project/src/lib/soc/shared/templates'
import { VARIANTS } from '/home/z/my-project/src/lib/soc/shared/variants'
const entries = Object.entries(VARIANTS)
console.log('families:', entries.length)
let total = 0, big: Array<[string, number]> = []
for (const [k, v] of entries) { total += v.length; if (v.length >= 8) big.push([k, v.length]) }
console.log('total declared variants:', total)
console.log('largest 10:', big.sort((a, b) => b[1] - a[1]).slice(0, 10))
// distribution histogram
const hist: Record<number, number> = {}
for (const [, v] of entries) hist[v.length] = (hist[v.length] ?? 0) + 1
console.log('size histogram:', Object.entries(hist).sort((a, b) => Number(a[0]) - Number(b[0])).map(([k, n]) => `${k}x${n}`).join(' '))
