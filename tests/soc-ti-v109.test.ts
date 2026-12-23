// v109 tests — standard SIEM threat-intel enrichment contract.
// The panel now carries the fields real TI enrichment shows
// (Sentinel TI / Defender TI / Splunk ES / X-Force model):
//   · indicator + STIX type (the object the verdicts are about)
//   · per-feed hits with type, category tags, numeric feed confidence,
//     first/last-seen staleness windows
//   · WHOIS registrar + passive-DNS neighbors on the same IP
import { describe, test, expect } from 'bun:test'
import { enrichmentFor, isoDaysAgo, INTEL_HITS, MALICIOUS_DOMAINS } from '../src/lib/soc/shared/ids'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

describe('v109 standard TI enrichment', () => {
  test('enrichmentFor fills indicator, STIX type, registrar, passive DNS', () => {
    const en = enrichmentFor('malicious')
    expect(en.indicator).toBeTruthy()
    expect(en.indicatorType).toBe('ipv4-addr')
    expect(en.registrar).toBeTruthy()
    expect(en.passiveDns!.length).toBeGreaterThanOrEqual(2)
    expect(en.intelHits.every((h) => typeof h.verdict === 'string')).toBeTrue()
  })

  test('phishing kind: domain indicator, url/domain type, related staging in passive DNS', () => {
    const en = enrichmentFor('phishing')
    expect((MALICIOUS_DOMAINS as readonly string[]).includes(en.indicator!)).toBeTrue()
    expect(en.indicatorType).toBe('domain-name')
    expect(en.intelHits.every((h) => h.type === 'url')).toBeTrue()
    expect(en.passiveDns!.some((p) => p.verdict === 'related staging')).toBeTrue()
    // staging domain resolved more recently than the unrelated parked ones
    const staging = en.passiveDns!.find((p) => p.verdict === 'related staging')!
    const unrelated = en.passiveDns!.filter((p) => p.verdict === 'unrelated')
    expect(unrelated.every((p) => p.firstSeen <= staging.firstSeen)).toBeTrue()
  })

  test('verdict hits carry first/last-seen windows; clean hits carry none', () => {
    for (const kind of ['malicious', 'c2', 'phishing', 'scanner', 'tor'] as const) {
      const en = enrichmentFor(kind)
      for (const h of en.intelHits) {
        expect(ISO_DATE.test(h.firstSeen!)).toBeTrue()
        expect(ISO_DATE.test(h.lastSeen!)).toBeTrue()
        expect(h.firstSeen! < h.lastSeen!).toBeTrue() // seen before it was last seen
        expect(h.feedConfidence!).toBeGreaterThan(0)
        expect(h.feedConfidence!).toBeLessThanOrEqual(100)
      }
    }
    const clean = enrichmentFor('clean')
    for (const h of clean.intelHits) {
      expect(h.firstSeen).toBeUndefined()
      expect(h.lastSeen).toBeUndefined()
      expect(h.feedConfidence).toBe(0)
    }
  })

  test('catalog entries are standard-shaped: STIX type + bounded feed confidence', () => {
    for (const hits of Object.values(INTEL_HITS)) {
      for (const h of hits) {
        expect(h.type).toBeTruthy()
        expect(h.feedConfidence).toBeGreaterThanOrEqual(0)
        expect(h.feedConfidence!).toBeLessThanOrEqual(100)
        if (/High/i.test(h.confidence)) expect(h.feedConfidence!).toBeGreaterThanOrEqual(85)
      }
    }
  })

  test('isoDaysAgo returns an ISO date; overrides still respected (geo consistency rule)', () => {
    expect(ISO_DATE.test(isoDaysAgo(5))).toBeTrue()
    const en = enrichmentFor('malicious', { srcGeo: 'Frankfurt, DE', srcASN: 'AS16276 OVH', whoisAge: '10 days', indicator: '203.0.113.7', indicatorType: 'ipv4-addr' })
    expect(en.srcGeo).toBe('Frankfurt, DE')
    expect(en.srcASN).toBe('AS16276 OVH')
    expect(en.whoisAge).toBe('10 days')
    expect(en.indicator).toBe('203.0.113.7')
  })
})
