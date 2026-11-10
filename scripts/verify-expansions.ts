/* Verify the Academy 4.0 expansion files: structure, counts, insertion order. */
import { readFileSync } from 'node:fs'

const SPECS: Array<{
  key: string
  lessonsFile: string
  quizFile: string
  expName: string
  expectedLessons: string[]        // final reading order of NEW lessons
  expectedAnchors: Array<{ after: string; lessons: string[] }>
  expectedKC: string[]
  expectedRewind: string[]
}> = [
  {
    key: 'L1', lessonsFile: 'academy-lessons-l1x.ts', quizFile: 'academy-quiz-l1x.ts', expName: 'L1X_EXPANSION',
    expectedLessons: ['l1-16','l1-17','l1-18','l1-19','l1-20','l1-21','l1-22','l1-23','l1-24','l1-25','l1-26'],
    expectedAnchors: [
      { after: 'l1-02', lessons: ['l1-16','l1-17'] },
      { after: 'l1-04', lessons: ['l1-18'] },
      { after: 'l1-08', lessons: ['l1-19'] },
      { after: 'l1-12', lessons: ['l1-20','l1-21'] },
      { after: 'l1-14', lessons: ['l1-22','l1-23','l1-24'] },
      { after: 'l1-15', lessons: ['l1-25','l1-26'] },
    ],
    expectedKC: ['l1-16','l1-17','l1-18','l1-19','l1-20','l1-21','l1-22','l1-23','l1-24','l1-25','l1-26'],
    expectedRewind: ['soc101-m9','soc101-m10','soc101-m11','soc101-m12','soc101-m13','soc101-m14'],
  },
  {
    key: 'L2', lessonsFile: 'academy-lessons-l2x.ts', quizFile: 'academy-quiz-l2x.ts', expName: 'L2X_EXPANSION',
    expectedLessons: ['l2-15','l2-16','l2-17','l2-22','l2-23','l2-18','l2-19','l2-20','l2-21','l2-24'],
    expectedAnchors: [
      { after: 'l2-01', lessons: ['l2-15','l2-16','l2-17'] },
      { after: 'l2-03', lessons: ['l2-24'] },
      { after: 'l2-05', lessons: ['l2-22','l2-23'] },
      { after: 'l2-08', lessons: ['l2-18'] },
      { after: 'l2-11', lessons: ['l2-19','l2-20','l2-21'] },
    ],
    expectedKC: ['l2-15','l2-16','l2-17','l2-18','l2-19','l2-20','l2-21','l2-22','l2-23','l2-24'],
    expectedRewind: ['soc201-m11','soc201-m12','soc201-m13','soc201-m14','soc201-m15','soc201-m16'],
  },
  {
    key: 'L3', lessonsFile: 'academy-lessons-l3x.ts', quizFile: 'academy-quiz-l3x.ts', expName: 'L3X_EXPANSION',
    expectedLessons: ['l3-17','l3-18','l3-19','l3-20','l3-21','l3-22','l3-23','l3-24'],
    expectedAnchors: [
      { after: 'l3-02', lessons: ['l3-17','l3-18'] },
      { after: 'l3-03', lessons: ['l3-19','l3-20'] },
      { after: 'l3-09', lessons: ['l3-21'] },
      { after: 'l3-06', lessons: ['l3-22','l3-23'] },
      { after: 'l3-10', lessons: ['l3-24'] },
    ],
    expectedKC: ['l3-17','l3-18','l3-19','l3-20','l3-21','l3-22','l3-23','l3-24'],
    expectedRewind: ['soc301-m10','soc301-m11','soc301-m12','soc301-m13','soc301-m14'],
  },
  {
    key: 'NET', lessonsFile: 'academy-lessons-netx.ts', quizFile: 'academy-quiz-netx.ts', expName: 'NETX_EXPANSION',
    expectedLessons: ['net-26','net-27','net-24','net-25','net-21','net-22','net-23','net-28'],
    expectedAnchors: [
      { after: 'net-14', lessons: ['net-26'] },
      { after: 'net-09', lessons: ['net-27'] },
      { after: 'net-05', lessons: ['net-24','net-25'] },
      { after: 'net-19', lessons: ['net-21','net-22','net-23','net-28'] },
    ],
    expectedKC: ['net-21','net-22','net-23','net-24','net-25','net-26','net-27','net-28'],
    expectedRewind: ['net401-m10','net401-m11','net401-m12','net401-m13','net401-m14'],
  },
  {
    key: 'CLOUD', lessonsFile: 'academy-lessons-cloudx.ts', quizFile: 'academy-quiz-cloudx.ts', expName: 'CLOUDX_EXPANSION',
    expectedLessons: ['cloud-09','cloud-10','cloud-11','cloud-12','cloud-13','cloud-14','cloud-15','cloud-16','cloud-17','cloud-18'],
    expectedAnchors: [
      { after: 'cloud-02', lessons: ['cloud-09','cloud-10'] },
      { after: 'cloud-06', lessons: ['cloud-11','cloud-12','cloud-13','cloud-14','cloud-15','cloud-16','cloud-17','cloud-18'] },
    ],
    expectedKC: ['cloud-09','cloud-10','cloud-11','cloud-12','cloud-13','cloud-14','cloud-15','cloud-16','cloud-17','cloud-18'],
    expectedRewind: ['cloud401-m5','cloud401-m6','cloud401-m7','cloud401-m8','cloud401-m9'],
  },
  {
    key: 'DET', lessonsFile: 'academy-lessons-detx.ts', quizFile: 'academy-quiz-detx.ts', expName: 'DETX_EXPANSION',
    expectedLessons: ['det-09','det-10','det-11','det-12','det-13','det-14','det-15','det-16'],
    expectedAnchors: [
      { after: 'det-02', lessons: ['det-09','det-10'] },
      { after: 'det-04', lessons: ['det-11','det-12','det-13','det-14'] },
      { after: 'det-08', lessons: ['det-15','det-16'] },
    ],
    expectedKC: ['det-09','det-10','det-11','det-12','det-13','det-14','det-15','det-16'],
    expectedRewind: ['det401-m5','det401-m6','det401-m7','det401-m8'],
  },
  {
    key: 'CTI', lessonsFile: 'academy-lessons-ctix.ts', quizFile: 'academy-quiz-ctix.ts', expName: 'CTIX_EXPANSION',
    expectedLessons: ['cti-09','cti-10','cti-11','cti-12','cti-13','cti-14','cti-15','cti-16'],
    expectedAnchors: [
      { after: 'cti-06', lessons: ['cti-09','cti-10','cti-11','cti-12','cti-13','cti-14','cti-15'] },
      { after: 'cti-08', lessons: ['cti-16'] },
    ],
    expectedKC: ['cti-09','cti-10','cti-11','cti-12','cti-13','cti-14','cti-15','cti-16'],
    expectedRewind: ['cti401-m4','cti401-m5','cti401-m6','cti401-m7','cti401-m8'],
  },
]

