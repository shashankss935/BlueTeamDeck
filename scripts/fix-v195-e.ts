// ============================================================
// v195 FIX E — rung-appropriate domain mapping for 4 L3 certs.
//
// The v194 test caught SOC-101 carrying L3 certs: ccd/osda/
// securityx/gced have blueprint domains (report writing, log &
// SIEM analysis, GRC, defense-in-depth, hardening) pointing at
// SOC-101 modules — wrong-tier mappings from the original
// catalog. Remap each to the module that ACTUALLY teaches that
// domain at the cert's level:
//   · cyberdefenders-ccd "Report writing"        soc101-m5 → soc201-m1 (Investigation Methodology — scoping + documenting findings) + soc301-m2 (reporting hypotheses)
//   · offsec-osda      "Log & SIEM analysis"    soc101-m11 → soc201-m12 (Investigation Query Craft) + soc301-m7 (SPL and KQL)
//   · securityx        "Governance, Risk & Compliance" soc101-m9 → det401-m8 (Content Governance at Scale) + soc301-m9 (Detection Tuning and Coverage — risk-managed content)
//   · gced             "Defense-in-depth architecture" soc101-m9 → net401-m2 (Addressing, Routing and Security Architecture) + soc301-m8 (Detection Engineering)
//   · gced             "Endpoint & network hardening"  soc101-m3 → soc301-m4 (Advanced Endpoint Hunting and Forensics) + net401-m2
//   · gced             "IDS/IPS & SIEM ops"     soc101-m11 → soc201-m12 (Investigation Query Craft) + soc301-m7 (SPL and KQL)
// Then re-derive the affected certs' tracks from their modules.
// ============================================================
import fs from 'node:fs'

const src = fs.readFileSync('src/lib/soc/academy-cert-catalog.ts', 'utf8')
const REMAPS: Array<[string, string, string[], string[]]> = [
  // [slug, domain name, old modules, new modules]
  ['cyberdefenders-ccd', 'Report writing', ['soc101-m5'], ['soc201-m1', 'soc301-m2']],
  ['offsec-osda', 'Log & SIEM analysis', ['soc101-m11'], ['soc201-m12', 'soc301-m7']],
  ['securityx', 'Governance, Risk & Compliance', ['soc101-m9'], ['det401-m8', 'soc301-m9']],
  ['gced', 'Defense-in-depth architecture', ['soc101-m9'], ['net401-m2', 'soc301-m8']],
  ['gced', 'Endpoint & network hardening', ['soc101-m3'], ['soc301-m4', 'net401-m2']],
  ['gced', 'IDS/IPS & SIEM ops', ['soc101-m11'], ['soc201-m12', 'soc301-m7']],
]

let patched = 0
let out = src
for (const [slug, domain, oldMods, newMods] of REMAPS) {
  const oldLit = `modules: ['${oldMods.join("', '")}']`
  // find the domain block: search for the domain name then the next modules line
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
console.log(`\nFIX E: ${patched} domain remap(s)`)
