// v111 tests — TI benchmark completion: aggregate risk score, IoC
// handoff (copy text + JSON export), verdict-mapped response playbook.
// Contract: explainable scoring (worst feed drives, corroboration boosts,
// clean stays clean), every flagged verdict maps to a playbook, clean
// indicators map to none, exports are serializable.
import { describe, test, expect } from 'bun:test'
import { enrichmentFor, tiRiskScore, responsePlaybook, buildIocCopyText, buildIocExport, Enrichment } from '../src/lib/soc/shared/ids'

const risk = (hits: Enrichment['intelHits']) => tiRiskScore({ intelHits: hits, ipReputation: undefined, domainReputation: undefined })

describe('v111 aggregate TI risk score', () => {
  test('malicious feeds: worst feed drives, two agreeing feeds boost +5', () => {
    const en = enrichmentFor('malicious') // OTX 92 + AbuseIPDB 92
    const r = tiRiskScore(en)
    expect(r.score).toBe(97) // 92 + corroboration boost
    expect(r.band).toBe('malicious')
    expect(r.driver).toMatch(/AlienVault OTX|AbuseIPDB/)
  })

  test('single high feed scores its confidence without boost', () => {
    const r = risk([{ source: 'Dan.me.uk Tor list', verdict: 'Tor exit node', confidence: 'High', type: 'ipv4-addr', category: 'anonymizer · tor-exit', feedConfidence: 98 }])
    expect(r.score).toBe(98)
    expect(r.band).toBe('malicious')
  })

  test('benign scanner caps at 30 and does not outweigh a malicious verdict', () => {
    const r = risk([
      { source: 'CINS Army', verdict: 'mass scanner', confidence: 'Medium', type: 'ipv4-addr', category: 'mass-scanner', feedConfidence: 65 },
      { source: 'GreyNoise', verdict: 'benign scanner, mass-scale', confidence: 'Medium', type: 'ipv4-addr', category: 'mass-scanner · benign', feedConfidence: 60 },
    ])
    expect(r.score).toBe(65)
    expect(r.band).toBe('suspicious')
    expect(r.driver).toMatch(/CINS Army/)
  })

  test('clean hits stay clean; legacy hits fall back to the confidence label', () => {
    const clean = risk([
      { source: 'AlienVault OTX', verdict: 'no hits', confidence: 'N/A', type: 'ipv4-addr', feedConfidence: 0 },
      { source: 'AbuseIPDB', verdict: 'clean (score 0/100)', confidence: 'N/A', type: 'ipv4-addr', feedConfidence: 0 },
    ])
    expect(clean.score).toBe(0)
    expect(clean.band).toBe('clean')
    expect(clean.driver).toBe('no feed hits')
    // legacy shape (no numeric feedConfidence): label High → 85
    const legacy = risk([{ source: 'Old Feed', verdict: 'malicious', confidence: 'High' }])
    expect(legacy.score).toBe(85)
    expect(legacy.band).toBe('malicious')
  })
})

describe('v111 response playbook', () => {
  test('every flagged verdict kind maps to a playbook with steps + handoff', () => {
    for (const kind of ['phishing', 'c2', 'scanner', 'tor', 'malicious'] as const) {
      const en = enrichmentFor(kind)
      const pb = responsePlaybook(en)
      expect(pb).not.toBeNull()
      expect(pb!.steps.length).toBeGreaterThanOrEqual(3)
      expect(pb!.handoff.length).toBeGreaterThan(40)
      expect(pb!.handoff).toContain(en.indicator!)
    }
    const kinds = ['phishing', 'c2', 'scanner', 'tor', 'malicious'] as const
    expect(responsePlaybook(enrichmentFor(kinds[0]))!.title).toMatch(/Phishing/)
    expect(responsePlaybook(enrichmentFor(kinds[1]))!.title).toMatch(/C2/)
    expect(responsePlaybook(enrichmentFor(kinds[2]))!.title).toMatch(/Exposure reduction/)
    expect(responsePlaybook(enrichmentFor(kinds[3]))!.title).toMatch(/Tor/)
  })

  test('clean indicators map to no playbook (no response theater)', () => {
    expect(responsePlaybook(enrichmentFor('clean'))).toBeNull()
  })
})

describe('v111 IoC handoff (copy + export)', () => {
  test('copy text: indicator, risk line, feeds, passive DNS sections', () => {
    const en = enrichmentFor('c2')
    const txt = buildIocCopyText(en)
    expect(txt).toContain(`IoC: ${en.indicator}`)
    expect(txt).toMatch(/TI risk: \d+\/100 \((malicious|suspicious)\)/)
    expect(txt).toContain('Feeds:')
    expect(txt).toContain('Passive DNS (same IP):')
    expect(txt).toContain('last seen')
  })

  test('export payload serializes with risk, feeds and whois sections', () => {
    const en = enrichmentFor('malicious')
    const exp = buildIocExport(en)
    const round = JSON.parse(JSON.stringify(exp)) as Record<string, unknown>
    expect(round.exportedAt).toBeTruthy()
    expect(round.indicator).toBe(en.indicator)
    const feeds = round.feeds as Array<{ source: string; stixType: string | null }>
    expect(feeds.length).toBe(en.intelHits.length)
    expect(feeds.every((f) => typeof f.source === 'string')).toBeTrue()
    expect((round.risk as { score: number }).score).toBe(97)
    expect((round.whois as { registrar: string | null }).registrar).toBe(en.registrar ?? null)
  })
})
