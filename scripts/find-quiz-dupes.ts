/* Find all duplicate question texts between quiz banks and exam banks */
import { LESSON_QUIZZES, REWIND_QUIZZES } from '../src/lib/soc/academy-quiz-bank'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'

const examTexts = new Set<string>()
for (const e of SOC_EXAMS) for (const q of e.questions) examTexts.add(q.q)

const quizMap = new Map<string, string[]>()
for (const entry of [...LESSON_QUIZZES, ...REWIND_QUIZZES]) {
  for (const q of entry.questions) {
    if (examTexts.has(q.q)) {
      const list = quizMap.get(q.q) ?? []
      list.push(entry.id)
      quizMap.set(q.q, list)
    }
  }
}
console.log(`Duplicate quiz-vs-exam texts: ${quizMap.size}`)
for (const [text, entries] of quizMap) {
  console.log(`  [${entries.join(', ')}] ${text}`)
}

// also check quiz-internal dupes
const seen = new Map<string, string>()
const internal: string[] = []
for (const entry of [...LESSON_QUIZZES, ...REWIND_QUIZZES]) {
  for (const q of entry.questions) {
    if (seen.has(q.q)) internal.push(`${seen.get(q.q)} <-> ${entry.id}: ${q.q.slice(0, 70)}`)
    else seen.set(q.q, entry.id)
  }
}
console.log(`Internal quiz dupes: ${internal.length}`)
internal.forEach((d) => console.log('  ' + d))
