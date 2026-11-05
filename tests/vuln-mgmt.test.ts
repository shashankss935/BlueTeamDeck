// ============================================================
// CyberRange SOC — Vulnerability Management engine tests (bun:test)
// Covers: CVSS 3.1 spec-correct scoring, severity bands, SLA
// policy, catalog integrity (every check placed, every reference
// resolvable), finding determinism, VPR prioritization logic,
// verification-outcome determinism, lifecycle state machine,
// scan simulation math and metrics computation.
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  VM_ASSETS, VM_CHECKS, VM_ZONES, VM_SCANNERS, VM_TRANSITIONS, SLA_POLICY,
  buildFindings, cvssBaseScore, parseCvssVector, severityOf, vprScore,
  verificationOutcome, scanDurationMs, scanProgress, computeVmMetrics, isResolved,
  type VmFindingResolved, type VmScanRun,
} from '../src/lib/soc/vuln-mgmt'

/* ---------------- CVSS 3.1 (FIRST spec) ---------------- */

describe('CVSS 3.1 base score engine', () => {
  const cases: Array<[string, number]> = [
    // canonical published vectors
    ['CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', 9.8],
    ['CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', 10.0],
    ['CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H', 8.8],
    ['CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H', 7.8],
    ['CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N', 7.5],
    ['CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N', 5.3],
    ['CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:H', 8.1],
    ['CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:L/A:N', 9.3],
  ]
  for (const [vector, expected] of cases) {
    test(`${vector} → ${expected}`, () => {
      const vec = parseCvssVector(vector)
      expect(vec).not.toBeNull()
      expect(cvssBaseScore(vec!)).toBe(expected)
    })
  }

  test('rejects malformed vectors', () => {
    expect(parseCvssVector('CVSS:3.1/AV:Q/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H')).toBeNull()
    expect(parseCvssVector('not a vector')).toBeNull()
    expect(parseCvssVector('')).toBeNull()
  })

  test('no-impact vector scores zero (Info)', () => {
    const vec = parseCvssVector('CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:N')!
    expect(cvssBaseScore(vec)).toBe(0)
    expect(severityOf(0)).toBe('Info')
  })
})

describe('severity bands', () => {
  test('0 / 0.1–3.9 Low / 4.0–6.9 Medium / 7.0–8.9 High / 9.0–10 Critical', () => {
    expect(severityOf(0)).toBe('Info')
    expect(severityOf(3.9)).toBe('Low')
    expect(severityOf(4.0)).toBe('Medium')
    expect(severityOf(6.9)).toBe('Medium')
    expect(severityOf(7.0)).toBe('High')
    expect(severityOf(8.9)).toBe('High')
    expect(severityOf(9.0)).toBe('Critical')
    expect(severityOf(10.0)).toBe('Critical')
  })
})

describe('SLA policy', () => {
  test('remediation windows by severity', () => {
    expect(SLA_POLICY.Critical).toBe(7)
    expect(SLA_POLICY.High).toBe(30)
    expect(SLA_POLICY.Medium).toBe(90)
    expect(SLA_POLICY.Low).toBe(180)
    expect(SLA_POLICY.Info).toBe(365)
  })
})

/* ---------------- catalog integrity ---------------- */

