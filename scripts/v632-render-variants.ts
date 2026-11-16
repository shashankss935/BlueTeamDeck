// ITEM 7: render 5 random variants AS THE ANALYST SEES THEM
// (public projection, training policy) for the report.
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { setSeed, toPublicAlert, visibilityPolicy } from '../src/lib/soc/shared/ids'

const rng = mulberry()
function mulberry() {
  let a = 20261114
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const picks: Array<{ key: string; seed: number }> = []
while (picks.length < 5) {
  const t = ALERT_TEMPLATES[Math.floor(rng() * ALERT_TEMPLATES.length)]!
  const seed = Math.floor(rng() * 5000) + 1
  setSeed(seed)
  const a = buildAlert(t)
  if (a.variantKey) picks.push({ key: t.key, seed })
  else picks.push({ key: t.key, seed }) // keep a non-variant pick too — shows the base
  if (picks.length === 5) break
}

for (const [i, p] of picks.entries()) {
  setSeed(p.seed)
  const t = ALERT_TEMPLATES.find((x) => x.key === p.key)!
  const a = buildAlert(t)
  const pub = toPublicAlert(a, visibilityPolicy('training'))
  console.log(`--- #${i + 1} ${p.key} (seed ${p.seed}) ${a.variantKey ? `variant=${a.variantKey}` : '(base, no variant)'} ---`)
  console.log('TITLE : ' + pub.title)
  console.log('DESC  : ' + pub.description.slice(0, 220))
  console.log('RAWLOG: ' + String(pub.rawLog).slice(0, 200))
  console.log('HOST/USER: ' + `${pub.hostname} / ${pub.username}` + '  SOURCE: ' + pub.source)
  console.log('')
}
