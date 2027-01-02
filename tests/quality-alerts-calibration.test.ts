import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import '../src/lib/soc/shared/severity-normalize'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { tierBandForKey } from '../src/lib/soc/shared/tier-band'
import { drawSeatTemplate, freshSamplerState, SEATS } from '../src/lib/soc/shared/seats'
import { allNoiseTemplates } from '../src/lib/soc/shared/intensity'
import { mulberry32, setSeed, scrubPreVerdictAlert, neutraliseTitle } from '../src/lib/soc/shared/ids'
import { distinctCounts } from '../src/lib/soc/shared/distinctness'
import { PROOF_EXERCISES } from '../src/lib/soc/proof-board'
import { proofExerciseIds } from '../src/lib/soc/proof-exercises-server'

// Wave-10 calibration gates (2027-01-02 counts-quality audit §1).
// Before: severity×truth Cramér's V 0.383, L2 benign 32/373,
// L3_BASIC 37/37 TP, three generator paths with three truth
// mixes, canned incriminating packet pivots on benign alerts,
// outcome-word titles, exact level-fit + risk on the wire.

function cramersV(rows: string[], cols: string[]): number {
  const R = [...new Set(rows)], C = [...new Set(cols)], n = rows.length
  let chi = 0
  for (const r of R) for (const c of C) {
    const e = rows.filter((x) => x === r).length * cols.filter((x) => x === c).length / n
    const o = rows.filter((x, i) => x === r && cols[i] === c).length
    chi += (o - e) ** 2 / e
  }
  return Math.sqrt(chi / (n * (Math.min(R.length, C.length) - 1)))
}

const bank = ALERT_TEMPLATES.map((t) => {
  const g = t.gen(undefined)
  return { t, g, band: tierBandForKey(t.key, t.tierBand) }
})

