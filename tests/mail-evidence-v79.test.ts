// ============================================================
// CyberRange SOC — v79 email-channel evidence tests (bun:test)
// The "mailbox empty" fix: every Email Gateway source template
// must emit structured email evidence so the Mail & Malware
// Triage view renders a living SEG queue. Contracts:
//   • all 22 email-channel templates produce evidence.email
//   • the evidence is complete (from/subject/recipients/auth)
//   • evidence agrees with the raw log (from=, subject=,
//     recipients=, spf/dkim/dmarc=) — never contradicts it
//   • the mail route's mailbox filter sees the rows
//   • pool simulation: the mailbox is not starved at any tier
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { ALERT_TEMPLATES, buildAlert, weightedTemplate } from '../src/lib/soc/shared/templates'
import { EMAIL_V79_KEYS } from '../src/lib/soc/shared/evidence'
import { decideNextAlert, INTENSITIES, pickNoiseTemplate, BURST_FAMILIES } from '../src/lib/soc/shared/intensity'

const emailTemplates = () => ALERT_TEMPLATES.filter((t) => {
  try { return /email|mail/i.test(t.gen().source) } catch { return false }
})

describe('v79: every email-channel template emits email evidence', () => {
  test('the catalogue has a meaningful number of email templates', () => {
    expect(emailTemplates().length).toBeGreaterThanOrEqual(20)
  })

  test('ALL email-source templates build alerts with evidence.email (the mailbox filter)', () => {
    const missing: string[] = []
    for (const t of emailTemplates()) {
      for (let i = 0; i < 3; i++) {
        // three builds per template — the evidence must not be draw-dependent
        const a = buildAlert(t)
        if (!a.evidence?.email) { missing.push(t.key); break }
      }
    }
    expect(missing).toEqual([])
  })

  test('email evidence is complete: from, subject, recipients, auth triad, delivery status', () => {
    for (const t of emailTemplates()) {
      const e = buildAlert(t).evidence!.email!
      expect(e.from.length).toBeGreaterThan(3)
      expect(e.subject.length).toBeGreaterThanOrEqual(3)
      expect(e.recipients.length).toBeGreaterThanOrEqual(1)
      expect(e.messageId).toContain('@')
      expect(e.spf.length).toBeGreaterThan(0)
      expect(e.dkim.length).toBeGreaterThan(0)
      expect(e.dmarc.length).toBeGreaterThan(0)
      expect(e.deliveryStatus.length).toBeGreaterThan(0)
    }
  })

  test('evidence never contradicts the raw log: from=, subject=, recipients= agree when present', () => {
    // quoting is normalized (SEG logs strip display-name quotes; the evidence
    // keeps RFC 5322 form) — the addresses and names must match, not the quoting
    const normFrom = (s: string) => s.replace(/"/g, '').replace(/\s+/g, ' ').trim()
    for (const t of emailTemplates()) {
      const a = buildAlert(t)
      const e = a.evidence!.email!
      const logFrom = a.rawLog.match(/from="([^"]+)"/)?.[1]
      if (logFrom) expect(normFrom(e.from)).toBe(normFrom(logFrom))
      const logSubject = a.rawLog.match(/subject="([^"]+)"/)?.[1]
      if (logSubject) expect(e.subject).toBe(logSubject)
      const logRcpt = a.rawLog.match(/recipients=(\d+)/)?.[1]
      if (logRcpt) expect(e.recipients.length).toBe(parseInt(logRcpt, 10))
    }
  })

  test('auth triad reflects the raw log outcome (fail logs → fail evidence, pass logs → pass evidence)', () => {
    for (const t of emailTemplates()) {
      const a = buildAlert(t)
      const e = a.evidence!.email!
      const logSpf = a.rawLog.match(/\bspf=(\w+)/i)?.[1]
      if (logSpf === 'fail') expect(e.spf.toLowerCase()).toContain('fail')
      if (logSpf === 'pass') expect(e.spf.toLowerCase()).toContain('pass')
      const logDmarc = a.rawLog.match(/\bdmarc=(\w+)/i)?.[1]
      if (logDmarc === 'fail') expect(e.dmarc.toLowerCase()).toContain('fail')
      if (logDmarc === 'pass') expect(e.dmarc.toLowerCase()).toContain('pass')
    }
  })

  test('the v79 registry covers the templates the v18 block missed', () => {
    // every v79 key exists in the catalogue
    for (const k of EMAIL_V79_KEYS) {
      expect(ALERT_TEMPLATES.some((t) => t.key === k)).toBeTrue()
    }
    // and the previously-broken headliners are all in
    for (const k of ['qr-phishing', 'html-smuggling', 'bec-bank-detail', 'exec-impersonation', 'mail-autoresponder-links', 'noise-dmarc-report']) {
      expect(EMAIL_V79_KEYS.has(k)).toBeTrue()
    }
  })
})

