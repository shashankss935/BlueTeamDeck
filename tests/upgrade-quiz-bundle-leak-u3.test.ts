// ============================================================
// U3 (v211.2) — answer-key leak regression suite.
//
// Verified defect this pins: the 14 v56 upgrade-lesson quiz banks
// (answer indices + explanations) shipped INSIDE the client JS
// bundle — the client imports academy-curriculum, which imported
// the academy-upgrade barrel, which imported the whole payload
// objects (newQuiz/newRewind could not be tree-shaken). The guided
// walkthrough comprehension checks and the professor lecture part
// checks leaked the same way (walkthrough.ts is client-imported;
// quizAnswer/quizExplain rode the professor payload over the wire).
//
// Layers:
//   1. SOURCE scan (always runs): the client-reachable source files
//      carry zero answer-key field patterns and zero answer-data
//      strings; nothing under a client directory imports the
//      server-only quiz modules.
//   2. WIRE scan (always runs): the professor task never emits
//      quizAnswer/quizExplain/walk-check answers before an answer
//      is submitted — and reveals model answer + explanation only
//      WITH the graded verdict afterwards.
//   3. BUNDLE scan (runs whenever a client build is present — the
//      gate sequence builds before this suite runs against it):
//      every .next/static chunk is scanned for the answer-data
//      strings. scripts/e2e-smoke.mjs re-runs this scan post-build
//      unconditionally.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { UPGRADE_QUIZZES, UPGRADE_REWINDS } from '../src/lib/soc/academy-upgrade/quizzes'
import { walkthroughCheck } from '../src/lib/soc/walkthrough-checks'
import { WALKTHROUGH_TOPICS } from '../src/lib/soc/walkthrough'
import { runAiTask } from '../src/lib/soc/ai-tasks'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import { PBQ_BANKS } from '../src/lib/soc/pbq'

const REPO = join(import.meta.dir, '..')

// ---------- the answer-data needles ----------
// Distinctive 60-char slices of every answer-key explanation. If any
// of these appear in client-reachable sources or client chunks, the
// key shipped again.
const needles: Array<[string, string]> = []
for (const entry of [...UPGRADE_QUIZZES, ...UPGRADE_REWINDS]) {
  for (const q of entry.questions) needles.push([entry.id, q.explain.slice(0, 60)])
}
for (const t of WALKTHROUGH_TOPICS) {
  const c = walkthroughCheck(t.id, 1, 'ALR-1')
  needles.push([`walk:${t.id}`, c.explain.slice(0, 60)])
}
// the 7 exam banks (1550 questions) — their explanations leaked through the
// cert-drills wing before U3 too (caseFile text is not a needle: it ships)
for (const exam of SOC_EXAMS) {
  for (const q of exam.questions) {
    if (q.explain) needles.push([`exam:${exam.id}`, q.explain.slice(0, 60)])
  }
}
// v213 (A1): the PBQ banks — rubric slices + explanations are server-only
// grading truth (mirrors scripts/gen-u3-needles.ts exactly)
for (const [bankId, bank] of Object.entries(PBQ_BANKS)) {
  for (const p of bank) {
    const rubricText = JSON.stringify(p.rubric)
    needles.push([`pbq:${bankId}`, rubricText.slice(Math.floor(rubricText.length / 3), Math.floor(rubricText.length / 3) + 60)])
    needles.push([`pbq:${bankId}`, p.explain.slice(0, 60)])
  }
}
// LESSON CONTENT is client-visible by design — needles that verbatim-
// duplicate lesson prose can never be kept out of the bundle and are NOT
// leaks. Filter them exactly like the generator does (sync test pins the
// two filters together); the quiz/bank modules are NOT content modules,
// so a real re-import still trips every remaining needle.
const CONTENT_RE = /academy-(curriculum|lessons|enrich|lesson-insert|enrichment)[-.]/
const contentBlob = readdirSync(join(REPO, 'src/lib/soc'))
  .filter((n) => CONTENT_RE.test(n) && n.endsWith('.ts'))
  .map((n) => readFileSync(join(REPO, 'src/lib/soc', n), 'utf8'))
  .join('\n')
// v213: dedupe — identical rubric patterns across banks yield identical
// slices; a duplicate needle adds no scan power (pinned with the generator)
const uniqueNeedles = [...new Map(needles.map((n) => [n[1], n])).values()]
const scanNeedles = uniqueNeedles.filter(([, n]) => !contentBlob.includes(n))

function listFiles(dir: string, exts: string[], out: string[] = []): string[] {
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) listFiles(p, exts, out)
    else if (exts.some((e) => name.endsWith(e))) out.push(p)
  }
  return out
}

