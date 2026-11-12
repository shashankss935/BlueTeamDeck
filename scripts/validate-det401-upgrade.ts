// Validator for the DET-401 academy upgrade payload.
import { DET401_UPGRADE as u } from '/home/z/my-project/src/lib/soc/academy-upgrade/det-401.ts'

const STAGES = new Set(['Reconnaissance','Weaponization','Delivery','Exploitation','Installation','Command and Control','Actions on Objectives'])
let errs = 0
const bad = (m: string) => { errs++; console.log('FAIL:', m) }

// 1. currency: exactly the 16 keys, h/md shape, md 450-800 chars
const want = Array.from({length:16},(_,i)=>`det-${String(i+1).padStart(2,'0')}`)
const got = Object.keys(u.currency)
if (got.length !== 16 || want.some(k=>!got.includes(k)) || got.some(k=>!want.includes(k))) bad(`currency keys: ${got.join(',')}`)
for (const [k, v] of Object.entries(u.currency)) {
  if (v.h !== '2026 reality check') bad(`${k}.h = ${v.h}`)
  if (v.md.length < 450 || v.md.length > 800) bad(`${k}.md length ${v.md.length} outside 450-800`)
}

// 2. newLessons: core fields only, size gates
for (const l of u.newLessons) {
  const allowed = new Set(['id','title','mins','sections','tips','objectives','worked','mistakes','practice','takeaway','killChain'])
  for (const key of Object.keys(l)) if (!allowed.has(key)) bad(`${l.id}: unexpected field ${key}`)
  if (l.mins < 14 || l.mins > 20) bad(`${l.id}.mins ${l.mins}`)
  if (l.sections.length < 4 || l.sections.length > 6) bad(`${l.id}.sections ${l.sections.length}`)
  for (const s of l.sections) if (s.md.length < 600 || s.md.length > 1100) bad(`${l.id} section "${s.h}" md length ${s.md.length} outside 600-1100`)
  if (l.tips.length < 4 || l.tips.length > 6) bad(`${l.id}.tips ${l.tips.length}`)
  if (l.objectives.length < 3 || l.objectives.length > 5) bad(`${l.id}.objectives ${l.objectives.length}`)
  if (l.worked.steps.length < 6 || l.worked.steps.length > 9) bad(`${l.id}.worked.steps ${l.worked.steps.length}`)
  if (l.mistakes.length < 4 || l.mistakes.length > 6) bad(`${l.id}.mistakes ${l.mistakes.length}`)
  if (!l.practice?.guided || !l.practice?.challenge) bad(`${l.id}.practice incomplete`)
  if (!l.takeaway || !l.worked.verdict || !l.worked.scenario) bad(`${l.id} missing narrative fields`)
  for (const st of l.killChain) if (!STAGES.has(st)) bad(`${l.id}.killChain bad stage ${st}`)
}

// 3. quizzes: 5 questions, 4 options, valid answer index
const checkQuiz = (label: string, e: { id: string; questions: any[] }, expectedId?: string) => {
  if (expectedId && e.id !== expectedId) bad(`${label}: id ${e.id} != ${expectedId}`)
  if (e.questions.length !== 5) bad(`${label}: ${e.questions.length} questions`)
  e.questions.forEach((q, i) => {
    if (q.options.length !== 4) bad(`${label} q${i+1}: ${q.options.length} options`)
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) bad(`${label} q${i+1}: answer ${q.answer}`)
    if (!q.explain) bad(`${label} q${i+1}: no explain`)
  })
}
u.newQuiz.forEach((e) => checkQuiz('newQuiz ' + e.id, e))
checkQuiz('newRewind', u.newRewind, 'det401-m9')

// 4. module + sources
const m = u.newModule
if (m.id !== 'det401-m9' || m.title !== 'Content for the 2026 Threats') bad(`module id/title: ${m.id} / ${m.title}`)
if (m.lessonIds.join(',') !== 'detu-01,detu-02') bad(`module lessonIds ${m.lessonIds}`)
if (!m.labTitle || !m.lab) bad('module lab missing')
if (u.sources.length < 8 || u.sources.length > 12) bad(`sources ${u.sources.length}`)
for (const s of u.sources) if (!s.startsWith('https://')) bad(`source not https: ${s}`)

// char-length report
console.log('--- currency md lengths:', Object.entries(u.currency).map(([k,v])=>`${k}:${v.md.length}`).join(' '))
for (const l of u.newLessons) console.log(`--- ${l.id} section lengths:`, l.sections.map(s=>`${s.h.slice(0,24)}=${s.md.length}`).join(' | '))

console.log(errs === 0 ? 'ALL STRUCTURAL CHECKS PASSED' : `${errs} FAILURES`)

// 5. Runtime contract: replicate applyUpgrades() for the DET-401 track only.
import { DET_TRACK } from '/home/z/my-project/src/lib/soc/academy-curriculum-det.ts'
const known = new Set(DET_TRACK.lessons.map((l) => l.id))
for (const id of Object.keys(u.currency)) if (!known.has(id)) bad(`applyUpgrades: currency references unknown lesson ${id}`)
for (const l of DET_TRACK.lessons) if (!u.currency[l.id]) bad(`applyUpgrades: currency missing for ${l.id}`)
for (const nl of u.newLessons) if (known.has(nl.id)) bad(`applyUpgrades: new lesson id collides: ${nl.id}`)
const spliced = DET_TRACK.lessons.map((l) => ({ ...l, sections: [...l.sections, { h: u.currency[l.id].h, md: u.currency[l.id].md }] }))
console.log('track lessons:', DET_TRACK.lessons.length, '-> after splice:', spliced.length + u.newLessons.length, '| last section of det-08:', spliced[7].sections[spliced[7].sections.length - 1].h, '| new lesson ids:', u.newLessons.map((l) => l.id).join(', '), '| module:', u.newModule.id, '| lab pathId:', u.newModule.lab.pathId)
console.log(errs === 0 ? 'RUNTIME CONTRACT OK' : `${errs} FAILURES`)