describe('finding catalog', () => {
  const now = new Date('2026-11-03T12:00:00Z')
  const cats = buildFindings(now)

  test('every matrix entry references a known asset and check', () => {
    const assetIds = new Set(VM_ASSETS.map((a) => a.id))
    const checkIds = new Set(VM_CHECKS.map((c) => c.id))
    for (const cat of cats) {
      expect(assetIds.has(cat.finding.assetId)).toBe(true)
      expect(checkIds.has(cat.finding.checkId)).toBe(true)
    }
  })

  test('every check in the catalog is exercised by at least one finding', () => {
    const used = new Set(cats.map((c) => c.finding.checkId))
    for (const c of VM_CHECKS) {
      expect(used.has(c.id)).toBe(true)
    }
  })

  test('finding ids are stable and unique across regeneration with a different clock', () => {
    const later = buildFindings(new Date('2026-12-25T00:00:00Z'))
    expect(later.length).toBe(cats.length)
    expect(new Set(cats.map((c) => c.finding.id)).size).toBe(cats.length)
    for (let i = 0; i < cats.length; i++) {
      expect(later[i].finding.id).toBe(cats[i].finding.id)
      expect(later[i].finding.checkId).toBe(cats[i].finding.checkId)
      expect(later[i].finding.assetId).toBe(cats[i].finding.assetId)
    }
  })

  test('CVE findings: severity band matches the computed CVSS score', () => {
    for (const cat of cats) {
      if (!cat.check.cve || cat.check.policy) continue
      expect(cat.severity).toBe(severityOf(cat.cvss))
    }
  })

  test('dormant findings exist (scan-only discovery) and stay hidden until discovered', () => {
    const dormant = cats.filter((c) => c.finding.dormant)
    expect(dormant.length).toBeGreaterThanOrEqual(4)
    for (const d of dormant) expect(d.finding.initial.status).toBe('Open')
    // credentialed-only dormant checks exist (the credentialed-scan lesson)
    expect(dormant.some((d) => d.finding.credentialedOnly)).toBe(true)
  })

  test('initial lifecycle covers every workflow state in the story', () => {
    const statuses = new Set(cats.map((c) => c.finding.initial.status))
    for (const s of ['Open', 'Assigned', 'Remediating', 'Fixed', 'Risk-Accepted', 'Reopened', 'False-Positive'] as const) {
      expect(statuses.has(s)).toBe(true)
    }
  })

  test('risk acceptance carries expiry; expired example is the reopened SMBv1 on fs-01', () => {
    const smb = cats.find((c) => c.finding.checkId === 'smbv1-enabled' && c.finding.assetId === 'fs-01')!
    expect(smb.finding.initial.status).toBe('Reopened')
    const tls = cats.find((c) => c.finding.checkId === 'tls-legacy-proto' && c.finding.assetId === 'vpn-gateway-01')!
    expect(tls.finding.initial.risk?.expiresAt).toBeTruthy()
    expect(new Date(tls.finding.initial.risk!.expiresAt).getTime()).toBeGreaterThan(now.getTime())
  })

  test('fixed findings carry a verification timestamp', () => {
    for (const cat of cats.filter((c) => c.finding.initial.status === 'Fixed')) {
      expect(cat.finding.resolvedAt).toBeTruthy()
    }
  })

  test('assets, zones, scanners are coherent', () => {
    const zoneIds = new Set(VM_ZONES.map((z) => z.id))
    for (const a of VM_ASSETS) expect(zoneIds.has(a.zone)).toBe(true)
    expect(VM_SCANNERS.length).toBe(3)
    expect(VM_SCANNERS.some((s) => s.status === 'degraded')).toBe(true)
  })
})

/* ---------------- VPR prioritization ---------------- */

describe('VPR composite risk score', () => {
  const base = {
    cvss: 9.8, epss: 96, kev: true, exploitMaturity: 'Weaponized' as const,
    internetFacing: true, tier: 'Tier-0' as const, ageDays: 3, slaDays: 7, status: 'Open' as const,
  }

  test('KEV internet-facing Tier-0 outranks a quiet internal medium', () => {
    const low = vprScore({ cvss: 5.3, epss: 15, kev: false, exploitMaturity: 'POC', internetFacing: false, tier: 'Tier-3', ageDays: 90, slaDays: 90, status: 'Open' })
    expect(vprScore(base)).toBeGreaterThan(low)
    expect(vprScore(base)).toBeLessThanOrEqual(1000)
  })

  test('resolved findings carry zero risk', () => {
    expect(vprScore({ ...base, status: 'Fixed' })).toBe(0)
    expect(vprScore({ ...base, status: 'False-Positive' })).toBe(0)
  })

  test('SLA breach and age raise the score', () => {
    const fresh = vprScore({ ...base, ageDays: 1, slaDays: 30 })
    const breached = vprScore({ ...base, ageDays: 60, slaDays: 30 })
    expect(breached).toBeGreaterThan(fresh)
  })

  test('due-soon findings get a bump over far-from-due ones', () => {
    const far = vprScore({ ...base, ageDays: 2, slaDays: 30 })
    const soon = vprScore({ ...base, ageDays: 27, slaDays: 30 })
    expect(soon).toBeGreaterThan(far)
  })

  test('Log4Shell after 45 days of breach caps at the top of the queue', () => {
    const s = vprScore({ cvss: 10, epss: 97, kev: true, exploitMaturity: 'Weaponized', internetFacing: false, tier: 'Tier-1', ageDays: 45, slaDays: 7, status: 'Open' })
    expect(s).toBe(1000)
  })
})

