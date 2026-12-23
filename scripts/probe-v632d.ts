// import order matters: meta registers before templates.ts assembly?
import { VARIANTS, variantsFor } from '/home/z/my-project/src/lib/soc/shared/variants'
import { ALERT_TEMPLATES, buildAlert } from '/home/z/my-project/src/lib/soc/shared/templates'
console.log('after templates import, VARIANTS keys:', Object.keys(VARIANTS).length)
const a = buildAlert(ALERT_TEMPLATES[0]!)
console.log('sample alert variantKey:', a.variantKey)
// find the real registry
import { VARIANTS as V2 } from '/home/z/my-project/src/lib/soc/shared/variants'
console.log('same object?', V2 === VARIANTS, 'keys:', Object.keys(V2).length)
