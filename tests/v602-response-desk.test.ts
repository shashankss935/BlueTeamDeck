// ============================================================
// v602 — RESPONSE DESK: the phased response workflow (server gate).
//
// Pins the upgrade contract:
//   * executeContainment accepts the phase (contain | eradicate |
//     recover) and the timeline entry carries the phase label —
//     while a.containment stores every executed response action
//     regardless of phase (grading rules unchanged);
//   * the XP rules keep their exact v13 semantics for every phase;
//   * toggleClosureCheck ticks/unticks closure requirements and
//     records them on the alert (closureChecks) with a timeline note.
// ============================================================
import { describe, expect, test, beforeAll } from 'bun:test'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { resetStoreForTests, ingestAlert, executeContainment, toggleClosureCheck } from '../src/lib/soc/store'
import type { EngineAlert } from '../src/lib/soc/shared/ids'

resetStoreForTests()

function mk(key: string, over: Partial<EngineAlert> = {}): EngineAlert {
  const t = ALERT_TEMPLATES.find((x) => x.key === key) ?? ALERT_TEMPLATES[0]!
  return { ...buildAlert(t), ...over } as EngineAlert
}

function injected(key: string, over: Partial<EngineAlert> = {}): { id: string } {
  const a = mk(key, over)
  ingestAlert(a)
  return { id: a.id }
}

describe('v602 Response Desk — phased response actions', () => {
  beforeAll(() => { resetStoreForTests() })

  test('eradicate-phase actions label the timeline Eradication (containment array still stores them)', async () => {
    const { id } = injected('malware-dropper')
    // classify first so the TP XP rule applies
    const erase = (await import('../src/lib/soc/store')).classifyAlert
    await erase(id, 'True Positive', 80, { mode: 'solo' })
    const plan = (mk('malware-dropper').evidence as never as { response: { eradicate: string[] } }).response.eradicate
    const action = plan[0]!
    const r = await executeContainment(id, action, 'eradicate')
    expect(r.ok).toBe(true)
    expect(r.alert?.containment).toContain(action)
    const tl = r.alert?.timeline ?? []
    expect(tl.some((t) => t.text.startsWith('Eradication:'))).toBe(true)
    expect(tl.some((t) => t.text.startsWith('Containment:'))).toBe(false)
  })

  test('recover-phase actions label the timeline Recovery', async () => {
    const { id } = injected('ransomware', { id: 'ALT-REC-1' })
    const plan = (mk('ransomware').evidence as never as { response: { recover: string[] } }).response.recover
    const r = await executeContainment(id, plan[0]!, 'recover')
    expect(r.ok).toBe(true)
    expect(r.alert?.timeline.some((t) => t.text.startsWith('Recovery:'))).toBe(true)
  })

  test('default phase stays Contain (legacy callers unchanged)', async () => {
    const { id } = injected('ssh-bruteforce', { id: 'ALT-LEG-1' })
    const plan = (mk('ssh-bruteforce').evidence as never as { response: { contain: string[] } }).response.contain
    const r = await executeContainment(id, plan[0]!)
    expect(r.ok).toBe(true)
    expect(r.alert?.timeline.some((t) => t.text.startsWith('Containment:'))).toBe(true)
  })

  test('a response action in ANY phase on an unclassified alert still reads as premature (-2 process rule)', async () => {
    const { id } = injected('phishing-url-click', { id: 'ALT-UNC-1' })
    const plan = (mk('phishing-url-click').evidence as never as { response: { contain: string[] } }).response.contain
    const r = await executeContainment(id, plan[0]!, 'eradicate')
    expect(r.ok).toBe(true)
    expect(r.xpDelta).toBe(-2)
    expect((r.message ?? '').includes('UNCLASSIFIED')).toBe(true)
  })

  test('toggleClosureCheck ticks and unticks with a timeline record', async () => {
    const { id } = injected('malware-dropper', { id: 'ALT-CLO-1' })
    const item = 'process tree captured'
    const on = await toggleClosureCheck(id, item)
    expect(on.ok).toBe(true)
    expect(on.alert?.closureChecks ?? []).toContain(item)
    expect(on.alert?.timeline.some((t) => t.text.includes('Closure requirement ticked'))).toBe(true)
    const off = await toggleClosureCheck(id, item)
    expect(off.ok).toBe(true)
    expect(off.alert?.closureChecks ?? []).not.toContain(item)
    expect(off.alert?.timeline.some((t) => t.text.includes('Closure requirement unticked'))).toBe(true)
  })

  test('toggleClosureCheck rejects resolved alerts (no post-closure edits)', async () => {
    const { id } = injected('ssh-bruteforce', { id: 'ALT-CLO-2' })
    const { resolveAlert, classifyAlert } = await import('../src/lib/soc/store')
    await classifyAlert(id, 'False Positive', 90, { mode: 'solo' })
    await resolveAlert(id)
    const r = await toggleClosureCheck(id, 'anything')
    expect(r.ok).toBe(false)
  })
})
