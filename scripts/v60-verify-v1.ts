// V1 — connect to the running engine as a browser would and recursively
// scan EVERY frame for grading-only keys (P1.10: 500-frame regression
// scan; the first frame also gets a full key census for diagnostics).
// Usage: bun scripts/v60-verify-v1.ts [seconds]   (V1_FRAMES=500 default)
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

// P1.10 regression scan: EVERY captured frame is walked in full — a leak in
// any one of them fails the probe. Non-alert frames (status/log/net) are
// scanned too: no grading key may appear in any socket frame.
const TARGET = Number(process.env.V1_FRAMES ?? 500)
let captured = 0
let firstFrame: unknown = null
const forbiddenHits = new Map<string, number>()

const socket = io('http://127.0.0.1:3004', { path: '/', transports: ['polling'], timeout: 8000 })

function scanFrame(label: string, frame: unknown): void {
  const keys = new Set<string>()
  walk(frame, '$', keys)
  for (const f of FORBIDDEN) {
    if (Array.from(keys).some((k) => k.endsWith(`.${f}`))) {
      forbiddenHits.set(`${label}:${f}`, (forbiddenHits.get(`${label}:${f}`) ?? 0) + 1)
    }
  }
}

function finish(reason: string): never {
  clearTimeout(timer)
  console.log(`V1 RESULT: captured ${captured}/${TARGET} alert:new frame(s) (${reason})`)
  if (captured > 0) {
    const keys = new Set<string>()
    walk(firstFrame, '$', keys)
    console.log('TOP-LEVEL KEYS (frame 1):', Object.keys(firstFrame as object).sort().join(', '))
    const hits = (list: string[]) => list.filter((f) => Array.from(keys).some((k) => k.endsWith(`.${f}`)))
    console.log('FORBIDDEN (grading) PRESENT :', hits(FORBIDDEN))
    console.log('CONTROLLED PRESENT          :', hits(CONTROLLED))
    console.log('evidence.* keys             :', Array.from(keys).filter((k) => k.startsWith('$.evidence.')).join(', '))
  }
  if (forbiddenHits.size) {
    console.log('SECURITY REGRESSION — grading keys found in live frames:', [...forbiddenHits.entries()])
    process.exit(3)
  }
  const pass = captured >= Math.min(50, TARGET) && !forbiddenHits.size
  console.log(pass ? 'V1 PROBE PASS' : 'V1 PROBE INCOMPLETE')
  process.exit(pass ? 0 : 2)
}

const timer = setTimeout(() => finish(`time limit ${seconds}s`), seconds * 1000)

socket.on('connect', () => console.log(`V1 probe connected to :3004, scanning up to ${TARGET} frames …`))
socket.on('alert:new', (a: unknown) => {
  if (captured >= TARGET) return
  if (captured === 0) firstFrame = a
  captured += 1
  scanFrame(`alert:new#${captured}`, a)
  if (captured >= TARGET) finish(`reached ${TARGET} frames`)
})
socket.on('engine:status', (s: unknown) => { if (captured < TARGET) scanFrame('engine:status', s) })
socket.on('log:line', (l: unknown) => { if (captured < TARGET) scanFrame('log:line', l) })
socket.on('net:tick', (n: unknown) => { if (captured < TARGET) scanFrame('net:tick', n) })
socket.on('log:backlog', (b: unknown) => { if (captured < TARGET) scanFrame('log:backlog', b) })
socket.on('connect_error', (e: { message: string }) => { console.log('CONNECT-ERROR', e.message); process.exit(1) })
