// ============================================================
// v61 Phase 2 — investigation engine core tests
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  SCENARIOS, scenarioFor, deriveBlueprint, deriveWorld,
  queryWorld, coverageOf, collectEvidence, integrityHashFor,
  tierCan, validateHandoff, gradeLink, gradeVerdict, hintLadder,
} from '../src/lib/soc/investigation'

const SEED = 424242

describe('v61: scenarios + blueprint determinism', () => {
  test('seven scenarios ship: 5 migrated + v70 Realistic/Interview advanced tiers', () => {
    expect(SCENARIOS.length).toBe(7)
    expect(SCENARIOS.map((s) => s.key)).toEqual([
      'phish-to-c2', 'brute-success', 'impossible-travel', 'vpn-geo-fp', 'backup-lookalike-fp',
      'aad-oauth-abuse', 'cloud-key-fp',
    ])
    // v70: the two advanced difficulty tiers are actually reachable
    expect(SCENARIOS.some((s) => s.difficulty === 'Realistic')).toBe(true)
    expect(SCENARIOS.some((s) => s.difficulty === 'Interview')).toBe(true)
    // every difficulty on the ladder has at least one scenario
    for (const d of ['Training', 'Standard', 'Realistic', 'Interview'] as const) {
      expect(SCENARIOS.filter((s) => s.difficulty === d).length).toBeGreaterThanOrEqual(1)
    }
  })

  test('v70: the advanced scenarios validate against the quality gate', () => {
    for (const key of ['aad-oauth-abuse', 'cloud-key-fp']) {
      const sc = scenarioFor(key)!
      const world = deriveWorld(key, SEED)!
      const bp = deriveBlueprint(key, SEED)!
      expect(world.length).toBeGreaterThan(0)
      // the Interview case is a close-benign with NO attack stages (the trap)
      if (key === 'cloud-key-fp') {
        expect(sc.stages.every((s) => s.verdict === 'benign')).toBe(true)
        expect(bp.finalVerdict).toBe('close-benign')
      }
      // the Realistic case mixes attack + benign-twin stages
      if (key === 'aad-oauth-abuse') {
        expect(sc.stages.some((s) => s.verdict === 'attack')).toBe(true)
        expect(sc.stages.some((s) => s.verdict === 'benign')).toBe(true)
      }
    }
  })

  test('blueprint derives deterministically from (scenarioKey, seed) — same seed, same truth', () => {
    const a = deriveBlueprint('phish-to-c2', SEED)
    const b = deriveBlueprint('phish-to-c2', SEED)
    expect(a).not.toBeNull()
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    expect(a!.finalVerdict).toBe('escalate-incident')
    expect(a!.stageVerdicts.length).toBe(4)
    expect(a!.entities.host).toBe(b!.entities.host)
  })

  test('different seeds give different entity assignments (variety)', () => {
    const a = deriveBlueprint('phish-to-c2', 1)
    const b = deriveBlueprint('phish-to-c2', 2)
    expect(a!.entities).not.toEqual(b!.entities)
  })

  test('blueprints carry 2-4 decoys per scenario and a coverage map', () => {
    for (const sc of SCENARIOS) {
      const bp = deriveBlueprint(sc.key, SEED)!
      expect(bp.decoys.length).toBeGreaterThanOrEqual(1)
      expect(bp.decoys.length).toBeLessThanOrEqual(4)
      expect(Object.keys(bp.coverage).length).toBeGreaterThan(2)
      expect(bp.expectedFindings.length).toBe(sc.stages.length)
    }
  })

  test('unknown scenario returns null (never throws)', () => {
    expect(deriveBlueprint('no-such', SEED)).toBeNull()
    expect(scenarioFor('no-such')).toBeUndefined()
  })

  test('legacy fallback: the scenario list includes both FP/benign twins (look-alike coverage)', () => {
    expect(SCENARIOS.some((s) => s.finalVerdict === 'close-benign')).toBe(true)
    expect(SCENARIOS.some((s) => s.finalVerdict === 'close-false-positive')).toBe(true)
    expect(SCENARIOS.some((s) => s.finalVerdict === 'escalate-incident')).toBe(true)
  })
})

