// V1 "before" proof (run against the v59 engine): connect as a browser
// would, capture the first alert:new frame, recursively list every key.
// Usage: bun scripts/v60-v1-before.ts [seconds]
import { io } from 'socket.io-client'

const seconds = Number(process.argv[2] ?? 40)

function walk(obj: unknown, path: string, out: Set<string>): void {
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

const CHECK = ['groundTruth', 'levels', 'templateKey', 'response', 'attackTimeline', 'triageGuide', 'why', 'actions', 'chainId', 'chainLabel']

const socket = io('http://127.0.0.1:3004', { path: '/', transports: ['polling'], timeout: 8000 })
const timer = setTimeout(() => { console.log('timeout'); process.exit(2) }, seconds * 1000)
socket.on('connect', () => console.log('connected to v59 engine :3004, waiting for alert:new …'))
socket.on('alert:new', (a: unknown) => {
  clearTimeout(timer)
  const keys = new Set<string>()
  walk(a, '$', keys)
  const has = (f: string) => [...keys].some((k) => k.endsWith(`.${f}`))
  console.log('TOP-LEVEL KEYS:', Object.keys(a as object).sort().join(', '))
  console.log('CHECKLIST (grading/controlled) PRESENT:')
  for (const f of CHECK) console.log(`  ${f.padEnd(14)}: ${has(f) ? 'PRESENT  <-- reaches the browser' : 'absent'}`)
  socket.close()
  process.exit(0)
})
socket.on('connect_error', (e: { message: string }) => { console.log('CONNECT-ERROR', e.message); process.exit(1) })