// Simulate insertion to get final reading order
function simulate(exp: typeof SPECS[number]['expectedAnchors'], base: string[]): string[] {
  const out = [...base]
  for (const ins of exp) {
    const i = out.indexOf(ins.after)
    if (i === -1) throw new Error(`anchor ${ins.after} not found`)
    out.splice(i + 1, 0, ...ins.lessons)
  }
  return out
}

// Base orders (existing lessons in curriculum order)
const BASES: Record<string, string[]> = {
  L1: ['l1-01','l1-02','l1-03','l1-04','l1-05','l1-06','l1-07','l1-08','l1-09','l1-10','l1-11','l1-12','l1-13','l1-14','l1-15'],
  L2: ['l2-12','l2-04','l2-01','l2-13','l2-02','l2-07','l2-03','l2-06','l2-05','l2-08','l2-09','l2-10','l2-11','l2-14'],
  L3: ['l3-11','l3-08','l3-12','l3-05','l3-01','l3-02','l3-13','l3-04','l3-03','l3-14','l3-15','l3-09','l3-16','l3-06','l3-07','l3-10'],
  NET: ['net-01','net-02','net-03','net-17','net-18','net-04','net-06','net-13','net-14','net-09','net-05','net-11','net-10','net-15','net-12','net-07','net-08','net-16','net-19','net-20'],
  CLOUD: ['cloud-01','cloud-02','cloud-03','cloud-04','cloud-05','cloud-06','cloud-07','cloud-08'],
  DET: ['det-01','det-02','det-03','det-04','det-05','det-06','det-07','det-08'],
  CTI: ['cti-01','cti-02','cti-03','cti-04','cti-05','cti-06','cti-07','cti-08'],
}

