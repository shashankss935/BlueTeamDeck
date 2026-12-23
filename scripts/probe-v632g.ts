// Is it buildAlert or toPublicAlert that costs? Decompose impossible-travel
import { ALERT_TEMPLATES, buildAlert } from '/home/z/my-project/src/lib/soc/shared/templates'
import { toPublicAlert, visibilityPolicy, setSeed } from '/home/z/my-project/src/lib/soc/shared/ids'
const key = 'impossible-travel'
const t = ALERT_TEMPLATES.find((x) => x.key === key)!
let builds = 0, tBuild = 0, tPub = 0
for (let seed = 1; seed <= 120; seed++) {
  setSeed(seed * 7919 + key.length)
  let t0 = Date.now()
  const a = buildAlert(t)
  tBuild += Date.now() - t0
  t0 = Date.now()
  for (const p of ['training', 'standard', 'realistic', 'interview'] as const) {
    const pub = toPublicAlert(a, visibilityPolicy(p))
    JSON.stringify(pub)
  }
  tPub += Date.now() - t0
  builds++
}
console.log(`buildAlert total: ${tBuild}ms | toPublicAlert+JSON total: ${tPub}ms | builds: ${builds}`)
