import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  ENTRA_CONTAINMENT_ACTIONS,
  ENTRA_ERROR_CODES,
  ENTRA_KQL_STARTERS,
  IDENTITY_MITRE_COVERAGE,
  analyzeTenantSpray,
  buildDecodedTokenClaims,
  buildEntraDirectory,
  buildEntraInvestigation,
  buildProjectWideDirectory,
  csvCell,
  decodeEntraError,
  diffSignInEvents,
  evaluateTravelVelocity,
  formatInvestigationCaseJson,
  formatInvestigationMarkdown,
  formatSignInRawJson,
  formatSignInsCsv,
  haversineKm,
  runEntraKql,
  sanitizeQueryValue,
  searchProjectDirectory,
  simulateConditionalAccess,
  simulateContainmentState,
} from '../src/lib/soc/shared/entra-investigation'
import {
  createEmptyTelemetryFilter,
  matchesTelemetryFilter,
} from '../src/components/soc/entra-directory-home'

describe('Entra ID Admin Center, Defender XDR & KQL Investigation Engine v5', () => {
  const baseAlert = {
    id: 'ALT-ENTRA-501',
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

  test('is deterministic and version 5 for the same alert input', () => {
    const a = buildEntraInvestigation(baseAlert)
    const b = buildEntraInvestigation(baseAlert)
    expect(a).toEqual(b)
    expect(a.simulated).toBe(true)
    expect(a.version).toBe(5)
  })

  test('is 100% spoiler-free (ignores groundTruth, why, triageGuide, actions, AND oauthGrants.verdict)', () => {
    const tpVariant = {
      ...baseAlert,
      groundTruth: 'True Positive',
      why: 'Attacker replayed session cookie',
      triageGuide: 'Escalate immediately',
      actions: ['Revoke sessions'],
      evidence: {
        identity: {
          accountType: 'user',
          privilegeLevel: 'standard',
          authHistory: [],
          sessions: [],
          mfa: { method: 'Authenticator', registered: '2025-01-01T00:00:00Z', events: [] },
          riskSignals: [],
          oauthGrants: [{ app: 'SyncTool', scope: 'Mail.Read offline_access', grantedAt: '2027-01-01T10:00:00Z', verdict: 'Malicious' }],
        },
      },
    }
    const fpVariant = {
      ...baseAlert,
      groundTruth: 'False Positive',
      why: 'Authorized corporate VPN travel',
      triageGuide: 'Close as benign',
      actions: ['Close ticket'],
      evidence: {
        identity: {
          accountType: 'user',
          privilegeLevel: 'standard',
          authHistory: [],
          sessions: [],
          mfa: { method: 'Authenticator', registered: '2025-01-01T00:00:00Z', events: [] },
          riskSignals: [],
          oauthGrants: [{ app: 'SyncTool', scope: 'Mail.Read offline_access', grantedAt: '2027-01-01T10:00:00Z', verdict: 'Benign' }],
        },
      },
    }
    const s1 = JSON.stringify(buildEntraInvestigation(tpVariant))
    const s2 = JSON.stringify(buildEntraInvestigation(fpVariant))
    expect(s1).toBe(s2)
    expect(s1).not.toContain('Malicious')
    expect(s1).not.toContain('Benign')
  })

  test('fixes Entra CA contradiction: errorCode 0 never pairs with caStatus failure', () => {
    const d = buildEntraInvestigation(baseAlert)
    for (const s of d.signIns) {
      if (s.errorCode === 0) expect(s.caStatus).not.toBe('failure')
    }
    const cur = d.signIns.find((s) => s.isCurrentAlert)!
    expect(cur.errorCode).toBe(0)
    expect(cur.caStatus).toBe('success')
    expect(cur.caPolicies.some((p) => p.result === 'reportOnly')).toBe(true)
  })

  test('decodes all 36 Microsoft Entra sign-in, OAuth, device, B2B, and password-expiry error codes', () => {
    expect(ENTRA_ERROR_CODES.length).toBe(36)
    for (const code of [0, 50126, 50074, 50076, 500121, 53003, 50053, 50057, 70044, 50072, 50079, 53000, 53001, 53002, 53004, 50097, 50140, 50173, 65001, 700016, 700082, 50011, 500011, 50105, 50129, 50131, 7000215, 90014, 50005, 50020, 50132, 50135, 50144, 7000222]) {
      const info = decodeEntraError(code)
      expect(info.code).toBe(code)
      expect(info.meaning.length).toBeGreaterThan(20)
      expect(info.analystCheck.length).toBeGreaterThan(20)
    }
  })

  test('runs safe in-blade KQL subset queries accurately across all starters and error cases', () => {
    const d = buildEntraInvestigation({ ...baseAlert, source: 'Email Gateway', mitreId: 'T1528' })
    expect(ENTRA_KQL_STARTERS.length).toBe(6)
    for (const s of ENTRA_KQL_STARTERS) {
      const res = runEntraKql(d, s.query)
      expect(res.ok).toBe(true)
      expect(res.columns.length).toBeGreaterThanOrEqual(2)
    }

    const sum = runEntraKql(d, 'SigninLogs | summarize count() by countryCode')
    expect(sum.ok).toBe(true)
    expect(sum.columns).toEqual(['countryCode', 'count_'])
    expect(sum.rows.reduce((acc, r) => acc + Number(r.count_), 0)).toBe(d.signIns.length)

    const empty = runEntraKql(d, 'SigninLogs | where ipAddress == "203.0.113.254"')
    expect(empty.ok).toBe(true)
    expect(empty.rowCount).toBe(0)

    const mailRes = runEntraKql(d, 'MailboxRules | where flagged == true | project name, actions')
    expect(mailRes.ok).toBe(true)
    expect(mailRes.rowCount).toBe(1)

    expect(runEntraKql(d, 'NonExistentTable | take 5').ok).toBe(false)
    expect(runEntraKql(d, 'SigninLogs | bogusop foo').ok).toBe(false)
  })

  test('populates v5 ownedApps and mailboxForensics accurately', () => {
    const admin = buildEntraInvestigation({ ...baseAlert, username: 'sec.admin' })
    expect(admin.ownedApps.length).toBe(2)
    expect(admin.ownedApps[0]!.daysUntilExpiry).toBe(14)
    expect(admin.ownedApps[0]!.highPrivAppRoles.length).toBeGreaterThanOrEqual(2)

    const mail = buildEntraInvestigation({ ...baseAlert, source: 'Email Gateway', srcIP: '198.51.100.77' })
    expect(mail.mailboxForensics.forwardingSmtpAddress).toBeTruthy()
    expect(mail.mailboxForensics.inboxRules.some((r) => r.flagged)).toBe(true)

    const internal = buildEntraInvestigation({ ...baseAlert, source: 'IAM', srcIP: '10.10.20.5' })
    expect(internal.mailboxForensics.forwardingSmtpAddress).toBeNull()
  })

  test('decodes simulated JWT claims accurately with risk flags and _simulated marker', () => {
    const admin = buildEntraInvestigation({ ...baseAlert, username: 'sec.admin', mitreId: 'T1528' })
    const cur = admin.signIns.find((s) => s.isCurrentAlert)!
    const jwt = buildDecodedTokenClaims(cur, admin.profile, admin.tenantPosture.tenantId)
    expect(jwt.header._simulated).toBe(true)
    expect(jwt.payload._simulated).toBe(true)
    expect(jwt.payload.tid).toBe(admin.tenantPosture.tenantId)
    expect(jwt.payload.xms_orig_transfer).toBe('deviceCodeFlow')
    expect(Array.isArray(jwt.payload.wids) && jwt.payload.wids.length).toBe(2)
    expect(jwt.flags.some((f) => f.claim === 'xms_orig_transfer' && f.tone === 'warn')).toBe(true)
  })

  test('detects cross-queue shared-IP, shared-host, and MITRE burst clusters', () => {
    const clusters = analyzeTenantSpray([
      { id: 'A-1', username: 'alice', srcIP: '198.51.100.99', hostname: 'JUMP-01', mitreId: 'T1110', severity: 'High' },
      { id: 'A-2', username: 'bob', srcIP: '198.51.100.99', hostname: 'JUMP-01', mitreId: 'T1110', severity: 'High' },
      { id: 'A-3', username: 'carol', srcIP: '10.0.0.5', hostname: 'FIN-LT-01', mitreId: 'T1078', severity: 'Low' },
    ], { id: 'A-1', username: 'alice', srcIP: '198.51.100.99', hostname: 'JUMP-01', mitreId: 'T1110' })
    expect(clusters.some((c) => c.kind === 'shared-ip' && c.distinctUsers.length === 2)).toBe(true)
    expect(clusters.some((c) => c.kind === 'shared-host' && c.distinctUsers.length === 2)).toBe(true)
    expect(clusters.some((c) => c.kind === 'mitre-burst' && c.indicator === 'T1110')).toBe(true)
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

  test('live containment, 6-policy CA simulator, directory builder, and v5 case JSON bundle work cleanly', () => {
    const d = buildEntraInvestigation({ ...baseAlert, mitreId: 'T1528' })
    const resetOnly = simulateContainmentState(d, new Set(['reset-pwd', 'revoke-sessions']), '2027-01-01T15:00:00Z')
    expect(resetOnly.survivingOAuthGrants.length).toBeGreaterThanOrEqual(1)
    expect(resetOnly.notes.some((n) => n.includes('SURVIVE'))).toBe(true)

    const cur = d.signIns.find((s) => s.isCurrentAlert)!
    const sim = simulateConditionalAccess(cur, {
      enforceLegacyBlock: true,
      enforceCompliantDevice: true,
      enforcePhishingResistantMfa: true,
      enforceTokenProtection: true,
      enforceRiskBlock: true,
      trustNamedLocation: false,
    }, false)
    expect(sim.length).toBe(6)
    expect(sim.some((r) => r.policy.startsWith('CA07') && r.simulated === 'block')).toBe(true)

    const dir = buildEntraDirectory([
      { id: 'A-1', username: 'm.patel', severity: 'Critical', source: 'IAM' },
      { id: 'A-2', username: 'm.patel@corp.example', severity: 'Low', source: 'Cloud Security' },
      { id: 'A-3', username: 'n.alvarez', severity: 'Medium', source: 'Email Gateway' },
    ], 'n.alvarez')
    expect(dir.length).toBe(2)
    expect(dir[0]!.username).toBe('n.alvarez')

    const base = d.signIns.find((s) => s.id === 'si-base-0')!
    expect(diffSignInEvents(base, cur).length).toBe(14)
    expect(JSON.parse(formatSignInRawJson(cur, d.profile.userPrincipalName))._simulated).toBe(true)
    expect(csvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"')
    expect(formatSignInsCsv(d.signIns, d.profile.userPrincipalName)).toContain('TokenProtection')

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
    expect(md).not.toMatch(/True Positive|False Positive|Benign True Positive/)

    const caseBundle = JSON.parse(formatInvestigationCaseJson({
      alertId: baseAlert.id,
      exportedAt: '2027-01-01T16:00:00Z',
      dossier: d,
      pinnedEvidence: [{ label: 'Test pin', stance: 'FOR', sourceKind: 'identity' }],
      containmentActions: ['revoke-sessions'],
    }))
    expect(caseBundle.schema).toBe('blueteamdeck.entra-case-bundle/v5')
    expect(caseBundle._simulated).toBe(true)
    expect(caseBundle.verdictIncluded).toBe(false)
    expect(ENTRA_CONTAINMENT_ACTIONS.length).toBe(6)
    expect(IDENTITY_MITRE_COVERAGE.length).toBe(7)
  })

  test('builds project-wide Entra directory with exact Employee ID / Object ID parity across USERNAMES, 6 ESTATES, and queue', () => {
    const dir = buildProjectWideDirectory([{ username: 'custom.queue.user' }])
    expect(dir.length).toBeGreaterThanOrEqual(110)
    expect(dir.some((d) => d.key === 'custom.queue.user')).toBe(true)
    expect(dir.some((d) => d.key === 'svc_coreswitch')).toBe(true)
    expect(dir.some((d) => d.key === 'a.rao')).toBe(true)
    expect(dir.some((d) => d.key === 'jsmith')).toBe(true)
    expect(dir.some((d) => d.key === 'admin')).toBe(true)

    for (const sample of ['a.rao', 'svc_coreswitch', 'admin', 'jsmith', 'custom.queue.user']) {
      const entry = dir.find((d) => d.key === sample)!
      expect(entry.employeeId).toMatch(/^(EMP|SVC)-\d{4,5}$/)
      const dossier = buildEntraInvestigation({ id: 'DIR-CHECK', username: entry.username })
      expect(dossier.profile.employeeId).toBe(entry.employeeId)
      expect(dossier.profile.objectId).toBe(entry.objectId)
      expect(dossier.profile.officeLocation).toBe(entry.officeLocation)
    }

    // Search-first: empty query with no filters returns [] (never pre-dumps!)
    expect(searchProjectDirectory(dir, {}).length).toBe(0)
    expect(searchProjectDirectory(dir, { browseAll: true }).length).toBe(dir.length)

    const target = dir.find((d) => d.key === 'a.rao')!
    expect(searchProjectDirectory(dir, { query: target.employeeId }).some((d) => d.key === 'a.rao')).toBe(true)
    expect(searchProjectDirectory(dir, { query: target.objectId.slice(0, 8) }).some((d) => d.key === 'a.rao')).toBe(true)
    expect(searchProjectDirectory(dir, { query: 'svc_', employeeType: 'Service Account' }).every((d) => d.employeeType === 'Service Account')).toBe(true)
  })

  test('gates telemetry strictly by applied search, date/time window, location, and keyword', () => {
    const empty = createEmptyTelemetryFilter()
    expect(empty.applied).toBe(false)
    expect(matchesTelemetryFilter('2027-01-01T14:30:00Z', 'London, GB', '198.51.100.77', empty)).toBe(false)

    const filtered = {
      applied: true,
      preset: '24h' as const,
      fromIso: '2027-01-01T12:00',
      toIso: '2027-01-01T16:00',
      location: 'london',
      keyword: '198.51.100',
    }
    expect(matchesTelemetryFilter('2027-01-01T14:30:00Z', 'London, United Kingdom GB', '198.51.100.77 50074', filtered)).toBe(true)
    expect(matchesTelemetryFilter('2026-12-28T14:30:00Z', 'London, United Kingdom GB', '198.51.100.77', filtered)).toBe(false)
    expect(matchesTelemetryFilter('2027-01-01T14:30:00Z', 'Bengaluru, India IN', '198.51.100.77', filtered)).toBe(false)
    expect(matchesTelemetryFilter('2027-01-01T14:30:00Z', 'London, United Kingdom GB', '10.10.20.5', filtered)).toBe(false)
  })

  test('no hardcoded hex colors, search-first defaults, WAI-ARIA roving focus, and Guide OFF gating across all 8 Entra files', () => {
    const files = [
      'src/components/soc/entra-directory-home.tsx',
      'src/components/soc/entra-investigation-panel.tsx',
      'src/components/soc/entra-investigation-views.tsx',
      'src/components/soc/entra-investigation-blades.tsx',
      'src/components/soc/entra-investigation-hunt.tsx',
      'src/lib/soc/shared/entra-investigation.ts',
      'src/lib/soc/shared/entra-investigation-siems.ts',
      'src/lib/soc/shared/entra-investigation-kql.ts',
    ]
    for (const f of files) {
      expect(/#[0-9a-fA-F]{3,8}\b/.test(readFileSync(f, 'utf8'))).toBe(false)
    }
    const panel = readFileSync('src/components/soc/entra-investigation-panel.tsx', 'utf8')
    const hunt = readFileSync('src/components/soc/entra-investigation-hunt.tsx', 'utf8')
    const dirHome = readFileSync('src/components/soc/entra-directory-home.tsx', 'utf8')
    const triage = readFileSync('src/components/soc/triage-view.tsx', 'utf8')
    expect(panel).toContain('useState<string | null>(null)')
    expect(panel).toContain('EntraDirectoryHome')
    expect(panel).toContain('EntraTelemetryQueryBar')
    expect(panel).toContain('@container space-y-3')
    expect(panel).toContain('signInFilter.applied ? queriedSignIns : signIns')
    expect(dirHome).toContain('@container vault-card rounded-2xl')
    expect(dirHome).toContain('min-w-[680px]')
    expect(panel).not.toContain('Locations (${impossibleCount}!)')
    expect(panel).toContain('role="tablist"')
    expect(panel).toContain('aria-selected={active}')
    expect(panel).toContain('tabRefs.current[nextId]?.focus()')
    expect(panel).toContain('const hay = guided')
    expect(hunt).toContain('guided && activeHint')
    expect(hunt).toContain('guided && r.flagged')
    expect(hunt).toContain('guided ? <p')
    // Left-side drawer stays neutral/search-first & wires full callbacks
    expect(triage).not.toContain('${selected.id} · ${selected.username')
    expect(triage).toContain('data-entra-drawer')
    expect(triage).toContain('bg-sd-cobalt px-3 text-[11px] font-bold text-sd-base')
    expect(triage).toContain('onSendToProofBoard=')
  })

  test('HR overrides never shift Employee ID / Object ID RNG parity, compact ID search works, and HR managers are indexed', () => {
    const hrAlert = {
      id: 'ALT-HR-PARITY-1',
      username: 'elena.vargas',
      createdAt: '2027-01-01T10:00:00Z',
      severity: 'Medium',
      source: 'IAM',
      category: 'Identity Security',
      srcIP: '198.51.100.88',
      evidence: {
        corp: {
          hr: {
            employee: 'Elena Vargas',
            department: 'Treasury & Payments',
            title: 'Senior Treasury Analyst',
            manager: 'Marcus Chen',
            site: 'London HQ, GB',
          },
        },
      },
    }
    const dir = buildProjectWideDirectory([hrAlert])
    const dirEntry = dir.find((e) => e.key === 'elena.vargas')
    expect(dirEntry).toBeDefined()
    const dossier = buildEntraInvestigation(hrAlert)

    // Exact Employee ID, Object ID, HR display name, dept, title, manager & site parity!
    expect(dossier.profile.employeeId).toBe(dirEntry!.employeeId)
    expect(dossier.profile.objectId).toBe(dirEntry!.objectId)
    expect(dossier.profile.displayName).toBe('Elena Vargas')
    expect(dossier.profile.department).toBe('Treasury & Payments')
    expect(dossier.profile.jobTitle).toBe('Senior Treasury Analyst')
    expect(dossier.profile.officeLocation).toBe('London HQ, GB')
    expect(dirEntry!.displayName).toBe('Elena Vargas')
    expect(dirEntry!.department).toBe('Treasury & Payments')
    expect(dirEntry!.officeLocation).toBe('London HQ, GB')

    // Compact hyphenless Employee ID search matches EMP-XXXXX
    const compactId = dirEntry!.employeeId.replace('-', '').toLowerCase()
    const byCompact = searchProjectDirectory(dir, { query: compactId })
    expect(byCompact.some((e) => e.key === 'elena.vargas')).toBe(true)

    // HR manager is indexed under matching slug key
    const mgrEntry = dir.find((e) => e.key === 'marcus.chen')
    expect(mgrEntry).toBeDefined()
    expect(mgrEntry!.displayName).toBe('Marcus Chen')
  })
})
