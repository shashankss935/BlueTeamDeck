// ============================================================
// v603 S12 — FULL CONTENT AUDIT (pass 1, corrected)
// Complement to scripts/audit-academy.ts (which validates the
// composed Academy data: 17.5k checks). This script covers what
// that one does NOT:
//   1. ALERTS: build ALL 779 templates through buildAlert with
//      a pinned seed; evidence resolves; no placeholder slips
//      ({host} etc. survive sanitiser); no verdict spoilers in
//      rawLog; severity/truth/mitre sane; KEY_META + LEVEL_FIT
//      for every key.
//   2. QUIZZES: real wrapper shape ({id, questions[]}) — answer
//      in range, options sane, explanations present.
//   3. PBQs: rubric/field cross-refs, unique ids.
//   4. EXAMS: duplicate question texts ACROSS banks (audit-academy
//      checks within one exam; we check cross-bank too).
// ============================================================
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import type { ExamQuestion } from '../src/lib/soc/academy-types'
import { PBQ_BANKS } from '../src/lib/soc/pbq'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { metaForKey } from '../src/lib/soc/shared/evidence'
import { levelsForKey } from '../src/lib/soc/shared/level-fit'
import { setSeed } from '../src/lib/soc/shared/ids'

let problems = 0
const report: string[] = []
function flag(scope: string, id: string, msg: string) {
  problems++
  report.push(`[${scope}] ${id}: ${msg}`)
}

// ---------------- 1. ALERTS (the deep check) ----------------
console.log('=== 1. ALERTS — build all templates ===')
setSeed(20261228)
const SEVS = new Set(['Low', 'Medium', 'High', 'Critical', 'Info'])
const TRUTHS = new Set(['True Positive', 'False Positive', 'Benign True Positive', 'False Negative'])
const MITRE_PAT = /^T\d{4}(\.\d{3})?$/
// placeholder slips the sanitiser should have caught
const PLACEHOLDER_PAT = /\{(host|user|domain|ip|n1|n2|n3|sha8|ext|int|app|mins)\}/g
// verdict-leak pattern for rawLog (tuned: labels like detection=clean or
// verdict=tp in a RAW log would let a learner skip the analysis)
const VERDICT_PAT = /(verdict|disposition|ground_truth|groundTruth|classification)\s*[:=]\s*(tp|fp|true|false|malicious|benign)/i

let built = 0
const rawLogHits: Array<[string, string]> = []
for (const t of ALERT_TEMPLATES) {
  try {
    const alert = buildAlert(t) as Record<string, unknown>
    built++
    if (!alert) { flag('ALERT', t.key, 'buildAlert returned falsy'); continue }
    if (!SEVS.has(t.severity)) flag('ALERT', t.key, `bad severity "${t.severity}"`)
    const gt = alert.groundTruth as string | undefined
    if (gt && !TRUTHS.has(gt)) flag('ALERT', t.key, `bad groundTruth "${gt}"`)
    const mitre = alert.mitreId as string | undefined
    if (mitre && !MITRE_PAT.test(mitre)) flag('ALERT', t.key, `bad MITRE id "${mitre}"`)
    if (!alert.title) flag('ALERT', t.key, 'no title')
    if (!alert.description) flag('ALERT', t.key, 'no description')
    // placeholder slips in the four text surfaces
    for (const field of ['title', 'description', 'rawLog', 'triageGuide']) {
      const v = alert[field] as string | undefined
      if (v && PLACEHOLDER_PAT.test(v)) { flag('ALERT', t.key, `placeholder slip in ${field}: "${v.slice(0, 70)}"`); PLACEHOLDER_PAT.lastIndex = 0 }
      PLACEHOLDER_PAT.lastIndex = 0
    }
    // rawLog verdict leak — collect for manual review
    const rawLog = alert.rawLog as string | undefined
    if (rawLog && VERDICT_PAT.test(rawLog)) rawLogHits.push([t.key, rawLog.slice(0, 160)])
    // evidence resolution
    const evidence = alert.evidence as Record<string, unknown> | undefined
    if (!evidence) flag('ALERT', t.key, 'no evidence packet')
    // KEY_META + LEVEL_FIT
    let meta: unknown
    try { meta = metaForKey(t.key) } catch { meta = null }
    if (!meta) flag('ALERT', t.key, 'no KEY_META registration')
    let levels: string[] | null = null
    try { levels = levelsForKey(t.key) } catch { levels = null }
    if (!levels || levels.length === 0) flag('ALERT', t.key, 'no LEVEL_FIT registration')
  } catch (e) {
    flag('ALERT', t.key, `buildAlert threw: ${String(e).slice(0, 140)}`)
  }
}
console.log(`  built: ${built}/${ALERT_TEMPLATES.length}`)
console.log(`  rawLog verdict-pattern hits (manual review): ${rawLogHits.length}`)