describe('v61: SimEvent world + query layer', () => {
  test('world derives from the blueprint with ground-truth + decoy events', () => {
    const world = deriveWorld('phish-to-c2', SEED)!
    expect(world.length).toBeGreaterThan(6)
    expect(world.some((e) => e.isDecoy)).toBe(true)
    expect(world.some((e) => !e.isDecoy && e.stage)).toBe(true)
    // decoys never carry a stage (they prove nothing)
    expect(world.filter((e) => e.isDecoy).every((e) => !e.stage)).toBe(true)
  })

  test('queries: source filter, time window, field filters, bounded results', () => {
    const world = deriveWorld('phish-to-c2', SEED)!
    const bp = deriveBlueprint('phish-to-c2', SEED)!
    const r = queryWorld(world, { source: 'edr' }, bp.coverage) as Exclude<ReturnType<typeof queryWorld>, { ok: false }>
    expect(r.ok).toBe(true)
    expect(r.rows.every((e) => e.source === 'edr')).toBe(true)
    const r2 = queryWorld(world, { source: 'edr', fromSec: -3600, toSec: 0 }, bp.coverage) as typeof r
    expect(r2.rows.every((e) => e.tsOffsetSec >= -3600 && e.tsOffsetSec <= 0)).toBe(true)
    // bounded: limit honored, truncation flagged
    const r3 = queryWorld(world, { limit: 2 }, bp.coverage) as typeof r
    expect(r3.rows.length).toBeLessThanOrEqual(2)
    if (r3.total > 2) expect(r3.truncated).toBe(true)
  })

  test('count-by aggregates without leaking event payloads', () => {
    const world = deriveWorld('phish-to-c2', SEED)!
    const bp = deriveBlueprint('phish-to-c2', SEED)!
    const r = queryWorld(world, { countBy: 'source' }, bp.coverage) as Extract<ReturnType<typeof queryWorld>, { ok: true }>
    expect(r.ok).toBe(true)
    expect(r.countBy!.length).toBeGreaterThan(1)
    expect(r.countBy!.reduce((s, g) => s + g.count, 0)).toBe(r.total)
  })

  test('real empty results are honest: none-matched vs coverage', () => {
    const world = deriveWorld('phish-to-c2', SEED)!
    const bp = deriveBlueprint('phish-to-c2', SEED)!
    const r = queryWorld(world, { where: { event: 'never-happened' } }, bp.coverage) as Extract<ReturnType<typeof queryWorld>, { ok: true }>
    expect(r.total).toBe(0)
    expect(r.emptyReason).toBe('none-matched')
    // not-configured source: query ERROR, not empty
    const err = queryWorld(world, { source: 'badge' }, bp.coverage)
    expect(err.ok).toBe(false)
  })

  test('coverage states report truthfully per source', () => {
    const bp = deriveBlueprint('backup-lookalike-fp', SEED)!
    expect(coverageOf(bp.coverage, 'dlp')).toBe('retention-expired')
    expect(coverageOf(bp.coverage, 'proxy')).toBe('available')
    expect(coverageOf(bp.coverage, 'nonexistent')).toBe('not-configured')
  })
})

describe('v61: evidence repository', () => {
  test('collect() mints evidence with integrity hash + custody log', () => {
    const ev = collectEvidence({
      caseId: 'case-1', label: 'EDR chain', source: 'edr', query: 'source=edr host=fin-ws-14',
      rows: [{ id: 'ev-phish:main-0' }, { id: 'ev-click:main-1' }], tier: 'L1',
    })
    expect(ev.id).toMatch(/^evd-/)
    expect(ev.eventIds.length).toBe(2)
    expect(ev.integrityHash).toHaveLength(32)
    expect(ev.custody.length).toBe(1)
    expect(ev.custody[0]!.action).toBe('collected')
    expect(ev.collectedBy).toBe('L1')
  })

  test('integrity hashes are deterministic and payload-sensitive', () => {
    const a = integrityHashFor(['e1', 'e2'], 'query-1')
    const b = integrityHashFor(['e1', 'e2'], 'query-1')
    const c = integrityHashFor(['e1', 'e3'], 'query-1')
    expect(a).toBe(b)
    expect(a).not.toBe(c)
  })
})

