// Micro-bench: pool.splice vs push-heavy recipient building
const N = 14
const USERNAMES = ['admin', 'jsmith', 'mrodriguez', 'svc_backup', 'deploy', 'root', 'awilson', 'svc_ldap', 'operator', 'svc_monitor', 'kchen', 'svc_cicd', 'npatel', 'rwong']
const t0 = Date.now()
for (let iter = 0; iter < 100_000; iter++) {
  const pool = [...USERNAMES]
  for (let i = 0; i < Math.min(N, pool.length); i++) {
    pool.splice(Math.floor(Math.random() * pool.length), 1)
  }
}
console.log('splice pattern 100k iters:', Date.now() - t0, 'ms')
const t1 = Date.now()
for (let iter = 0; iter < 100_000; iter++) {
  const set = new Set<number>()
  while (set.size < N && set.size < USERNAMES.length) set.add(Math.floor(Math.random() * USERNAMES.length))
}
console.log('set pattern 100k iters:', Date.now() - t1, 'ms')
