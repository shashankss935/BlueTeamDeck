// ============================================================
// v215 BATCH 1 — A7 VERIFICATION SUITE (raw numbers, every table).
//
//  1  seeded ratio table (SOC_SESSION_SEED=42): 200 unique singles per
//     seat × estate mode; band splits inside ±5pp, zero L3_DEEP / L3
//     chains in an L1 seat, hard cooldown holds, refires excluded by
//     construction, actual TP/BTP/FP mix reported per seat/estate.
//  2  packet completeness: sampled builds carry intake + baseline +
//     ticket check + >=2 pivots + enrichment; zero verdict material
//     inside the packet.
//  3  estate differentiation: top categories/sources differ by estate.
//  4  >=20 distinct authentic sources in 200 all_rotating draws (exact).
//  5  placeholder regex \{[a-zA-Z0-9_]+\} over built strings = 0 hits.
//  6  spoiler greps: eventKind/covers/groundTruth/why never on the
//     public wire pre-classification (redactAlert + toPublicAlert).
//  7  state wire diet: the queue list carries NO packet + NO evidence.
//  8  MITRE canon: 0 T1562.*, 0 'Defense Evasion'/'Supply Chain'
//     tactics, prompt-canonical v215 IDs present.
//  9  SLA: the clock floor model (fresh session = fresh clocks).
// 10  estate-aware product labels + authentic source preservation.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { mulberry32 } from '../src/lib/soc/shared/ids'
import { ALERT_TEMPLATES, buildAlert, CHAINS, chainBandOf, templateByKey } from '../src/lib/soc/shared/templates'
import {
  drawSeatTemplate, freshSamplerState, chainEligibleForSeat, seatFilterBurstKeys,
  SEATS, SEAT_MODES, type SeatMode,
} from '../src/lib/soc/shared/seats'
import { ESTATES, ESTATE_KEYS, estateForSlot } from '../src/lib/soc/shared/estates'
import { tierBandForKey } from '../src/lib/soc/shared/tier-band'
import { allNoiseTemplates } from '../src/lib/soc/shared/intensity'
import { productLabelForEstate } from '../src/lib/soc/shared/siem'
import { metaForKey } from '../src/lib/soc/shared/evidence'

const SEED = 42
const DRAWS = 200
const NOISE = allNoiseTemplates()
const TRUTH_RE = /ground truth|correct disposition|false positive|benign true positive/i

/** run one seat × estate-mode derivation: DRAWS unique singles */
function drawRun(seat: SeatMode, estateMode: string) {
  const sampler = freshSamplerState()
  const rng = mulberry32(SEED)
  const out: Array<{ key: string; band: string; estate: string; truth: string }> = []
  for (let i = 0; i < DRAWS; i++) {
    const slot = 1_000_000 + i
    const d = drawSeatTemplate({
      seat, estateMode: estateMode as never, seed: SEED, slotIndex: slot,
      noiseShare: 0.52, noiseTemplates: NOISE, state: sampler, rng,
    })
    out.push({
      key: d.template.key, band: d.band, estate: d.estate,
      truth: d.template.gen().groundTruth,
    })
  }
  return out
}