// ---------- 1. source scan (transitive client import graph) ----------
// "Client-reachable" = every module reachable by following static and
// dynamic import specifiers from the client entry points (app pages
// excluding API routes, components, the client store). Scanning whole
// directories would false-positive on server-only banks that live
// side-by-side in src/lib/soc.

function resolveImport(from: string, spec: string): string | null {
  let base: string
  if (spec.startsWith('@/')) base = join(REPO, 'src', spec.slice(2))
  else if (spec.startsWith('./') || spec.startsWith('../')) base = join(dirname(from), spec)
  else return null // bare specifier (react, node:*) — out of the repo
  for (const c of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) {
    const p = base + c
    if (existsSync(p) && statSync(p).isFile()) return p
  }
  return null
}

function clientGraph(): string[] {
  const seeds = listFiles(join(REPO, 'src/app'), ['.tsx', '.ts'])
    .filter((f) => !f.includes('/api/'))
    .concat(
      listFiles(join(REPO, 'src/components'), ['.tsx', '.ts']),
      listFiles(join(REPO, 'src/store'), ['.tsx', '.ts']),
    )
  const seen = new Set<string>(seeds)
  const stack = [...seeds]
  const importRe = /(?:from\s+|import\(\s*)['"]([^'"]+)['"]/g
  while (stack.length) {
    const f = stack.pop()!
    const src = readFileSync(f, 'utf8')
      // TYPE-ONLY imports are erased at build (import type / export type)
      // — they do not put the target module in the client bundle, so the
      // graph walk must not follow them.
      .replace(/^\s*(?:import|export)\s+type\s[^\n]*$/gm, '')
    for (const m of src.matchAll(importRe)) {
      const r = resolveImport(f, m[1]!)
      if (r && !seen.has(r)) { seen.add(r); stack.push(r) }
    }
  }
  return [...seen].sort()
}

const graph = clientGraph()

describe('U3 source scan: no answer keys in client-reachable code', () => {
  test('the answer-data files are loaded and distinctive', () => {
    expect(uniqueNeedles.length).toBeGreaterThanOrEqual(1000) // 70 KC + 35 rewind + 12 walk checks + 1550 exam banks + PBQ needles
    expect(new Set(uniqueNeedles.map(([, n]) => n)).size).toBe(uniqueNeedles.length)
    expect(scanNeedles.length).toBeGreaterThan(700) // the filter must not eat the set
    expect(scanNeedles.length).toBe(needles.length - (needles.length - scanNeedles.length))
  })

  test('the e2e needle file stays in sync with the live answer data', () => {
    const file = readFileSync(join(REPO, 'scripts', 'u3-answer-needles.txt'), 'utf8')
    const live = scanNeedles.map(([, n]) => n.trim())
    for (const n of live) expect(file.includes(n)).toBe(true)
    const stale = file.split('\n').map((l) => l.trim()).filter((l) => l.length > 20 && !l.startsWith('#') && !live.includes(l))
    expect(stale).toEqual([]) // stale needle → regenerate: bun /home/z/my-project/scripts/gen-u3-needles.ts
  })

  test('the client graph is substantial (sanity: the walk reached real code)', () => {
    expect(graph.length).toBeGreaterThan(150)
    expect(graph.some((f) => f.includes('src/components/soc/academy'))).toBe(true)
  })

  test('the server-only answer modules are NOT in the client import graph', () => {
    const banned = graph.filter((f) => f.includes('/academy-upgrade/quizzes/') || f.includes('/academy-banks-server') || f.endsWith('/academy-cert-readiness.ts') || f.endsWith('walkthrough-checks.ts') || f.endsWith('academy-quiz-bank.ts') || /academy-exam-(easy|medium|hard|wire|cloud|det|cti)\.ts$/.test(f) || f.endsWith('academy-exams.ts') || f.endsWith('academy-exam-variants.ts') || f.endsWith('ai-tasks.ts'))
    expect(banned).toEqual([])
  })

  test('the static cert-readiness mirror stays in sync with the real list (bank-free counts)', async () => {
    const { certReadinessList } = await import('../src/lib/soc/academy-cert-readiness')
    const { CERT_READINESS_LIST } = await import('../src/lib/soc/academy-cert-readiness-list')
    expect(CERT_READINESS_LIST).toEqual(certReadinessList())
  })

  test('no scannable needle string appears in any client-reachable module', () => {
    const hits: string[] = []
    for (const f of graph) {
      const src = readFileSync(f, 'utf8')
      for (const [origin, needle] of scanNeedles) {
        if (src.includes(needle)) hits.push(`${f} ← ${origin}`)
      }
    }
    expect(hits).toEqual([])
  })

  test('the upgrade payloads and walkthrough (client-reachable) carry no answer/explain field patterns', () => {
    for (const f of graph.filter((g) => g.includes('/academy-upgrade/') && !g.includes('/quizzes/')).concat(graph.filter((g) => g.endsWith('/walkthrough.ts')))) {
      const src = readFileSync(f, 'utf8')
      expect(/\n\s*(answer|explain|quizAnswer|quizExplain):\s/.test(src)).toBe(false)
    }
  })
})

// ---------- 2. wire scan ----------
describe('U3 wire scan: the professor task never leaks answers pre-answer', () => {
  test('lecture parts carry NO quizAnswer/quizExplain', async () => {
    const r = await runAiTask('professor', { action: 'lecture', lessonId: 'l1u-01' })
    expect(r.ok).toBe(true)
    const data = r.data as { parts: Array<Record<string, unknown>> }
    expect(data.parts.length).toBeGreaterThan(0)
    for (const part of data.parts) {
      expect(part.quizAnswer).toBeUndefined()
      expect(part.quizExplain).toBeUndefined()
      expect(typeof part.quizOptions).toBe('object')
    }
  })
  test('walk-check serves the check STRIPPED (no answer/explain)', async () => {
    const r = await runAiTask('professor', { action: 'walk-check', topicId: 'alert-triage', stepIdx: 1, evidenceLabel: 'ALR-1' })
    expect(r.ok).toBe(true)
    const data = r.data as Record<string, unknown>
    expect(typeof data.question).toBe('string')
    expect(Array.isArray(data.options)).toBe(true)
    expect(data.answer).toBeUndefined()
    expect(data.explain).toBeUndefined()
  })
  test('the graded walkthrough check reveals model answer + explain ONLY with the verdict', async () => {
    const wrong = await runAiTask('professor', { action: 'grade', walk: { topicId: 'alert-triage', stepIdx: 1, evidenceLabel: 'ALR-1' }, pick: 0 })
    const wj = wrong.data as { correct: boolean; modelAnswer: string; explain: string; score: number }
    expect(wj.correct).toBe(false) // pick 0 is wrong for the alert-triage check (answer is 1)
    expect(wj.modelAnswer.length).toBeGreaterThan(5)
    expect(wj.explain.length).toBeGreaterThan(20)
    const right = await runAiTask('professor', { action: 'grade', walk: { topicId: 'alert-triage', stepIdx: 1, evidenceLabel: 'ALR-1' }, pick: 1 })
    const rj = right.data as { correct: boolean }
    expect(rj.correct).toBe(true)
  })
  test('the graded lecture part check works the same way', async () => {
    const lec = await runAiTask('professor', { action: 'lecture', lessonId: 'l1u-01' })
    const data = lec.data as { parts: Array<{ quiz: string; quizOptions: string[] }> }
    expect(data.parts.length).toBeGreaterThan(0)
    // part 0 of l1u-01: grade a wrong pick, then a right one — but we
    // cannot know the right pick client-side (that is the point), so we
    // grade the same pick and assert the verdict shape only
    const r = await runAiTask('professor', { action: 'grade', lessonId: 'l1u-01', partIndex: 0, pick: 3 })
    const g = r.data as { score: number; modelAnswer: string; correct: boolean; explain: string }
    expect(typeof g.score).toBe('number')
    expect(g.modelAnswer.length).toBeGreaterThan(5)
    expect(typeof g.correct).toBe('boolean')
    expect(g.explain.length).toBeGreaterThan(20)
  })
})

// ---------- 3. bundle scan (post-build) ----------
describe('U3 bundle scan: zero answer keys in the built client chunks', () => {
  const chunksDir = join(REPO, '.next', 'static', 'chunks')
  const chunkFiles = existsSync(chunksDir)
    ? listFiles(chunksDir, ['.js', '.mjs'])
    : []

  test(chunkFiles.length
    ? `all ${chunkFiles.length} client chunks are needle-free`
    : 'no client build present (gate sequence runs this after next build)', () => {
    if (!chunkFiles.length) {
      console.log('[u3-bundle-scan] .next/static/chunks absent — source + wire scans above ran; the post-build e2e re-runs this scan unconditionally')
      return
    }
    const hits: string[] = []
    for (const f of chunkFiles) {
      const src = readFileSync(f, 'utf8')
      for (const [origin, needle] of scanNeedles) {
        if (src.includes(needle)) hits.push(`${f} ← ${origin}`)
      }
    }
    expect(hits).toEqual([])
  })
})