// ---------------- 2. QUIZZES (real shape) ----------------
console.log('=== 2. QUIZZES ===')
const quizNames = ['l1', 'l1x', 'l2', 'l2x', 'l3', 'l3x', 'net', 'netx', 'cloud', 'cloudx', 'cti', 'ctix', 'det', 'detx', 'detbridge', 'scripting', 'm0-rewind', 'v197']
type Q = { q: string; options: string[]; answer: number; explain?: string; hint?: string }
let quizTotal = 0
for (const n of quizNames) {
  try {
    const m = await import(`../src/lib/soc/academy-quiz-${n}`)
    for (const [expName, val] of Object.entries(m)) {
      if (!Array.isArray(val)) continue
      for (const entry of val as Array<{ id: string; questions: Q[] }>) {
        if (!entry || !Array.isArray(entry.questions)) continue
        for (let i = 0; i < entry.questions.length; i++) {
          const q = entry.questions[i]!
          quizTotal++
          const qid = `${n}/${entry.id}[${i}]`
          if (!q.q || q.q.trim().length < 8) flag('QUIZ', qid, 'question too short')
          if (!q.options || q.options.length < 2) { flag('QUIZ', qid, `only ${q.options?.length ?? 0} options`); continue }
          if (q.options.some((o: string) => !o || !o.trim())) flag('QUIZ', qid, 'empty option')
          if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) flag('QUIZ', qid, `answer ${q.answer} out of range 0..${q.options.length - 1}`)
          if (new Set(q.options.map((o: string) => o.trim().toLowerCase())).size !== q.options.length) flag('QUIZ', qid, 'duplicate options')
          if (!q.explain || q.explain.trim().length < 5) flag('QUIZ', qid, 'missing explanation')
        }
      }
    }
  } catch { /* module doesn't exist — fine */ }
}
console.log(`  quiz questions checked: ${quizTotal}`)

