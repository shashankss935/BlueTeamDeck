// ============================================================
// v167 (P3) — persistence-layer tests: the Prisma twins mirror the
// pure in-memory API and the UNIQUE key enforces session isolation
// at the DATABASE level (not just the map).
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  openSessionPersisted, pinEvidencePersisted, saveTicketPersisted, recordActivityPersisted,
  closeSessionPersisted, hydrateSession, resetAttempt, gradeInvestigation,
  type SessionScope, type StructuredTicket, type GraderBlueprint,
} from '../src/lib/soc/investigation-session'

const scope = (n: number): SessionScope => ({
  // unique per RUN too: the persisted db spans runs and a fixed id would
  // double-record pins into the same row on every rerun
  sessionId: `sess-p${n}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
  scenarioId: 'scn-impossible-travel',
  attemptId: `att-p${n}`,
  mode: 'checklist',
})

const ticket: StructuredTicket = {
  who: 'j.doe', what: 'impossible travel sign-in', when: '2026-12-04 02:14 UTC',
  where: 'VPN → Frankfurt', why: 'geo mismatch', iocs: ['198.51.100.23'], nextAction: 'escalate to L2',
}

const blueprint: GraderBlueprint = {
  expectedVerdict: 'TP',
  coreEvidenceKinds: ['log', 'hr-cmdb'],
  supportingEvidenceKinds: ['intel'],
  expectedActions: ['disable-account'],
  overContainmentActions: ['isolate-tier0'],
}

describe('v167 Prisma persistence twins', () => {
  test('open + hydrate round-trips pins, ticket, actions, chat', async () => {
    const s = scope(1)
    await openSessionPersisted(s)
    await pinEvidencePersisted(s, { kind: 'log', label: 'auth line', detail: 'geo mismatch', relevance: 'core' })
    await pinEvidencePersisted(s, { kind: 'intel', label: 'IP rep', detail: 'malicious host', relevance: 'supporting' })
    await saveTicketPersisted(s, ticket)
    await recordActivityPersisted(s, 'action', 'disable-account')
    await recordActivityPersisted(s, 'chat', 'vq-active')

    const snap = await hydrateSession(s)
    expect(snap).not.toBeNull()
    expect(snap!.pins.length).toBe(2)
    expect(snap!.pins[0]!.kind).toBe('log')
    expect(snap!.pins[1]!.label).toBe('IP rep')
    expect(snap!.ticket!.who).toBe('j.doe')
    expect(snap!.ticket!.iocs).toEqual(['198.51.100.23'])
    expect(snap!.actions).toEqual(['disable-account'])
    expect(snap!.chat).toEqual(['vq-active'])
  })

  test('database-level isolation: a different session/attempt hydrates nothing', async () => {
    const a = scope(2)
    const b = { ...scope(2), attemptId: 'att-other' }
    const c = { ...scope(2), sessionId: 'sess-other' }
    await openSessionPersisted(a)
    await pinEvidencePersisted(a, { kind: 'hr-cmdb', label: 'HR', detail: 'terminated', relevance: 'core' })
    expect(await hydrateSession(b)).toBeNull()       // different attempt
    expect(await hydrateSession(c)).toBeNull()       // different session
    const snapA = await hydrateSession(a)
    expect(snapA!.pins.length).toBe(1)               // a's data untouched
  })

  test('close persists the grade; the pure layer resets for replay', async () => {
    const s = scope(3)
    await openSessionPersisted(s)
    await pinEvidencePersisted(s, { kind: 'log', label: 'auth', detail: 'geo', relevance: 'core' })
    await saveTicketPersisted(s, ticket)
    await recordActivityPersisted(s, 'action', 'disable-account')
    const grade = gradeInvestigation({ ticket, verdict: 'TP', pinned: [{ id: 'pin-1', kind: 'log', label: 'auth', detail: 'geo', relevance: 'core', pinnedAt: new Date().toISOString() }], actions: ['disable-account'], blueprint })
    await closeSessionPersisted(s, grade)
    const snap = await hydrateSession(s)
    expect(snap!.grade).toBeDefined()
    expect((snap!.grade as { total: number }).total).toBe(grade.total)
    // replay path: pure layer cleared, DB grade survives
    expect(resetAttempt(s)).toBe(false) // already reset by close
  })

  test('pin cap: the 21st pin is not persisted (bounded rows)', async () => {
    const s = scope(4)
    await openSessionPersisted(s)
    for (let i = 0; i < 25; i++) {
      await pinEvidencePersisted(s, { kind: 'intel', label: `pin ${i}`, detail: 'd', relevance: 'supporting' })
    }
    const snap = await hydrateSession(s)
    expect(snap!.pins.length).toBe(20)
  })
})
