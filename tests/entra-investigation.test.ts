import { describe, expect, test } from 'bun:test'
import {
  ENTRA_ERROR_CODES,
  buildEntraInvestigation,
  decodeEntraError,
  evaluateTravelVelocity,
  haversineKm,
} from '../src/lib/soc/shared/entra-investigation'

describe('Entra ID & Cross-SIEM Investigation Engine', () => {
  const baseAlert = {
    id: 'ALT-ENTRA-101',
    username: 'n.alvarez',
    hostname: 'FIN-LT-204',
    srcIP: '198.51.100.77',
    dstIP: '10.0.1.12',
    createdAt: '2027-01-01T14:30:00Z',
    severity: 'High',
    source: 'IAM',
    category: 'Identity Security',
    protocol: 'HTTPS',
    mitreId: 'T1078',
    enrichment: { srcGeo: 'London, United Kingdom', srcASN: 'AS9009 M247 Hosting' },
  }

  test('is deterministic for the same alert input', () => {
    const a = buildEntraInvestigation(baseAlert)
    const b = buildEntraInvestigation(baseAlert)
    expect(a).toEqual(b)
    expect(a.simulated).toBe(true)
  })

  test('is 100% spoiler-free (ignores groundTruth, why, triageGuide, actions)', () => {
    const tpVariant = {
      ...baseAlert,
      groundTruth: 'True Positive',
      why: 'Attacker replayed session cookie',
      triageGuide: 'Escalate immediately',
      actions: ['Revoke sessions'],
    }
    const fpVariant = {
      ...baseAlert,
      groundTruth: 'False Positive',
      why: 'Authorized corporate VPN travel',
      triageGuide: 'Close as benign',
      actions: ['Close ticket'],
    }
    const d1 = buildEntraInvestigation(tpVariant)
    const d2 = buildEntraInvestigation(fpVariant)
    expect(d1).toEqual(d2)
  })

  test('computes accurate Haversine distance and travel velocity assessments', () => {
    // New York (40.7128, -74.0060) to London (51.5074, -0.1278) ≈ 5,570 km
    const km = haversineKm(40.7128, -74.006, 51.5074, -0.1278)
    expect(km).toBeGreaterThan(5450)
    expect(km).toBeLessThan(5700)

    expect(evaluateTravelVelocity(km, 1).assessment).toBe('impossible')
    expect(evaluateTravelVelocity(km, 5).assessment).toBe('borderline')
    expect(evaluateTravelVelocity(km, 10).assessment).toBe('plausible')
    expect(evaluateTravelVelocity(20, 0.2).assessment).toBe('same-location')
  })

  test('decodes all major Microsoft Entra sign-in error codes', () => {
    const required = [0, 50126, 50074, 50076, 500121, 53003, 50053, 50057, 70044, 50072]
    for (const code of required) {
      const info = decodeEntraError(code)
      expect(info.code).toBe(code)
      expect(info.meaning.length).toBeGreaterThan(20)
      expect(info.analystCheck.length).toBeGreaterThan(20)
    }
    expect(ENTRA_ERROR_CODES.length).toBeGreaterThanOrEqual(12)
  })

  test('generates alert-bound investigation queries for all 5 SIEM platforms', () => {
    const d = buildEntraInvestigation(baseAlert)
    const ids = d.siemPlaybooks.map((p) => p.platformId)
    expect(ids).toEqual(['sentinel', 'splunk', 'secops', 'crowdstrike', 'elastic'])
    for (const p of d.siemPlaybooks) {
      expect(p.query).toContain('198.51.100.77')
      expect(p.query.toLowerCase()).toContain('n.alvarez')
      expect(p.checks.length).toBeGreaterThanOrEqual(3)
    }
  })

  test('distinguishes privileged admins, service accounts, and standard employees', () => {
    const admin = buildEntraInvestigation({ ...baseAlert, id: 'A-ADM', username: 'sec.admin' })
    const svc = buildEntraInvestigation({ ...baseAlert, id: 'A-SVC', username: 'svc_etl_sync' })
    const emp = buildEntraInvestigation({ ...baseAlert, id: 'A-EMP', username: 'm.patel' })

    expect(admin.profile.privilegeTier).toBe('Tier-0')
    expect(admin.profile.roles.some((r) => r.assignmentType === 'Eligible (PIM)')).toBe(true)
    expect(admin.profile.blastRadius).toBe('Critical')

    expect(svc.profile.privilegeTier).toBe('Service')
    expect(svc.profile.employeeType).toBe('Service Account')

    expect(['Standard', 'Tier-1']).toContain(emp.profile.privilegeTier)
    expect(emp.profile.employeeType).toBe('Member')
  })

  test('wires Entra ID panel into Alert Triage cleanly', () => {
    const d = buildEntraInvestigation(baseAlert)
    expect(d.signIns.length).toBeGreaterThanOrEqual(7)
    expect(d.signIns.some((s) => s.isCurrentAlert)).toBe(true)
    expect(d.signIns.some((s) => s.logTable === 'AADNonInteractiveUserSignInLogs')).toBe(true)
    expect(d.auditLogs.length).toBeGreaterThanOrEqual(3)
    expect(d.ueba.peerComparison.length).toBe(4)
  })
})