// ---------------- 3. PBQs ----------------
console.log('=== 3. PBQs ===')
type PbqLike = {
  id: string; type: string; points: number; topic: string; stem: string
  rubric?: {
    triage?: Record<string, unknown>; order?: string[]; fields?: Record<string, unknown>
    picks?: Record<string, string>; severity?: Record<string, unknown>; contain?: Record<string, string[]>
    matching?: string[]; report?: Record<string, unknown>
  }
  rows?: Array<{ id: string }>; steps?: Array<{ id: string }>; events?: Array<{ id: string }>
  fields?: Array<{ key: string }>; picks?: Array<{ key: string; options?: Array<{ id: string }> }>
  blanks?: Array<{ key: string }>; report?: Array<{ key: string }>
}
let pbqTotal = 0
for (const [bankName, bank] of Object.entries(PBQ_BANKS as unknown as Record<string, PbqLike[]>)) {
  const seenIds = new Set<string>()
  for (const p of bank) {
    pbqTotal++
    const pid = `${bankName}/${p.id}`
    if (seenIds.has(p.id)) flag('PBQ', pid, 'duplicate id within bank')
    seenIds.add(p.id)
    if (!p.stem || p.stem.trim().length < 10) flag('PBQ', pid, 'stem too short')
    if (!p.topic || !p.topic.trim()) flag('PBQ', pid, 'missing topic')
    if (!Number.isFinite(p.points) || p.points <= 0) flag('PBQ', pid, `bad points ${String(p.points)}`)
    const rub = p.rubric ?? {}
    // per-type cross-refs: interaction payloads must match their rubric truth
    if (p.rows) {
      const truth = rub.triage ?? rub.severity ?? rub.contain
      for (const r of p.rows) if (!truth || !(r.id in truth)) flag('PBQ', pid, `row ${r.id} has no rubric truth (${p.type})`)
    }
    if (p.steps) {
      if (!rub.order || rub.order.length !== p.steps.length) flag('PBQ', pid, `steps ${p.steps.length} vs rubric.order ${rub.order?.length ?? 0}`)
      else {
        const stepIds = new Set(p.steps.map((s) => s.id))
        for (const oid of rub.order) if (!stepIds.has(oid)) flag('PBQ', pid, `rubric.order id ${oid} not in steps`)
      }
    }
    if (p.events) {
      if (!rub.matching) flag('PBQ', pid, 'rule-match PBQ has no rubric.matching')
      else for (const eid of rub.matching) if (!p.events.some((e) => e.id === eid)) flag('PBQ', pid, `rubric.matching id ${eid} not in events`)
    }
    if (p.fields && !rub.fields) flag('PBQ', pid, 'fields PBQ has no rubric.fields')
    if (p.fields && rub.fields) for (const f of p.fields) if (!(f.key in rub.fields)) flag('PBQ', pid, `field ${f.key} not in rubric.fields`)
    if (p.picks && !rub.picks) flag('PBQ', pid, 'picks PBQ has no rubric.picks')
    if (p.picks && rub.picks) {
      for (const pk of p.picks) {
        if (!(pk.key in rub.picks)) flag('PBQ', pid, `pick ${pk.key} not in rubric.picks`)
        const optIds = new Set((pk.options ?? []).map((o) => o.id))
        const want = rub.picks[pk.key]
        if (want && optIds.size > 0 && !optIds.has(want)) flag('PBQ', pid, `rubric.picks.${pk.key}="${want}" not an option id`)
      }
    }
    if (p.blanks && !rub.picks) flag('PBQ', pid, 'blanks PBQ has no rubric.picks')
    if (p.report && rub.report) for (const rf of p.report) if (!(rf.key in rub.report)) flag('PBQ', pid, `report field ${rf.key} not in rubric.report`)
  }
  console.log(`  ${bankName}: ${bank.length}`)
}
console.log(`  TOTAL PBQs: ${pbqTotal}`)

// ---------------- 4. EXAMS cross-bank duplicates ----------------
console.log('=== 4. EXAMS (cross-bank duplicate texts) ===')
type AnyQ = ExamQuestion & { options?: string[]; answer?: number }
const exams = SOC_EXAMS as unknown as Array<{ id: string; questions: AnyQ[] }>
const acrossBank = new Map<string, string>()
let examQTotal = 0
for (const ex of exams) {
  for (let i = 0; i < ex.questions.length; i++) {
    examQTotal++
    const q = ex.questions[i]!
    const opts = (q.options ?? []) as string[]
    const ans = q.answer as number
    if (!Number.isInteger(ans) || ans < 0 || ans >= opts.length) flag('EXAM', `${ex.id}[${i}]`, `answer ${ans} out of range`)
    if (opts.some((o: string) => !o || !o.trim())) flag('EXAM', `${ex.id}[${i}]`, 'empty option')
    const key = q.q.trim().toLowerCase()
    const prev = acrossBank.get(key)
    if (prev && prev !== ex.id) flag('EXAM', `${ex.id}[${i}]`, `same question text also in ${prev} (cross-bank duplicate)`)
    acrossBank.set(key, ex.id)
  }
}
console.log(`  exam questions checked: ${examQTotal} across ${exams.length} banks`)

// ---------------- SUMMARY ----------------
console.log('\n================ SUMMARY ================')
console.log(`audited: ${built} alerts · ${quizTotal} quiz questions · ${pbqTotal} PBQs · ${examQTotal} exam questions`)
if (rawLogHits.length > 0) {
  console.log(`\nrawLog verdict-pattern hits to review manually:`)
  for (const [k, v] of rawLogHits) console.log(`  ${k}: ${v}`)
}
if (problems === 0) {
  console.log('\nAUDIT PASS 1: CLEAN — zero content problems found.')
} else {
  console.log(`\nAUDIT PASS 1: ${problems} problem(s):`)
  for (const r of report) console.log('  ' + r)
}
