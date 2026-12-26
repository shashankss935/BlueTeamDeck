// ============================================================
// v50x Part C — the Workflow Desk route pins.
//
// The engine shipped in Part 3; Part C adds the three desk views
// + the UI. This suite pins the ROUTE contract end to end with the
// real DB and the real session fixture:
//   1. every desk view is session-walled (401 anonymous)
//   2. intake is deterministic + truth-BLIND (severity is a pure
//      hash function of the family id — never the family truth) and
//      never offers the FN-lane families
//   3. the bundle view serves ONLY the tier-visible slice + business
//      context — never fullChain, never truth
//   4. the full L1→L2 loop through the ROUTE: claim → start-triage →
//      raise (a packet pinned to the VISIBLE slice validates — the
//      tier-fair rule) → l2-pickup → confirm-incident → the queue
//      view reflects every hop
// ============================================================

import { describe, test, expect, beforeAll } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { GET, POST } from '@/app/api/soc/workflow/route'
import { db } from '@/lib/db'
import { TEST_COOKIE, fixtureUserId } from './authed'

const UID = fixtureUserId('learner')

function wfGet(view: string, params: Record<string, string> = {}, cookie = TEST_COOKIE): Promise<Response> {
  const qs = new URLSearchParams({ view, ...params })
  return GET(new Request(`http://localhost/api/soc/workflow?${qs}`, {
    headers: cookie ? { cookie } : {},
  }) as never)
}
function wfPost(body: Record<string, unknown>, cookie = TEST_COOKIE): Promise<Response> {
  return POST(new Request('http://localhost/api/soc/workflow', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  }) as never)
}

beforeAll(async () => {
  await db.workflowAlert.deleteMany({ where: { userId: UID } })
  await db.workflowTransition.deleteMany({ where: { userId: UID } })
  await db.qAReview.deleteMany({ where: { userId: UID } })
  await db.workflowIncident.deleteMany({ where: { userId: UID } })
  await db.shiftHandover.deleteMany({ where: { userId: UID } })
})

describe('v50x Part C — desk views are session-walled', () => {
  test('intake / queue / bundle all bounce 401 without a session', async () => {
    for (const view of ['intake', 'queue', 'bundle']) {
      const res = await wfGet(view, view === 'bundle' ? { family: 'saas-login-new-ip', seed: '7' } : {}, '')
      expect(res.status).toBe(401)
    }
  })
})

describe('v50x Part C — intake view', () => {
  test('deterministic + truth-BLIND severity, no FN-lane families, real labels', async () => {
    const res = await wfGet('intake')
    expect(res.status).toBe(200)
    const d = await res.json()
    expect(d.ok).toBe(true)
    expect(d.band).toBe('L1')
    expect(d.intake.length).toBeGreaterThan(5)
    // FN hunt lane is never an intake alert
    for (const r of d.intake) expect(r.family).not.toBe('edr-agent-telemetry-gap')
    // every row carries the neutral family label + a deterministic seed
    for (const r of d.intake) {
      expect(typeof r.label).toBe('string')
      expect(r.label.length).toBeGreaterThan(3)
      expect(Number.isInteger(r.seed)).toBe(true)
      expect(['Low', 'Medium', 'High', 'Critical']).toContain(r.severity)
    }
    // determinism: a second draw is byte-identical
    const res2 = await wfGet('intake')
    const d2 = await res2.json()
    expect(JSON.stringify(d2.intake)).toBe(JSON.stringify(d.intake))
    // truth-BLIND: severity is a pure function of the family id — no
    // family truth field exists anywhere in the payload
    expect(JSON.stringify(d)).not.toMatch(/groundTruth|truthLabel|fullChain|True Positive/)
  })
})

