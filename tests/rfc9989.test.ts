// ============================================================
// RFC 9989 (DMARCbis) evaluator test suite — v164 P1 standards tests.
// Verifies: RFC5321.MailFrom evaluation, relaxed vs strict SPF/DKIM
// alignment, subdomain + third-party relay cases ('pass (unaligned)'
// — never 'pass (aligned)'), and organizational-domain discovery.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { evaluateDmarc, organizationalDomain, domainOfAddress } from '../src/lib/soc/rfc9989'

describe('RFC 9989 organizational domain discovery', () => {
  test('simple TLD: one label up', () => {
    expect(organizationalDomain('mail.corp.example')).toBe('corp.example')
    expect(organizationalDomain('corp.example')).toBe('corp.example')
  })
  test('multi-label public suffix: co.uk style', () => {
    expect(organizationalDomain('news.bbc.co.uk')).toBe('bbc.co.uk')
    expect(organizationalDomain('a.b.c.co.uk')).toBe('c.co.uk')
  })
  test('unknown TLD falls back to last-label boundary', () => {
    expect(organizationalDomain('deep.sub.weirdtld')).toBe('sub.weirdtld')
  })
  test('empty and trailing-dot tolerance', () => {
    expect(organizationalDomain('')).toBe('')
    expect(organizationalDomain('Corp.Example.')).toBe('corp.example')
  })
})

describe('RFC 9989 alignment: RFC5321.MailFrom is the evaluated identity', () => {
  test('third-party relay: SPF pass but unaligned → never pass (aligned)', () => {
    const r = evaluateDmarc({
      envelopeFrom: 'sender@shared-mailgun.example',
      headerFrom: 'corp.example',
      spf: 'pass',
      dkim: [],
    })
    expect(r.spfAlignment.aligned).toBe(false)
    expect(r.dmarc).toBe('fail')
    expect(r.spfLabel).toContain('pass (unaligned')
    expect(r.spfLabel).not.toContain('pass (aligned')
  })

  test('matching envelope → relaxed alignment pass', () => {
    const r = evaluateDmarc({
      envelopeFrom: 'mailer@mail.corp.example',
      headerFrom: 'corp.example',
      spf: 'pass',
      dkim: [],
    })
    expect(r.spfAlignment.aligned).toBe(true)
    expect(r.dmarc).toBe('pass')
    expect(r.passedBy).toEqual(['spf'])
    expect(r.spfLabel).toBe('pass (aligned: mail.corp.example)')
  })

  test('subdomain under relaxed (r) aspf aligns to org domain', () => {
    const r = evaluateDmarc({
      envelopeFrom: 'billing@eu.corp.example',
      headerFrom: 'corp.example',
      spf: 'pass',
      dkim: [],
      aspf: 'r',
    })
    expect(r.spfAlignment.aligned).toBe(true)
    expect(r.dmarc).toBe('pass')
  })

  test('subdomain under strict (s) aspf does NOT align', () => {
    const r = evaluateDmarc({
      envelopeFrom: 'billing@eu.corp.example',
      headerFrom: 'corp.example',
      spf: 'pass',
      dkim: [],
      aspf: 's',
    })
    expect(r.spfAlignment.aligned).toBe(false)
    expect(r.dmarc).toBe('fail')
    expect(r.spfLabel).toContain('unaligned')
  })

  test('lookalike org domain is NOT aligned (relaxed still requires org equality)', () => {
    const r = evaluateDmarc({
      envelopeFrom: 'it@corp-secure.example',
      headerFrom: 'corp.example',
      spf: 'pass',
      dkim: [],
    })
    expect(r.spfAlignment.aligned).toBe(false)
    expect(r.dmarc).toBe('fail')
  })

  test('SPF fail + aligned DKIM pass → DMARC pass via DKIM (authenticated ≠ safe stays visible)', () => {
    const r = evaluateDmarc({
      envelopeFrom: 'evil@phisher.example',
      headerFrom: 'corp.example',
      spf: 'fail',
      dkim: [{ d: 'corp.example', result: 'pass' }],
    })
    expect(r.dmarc).toBe('pass')
    expect(r.passedBy).toEqual(['dkim'])
    expect(r.dmarcLabel).toBe('pass (aligned via DKIM)')
  })

  test('DKIM pass but d= unaligned (third-party signer) → cannot satisfy DMARC alone', () => {
    const r = evaluateDmarc({
      envelopeFrom: 'news@vendor.example',
      headerFrom: 'corp.example',
      spf: 'none',
      dkim: [{ d: 'vendor.example', result: 'pass' }],
    })
    expect(r.dkimAlignment.aligned).toBe(false)
    expect(r.dmarc).toBe('fail')
    expect(r.dmarcLabel).toContain('DKIM not aligned')
  })

  test('strict adkim: exact d= match required, org equality insufficient', () => {
    const r = evaluateDmarc({
      envelopeFrom: 'x@phisher.example',
      headerFrom: 'corp.example',
      spf: 'none',
      dkim: [{ d: 'eu.corp.example', result: 'pass' }],
      adkim: 's',
    })
    expect(r.dkimAlignment.aligned).toBe(false)
    expect(r.dmarc).toBe('fail')
  })

  test('both mechanisms aligned → pass with both named', () => {
    const r = evaluateDmarc({
      envelopeFrom: 'mailer@corp.example',
      headerFrom: 'corp.example',
      spf: 'pass',
      dkim: [{ d: 'corp.example', result: 'pass' }],
    })
    expect(r.dmarc).toBe('pass')
    expect(r.passedBy).toEqual(['spf', 'dkim'])
    expect(r.dmarcLabel).toBe('pass (spf + dkim aligned)')
  })

  test('full spoof: SPF fail, no DKIM → fail with both mechanisms named', () => {
    const r = evaluateDmarc({
      envelopeFrom: 'ceo@corp-ceo.example',
      headerFrom: 'corp.example',
      spf: 'fail',
      dkim: [],
    })
    expect(r.dmarc).toBe('fail')
    expect(r.dmarcLabel).toContain('SPF fail')
    expect(r.dmarcLabel).toContain('DKIM not aligned')
  })
})

describe('address parsing helper', () => {
  test('display-name + angle addresses', () => {
    expect(domainOfAddress('Microsoft 365 <security@security.example>')).toBe('security.example')
    expect(domainOfAddress('a@b.c')).toBe('b.c')
    expect(domainOfAddress('"Quoted Name" <x@y.z>')).toBe('y.z')
  })
})
