// v60 P1.10 live determinism spot-check:
//   1. same SOC_SESSION_SEED twice -> the first N alerts must match.
//   2. two DEFAULT (unseeded) boots -> fresh crypto seed per session,
//      the streams must DIFFER (variety-preserving, revised P1.3).
// (Full same-seed determinism is unit-tested in v60-rng-tz + security
// regression suites; this proves the ENGINE wiring respects the seed —
// the unit tests cannot catch a path that still reads Math.random.)
import { io } from 'socket.io-client'

const PORT = 3904
const SEED = '424242'
const N = 14          // alerts to compare
const WAIT_MS = 45_000

async function bootOnce(tag: string, seed?: string): Promise<string[]> {
  const proc = Bun.spawn(['bun', 'mini-services/soc-engine/index.ts'], {
    env: {
      ...process.env,
      ...(seed ? { SOC_SESSION_SEED: seed } : { SOC_SESSION_SEED: '' }),
      SOC_ENGINE_PORT: String(PORT),
      SOC_ALLOW_INSECURE_DEV: '1',
      SOC_PLATFORM_URL: 'http://127.0.0.1:1/nowhere',
    },
    stdout: 'ignore', stderr: 'ignore',
  })
  // wait for the port
  for (let i = 0; i < 40; i++) {
    await Bun.sleep(250)
    try { await fetch(`http://127.0.0.1:${PORT}/?EIO=4&transport=polling`, { signal: AbortSignal.timeout(500) }); break } catch { /* not up yet */ }
  }
  const events: string[] = []
  await new Promise<void>((resolve) => {
    const s = io(`http://127.0.0.1:${PORT}`, { path: '/', transports: ['polling'], timeout: 8000, auth: { sessionId: `det-${tag}` } })
    const timer = setTimeout(() => { s.close(); resolve() }, WAIT_MS)
    s.on('alert:new', (a: { id: string; detectionRule?: string; eventKind?: string; chainId?: string; severity: string }) => {
      events.push(`${a.eventKind ?? '?'}|${a.detectionRule ?? a.id}|${a.severity}${a.chainId ? '|chain' : ''}`)
      if (events.length >= N) { clearTimeout(timer); s.close(); resolve() }
    })
    s.on('connect_error', () => { clearTimeout(timer); resolve() })
  })
  proc.kill(9)
  await Bun.sleep(400)
  return events
}

console.log('booting engine twice with SOC_SESSION_SEED=424242 …')
const a = await bootOnce('a', SEED)
const b = await bootOnce('b', SEED)
console.log('run A:', a.slice(0, N).join(' ;; '))
console.log('run B:', b.slice(0, N).join(' ;; '))
const n = Math.min(a.length, b.length)
if (n < 6) { console.log(`DETERMINISM CHECK INCONCLUSIVE (only ${n} alerts captured)`); process.exit(2) }
let same = 0
for (let i = 0; i < n; i++) if (a[i] === b[i]) same++
const identical = same === n
console.log(`matched ${same}/${n} first alerts -> ${identical ? 'DETERMINISM PASS' : 'DETERMINISM FAIL'}`)
if (!identical) {
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) console.log(`  first divergence at #${i + 1}: A=${a[i]}  B=${b[i]}`)
}

// ---- phase 2 (revised P1.3): two DEFAULT boots must DIFFER ----------------
// each default session draws a fresh crypto seed; identical streams here
// would mean the "fresh seed" path is broken (e.g. a hardcoded fallback)
console.log('\nbooting engine twice with NO seed (default, fresh crypto) …')
const d1 = await bootOnce('d1', undefined)
const d2 = await bootOnce('d2', undefined)
const m = Math.min(d1.length, d2.length)
if (m < 6) { console.log(`VARIETY CHECK INCONCLUSIVE (only ${m} alerts captured)`); process.exit(identical ? 2 : 1) }
let diff = 0
for (let i = 0; i < m; i++) if (d1[i] !== d2[i]) diff++
const varietyOk = diff > 0
console.log(`differing alerts: ${diff}/${m} -> ${varietyOk ? 'VARIETY PASS (fresh seed per session)' : 'VARIETY FAIL — default sessions identical!'}`)
if (!varietyOk) console.log('  d1:', d1.slice(0, 8).join(' ;; '), '\n  d2:', d2.slice(0, 8).join(' ;; '))

process.exit(identical && varietyOk ? 0 : 1)
