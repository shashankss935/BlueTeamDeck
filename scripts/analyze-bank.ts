// Analyze the interview banks: track × difficulty matrix per level,
// so the round-plan redesign can guarantee "basics of everything".
import { BANKS, HANDS_ON_BANKS } from '../src/lib/soc/interview-bank'

const DIFFS = ['basic', 'intermediate', 'advanced'] as const

for (const lvl of ['L1', 'L2', 'L3'] as const) {
  console.log(`\n=== ${lvl} knowledge bank (${BANKS[lvl].length} questions) ===`)
  const tracks = [...new Set(BANKS[lvl].map((q) => q.track))]
  for (const t of tracks) {
    const qs = BANKS[lvl].filter((q) => q.track === t)
    const byD = DIFFS.map((d) => `${d[0]}:${qs.filter((q) => q.difficulty === d).length}`).join(' ')
    console.log(`  ${t.padEnd(18)} ${byD}  total=${qs.length}`)
  }
  const b = DIFFS.map((d) => `${d}=${BANKS[lvl].filter((q) => q.difficulty === d).length}`).join(' ')
  console.log(`  TOTAL ${b}`)

  console.log(`--- ${lvl} hands-on bank (${HANDS_ON_BANKS[lvl].length} cases) ---`)
  const hTracks = [...new Set(HANDS_ON_BANKS[lvl].map((q) => q.track))]
  for (const t of hTracks) {
    const qs = HANDS_ON_BANKS[lvl].filter((q) => q.track === t)
    const byD = DIFFS.map((d) => `${d[0]}:${qs.filter((q) => q.difficulty === d).length}`).join(' ')
    console.log(`  ${t.padEnd(18)} ${byD}  total=${qs.length}`)
  }
}
