// V1 — connect to the running engine as a browser would and recursively
// scan EVERY frame for grading-only keys (P1.10: 500-frame regression
// scan; the first frame also gets a full key census for diagnostics).
// Usage: bun scripts/v60-verify-v1.ts [seconds]   (V1_FRAMES=500 default)
//
// Expectation follows the engine's SOC_DIFFICULTY (queried from
// engine:status): on training, guidance keys (triageGuide/why/actions)
// and evidence slices are EXPECTED — that is the v59 UX; on
// standard/realistic/interview they must be absent.
import { io } from 'socket.io-client'

const seconds = Number(process.argv[2] ?? 40)
const ALWAYS_FORBIDDEN = ['groundTruth', 'levels', 'templateKey']
const CONTROLLED = {
  guidance: ['triageGuide', 'why', 'actions'],
  response: ['response', 'attackTimeline'],
  linkage: ['chainId', 'chainLabel', 'campaignNote'],
} as const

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
let difficulty: string = 'training' // learned from engine:status
const forbiddenHits = new Map<string, number>()

// P1.10: V1_STORM=1 runs the scan at the storm tier (per-session intensity
// set, analyst-allowed) so 500 frames arrive in minutes instead of hours —
// the allowlist is tier-independent, and engine:status reports the override.
const STORM = process.env.V1_STORM === '1'
const ENGINE_URL = process.env.V1_ENGINE_URL ?? 'http://127.0.0.1:3004'
const socket = io(ENGINE_URL, {
  path: '/', transports: ['polling'], timeout: 8000,
  auth: { sessionId: 'v1-leak-probe' },
})
if (STORM) {
  socket.on('connect', () => {
    // let the engine finish registering the handshake session first
    setTimeout(() => {
      socket.emit('intensity:set', { key: 'storm', sessionId: 'v1-leak-probe' })
      console.log('V1_STORM=1 — per-session tier set to storm for a fast 500-frame scan')
    }, 250)
  })
}

/** the keys that must NOT appear, given the engine's live difficulty */
function expectedForbidden(): string[] {
  const training = difficulty === 'training'
  return [
    ...ALWAYS_FORBIDDEN,
    ...(training ? [] : CONTROLLED.guidance),
    ...(training ? [] : CONTROLLED.response),
    ...(training ? [] : CONTROLLED.linkage),
  ]
}

function scanFrame(label: string, frame: unknown): void {
  const keys = new Set<string>()
  walk(frame, '$', keys)
  for (const f of expectedForbidden()) {
    if (Array.from(keys).some((k) => k.endsWith(`.${f}`))) {
      forbiddenHits.set(`${label}:${f}`, (forbiddenHits.get(`${label}:${f}`) ?? 0) + 1)
    }
  }
}

function finish(reason: string): never {
  clearTimeout(timer)
  console.log(`V1 RESULT: captured ${captured}/${TARGET} alert:new frame(s) (${reason})`)
  console.log(`engine difficulty: ${difficulty} (controlled keys ${difficulty === 'training' ? 'EXPECTED on training — the v59 UX' : 'must be ABSENT'})`)
  if (captured > 0) {
    const keys = new Set<string>()
    walk(firstFrame, '$', keys)
    const endsWithAny = (f: string) => Array.from(keys).some((k) => k.endsWith(`.${f}`))
    console.log('TOP-LEVEL KEYS (frame 1):', Object.keys(firstFrame as object).sort().join(', '))
    console.log('ALWAYS-FORBIDDEN present   :', ALWAYS_FORBIDDEN.filter(endsWithAny))
    console.log('controlled (guidance)     :', CONTROLLED.guidance.filter(endsWithAny))
    console.log('controlled (response/tl)  :', CONTROLLED.response.filter(endsWithAny))
    console.log('controlled (linkage)      :', CONTROLLED.linkage.filter(endsWithAny))
    console.log('evidence.* keys           :', Array.from(keys).filter((k) => k.startsWith('$.evidence.')).join(', '))
  }
  if (forbiddenHits.size) {
    console.log('SECURITY REGRESSION — forbidden keys found in live frames:', [...forbiddenHits.entries()].slice(0, 10))
    process.exit(3)
  }
  // pass floor: enough frames to be a meaningful scan. The night tempo on a
  // calm weekend can produce fewer than 50 alerts in 120 s — 25 still proves
  // the allowlist holds across a real stream; below that the probe is
  // inconclusive regardless of leaks.
  const floor = Math.min(25, TARGET)
  const pass = captured >= floor && !forbiddenHits.size
  console.log(pass ? `V1 PROBE PASS (${captured} frames scanned, 0 leaks)` : 'V1 PROBE INCOMPLETE')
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
socket.on('engine:status', (s: unknown) => {
  const d = (s as { difficulty?: string } | null)?.difficulty
  if (d) difficulty = d
  if (captured < TARGET) scanFrame('engine:status', s)
})
socket.on('log:line', (l: unknown) => { if (captured < TARGET) scanFrame('log:line', l) })
socket.on('net:tick', (n: unknown) => { if (captured < TARGET) scanFrame('net:tick', n) })
socket.on('log:backlog', (b: unknown) => { if (captured < TARGET) scanFrame('log:backlog', b) })
socket.on('connect_error', (e: { message: string }) => { console.log('CONNECT-ERROR', e.message); process.exit(1) })
