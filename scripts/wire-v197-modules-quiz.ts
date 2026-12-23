// ============================================================
// v197 REMAINING WIRING — modules + KC quizzes.
// 1) Module lessonIds: the deepened modules gain their v197 lesson.
// 2) KC quizzes: 5 questions per v197 lesson into the quiz bank.
// Idempotent. Run once.
// ============================================================
import fs from 'node:fs'

// ---------------- 1. module lessonIds ----------------
// module id -> lesson id to append (after existing lessons in the module)
const MODULE_APPEND: Record<string, string> = {
  'net401-m1': 'net-19701', 'net401-m2': 'net-19702', 'net401-m3': 'net-19703',
  'net401-m4': 'net-19704', 'net401-m8': 'net-19705', 'net401-m10': 'net-19706',
  'net401-m11': 'net-19707', 'net401-m13': 'net-19708', 'net401-m14': 'net-19709',
  'soc101-m4': 'l1-19701', 'soc101-m5': 'l1-19702', 'soc101-m7': 'l1-19703',
  'soc101-m9': 'l1-19704', 'soc101-m16': 'l1-19705',
  'soc201-m1': 'l2-19702', 'soc201-m11': 'l2-19701',
  'soc301-m1': 'l3-19701', 'soc301-m4': 'l3-19702', 'soc301-m9': 'l3-19703',
  'cloud401-m1': 'cloud-19701', 'cloud401-m3': 'cloud-19702', 'cloud401-m5': 'cloud-19703',
  'cloud401-m6': 'cloud-19704', 'cloud401-m7': 'cloud-19705', 'cloud401-m8': 'cloud-19706',
  'cloud401-m11': 'cloud-19707',
  'det401-m5': 'det-19701', 'det401-m7': 'det-19702', 'det401-m8': 'det-19703',
  'cti401-m3': 'cti-19701',
}

const modFile = 'src/lib/soc/academy-modules.ts'
let msrc = fs.readFileSync(modFile, 'utf8')
let mpatched = 0
for (const [modId, lessonId] of Object.entries(MODULE_APPEND)) {
  if (msrc.includes(`'${lessonId}'`)) continue
  // find the module's lessonIds array and append
  const modIdx = msrc.indexOf(`id: '${modId}'`)
  if (modIdx === -1) { console.log(`  ✗ module not found: ${modId}`); continue }
  const liIdx = msrc.indexOf('lessonIds: [', modIdx)
  const closeIdx = msrc.indexOf(']', liIdx)
  const before = msrc.slice(liIdx, closeIdx)
  const needsComma = !before.trim().endsWith('[')
  const insertion = `${needsComma ? ',' : ''} '${lessonId}'`
  msrc = msrc.slice(0, closeIdx) + insertion + msrc.slice(closeIdx)
  mpatched++
}
fs.writeFileSync(modFile, msrc)
console.log(`modules: ${mpatched} lessonIds appended`)

// ---------------- 2. KC quizzes ----------------
// Generate the 5-question KC entries per v197 lesson, importing into the quiz bank.
// The questions are authored per lesson below (id = lesson id, 5 questions each).
const QUIZ_IMPORT = `import { V197_KC } from './academy-quiz-v197'`
const bankFile = 'src/lib/soc/academy-quiz-bank.ts'
let bsrc = fs.readFileSync(bankFile, 'utf8')
if (!bsrc.includes(QUIZ_IMPORT)) {
  bsrc = bsrc.replace("import { M0_QUIZZES } from './academy-m0'", `${QUIZ_IMPORT}\nimport { M0_QUIZZES } from './academy-m0'`)
  bsrc = bsrc.replace("  ...M0_QUIZZES,\n", "  ...M0_QUIZZES,\n  ...V197_KC,\n")
  fs.writeFileSync(bankFile, bsrc)
  console.log('quiz bank: import + merge added')
} else {
  console.log('quiz bank: already wired')
}
console.log('done — academy-quiz-v197.ts must exist next')
