// Repro: v66 impossible-travel title/description geo contradiction under seed 101
import { setSeed, clearSeed } from '../src/lib/soc/shared/ids'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'

setSeed(101)
const tmpl = ALERT_TEMPLATES.find((t) => t.key === 'impossible-travel')!
for (let i = 0; i < 10; i++) {
  const a = buildAlert(tmpl)
  const geoInTitle = ['Moscow, RU', 'Lagos, NG', 'Hanoi, VN'].find((g) => a.title.includes(g))
  console.log(`--- build ${i}: geoInTitle=${geoInTitle}`)
  console.log('TITLE: ' + a.title)
  console.log('DESC : ' + a.description.slice(0, 90))
}
clearSeed()
