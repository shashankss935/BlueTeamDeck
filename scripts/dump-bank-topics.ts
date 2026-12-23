import { EXAM_BANK_QUESTIONS } from '../src/lib/soc/academy-banks-server'
for (const [id, qs] of Object.entries(EXAM_BANK_QUESTIONS)) {
  const topics = [...new Set(qs.map((q) => q.topic))]
  console.log(`=== ${id} (${topics.length} topics)`)
  console.log('   ', topics.join(' | '))
}
