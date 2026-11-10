import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
for (const t of ACADEMY_TRACKS) {
  console.log(`\n=== ${t.code} — ${t.name} (${t.lessons.length} lessons) ===`)
  for (const l of t.lessons) {
    const flags = [l.worked ? 'W' : '-', l.mistakes ? 'M' : '-', l.practice ? 'P' : '-', l.takeaway ? 'T' : '-'].join('')
    console.log(`${l.id} [${flags}] (${l.mins}m) ${l.title}`)
  }
}