describe('wave-10 alerts calibration', () => {
  test('bank is 1,247 with TP/BTP/FP only — FN/TN are exercises, never queue alerts', () => {
    expect(ALERT_TEMPLATES.length).toBe(1247)
    const truths = new Set(bank.map((d) => d.g.groundTruth))
    expect([...truths].sort()).toEqual(['Benign True Positive', 'False Positive', 'True Positive'])
    expect(PROOF_EXERCISES.length).toBe(20)
    expect(proofExerciseIds().sort()).toEqual(PROOF_EXERCISES.map((e) => e.id).sort())
    expect(PROOF_EXERCISES.filter((e) => e.kind === 'false-negative').length).toBe(11)
    expect(PROOF_EXERCISES.filter((e) => e.kind === 'true-negative').length).toBe(9)
  })

  test('severity does not predict truth: Cramér V <= 0.20 (was 0.383)', () => {
    const v3 = cramersV(bank.map((d) => String(d.g.severity)), bank.map((d) => String(d.g.groundTruth)))
    const vBin = cramersV(
      bank.map((d) => String(d.g.severity)),
      bank.map((d) => d.g.groundTruth === 'True Positive' ? 'TP' : 'benign'),
    )
    expect(v3).toBeLessThanOrEqual(0.20)
    expect(vBin).toBeLessThanOrEqual(0.20)
  })

  test('benign pools: L2 >= 25% benign, L3_BASIC has benign twins', () => {
    for (const [band, floor] of [['L2', 0.25], ['L3_BASIC', 0.25]] as const) {
      const pool = bank.filter((d) => d.band === band)
      const benign = pool.filter((d) => d.g.groundTruth !== 'True Positive').length
      expect(benign / pool.length, `${band} benign ${benign}/${pool.length}`).toBeGreaterThanOrEqual(floor)
    }
  })

  test('one generator contract: per-seat TP/BTP/FP quotas exact over 200 draws, MIXED included', () => {
    const noise = allNoiseTemplates()
    for (const seat of ['L1_60_40', 'L2_50_50', 'L3_20_80', 'MIXED'] as const) {
      const state = freshSamplerState()
      const rng = mulberry32(42)
      const counts = { TP: 0, BTP: 0, FP: 0 }
      for (let i = 0; i < 200; i++) {
        const d = drawSeatTemplate({
          seat, estateMode: 'all_rotating', seed: 42, slotIndex: 1_000_000 + i,
          noiseShare: 0.52, noiseTemplates: noise, state, rng,
        })
        const g = d.template.gen(undefined).groundTruth
        counts[g === 'True Positive' ? 'TP' : g === 'Benign True Positive' ? 'BTP' : 'FP']++
      }
      const q = SEATS[seat].truthQuota
      expect(counts, seat).toEqual({ TP: q.TP * 10, BTP: q.BTP * 10, FP: q.FP * 10 })
    }
    // engine + serverless both draw singles through the sampler
    const engine = readFileSync('mini-services/soc-engine/index.ts', 'utf8')
    expect(engine).not.toContain('pickNoiseTemplate(')
    expect(engine).not.toContain('weightedTemplate(')
    expect(engine).toContain('drawSeatTemplate({')
    const feed = readFileSync('src/lib/soc/serverless-feed.ts', 'utf8')
    expect(feed).toContain('drawSeatTemplate({')
  })

  test('estate category weight + frequency class actually apply in seatWeight', () => {
    const seats = readFileSync('src/lib/soc/shared/seats.ts', 'utf8')
    expect(seats).toContain("metaForKey(t.key)?.category")
    expect(seats).toContain('frequencyMultiplier(frequencyOf(t.key))')
    expect(seats).not.toContain("(t as { category?: string }).category")
  })

  test('packet pivots follow truth polarity: benign alerts carry no canned attack pivots', () => {
    setSeed(7)
    const incriminating = /verdict=phish|verdict=malicious|forwardTo=external|geo=mismatch|Files\.ReadWrite\.All|winword\.exe child=powershell|nsenter|effect=Public|CreateAccessKey/
    let benign = 0, bad = 0
    for (const { t } of bank) {
      const a = buildAlert(t)
      if (a.groundTruth === 'True Positive') continue
      benign++
      if (incriminating.test(JSON.stringify(a.packet?.pivots ?? []))) bad++
    }
    expect(benign).toBeGreaterThan(400)
    expect(bad).toBe(0)
  })

  test('titles neutralised pre-verdict both directions; geoip verdict title gone', () => {
    expect(neutraliseTitle('CDN geo-attribution false positives')).not.toMatch(/false positive/i)
    expect(neutraliseTitle('Malicious backdoor exfiltration confirmed')).not.toMatch(/malicious|backdoor|exfiltration|confirmed/i)
    expect(neutraliseTitle('Approved scheduled routine maintenance')).not.toMatch(/approved|scheduled|routine/i)
    for (const { t } of bank) {
      for (let i = 0; i < 6; i++) {
        const title = t.gen(undefined).title
        expect(title).not.toMatch(/false positives/i)
      }
    }
    // pre-verdict wire title carries no outcome words
    const threat = /\b(malicious|compromised|weaponized|stolen|hijacked|backdoor|ransomware|exfiltration|breach|benign|legitimate|authorized|approved|scheduled|routine|false positive)\b/i
    for (const { t } of bank.slice(0, 300)) {
      const a = buildAlert(t) as unknown as Record<string, unknown>
      const pre = scrubPreVerdictAlert(a, false)
      expect(String(pre.title)).not.toMatch(threat)
    }
  })

  test('single-title templates rotate variants in buildAlert', () => {
    const titles = new Map<string, Set<string>>()
    for (let seed = 1; seed <= 12; seed++) {
      setSeed(seed * 31337)
      for (const { t } of bank) {
        const a = buildAlert(t)
        if (!titles.has(t.key)) titles.set(t.key, new Set())
        titles.get(t.key)!.add(a.title)
      }
    }
    const single = [...titles.values()].filter((s) => s.size === 1).length
    expect(single).toBeLessThanOrEqual(5)
  })

  test('level-fit/risk/intel coarsened pre-verdict, restored post-verdict', () => {
    const a = buildAlert(bank.find((d) => d.band === 'L3_DEEP')!.t) as unknown as Record<string, unknown>
    const pre = scrubPreVerdictAlert(structuredClone(a), false) as Record<string, unknown>
    expect(pre.riskScore).toBeUndefined()
    expect(pre.tierBand).toBeUndefined()
    expect(pre.difficulty).toBeUndefined()
    expect(['L1,L2', 'L2,L3']).toContain((pre.levels as string[]).join(','))
    const en = pre.enrichment as Record<string, unknown>
    expect(en.passiveDns).toBeUndefined()
    expect(en.intelProvider).toBeUndefined()
    for (const h of en.intelHits as Array<Record<string, unknown>>) {
      expect(h.source).toBe('External feed')
      expect(h.firstSeen).toBeUndefined()
      expect(h.lastSeen).toBeUndefined()
      expect(h.feedConfidence).toBeUndefined()
    }
    expect(JSON.stringify(pre.packet)).not.toMatch(/AlienVault|AbuseIPDB|PhishTank|OpenPhish|EmergingThreats|GreyNoise/)
    const post = scrubPreVerdictAlert(structuredClone(a), true) as Record<string, unknown>
    expect(post.riskScore).toBeDefined()
    expect(post.tierBand).toBeDefined()
  })

  test('honest distinct reporting: fingerprints >= 1000, behavioural reported alongside', () => {
    const d = distinctCounts()
    expect(d.templates).toBe(1247)
    expect(d.fingerprintDistinct).toBeGreaterThanOrEqual(1000)
    expect(d.behaviouralDistinct).toBeLessThan(d.fingerprintDistinct)
    expect(d.behaviouralDistinct).toBeGreaterThan(700)
  })

  test('MITRE name/tactic consistent per technique on the wire', () => {
    const seen = new Map<string, Set<string>>()
    for (const { t } of bank) {
      const a = buildAlert(t)
      if (!seen.has(a.mitreId)) seen.set(a.mitreId, new Set())
      seen.get(a.mitreId)!.add(`${a.mitreName}::${a.mitreTactic}`)
    }
    expect([...seen.values()].filter((s) => s.size > 1).length).toBe(0)
  })

  test('confidence is evidence-derived, no hash restamp remains', () => {
    const src = readFileSync('src/lib/soc/shared/confidence-decorrelate.ts', 'utf8')
    expect(src).not.toContain('keyHash')
    expect(src).not.toContain('FNV')
    expect(src).toContain('evidenceConfidenceFor')
  })
})
