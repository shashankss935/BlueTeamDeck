// Verify: with per-family early-exit, how long does the scan take and does
// coverage still satisfy the assertions (>=15 anchored, >300 built, every family covered)?
import { ALERT_TEMPLATES, buildAlert } from '/home/z/my-project/src/lib/soc/shared/templates'
import { toPublicAlert, visibilityPolicy, setSeed } from '/home/z/my-project/src/lib/soc/shared/ids'
import { VARIANTS } from '/home/z/my-project/src/lib/soc/shared/variants'
const POLICIES = ['training', 'standard', 'realistic', 'interview'] as const
const t0 = Date.now()
let builtVariants = 0, anchoredChecked = 0
for (const [templateKey, variants] of Object.entries(VARIANTS)) {
  const t = ALERT_TEMPLATES.find((x) => x.key === templateKey)
  if (!t) continue
  const familyDecls = variants as { key: string }[]
  const isAnchored = familyDecls.some((v) => !v.key.includes('~') && !v.key.startsWith('ctx-'))
  if (isAnchored) anchoredChecked++
  const targetKeys = new Set(familyDecls.map((v) => v.key.split('~')[0]))
  const seen = new Set<string>()
  for (let seed = 1; seed <= 200 && seen.size < targetKeys.size; seed++) {
    setSeed(seed * 7919 + templateKey.length)
    const a = buildAlert(t)
    if (!a.variantKey) continue
    const k = a.variantKey.split('#')[1]!.split('~')[0]
    seen.add(k)
    builtVariants++
    for (const p of POLICIES) {
      void toPublicAlert(a, visibilityPolicy(p))
    }
  }
}
console.log(`early-exit scan: ${builtVariants} builds, ${anchoredChecked} anchored, ${Date.now() - t0}ms`)
console.log('assertions: anchored>=15:', anchoredChecked >= 15, '| built>300:', builtVariants > 300)
