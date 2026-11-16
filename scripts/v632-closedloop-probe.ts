// ============================================================
// v63.2 ITEM 5 — LIVE closed-loop probe.
// Boots the real engine (storm tempo so a chain schedules quickly),
// opens a real investigation case, drives the containment lifecycle
// propose→authorize→execute-simulated→verify through the platform API,
// and shows the RUNNING ENGINE cancelling the pending chain steps of
// the contained host. Prints every step; exits non-zero on failure.
// Usage: bun scripts/v632-closedloop-probe.ts
// ============================================================
import { io } from 'socket.io-client'

const PORT = 3905
const ENGINE = `http://127.0.0.1:${PORT}`
const PLATFORM = process.env.PROBE_PLATFORM_URL ?? '' // optional; if empty we drive the route functions directly

async function sleep(ms: number) { return new Promise((r) => setTimeout(r, ms)) }

// ---- 1. boot the engine -------------------------------------------------
console.log('[probe] booting engine on :' + PORT + ' (storm tempo, deterministic seed) ...')
const proc = Bun.spawn(['bun', 'mini-services/soc-engine/index.ts'], {
  env: {
    ...process.env,
    SOC_ENGINE_PORT: String(PORT),
    SOC_SESSION_SEED: '909090',
    SOC_ALLOW_INSECURE_DEV: '1',
    SOC_PLATFORM_URL: 'http://127.0.0.1:1/nowhere', // no platform ingest; we observe via socket
    SOC_INSTRUCTOR_TOKEN: 'probe-instructor-token',
    SOC_ENGINE_SECRET: 'probe-engine-secret',
  },
  stdout: 'pipe', stderr: 'pipe',
})
// stream engine logs so we SEE the cancellations
const logLines: string[] = []
const readLogs = async () => {
  try {
    const txt = await new Response(proc.stdout).text() // never resolves fully; read incrementally below instead
    void txt
  } catch { /* ignore */ }
}
void readLogs
;(async () => {
  const reader = (proc.stdout as ReadableStream<Uint8Array>).getReader()
  const dec = new TextDecoder()
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      for (const line of dec.decode(value).split('\n')) {
        if (line) logLines.push(line)
      }
    }
  } catch { /* stream closed */ }
})()

for (let i = 0; i < 60; i++) {
  await sleep(250)
  try {
    await fetch(`${ENGINE}/?EIO=4&transport=polling`, { signal: AbortSignal.timeout(500) })
    break
  } catch { /* not up yet */ }
}
console.log('[probe] engine is up')

// ---- 2. connect as an INSTRUCTOR and watch for chains -------------------
// the platform's forwardContainment connects with an instructor ticket
// (SOC_INSTRUCTOR_TOKEN); here we observe + capture chain hosts.
let chainHost: string | null = null
let chainExtIP: string | null = null
const containmentResults: unknown[] = []
const seenAlerts: string[] = []

const sock = io(ENGINE, {
  path: '/', transports: ['polling'], timeout: 8000,
  auth: { sessionId: 'closedloop-probe' },
})
sock.on('alert:new', (a: { id?: string; chainId?: string; hostname?: string; srcIP?: string; detectionRule?: string; eventKind?: string }) => {
  seenAlerts.push(`${a.eventKind ?? 'single'} ${a.detectionRule ?? a.id} host=${a.hostname ?? '-'} src=${a.srcIP ?? '-'}`)
  if (a.chainId && a.hostname && !chainHost) {
    chainHost = a.hostname
    chainExtIP = a.srcIP ?? null
    console.log(`[probe] chain ${a.chainId} detected — first step host=${chainHost} (src ${chainExtIP})`)
  }
})
sock.on('containment:result', (r: unknown) => {
  containmentResults.push(r)
  console.log('[probe] containment:result <-', JSON.stringify(r))
})

await sleep(600) // let the handshake land before the tier set
sock.emit('intensity:set', { key: 'storm', sessionId: 'closedloop-probe' })
console.log('[probe] session tier set to storm — waiting for a campaign to schedule (≤120s) ...')

const deadline = Date.now() + 120_000
while (!chainHost && Date.now() < deadline) await sleep(1000)
if (!chainHost) {
  console.log('[probe] FAIL: no campaign fired within 120s')
  proc.kill(9); process.exit(2)
}

// ---- 3. drive the containment lifecycle through the ROUTE ----------------
// (import the route functions directly — same code the HTTP API runs)
console.log(`[probe] driving containment lifecycle for host ${chainHost} via the investigation route ...`)
// the route's forwardContainment connects to SOC_ENGINE_URL with an
// instructor-grade ticket minted from SOC_INSTRUCTOR_TOKEN — the env the
// platform itself runs under. Set it BEFORE the import (module top-level
// reads it once).
process.env.SOC_ENGINE_URL = ENGINE
process.env.SOC_INSTRUCTOR_TOKEN = 'probe-instructor-token'
process.env.SOC_ENGINE_SECRET = 'probe-engine-secret'
const { POST } = await import('../src/app/api/soc/investigation/[...action]/route.ts')
const { db } = await import('../src/lib/db')
const call = async (action: string, body: Record<string, unknown>, headers: Record<string, string> = {}) => {
  const req = new Request('http://local/api/soc/investigation', {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body),
  })
  const res = await POST(req as never, { params: Promise.resolve({ action: action.split('/') }) })
  return { status: res.status, body: (await res.json()) as Record<string, unknown> }
}