/* ---------------- verification outcomes ---------------- */

describe('verification re-scan outcomes', () => {
  test('deterministic for the same finding + attempt', () => {
    for (let i = 0; i < 30; i++) {
      const a = verificationOutcome('FND-0007', 'activemq-openwire', 2)
      const b = verificationOutcome('FND-0007', 'activemq-openwire', 2)
      expect(a).toBe(b)
    }
  })

  test('forced teaching case: ActiveMQ "fix" regresses on the first verification, passes the second', () => {
    const check = VM_CHECKS.find((c) => c.id === 'activemq-openwire')!
    expect(verificationOutcome('FND-0099', 'activemq-openwire', 0, check)).toBe('regressed')
    expect(verificationOutcome('FND-0099', 'activemq-openwire', 1, check)).toBe('verified')
  })

  test('verify/regress distribution across the catalog stays sane (no permanently-failing findings)', () => {
    let verified = 0
    let regressed = 0
    for (const c of VM_CHECKS) {
      if (c.forcedVerify) continue
      for (let i = 1; i <= 20; i++) {
        if (verificationOutcome(`FND-${i}`, c.id, i) === 'verified') verified++
        else regressed++
      }
    }
    expect(verified).toBeGreaterThan(regressed * 2)
    expect(regressed).toBeGreaterThan(0)
  })
})

/* ---------------- lifecycle state machine ---------------- */

describe('lifecycle state machine', () => {
  test('Fixed and False-Positive are terminal', () => {
    expect(VM_TRANSITIONS['Fixed']).toEqual([])
    expect(VM_TRANSITIONS['False-Positive']).toEqual([])
    expect(isResolved('Fixed')).toBe(true)
    expect(isResolved('False-Positive')).toBe(true)
    expect(isResolved('Open')).toBe(false)
  })

  test('Open → Assigned legal, Open → Fixed illegal', () => {
    expect(VM_TRANSITIONS['Open']).toContain('Assigned')
    expect(VM_TRANSITIONS['Open']).toContain('False-Positive') // FP is claimable from any live state
    expect(VM_TRANSITIONS['Open']).not.toContain('Fixed')
    expect(VM_TRANSITIONS['Open']).not.toContain('Reopened')
  })

  test('verification gate: only Remediating can submit for verification', () => {
    expect(VM_TRANSITIONS['Remediating']).toContain('Fix-Pending-Verification')
    expect(VM_TRANSITIONS['Assigned']).not.toContain('Fix-Pending-Verification')
    expect(VM_TRANSITIONS['Open']).not.toContain('Fix-Pending-Verification')
  })

  test('risk-accepted findings reopen on expiry, not silently vanish', () => {
    expect(VM_TRANSITIONS['Risk-Accepted']).toContain('Reopened')
  })
})

/* ---------------- scan simulation ---------------- */

describe('scan simulation math', () => {
  test('credentialed scans take longer than discovery for the same zone', () => {
    const n = VM_ASSETS.filter((a) => a.zone === 'external').length
    expect(scanDurationMs('credentialed', n)).toBeGreaterThan(scanDurationMs('discovery', n))
    expect(scanDurationMs('verification', 1)).toBeLessThan(scanDurationMs('discovery', 1))
  })

  test('progress advances with elapsed time and completes', () => {
    const start = Date.now() - 5000
    const run: VmScanRun = {
      id: 'SCN-TEST', zone: 'external', type: 'discovery', status: 'running',
      targetAssets: [], startedAt: new Date(start).toISOString(), durationMs: 10000,
      newFindingIds: [], resolvedFindingIds: [],
    }
    const mid = scanProgress(run, new Date(start + 5000))
    expect(mid).toBe(50)
    expect(scanProgress(run, new Date(start + 20000))).toBe(100)
    const done: VmScanRun = { ...run, status: 'completed' }
    expect(scanProgress(done, new Date())).toBe(100)
  })
})

