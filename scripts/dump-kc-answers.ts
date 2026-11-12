// Dump answer keys for the first N lesson KCs — used to drive a real
// rank-up in the live browser verification of the banner auto-dismiss fix.
import { LESSON_QUIZZES } from '../src/lib/soc/academy-quiz-bank'

const n = Number(process.argv[2] ?? 8)
const picked = LESSON_QUIZZES.slice(0, n)
const out = picked.map((e) => ({
  id: e.id,
  questions: e.questions.length,
  answers: e.questions.map((q) => q.answer),
}))
console.log(JSON.stringify(out))
console.error(`picked ${out.length} KCs, total correct XP = ${out.reduce((s, e) => s + e.questions.length, 0) * 3}`)
