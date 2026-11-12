// Validator for SOC301_UPGRADE — structure, budgets, quiz integrity
import { SOC301_UPGRADE } from '../src/lib/soc/academy-upgrade/soc-301.ts'

const u = SOC301_UPGRADE
let fails = 0
const fail = (m: string) => { console.log('FAIL', m); fails++ }

// --- currency ---
const ids = Object.keys(u.currency)
if (ids.length !== 24) fail(`currency key count ${ids.length}`)
const want = Array.from({ length: 24 }, (_, i) => `l3-${String(i + 1).padStart(2, '0')}`)
for (const id of want) {
  if (!u.currency[id]) { fail(`missing currency ${id}`); continue }
  const b = u.currency[id]
  if (b.h !== '2026 reality check') fail(`currency ${id} h mismatch`)
  const L = b.md.length
  if (L < 450 || L > 800) fail(`currency ${id} md length ${L}`)
  if (/(^|\n)#{1,6} |\n[-*] |\n\d+\. |\|---/.test(b.md)) fail(`currency ${id} md has headings/bullets/tables`)
}
if (ids.some((k) => !want.includes(k))) fail(`unknown currency keys: ${ids.filter((k) => !want.includes(k)).join(',')}`)

// --- newLessons ---
const KC = ['Reconnaissance', 'Weaponization', 'Delivery', 'Exploitation', 'Installation', 'Command and Control', 'Actions on Objectives']
if (u.newLessons.length !== 2) fail(`newLessons ${u.newLessons.length}`)
for (const l of u.newLessons) {
  const tag = l.id
  if (!['l3u-01', 'l3u-02'].includes(l.id)) fail(`lesson id ${l.id}`)
  if (l.mins < 16 || l.mins > 24) fail(`${tag} mins ${l.mins}`)
  if (l.sections.length < 4 || l.sections.length > 6) fail(`${tag} sections ${l.sections.length}`)
  for (const s of l.sections) {
    if (s.md.length < 600 || s.md.length > 1100) fail(`${tag} section '${s.h}' md length ${s.md.length}`)
    if (/(^|\n)#{1,6} |\n[-*] |\n\d+\. |\|---/.test(s.md)) fail(`${tag} section '${s.h}' has headings/bullets/tables`)
  }
  if (l.tips.length < 4 || l.tips.length > 6) fail(`${tag} tips ${l.tips.length}`)
  if (l.objectives.length < 3 || l.objectives.length > 5) fail(`${tag} objectives ${l.objectives.length}`)
  const w = l.worked
  if (!w || w.steps.length < 6 || w.steps.length > 9) fail(`${tag} worked steps ${w?.steps.length}`)
  if (l.mistakes.length < 4 || l.mistakes.length > 6) fail(`${tag} mistakes ${l.mistakes.length}`)
  if (!l.practice?.guided || !l.practice?.challenge) fail(`${tag} practice`)
  if (!l.takeaway) fail(`${tag} takeaway`)
  if (!l.killChain?.length || l.killChain.some((k) => !KC.includes(k))) fail(`${tag} killChain ${l.killChain}`)
  // enrichment fields must be absent
  const enr = ['intro', 'prereqs', 'baseline', 'evidence', 'interview', 'refs', 'summary'] as const
  for (const e of enr) if ((l as Record<string, unknown>)[e] !== undefined) fail(`${tag} has enrichment field ${e}`)
}

// --- quiz integrity ---
const checkQ = (entryId: string, qs: { q: string; options: string[]; answer: number; explain: string; hint?: string }[], n: number) => {
  if (qs.length !== n) fail(`${entryId} questions ${qs.length}`)
  qs.forEach((q, i) => {
    if (q.options.length !== 4) fail(`${entryId} q${i + 1} options ${q.options.length}`)
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) fail(`${entryId} q${i + 1} answer ${q.answer}`)
    if (!q.explain) fail(`${entryId} q${i + 1} no explain`)
    for (const o of q.options) if (!o) fail(`${entryId} q${i + 1} empty option`)
  })
}
if (u.newQuiz.length !== 2) fail(`newQuiz ${u.newQuiz.length}`)
u.newQuiz.forEach((e) => checkQ(e.id, e.questions, 5))
checkQ(u.newRewind.id, u.newRewind.questions, 5)
if (u.newRewind.id !== 'soc301-m15') fail(`rewind id ${u.newRewind.id}`)

// --- module ---
const m = u.newModule
if (m.id !== 'soc301-m15') fail(`module id ${m.id}`)
if (m.title !== 'Hunting the 2026 Threat Pipeline') fail(`module title`)
if (JSON.stringify(m.lessonIds) !== JSON.stringify(['l3u-01', 'l3u-02'])) fail(`module lessonIds ${m.lessonIds}`)
if (!m.lab || m.lab.level !== 'L3' || m.lab.mode !== 'hunt' || m.lab.pathId !== 'academy-lab:soc301-m15') fail(`module lab ${JSON.stringify(m.lab)}`)
if (!m.labTitle || !m.blurb) fail(`module labTitle/blurb`)

// --- sources ---
if (u.sources.length < 8 || u.sources.length > 12) fail(`sources ${u.sources.length}`)
for (const s of u.sources) if (!s.startsWith('https://')) fail(`source not https: ${s}`)
if (new Set(u.sources).size !== u.sources.length) fail('duplicate sources')
if (u.trackCode !== 'SOC-301') fail(`trackCode ${u.trackCode}`)

console.log(fails ? `VALIDATION FAILED (${fails})` : 'VALIDATION PASSED')
console.log(`currency ${ids.length} | lessons ${u.newLessons.length} (${u.newLessons.map((l) => `${l.id}:${l.mins}m/${l.sections.length}sec`).join(', ')}) | quiz ${u.newQuiz.length} | rewindQ ${u.newRewind.questions.length} | sources ${u.sources.length}`)
