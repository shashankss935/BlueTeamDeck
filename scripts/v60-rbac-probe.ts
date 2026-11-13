// v60 P1.2 live probe — RBAC on the running engine.
// Connects anonymously (insecure-dev mode => analyst role) and asserts:
//   1. global intensity:set  -> engine:error forbidden (admin only)
//   2. per-session intensity:set -> accepted, effectiveTier.source = session
//   3. adversary:force-return -> engine:error forbidden (instructor + dev flag)
// Usage: bun scripts/v60-rbac-probe.ts
import { io } from 'socket.io-client'

const socket = io('http://127.0.0.1:3004', { path: '/', transports: ['polling'], timeout: 8000, auth: { sessionId: 'probe-session-1' } })
let sawSessionTier = false
const errors: Array<{ code?: string; message?: string }> = []

const finish = () => {
  const eff = (status?.effectiveTier ?? {}) as { key?: string; source?: string }
  const ok = errors.length >= 2 && errors.every((e) => e.code === 'forbidden') && sawSessionTier && eff.source === 'session' && eff.key === 'calm'
  console.log(`RBAC PROBE: ${ok ? 'PASS' : 'FAIL'}`)
  console.log(`  global set rejected : ${errors[0]?.code === 'forbidden'} (${(errors[0]?.message ?? '').slice(0, 70)})`)
  console.log(`  session set accepted: ${sawSessionTier}`)
  console.log(`  force-return denied : ${errors[1]?.code === 'forbidden'} (${(errors[1]?.message ?? '').slice(0, 70)})`)
  console.log(`  effectiveTier       : ${JSON.stringify(eff)}`)
  process.exit(ok ? 0 : 1)
}
const fail = (msg: string) => { console.log('RBAC PROBE FAIL:', msg); process.exit(1) }
setTimeout(() => fail('timed out'), 15000)

let status: Record<string, unknown> | null = null
socket.on('connect', () => {
  socket.emit('intensity:set', 'calm')                    // global — needs admin
  socket.emit('intensity:set', { key: 'calm', sessionId: 'probe-session-1' }) // own session — OK
  socket.emit('adversary:force-return')                   // needs instructor + dev flag
})
socket.on('engine:status', (s: Record<string, unknown>) => {
  status = s
  const eff = s.effectiveTier as { key: string; source: string } | undefined
  if (eff?.source === 'session' && eff.key === 'calm' && s.sessions === 1) {
    sawSessionTier = true
    setTimeout(finish, 300) // let the force-return denial land
  }
})
socket.on('engine:error', (e: { code?: string; message?: string }) => {
  errors.push(e)
  if (errors.length >= 2 && sawSessionTier) finish()
})
socket.on('connect_error', (e: Error) => fail(`connect_error ${e.message}`))
