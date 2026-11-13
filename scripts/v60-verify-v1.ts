// V1 — connect to the running engine as a browser would and recursively
// list the keys of a received alert:new frame. Flags grading-only keys.
// Usage: bun scripts/v60-verify-v1.ts [seconds]
import { io } from 'socket.io-client'

const seconds = Number(process.argv[2] ?? 40)
const FORBIDDEN = ['groundTruth', 'levels', 'templateKey', 'triageGuide', 'why', 'actions']
const CONTROLLED = ['response', 'attackTimeline', 'chainId', 'chainLabel', 'campaignNote']

function walk(obj: unknown, path: string, out: Set<string>) {
  if (obj === null || typeof obj !== 'object') return
  if (Array.isArray(obj)) {
    if (obj.length) walk(obj[0], `${path}[]`, out)
    return
  }
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    out.add(`${path}.${k}`)
    walk(v, `${path}.${k}`, out)
  }
}

let captured = 0
const socket = io('http://127.0.0.1:3004', { path: '/', transports: ['polling'], timeout: 8000 })
const timer = setTimeout(() => {
  console.log(`V1 RESULT: captured ${captured} alert(s) in ${seconds}s`)
  process.exit(captured ? 0 : 2)
}, seconds * 1000)

socket.on('connect', () => console.log('V1 probe connected to :3004, waiting for alert:new …'))
socket.on('alert:new', (a: unknown) => {
  if (captured > 0) return
  captured += 1
  const keys = new Set<string>()
  walk(a, '$', keys)
  const topKeys = Object.keys(a as object)
  console.log('TOP-LEVEL KEYS:', topKeys.sort().join(', '))
  const hits = (list: string[]) => list.filter((f) => Array.from(keys).some((k) => k.endsWith(`.${f}`)))
  console.log('FORBIDDEN (grading) PRESENT :', hits(FORBIDDEN))
  console.log('CONTROLLED PRESENT          :', hits(CONTROLLED))
  console.log('evidence.* keys             :', Array.from(keys).filter((k) => k.startsWith('$.evidence.')).join(', '))
  clearTimeout(timer)
  process.exit(0)
})
socket.on('connect_error', (e) => { console.log('CONNECT-ERROR', e.message); process.exit(1) })
