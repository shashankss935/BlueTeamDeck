// 609 families × 120 seeds = 73k builds. Time a SINGLE template family loop
import { ALERT_TEMPLATES, buildAlert } from '/home/z/my-project/src/lib/soc/shared/templates'
import { toPublicAlert, visibilityPolicy, setSeed } from '/home/z/my-project/src/lib/soc/shared/ids'
import { VARIANTS } from '/home/z/my-project/src/lib/soc/shared/variants'
const entries = Object.entries(VARIANTS)
console.log('families:', entries.length)
// time per-phase for ONE family
const key = 'ssh-bruteforce'
const t = ALERT_TEMPLATES.find((x) => x.key === key)!
const t0 = Date.now()
for (let seed = 1; seed <= 120; seed++) {
  setSeed(seed * 7919 + key.length)
  buildAlert(t)
}
console.log('120 builds of one family:', Date.now() - t0, 'ms')
const t1 = Date.now()
const a = buildAlert(t)
for (let i = 0; i < 480; i++) toPublicAlert(a, visibilityPolicy('training'))
console.log('480 toPublicAlert:', Date.now() - t1, 'ms')
