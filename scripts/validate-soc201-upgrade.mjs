// Validates soc-201.ts against the TrackUpgrade contract constraints.
const FILE = '/home/z/my-project/src/lib/soc/academy-upgrade/soc-201.ts'

import(FILE).then((m) => {
  const u = m.SOC201_UPGRADE
  const errs = []
  const expected = Array.from({ length: 24 }, (_, i) => `l2-${String(i + 1).padStart(2, '0')}`)
  const got = Object.keys(u.currency).sort()
  const exp = [...expected].sort()
  if (JSON.stringify(got) !== JSON.stringify(exp)) {
    errs.push('currency keys mismatch: ' + JSON.stringify({ got: got.filter((k) => !exp.includes(k)), missing: exp.filter((k) => !got.includes(k)) }))
  }
  for (const [id, c] of Object.entries(u.currency)) {
    if (c.h !== '2026 reality check') errs.push(`${id}: h=${c.h}`)
    if (c.md.length < 450 || c.md.length > 800) errs.push(`${id}: currency md len ${c.md.length} (need 450-800)`)
    if (/^- /.test(c.md)) errs.push(`${id}: bullet list inside md`)
  }
  const stages = new Set(['Reconnaissance', 'Weaponization', 'Delivery', 'Exploitation', 'Installation', 'Command and Control', 'Actions on Objectives'])
  u.newLessons.forEach((l, i) => {
    const tag = `[${l.id}]`
    if (l.mins < 14 || l.mins > 22) errs.push(`${tag} mins ${l.mins}`)
    if (l.sections.length < 4 || l.sections.length > 6) errs.push(`${tag} sections ${l.sections.length}`)
    l.sections.forEach((s, j) => {
      if (s.md.length < 600 || s.md.length > 1100) errs.push(`${tag} section ${j} '${s.h}' md len ${s.md.length} (need 600-1100)`)
    })
    if (l.tips.length < 4 || l.tips.length > 6) errs.push(`${tag} tips ${l.tips.length}`)
    if (l.objectives.length < 3 || l.objectives.length > 5) errs.push(`${tag} objectives ${l.objectives.length}`)
    const st = l.worked.steps.length
    if (st < 6 || st > 9) errs.push(`${tag} worked steps ${st}`)
    if (l.mistakes.length < 4 || l.mistakes.length > 6) errs.push(`${tag} mistakes ${l.mistakes.length}`)
    if (!l.worked.scenario || !l.worked.verdict || !l.practice.guided || !l.practice.challenge || !l.takeaway) errs.push(`${tag} missing worked/practice/takeaway fields`)
    for (const k of l.killChain) if (!stages.has(k)) errs.push(`${tag} bad killChain stage ${k}`)
    for (const b of ['**', '']) { /* no-op */ }
  })
  if (u.newQuiz.length !== 2) errs.push(`newQuiz length ${u.newQuiz.length}`)
  const quizIds = u.newQuiz.map((e) => e.id)
  if (JSON.stringify(quizIds) !== JSON.stringify(u.newLessons.map((l) => l.id))) errs.push(`newQuiz ids ${quizIds}`)
  for (const e of [...u.newQuiz, u.newRewind]) {
    if (e.questions.length !== 5) errs.push(`quiz ${e.id}: ${e.questions.length} questions`)
    e.questions.forEach((q, j) => {
      if (q.options.length !== 4) errs.push(`quiz ${e.id} q${j}: ${q.options.length} options`)
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) errs.push(`quiz ${e.id} q${j}: bad answer ${q.answer}`)
      if (!q.explain || !q.q) errs.push(`quiz ${e.id} q${j}: missing q/explain`)
    })
  }
  if (u.newRewind.id !== 'soc201-m17') errs.push(`newRewind id ${u.newRewind.id}`)
  if (u.newModule.id !== 'soc201-m17') errs.push(`newModule id ${u.newModule.id}`)
  if (JSON.stringify(u.newModule.lessonIds) !== JSON.stringify(['l2u-01', 'l2u-02'])) errs.push(`module lessonIds ${u.newModule.lessonIds}`)
  const lab = u.newModule.lab
  if (lab.level !== 'L2' || lab.mode !== 'independent' || lab.difficulty !== 'intermediate' || lab.length !== 'standard' || lab.pathId !== 'academy-lab:soc201-m17' || !Array.isArray(lab.categories) || lab.categories.length < 1) errs.push(`module lab bad: ${JSON.stringify(lab)}`)
  if (u.sources.length < 8 || u.sources.length > 12) errs.push(`sources ${u.sources.length}`)
  for (const s of u.sources) if (!/^https:\/\//.test(s)) errs.push(`bad source ${s}`)
  if (new Set(u.sources).size !== u.sources.length) errs.push('duplicate sources')
  if (u.trackCode !== 'SOC-201') errs.push(`trackCode ${u.trackCode}`)
  // summary print
  const lens = Object.entries(u.currency).map(([id, c]) => `${id}:${c.md.length}`)
  console.log('currency lens:', lens.join(' '))
  u.newLessons.forEach((l) => console.log(`${l.id}: mins=${l.mins} sections=${l.sections.map((s) => s.md.length).join(',')} tips=${l.tips.length} obj=${l.objectives.length} steps=${l.worked.steps.length} mistakes=${l.mistakes.length}`))
  console.log('sources:', u.sources.length)
  if (errs.length) { console.log('FAIL\n' + errs.join('\n')); process.exit(1) }
  console.log('ALL CONSTRAINTS OK')
})
