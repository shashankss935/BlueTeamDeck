// ============================================================
// v64-D LIVE PROBE — multi-day campaign continuity.
// Day 1: boot the engine, wait for a chain, contain its host with an
//        instructor ticket → the engine records a DURABLE campaign plan
//        (unfired steps) in memory.json and cancels the pending steps.
// Day 2: restart the engine with the plan's interruption backdated
//        (> 1 day old) → the boot resume re-stages the SAME infra as
//        DAY2-CHAIN-xxxx with the campaign-day note; the socket feed
//        shows the resumed chain alerts.
// Usage: bun scripts/v64-multiday-probe.ts
// ============================================================
import { io } from 'socket.io-client'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { issueEngineTicket } from '../src/lib/soc/shared/engine-ticket'

const PORT = 3907
const ENGINE = `http://127.0.0.1:${PORT}`
const MEM = 'mini-services/soc-engine/memory.json'

async function sleep(ms: number) { return new Promise((r) => setTimeout(r, ms)) }

function bootEngine(): ReturnType<typeof Bun.spawn> {
  return Bun.spawn(['bun', 'mini-services/soc-engine/index.ts'], {
    env: {
      ...process.env,
      SOC_ENGINE_PORT: String(PORT),
      SOC_SESSION_SEED: '707070',
      SOC_ALLOW_INSECURE_DEV: '1',
      SOC_ENGINE_INTENSITY: 'storm',
      SOC_PLATFORM_URL: 'http://127.0.0.1:1/nowhere',
      SOC_INSTRUCTOR_TOKEN: 'probe-instructor-token',
      SOC_ENGINE_SECRET: 'probe-engine-secret',
    },
    stdout: 'pipe', stderr: 'ignore',
  })
}

async function waitUp() {
  for (let i = 0; i < 60; i++) {
    await sleep(250)
    try { await fetch(`${ENGINE}/?EIO=4&transport=polling`, { signal: AbortSignal.timeout(500) }); return } catch { /* not yet */ }
  }
  throw new Error('engine did not come up')
}

// ---------- DAY 1 ----------
console.log('[day1] booting engine (storm, seed 707070) ...')
const logLines: string[] = []
let proc = bootEngine()
void (async () => {
  const reader = (proc.stdout as ReadableStream<Uint8Array>).getReader()
  const dec = new TextDecoder()
  try { for (;;) { const { done, value } = await reader.read(); if (done) break; for (const l of dec.decode(value).split('\n')) if (l) logLines.push(l) } } catch { /* closed */ }
})()
await waitUp()

let chainHost: string | null = null
let chainId: string | null = null
const sock = io(ENGINE, { path: '/', transports: ['polling'], timeout: 8000, auth: { sessionId: 'multiday-probe' } })
sock.on('alert:new', (a: { chainId?: string; hostname?: string; eventKind?: string }) => {
  if (a.chainId && a.hostname && !chainHost) {
    chainHost = a.hostname
    chainId = a.chainId
    console.log(`[day1] chain ${a.chainId} observed — host=${chainHost}`)
  }
})
const deadline = Date.now() + 120_000
while (!chainHost && Date.now() < deadline) await sleep(1000)
if (!chainHost) { console.log('[probe] FAIL: no campaign fired'); proc.kill(9); process.exit(2) }

// give the chain more steps to schedule, then CONTAIN the host
await sleep(2500)
const ticket = issueEngineTicket('probe-engine-secret', 'instructor', { sid: 'multiday-forward' })
const fwd = io(ENGINE, { path: '/', transports: ['polling'], timeout: 5000, auth: { ticket, sessionId: 'multiday-forward' } })
await new Promise<void>((resolve) => {
  fwd.on('connect', () => {
    fwd.emit('containment:applied', { kind: 'isolate-host', target: chainHost })
    setTimeout(() => { fwd.close(); resolve() }, 1500)
  })
  fwd.on('containment:result', (r: { cancelled?: number }) => console.log('[day1] containment:result <-', JSON.stringify(r)))
  setTimeout(() => { fwd.close(); resolve() }, 6000)
})
await sleep(1200)
sock.close()

// SIGTERM: the restart hook records any remaining unfired steps too
proc.kill('SIGTERM')
await sleep(1500)

const memExists = existsSync(MEM)
console.log(`[day1] memory.json exists: ${memExists}`)
if (!memExists) { console.log('[probe] FAIL: no memory.json'); process.exit(2) }
const mem = JSON.parse(readFileSync(MEM, 'utf8')) as { plans?: Array<{ id: string; steps: unknown[]; interrupted: { at: string }; day: number }> }
const plans = mem.plans ?? []
console.log(`[day1] durable plans recorded: ${plans.length}`)
for (const p of plans) console.log(`   plan ${p.id}: ${p.steps.length} unfired step(s), interrupted ${p.interrupted.at}, day ${p.day}`)
if (!plans.length) { console.log('[probe] FAIL: containment/restart recorded no plan'); process.exit(2) }

// ---------- DAY 2 ----------
// backdate every plan's interruption past the day boundary so the boot
// resume fires (a real multi-day gap; the probe cannot wait 24h)
for (const p of plans) p.interrupted.at = new Date(Date.now() - 2 * 86_400_000).toISOString()
writeFileSync(MEM, JSON.stringify({ ...mem, plans }))

console.log('[day2] restarting engine with the backdated plan ...')
const day2Lines: string[] = []
proc = bootEngine()
void (async () => {
  const reader = (proc.stdout as ReadableStream<Uint8Array>).getReader()
  const dec = new TextDecoder()
  try { for (;;) { const { done, value } = await reader.read(); if (done) break; for (const l of dec.decode(value).split('\n')) if (l) day2Lines.push(l) } } catch { /* closed */ }
})()
await waitUp()

// watch the feed for the resumed campaign
const resumed: string[] = []
const sock2 = io(ENGINE, { path: '/', transports: ['polling'], timeout: 8000, auth: { sessionId: 'multiday-probe-2' } })
sock2.on('alert:new', (a: { chainId?: string; campaignNote?: string; hostname?: string }) => {
  if (a.chainId?.startsWith('DAY')) resumed.push(`${a.chainId} host=${a.hostname} note=${a.campaignNote?.slice(0, 60)}`)
})
await sleep(12_000)
sock2.close()

console.log('[day2] resume log lines:')
for (const l of day2Lines.filter((l) => l.includes('multi-day')).slice(-4)) console.log('   ', l)
console.log(`[day2] resumed campaign alerts observed: ${resumed.length}`)
for (const r of resumed.slice(0, 3)) console.log('   ', r)

// plan consumed after resume
const mem2 = JSON.parse(readFileSync(MEM, 'utf8')) as { plans?: unknown[] }
console.log(`[day2] plans remaining in memory.json after resume: ${(mem2.plans ?? []).length}`)

const pass = day2Lines.some((l) => l.includes('multi-day: resuming')) && (mem2.plans ?? []).length < plans.length
console.log(`MULTI-DAY PROBE: ${pass ? 'PASS' : 'FAIL'}`)
proc.kill(9)
process.exit(pass ? 0 : 1)
