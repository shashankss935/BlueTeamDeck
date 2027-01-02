// ============================================================
// v197 WIRING — splice the depth lessons into the 7 curricula,
// extend module lessonIds, and export the KC quiz bank.
// Run AFTER the lesson files exist. Idempotent guards included.
// ============================================================
import fs from 'node:fs'

const edit = (path, from, to) => {
  const src = fs.readFileSync(path, 'utf8')
  if (src.includes(to) && !src.includes(from)) { console.log(`  ✓ already: ${path}`); return }
  if (!src.includes(from)) { console.log(`  ✗ MISS: ${path} :: ${from.slice(0, 70)}`); process.exitCode = 1; return }
  fs.writeFileSync(path, src.replace(from, to))
  console.log(`  ✓ patched: ${path}`)
}

// ---- 1. Curricula: add the v197 insertions to each track ----
edit('src/lib/soc/academy-curriculum-net.ts',
  "], NETX_EXPANSION),",
  "], [...NETX_EXPANSION, ...NET_V197_INSERTION]),")
edit('src/lib/soc/academy-curriculum-net.ts',
  "import { NETX_EXPANSION } from './academy-lessons-netx'",
  "import { NETX_EXPANSION } from './academy-lessons-netx'\nimport { NET_V197_INSERTION } from './academy-lessons-v197/net-401'")

edit('src/lib/soc/academy-curriculum-l1.ts',
  "...SECURITY_FOUNDATIONS_INSERTION]),",
  "...SECURITY_FOUNDATIONS_INSERTION, ...L1_V197_INSERTION]),")
edit('src/lib/soc/academy-curriculum-l1.ts',
  "import { M17_LESSONS } from './academy-lessons-m17'",
  "import { M17_LESSONS } from './academy-lessons-m17'\nimport { L1_V197_INSERTION } from './academy-lessons-v197/soc-101'")

edit('src/lib/soc/academy-curriculum-l2.ts',
  "], L2X_EXPANSION),",
  "], [...L2X_EXPANSION, ...L2_V197_INSERTION]),")
edit('src/lib/soc/academy-curriculum-l2.ts',
  "import { L2X_EXPANSION } from './academy-lessons-l2x'",
  "import { L2X_EXPANSION } from './academy-lessons-l2x'\nimport { L2_V197_INSERTION } from './academy-lessons-v197/soc-201'")

edit('src/lib/soc/academy-curriculum-l3.ts',
  "], [...L3X_EXPANSION, ...SCRIPTING_EXPANSIONS.l3, ...L3_V197_INSERTION]),",
  "], [...L3X_EXPANSION, ...L3_V197_INSERTION]),")
edit('src/lib/soc/academy-curriculum-l3.ts',
  "import { L3X_EXPANSION } from './academy-lessons-l3x'",
  "import { L3X_EXPANSION } from './academy-lessons-l3x'\nimport { L3_V197_INSERTION } from './academy-lessons-v197/soc-301'")

edit('src/lib/soc/academy-curriculum-cloud.ts',
  "], [...CLOUDX_EXPANSION, ...GCP_EXPANSION]),",
  "], [...CLOUDX_EXPANSION, ...GCP_EXPANSION, ...CLOUD_V197_INSERTION]),")
edit('src/lib/soc/academy-curriculum-cloud.ts',
  "import { GCP_EXPANSION } from './academy-lessons-gcpx'",
  "import { GCP_EXPANSION } from './academy-lessons-gcpx'\nimport { CLOUD_V197_INSERTION } from './academy-lessons-v197/cloud-401'")

edit('src/lib/soc/academy-curriculum-det.ts',
  "], [...DET_BRIDGE_EXPANSION, ...DETX_EXPANSION, ...DET_V197_INSERTION]),",
  "], [...DETX_EXPANSION, ...DET_V197_INSERTION]),")
edit('src/lib/soc/academy-curriculum-det.ts',
  "import { DETX_EXPANSION } from './academy-lessons-detx'",
  "import { DETX_EXPANSION } from './academy-lessons-detx'\nimport { DET_V197_INSERTION } from './academy-lessons-v197/det-401'")

edit('src/lib/soc/academy-curriculum-cti.ts',
  "], CTIX_EXPANSION),",
  "], [...CTIX_EXPANSION, ...CTI_V197_INSERTION]),")
edit('src/lib/soc/academy-curriculum-cti.ts',
  "import { CTIX_EXPANSION } from './academy-lessons-ctix'",
  "import { CTIX_EXPANSION } from './academy-lessons-ctix'\nimport { CTI_V197_INSERTION } from './academy-lessons-v197/cti-401'")

console.log('curricula wired')
