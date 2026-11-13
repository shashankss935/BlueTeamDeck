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
    // craft a memory at the budget edge: 25 adversaries x 20 encounters = 500,
    // with increasing lastSeen so actor-0 is the oldest
    for (let a = 0; a < 25; a++) {
      mem.adversaries.push({
        id: memoryKey(`203.0.113.${a + 1}`, `actor-${a}.example`),
        extIP: `203.0.113.${a + 1}`,
        domain: `actor-${a}.example`,
        firstSeen: new Date(Date.UTC(2026, 0, 1 + a)).toISOString(),
        lastSeen: new Date(Date.UTC(2026, 0, 1 + a)).toISOString(),
        encounters: Array.from({ length: 20 }, (_, e) => ({
          at: new Date(Date.UTC(2026, 0, 1 + a)).toISOString(),
          chainId: `CHAIN-${a}-${e}`,
          label: `encounter ${a}/${e}`,
          techniques: [],
        })),
      })
    }
    // one more campaign tips the budget: 501 -> rotation drops the oldest
    rememberEncounter(mem, {
      extIP: '203.0.113.99', domain: 'actor-new.example',
      chainId: 'CHAIN-NEW', label: 'the newest actor',
      at: new Date(Date.UTC(2026, 5, 1)).toISOString(),
    })
    const total = mem.adversaries.reduce((n, x) => n + x.encounters.length, 0)
    expect(total).toBeLessThanOrEqual(TOTAL_ENCOUNTERS_CAP)
    // the OLDEST adversary lost its first encounter (rotation), not the newest
    const oldest = mem.adversaries.find((x) => x.id === memoryKey('203.0.113.1', 'actor-0.example'))
    expect(oldest).toBeDefined()
    expect(oldest!.encounters[0].chainId).toBe('CHAIN-0-1') // CHAIN-0-0 rotated out
    // the newest actor is intact
    expect(mem.adversaries.find((x) => x.id === memoryKey('203.0.113.99', 'actor-new.example'))).toBeDefined()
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
