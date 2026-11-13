// ============================================================
// CyberRange SOC — v52 campaign memory tests (bun:test)
// Coverage:
//   1. Pure memory model — remember + pick-returning lifecycle:
//      keyed by extIP|domain, encounter counting, span math,
//      min-idle gate, capacity eviction, note grounding
//   2. buildAlert integration — the campaignNote lands in the
//      analyst-visible description (and ONLY the description)
//   3. Engine contract — the memory module drives startChain's
//      RETURN- chainId path (engine source contract check)
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  emptyMemory, rememberEncounter, pickReturningAdversary, memoryNote,
  memoryKey, MAX_ADVERSARIES, type AdversaryMemory,
} from '../src/lib/soc/shared/adversary-memory'
import { ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'
import { buildAlert, CHAINS } from '../src/lib/soc/shared/templates'

const NOW = Date.parse('2026-11-12T12:00:00Z')
const at = (hoursAgo: number) => new Date(NOW - hoursAgo * 3_600_000).toISOString()

/* ---------------- 1. pure model ---------------- */

describe('v52 adversary memory: lifecycle', () => {
  test('an encounter is remembered; a quiet adversary is picked with span math', () => {
    const mem = emptyMemory()
    rememberEncounter(mem, { extIP: '198.51.100.7', domain: 'cdn-attacker.example', at: at(50), chainId: 'CHAIN-AAAA', label: 'Phish to C2', mitreIds: ['T1566', 'T1071'] })
    const sel = pickReturningAdversary(mem, NOW, 10 * 60_000)
    expect(sel).not.toBeNull()
    expect(sel!.adversary.extIP).toBe('198.51.100.7')
    expect(sel!.encounterNumber).toBe(2)
    expect(sel!.daysSinceFirst).toBe(2) // 50h ago → 2 days
    expect(sel!.hoursSinceLast).toBe(50)
    expect(sel!.previousTechniques).toEqual(['T1566', 'T1071'])
  })

  test('a recently active adversary is NOT resurrected (min-idle gate)', () => {
    const mem = emptyMemory()
    rememberEncounter(mem, { extIP: '198.51.100.9', domain: 'fresh.example', at: at(0.05) }) // 3 min ago
    expect(pickReturningAdversary(mem, NOW, 10 * 60_000)).toBeNull()
    // after the idle window passes, the same adversary becomes eligible
    const later = NOW + 15 * 60_000
    const sel = pickReturningAdversary(mem, later, 10 * 60_000)
    expect(sel?.adversary.domain).toBe('fresh.example')
  })

  test('the same infrastructure pair keeps ONE timeline across campaigns', () => {
    const mem = emptyMemory()
    rememberEncounter(mem, { extIP: '198.51.100.7', domain: 'cdn-attacker.example', at: at(96), chainId: 'CHAIN-A1', label: 'Recon', mitreIds: ['T1595'] })
    rememberEncounter(mem, { extIP: '198.51.100.7', domain: 'cdn-attacker.example', at: at(48), chainId: 'CHAIN-A2', label: 'Phish to C2', mitreIds: ['T1566'] })
    rememberEncounter(mem, { extIP: '198.51.100.7', domain: 'cdn-attacker.example', at: at(2), chainId: 'RETURN-B1', label: 'Ransomware staging', mitreIds: ['T1486'] })
    expect(mem.adversaries).toHaveLength(1)
    const adv = mem.adversaries[0]
    expect(adv.encounters).toHaveLength(3)
    expect(adv.firstSeen).toBe(at(96))
    expect(adv.lastSeen).toBe(at(2))
    const sel = pickReturningAdversary(mem, NOW + 10 * 60_000, 10 * 60_000)!
    expect(sel.encounterNumber).toBe(4)
    expect(sel.previousTechniques).toEqual(['T1595', 'T1566', 'T1486']) // deduped, ordered by encounter
  })

  test('memory holds the 12 most recently active adversaries (capacity eviction)', () => {
    const mem: AdversaryMemory = emptyMemory()
    for (let i = 0; i < MAX_ADVERSARIES + 3; i++) {
      rememberEncounter(mem, { extIP: `198.51.100.${i}`, domain: `a${i}.example`, at: at(MAX_ADVERSARIES + 3 - i) })
    }
    expect(mem.adversaries).toHaveLength(MAX_ADVERSARIES)
    // the three OLDEST were evicted — the 12 newest stay (i = 3..14)
    for (const a of mem.adversaries) expect(Number(a.domain.match(/(\d+)/)![1])).toBeGreaterThanOrEqual(3)
    void memoryKey
  })

  test('memoryNote grounds every claim in the recorded memory', () => {
    const mem = emptyMemory()
    rememberEncounter(mem, { extIP: '198.51.100.7', domain: 'cdn-attacker.example', at: at(30), chainId: 'CHAIN-A1', label: 'Phish to C2', mitreIds: ['T1566', 'T1071'] })
    const sel = pickReturningAdversary(mem, NOW, 10 * 60_000)!
    const note = memoryNote(sel, NOW)
    expect(note).toContain('198.51.100.7')
    expect(note).toContain('cdn-attacker.example')
    expect(note).toContain('encounter 2')
    expect(note).toContain('T1566')
    // public context only — no verdict material can exist in the note
    expect(note).not.toMatch(/groundTruth|correct disposition|True Positive/)
  })
})

/* ---------------- 2. buildAlert integration ---------------- */

describe('v52 campaignNote — v60 P1.1 contract: separate field, platform re-joins', () => {
  test('a returning-ctx alert carries the note as its own field; the platform re-joins it at ingest', () => {
    const tmpl = ALERT_TEMPLATES[0]
    const note = 'INFRASTRUCTURE MATCH: 198.51.100.7 / cdn-attacker.example was observed before — encounter 2.'
    const returning = buildAlert(tmpl, { extIP: '198.51.100.7', domain: 'cdn-attacker.example', campaignNote: note }, 'RETURN-AB12', 'C2 beaconing — returning adversary (encounter 2)')
    // v60 P1.1: the note travels as its own field so the socket split can
    // withhold it; the platform re-joins it into the description server-side
    expect(returning.campaignNote).toBe(note)
    expect(returning.description).not.toContain('INFRASTRUCTURE MATCH')
    expect(returning.chainId).toBe('RETURN-AB12')
    const fresh = buildAlert(tmpl, { extIP: '203.0.113.5', domain: 'other.example' })
    expect(fresh.campaignNote).toBeUndefined()
    // the note is PUBLIC context — it must never leak grading fields
    expect(returning.campaignNote).not.toMatch(/groundTruth|correct disposition/)
  })

  test('every chain provides step techniques the engine can remember', () => {
    for (const c of CHAINS) {
      for (const step of c.steps) {
        const t = ALERT_TEMPLATES.find((x) => x.key === step.template)
        expect(t, `chain ${c.key} step template ${step.template} exists`).toBeDefined()
        expect(t!.gen().mitreId).toMatch(/^T\d{4}/)
      }
    }
  })
})

/* ---------------- 3. engine contract ---------------- */

describe('v52 engine wires the memory module', () => {
  test('engine source imports the memory model, persists to memory.json and emits RETURN- chains', () => {
    const src = readFileSync(new URL('../mini-services/soc-engine/index.ts', import.meta.url), 'utf8')
    expect(src).toContain("from '../../src/lib/soc/shared/adversary-memory'")
    expect(src).toContain('memory.json')
    expect(src).toContain('RETURN-')
    expect(src).toContain('adversary:force-return')
    expect(src).toContain('rememberEncounter(')
  })
})
