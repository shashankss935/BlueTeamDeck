// ============================================================
// CyberRange SOC — v77 corporate-context tests (bun:test)
// The records a real analyst pivots through — HR status, change
// tickets, CMDB asset record, prior activity — must:
//   • exist on every generated alert (evidence.corp)
//   • AGREE with benign activity (covering ticket / approved travel)
//   • DISAGREE with true-positive activity (lookalike ticket that
//     does NOT cover, HR no-travel-on-file)
//   • flow into graded evidence-select as decisive options
//   • never leak ground truth through their text
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { buildCorpContext } from '../src/lib/soc/shared/corp-context'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import type { GroundTruth } from '../src/lib/soc/shared/ids'

const GT: GroundTruth[] = ['True Positive', 'False Positive', 'Benign True Positive']

function ctxFor(key: string, gt: GroundTruth) {
  return buildCorpContext({
    key, hostname: 'fin-wks-14', username: 'j.okoro', srcIP: '203.0.113.9',
    zone: 'Internal corporate', role: 'User workstation', groundTruth: gt,
  })
}

describe('v77: corporate-context builder', () => {
  test('every ground truth builds a complete bundle (HR + asset + priors)', () => {
    for (const gt of GT) {
      const c = ctxFor('malware-dropper', gt)
      expect(c.hr.employee.length).toBeGreaterThan(0)
      expect(c.hr.department.length).toBeGreaterThan(0)
      expect(['Tier-0', 'Tier-1', 'Tier-2', 'Tier-3']).toContain(c.asset.criticality)
      expect(c.priors.length).toBeGreaterThanOrEqual(1)
    }
  })

  test('benign scheduled work gets a COVERING change ticket', () => {
    for (const key of ['software-update-powershell', 'patch-wave-fleet', 'backup-exfil-lookalike', 'authorized-scan']) {
      const c = ctxFor(key, 'Benign True Positive')
      const covering = c.changes.find((t) => t.covers)
      expect(covering).toBeDefined()
      expect(covering!.window).toContain('approved')
    }
  })

  test('true-positive activity NEVER gets a covering ticket — lookalikes explicitly do not cover', () => {
    for (const key of ['software-update-powershell', 'impossible-travel', 'cloud-key']) {
      const c = ctxFor(key, 'True Positive')
      expect(c.changes.find((t) => t.covers)).toBeUndefined()
      for (const t of c.changes) expect(t.covers).toBe(false)
    }
  })

  test('geo templates: benign gets approved travel on file; true positive gets NO travel on file', () => {
    const benign = ctxFor('impossible-travel', 'Benign True Positive')
    expect(benign.hr.travelNote).toMatch(/approved travel/i)
    const tp = ctxFor('impossible-travel', 'True Positive')
    expect(tp.hr.travelNote).toMatch(/NO approved travel/i)
  })

  test('prior activity tells the right story per ground truth', () => {
    const tp = ctxFor('c2-beacon', 'True Positive')
    expect(tp.priors.some((p) => /attacker infra/i.test(p.sameEntity))).toBeTrue()
    const fp = ctxFor('software-update-powershell', 'False Positive')
    expect(fp.priors.some((p) => /closed FP/i.test(p.outcome))).toBeTrue()
    const btp = ctxFor('patch-wave-fleet', 'Benign True Positive')
    expect(btp.priors.some((p) => /benign/i.test(p.outcome))).toBeTrue()
  })

  test('Tier-0 assets (DCs) get the Tier-0 criticality + CAB note', () => {
    const c = buildCorpContext({
      key: 'kerberoasting', hostname: 'dc-01', username: 'svc_krb', srcIP: '10.0.1.10',
      zone: 'Internal corporate', role: 'Domain controller', groundTruth: 'True Positive',
    })
    expect(c.asset.criticality).toBe('Tier-0')
    expect(c.asset.notes.some((n) => /Tier-0/.test(n))).toBeTrue()
  })

  test('service accounts carry the non-human HR flags', () => {
    const c = buildCorpContext({
      key: 'cloud-key', hostname: 'build-runner-3', username: 'svc_pipeline', srcIP: '10.0.8.22',
      zone: 'Build pipeline', role: 'CI/CD service identity', groundTruth: 'True Positive',
    })
    expect(c.hr.flags.some((f) => /service account/i.test(f))).toBeTrue()
  })
})

describe('v77: alerts carry corp context end-to-end', () => {
  test('every template builds evidence.corp (spot check across families)', () => {
    const families = [
      'phishing-attachment', 'malware-dropper', 'c2-beacon', 'impossible-travel',
      'ransomware', 'cloud-key', 'sqli', 'insider-usb', 'patch-wave-fleet',
      'authorized-scan', 'password-spray', 'crm-quarter-export',
    ]
    for (const key of families) {
      const t = ALERT_TEMPLATES.find((x) => x.key === key)
      expect(t).toBeDefined()
      const a = buildAlert(t!)
      expect(a.evidence?.corp).toBeDefined()
      expect(a.evidence!.corp!.hr.employee.length).toBeGreaterThan(0)
      expect(a.evidence!.corp!.asset.name.length).toBeGreaterThan(0)
    }
  })

  test('corp text never leaks the ground-truth label', () => {
    // the Context tab is analyst-visible: its records must not say
    // "this is a True Positive" — they present facts, the analyst judges
    for (const t of ALERT_TEMPLATES.slice(0, 40)) {
      const a = buildAlert(t)
      const c = a.evidence?.corp
      if (!c) continue
      const text = JSON.stringify(c).toLowerCase()
      expect(text.includes('true positive')).toBeFalse()
      expect(text.includes('ground truth')).toBeFalse()
    }
  })

  test('campaign chain stages share one coherent corp story (same user, per-stage asset)', () => {
    // stages detect on different assets (gateway vs workstation) — the HR
    // record follows the shared victim; the asset record follows each
    // stage's own detection surface. Both must stay internally coherent.
    const t1 = ALERT_TEMPLATES.find((x) => x.key === 'phishing-attachment')!
    const t2 = ALERT_TEMPLATES.find((x) => x.key === 'malware-dropper')!
    const ctx = { extIP: '203.0.113.9', intIP: '10.0.1.15', host: 'fin-wks-14', user: 'j.okoro', domain: 'x.example' }
    const a1 = buildAlert(t1, ctx)
    const a2 = buildAlert(t2, ctx)
    expect(a1.evidence!.corp!.hr.employee).toBe(a2.evidence!.corp!.hr.employee)
    expect(a1.evidence!.corp!.asset.name.length).toBeGreaterThan(0)
    expect(a2.evidence!.corp!.asset.name.length).toBeGreaterThan(0)
  })
})
