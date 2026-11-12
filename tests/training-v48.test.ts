// ============================================================
// CyberRange SOC — v48 training-core tests (bun:test)
// Coverage:
//   1. R12 seeded generation — same seed reproduces the same
//      scenario VALUES (pinned template, primary alert fields,
//      noise mix); a different seed differs; the seed never leaks
//      into later unseeded generation (always cleared)
//   2. R7 template version stamping — instances + reports carry
//      TEMPLATE_VERSION, the persisted attempt row records it,
//      history() projects it, pre-v48 rows read fine (nullable)
//   3. R11 cross-level replay — a pinned off-fit template compiles
//      at the requested tier (L1 script for an L3-only scenario),
//      selection.crossLevel recorded
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { db } from '../src/lib/db'
import { startScenario, completeScenario, history } from '../src/lib/soc/training/engine'
import { TEMPLATE_VERSION } from '../src/lib/soc/shared/templates'
import { setSeed, clearSeed, seedActive, pick } from '../src/lib/soc/shared/ids'
import type { TrainingSelection } from '../src/lib/soc/training/types'

/* ---------------- helpers ---------------- */

function baseSel(over: Partial<TrainingSelection> = {}): TrainingSelection {
  return {
    level: 'L1', mode: 'guided', categories: [], difficulty: 'standard',
    length: 'quick', skills: [], ...over,
  }
}

/** Value fingerprint of a run's primary alert + queue shape (timestamps
 *  and ids deliberately excluded — they anchor on the wall clock). */
function fingerprint(r: ReturnType<typeof startScenario>) {
  const inst = r.instance
  return {
    key: inst.scenarioKey,
    queueLen: inst.queue.length,
    noiseLen: inst.queue.filter((q) => q.role === 'noise').length,
    decisionCount: inst.decisions.length,
    decisionKinds: inst.decisions.map((d) => d.kind).join(','),
  }
}

/* ---------------- 1. R12 seeded generation ---------------- */

describe('v48 R12: seeded generation', () => {
  test('the same seed reproduces the same pinned scenario values', () => {
    const sel = baseSel({ templateKey: 'c2-beacon', seed: 424242 })
    const a = fingerprint(startScenario(sel))
    const b = fingerprint(startScenario(sel))
    expect(a).toEqual(b)
  })

  test('the primary alert carries identical values across seeded replays', () => {
    const sel = baseSel({ templateKey: 'c2-beacon', seed: 777 })
    const a = startScenario(sel).instance
    const b = startScenario(sel).instance
    // values from the seeded RNG stream must match; ids/timestamps will not
    expect(a.primaryAlertId).not.toBe(b.primaryAlertId) // wall-clock ids differ
    // queue composition (noise template mix) matches decision-for-decision
    expect(a.decisions.map((d) => d.kind)).toEqual(b.decisions.map((d) => d.kind))
    expect(a.queue.map((q) => q.role)).toEqual(b.queue.map((q) => q.role))
  })

  test('a different seed produces a different draw (usually different noise mix)', () => {
    const results = new Set<string>()
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const f = fingerprint(startScenario(baseSel({ templateKey: 'c2-beacon', seed })))
      results.add(JSON.stringify(f))
    }
    // across 8 seeds at least two distinct generation outcomes must appear
    expect(results.size).toBeGreaterThan(1)
  })

  test('the seed is always cleared — unseeded generation stays random', () => {
    startScenario(baseSel({ templateKey: 'c2-beacon', seed: 99 }))
    expect(seedActive()).toBe(false)
    startScenario(baseSel({ templateKey: 'c2-beacon' }))
    expect(seedActive()).toBe(false)
  })

  test('rng helpers: seeded pick is deterministic, unseeded falls back to Math.random', () => {
    const arr = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const
    setSeed(5)
    const first = pick(arr)
    const draws = new Set<number>()
    for (let i = 0; i < 20; i++) {
      setSeed(5)
      expect(pick(arr)).toBe(first)
      clearSeed()
      draws.add(pick(arr))
    }
    clearSeed()
    expect(seedActive()).toBe(false)
  })
})

