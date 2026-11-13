// v59 live probe — connect to the engine like the browser does and
// sample the company-realistic queue composition: noise vs attack
// singles, campaign steps, burst clusters (same-second arrivals),
// near-duplicate refires (same rule re-triggering), and severity mix.
// Usage:
//   bun scripts/engine-queue-probe.ts [seconds] [--assert]
import { io } from 'socket.io-client'

const seconds = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 180)
const ASSERT = process.argv.includes('--assert')

// v60 P1.2: fetch a handshake ticket from the platform when it is reachable
// (strict mode requires it; insecure dev falls back to anonymous analyst)
async function ticket(): Promise<string | undefined> {
  try {
    const r = await fetch('http://localhost:3000/api/soc/engine-ticket', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId: 'queue-probe' }),
    })
    if (!r.ok) return undefined
    const d = await r.json() as { ticket?: string }
    return d.ticket
  } catch { return undefined }
}

const ticketPromise = ticket()
const socket = io('http://127.0.0.1:3004', {
  path: '/', transports: ['polling'], timeout: 8000,
  auth: async (cb) => cb({ ticket: await ticketPromise, sessionId: 'queue-probe' }),
})

const t0 = Date.now()
let noise = 0, attack = 0, campaign = 0, total = 0
let dupClusters = 0
const sevCount: Record<string, number> = {}
const byRule: Record<string, number> = {}
let lastAt = 0, burstSameSecond = 0

const done = (code: number) => { socket.close(); process.exit(code) }
setTimeout(() => {
  const gt = (g: string) => g !== 'True Positive'
  console.log(`WINDOW=${seconds}s total=${total} noise=${noise} attackSingles=${attack} campaignSteps=${campaign}`)
  console.log(`noiseShareOfSingles=${(noise / Math.max(1, noise + attack) * 100).toFixed(0)}% dupClusters=${dupClusters} burstBursts(same-second arrivals)=${burstSameSecond}`)
  console.log(`severity=${JSON.stringify(sevCount)}`)
  const top = Object.entries(byRule).sort((a, b) => b[1] - a[1]).slice(0, 6)
  console.log(`topRules=${top.map(([k, n]) => `${k}:${n}`).join(' ')}`)
  if (ASSERT) {
    // v60 P1.8 — the probe asserts what the reference document claims:
    // noise dominates the singles at advance, and severity is not stuck high
    const singles = noise + attack
    const share = noise / Math.max(1, singles)
    const problems: string[] = []
    if (total < 60) problems.push(`sample too small: ${total}`)
    if (share < 0.5) problems.push(`noise share of singles ${share.toFixed(2)} < 0.5 at advance`)
    const critHigh = (sevCount['Critical'] ?? 0) + (sevCount['High'] ?? 0)
    if (critHigh / Math.max(1, total) > 0.6) problems.push(`Critical+High ${(critHigh / total * 100).toFixed(0)}% > 60% — the firehose is back`)
    console.log(`ASSERT noiseShareOfSingles=${share.toFixed(2)} critHigh=${(critHigh / Math.max(1, total) * 100).toFixed(0)}%`)
    done(problems.length ? 1 : 0)
    return
  }
  done(0)
}, seconds * 1000)

socket.on('connect', () => console.log('probe connected — sampling…'))
socket.on('alert:new', (a: { groundTruth: string; chainId?: string; severity: string; detectionRule?: string; createdAt: string }) => {
  total += 1
  if (a.chainId) campaign += 1
  else if (a.groundTruth !== 'True Positive') noise += 1
  else attack += 1
  sevCount[a.severity] = (sevCount[a.severity] ?? 0) + 1
  const rule = a.detectionRule ?? '(none)'
  byRule[rule] = (byRule[rule] ?? 0) + 1
  // same-second arrival after a gap = burst member
  const at = Math.floor(Date.parse(a.createdAt) / 1000)
  if (lastAt && at - lastAt <= 0) burstSameSecond += 1
  lastAt = at
  void t0
})
socket.on('connect_error', () => { console.log('CONNECT-ERROR'); done(1) })
