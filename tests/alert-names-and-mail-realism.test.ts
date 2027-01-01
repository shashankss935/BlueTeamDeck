// ============================================================
// Regression guard: standard company/vendor-style alert names,
// authentic email evidence/bodies/RFC 5322 headers (including
// Wave 8 & 9), and zero stub parent-proc/flagged-proc nodes.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { setSeed } from '../src/lib/soc/shared/ids'
import { renderMailMessage } from '../src/lib/soc/shared/mail-message'

describe('standard alert titles across full catalogue', () => {
  test('zero severity prefixes, CHG ticket spoilers, meta suffixes, or verdict spoilers across 1,135 templates x 4 seeds', () => {
    const violations: string[] = []
    for (const t of ALERT_TEMPLATES) {
      for (const s of [1, 2, 3, 4]) {
        setSeed(s * 97 + t.key.length)
        const a = buildAlert(t)
        const title = a.title
        if (/^(Info|Low|Medium|High|Critical):\s/.test(title)) {
          violations.push(`${t.key}: severity prefix "${title}"`)
        }
        if (/\b(CHG-\d+|false positive|benign true positive|subtle signal|low-severity finding|critical event)\b/i.test(title)) {
          violations.push(`${t.key}: meta/CHG/verdict "${title}"`)
        }
        if (/\b(the awareness program|expected fleet|expected pattern|approved mirror|right sender|clean content|never loaded|generic spray|fake recycled|caught at callback|vendor upgraded|our pentest|alerting loop|scheduled job|change ticket referenced)\b/i.test(title)) {
          violations.push(`${t.key}: spoiler phrase "${title}"`)
        }
      }
    }
    expect(violations).toEqual([])
  })
})

describe('authentic email evidence, bodies, and RFC 5322 headers', () => {
  test('zero notice@ placeholders, zero simulator meta labels, and full multi-hop RFC 5322 source on every email alert', () => {
    const bad: string[] = []
    let checked = 0
    for (const t of ALERT_TEMPLATES) {
      setSeed(42 + t.key.length)
      const a = buildAlert(t)
      if (!a.evidence?.email) continue
      checked++
      const m = renderMailMessage({ ...a, templateKey: undefined })
      if (!m) { bad.push(`${t.key}: null render`); continue }
      if (/^notice@|<notice@/i.test(m.from)) bad.push(`${t.key}: notice@ sender (${m.from})`)
      const envText = `${m.from} | ${m.subject}`
      if (/\(simulation\)|\(thread storm\)|\(backscatter wave\)|\(gateway policy engine\)|\(monitoring bridge\)|\(legacy relay\)|\(gateway queue\)|\(gateway probe log\)|\(payment workflow record\)|\(AP workflow record\)|\(mail\+EDR correlation\)|\(mailbox rule change\)|\(display-name spoof\)/i.test(envText)) {
        bad.push(`${t.key}: meta label in envelope (${envText})`)
      }
      const bodyText = m.body.map((b) => b.text).join('\n')
      if (/transport rule record|mail flow record|not in this message|Automated message$/i.test(bodyText)) {
        bad.push(`${t.key}: meta note or generic fallback in body`)
      }
      if (!m.rawSource.includes('ARC-Message-Signature:') || !m.rawSource.includes('compauth=')) {
        bad.push(`${t.key}: missing modern RFC 5322 headers`)
      }
      if ((m.rawSource.match(/^Received:/gm) ?? []).length < 3) {
        bad.push(`${t.key}: expected >=3 Received hops`)
      }
    }
    expect(checked).toBeGreaterThanOrEqual(65)
    expect(bad).toEqual([])
  })

  test('Wave 8 and Wave 9 email stories render realistic headers and bodies (not alert titles)', () => {
    const keys = [
      'p2-w8a-mail-header-xmailer-drift-tp',
      'p1-info-ctrl32-approved-maint',
      'p2-w8b-saas-inbox-rss-forward-tp',
      'p1-low-ctrl06-scheduled-ops',
      'p2-w8b-mail-homoglyph-reply-tp',
      'p1-low-ctrl07-sig-quirk',
      'p2-w8c-mail-ceo-ransom-threat-tp',
      'p1-crit-ctrl17-change-window',
      'p2-w9-phish-sim-multiuser',
    ]
    for (const k of keys) {
      const t = ALERT_TEMPLATES.find((x) => x.key === k)!
      setSeed(101)
      const a = buildAlert(t)
      const m = renderMailMessage({ ...a, templateKey: undefined })!
      expect(m, k).toBeTruthy()
      expect(m.subject.toLowerCase(), `${k} subject fell back to alert title`).not.toBe(a.title.toLowerCase())
      expect(m.xMailer, `${k} missing X-Mailer`).toBeTruthy()
    }
    const sim = renderMailMessage({ ...buildAlert(ALERT_TEMPLATES.find((x) => x.key === 'p2-w9-phish-sim-multiuser')!), templateKey: undefined })!
    expect(sim.simCampaign).toMatch(/^AWARE-\d+$/)
    expect(sim.rawSource).toContain(`X-Sim-Campaign: ${sim.simCampaign}`)
  })
})

describe('endpoint and malware bench telemetry quality', () => {
  test('zero parent-proc or flagged-proc placeholder nodes across all 1,135 templates', () => {
    const stubs: string[] = []
    for (const t of ALERT_TEMPLATES) {
      setSeed(77)
      const a = buildAlert(t)
      for (const p of a.evidence?.endpoint?.processTree ?? []) {
        if (p.name === 'parent-proc' || p.name === 'flagged-proc') {
          stubs.push(`${t.key}: ${p.name}`)
        }
      }
    }
    expect(stubs).toEqual([])
  })
})
