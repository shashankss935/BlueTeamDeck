// ============================================================
// v195 FIX E3 — the last two rung mismatches:
//   · google-cybersec-cert (L1): 'Linux & SQL hands-on' cites
//     soc201-m4 (L2 Linux Investigations) and 'IR & playbook'
//     cites soc201-m9 (L2 Incident Scope) — an L1 cert pulling
//     L2 modules. soc101-m3/m16 cover the OS/scripting craft and
//     soc101-m7 covers IR at L1. Remap to the L1 modules.
//   · ccna (L1): 'Automation & Programmability' cites det401-m7
//     (Data Engineering for Detections — L3). net401-m15 (The
//     2026 Wire) covers the automation-era networking topics at
//     the course's level; remap.
// ============================================================
import fs from 'node:fs'

const src = fs.readFileSync('src/lib/soc/academy-cert-catalog.ts', 'utf8')
const REMAPS: Array<[string, string, string[], string[]]> = [
  ['google-cybersec-cert', 'Linux & SQL hands-on', ['soc101-m3', 'soc201-m4', 'soc101-m16'], ['soc101-m3', 'soc101-m16']],
  ['google-cybersec-cert', 'Incident response & playbook', ['soc101-m7', 'soc201-m9'], ['soc101-m7', 'soc101-m13']],
  ['ccna', 'Automation & Programmability', ['soc101-m16', 'det401-m7'], ['soc101-m16', 'net401-m15']],
]

let patched = 0
let out = src
for (const [slug, domain, oldMods, newMods] of REMAPS) {
  const oldLit = `modules: ['${oldMods.join("', '")}']`
  const nameIdx = out.indexOf(`name: '${domain}'`)
  if (nameIdx === -1) { console.log(`  ⚠ ${slug}: domain "${domain}" not found`); continue }
  const modsIdx = out.indexOf(oldLit, nameIdx)
  if (modsIdx === -1 || modsIdx > nameIdx + 400) { console.log(`  ⚠ ${slug} "${domain}": literal ${oldLit} not found after name`); continue }
  const newLit = `modules: ['${newMods.join("', '")}']`
  out = out.slice(0, modsIdx) + newLit + out.slice(modsIdx + oldLit.length)
  patched++
  console.log(`  ${slug} "${domain}": [${oldMods}] → [${newMods}]`)
}
fs.writeFileSync('src/lib/soc/academy-cert-catalog.ts', out)
console.log(`\nFIX E3: ${patched} domain remap(s)`)
