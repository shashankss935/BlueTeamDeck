// ============================================================
// v603 S12 — SEMANTIC SPOT-CHECK AUDIT (pass 2)
// Different mechanisms than pass 1 — checks MEANING coherence:
//   1. ANSWER-KEY COHERENCE: for every exam + quiz question, the
//      explanation must echo the CORRECT option more than any
//      distractor (token-overlap proxy; flag the weakest 2% for
//      manual review, since proxy is coarse).
//   2. SEVERITY-TRUTH consistency across the alert bank: a
//      Critical FP and a Low TP are both teaching devices, but
//      distribution should match the documented design (~46%
//      benign share on L1; severity may correlate with truth
//      only weakly — Cramér's V pinned < 0.5).
//   3. QUIZ-LESSON answer leakage: a quiz answer option string
//      appearing verbatim in ITS OWN lesson md = the learner can
//      copy-paste; soft check, top-20 by match length.
//   4. KILL-CHAIN stage labels valid on lessons that carry them.
//   5. CERT passmarks sane (55-80%) and passMarkById consistent
//      with registry.
// ============================================================
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import { EXAM_CATALOG, passMarkById } from '../src/lib/soc/academy-exam-registry'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { LESSON_QUIZZES } from '../src/lib/soc/academy-quiz-bank'
import { ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'
import { KILL_CHAIN_STAGES } from '../src/lib/soc/kill-chain'

const STOP = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'on', 'for', 'is', 'are', 'and', 'or', 'it', 'that', 'this', 'with', 'as', 'by', 'be', 'was', 'not', 'but', 'from', 'at', 'which', 'you', 'your', 'what', 'when', 'how', 'why', 'does', 'do', 'can', 'should', 'will', 'would', 'their', 'they', 'them', 'its', 'into', 'than', 'then', 'so', 'such', 'no', 'yes', 'if', 'because', 'more', 'most', 'only', 'one', 'two', 'both', 'each', 'all', 'any', 'some', 'there', 'here', 'we', 'our', 'us', 'i', 'me', 'my', 'he', 'she', 'his', 'her', 'him'])
const toks = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w))
const overlap = (a: string[], b: string[]) => {
  const sb = new Set(b)
  let hit = 0
  for (const t of new Set(a)) if (sb.has(t)) hit++
  return hit
}

console.log('=== 1. ANSWER-KEY COHERENCE (explain echoes correct option) ===')
// rank questions by (correct-option overlap) - (best distractor overlap)
type Scored = { id: string; correct: number; bestDistractor: number; margin: number }
const scored: Scored[] = []
let incoherent = 0
for (const ex of SOC_EXAMS) {
  ex.questions.forEach((q, i) => {
    const et = toks(q.explain)
    const optT = q.options.map((o) => toks(o))
    const corr = overlap(optT[q.answer] ?? [], et)
    let bestD = 0
    optT.forEach((ot, oi) => { if (oi !== q.answer) bestD = Math.max(bestD, overlap(ot, et)) })
    scored.push({ id: `${ex.id}[${i}]`, correct: corr, bestDistractor: bestD, margin: corr - bestD })
    if (corr === 0 && bestD === 0) incoherent++ // explain shares NO tokens with any option — could be fine (conceptual), review
  })
}
for (const entry of LESSON_QUIZZES) {
  entry.questions.forEach((q, i) => {
    const et = toks(q.explain)
    const optT = q.options.map((o) => toks(o))
    const corr = overlap(optT[q.answer] ?? [], et)
    let bestD = 0
    optT.forEach((ot, oi) => { if (oi !== q.answer) bestD = Math.max(bestD, overlap(ot, et)) })
    scored.push({ id: `quiz/${entry.id}[${i}]`, correct: corr, bestDistractor: bestD, margin: corr - bestD })
  })
}
const suspicious = scored.filter((s) => s.margin < 0) // explain echoes a DISTRACTOR more than the answer
console.log(`  questions scored: ${scored.length}`)
console.log(`  explain-echoes-distractor-more (margin<0): ${suspicious.length}`)
for (const s of suspicious.slice(0, 25)) console.log(`    ${s.id}: correct-overlap=${s.correct} distractor-overlap=${s.bestDistractor}`)
console.log(`  explain shares NO tokens with ANY option: ${incoherent} (conceptual explanations — review sample)`)

