// ============================================================
// v196 FIX — two blueprint domains carried zero module refs
// (they rendered an empty 'Taught in' line on the new Cert Drills
// card, and the coverage chips understated the cert):
//   · ccna-automation 'Cisco Platforms (DevNet)' — platform
//     APIs/automation on network gear ≈ net401-m8 (Network
//     Detection and Visibility) + net401-m14 (Flow Analytics and
//     NDR Operations): both chapters are the programmable-plane
//     surface of the wire course.
//   · jncia-junos 'Junos fundamentals' — device CLI/ops basics ≈
//     net401-m1 (architecture + packet fundamentals) + net401-m11
//     (Active Validation and Packet Craft — hands-on device-plane
//     work).
// After the remap, re-derive the two certs' tracks (prune to
// module owners — the v195 invariant).
// ============================================================
import fs from 'node:fs'

const src = fs.readFileSync('src/lib/soc/academy-cert-catalog.ts', 'utf8')
// [slug, domain, exact old modules array, new modules]
const REMAPS: Array<[string, string, string[], string[]]> = [
  ['ccna-automation', 'Cisco Platforms (DevNet)', [], ['net401-m8', 'net401-m14']],
  ['jncia-junos', 'Junos fundamentals', [], ['net401-m1', 'net401-m11']],
]

let out = src
let patched = 0
for (const [slug, domain, oldMods, newMods] of REMAPS) {
  // the empty literal is `modules: []`
  const oldLit = oldMods.length ? `modules: ['${oldMods.join("', '")}']` : 'modules: []'
  const nameIdx = out.indexOf(`name: '${domain}'`)
  if (nameIdx === -1) { console.log(`  ⚠ ${slug}: domain "${domain}" not found`); continue }
  const modsIdx = out.indexOf(oldLit, nameIdx)
  if (modsIdx === -1 || modsIdx > nameIdx + 400) { console.log(`  ⚠ ${slug} "${domain}": literal ${oldLit} not found after name`); continue }
  const newLit = `modules: ['${newMods.join("', '")}']`
  out = out.slice(0, modsIdx) + newLit + out.slice(modsIdx + oldLit.length)
  patched++
  console.log(`  ${slug} "${domain}": ${oldLit} → [${newMods.join(',')}]`)
}
fs.writeFileSync('src/lib/soc/academy-cert-catalog.ts', out)
console.log(`FIX: ${patched} remap(s)`)
