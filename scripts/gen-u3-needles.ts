// Regenerate scripts/u3-answer-needles.txt from the live server-only
// answer data (run from the repo root):
//   bun /home/z/my-project/scripts/gen-u3-needles.ts
// tests/upgrade-quiz-bundle-leak-u3.test.ts fails when the file drifts
// out of sync — regenerate after ANY quiz/check/bank content change.
import { writeFileSync } from 'node:fs'
import { UPGRADE_QUIZZES, UPGRADE_REWINDS } from '/home/z/my-project/src/lib/soc/academy-upgrade/quizzes'
import { walkthroughCheck } from '/home/z/my-project/src/lib/soc/walkthrough-checks'
import { WALKTHROUGH_TOPICS } from '/home/z/my-project/src/lib/soc/walkthrough'
import { SOC_EXAMS } from '/home/z/my-project/src/lib/soc/academy-exams'
// v213 (A1): the PBQ banks — rubric slices + explanations are server-only
// grading truth; the sync test mirrors this block, keep them identical.
import { PBQ_BANKS } from '/home/z/my-project/src/lib/soc/pbq'

const needles: string[] = []
for (const entry of [...UPGRADE_QUIZZES, ...UPGRADE_REWINDS]) {
  for (const q of entry.questions) needles.push(q.explain.slice(0, 60))
}
for (const t of WALKTHROUGH_TOPICS) {
  needles.push(walkthroughCheck(t.id, 1, 'ALR-1').explain.slice(0, 60))
}
// U3 follow-up: the 7 exam banks (1550 questions) also leaked via the
// cert-drills wing — their explanations must stay out of client chunks.
// (caseFile text is NOT a needle: it legitimately ships with GET exam.)
for (const exam of SOC_EXAMS) {
  for (const q of exam.questions) {
    if (q.explain) needles.push(q.explain.slice(0, 60))
  }
}
// v213 (A1): PBQ rubric mid-slices + explanations (mirrors the sync test
// exactly — same slice math, same fields)
for (const bank of Object.values(PBQ_BANKS)) {
  for (const p of bank) {
    const rubricText = JSON.stringify(p.rubric)
    needles.push(rubricText.slice(Math.floor(rubricText.length / 3), Math.floor(rubricText.length / 3) + 60))
    needles.push(p.explain.slice(0, 60))
  }
}
// LESSON CONTENT (curriculum/lesson/enrich modules) is client-visible by
// design — a needle that verbatim-duplicates lesson prose can never be
// kept out of the bundle and is NOT a leak. Filter those out so the scan
// stays meaningful (a real re-import of a bank module still trips it:
// the quiz/bank modules are not content modules).
import { readdirSync, readFileSync, statSync } from 'node:fs'
const CONTENT_RE = /academy-(curriculum|lessons|enrich|lesson-insert|enrichment)[-.]/
const contentBlob = readdirSync('/home/z/my-project/src/lib/soc')
  .filter((n) => CONTENT_RE.test(n) && n.endsWith('.ts'))
  .map((n) => readFileSync(`/home/z/my-project/src/lib/soc/${n}`, 'utf8'))
  .join('\n')
const raw = needles.length
// dedupe identical slices first (mirrors the test's Map dedupe — a
// duplicate needle adds no scan power)
const unique = [...new Set(needles)]
const kept = unique.filter((n) => !contentBlob.includes(n))
console.log(`raw needles: ${raw}, unique: ${unique.length}, after lesson-content overlap filter: ${kept.length}`)
const header = `# U3 answer-key bundle-scan needles — DO NOT hand-edit (regenerate:\n# bun /home/z/my-project/scripts/gen-u3-needles.ts)\n# One distinctive 60-char slice of every answer-key explanation:\n# upgrade-lesson KC banks + module assessments + guided-walk checks\n# + the 7 exam banks (1550 questions) that leaked via cert-drills\n# + the PBQ banks' rubric mid-slices + explanations (v213 A1).\n# Needles that verbatim-duplicate client-visible LESSON CONTENT are\n# filtered out (not leaks — see the generator header).\n`
writeFileSync('/home/z/my-project/scripts/u3-answer-needles.txt', header + kept.join('\n') + '\n')
console.log(`wrote ${kept.length} needles`)
