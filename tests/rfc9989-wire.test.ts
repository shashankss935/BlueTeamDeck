// ============================================================
// v164 — RFC 9989 wire test: the seeded third-party relay story
// (p1-dmarc-fail-vendor) must surface 'pass (unaligned)' — never
// 'pass (aligned)' — and the envelope identity must travel the
// evidence builder (→ /api/soc/mail wire).
// ============================================================
import { describe, expect, test } from 'bun:test'
import { buildEvidence } from '../src/lib/soc/shared/evidence'
import { evaluateDmarc } from '../src/lib/soc/rfc9989'

function fakeAlert(overrides: Partial<Parameters<typeof buildEvidence>[0]['a']> = {}) {
  return {
    type: 'Email Gateway',
    source: 'seg',
    severity: 'Medium' as const,
    title: 'DMARC failure — partner bulletin',
    description: 'Vendor bulletin quarantined by DMARC (alignment failure)',
    srcIP: '198.51.100.77',
    dstIP: '10.0.12.9',
    srcPort: 25,
    dstPort: 25,
    protocol: 'SMTP',
    hostname: 'seg01.corp.example',
    username: 'vendor-relay',
    rawLog: 'from="updates@partner-web.example" subject="Your monthly partner bulletin" spf=pass dkim=fail dmarc=fail',
    mitreId: 'T1071.003',
    mitreName: 'Application Layer Protocol: Mail',
    mitreTactic: 'Command and Control',
    enrichment: { srcGeo: 'Frankfurt, DE', srcASN: 'AS3320', srcDomain: 'partner-web.example', repScore: 12 } as never,
    groundTruth: 'Benign True Positive' as const,
    ...overrides,
  }
}

describe('RFC 9989 seeded relay story (builder level)', () => {
  test('p1-dmarc-fail-vendor builds email evidence carrying the envelope identity', () => {
    const ev = buildEvidence({ key: 'p1-dmarc-fail-vendor', a: fakeAlert(), createdAt: new Date().toISOString() })
    const e = ev.email
    expect(e).toBeDefined()
    expect(e!.envelopeFrom).toBe('updates@mx.vendor-mail.example')
    expect(e!.spf.toLowerCase()).toContain('pass')
  })

  test('the evaluator, given the built identities, computes pass (unaligned) → DMARC fail', () => {
    const ev = buildEvidence({ key: 'p1-dmarc-fail-vendor', a: fakeAlert(), createdAt: new Date().toISOString() })
    const e = ev.email!
    const r = evaluateDmarc({
      envelopeFrom: e.envelopeFrom!,
      headerFrom: /@([a-z0-9.-]+\.[a-z]{2,})/i.exec(e.from)?.[1] ?? 'partner-web.example',
      spf: 'pass',
      dkim: [],
    })
    expect(r.spfLabel).toContain('pass (unaligned')
    expect(r.spfLabel).not.toContain('pass (aligned')
    expect(r.dmarc).toBe('fail')
    expect(r.spfAlignment.domain).toBe('mx.vendor-mail.example')
  })

  test('no envelope seed on other stories → envelope defaults to the From identity', () => {
    const ev = buildEvidence({ key: 'p1-dmarc-fail-vendor', a: fakeAlert(), createdAt: new Date().toISOString() })
    expect(ev.email?.envelopeFrom).toBeDefined()
    // a benign newsletter story: no envelope → view falls back to From (aligned intent)
    const ev2 = buildEvidence({
      key: 'noise-newsletter-trackers',
      a: fakeAlert({ rawLog: 'from="Tech Weekly <news@news-week.example>" recipients=40 spf=pass dkim=pass dmarc=pass', groundTruth: 'Benign True Positive' }),
      createdAt: new Date().toISOString(),
    })
    const e2 = ev2.email
    expect(e2).toBeDefined()
    expect(e2!.envelopeFrom).toBeUndefined()
  })
})
