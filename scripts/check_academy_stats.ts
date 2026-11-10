import { ACADEMY_TRACKS, TOTAL_LESSONS, TOTAL_MINUTES } from '../src/lib/soc/academy-curriculum'
import { CAREER_PATHS } from '../src/lib/soc/academy-paths'
import { ACADEMY_MODULES } from '../src/lib/soc/academy-modules'
import { EXAM_CATALOG } from '../src/lib/soc/academy-exam-registry'
import { FIELD_GLOSSARY } from '../src/lib/soc/academy-glossary'

const totalModules = ACADEMY_TRACKS.reduce((s, t) => s + (ACADEMY_MODULES[t.code]?.modules.length ?? 0), 0)
console.log('CAREER_PATHS:', CAREER_PATHS.length)
console.log('CAREER_PATH ids:', CAREER_PATHS.map(p => p.id).join(', '))
console.log('ACADEMY_TRACKS:', ACADEMY_TRACKS.length)
console.log('TOTAL_LESSONS:', TOTAL_LESSONS)
console.log('totalModules (from TRACK_EXTRAS):', totalModules)
console.log('TOTAL_MINUTES:', TOTAL_MINUTES)
console.log('EXAM_CATALOG:', EXAM_CATALOG.length)
console.log('FIELD_GLOSSARY:', FIELD_GLOSSARY.length)
console.log('')
console.log('--- per track ---')
for (const t of ACADEMY_TRACKS) {
  const ex = ACADEMY_MODULES[t.code]
  const mins = t.lessons.reduce((s, l) => s + l.mins, 0)
  const modLessonIds = (ex?.modules ?? []).reduce((s, m) => s + m.lessonIds.length, 0)
  console.log(`${t.code}: lessons=${t.lessons.length} modules=${ex?.modules.length ?? 0} mins(sum)=${mins} modLessonIds=${modLessonIds} examId=${t.examId ?? 'none'}`)
}
const sumLessons = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.length, 0)
const sumMins = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.reduce((a, l) => a + l.mins, 0), 0)
console.log('')
console.log('sum lessons:', sumLessons, '== TOTAL_LESSONS?', sumLessons === TOTAL_LESSONS)
console.log('sum mins:', sumMins, '== TOTAL_MINUTES?', sumMins === TOTAL_MINUTES)