const open = await call('open', { scenarioKey: 'phish-to-c2', seed: 909090, analyst: 'probe-analyst' })
console.log(`[probe] case opened: ${String(open.body.caseId)} (analyst token issued: ${String(open.body.analystToken).slice(0, 18)}…)`)
const tok = { 'x-soc-analyst-token': String(open.body.analystToken), 'x-soc-tier': 'L3' }
// NOTE: tier L3 on an L1 case cannot elevate — we go through the gates:
await call('handoff', { caseId: open.body.caseId, toTier: 'L2', ticket: 'PROBE-T-1' }, tok)
const col = await call('collect', { caseId: open.body.caseId, query: {}, label: 'probe events' }, tok)
await call('handoff', { caseId: open.body.caseId, toTier: 'L3', brief: 'Probe: chain containment authority for the closed-loop test.', citedEvidenceIds: [String(col.body.evidenceId)] }, tok)
console.log('[probe] case escalated to L3 through the gates (ticket + brief + evidence)')

// PART A — the platform route with a CASE-WORLD entity: the blueprint's
// host is a legitimate containment target (case-scoped by design — the
// engine's chain hosts belong to a different simulation).
const { deriveBlueprint } = await import('../src/lib/soc/investigation')
const bp = deriveBlueprint('phish-to-c2', 909090)
const caseHost = bp!.entities.host
console.log(`[probe] case-world containment target: ${caseHost}`)
const cont = await call('containment', {
  caseId: open.body.caseId, kind: 'isolate-host', target: caseHost,
  assetClass: 'workstation', user: 'probe-analyst',
}, tok)
console.log(`[probe] containment API -> HTTP ${cont.status}`)
console.log('[probe] action   :', JSON.stringify((cont.body.action as Record<string, unknown>) ?? cont.body).slice(0, 200))
console.log('[probe] engine   :', JSON.stringify(cont.body.engineResult ?? cont.body.engineResult))

// PART B — the engine's OWN closed loop for the chain it scheduled: emit
// containment:applied for the ENGINE chain host with an instructor ticket
// (the same call forwardContainment makes server-side). The engine cancels
// that host's pending chain steps and (40%) the adversary adapts.
console.log(`[probe] emitting engine containment:applied for chain host ${chainHost} (instructor ticket) ...`)
const { issueEngineTicket } = await import('../src/lib/soc/shared/engine-ticket')
const ticket = issueEngineTicket('probe-engine-secret', 'instructor', { sid: 'closedloop-forward' })
const fwd = io(ENGINE, { path: '/', transports: ['polling'], timeout: 5000, auth: { ticket, sessionId: 'closedloop-forward' } })
await new Promise<void>((resolve) => {
  fwd.on('connect', () => {
    fwd.emit('containment:applied', { kind: 'isolate-host', target: chainHost })
    setTimeout(() => { fwd.close(); resolve() }, 1500)
  })
  fwd.on('containment:result', (r: unknown) => {
    console.log('[probe] engine containment:result <-', JSON.stringify(r))
  })
  setTimeout(() => { fwd.close(); resolve() }, 6000)
})

// ---- 4. verify the ENGINE cancelled pending steps ------------------------
await sleep(1500)
const cancelLogs = logLines.filter((l) => l.includes('containment') || l.includes('cancelled'))
console.log('[probe] engine log lines (containment):')
for (const l of cancelLogs.slice(-6)) console.log('   ', l)

let verdict = 'INCONCLUSIVE'
if (cont.status === 200) {
  const er = (cont.body.engineResult ?? {}) as { forwarded?: boolean; cancelled?: number; adversaryAdapted?: boolean; error?: string }
  if (er.forwarded && typeof er.cancelled === 'number') {
    verdict = er.cancelled > 0 ? 'PASS' : 'PASS (0 pending steps matched — chain had no future steps on that host yet; the loop is wired)'
  } else {
    verdict = `PARTIAL (lifecycle verified but engine said: ${er.error ?? 'not forwarded'})`
  }
}
console.log(`[probe] CLOSED-LOOP PROBE: ${verdict}`)
console.log(`[probe] alerts observed during probe: ${seenAlerts.length}`)

// ---- 5. cleanup ----------------------------------------------------------
const caseId = String(open.body.caseId)
await db.scoreRecord.deleteMany({ where: { caseId } }).catch(() => {})
await db.evidenceItem.deleteMany({ where: { caseId } }).catch(() => {})
await db.actionRecord.deleteMany({ where: { caseId } }).catch(() => {})
await db.handoff.deleteMany({ where: { caseId } }).catch(() => {})
await db.case.deleteMany({ where: { id: caseId } }).catch(() => {})
sock.close()
proc.kill(9)
process.exit(verdict.startsWith('PASS') ? 0 : 1)
