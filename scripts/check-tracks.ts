import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
for (const t of ACADEMY_TRACKS) {
  const ids = t.lessons.map((l) => l.id)
  const dupCheck = new Set(ids).size === ids.length ? 'no-dups' : 'DUPLICATES!'
  console.log(`${t.code}: ${t.lessons.length} lessons (${dupCheck})`)
  console.log(`   order: ${ids.join(' ')}`)
}
