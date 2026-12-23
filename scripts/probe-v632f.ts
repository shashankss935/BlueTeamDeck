// 17ms × 609 ≈ 10.4s in builds alone + JSON walk. Find the slow families
import { ALERT_TEMPLATES, buildAlert } from '/home/z/my-project/src/lib/soc/shared/templates'
import { toPublicAlert, visibilityPolicy, setSeed } from '/home/z/my-project/src/lib/soc/shared/ids'
import { VARIANTS } from '/home/z/my-project/src/lib/soc/shared/variants'
const per: Array<[string, number]> = []
for (const [templateKey] of Object.entries(VARIANTS)) {
  const t = ALERT_TEMPLATES.find((x) => x.key === templateKey)
  if (!t) continue
  const t0 = Date.now()
  for (let seed = 1; seed <= 120; seed++) {
    setSeed(seed * 7919 + templateKey.length)
    const a = buildAlert(t)
    for (const p of ['training', 'standard', 'realistic', 'interview'] as const) {
      const pub = toPublicAlert(a, visibilityPolicy(p))
      JSON.stringify(pub)
    }
  }
  per.push([templateKey, Date.now() - t0])
}
per.sort((a, b) => b[1] - a[1])
console.log('total:', per.reduce((s, x) => s + x[1], 0), 'ms across', per.length, 'families')
console.log('slowest 15:')
for (const [k, ms] of per.slice(0, 15)) console.log(`  ${k}: ${ms}ms`)
