// Integrity check for the NET-401 upgrade payload (author self-check).
const U = await import('/home/z/my-project/src/lib/soc/academy-upgrade/net-401.ts').then((m) => m.NET401_UPGRADE)

let fail = 0
const bad = (msg) => { fail++; console.log('FAIL:', msg) }

// 1. currency: exact key set net-01..net-28
const want = Array.from({ length: 28 }, (_, i) => `net-${String(i + 1).padStart(2, '0')}`)
const got = Object.keys(U.currency)
for (const k of want) if (!got.includes(k)) bad(`currency missing ${k}`)
for (const k of got) if (!want.includes(k)) bad(`currency extra ${k}`)
for (const [k, v] of Object.entries(U.currency)) {
  if (v.h !== '2026 reality check') bad(`currency ${k} wrong h`)
  const n = v.md.length
  if (n < 450 || n > 800) bad(`currency ${k} md length ${n}`)
}

// 2. newLessons structure
const KC_STAGES = ['Reconnaissance', 'Weaponization', 'Delivery', 'Exploitation', 'Installation', 'Command and Control', 'Actions on Objectives']
for (const L of U.newLessons) {
  if (!(L.mins >= 14 && L.mins <= 20)) bad(`${L.id} mins ${L.mins}`)
  if (L.sections.length < 4 || L.sections.length > 6) bad(`${L.id} sections ${L.sections.length}`)
  L.sections.forEach((s, i) => { const n = s.md.length; if (n < 600 || n > 1100) bad(`${L.id} section ${i} (${s.h}) md length ${n}`) })
  if (L.tips.length < 4 || L.tips.length > 6) bad(`${L.id} tips ${L.tips.length}`)
  if (L.objectives.length < 3 || L.objectives.length > 5) bad(`${L.id} objectives ${L.objectives.length}`)
  const ws = L.worked.steps.length
  if (ws < 6 || ws > 9) bad(`${L.id} worked steps ${ws}`)
  for (const st of L.worked.steps) if (!st.action || st.detail.length < 40) bad(`${L.id} step thin: ${st.action}`)
  if (!L.worked.verdict || L.worked.verdict.length < 100) bad(`${L.id} verdict thin`)
  if (L.mistakes.length < 4 || L.mistakes.length > 6) bad(`${L.id} mistakes ${L.mistakes.length}`)
  if (!L.practice.guided || !L.practice.challenge) bad(`${L.id} practice missing`)
  if (!L.takeaway) bad(`${L.id} takeaway missing`)
  for (const kc of L.killChain) if (!KC_STAGES.includes(kc)) bad(`${L.id} bad killChain stage ${kc}`)
}

// 3. quizzes: 5 questions, 4 options, answer in range, all answerable-ish lengths
const checkBank = (bank, label) => {
  if (bank.questions.length !== 5) bad(`${label} questions ${bank.questions.length}`)
  bank.questions.forEach((q, i) => {
    if (q.options.length !== 4) bad(`${label} q${i} options ${q.options.length}`)
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) bad(`${label} q${i} answer ${q.answer}`)
    if (!q.explain || q.explain.length < 40) bad(`${label} q${i} explain thin`)
    for (const o of q.options) if (!o || o.length < 5) bad(`${label} q${i} thin option`)
  })
}
for (const bank of U.newQuiz) checkBank(bank, bank.id)
checkBank(U.newRewind, 'net401-m15')
if (U.newRewind.id !== 'net401-m15') bad('rewind id wrong')

// 4. quiz ids match lesson ids
const lessonIds = U.newLessons.map((l) => l.id).sort()
if (JSON.stringify(U.newQuiz.map((q) => q.id).sort()) !== JSON.stringify(lessonIds)) bad('quiz ids != lesson ids')

// 5. module + sources
if (U.newModule.id !== 'net401-m15') bad('module id')
if (JSON.stringify(U.newModule.lessonIds) !== JSON.stringify(['netu-01', 'netu-02'])) bad('module lessonIds')
if (U.sources.length < 8 || U.sources.length > 12) bad(`sources count ${U.sources.length}`)
for (const s of U.sources) if (!s.startsWith('https://')) bad(`source not https: ${s}`)
if (U.trackCode !== 'NET-401') bad('trackCode')

// summary
const curLens = Object.entries(U.currency).map(([k, v]) => `${k}:${v.md.length}`).join(' ')
console.log('currency lens:', curLens)
console.log(U.newLessons.map((l) => `${l.id} mins=${l.mins} secs=${l.sections.length}(${l.sections.map((s) => s.md.length).join('/')}) tips=${l.tips.length} obj=${l.objectives.length} steps=${l.worked.steps.length} mistakes=${l.mistakes.length} kc=${l.killChain.join('+')}`).join('\n'))
console.log(fail === 0 ? 'ALL CHECKS PASSED' : `FAILURES: ${fail}`)
