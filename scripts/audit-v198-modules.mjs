// v198 LIVE MODULE AUDIT — exercise every module's API surface against the
// booted app and report honest pass/fail per module. Run after boot:
//   node scripts/audit-v198-modules.mjs
const BASE = 'http://localhost:3000'
let pass = 0, fail = 0
const fails = []

async function j(path, init) {
  const r = await fetch(BASE + path, init)
  let body = null
  try { body = await r.json() } catch { body = null }
  return { status: r.status, body }
}

async function check(name, path, predicate, init) {
  try {
    const { status, body } = await j(path, init)
    const ok = predicate(status, body)
    if (ok) pass++
    else { fail++; fails.push(`${name} → HTTP ${status} ${JSON.stringify(body ?? '').slice(0, 120)}`) }
  } catch (e) {
    fail++; fails.push(`${name} → ${e.message}`)
  }
}

const POST = (body) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

// --- platform ---
await check('health', '/api/health', (s, b) => s === 200 && b?.status === 'ok')
await check('store state', '/api/soc/state', (s, b) => s === 200 && Array.isArray(b?.alerts) && b.alerts.length > 0)
await check('action classify', '/api/soc/action', (s, b) => s === 200 && (b?.ok === true || b?.message), POST({ type: 'guided-mode', enabled: true }))

// --- mail + malware wire ---
await check('mail wire (mailbox + malware bench)', '/api/soc/mail', (s, b) => s === 200 && Array.isArray(b?.mail) && Array.isArray(b?.malware) && !!b?.stats)

// --- intel ---
await check('intel lookup keys', '/api/soc/intel/keys', (s, b) => s === 200 && !!b)

// --- academy quiz ---
await check('quiz kc', '/api/soc/academy/quiz?id=l1-01', (s, b) => s === 200 && !!b?.questions)

// --- academy exam (GET ?id=easy) ---
await check('exam paper served stripped', '/api/soc/academy/exam?id=easy', (s, b) => s === 200 && !!b)

// --- training ---
await check('training root', '/api/soc/training', (s, b) => s === 200 && !!b)

// --- interview room ---
await check('interview room start', '/api/soc/interview/room', (s, b) => s === 200 && !!b, POST({ type: 'start', level: 'L1', length: 'quick' }))

// --- mentor tutor (typed question via the stream route, first SSE frame) ---
{
  const r = await fetch(BASE + '/api/soc/tutor/stream', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: 'what should I check first', view: 'triage', mode: 'guided', sessionId: 'audit-v198' }) })
  const okStream = r.ok && r.body !== null
  if (okStream) pass++; else { fail++; fails.push(`tutor stream → HTTP ${r.status}`) }
  if (okStream) { await r.body.cancel() }
}

// --- hunt ---
await check('hunt hypotheses', '/api/soc/hunt', (s, b) => s === 200 && !!b)

console.log(`\nMODULE AUDIT: ${pass} pass / ${fail} fail`)
if (fails.length) { console.log('FAILURES:'); for (const f of fails) console.log('  ✗', f) }
process.exit(fail ? 1 : 0)
