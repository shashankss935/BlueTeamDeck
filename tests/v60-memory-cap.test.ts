// ============================================================
// v60 P1.7 — adversary memory rotation: the global encounter budget
// keeps memory.json bounded no matter how long the campaign world
// runs. (Per-adversary 20 / per-pool 12 caps existed since v52; the
// global 500-encounter budget is new.)
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  emptyMemory, rememberEncounter, TOTAL_ENCOUNTERS_CAP,
  MAX_ADVERSARIES, MAX_ENCOUNTERS, memoryKey,
} from '../src/lib/soc/shared/adversary-memory'

describe('v60 P1.7: memory.json stays bounded (global encounter budget)', () => {
  test('when the 500-encounter budget is exceeded, the OLDEST encounters rotate out', () => {
    const mem = emptyMemory()
    // Through the API the budget is unreachable (12 adversaries x 20
    // encounters = 240 < 500), so this test simulates the state the cap
    // actually defends against: a LEGACY / hand-edited memory.json written
    // before the per-adversary cap existed — 12 adversaries x 50 encounters
    // = 600, with increasing lastSeen so actor-0 is the oldest.
    // (25 adversaries would just trip the pool cap first — tested below.)
    for (let a = 0; a < 12; a++) {
      mem.adversaries.push({
        id: memoryKey(`203.0.113.${a + 1}`, `actor-${a}.example`),
        extIP: `203.0.113.${a + 1}`,
        domain: `actor-${a}.example`,
        firstSeen: new Date(Date.UTC(2026, 0, 1 + a)).toISOString(),
        lastSeen: new Date(Date.UTC(2026, 0, 1 + a)).toISOString(),
        encounters: Array.from({ length: 50 }, (_, e) => ({
          at: new Date(Date.UTC(2026, 0, 1 + a)).toISOString(),
          chainId: `CHAIN-${a}-${e}`,
          label: `encounter ${a}/${e}`,
          techniques: [],
        })),
      })
    }
    // remembering on the NEWEST existing adversary (no pool eviction):
    // its own per-adversary splice drops 31, leaving 570 > 500, so the
    // global budget must rotate the OLDEST out until back at 500
    rememberEncounter(mem, {
      extIP: '203.0.113.12', domain: 'actor-11.example',
      chainId: 'CHAIN-NEW', label: 'the newest actor strikes again',
      at: new Date(Date.UTC(2026, 5, 1)).toISOString(),
    })
    const total = mem.adversaries.reduce((n, x) => n + x.encounters.length, 0)
    expect(total).toBe(TOTAL_ENCOUNTERS_CAP)
    // actor-0 (oldest) was drained completely and evicted; actor-1 lost its
    // first 20 — the OLDEST encounters rotated, not the newest
    expect(mem.adversaries.find((x) => x.id === memoryKey('203.0.113.1', 'actor-0.example'))).toBeUndefined()
    const second = mem.adversaries.find((x) => x.id === memoryKey('203.0.113.2', 'actor-1.example'))
    expect(second).toBeDefined()
    expect(second!.encounters[0].chainId).toBe('CHAIN-1-20') // 0..19 rotated out
    // the newest actor keeps its 20 most recent encounters
    const newest = mem.adversaries.find((x) => x.id === memoryKey('203.0.113.12', 'actor-11.example'))
    expect(newest).toBeDefined()
    expect(newest!.encounters.length).toBe(MAX_ENCOUNTERS)
    expect(mem.adversaries.every((x) => x.encounters.length > 0)).toBeTrue()
  })

  test('per-pool caps still hold (12 adversaries x 20 encounters) — the global budget stays an invariant, not a second-class limit', () => {
    const mem = emptyMemory()
    for (let a = 0; a < 20; a++) {
      // one actor = one (extIP, domain): a realistic long-running world
      for (let e = 0; e < MAX_ENCOUNTERS; e++) {
        rememberEncounter(mem, {
          extIP: `198.51.100.${a + 1}`, domain: `d${a}.example`,
          chainId: `CHAIN-${a}-${e}`, label: 'cap check',
          at: new Date(Date.UTC(2026, 0, 1 + a, e % 24)).toISOString(),
        })
      }
    }
    expect(mem.adversaries.length).toBeLessThanOrEqual(MAX_ADVERSARIES)
    const total = mem.adversaries.reduce((n, x) => n + x.encounters.length, 0)
    expect(total).toBeLessThanOrEqual(TOTAL_ENCOUNTERS_CAP)
    expect(mem.adversaries.every((x) => x.encounters.length <= MAX_ENCOUNTERS)).toBeTrue()
  })
})
