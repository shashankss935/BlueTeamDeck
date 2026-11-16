// v69 verification — the exact broken scenario, now fixed:
//   1. THREE sessions connect (the user's three tabs; under v60's
//      solo rule this made the selector dead);
//   2. session B (analyst, per-session form like the fixed UI) sets calm;
//   3. effectiveTier must flip to { key: 'calm', source: 'session' }
//      WITH ALL THREE STILL CONNECTED;
//   4. session B disconnects -> lane reverts to global;
//   5. a bare-string global emit (old UI form) is still forbidden.
// Usage: bun scripts/verify-v69-lane.ts
import { io } from 'socket.io-client'

const BASE = 'http://127.0.0.1:3004'
const sock = (sid: string) => io(BASE, { path: '/', transports: ['polling'], timeout: 8000, auth: { sessionId: sid } })

const a = sock('v69-tab-a'), b = sock('v69-tab-b'), c = sock('v69-tab-c')
const t = setTimeout(() => { console.log('VERIFY-V69: FAIL (timed out)'); process.exit(1) }, 25000)
const errors: string[] = []

let phase = 0 // 0 = connecting, 1 = all three up, 2 = tier set, 3 = b left -> reverted
// listen on a SURVIVING socket: B closes at phase 2, so the revert status
// must be observed by C (the driver B can never hear it)
c.on('engine:status', (s: { effectiveTier?: { key: string; source: string }; sessions?: number }) => {
  const eff = s.effectiveTier
  if (phase === 1 && eff?.key === 'calm' && eff.source === 'session') {
    phase = 2
    console.log(`VERIFY: per-session tier DRIVES THE LANE with 3 sessions connected (effectiveTier=${JSON.stringify(eff)}, sessions=${s.sessions})`)
    setTimeout(() => {
      console.log('VERIFY: disconnecting the driver session (tab B)')
      b.close()
    }, 600)
  }
  if (phase === 2 && eff?.source === 'global') {
    phase = 3
    console.log(`VERIFY: driver left -> lane reverted to global (effectiveTier=${JSON.stringify(eff)})`)
    setTimeout(() => {
      // the OLD UI form must still be rejected for analysts
      console.log('VERIFY: bare-string global emit (old UI form) from an analyst...')
      c.emit('intensity:set', 'storm')
    }, 400)
  }
})
// engine:error lands on the EMITTING socket (C) — listen there
c.on('engine:error', (e: { code?: string }) => {
  if (phase === 3 && e?.code === 'forbidden') {
    console.log('VERIFY: old bare-string form correctly still rejected (forbidden) for analyst')
    console.log('VERIFY-V69: PASS')
    clearTimeout(t)
    setTimeout(() => process.exit(0), 300)
  }
})

let up = 0
for (const s of [a, b, c]) {
  s.on('connect', () => {
    up += 1
    if (up === 3 && phase === 0) {
      phase = 1
      console.log('VERIFY: three analyst sessions connected (the broken scenario)')
      b.emit('intensity:set', { key: 'calm', sessionId: 'v69-tab-b' })
    }
  })
  s.on('connect_error', (e: Error) => { console.log('VERIFY-V69: FAIL connect_error', e.message); process.exit(1) })
}
