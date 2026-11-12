// Verify CLOUD401_UPGRADE: counts, char ranges, quiz integrity.
// Run with: node scripts/verify-cloud401.mjs  (bun also fine)
import { CLOUD401_UPGRADE as u } from '../src/lib/soc/academy-upgrade/cloud-401.ts'

const errs = []
const bad = (m) => errs.push(m)

// 1. self-check counts
console.log(
  'currency', Object.keys(u.currency).length,
  'new', u.newLessons.length,
  'quiz', u.newQuiz.length,
  'rewindQ', u.newRewind.questions.length,
  'sources', u.sources.length,
)

// 2. exact currency keys + h + md range 450-800
const EXPECT = ['cloud-01','cloud-02','cloud-03','cloud-04','cloud-05','cloud-06','cloud-07','cloud-08','cloud-09','cloud-10','cloud-11','cloud-12','cloud-13','cloud-14','cloud-15','cloud-16','cloud-17','cloud-18']
for (const k of EXPECT) {
  const b = u.currency[k]
  if (!b) { bad(`currency missing ${k}`); continue }
  if (b.h !== '2026 reality check') bad(`${k}: h=${b.h}`)
  const n = b.md.length
  if (n < 450 || n > 800) bad(`${k}: currency md ${n} chars (need 450-800)`)
  if (/[#*\-] |^\s*[-*]\s|`\|`|##/.test(b.md.slice(0,0)) === false && /(^|\n)\s*[-•]\s/.test(b.md)) bad(`${k}: bullet-like md`)
}
const extra = Object.keys(u.currency).filter(k => !EXPECT.includes(k))
if (extra.length) bad('extra currency keys: ' + extra.join(','))

// 3. lessons
for (const l of u.newLessons) {
  if (typeof l.mins !== 'number' || l.mins < 14 || l.mins > 20) bad(`${l.id}: mins=${l.mins}`)
  if (l.sections.length < 4 || l.sections.length > 6) bad(`${l.id}: sections=${l.sections.length}`)
  for (const s of l.sections) {
    const n = s.md.length
    if (n < 600 || n > 1100) bad(`${l.id} section '${s.h}': ${n} chars (need 600-1100)`)
    if (/^#|(^|\n)\s*[-•]\s/.test(s.md)) bad(`${l.id} section '${s.h}': heading/bullet in md`)
  }
  if (l.tips.length < 4 || l.tips.length > 6) bad(`${l.id}: tips=${l.tips.length}`)
  if (l.objectives.length < 3 || l.objectives.length > 5) bad(`${l.id}: objectives=${l.objectives.length}`)
  const w = l.worked
  if (!w || !w.scenario) bad(`${l.id}: worked.scenario`)
  if (w.steps.length < 6 || w.steps.length > 9) bad(`${l.id}: steps=${w.steps.length}`)
  for (const st of w.steps) if (!st.action || !st.detail) bad(`${l.id}: bad step`)
  if (!w.verdict) bad(`${l.id}: verdict`)
  if (l.mistakes.length < 4 || l.mistakes.length > 6) bad(`${l.id}: mistakes=${l.mistakes.length}`)
  if (!l.practice?.guided || !l.practice?.challenge) bad(`${l.id}: practice`)
  if (!l.takeaway) bad(`${l.id}: takeaway`)
  const KC = ['Reconnaissance','Weaponization','Delivery','Exploitation','Installation','Command and Control','Actions on Objectives']
  for (const k of l.killChain) if (!KC.includes(k)) bad(`${l.id}: killChain ${k}`)
}

// 4. quizzes: id match, 5 questions, 4 options, valid answer
const quizIds = u.newQuiz.map(q => q.id)
if (JSON.stringify(quizIds) !== JSON.stringify(u.newLessons.map(l => l.id))) bad('newQuiz ids mismatch')
const allBanks = [...u.newQuiz, u.newRewind]
for (const bank of allBanks) {
  if (bank.questions.length !== 5) bad(`${bank.id}: questions=${bank.questions.length}`)
  bank.questions.forEach((q, i) => {
    if (q.options.length !== 4) bad(`${bank.id} q${i + 1}: ${q.options.length} options`)
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) bad(`${bank.id} q${i + 1}: answer=${q.answer}`)
    if (!q.explain) bad(`${bank.id} q${i + 1}: no explain`)
    const dup = new Set(q.options).size !== 4
    if (dup) bad(`${bank.id} q${i + 1}: duplicate options`)
  })
}

// 5. module + rewind id + sources
if (u.newModule.id !== 'cloud401-m10') bad('module id ' + u.newModule.id)
if (u.newRewind.id !== 'cloud401-m10') bad('rewind id ' + u.newRewind.id)
if (JSON.stringify(u.newModule.lessonIds) !== JSON.stringify(['cloudu-01', 'cloudu-02'])) bad('lessonIds')
if (u.trackCode !== 'CLOUD-401') bad('trackCode')
if (u.sources.length < 8 || u.sources.length > 12) bad('sources count ' + u.sources.length)
for (const s of u.sources) if (!s.startsWith('https://')) bad('non-https source ' + s)

// print lengths for tuning
console.log('--- currency md lengths ---')
console.log(EXPECT.map(k => `${k}:${u.currency[k].md.length}`).join(' '))
console.log('--- section md lengths ---')
for (const l of u.newLessons) console.log(l.id, l.sections.map(s => `${s.h.slice(0, 18)}:${s.md.length}`).join(' '))

if (errs.length) { console.log('FAIL\n' + errs.join('\n')); process.exit(1) }
console.log('ALL CHECKS PASSED')
