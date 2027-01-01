import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  ENTRA_CONTAINMENT_ACTIONS,
  ENTRA_ERROR_CODES,
  IDENTITY_MITRE_COVERAGE,
  buildEntraInvestigation,
  csvCell,
  decodeEntraError,
  diffSignInEvents,
  evaluateTravelVelocity,
  formatInvestigationMarkdown,
  formatSignInRawJson,
  formatSignInsCsv,
  haversineKm,
  sanitizeQueryValue,
  simulateConditionalAccess,
} from '../src/lib/soc/shared/entra-investigation'

describe('Entra ID & Cross-SIEM Investigation Engine v3', () => {
  const baseAlert = {
    id: 'ALT-ENTRA-301',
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

  test('is deterministic and version 3 for the same alert input', () => {
    const a = buildEntraInvestigation(baseAlert)
    const b = buildEntraInvestigation(baseAlert)
    expect(a).toEqual(b)
    expect(a.simulated).toBe(true)
    expect(a.version).toBe(3)
  })

  test('is 100% spoiler-free (byte-identical across flipped groundTruth, why, triageGuide, actions)', () => {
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
    expect(JSON.stringify(buildEntraInvestigation(tpVariant))).toBe(JSON.stringify(buildEntraInvestigation(fpVariant)))
  })

  test('computes accurate Haversine distance and travel velocity assessments', () => {
    const km = haversineKm(40.7128, -74.006, 51.5074, -0.1278)
    expect(km).toBeGreaterThan(5450)
    expect(km).toBeLessThan(5700)
    expect(evaluateTravelVelocity(km, 1).assessment).toBe('impossible')
    expect(evaluateTravelVelocity(km, 5).assessment).toBe('borderline')
    expect(evaluateTravelVelocity(km, 10).assessment).toBe('plausible')
    expect(evaluateTravelVelocity(20, 0.2).assessment).toBe('same-location')
  })

  test('decodes all 24 Microsoft Entra sign-in error codes including oauth and device categories', () => {
    expect(ENTRA_ERROR_CODES.length).toBe(24)
    for (const code of [0, 50126, 50074, 50076, 500121, 53003, 50053, 50057, 70044, 50072, 50079, 53000, 53001, 53002, 53004, 50097, 50140, 50173, 65001, 700016, 700082, 50011]) {
      const info = decodeEntraError(code)
      expect(info.code).toBe(code)
      expect(info.meaning.length).toBeGreaterThan(20)
      expect(info.analystCheck.length).toBeGreaterThan(20)
    }
  })

  test('generates 10 injection-safe cross-SIEM / IdP / CLI playbooks with proper Okta grouping', () => {
    const d = buildEntraInvestigation(baseAlert)
    expect(d.siemPlaybooks.map((p) => p.platformId)).toEqual([
      'sentinel', 'splunk', 'secops', 'crowdstrike', 'elastic', 'qradar', 'okta', 'graph', 'aws', 'xsiam',
    ])
    for (const p of d.siemPlaybooks) {
      expect(p.query).toContain('198.51.100.77')
      expect(p.query.toLowerCase()).toContain('n.alvarez')
      expect(p.checks.length).toBeGreaterThanOrEqual(3)
    }
    const okta = d.siemPlaybooks.find((p) => p.platformId === 'okta')!
    expect(okta.query).toContain('and (eventType eq "user.session.start" or ')
    expect(sanitizeQueryValue("a'b\"c\nd`e")).not.toContain('\n')
    expect(sanitizeQueryValue("a'b\"c\nd`e")).not.toContain('`')
    expect(sanitizeQueryValue("a'b")).toContain("''")
  })

  test('populates v3 telemetry: token/CAE, deviceCodeFlow, hybrid sync, risk, OAuth, M365, graph, timeline', () => {
    const d = buildEntraInvestigation({ ...baseAlert, mitreId: 'T1528' })
    const cur = d.signIns.find((s) => s.isCurrentAlert)!
    expect(cur.originalTransferMethod).toBe('deviceCodeFlow')
    expect(cur.uniqueTokenIdentifier).toMatch(/^utk-/)
    expect(cur.caeStatus).toBeTruthy()
    expect(d.profile.hybridSync.adDomain).toBeTruthy()
    expect(d.riskDetections.length).toBeGreaterThanOrEqual(1)
    expect(d.oauthGrants.length).toBeGreaterThanOrEqual(1)
    expect(d.m365Activities.length).toBeGreaterThanOrEqual(2)
    expect(d.entityGraph.nodes.length).toBe(7)
    expect(d.entityGraph.edges.length).toBe(6)
    expect(d.timeline.length).toBeGreaterThanOrEqual(d.signIns.length + d.auditLogs.length)
    expect(ENTRA_CONTAINMENT_ACTIONS.length).toBe(6)
    expect(IDENTITY_MITRE_COVERAGE.length).toBe(7)
  })

  test('Conditional Access What-If simulator reacts accurately to enforcement toggles', () => {
    const d = buildEntraInvestigation({ ...baseAlert, mitreId: 'T1528' })
    const cur = d.signIns.find((s) => s.isCurrentAlert)!
    const strict = simulateConditionalAccess(cur, {
      enforceLegacyBlock: true,
      enforceCompliantDevice: true,
      enforcePhishingResistantMfa: true,
      enforceTokenProtection: true,
    }, false)
    const relaxed = simulateConditionalAccess(cur, {
      enforceLegacyBlock: false,
      enforceCompliantDevice: false,
      enforcePhishingResistantMfa: false,
      enforceTokenProtection: false,
    }, false)
    expect(strict.some((r) => r.policy.startsWith('CA04') && r.simulated === 'block')).toBe(true)
    expect(relaxed.some((r) => r.policy.startsWith('CA04') && r.simulated === 'pass')).toBe(true)
    expect(strict.some((r) => r.policy.startsWith('CA06') && r.simulated === 'block')).toBe(true)
  })

  test('diff, raw JSON, formula-safe CSV, and neutral Markdown ticket export work cleanly', () => {
    const d = buildEntraInvestigation(baseAlert)
    const base = d.signIns.find((s) => s.id === 'si-base-0')!
    const cur = d.signIns.find((s) => s.id === 'si-current-alert')!
    const diff = diffSignInEvents(base, cur)
    expect(diff.length).toBe(14)
    expect(diff.some((r) => r.changed)).toBe(true)

    const parsed = JSON.parse(formatSignInRawJson(cur, d.profile.userPrincipalName))
    expect(parsed._simulated).toBe(true)
    expect(parsed.UniqueTokenIdentifier).toBe(cur.uniqueTokenIdentifier)

    expect(csvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"')
    expect(csvCell('+cmd')).toBe('"\'+cmd"')
    expect(formatSignInsCsv(d.signIns, d.profile.userPrincipalName)).toContain('UniqueTokenId')

    const md = formatInvestigationMarkdown({
      alertId: baseAlert.id,
      upn: d.profile.userPrincipalName,
      displayName: d.profile.displayName,
      department: d.profile.department,
      privilegeTier: d.profile.privilegeTier,
      blastRadius: d.profile.blastRadius,
      rbaRiskScore: d.profile.rbaRiskScore,
      currentIp: cur.ipAddress,
      currentLocation: `${cur.city}, ${cur.countryCode}`,
      impossibleLegs: 0,
      oauthHighRiskCount: 1,
      pinnedEvidence: [{ label: 'Test pin', stance: 'FOR' }],
    })
    expect(md).toContain('[FOR] Test pin')
    expect(md).toContain('SIMULATED')
    expect(md).not.toMatch(/True Positive|False Positive|Benign True Positive/)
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

  test('no hardcoded hex colors and Guide OFF gates coaching across Entra UI files', () => {
    const panel = readFileSync('src/components/soc/entra-investigation-panel.tsx', 'utf8')
    const views = readFileSync('src/components/soc/entra-investigation-views.tsx', 'utf8')
    const eng = readFileSync('src/lib/soc/shared/entra-investigation.ts', 'utf8')
    const siems = readFileSync('src/lib/soc/shared/entra-investigation-siems.ts', 'utf8')
    for (const src of [panel, views, eng, siems]) {
      expect(/#[0-9a-fA-F]{3,8}\b/.test(src)).toBe(false)
    }
    expect(panel).toContain('role="tablist"')
    expect(panel).toContain('aria-selected={active}')
    expect(panel).toContain('const hay = guided')
    expect(panel).toContain('e.analystCheck')
    expect(views).toContain('guided ? (')
  })
})
