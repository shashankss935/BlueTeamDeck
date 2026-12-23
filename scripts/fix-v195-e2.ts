// ============================================================
// v195 FIX E2 — the exact module arrays from the live catalog
// (they already pair each SOC-101 module with an L2/L3 module).
// Replace the SOC-101 entry in each of the five domain arrays
// with the proper tier-appropriate partner:
// ============================================================
import fs from 'node:fs'

const src = fs.readFileSync('src/lib/soc/academy-cert-catalog.ts', 'utf8')
// [slug, domain, exact old array, exact new array]
const REMAPS: Array<[string, string, string[], string[]]> = [
  ['cyberdefenders-ccd', 'Report writing', ['soc101-m5', 'soc201-m12'], ['soc201-m1', 'soc201-m12']],
  ['offsec-osda', 'Log & SIEM analysis', ['soc101-m11', 'soc301-m7'], ['soc201-m12', 'soc301-m7']],
  ['gced', 'Defense-in-depth architecture', ['net401-m2', 'soc101-m9'], ['net401-m2', 'soc301-m8']],
  ['gced', 'Endpoint & network hardening', ['net401-m8', 'soc101-m3'], ['net401-m8', 'soc301-m4']],
  ['gced', 'IDS/IPS & SIEM ops', ['net401-m13', 'soc101-m11'], ['net401-m13', 'soc201-m12']],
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
console.log(`\nFIX E2: ${patched} domain remap(s)`)
