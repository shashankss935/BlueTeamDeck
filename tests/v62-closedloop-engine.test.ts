// v62.1 — closed-loop engine wiring contract tests
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'

const src = readFileSync('mini-services/soc-engine/index.ts', 'utf8')

describe('v62.1: the engine answers containment (closed loop, live)', () => {
  test('campaign steps are tracked as cancellable pending timers', () => {
    expect(src).toContain('pendingSteps.set(handle')
    expect(src).toContain('pendingSteps.delete(handle')
  })

  test('applyContainment cancels matching pending steps and models adversary adaptation', () => {
    expect(src).toContain('function applyContainment(')
    expect(src).toContain("kind === 'isolate-host' ? meta.host === target : meta.extIP === target")
    expect(src).toContain('sessionRng.next() < 0.4') // 40% infrastructure re-roll
  })

  test('the socket route is RBAC-gated exactly like the other controls', () => {
    expect(src).toContain("socket.on('containment:applied'")
    expect(src).toContain("roleAtLeast(role, 'instructor')")
    expect(src).toContain('containment:result')
  })

  test('the shared state machine and the engine agree on the adaptation rate', () => {
    // advanced.ts applyContainmentToChain uses rng() < 0.4 — the engine
    // must not drift from the documented rate
    const adv = readFileSync('src/lib/soc/investigation/advanced.ts', 'utf8')
    expect(adv).toContain('rng() < 0.4')
    expect(src).toContain('sessionRng.next() < 0.4')
  })
})