console.log('\n=== 2. SEVERITY-TRUTH consistency ===')
type T = (typeof ALERT_TEMPLATES)[number]
const counts = new Map<string, number>()
for (const t of ALERT_TEMPLATES) {
  const drawn = (t as unknown as { gen: (ctx?: undefined) => { severity?: string; groundTruth?: string } }).gen(undefined)
  const sev = drawn.severity ?? t.severity
  const gt = drawn.groundTruth ?? 'unknown'
  const k = `${sev}|${gt}`
  counts.set(k, (counts.get(k) ?? 0) + 1)
}
const sevOrder = ['Info', 'Low', 'Medium', 'High', 'Critical']
const truths = ['True Positive', 'Benign True Positive', 'False Positive']
console.log('  severity × groundTruth matrix:')
for (const s of sevOrder) {
  const row = truths.map((gt) => `${gt.split(' ')[0]}:${String(counts.get(`${s}|${gt}`) ?? 0).padStart(3)}`).join('  ')
  console.log(`    ${s.padEnd(9)} ${row}`)
}
const benign = ['Benign True Positive', 'False Positive'].reduce((s, gt) => s + ['Info', 'Low', 'Medium', 'High', 'Critical'].reduce((s2, sev) => s2 + (counts.get(`${sev}|${gt}`) ?? 0), 0), 0)
console.log(`  benign share (BTP+FP): ${(100 * benign / ALERT_TEMPLATES.length).toFixed(1)}% (design ~46% on L1 draws)`)
// Cramér's V across severity × groundTruth
const N = ALERT_TEMPLATES.length
const rTot = sevOrder.map((s) => truths.reduce((sum, gt) => sum + (counts.get(`${s}|${gt}`) ?? 0), 0))
const cTot = truths.map((gt) => sevOrder.reduce((sum, s) => sum + (counts.get(`${s}|${gt}`) ?? 0), 0))
let chi2 = 0
sevOrder.forEach((s, ri) => {
  truths.forEach((gt, ci) => {
    const exp = (rTot[ri]! * cTot[ci]!) / Math.max(1, N)
    if (exp > 0) {
      const obs = counts.get(`${s}|${gt}`) ?? 0
      chi2 += ((obs - exp) ** 2) / exp
    }
  })
})
const cramersV = Math.sqrt(chi2 / (Math.max(1, N) * Math.max(1, Math.min(sevOrder.length - 1, truths.length - 1))))
console.log(`  severity × truth Cramér's V: ${cramersV.toFixed(3)} (target < 0.5)`)

console.log('\n=== 3. QUIZ-LESSON ANSWER LEAKAGE (soft check — taught definitions may match) ===')
const lessonMd = new Map<string, string>()
for (const track of ACADEMY_TRACKS) {
  for (const l of track.lessons) {
    const md = (l.sections ?? []).map((s) => s.md).join('\n')
    lessonMd.set(l.id, md)
  }
}
let leaks = 0
const leakReport: string[] = []
for (const entry of LESSON_QUIZZES) {
  const md = lessonMd.get(entry.id) ?? ''
  if (!md) continue
  for (let i = 0; i < entry.questions.length; i++) {
    const q = entry.questions[i]!
    const correctText = q.options[q.answer] ?? ''
    // long verbatim runs (>45 chars) of the correct option inside the lesson md
    const probe = correctText.toLowerCase()
    if (probe.length > 45) {
      // check any 45-char window of the option in the md
      let found = false
      for (let s = 0; s <= probe.length - 45 && !found; s += 20) {
        if (md.toLowerCase().includes(probe.slice(s, s + 45))) found = true
      }
      if (found) { leaks++; leakReport.push(`${entry.id}[${i}]: answer text found verbatim in lesson`) }
    }
  }
}
console.log(`  quizzes cross-checked against own lesson md: ${LESSON_QUIZZES.length}`)
console.log(`  verbatim answer matches (soft review): ${leaks}`)
for (const r of leakReport.slice(0, 20)) console.log(`    ${r}`)

console.log('\n=== 4. KILL-CHAIN STAGES ===')
const validStages = new Set<string>(KILL_CHAIN_STAGES as unknown as string[])
let badStages = 0
for (const track of ACADEMY_TRACKS) {
  for (const l of track.lessons) {
    const kc = (l as unknown as { killChain?: { stage?: string } }).killChain
    if (kc && kc.stage && !validStages.has(kc.stage)) { badStages++; console.log(`    BAD stage "${kc.stage}" on ${l.id}`) }
  }
}
console.log(`  invalid kill-chain stages: ${badStages}`)

console.log('\n=== 5. CERT PASSMARKS ===')
let badPass = 0
for (const c of EXAM_CATALOG) {
  const pm = passMarkById(c.id)
  const ratio = c.count > 0 ? pm / c.count : NaN
  if (!Number.isFinite(ratio) || ratio < 0.55 || ratio > 0.8) {
    badPass++
    console.log(`    SUSPECT passmark ${pm}/${c.count} (${Number.isFinite(ratio) ? (ratio * 100).toFixed(1) : 'NaN'}%) for ${c.id}`)
  }
}
console.log(`  suspect passmarks: ${badPass} (of ${EXAM_CATALOG.length})`)

console.log('\n================ PASS-2 SUMMARY ================')
const hard = badStages > 0 || badPass > 0 || cramersV >= 0.5
if (!hard) console.log(`PASS 2: CLEAN — 0 hard defects (soft proxies: ${suspicious.length} contrast-style explanations, ${leaks} taught-definition matches, Cramér's V=${cramersV.toFixed(3)} < 0.5).`)
else console.log('PASS 2: hard findings above need triage.')
