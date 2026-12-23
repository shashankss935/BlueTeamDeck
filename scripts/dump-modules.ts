import { ACADEMY_MODULES, allModuleIds } from '../src/lib/soc/academy-modules'
import { ACADEMY_TRACKS, TOTAL_LESSONS } from '../src/lib/soc/academy-curriculum'
console.log('tracks', ACADEMY_TRACKS.length, 'lessons', TOTAL_LESSONS)
for (const [code, tx] of Object.entries(ACADEMY_MODULES)) {
  console.log('===', code, tx.modules.length, 'modules')
  for (const m of tx.modules) console.log('   ', m.id, '|', m.title)
}
console.log('total modules', allModuleIds().length)