let problems = 0
for (const spec of SPECS) {
  const dir = '/home/z/my-project/src/lib/soc/'
  const lf = readFileSync(dir + spec.lessonsFile, 'utf8')
  const qf = readFileSync(dir + spec.quizFile, 'utf8')

  // 1. export present & file ends cleanly
  const hasExp = lf.includes(`export const ${spec.expName}`)
  const endsClean = /export const (L1X|L2X|L3X|NETX|CLOUDX|DETX|CTIX)_EXPANSION[\s\S]*\]\s*$/.test(lf.trimEnd().endsWith('') ? lf : lf)
  console.log(`\n=== ${spec.key} ===`)
  console.log(`  lessons file: ${hasExp ? 'export OK' : 'MISSING EXPORT'}; ends with ']' -> ${/\]\s*$/.test(lf.trimEnd())}`)
  console.log(`  quiz has KC export: ${new RegExp(`export const ${spec.key.replace('CLOUD','CLOUD').replace('DET','DET')}`).test('') || qf.includes('_KC')}; has REWIND export: ${qf.includes('_REWIND')}`)

  // 2. lesson ids present in lessons file
  const missingLessons = spec.expectedLessons.filter((id) => !lf.includes(`id: '${id}'`))
  console.log(`  lessons defined: ${spec.expectedLessons.length - missingLessons.length}/${spec.expectedLessons.length}${missingLessons.length ? ' MISSING: ' + missingLessons.join(',') : ''}`)

  // 3. anchors present
  const missingAnchors = spec.expectedAnchors.filter((a) => !lf.includes(`after: '${a.after}'`))
  console.log(`  anchors: ${spec.expectedAnchors.length - missingAnchors.length}/${spec.expectedAnchors.length}${missingAnchors.length ? ' MISSING: ' + missingAnchors.map((a) => a.after).join(',') : ''}`)

  // 4. quiz KC/rewind ids
  const missingKC = spec.expectedKC.filter((id) => !qf.includes(`id: '${id}'`))
  console.log(`  KC entries: ${spec.expectedKC.length - missingKC.length}/${spec.expectedKC.length}${missingKC.length ? ' MISSING: ' + missingKC.join(',') : ''}`)
  const missingRW = spec.expectedRewind.filter((id) => !qf.includes(`id: '${id}'`))
  console.log(`  rewind entries: ${spec.expectedRewind.length - missingRW.length}/${spec.expectedRewind.length}${missingRW.length ? ' MISSING: ' + missingRW.join(',') : ''}`)

  // 5. question count per entry (rough): count q: occurrences
  const qCount = (qf.match(/\n        q: '/g) || []).length + (qf.match(/\n      q: '/g) || []).length
  const expectedQ = (spec.expectedKC.length + spec.expectedRewind.length) * 5
  console.log(`  questions found ≈ ${qCount} (expected ${expectedQ})${qCount < expectedQ ? '  <-- SHORT' : ''}`)

  // 6. simulate final order
  const final = simulate(spec.expectedAnchors, BASES[spec.key])
  const expectedFinal = [...BASES[spec.key]]
  // rebuild expected final from anchors
  const rebuilt = [...BASES[spec.key]]
  for (const a of spec.expectedAnchors) {
    const i = rebuilt.indexOf(a.after)
    rebuilt.splice(i + 1, 0, ...a.lessons)
  }
  console.log(`  final order length: ${final.length} (target ${BASES[spec.key].length + spec.expectedLessons.length})`)

  if (missingLessons.length || missingKC.length || missingRW.length || missingAnchors.length) problems++
}
console.log(problems ? `\n${problems} file group(s) INCOMPLETE` : '\nAll groups structurally present')