describe('v50x Part C — bundle view (tier-visible slice only)', () => {
  test('serves events + business context; NEVER the full chain or truth', async () => {
    const res = await wfGet('bundle', { family: 'saas-login-new-ip', seed: '7', band: 'L1' })
    expect(res.status).toBe(200)
    const d = await res.json()
    expect(d.ok).toBe(true)
    expect(Array.isArray(d.events)).toBe(true)
    expect(d.events.length).toBeGreaterThan(0)
    expect(d.events.length).toBeLessThanOrEqual(8) // the L1 visible slice
    expect(Array.isArray(d.context.cmdb)).toBe(true)
    expect(Array.isArray(d.context.hr)).toBe(true)
    expect(Array.isArray(d.context.baseline30d)).toBe(true)
    const raw = JSON.stringify(d)
    expect(raw).not.toMatch(/fullChain|groundTruth|truthLabel|True Positive/)
    // the L2 slice of the SAME instance is strictly wider
    const resL2 = await wfGet('bundle', { family: 'saas-login-new-ip', seed: '7', band: 'L2' })
    const dL2 = await resL2.json()
    expect(dL2.events.length).toBeGreaterThanOrEqual(d.events.length)
    expect(dL2.hypotheses?.length ?? 0).toBeGreaterThan(0) // L2 depth ships hypotheses
  })
  test('unknown family bounces 400 honestly', async () => {
    const res = await wfGet('bundle', { family: 'nope-does-not-exist', seed: '7' })
    expect(res.status).toBe(400)
  })
})

describe('v50x Part C — the full L1→L2 loop through the ROUTE (tier-fair raise)', () => {
  const alertId = `WF-saas-login-new-ip-s7-routetest01`
  test('claim → start-triage → raise (visible-slice packet) → PENDING_L2 → pickup → confirm → queue reflects', async () => {
    // claim
    const claim = await (await wfPost({ op: 'transition', alertId, via: 'claim', severity: 'Medium' })).json()
    expect(claim.ok).toBe(true)
    expect(claim.status).toBe('CLAIMED')
    // start triage
    const start = await (await wfPost({ op: 'transition', alertId, via: 'start-triage' })).json()
    expect(start.status).toBe('TRIAGING_L1')
    // the visible L1 bundle the desk works from
    const bundle = await (await wfGet('bundle', { family: 'saas-login-new-ip', seed: '7', band: 'L1' })).json()
    const evs = bundle.events as Array<{ event_id: string; event_ts: string; user?: string | null; host?: string | null; domain?: string | null }>
    expect(evs.length).toBeGreaterThan(0)
    // a TIER-FAIR packet: pins + timeline + scope all inside the L1-visible
    // slice — an L1 must never be punished for not seeing the hidden tail
    const entity = evs.find((e) => e.user || e.host)?.user ?? evs.find((e) => e.host)?.host ?? 'the affected identity'
    const packet = {
      iocs: [], affectedUsers: evs.map((e) => e.user).filter(Boolean).slice(0, 3),
      affectedAssets: evs.map((e) => e.host).filter(Boolean).slice(0, 3),
      pinnedEventIds: evs.map((e) => e.event_id),
      actionsTaken: ['viewed the L1-visible bundle', 'checked baseline and change tickets'],
      containmentState: 'none — monitoring only, no containment action taken yet',
      timeline: [
        { at: evs[0]!.event_ts, text: 'first observed event in the visible window' },
        { at: evs[evs.length - 1]!.event_ts, text: 'last observed event in the visible window' },
      ],
      scopeCandidates: [],
      whySuspicious: `The observed chain contradicts the 30-day baseline for ${entity} — flagging for L2 review with the ticket baseline consulted.`,
      scopeConclusion: `Scope appears limited to ${entity} in the visible window — no lateral hosts observed.`,
      contradictingEvidence: 'checked change tickets and HR records for this window',
      falsification: 'if this were sanctioned activity it would carry a change ticket covering the same entities and window',
      confidence: 70, unknowns: ['the exact initial access vector'],
      requestedAction: 'L2 validation + containment decision',
    }
    const raise = await (await wfPost({
      op: 'transition', alertId, via: 'raise',
      family: 'saas-login-new-ip', seed: 7, band: 'L1',
      payload: { raisePacket: packet },
    })).json()
    expect(raise.ok).toBe(true)
    expect(raise.status).toBe('PENDING_L2')
    // L2 desk picks it up and confirms the incident
    const pickup = await (await wfPost({ op: 'transition', alertId, via: 'l2-pickup' })).json()
    expect(pickup.status).toBe('TRIAGING_L2')
    const confirm = await (await wfPost({ op: 'transition', alertId, via: 'confirm-incident', payload: { note: 'validated by L2' } })).json()
    expect(confirm.ok).toBe(true)
    expect(confirm.status).toBe('INCIDENT_L3')
    const inc = await db.workflowIncident.findFirst({ where: { alertId } })
    expect(inc?.userId).toBe(UID)
    // the queue view reflects the whole journey
    const q = await (await wfGet('queue')).json()
    const row = (q.queue as Array<{ alertId: string; status: string }>).find((r) => r.alertId === alertId)
    expect(row?.status).toBe('INCIDENT_L3')
  })
  test('the queue view carries the raise packet back for the L2 desk (the analyst OWN work, no grading truth)', async () => {
    const q = await (await wfGet('queue')).json()
    const row = (q.queue as Array<{ alertId: string; raisePacket: Record<string, unknown> | null }>).find((r) => r.alertId === alertId)
    expect(row?.raisePacket).toBeTruthy()
    expect(String(row!.raisePacket!.whySuspicious)).toContain('baseline')
    expect(JSON.stringify(q)).not.toMatch(/groundTruth|truthLabel|fullChain/)
  })
})

