// Measure the REAL tier mix the engine generates at a given intensity,
// by connecting a client and tallying every arriving alert with the
// exact same routing rules src/lib/soc/tiers.ts applies in the browser.
// Usage: bun /home/z/my-project/scripts/measure-tier-mix.ts <tier-key> <seconds>
import { io } from 'socket.io-client'

const tierKey = process.argv[2] ?? 'advance'
const seconds = Number(process.argv[3] ?? 180)

// --- routing rules mirrored from src/lib/soc/tiers.ts tierForAlert ---
function tierForAlert(a: any): 'L1' | 'L2' | 'L3' {
  if (a.campaignNote) return 'L3'
  if (a.chainId || a.eventKind === 'campaign') return 'L2'
  if (a.eventKind === 'burst') return 'L2'
  if (a.severity === 'Critical') return 'L2'
  return 'L1'
}

const tally: Record<string, number> = { L1: 0, L2: 0, L3: 0 }
const byKind: Record<string, number> = {}
const sevTally: Record<string, number> = {}
let total = 0

const s = io('http://127.0.0.1:3004', {
  transports: ['polling'],
  auth: { sessionId: `mix-${tierKey}-${Date.now()}` },
})

s.on('connect', () => {
  console.log(`[connected ${s.id}] measuring tier=${tierKey} for ${seconds}s`)
  // v69: per-session tier write — the last write owns the lane
  s.emit('engine:tier', tierKey, (res: any) => {
    console.log('[engine:tier ack]', JSON.stringify(res))
  })
})

s.on('alert:new', (a: any) => {
  total++
  const k = a.eventKind ?? (a.chainId ? 'chain?' : 'plain')
  byKind[k] = (byKind[k] ?? 0) + 1
  sevTally[a.severity] = (sevTally[a.severity] ?? 0) + 1
  const t = tierForAlert(a)
  tally[t]++
})

s.on('engine:status', (st: any) => {
  console.log('[status] tier driving lane:', st?.intensities?.find?.((i: any) => i.key)?.key ?? JSON.stringify(st).slice(0, 120))
})

s.on('connect_error', (e: any) => { console.error('[connect_error]', e.message) })

setTimeout(() => {
  console.log('=== RESULTS (tier mix over', seconds, 's) ===')
  console.log('total alerts:', total)
  for (const t of ['L1', 'L2', 'L3']) {
    console.log(`${t}: ${tally[t]} (${total ? (100 * tally[t] / total).toFixed(1) : '0'}%)`)
  }
  console.log('by eventKind:', JSON.stringify(byKind))
  console.log('by severity:', JSON.stringify(sevTally))
  s.close()
  process.exit(0)
}, seconds * 1000)
