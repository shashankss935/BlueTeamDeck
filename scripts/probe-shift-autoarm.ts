// v43 e2e probe: verify the shift window auto-arms on first classification
// through the real HTTP API. Handles both pre-states:
//   off-shift  -> expect the "shift window armed" suffix + shift.active=true
//   on-shift   -> expect counters to increment (no double-arm)
const BASE = 'http://localhost:3000'

const state = async () => {
  const r = await fetch(`${BASE}/api/soc/state`, { cache: 'no-store' })
  if (!r.ok) throw new Error(`state ${r.status}`)
  return await r.json() as {
    alerts: Array<{ id: string; classification?: string | null }>
    shift: { active: boolean; triageDuringShift: number; correctDuringShift: number }
  }
}

const pre = await state()
console.log('PRE :', JSON.stringify(pre.shift))

// pick an unclassified alert; if the queue has none, ingest a fresh one
let target = pre.alerts.find((a) => !a.classification)
if (!target) {
  const { ALERT_TEMPLATES, buildAlert } = await import('../src/lib/soc/shared/templates')
  const a = buildAlert(ALERT_TEMPLATES[0]!)
  const ir = await fetch(`${BASE}/api/soc/ingest`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(a),
  })
  if (!ir.ok) throw new Error(`ingest ${ir.status}`)
  target = { id: a.id }
  console.log('ingested fresh alert', a.id)
}
console.log('target alert:', target.id)

const cr = await fetch(`${BASE}/api/soc/action`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ type: 'classify', alertId: target.id, classification: 'True Positive', confidence: 80 }),
})
const cres = await cr.json() as { ok: boolean; message: string }
console.log('CLASSIFY:', cres.ok, '->', cres.message)

const post = await state()
console.log('POST:', JSON.stringify(post.shift))

if (!pre.shift.active) {
  if (!post.shift.active) throw new Error('FAIL: shift should have auto-armed')
  if (!/shift window armed/i.test(cres.message)) throw new Error('FAIL: message lacks auto-arm note')
  if (post.shift.triageDuringShift < 1) throw new Error('FAIL: triage not counted into the fresh window')
  console.log('PASS: auto-armed on first classification, triage counted into the window')
} else {
  if (post.shift.triageDuringShift <= pre.shift.triageDuringShift) throw new Error('FAIL: triage not counted')
  if (/shift window armed/i.test(cres.message)) throw new Error('FAIL: re-armed an active shift')
  console.log('PASS: shift was live — no re-arm, counter incremented')
}