// ============================================================
// v50x Part G — the L2-pickup UI wiring + the evidence contrast.
//
// The engine has always defined the 'l2-pickup' hop and the loop
// test above exercises it through the route — but the component
// never FIRED it: openL2 loaded the bundle while the row stayed
// PENDING_L2, and the L2 decision buttons render only for
// TRIAGING_L2, so a learner using the board could never reach an
// L2 decision at all. These pins hold the wiring in place:
//   1. the pickup fires the real transition BEFORE the bundle load
//      (PENDING_L2 gate + via 'l2-pickup' + fresh version adopted)
//   2. the raise bounce adopts the incremented version (no
//      STALE_VERSION retry loop)
//   3. the evidence contrast block renders pins-vs-slice counts
//   4. the return action + the shell link stay on the board
// ============================================================
describe('v50x Part G — the WorkflowBoard l2-pickup wiring (component source pins)', () => {
  const src = readFileSync(join(process.cwd(), 'src/components/soc/workflow-board.tsx'), 'utf-8')

  test("the pickup fires the engine's l2-pickup hop before the bundle load, adopting the fresh version", () => {
    // the PENDING_L2 gate + the transition + version adoption all inside openL2
    const openL2Body = src.slice(src.indexOf('const openL2'), src.indexOf("const [oob, setOob]"))
    expect(openL2Body).toContain(`via: 'l2-pickup'`)
    expect(openL2Body).toContain("row.status === 'PENDING_L2'")
    expect(openL2Body).toContain('version: data.version ?? row.version')
    // the transition must run BEFORE the bundle fetch inside that body
    expect(openL2Body.indexOf(`via: 'l2-pickup'`)).toBeLessThan(openL2Body.indexOf("wfGet('bundle'"))
    // the pickup button on a PENDING_L2 row opens the panel through openL2
    expect(src).toContain('Pick up for validation')
  })

  test('a returned raise adopts the bounced version before the retry', () => {
    const raiseBody = src.slice(src.indexOf('const submitRaise'), src.indexOf('// ---------- the L2 desk'))
    expect(raiseBody).toContain('RETURNED_BY_L2')
    expect(raiseBody).toContain('typeof data.version')
    // the engine response carries the bounced version (engine contract)
    const engine = readFileSync(join(process.cwd(), 'src/lib/soc/workflow/engine.ts'), 'utf-8')
    expect(engine).toMatch(/RETURNED_BY_L2', returnCodes: v\.deficiencies, validationSummary: v\.summary, status: bounced\.status as WfStatus, version: bounced\.version/)
  })

  test('the evidence contrast block renders pins-vs-slice counts with test ids', () => {
    expect(src).toContain('data-testid="l2-evidence-contrast"')
    expect(src).toContain('data-testid="l2-contrast-holds"')
    expect(src).toContain('data-testid="l2-contrast-absent"')
    expect(src).toContain('data-testid="l2-contrast-unpinned"')
    expect(src).toContain('deeper-slice events the packet did not pin')
  })

  test('the return action and the shell link stay on the board', () => {
    expect(src).toContain(`hop(active, 'return-to-l1'`)
    expect(src).toContain('Return to L1')
    expect(src).toContain('← back to the workspace')
  })
})