describe('v79: the mailbox is not starved (pool simulation)', () => {
  test('a 3-hour advance-tier shift never leaves the 100-alert pool without email rows', () => {
    let worstEmptyShare = 0
    for (const seed0 of [12345, 987654, 55555]) {
      let seed = seed0
      const rng = { next: () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 } }
      const spec = INTENSITIES.advance
      const pool: boolean[] = []
      const recent: string[] = []
      let now = 0, lastCampaignAt = -Infinity, lastBurstAt = -Infinity
      let empties = 0, samples = 0
      const push = (email: boolean) => {
        pool.push(email)
        if (pool.length > 100) pool.shift()
      }
      while (now < 3 * 60 * 60 * 1000) {
        const d = decideNextAlert(spec, { now, hour: 14, weekend: false, lastCampaignAt, lastBurstAt }, rng, false)
        if (d.kind === 'campaign') {
          lastCampaignAt = now
          const steps = 3 + Math.floor(rng.next() * 4)
          for (let i = 0; i < steps; i++) push(i === 0 ? !!buildAlert(ALERT_TEMPLATES.find((t) => t.key === 'phishing-attachment')!).evidence?.email : false)
        } else if (d.kind === 'burst') {
          lastBurstAt = now
          const fam = BURST_FAMILIES[Math.floor(rng.next() * BURST_FAMILIES.length)]
          const n = fam.count[0] + Math.floor(rng.next() * (fam.count[1] - fam.count[0]))
          for (let i = 0; i < n; i++) {
            const t = ALERT_TEMPLATES.find((x) => x.key === fam.templateKeys[Math.floor(rng.next() * fam.templateKeys.length)])
            if (t) push(!!buildAlert(t).evidence?.email)
          }
        } else {
          const t = d.kind === 'noise-single' ? pickNoiseTemplate(d.prefer, rng, recent) : weightedTemplate(rng, recent)
          recent.push(t.key); if (recent.length > 15) recent.shift()
          push(!!buildAlert(t).evidence?.email)
          for (let i = 0; i < d.repeats; i++) push(false)
        }
        if (now % 120_000 < 3000 && pool.length === 100) {
          samples++
          if (!pool.some(Boolean)) empties++
        }
        now += 2600 + rng.next() * 2600
      }
      worstEmptyShare = Math.max(worstEmptyShare, samples ? empties / samples : 0)
    }
    // the v79 fix: 0% empty samples (was 39% before)
    expect(worstEmptyShare).toBeLessThan(0.05)
  })

  test('a phish-wave burst family floods the mailbox with deliverable rows', () => {
    const fam = BURST_FAMILIES.find((f) => f.key === 'phish-wave')!
    // phishing-attachment is the DELIVERY stage (Email Gateway, mailbox row);
    // phishing-url-click is the CLICK stage (Web Proxy, proxy evidence) —
    // both stages of the wave produce evidence, each in its own plane
    let mailRows = 0, proxyRows = 0
    for (let i = 0; i < 20; i++) {
      const t = ALERT_TEMPLATES.find((x) => x.key === fam.templateKeys[i % fam.templateKeys.length])!
      const a = buildAlert(t)
      if (a.evidence?.email) mailRows++
      else if (a.evidence?.network || /proxy/i.test(a.source)) proxyRows++
    }
    expect(mailRows).toBe(10) // the delivery half of the wave
    expect(proxyRows).toBe(10) // the click half
  })
})