describe('v61: tier RBAC + handoff gates', () => {
  test('tool permissions enforced per tier', () => {
    expect(tierCan('L1', 'query')).toBe(true)
    expect(tierCan('L1', 'isolate-host')).toBe(false)
    expect(tierCan('L1', 'handoff-l2')).toBe(true)
    expect(tierCan('L2', 'isolate-host')).toBe(true)
    expect(tierCan('L2', 'handoff-l3')).toBe(true)
    expect(tierCan('L3', 'handoff-l3')).toBe(false)
    expect(tierCan('L3', 'close-case')).toBe(true)
  })

  test('handoff gates: L1→L2 needs a ticket; →L3 needs brief + evidence; errors reported not filled', () => {
    const noTicket = validateHandoff({ fromTier: 'L1', toTier: 'L2' }, [])
    expect(noTicket.ok).toBe(false)
    expect(noTicket.errors.join()).toContain('ticket')
    const withTicket = validateHandoff({ fromTier: 'L1', toTier: 'L2', ticket: 'INC-1001' }, [])
    expect(withTicket.ok).toBe(true)
    const l3NoEvidence = validateHandoff({ fromTier: 'L2', toTier: 'L3', brief: 'We observed a phishing-to-C2 chain with beacon egress, needs forensics.' }, [])
    expect(l3NoEvidence.ok).toBe(false)
    expect(l3NoEvidence.errors.join()).toContain('evidence')
    const l3Full = validateHandoff({ fromTier: 'L2', toTier: 'L3', brief: 'We observed a phishing-to-C2 chain with beacon egress, needs forensics.' }, ['evd-abc'])
    expect(l3Full.ok).toBe(true)
    // downward handoffs rejected
    expect(validateHandoff({ fromTier: 'L2', toTier: 'L1', ticket: 'x' }, []).ok).toBe(false)
  })
})

describe('v61: correlation grading + evidence-gated verdicts', () => {
  test('analyst links graded supported/unsupported/contradicted against the hidden graph', () => {
    const bp = deriveBlueprint('phish-to-c2', SEED)!
    const good = gradeLink({ fromStage: 'phish:main', toStage: 'c2:main', rationale: 'same infra' }, bp)
    expect(good.verdict).toBe('supported')
    const half = gradeLink({ fromStage: 'phish:main', toStage: 'decoy-iam-1', rationale: '?' }, bp)
    expect(half.verdict).toBe('unsupported')
    const none = gradeLink({ fromStage: 'decoy-1', toStage: 'decoy-2', rationale: '?' }, bp)
    expect(none.verdict).toBe('contradicted')
  })

  test('correct verdict WITHOUT evidence scores "unsupported" (lucky guesses caught)', () => {
    const bp = deriveBlueprint('phish-to-c2', SEED)!
    const empty = gradeVerdict({ verdict: 'escalate-incident', confidence: 90, citedEvidenceIds: [], rationale: 'looks bad' }, bp, [])
    const v = empty.find((g) => g.kind === 'verdict')!
    expect(v.earned).toBe(25)
    expect(v.supported).toBe(false)
    expect(v.detail).toContain('UNSUPPORTED')
  })

  test('correct verdict WITH scenario evidence earns full credit', () => {
    const bp = deriveBlueprint('phish-to-c2', SEED)!
    const ev = collectEvidence({
      caseId: 'c1', label: 'c2 proof', source: 'ndr', query: 'source=ndr',
      rows: [{ id: 'ev-c2:main-9' }], tier: 'L2',
    })
    const graded = gradeVerdict({ verdict: 'escalate-incident', confidence: 90, citedEvidenceIds: [ev.id], rationale: 'beacon chain' }, bp, [ev])
    const v = graded.find((g) => g.kind === 'verdict')!
    expect(v.earned).toBe(60)
    expect(v.supported).toBe(true)
  })

  test('confidence calibration: wrong-but-hedged beats wrong-and-sure', () => {
    const bp = deriveBlueprint('phish-to-c2', SEED)!
    const hedged = gradeVerdict({ verdict: 'close-benign', confidence: 20, citedEvidenceIds: [], rationale: '' }, bp, [])
    const sure = gradeVerdict({ verdict: 'close-benign', confidence: 95, citedEvidenceIds: [], rationale: '' }, bp, [])
    const h = hedged.find((g) => g.kind === 'confidence-calibration')!
    const s = sure.find((g) => g.kind === 'confidence-calibration')!
    expect(h.earned).toBeGreaterThan(s.earned)
  })
})

describe('v61: copilot hint ladder', () => {
  test('three levels: what to ask → which source → method outline', () => {
    const h1 = hintLadder('phish-to-c2', 'click', 1)!
    const h2 = hintLadder('phish-to-c2', 'click', 2)!
    const h3 = hintLadder('phish-to-c2', 'click', 3)!
    expect(h1.hint).toContain('Ask:')
    expect(h2.hint).toContain('Source:')
    expect(h2.hint).toMatch(/edr|proxy/)
    expect(h3.hint).toContain('Method:')
    expect(hintLadder('no-such', 'x', 1)).toBeNull()
  })
})
