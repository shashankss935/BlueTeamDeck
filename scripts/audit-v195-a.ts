// ============================================================
// v195 AUDIT A — course/module/lesson wiring integrity
// For all 7 core courses: every module's lessonIds are real
// lessons of THAT track, every track lesson appears in exactly
// one module, no cross-track leakage, counts match.
// ============================================================
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { ACADEMY_MODULES } from '../src/lib/soc/academy-modules'

let issues = 0
const bad = (msg: string) => { issues++; console.log('  ✗ ' + msg) }

for (const t of ACADEMY_TRACKS) {
  console.log(`\n== ${t.code} (${t.lessons.length} lessons) ==`)
  const extras = ACADEMY_MODULES[t.code]
  if (!extras) { bad(`${t.code}: no TrackExtras`); continue }

  const trackLessonIds = new Set(t.lessons.map((l) => l.id))
  const modLessonCount = extras.modules.reduce((s, m) => s + m.lessonIds.length, 0)

  // 1. every module lesson id belongs to this track
  for (const m of extras.modules) {
    for (const id of m.lessonIds) {
      if (!trackLessonIds.has(id)) bad(`${m.id}: lesson ${id} not in ${t.code}'s lesson list`)
    }
    // duplicate within a module
    if (new Set(m.lessonIds).size !== m.lessonIds.length) bad(`${m.id}: duplicate lessonIds inside module`)
    // every module needs its lab
    if (!m.lab) bad(`${m.id}: no lab`)
  }

  // 2. duplicate module ids
  const modIds = extras.modules.map((m) => m.id)
  if (new Set(modIds).size !== modIds.length) bad(`${t.code}: duplicate module ids`)
  // 3. cross-track leakage: module ids should carry the track prefix
  const prefix = ({ 'SOC-101': 'soc101', 'SOC-201': 'soc201', 'SOC-301': 'soc301', 'NET-401': 'net401', 'CLOUD-401': 'cloud401', 'DET-401': 'det401', 'CTI-401': 'cti401' } as Record<string, string>)[t.code]
  for (const id of modIds) if (!id.startsWith(prefix)) bad(`${t.code}: module ${id} breaks the ${prefix}- prefix`)

  // 4. coverage: every track lesson in exactly one module
  const seen = new Map<string, number>()
  for (const m of extras.modules) for (const id of m.lessonIds) seen.set(id, (seen.get(id) ?? 0) + 1)
  const missing = t.lessons.filter((l) => !seen.has(l.id))
  if (missing.length) bad(`${t.code}: ${missing.length} lessons in NO module: ${missing.map((l) => l.id).slice(0, 6).join(' ')}`)
  const dup = [...seen.entries()].filter(([, n]) => n > 1)
  if (dup.length) bad(`${t.code}: ${dup.length} lessons in MULTIPLE modules: ${dup.map(([id]) => id).slice(0, 6).join(' ')}`)

  // 5. count coherence
  if (modLessonCount !== t.lessons.length) bad(`${t.code}: modules cover ${modLessonCount} lessons but track has ${t.lessons.length}`)

  const ok = extras.modules.every((m) => m.lessonIds.every((id) => trackLessonIds.has(id)))
  console.log(`  ${extras.modules.length} modules · ${ok ? '✓ wiring clean' : 'has issues above'}`)
}

console.log(`\nAUDIT A: ${issues} issue(s)`)
process.exit(issues ? 1 : 0)