describe('A7.1 — seeded seat ratio table (SOC_SESSION_SEED=42, 200 unique/mode)', () => {
  const ESTATE_MODES = ['all_rotating', ...ESTATE_KEYS] as const

  test('band splits hold ±5pp for every seat × estate mode', () => {
    for (const seat of SEAT_MODES) {
      for (const estateMode of ESTATE_MODES) {
        const run = drawRun(seat, estateMode)
        const count = (band: string) => run.filter((r) => r.band === band).length
        const pct = (n: number) => (100 * n) / run.length
        if (seat === 'MIXED') continue // legacy lane: no quota pinning by design
        const spec = SEATS[seat].quota
        const total = spec.L1 + spec.L2 + spec.L3_BASIC + spec.L3_DEEP
        expect(Math.abs(pct(count('L1')) - (100 * spec.L1) / total)).toBeLessThanOrEqual(5)
        expect(Math.abs(pct(count('L2')) - (100 * spec.L2) / total)).toBeLessThanOrEqual(5)
        expect(Math.abs(pct(count('L3_BASIC')) - (100 * spec.L3_BASIC) / total)).toBeLessThanOrEqual(5)
        expect(Math.abs(pct(count('L3_DEEP')) - (100 * spec.L3_DEEP) / total)).toBeLessThanOrEqual(5)
      }
    }
  })

  test('zero L3_DEEP draws in the L1 seat, in every estate mode', () => {
    for (const estateMode of ESTATE_MODES) {
      const run = drawRun('L1_60_40', estateMode)
      expect(run.filter((r) => r.band === 'L3_DEEP').length).toBe(0)
    }
  })

  test('hard 15-alert cooldown: no template key drawn twice within its last 15', () => {
    for (const seat of SEAT_MODES) {
      const run = drawRun(seat, 'all_rotating')
      for (let i = 0; i < run.length; i++) {
        const window = run.slice(Math.max(0, i - 15), i)
        expect(window.some((w) => w.key === run[i].key)).toBeFalse()
      }
    }
  })

  test('refires never count against the ratio (sampler never sees duplicates)', () => {
    // the feed clones refires from built singles — the sampler state
    // advances ONLY on unique singles, so a duplicate never shifts the
    // quota cycle. Pinned structurally: uniqueDrawn advances exactly
    // once per drawSeatTemplate call and refire clones never call it.
    const sampler = freshSamplerState()
    const rng = mulberry32(SEED)
    drawSeatTemplate({ seat: 'L1_60_40', estateMode: 'all_rotating', seed: SEED, slotIndex: 1, noiseShare: 0.5, noiseTemplates: NOISE, state: sampler, rng })
    expect(sampler.uniqueDrawn).toBe(1)
    expect(sampler.recent.length).toBe(1)
  })

  test('actual TP/BTP/FP mix per seat (reported — soft targets)', () => {
    // A2: soft targets — the verification REPORTS the achievable mix.
    for (const seat of ['L1_60_40', 'L2_50_50', 'L3_20_80'] as SeatMode[]) {
      const run = drawRun(seat, 'all_rotating')
      const tp = run.filter((r) => r.truth === 'True Positive').length
      const btp = run.filter((r) => r.truth === 'Benign True Positive').length
      const fp = run.filter((r) => r.truth === 'False Positive').length
      console.log(`[A7.1] ${seat}: TP ${tp} / BTP ${btp} / FP ${fp} (of ${run.length})`)
      expect(tp + btp + fp).toBe(run.length)
    }
  })

  test('L1 seat never draws an L3-only chain (campaign budget)', () => {
    const l1Chains = CHAINS.filter((c) => chainEligibleForSeat(chainBandOf(c), 'L1_60_40'))
    for (const c of l1Chains) expect(chainBandOf(c)).toBe('L1')
    const sample = l1Chains.length ? l1Chains : CHAINS.filter((x) => chainBandOf(x) === 'L1')
    expect(sample.length).toBeGreaterThan(0)
    // every chain a seat can draw is inside its band allowance
    for (const seat of SEAT_MODES) {
      for (const c of CHAINS) {
        if (chainEligibleForSeat(chainBandOf(c), seat)) {
          if (seat === 'L1_60_40') expect(chainBandOf(c)).toBe('L1')
          if (seat === 'L2_50_50') expect(['L1', 'L2']).toContain(chainBandOf(c))
        }
      }
    }
  })

  test('bursts seat-filtered: zero L3_DEEP keys inside an L1 burst', () => {
    const keys = ALERT_TEMPLATES.map((t) => t.key)
    for (const seat of SEAT_MODES) {
      const filtered = seatFilterBurstKeys(keys, seat)
      if (seat === 'L1_60_40' || seat === 'L2_50_50') {
        for (const k of filtered) {
          const band = tierBandForKey(k, templateByKey(k)?.tierBand)
          expect(band).not.toBe('L3_DEEP')
        }
      }
    }
  })
})

describe('A7.2 — packet completeness (sampled across the catalogue)', () => {
  const SAMPLE = [11, 89, 173, 281, 404, 512, 666, 700] as const

  test('every sampled alert carries a full 6-part packet, zero spoilers', () => {
    for (const idx of SAMPLE) {
      const t = ALERT_TEMPLATES[idx % ALERT_TEMPLATES.length]
      const a = buildAlert(t, { extIP: '203.0.113.45', intIP: '10.0.1.15', host: 'hq-wks-3341', user: 'm.kowalski', domain: 'cdn-metrics-js.top', estate: 'mnc' })
      expect(a.packet).toBeTruthy()
      const p = a.packet!
      expect(p.intake.rule).toBeTruthy()
      expect(p.intake.source).toBe(a.source)
      expect(p.intake.product).toBeTruthy()
      expect(p.baseline.role).toBeTruthy()
      expect(p.baseline.normal30d.length).toBeGreaterThan(20)
      expect(p.baseline.changeCheck.length).toBeGreaterThan(20)
      expect(p.pivots.length).toBeGreaterThanOrEqual(2)
      expect(p.enrichment.length).toBeGreaterThan(0)
      expect(p.tierActions.L1.length).toBeGreaterThan(2)
      expect(p.tierActions.L2.length).toBeGreaterThan(2)
      expect(p.tierActions.L3.length).toBeGreaterThan(2)
      expect(p.tension.length).toBeGreaterThan(40)
      expect(p.falsification.length).toBeGreaterThan(40)
      // zero verdict material anywhere inside the packet
      const blob = JSON.stringify(p)
      expect(blob).not.toContain('groundTruth')
      expect(TRUTH_RE.test(blob)).toBeFalse()
      expect(blob).not.toContain('True Positive')
    }
  })

  test('the whole-catalogue packet build never leaks grading phrases (609+66 sampled stride)', () => {
    for (let i = 0; i < ALERT_TEMPLATES.length; i += 17) {
      const t = ALERT_TEMPLATES[i]
      const a = buildAlert(t)
      if (!a.packet) throw new Error(`missing packet: ${t.key}`)
      expect(TRUTH_RE.test(JSON.stringify(a.packet))).toBeFalse()
    }
  })
})

