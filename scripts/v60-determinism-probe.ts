// v60 P1.10 live determinism spot-check:
// boot the engine twice with the SAME SOC_SESSION_SEED and a warmup-free
// capture window; the first N alert decisions (kind + rule) must match.
// (Full same-seed determinism is unit-tested in v60-rng-tz + security
// regression suites; this proves the ENGINE wiring respects the seed —
// the unit tests cannot catch a path that still reads Math.random.)
import { io } from 'socket.io-client'

const PORT = 3904
const SEED = '424242'
const N = 14          // alerts to compare
const WAIT_MS = 45_000

async function bootOnce(tag: string): Promise<string[]> {
  const proc = Bun.spawn(['bun', 'mini-services/soc-engine/index.ts'], {
    env: { ...process.env, SOC_SESSION_SEED: SEED, SOC_ENGINE_PORT: String(PORT), SOC_ALLOW_INSECURE_DEV: '1', SOC_PLATFORM_URL: 'http://127.0.0.1:1/nowhere' },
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
const a = await bootOnce('a')
const b = await bootOnce('b')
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
process.exit(identical ? 0 : 1)
