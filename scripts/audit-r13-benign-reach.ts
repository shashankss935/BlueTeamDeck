// R13 audit: which benign/FP templates are unreachable via category filters?
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { TRAINING_CATEGORIES } from '../src/lib/soc/training/types'

const listed = new Set<string>()
for (const c of TRAINING_CATEGORIES) {
  for (const k of c.templateKeys) listed.add(k)
  for (const k of c.chainKeys ?? []) listed.add(k)
}

const unlisted: Array<{ key: string; gt: string; cats: string[]; levels?: string[] }> = []
for (const t of ALERT_TEMPLATES) {
  if (!listed.has(t.key)) {
    const gt = t.gen().groundTruth
    unlisted.push({ key: t.key, gt, cats: t.categories ?? [] })
  }
}
console.log(`total templates: ${ALERT_TEMPLATES.length}, unlisted: ${unlisted.length}`)
for (const u of unlisted) console.log(`  ${u.key.padEnd(32)} gt=${u.gt.padEnd(22)} cats=[${u.cats.join(',')}]`)