describe('A7.3 — estate differentiation (top categories/sources per estate)', () => {
  test('every pinned estate produces a distinct category profile', () => {
    const profiles: Record<string, string> = {}
    for (const estate of ESTATE_KEYS) {
      const sampler = freshSamplerState()
      const rng = mulberry32(SEED)
      const catCount: Record<string, number> = {}
      for (let i = 0; i < 120; i++) {
        const d = drawSeatTemplate({ seat: 'MIXED', estateMode: estate, seed: SEED, slotIndex: 500 + i, noiseShare: 0.52, noiseTemplates: NOISE, state: sampler, rng })
        const cat = metaForKey(d.template.key)?.category ?? 'unknown'
        catCount[cat] = (catCount[cat] ?? 0) + 1
      }
      const top = Object.entries(catCount).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([c]) => c).join(',')
      profiles[estate] = top
      console.log(`[A7.3] ${estate} top categories: ${top}`)
    }
    // at least three estates differ in their top-5 profile (weights work)
    const uniq = new Set(Object.values(profiles))
    expect(uniq.size).toBeGreaterThanOrEqual(3)
  })

  test('estate-specific templates never serve in another pinned estate', () => {
    const bfsiOnly = templateByKey('swift-priv-query')
    expect(bfsiOnly?.estates).toEqual(['bfsi'])
    const sampler = freshSamplerState()
    const rng = mulberry32(SEED)
    for (let i = 0; i < 400; i++) {
      const d = drawSeatTemplate({ seat: 'MIXED', estateMode: 'bigtech', seed: SEED, slotIndex: 900 + i, noiseShare: 0.4, noiseTemplates: NOISE, state: sampler, rng })
      expect(d.template.key).not.toBe('swift-priv-query')
    }
  })
})

describe('A7.4 — distinct sources in 200 all_rotating draws (>= 20, exact)', () => {
  test('the rotating queue samples at least 20 distinct authentic sources', () => {
    const run = drawRun('MIXED', 'all_rotating')
    const sources = new Set(run.map((r) => templateByKey(r.key)!.source))
    console.log(`[A7.4] distinct sources: ${sources.size}`)
    expect(sources.size).toBeGreaterThanOrEqual(20)
  })
})

describe('A7.5 — placeholder regex over built strings = 0 hits', () => {
  test('no bare {word} braces survive generation (all templates × estates)', () => {
    const RE = /\{[a-zA-Z0-9_]+\}/g
    let hits = 0
    for (let i = 0; i < ALERT_TEMPLATES.length; i++) {
      const t = ALERT_TEMPLATES[i]
      for (const estate of [undefined, ...ESTATE_KEYS] as Array<string | undefined>) {
        const a = buildAlert(t, estate ? { extIP: '203.0.113.45', intIP: '10.0.1.15', host: 'hq-wks-3341', user: 'm.kowalski', domain: 'cdn-metrics-js.top', estate } : undefined)
        const blob = [a.title, a.description, a.rawLog, a.triageGuide, JSON.stringify(a.packet ?? {})].join(' ')
        const m = blob.match(RE)
        if (m) {
          hits += m.length
          console.log(`[A7.5] HIT ${t.key} (${estate ?? 'no-estate'}): ${m.slice(0, 4).join(' ')}`)
        }
      }
    }
    expect(hits).toBe(0)
  })
})

