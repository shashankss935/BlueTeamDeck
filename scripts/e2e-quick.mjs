// quick e2e on the running upgraded stack
const base = 'http://127.0.0.1:3000'
const checks = [
  ['GET', '/api/v1/health'],
  ['GET', '/api/soc/state'],
  ['GET', '/api/soc/metrics'],
  ['GET', '/api/soc/academy/taskroom?lesson=m0-01'],
  ['GET', '/api/soc/world-watch'],
  ['GET', '/api/soc/intel/lookup?q=example.com'],
]
let pass = 0
for (const [m, p] of checks) {
  const r = await fetch(base + p)
  console.log(r.status === 200 ? 'PASS' : 'FAIL', m, p, r.status)
  if (r.status === 200) pass++
}
console.log(`${pass}/${checks.length}`)
