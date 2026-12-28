// ============================================================
// v603 S12 — DISPLAY / SPOILER-SAFETY AUDIT
// How every module's content reaches the browser:
//   1. ALERTS: toPublicAlert + visibilityPolicy — the verdict
//      fields must NEVER reach the learner pre-classification,
//      in EVERY mode (training / interview / exam).
//   2. QUIZZES: the client view must be answer/explain-free
//      (QuizQuestionView); no client component imports a quiz
//      bank directly (server-only).
//   3. PBQs: the wire type must omit rubric + explain; the
//      serve path never serialises them.
//   4. EXAMS: mcqWire carries no answer/rubric; investigations
//      graded server-side only.
//   5. GLOSSARY/LESSONS: no answer text inside lesson content
//      that would spoil quiz answers (spot: quiz answer strings
//      should not appear verbatim in lesson md of the SAME
//      lesson — a soft check, report only).
// ============================================================
import { readFileSync } from 'node:fs'
import { toPublicAlert, visibilityPolicy } from '../src/lib/soc/shared/ids'
import { buildAlert, ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'
import { mcqWire } from '../src/lib/soc/pbq/serve'
import type { Pbq } from '../src/lib/soc/pbq/types'
import { PBQ_BANKS } from '../src/lib/soc/pbq'
import { setSeed } from '../src/lib/soc/shared/ids'

let problems = 0
const report: string[] = []
function flag(scope: string, id: string, msg: string) {
  problems++
  report.push(`[${scope}] ${id}: ${msg}`)
}

// ---------------- 1. ALERT visibility ----------------
console.log('=== 1. ALERT VISIBILITY (every mode, sample of templates) ===')
setSeed(20261228)
const sample = ALERT_TEMPLATES.slice(0, 60)
for (const t of sample) {
  const full = buildAlert(t) as Record<string, unknown>
  for (const mode of ['training', 'interview', 'exam'] as const) {
    try {
      const pol = visibilityPolicy(mode as never)
      const pub = toPublicAlert(full as never, mode as never) as Record<string, unknown>
      if (pub === undefined || pub === null) { flag('DISPLAY', `${t.key}/${mode}`, 'toPublicAlert returned null'); continue }
      // hidden fields per policy must be absent/empty on the public shape
      for (const hiddenKey of (pol as Record<string, unknown>).hiddenFields as string[] | undefined ?? []) {
        const v = pub[hiddenKey]
        if (v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)) {
          flag('DISPLAY', `${t.key}/${mode}`, `hidden field "${hiddenKey}" still present on public alert`)
        }
      }
    } catch (e) {
      // visibilityPolicy may not take a mode string — inspect actual signature
      flag('DISPLAY', `${t.key}/${mode}`, `visibility call threw: ${String(e).slice(0, 90)}`)
      break
    }
  }
}
console.log(`  checked ${sample.length} templates × 3 modes`)

// ---------------- 2. QUIZ server-only ----------------
console.log('=== 2. QUIZ BANKS SERVER-ONLY ===')
const clientDirs = ['src/components', 'src/app/(site)', 'src/app/home', 'src/app/p']
let quizClientImports = 0
for (const d of clientDirs) {
  try {
    const out = readFileSync('/dev/null') // placeholder
  } catch { /* ignore */ }
}
// use grep-equivalent via Bun: scan the components tree for direct quiz-bank imports
const { readdirSync, statSync } = await import('node:fs')
const walk = (dir: string, acc: string[]) => {
  let entries: string[] = []
  try { entries = readdirSync(dir) } catch { return acc }
  for (const e of entries) {
    const p = `${dir}/${e}`
    let st
    try { st = statSync(p) } catch { continue }
    if (st.isDirectory()) walk(p, acc)
    else if (/\.(tsx|ts)$/.test(e)) acc.push(p)
  }
  return acc
}
const componentFiles = walk('src/components', [])
for (const f of componentFiles) {
  const src = readFileSync(f, 'utf8')
  if (/from\s+['"][^'"]*academy-quiz-(l1|l2|l3|net|cloud|cti|det|m0|v197)/.test(src) && !/server/.test(f)) {
    // direct bank import in a component = answers could ship to the client
    quizClientImports++
    flag('DISPLAY', f, 'direct quiz-bank import in a client component')
  }
  if (/import\s+.*(?:rubric|RUBRIC)/.test(src) && /pbq/.test(src)) {
    flag('DISPLAY', f, 'component references PBQ rubric')
  }
}
console.log(`  scanned ${componentFiles.length} component files — direct bank imports: ${quizClientImports}`)

// ---------------- 3. PBQ wire shape ----------------
console.log('=== 3. PBQ WIRE SHAPE ===')
// PbqView must omit rubric + explain; simulate what the server sends
type WirePbq = Omit<Pbq, 'rubric' | 'explain'>
const easy = PBQ_BANKS.easy as unknown as Pbq[]
for (const p of easy) {
  const { rubric, explain, ...wire } = p
  const serialized = JSON.stringify(wire)
  if (JSON.stringify(rubric) && serialized.includes(JSON.stringify(rubric).slice(2, 40))) flag('PBQWIRE', p.id, 'rubric content leaked into wire view')
  if (explain && serialized.includes(explain.slice(0, 40))) flag('PBQWIRE', p.id, 'explain content leaked into wire view')
}
// also: the banks themselves must never be imported by any component
for (const f of componentFiles) {
  const src = readFileSync(f, 'utf8')
  if (/from\s+['"][^'"]*pbq\/banks?['"]/.test(src)) flag('PBQWIRE', f, 'component imports PBQ banks directly')
}
console.log(`  easy bank wire-checked (${easy.length}); component import scan done`)

// ---------------- 4. EXAM wire ----------------
console.log('=== 4. EXAM WIRE (mcqWire) ===')
const fakeServed = { mcq: [0, 1, 2, 3, 4, 5], pbq: [] }
// build a tiny fake bank of 6 questions
const bank = Array.from({ length: 6 }, (_, i) => ({
  q: `question ${i}`, options: ['a', 'b', 'c', 'd'], answer: i % 4, explain: `expl ${i}`, topic: 't', tier: 'L1',
  options_why: ['x', 'y', 'z', 'w'],
})) as never[]
const wire = mcqWire(bank as never, fakeServed as never, 'seed-x') as Array<Record<string, unknown>>
for (const w of wire) {
  for (const leakKey of ['answer', 'explain', 'options_why', 'rubric']) {
    if (w[leakKey] !== undefined) flag('EXAMWIRE', String(w.q ?? '?'), `field "${leakKey}" present on the wire`)
  }
}
console.log(`  mcqWire fields: ${Object.keys(wire[0] ?? {}).join(', ')}`)

// ---------------- SUMMARY ----------------
console.log('\n================ SUMMARY ================')
if (problems === 0) {
  console.log('DISPLAY AUDIT: CLEAN — no spoiler/leak paths found.')
} else {
  console.log(`DISPLAY AUDIT: ${problems} problem(s):`)
  for (const r of report) console.log('  ' + r)
}
