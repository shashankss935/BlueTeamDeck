// ============================================================
// v195 AUDIT B — cert catalog integrity (39 certs)
// For every cert: every domain module ref is a real module;
// every referenced module's track is in cert.tracks; rungs valid
// and distributed 10/19/10; drill topics are REAL topic strings
// of the source bank (server assembles domain-weighted by them);
// every track referenced exists.
// ============================================================
import { CERT_EXAMS } from '../src/lib/soc/academy-cert-catalog'
import { ACADEMY_MODULES, allModuleIds } from '../src/lib/soc/academy-modules'
import { BASE_BANKS } from '../src/lib/soc/academy-banks-server'

let issues = 0
const bad = (msg: string) => { issues++; console.log('  ✗ ' + msg) }

const realModules = new Set(allModuleIds())
const TRACK_OF_MODULE = new Map<string, string>()
for (const [code, tx] of Object.entries(ACADEMY_MODULES)) for (const m of tx.modules) TRACK_OF_MODULE.set(m.id, code)

// rung distribution check
const rungCount = { L1: 0, L2: 0, L3: 0 } as Record<string, number>

for (const cert of CERT_EXAMS) {
  const slug = cert.slug
  // 1. rung valid
  const rung = cert.readiness.level
  if (!rung || !['L1', 'L2', 'L3'].includes(rung)) bad(`${slug}: invalid rung ${rung}`)
  else rungCount[rung]++

  // 2. source is a real bank
  const src = cert.readiness.source
  const validSources = ['easy', 'medium', 'hard', 'wire', 'cloud', 'det', 'cti']
  if (!validSources.includes(src)) bad(`${slug}: invalid readiness source ${src}`)

  // 3. every domain module ref is real + its track is in cert.tracks
  for (const d of cert.domains) {
    for (const mid of d.modules) {
      if (!realModules.has(mid)) { bad(`${slug} domain "${d.name}": module ${mid} does not exist`); continue }
      const owner = TRACK_OF_MODULE.get(mid)!
      if (!cert.tracks.includes(owner)) bad(`${slug} domain "${d.name}": module ${mid} belongs to ${owner} but tracks=[${cert.tracks.join(',')}]`)
    }
    // 4. drill topics are real topics of the source bank
    const bankTopics = new Set((BASE_BANKS as Record<string, { questions: Array<{ topic: string }> }>)[src]?.questions.map((q) => q.topic) ?? [])
    for (const tp of d.topics ?? []) {
      if (!bankTopics.has(tp)) bad(`${slug} domain "${d.name}": topic "${tp}" not in bank "${src}"`)
    }
  }

  // 5. every referenced track exists
  for (const code of cert.tracks) if (!ACADEMY_MODULES[code]) bad(`${slug}: tracks entry ${code} is not a course`)
}

// 6. rung distribution
console.log(`rung distribution: L1=${rungCount.L1} L2=${rungCount.L2} L3=${rungCount.L3}`)
if (rungCount.L1 !== 10 || rungCount.L2 !== 19 || rungCount.L3 !== 10) bad(`rung distribution drifted: expected 10/19/10`)

// 7. every cert has at least one domain with real modules
for (const cert of CERT_EXAMS) {
  const covered = cert.domains.flatMap((d) => d.modules).filter((m) => realModules.has(m))
  if (!covered.length) bad(`${cert.slug}: no real module coverage at all`)
}

console.log(`\ncerts audited: ${CERT_EXAMS.length}`)
console.log(`AUDIT B: ${issues} issue(s)`)
process.exit(issues ? 1 : 0)
