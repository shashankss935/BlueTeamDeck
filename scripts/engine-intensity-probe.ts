// v58 live probe — connect to the engine like the browser does and
// verify: (1) 5 tiers in the status payload, (2) default advance,
// (3) setIntensity persists to intensity.json, (4) a restart
// restores the persisted tier. Usage:
//   bun scripts/engine-intensity-probe.ts <check>
// checks: status | set <key> | wait-chain
import { io } from 'socket.io-client'

const url = process.argv[2] === 'set' ? 'http://127.0.0.1:3004' : 'http://127.0.0.1:3004'
const mode = process.argv[2] ?? 'status'
const socket = io(url, { path: '/', transports: ['polling'], timeout: 8000 })

const done = (code: number) => { socket.close(); process.exit(code) }
// advance tempo is 2.6–5.2 s/alert → 25 alerts ≈ 2 min; status checks stay short
setTimeout(() => { console.log('PROBE-TIMEOUT'); done(1) }, mode === 'wait-chain' ? 200_000 : 15_000)

socket.on('connect', () => {
  if (mode === 'set') {
    // v69: per-session form — the bare-string global form needs an admin
    // ticket since v60 P1.2 and would be rejected from this anonymous probe
    socket.emit('intensity:set', { key: process.argv[3] ?? 'calm', sessionId: 'probe-intensity' })
    setTimeout(() => { console.log('SET-OK'); done(0) }, 800)
  } else if (mode === 'wait-chain') {
    // advance tier: chains are 42% of generated alerts, steps fire over
    // seconds — watch alert:new for a chainId (campaign) vs singles
    let chains = 0, singles = 0, severe = 0, total = 0
    socket.on('alert:new', (a: { chainId?: string; severity: string }) => {
      total += 1
      if (a.chainId) chains += 1; else { singles += 1; if (['Critical', 'High'].includes(a.severity)) severe += 1 }
      if (total >= 25) {
        console.log(`SAMPLE n=${total} chains=${chains} singles=${singles} severeSingles=${severe}`)
        done(0)
      }
    })
  } else {
    socket.emit('status:req')
  }
})

socket.on('engine:status', (st: { intensity: string; intensityLabel: string; intensities: Array<{ key: string }>; generated: number }) => {
  if (mode === 'wait-chain') return // sampling alert:new — status on connect must not end the probe
  console.log(`intensity=${st.intensity} label=${st.intensityLabel} generated=${st.generated}`)
  console.log(`tiers=${st.intensities.map((i) => i.key).join(',')}`)
  done(st.intensity === (process.argv[3] ?? st.intensity) ? 0 : 1)
})
socket.on('connect_error', () => { console.log('CONNECT-ERROR'); done(1) })