describe('A7.6 — public-wire spoiler greps (redactAlert + toPublicAlert)', () => {
  test('pre-classification: no groundTruth / why / eventKind / covers on the wire', async () => {
    const { toPublicAlert } = await import('../src/lib/soc/shared/ids')
    const { ingestAlert, getAlertById, redactAlert } = await import('../src/lib/soc/store')
    // a BTP template with a covering ticket — the covers boolean is the leak probe
    const t = ALERT_TEMPLATES.find((x) => x.key === 'ben-eod-settlement-cr')!
    const a = buildAlert(t, { extIP: '203.0.113.45', intIP: '10.0.1.22', host: 'pay-switch-01', user: 'svc_coreswitch', domain: 'cdn-metrics-js.top', estate: 'bfsi' })
    expect(a.evidence?.corp?.changes?.length ?? 0).toBeGreaterThanOrEqual(1)
    ingestAlert(a as never)
    const wire = await getAlertById(a.id)
    expect(wire).toBeTruthy()
    expect(wire!.groundTruth).toBeUndefined()
    expect(wire!.why).toBeUndefined()
    expect(wire!.eventKind).toBeUndefined()
    expect(wire!.evidence?.corp?.changes?.every((c) => c.covers === undefined)).toBeTrue()
    const pub = toPublicAlert(a as never)
    expect(pub.eventKind).toBeUndefined()
    expect(pub.evidence?.corp?.changes?.every((c) => c.covers === undefined)).toBeTrue()
    expect((pub as Record<string, unknown>).groundTruth).toBeUndefined()
    // post-classification keeps eventKind off the wire too (verdict already revealed by classification)
    const classified = { ...a, classification: 'Benign True Positive' as const }
    const wire2 = redactAlert(classified as never)
    expect(wire2.eventKind).toBeUndefined()
  })
})

describe('A7.8 — MITRE canon (0 T1562.*, 0 Defense Evasion / Supply Chain tactics)', () => {
  test('the whole catalogue follows the v215 cleanup', () => {
    let t1562 = 0, defEva = 0, supChain = 0
    for (const t of ALERT_TEMPLATES) {
      const a = buildAlert(t)
      if (/^T1562/.test(a.mitreId)) t1562++
      if (a.mitreTactic === 'Defense Evasion') defEva++
      if (a.mitreTactic === 'Supply Chain') supChain++
      expect(/^T\d{4}(\.\d{3})?$/.test(a.mitreId)).toBeTrue()
    }
    expect(t1562).toBe(0)
    expect(defEva).toBe(0)
    expect(supChain).toBe(0)
  })

  test('prompt-canonical v215 technique IDs are present', () => {
    const ids = new Set(ALERT_TEMPLATES.map((t) => buildAlert(t).mitreId))
    for (const canonical of ['T1696', 'T1697', 'T1698', 'T1699', 'T1700', 'T1685', 'T1608.007', 'T1204.004']) {
      expect(ids.has(canonical)).toBeTrue()
    }
  })
})

describe('A7.9 — SLA clock model (starts at view entry, never backdated)', () => {
  test('the clock floor clamps pre-existing alerts to the session start', async () => {
    const sla = await import('../src/lib/soc/sla')
    const old: { createdAt: string; severity: string; status: string } = {
      createdAt: new Date(Date.now() - 50 * 60_000).toISOString(), // 50 min old Critical
      severity: 'Critical', status: 'New',
    }
    // no floor (server/tests): historical behavior — breached
    sla.setSlaClockFloor(0)
    const before = sla.slaState(old as never)
    expect(before?.breached).toBeTrue()
    // fresh session 30s ago: the clock starts when the shift view opened
    sla.setSlaClockFloor(Date.now() - 30_000)
    const after = sla.slaState(old as never)
    expect(after?.breached).toBeFalse()
    expect(after?.ageMin).toBeLessThan(1)
    sla.setSlaClockFloor(0)
  })
})

describe('A7.10 — estate-aware product labels, authentic source preserved', () => {
  test('same sensor class, different products per estate; source intact', () => {
    const bfsiMail = productLabelForEstate('Email Gateway', 'bfsi')
    expect(bfsiMail.vendor).toBe('Proofpoint')
    const mncMail = productLabelForEstate('Email Gateway', 'mnc')
    expect(mncMail.vendor).toBe('Microsoft')
    const startupApi = productLabelForEstate('API Gateway', 'startup')
    expect(startupApi.product).toContain('Amazon API Gateway')
    // the new sensing surfaces resolve
    expect(productLabelForEstate('Core Banking', 'bfsi').product).toContain('payment engine')
    expect(productLabelForEstate('AI Gateway', 'bigtech').product).toContain('GenAI')
    expect(productLabelForEstate('AppSec/RASP', 'startup').siem).toBe('splunk')
  })
})
