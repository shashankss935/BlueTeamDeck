// ============================================================
// CyberRange SOC — v80 mail message generator tests (bun:test)
// The inbox-view upgrade: every mailbox alert renders the MESSAGE
// ITSELF — webmail-style body + full RFC 5322 raw source. Contracts:
//   • every email-channel template renders a message
//   • the body is the LURE a recipient saw (no verdict language)
//   • raw source carries the authentication truth (that is where
//     real mail carries it) and never contradicts the evidence
//   • rendering is deterministic per alert (same id → same message)
//   • the body text never leaks verdict/ground-truth words
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { renderMailMessage } from '../src/lib/soc/shared/mail-message'

const emailTemplates = () => ALERT_TEMPLATES.filter((t) => {
  try { return /email|mail/i.test(t.gen().source) } catch { return false }
})

describe('v80: every email-channel template renders an inbox message', () => {
  test('all email-source templates render a full message', () => {
    const missing: string[] = []
    for (const t of emailTemplates()) {
      const m = renderMailMessage(buildAlert(t))
      if (!m) { missing.push(t.key); continue }
      if (m.body.length < 2) missing.push(`${t.key} (thin body)`)
      if (!m.fromName) missing.push(`${t.key} (no from name)`)
      if (!m.to.length) missing.push(`${t.key} (no recipients)`)
    }
    expect(missing).toEqual([])
  })

  test('stored-alert shape (templateKey STRIPPED — grading-key contract) still renders story-faithful bodies', () => {
    // the route only has the persisted alert: no templateKey. The body
    // profile is inferred from the message content (from/subject/urls/
    // attachments) — the fingerprint must find the story without the key.
    const GENERIC = 'Automated message'
    const generic: string[] = []
    for (const t of emailTemplates()) {
      const a = buildAlert(t)
      const stored = { ...a, templateKey: undefined }
      const m = renderMailMessage(stored)
      if (!m) { generic.push(`${t.key}: no render`); continue }
      if (m.body.some((b) => b.kind === 'signature' && b.text === GENERIC)) generic.push(t.key)
    }
    expect(generic).toEqual([])
  })

  test('rendering is deterministic: same alert → identical message', () => {
    for (const t of emailTemplates()) {
      const a = buildAlert(t)
      const m1 = renderMailMessage(a)
      const m2 = renderMailMessage(a)
      expect(JSON.stringify(m1)).toBe(JSON.stringify(m2))
    }
  })

  test('two different alerts render different messages (seed actually varies)', () => {
    const t = emailTemplates().find((x) => x.key === 'phishing-attachment')!
    const a1 = buildAlert(t), a2 = buildAlert(t)
    a2.id = a1.id + '-x' // different id → different seed
    const m1 = renderMailMessage(a1), m2 = renderMailMessage(a2)
    expect(m1!.rawSource).not.toBe(m2!.rawSource)
  })
})

describe('v80: the raw source is a real RFC 5322 + MIME message', () => {
  test('required headers present: Received, Authentication-Results, From, To, Subject, Date, Message-ID, MIME', () => {
    for (const t of emailTemplates()) {
      const m = renderMailMessage(buildAlert(t))!
      for (const h of ['Received:', 'Authentication-Results:', 'From:', 'To:', 'Subject:', 'Date:', 'Message-ID:', 'MIME-Version:']) {
        expect(m.rawSource.includes(h), `${t.key} missing ${h}`).toBe(true)
      }
    }
  })

  test('raw source never contradicts the evidence: From/Subject/Reply-To/attachments agree', () => {
    for (const t of emailTemplates()) {
      const a = buildAlert(t)
      const e = a.evidence!.email!
      const m = renderMailMessage(a)!
      expect(m.rawSource.includes(`From: ${e.from}`)).toBe(true)
      expect(m.rawSource.includes(`Subject: ${e.subject}`)).toBe(true)
      if (e.replyTo) expect(m.rawSource.includes(`Reply-To: ${e.replyTo}`)).toBe(true)
      for (const at of e.attachments) expect(m.rawSource.includes(`filename="${at.name}"`)).toBe(true)
      // authentication tokens reflect the evidence auth outcome
      // (v72: 'none' is a real outcome for unsigned mail — the tiered
      // corpus ships stories with no SPF record at all)
      const spfRaw = e.spf.trim()
      const spfTok = `spf=${/^pass/i.test(spfRaw) ? 'pass' : /^softfail/i.test(spfRaw) ? 'softfail' : /^none/i.test(spfRaw) ? 'none' : 'fail'}`
      expect(m.rawSource.includes(spfTok)).toBe(true)
    }
  })

  test('attachments with base64 content parts; MIME boundary opens and closes', () => {
    for (const t of emailTemplates()) {
      const a = buildAlert(t)
      const e = a.evidence!.email!
      const m = renderMailMessage(a)!
      if (e.attachments.length) {
        expect(m.rawSource.includes('Content-Transfer-Encoding: base64')).toBe(true)
        expect(m.rawSource.includes('Content-Disposition: attachment')).toBe(true)
      }
      const b = /boundary="([^"]+)"/.exec(m.rawSource)?.[1]
      expect(b).toBeTruthy()
      expect(m.rawSource.includes(`--${b}--`)).toBe(true)
    }
  })
})

describe('v80: the body is the lure, not the verdict', () => {
  test('body blocks never leak analyst/verdict language', () => {
    const verdictWords = /true positive|false positive|ground truth|sandbox verdict|malicious|credential harvesting|payload download|c2|indicator of compromise/i
    for (const t of emailTemplates()) {
      const m = renderMailMessage(buildAlert(t))!
      for (const b of m.body) {
        expect(verdictWords.test(b.text), `${t.key} body leaked verdict language: "${b.text.slice(0, 60)}"`).toBe(false)
      }
    }
  })

  test('each template family gets a story-faithful body (spot checks)', () => {
    const byKey = (k: string) => renderMailMessage(buildAlert(emailTemplates().find((t) => t.key === k)!))!
    // phishing-attachment: enable-content instruction is the lure
    expect(byKey('phishing-attachment').body.some((b) => /enable content/i.test(b.text))).toBe(true)
    // bec: wire + confidentiality pressure
    expect(byKey('bec').body.some((b) => /wire|before 3PM/i.test(b.text))).toBe(true)
    // qr-phishing: scan-with-phone instruction
    expect(byKey('qr-phishing').body.some((b) => /phone camera|scan/i.test(b.text))).toBe(true)
    // callback-phishing: the phone number is the CTA
    expect(byKey('callback-phishing').body.some((b) => /\+1-555/.test(b.text))).toBe(true)
    // marketing-blast: newsletter tone + unsubscribe
    expect(byKey('marketing-blast').body.some((b) => /unsubscribe/i.test(b.text))).toBe(true)
    // bec-bank-detail: quotes the genuine thread
    expect(byKey('bec-bank-detail').body.some((b) => b.kind === 'quote')).toBe(true)
    // dmarc report: machine XML
    expect(byKey('noise-dmarc-report').body.some((b) => /<report_metadata>|<policy_published>/.test(b.text))).toBe(true)
  })

  test('unknown template keys get a safe generic body (no crash)', () => {
    const a = buildAlert(emailTemplates()[0])
    const m = renderMailMessage({ ...a, templateKey: 'never-existed-key' })
    expect(m).toBeTruthy()
    expect(m!.body.length).toBeGreaterThanOrEqual(2)
  })
})
