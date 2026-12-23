// hex-count report: for each file in the v105 ALLOWED map + all failing files,
// print worktree count vs allowed, so the allowlist update is exact.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dir, '..', 'src', 'components')
const HEX = /#[0-9a-fA-F]{6}\b/g

const files = [
  'soc/aar-view.tsx',
  'soc/terminal-view.tsx',
  'soc/link-analysis/palette.ts',
  'soc/link-analysis/graph-canvas.tsx',
  'soc/network-view.tsx',
  'soc/intel-view.tsx',
  'soc/hunt-view.tsx',
  'soc/triage-view.tsx',
  'soc/training/scenario-workspace.tsx',
  'soc/link-analysis/inspector.tsx',
  'soc/link-analysis/entity-rail.tsx',
  'soc/interaction.tsx',
  'soc/bits.tsx',
  'soc/career-view.tsx',
  'soc/dashboard-view.tsx',
  'soc/detections-view.tsx',
  'soc/link-analysis/index.tsx',
  'soc/vulns-view.tsx',
]

for (const rel of files) {
  const src = readFileSync(join(ROOT, rel), 'utf8')
  const n = (src.match(HEX) ?? []).length
  console.log(`${rel}: ${n}`)
}
