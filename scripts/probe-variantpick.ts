// understand variant pick distribution — does pickVariant draw uniformly?
import { VARIANTS } from '/home/z/my-project/src/lib/soc/shared/variants'
import { ALERT_TEMPLATES, buildAlert } from '/home/z/my-project/src/lib/soc/shared/templates'
import { setSeed } from '/home/z/my-project/src/lib/soc/shared/ids'
const key = 'impossible-travel'
const t = ALERT_TEMPLATES.find((x) => x.key === key)!
const hist: Record<string, number> = {}
for (let seed = 1; seed <= 400; seed++) {
  setSeed(seed * 7919 + key.length)
  const a = buildAlert(t)
  const k = (a.variantKey ?? 'none').split('#')[1]?.split('~')[0] ?? 'none'
  hist[k] = (hist[k] ?? 0) + 1
}
console.log('variants for impossible-travel:', VARIANTS[key]?.length)
console.log(hist)