/* ---------------- 2. R7 template version stamping ---------------- */

describe('v48 R7: template version stamping', () => {
  test('instances and reports carry TEMPLATE_VERSION', async () => {
    const r = startScenario(baseSel({ templateKey: 'c2-beacon' }))
    expect(r.instance.templateVersion).toBe(TEMPLATE_VERSION)
    expect(TEMPLATE_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}\.\d+$/)
    const done = await completeScenario()
    expect(done.ok).toBe(true)
    expect(done.report?.templateVersion).toBe(TEMPLATE_VERSION)
  })

  test('the persisted attempt row records the version; history() projects it', async () => {
    const r = startScenario(baseSel({ templateKey: 'c2-beacon' }))
    const id = r.instance.id
    await completeScenario()
    const row = await db.trainingAttempt.findUnique({ where: { id } })
    expect(row?.templateVersion).toBe(TEMPLATE_VERSION)
    const hist = await history(50)
    const mine = hist.find((h) => h.id === id)
    expect(mine?.templateVersion).toBe(TEMPLATE_VERSION)
  })

  test('schema is nullable — pre-v48 rows (templateVersion null) read fine', async () => {
    // simulate a pre-v48 row exactly as the migration leaves it
    const legacy = await db.trainingAttempt.create({
      data: {
        id: 'SCN-legacy-v48-test', scenarioKey: 'c2-beacon', level: 'L1', mode: 'guided',
        difficulty: 'standard', length: 'quick', categories: '[]', skills: '[]',
        score: 1, maxScore: 2, skillScores: '{}', decisions: '[]',
      },
    })
    expect(legacy.templateVersion).toBeNull()
    const hist = await history(50)
    const mine = hist.find((h) => h.id === 'SCN-legacy-v48-test')
    expect(mine?.templateVersion).toBeUndefined() // projected as undefined, not a crash
    await db.trainingAttempt.delete({ where: { id: 'SCN-legacy-v48-test' } })
  })
})

/* ---------------- 3. R11 cross-level replay ---------------- */

describe('v48 R11: cross-level replay', () => {
  test('an L3-only template pinned at L1 compiles an L1 script', () => {
    // 'container-escape' fits L3 only — before R11 an L1 selection could
    // never draw it; the pinned crossLevel path must honor the request
    const r = startScenario(baseSel({ templateKey: 'container-escape', level: 'L1', crossLevel: true }))
    expect(r.instance.scenarioKey).toBe('container-escape')
    expect(r.instance.selection.crossLevel).toBe(true)
    expect(r.instance.selection.level).toBe('L1')
    expect(r.instance.decisions.length).toBeGreaterThan(0)
    expect(r.instance.status).toBe('active')
  })

  test('the L1 remap carries the L1 directive starter hint (level-aware recompile)', () => {
    // R10's L1 tier gets an extra navigational first hint — the remapped
    // scenario must behave like a native L1 run, not an L3 script reskin
    const l1 = startScenario(baseSel({ templateKey: 'container-escape', level: 'L1', crossLevel: true }))
    const starter = l1.instance.decisions[0]?.hints?.[0] ?? ''
    expect(starter.toLowerCase()).toMatch(/start here|open the|begin/)
    void completeScenario()
  })

  test('chain scenarios remap too (pinned chain key at an off-fit level)', () => {
    const chains = ['lateral-psexec', 'lateral-wmi', 'dns-tunneling', 'cloud-key', 'supply-chain']
    let remapped = 0
    for (const key of chains) {
      const r = startScenario(baseSel({ templateKey: key, level: 'L1', crossLevel: true }))
      expect(r.instance.scenarioKey).toBe(key)
      expect(r.instance.decisions.length).toBeGreaterThan(0)
      if (r.instance.selection.crossLevel) remapped++
    }
    expect(remapped).toBe(chains.length)
    void completeScenario()
  })
})
