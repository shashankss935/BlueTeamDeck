// Validation for the CTI-401 upgrade payload: the required self-check line
// plus structural constraints (section lengths, counts, answer indexes).
import('/home/z/my-project/src/lib/soc/academy-upgrade/cti-401.ts').then((m) => {
  const u = m.CTI401_UPGRADE;
  console.log(
    'currency', Object.keys(u.currency).length,
    'new', u.newLessons.length,
    'quiz', u.newQuiz.length,
    'rewindQ', u.newRewind.questions.length,
    'sources', u.sources.length,
  );

  const killChainStages = new Set([
    'Reconnaissance', 'Weaponization', 'Delivery', 'Exploitation',
    'Installation', 'Command and Control', 'Actions on Objectives',
  ]);
  let fail = 0;
  const bad = (msg: string) => { console.log('FAIL:', msg); fail++; };

  for (const l of u.newLessons) {
    if (l.mins < 14 || l.mins > 20) bad(`${l.id} mins ${l.mins}`);
    if (l.sections.length < 4 || l.sections.length > 6) bad(`${l.id} sections ${l.sections.length}`);
    for (const s of l.sections) {
      if (s.md.length < 600 || s.md.length > 1100) bad(`${l.id} section "${s.h}" md len ${s.md.length}`);
    }
    if (l.tips.length < 4 || l.tips.length > 6) bad(`${l.id} tips ${l.tips.length}`);
    if (l.objectives.length < 3 || l.objectives.length > 5) bad(`${l.id} objectives ${l.objectives.length}`);
    if (l.worked) {
      if (l.worked.steps.length < 6 || l.worked.steps.length > 9) bad(`${l.id} steps ${l.worked.steps.length}`);
    }
    if (l.mistakes && (l.mistakes.length < 4 || l.mistakes.length > 6)) bad(`${l.id} mistakes ${l.mistakes.length}`);
    if (l.practice) {
      if (!l.practice.guided || !l.practice.challenge) bad(`${l.id} practice incomplete`);
    }
    if (!l.takeaway) bad(`${l.id} takeaway missing`);
    if (!l.killChain || l.killChain.some((k: string) => !killChainStages.has(k))) bad(`${l.id} killChain invalid`);
    const enrichment = ['intro', 'prereqs', 'baseline', 'evidence', 'interview', 'refs', 'summary'];
    for (const f of enrichment) if ((l as any)[f] !== undefined) bad(`${l.id} has enrichment field ${f}`);
  }

  for (const bank of [...u.newQuiz, u.newRewind]) {
    if (bank.questions.length !== 5) bad(`${bank.id} questions ${bank.questions.length}`);
    let qi = 0;
    for (const q of bank.questions) {
      qi++;
      if (q.options.length !== 4) bad(`${bank.id} q${qi} options ${q.options.length}`);
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) bad(`${bank.id} q${qi} answer ${q.answer}`);
      if (!q.explain) bad(`${bank.id} q${qi} explain missing`);
    }
  }

  if (u.newModule.id !== 'cti401-m9') bad(`module id ${u.newModule.id}`);
  if (JSON.stringify(u.newModule.lessonIds) !== JSON.stringify(['ctiu-01', 'ctiu-02'])) bad('module lessonIds');
  if (!u.newModule.blurb || !u.newModule.labTitle) bad('module blurb/labTitle missing');
  if (!u.newModule.lab || u.newModule.lab.level !== 'L3' || u.newModule.lab.mode !== 'hunt') bad('module lab preset');

  if (u.sources.length < 8 || u.sources.length > 12) bad(`sources ${u.sources.length}`);
  for (const s of u.sources) if (!s.startsWith('https://')) bad(`source not https: ${s}`);

  console.log(fail === 0 ? 'STRUCTURE OK' : `STRUCTURE FAILURES: ${fail}`);
});