/* ---------------- metrics ---------------- */

describe('VM metrics computation', () => {
  const now = new Date('2026-11-03T00:00:00Z')
  const iso = (daysAgo: number) => new Date(now.getTime() - daysAgo * 86400000).toISOString()

  const findings: VmFindingResolved[] = [
    { id: 'a', severity: 'Critical', cvss: 9.8, kev: true, assetId: 'vpn-gateway-01', hostname: 'vpn-gateway-01', tier: 'Tier-0', internetFacing: true, status: 'Open', ageDays: 10, slaDays: 7, firstSeen: iso(10), dormant: false, vpr: 900 },
    { id: 'b', severity: 'High', cvss: 8.8, kev: false, assetId: 'db-core-01', hostname: 'db-core-01', tier: 'Tier-1', internetFacing: false, status: 'Fixed', ageDays: 20, slaDays: 30, firstSeen: iso(20), resolvedAt: iso(5), dormant: false, vpr: 0 },
  ]

  test('counts, SLA breach, MTTR and verification stats', () => {
    const m = computeVmMetrics(findings, VM_ASSETS, [], now)
    expect(m.total).toBe(2)
    expect(m.openCount).toBe(1)
    expect(m.bySeverity.Critical).toBe(1)
    expect(m.bySeverity.High).toBe(0)
    expect(m.kevOpen).toBe(1)
    expect(m.slaBreached).toBe(1)
    expect(m.fixedVerified).toBe(1)
    expect(m.mttrDays).toBe(15) // 20d first seen → 5d resolved
  })

  test('trend: fixed finding was open in the past, closed near the present', () => {
    const m = computeVmMetrics(findings, VM_ASSETS, [], now)
    expect(m.trend).toHaveLength(30)
    expect(m.trend[0].open).toBe(0)      // 29 days ago: neither existed
    expect(m.trend[22].open).toBe(2)     // 7 days ago: both open
    expect(m.trend[29].open).toBe(1)     // today: only the open critical
    expect(m.trend[29].critical).toBe(1)
  })

  test('coverage counts assets scanned within 7 days (external zone seeds)', () => {
    const m = computeVmMetrics(findings, VM_ASSETS, [], now)
    const recent = VM_ASSETS.filter((a) => a.lastScanDaysAgo != null && a.lastScanDaysAgo <= 7).length
    expect(m.coveragePct).toBe(Math.round((recent / VM_ASSETS.length) * 100))
    expect(m.coveragePct).toBeGreaterThan(0)
    expect(m.coveragePct).toBeLessThan(100) // endpoints + infra + core + devops are stale — the lesson
  })

  test('a fresh completed zone scan lifts coverage for its assets', () => {
    const run: VmScanRun = {
      id: 'SCN-COV', zone: 'endpoints', type: 'discovery', status: 'completed',
      targetAssets: VM_ASSETS.filter((a) => a.zone === 'endpoints').map((a) => a.id),
      startedAt: new Date(now.getTime() - 60000).toISOString(), durationMs: 10000,
      completedAt: new Date(now.getTime() - 50000).toISOString(),
      newFindingIds: [], resolvedFindingIds: [],
    }
    const before = computeVmMetrics(findings, VM_ASSETS, [], now).coveragePct
    const after = computeVmMetrics(findings, VM_ASSETS, [run], now).coveragePct
    expect(after).toBeGreaterThan(before)
  })

  test('zonesScanned reflects completed non-verification runs', () => {
    const run: VmScanRun = {
      id: 'SCN-Z', zone: 'devops', type: 'credentialed', status: 'completed',
      targetAssets: [], startedAt: new Date().toISOString(), durationMs: 1000,
      completedAt: new Date().toISOString(), newFindingIds: [], resolvedFindingIds: [],
    }
    expect(computeVmMetrics([], VM_ASSETS, [run], now).zonesScanned).toContain('devops')
  })
})
