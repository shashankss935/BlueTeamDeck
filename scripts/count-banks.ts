import { EASY_EXAM } from '../src/lib/soc/academy-exam-easy'
import { MEDIUM_EXAM } from '../src/lib/soc/academy-exam-medium'
import { HARD_EXAM } from '../src/lib/soc/academy-exam-hard'
import { WIRE_EXAM } from '../src/lib/soc/academy-exam-wire'
import { CLOUD_EXAM } from '../src/lib/soc/academy-exam-cloud'
import { DET_EXAM } from '../src/lib/soc/academy-exam-det'
import { CTI_EXAM } from '../src/lib/soc/academy-exam-cti'
for (const e of [EASY_EXAM, MEDIUM_EXAM, HARD_EXAM, WIRE_EXAM, CLOUD_EXAM, DET_EXAM, CTI_EXAM]) {
  const cases = e.questions.filter((q) => q.caseFile).length
  console.log('===', e.id, 'total', e.questions.length, 'cases', cases, 'knowledge', e.questions.length - cases, 'tier', e.tier, '|', e.name)
  const topics = {} as Record<string, number>
  for (const q of e.questions) topics[q.topic] = (topics[q.topic] ?? 1) + 1
  for (const [t, n] of Object.entries(topics)) console.log('   ', t, n)
}
