// Time the exact first test's hot loop, decomposed
import { ALERT_TEMPLATES, buildAlert } from '/home/z/my-project/src/lib/soc/shared/templates'
import { toPublicAlert, visibilityPolicy, setSeed } from '/home/z/my-project/src/lib/soc/shared/ids'
import { VARIANTS } from '/home/z/my-project/src/lib/soc/shared/variants'
const POLICIES = ['training', 'standard', 'realistic', 'interview'] as const
const t0 = Date.now()
let builds = 0, pubbed = 0
for (const [templateKey] of Object.entries(VARIANTS)) {
  const t = ALERT_TEMPLATES.find((x) => x.key === templateKey)
  if (!t) continue
  for (let seed = 1; seed <= 120; seed++) {
    setSeed(seed * 7919 + templateKey.length)
    const a = buildAlert(t)
    builds++
    for (const p of POLICIES) {
      const pub = toPublicAlert(a, visibilityPolicy(p))
      JSON.stringify(pub)
      pubbed++
    }
  }
}
console.log(`builds=${builds} pubbed=${pubbed} time=${Date.now() - t0}ms templates-with-variants=${Object.keys(VARIANTS).length}`)
