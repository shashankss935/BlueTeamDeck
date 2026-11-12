// Validate soc-101.ts against the authored constraints.
import { SOC101_UPGRADE as u } from '../src/lib/soc/academy-upgrade/soc-101.ts'

let fail = 0
const bad = (msg: string) => { fail++; console.log('FAIL:', msg) }

// currency: exactly the 26 ids, md 450-800
const want = Array.from({ length: 26 }, (_, i) => `l1-${String(i + 1).padStart(2, '0')}`)
const got = Object.keys(u.currency)
for (const id of want) if (!got.includes(id)) bad(`currency missing ${id}`)
for (const id of got) if (!want.includes(id)) bad(`currency extra ${id}`)
for (const [id, c] of Object.entries(u.currency)) {
  if (c.h !== '2026 reality check') bad(`${id}: h=${c.h}`)
  const L = c.md.length
  if (L < 450 || L > 800) bad(`${id}: md length ${L}`)
}
console.log('currency md lengths:', Object.entries(u.currency).map(([id, c]) => `${id}:${c.md.length}`).join(' '))

// newLessons
const STAGES = ['Reconnaissance','Weaponization','Delivery','Exploitation','Installation','Command and Control','Actions on Objectives']
for (const l of u.newLessons) {
  console.log(`lesson ${l.id}: mins=${l.mins} sections=${l.sections.length} secLens=${l.sections.map(s=>s.md.length).join(',')} tips=${l.tips.length} objectives=${l.objectives.length} steps=${l.worked.steps.length} mistakes=${l.mistakes.length} takeaway=${l.takeaway.length}`)
  if (l.mins < 14 || l.mins > 20) bad(`${l.id}: mins ${l.mins}`)
  if (l.sections.length < 4 || l.sections.length > 6) bad(`${l.id}: ${l.sections.length} sections`)
  for (const s of l.sections) if (s.md.length < 600 || s.md.length > 1100) bad(`${l.id}/${s.h}: section md length ${s.md.length}`)
  if (l.tips.length < 4 || l.tips.length > 6) bad(`${l.id}: tips ${l.tips.length}`)
  if (l.objectives.length < 3 || l.objectives.length > 5) bad(`${l.id}: objectives ${l.objectives.length}`)
  if (l.worked.steps.length < 6 || l.worked.steps.length > 9) bad(`${l.id}: steps ${l.worked.steps.length}`)
  if (l.mistakes.length < 4 || l.mistakes.length > 6) bad(`${l.id}: mistakes ${l.mistakes.length}`)
  if (l.takeaway.length < 350 || l.takeaway.length > 460) bad(`${l.id}: takeaway ${l.takeaway.length}`)
  if (!('guided' in l.practice && 'challenge' in l.practice)) bad(`${l.id}: practice shape`)
  for (const k of l.killChain ?? []) if (!STAGES.includes(k)) bad(`${l.id}: bad killChain stage ${k}`)
  // enrichment fields must be absent
  for (const f of ['intro','prereqs','baseline','evidence','interview','refs','summary']) if (f in l) bad(`${l.id}: has forbidden enrichment field ${f}`)
}

// quizzes: 5 questions each, 4 options, answer 0-3
for (const e of [...u.newQuiz, u.newRewind]) {
  if (e.questions.length !== 5) bad(`${e.id}: ${e.questions.length} questions`)
  e.questions.forEach((q, i) => {
    if (q.options.length !== 4) bad(`${e.id} q${i}: ${q.options.length} options`)
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) bad(`${e.id} q${i}: answer ${q.answer}`)
    if (!q.explain) bad(`${e.id} q${i}: no explain`)
    const uniq = new Set(q.options).size
    if (uniq !== 4) bad(`${e.id} q${i}: duplicate options (${uniq} unique)`)
  })
}
const answers = [...u.newQuiz.flatMap(e => e.questions.map(q => q.answer)), ...u.newRewind.questions.map(q => q.answer)]
console.log('answer distribution (15 questions):', answers.join(','))

// module + sources
if (u.newModule.id !== 'soc101-m15') bad(`module id ${u.newModule.id}`)
console.log(`module: id=${u.newModule.id} blurb=${u.newModule.blurb.length} chars lessonIds=${u.newModule.lessonIds.join(',')} labTitle=${u.newModule.labTitle}`)
console.log(`lab: level=${u.newModule.lab.level} mode=${u.newModule.lab.mode} categories=${u.newModule.lab.categories.join(',')} difficulty=${u.newModule.lab.difficulty} length=${u.newModule.lab.length}`)
if (u.newModule.blurb.length < 250 || u.newModule.blurb.length > 350) bad(`blurb ${u.newModule.blurb.length}`)
if (u.newModule.lab.level !== 'L1' || u.newModule.lab.mode !== 'guided') bad('lab level/mode')
if (u.sources.length < 8 || u.sources.length > 12) bad(`sources ${u.sources.length}`)
for (const s of u.sources) if (!s.startsWith('https://')) bad(`non-https source ${s}`)
console.log('sources:', u.sources.length, 'all https:', u.sources.every(s => s.startsWith('https://')))

// leftover placeholder scan
const raw = JSON.stringify(u)
for (const p of ['TODO', 'XXX', '【', 'undefined', 'NaN']) if (raw.includes(p)) bad(`placeholder ${p} present`)

console.log(fail === 0 ? 'ALL CHECKS PASSED' : `${fail} FAILURES`)
