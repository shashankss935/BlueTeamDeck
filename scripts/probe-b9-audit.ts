// BATCH 9 probe: distinguish stale v53 expectations from by-design structures.
import { LESSON_QUIZZES, REWIND_QUIZZES } from '../src/lib/soc/academy-quiz-bank'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { ACADEMY_MODULES } from '../src/lib/soc/academy-modules'

for (const track of ACADEMY_TRACKS) {
  const lessonIds = track.lessons.map((l) => l.id)
  const quizzes = LESSON_QUIZZES.filter((e) => lessonIds.includes(e.id))
  const modules = ACADEMY_MODULES[track.code]
  const covered = modules.modules.flatMap((m) => m.lessonIds)
  const dupCovered = covered.filter((id, i) => covered.indexOf(id) !== i)
  const orderOk = JSON.stringify(covered) === JSON.stringify(lessonIds)
  console.log(track.code, 'lessons:', lessonIds.length, 'quizzes(membership):', quizzes.length, 'modules:', modules.modules.length, 'covered:', covered.length, 'dupCovered:', [...new Set(dupCovered)], 'orderOk:', orderOk)
  if (!orderOk) {
    const extra = covered.filter((id) => !lessonIds.includes(id))
    const missing = lessonIds.filter((id) => !covered.includes(id))
    console.log('  extra in modules:', extra, 'missing from modules:', missing)
  }
}
const rewindIds = new Set(REWIND_QUIZZES.map((r) => r.id))
console.log('rewind quiz count:', REWIND_QUIZZES.length)
for (const m of ACADEMY_MODULES['SOC-101'].modules) console.log('  module', m.id, 'hasRewind:', rewindIds.has(m.id), 'lessons:', m.lessonIds.length)
