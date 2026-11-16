// Repro: the sidebar Alert Volume selector is broken for analysts.
// Connects exactly like the browser does (analyst ticket via insecure-dev
// fallback), then:
//   1. emits a bare-string intensity:set  -> what the UI sends today
//   2. emits { key, sessionId }            -> what the engine expects
// Prints every engine:error / engine:status response.
import { io } from 'socket.io-client'

const BASE = 'http://127.0.0.1:3004'
const sid = `repro-${Date.now().toString(36)}`
const socket = io(BASE, { path: '/', transports: ['polling'], timeout: 8000, auth: { sessionId: sid } })
const t = setTimeout(() => { console.log('REPRO: timed out'); process.exit(1) }, 12000)

let statusBefore: Record<string, unknown> | null = null
let step = 0

socket.on('connect', async () => {
  console.log(`[repro] connected as session ${sid} (analyst, insecure-dev)`)
  // what the browser UI sends today: a bare string => GLOBAL tier change
  console.log('[repro] step 1: emit bare string "calm" (what the UI sends today)')
  socket.emit('intensity:set', 'calm')
  // after the rejection lands, try the per-session form
  setTimeout(() => {
    step = 1
    console.log('[repro] step 2: emit { key: "calm", sessionId } (what the engine expects)')
    socket.emit('intensity:set', { key: 'calm', sessionId: sid })
  }, 1500)
})

socket.on('engine:error', (e) => {
  console.log(`[repro] engine:error code=${e?.code} message="${e?.message}"`)
})

socket.on('engine:status', (s) => {
  if (!statusBefore) {
    statusBefore = s
    console.log(`[repro] initial status: sessions=${s.sessions} globalIntensity=${s.intensity} effectiveTier=${JSON.stringify(s.effectiveTier)}`)
    return
  }
  const eff = s.effectiveTier as { key: string; source: string } | undefined
  console.log(`[repro] status update: global=${s.intensity} effective=${JSON.stringify(eff)} sessions=${s.sessions}`)
  if (eff?.key === 'calm' && eff.source === 'session') {
    console.log('REPRO RESULT: per-session emit WORKS; bare-string (UI) path was rejected above')
    clearTimeout(t)
    socket.close()
    process.exit(0)
  }
})
socket.on('connect_error', (e) => { console.log('REPRO FAIL: connect_error', e.message); process.exit(1) })
