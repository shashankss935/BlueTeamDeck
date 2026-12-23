// v197 TRUE-DEPTH AUDIT — is "100% full coverage" real or cosmetic?
// For every cert domain: which modules it maps to, and do those modules'
// lessons actually TEACH the domain's topics? A domain mapped to a module
// whose lessons never touch the topic = fake coverage.
import { CERT_EXAMS, certCoverage } from '../src/lib/soc/academy-cert-catalog'
import { ACADEMY_MODULES, allModuleIds } from '../src/lib/soc/academy-modules'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'

// lesson id → lesson body text (title + objectives + sections + tips)
const LESSONS = new Map<string, { title: string; text: string }>()
for (const t of ACADEMY_TRACKS) {
  for (const l of t.lessons) {
    const parts: string[] = [l.title ?? '', (l.objectives ?? []).join(' ')]
    for (const s of l.sections ?? []) {
      parts.push(s.h ?? '', typeof s.body === 'string' ? s.body : JSON.stringify(s.body ?? ''))
    }
    parts.push((l.tips ?? []).join(' '))
    LESSONS.set(l.id, { title: l.title ?? '', text: parts.join(' ').toLowerCase() })
  }
}

// module → concatenated lesson text
const MODULE_TEXT = new Map<string, string>()
for (const [code, tx] of Object.entries(ACADEMY_MODULES)) {
  for (const m of tx.modules) {
    const t = m.lessonIds.map((id) => LESSONS.get(id)?.text ?? '').join(' ').toLowerCase()
    MODULE_TEXT.set(m.id, t)
  }
}

// topic → searchable keywords (drop filler words)
const STOP = new Set(['and', 'the', 'of', 'for', 'with', 'in', 'to', 'a', '&', 'basics', 'fundamentals'])
function keywords(topic: string): string[] {
  return topic.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w))
}

// a topic is taught by a module if ALL its keywords appear in the module text
function taughtBy(topic: string, moduleId: string): boolean {
  const text = MODULE_TEXT.get(moduleId) ?? ''
  const kws = keywords(topic)
  return kws.length > 0 && kws.every((k) => text.includes(k))
}

let fakeDomains = 0
const topicMisses: Array<{ cert: string; domain: string; topic: string; modules: string[] }> = []
for (const c of CERT_EXAMS) {
  for (const d of c.domains) {
    for (const topic of d.topics ?? []) {
      // any of the domain's modules teaching it counts
      const hit = d.modules.find((m) => taughtBy(topic, m))
      if (!hit) {
        fakeDomains++
        topicMisses.push({ cert: c.slug, domain: d.name, topic, modules: d.modules })
      }
    }
  }
}

console.log(`=== TRUE DEPTH: ${fakeDomains} topic(s) NOT verifiably taught ===`)
for (const x of topicMisses) console.log(`  ${x.cert} :: ${x.domain} :: "${x.topic}" → modules [${x.modules.join(',')}]`)

// ALSO: upgrade lessons with no KC quiz (they need quizzes wired)
const { trackExtras } = await import('../src/lib/soc/academy-modules')
console.log(`\n=== UPGRADE LESSONS: KC/rewind wiring ===`)
let noKc = 0
for (const t of ACADEMY_TRACKS) {
  for (const l of t.lessons) {
    if (/u-\d\d$/.test(l.id)) {
      const extras = trackExtras(t.code)
      const kcOk = l.kc != null || (extras?.kc?.[l.id] != null)
      if (!kcOk) { noKc++; console.log(`  ${l.id} "${l.title.slice(0, 50)}" — NO KC quiz`) }
    }
  }
}
if (!noKc) console.log('  all upgrade lessons carry KC quizzes')
console.log(`noKc=${noKc}`)
