// v91 vulnerability-management tests:
//   • catalog refresh — 6 new 2024-25 checks present with correct families
//   • id stability — the 35 pre-existing FND-#### ids map to the same checks
//     (persisted VulnAssignment overrides key on these ids)
//   • new assets in the inventory (branch-fw-02, proxy-01) with sane zone/tier
//   • dormant v91 rows only discover via credentialed scans
//   • CVSS sanity on the new vectors (spec engine, expected severities)
import { describe, test, expect } from 'bun:test'
import {
  buildFindings, VM_CHECKS, VM_ASSETS, parseCvssVector, cvssBaseScore, severityOf,
} from '../src/lib/soc/vuln-mgmt'

const now = new Date('2026-11-17T12:00:00Z')

describe('v91 catalog refresh', () => {
  test('the six new checks are in the catalog with expected metadata', () => {
    const ids = new Set(VM_CHECKS.map((c) => c.id))
    for (const id of ['slaughter-fixadmin', 'panos-authbypass-2025', 'arctic-lan-authbypass', 'glibc-qualys-failopen', 'squid-cache-overflow', 'httpd-rewrite-overflow']) {
      expect(ids.has(id)).toBe(true)
    }
    const slaughter = VM_CHECKS.find((c) => c.id === 'slaughter-fixadmin')!
    expect(slaughter.cve).toBe('CVE-2025-3248')
    expect(slaughter.kev).toBe(true)
    expect(slaughter.exploitMaturity).toBe('Weaponized')
    const arctic = VM_CHECKS.find((c) => c.id === 'arctic-lan-authbypass')!
    expect(arctic.credentialedOnly).toBe(true) // local LPE — invisible to discovery scans
    expect(arctic.vector).toContain('AV:L')    // local attack vector
  })

  test('id stability: pre-existing FND ids still map to the same checks', () => {
    const cats = buildFindings(now)
    // spot-check the anchors: first, a middle, and the old last row
    expect(cats[0].check.id).toBe('fortios-sslvpn-rce')
    expect(cats[16].check.id).toBe('log4shell')
    expect(cats[34].check.id).toBe('unsupported-os')
    // new rows append after FND-0035
    expect(cats[35].check.id).toBe('slaughter-fixadmin')
    expect(cats).toHaveLength(50) // +7 modern CVE/policy checks (wave 7)
  })

  test('new findings carry sensible severity from the CVSS engine', () => {
    const cats = buildFindings(now)
    const byCheck = new Map(cats.map((c) => [c.check.id, c]))
    expect(byCheck.get('slaughter-fixadmin')!.severity).toBe('Critical')
    expect(byCheck.get('squid-cache-overflow')!.severity).toBe('Critical')
    expect(byCheck.get('panos-authbypass-2025')!.severity).toBe('High')
    expect(byCheck.get('glibc-qualys-failopen')!.severity).toBe('High')
  })

  test('new vectors decode and score in the CVSS 3.1 engine', () => {
    const slaughter = cvssBaseScore(parseCvssVector('CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H')!)
    expect(slaughter).toBe(10.0)
    expect(severityOf(slaughter)).toBe('Critical')
    const panos = cvssBaseScore(parseCvssVector('CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N')!)
    expect(panos).toBe(7.5)
    expect(severityOf(panos)).toBe('High')
    const glibc = cvssBaseScore(parseCvssVector('CVSS:3.1/AV:L/AC:H/PR:L/UI:N/S:U/C:H/I:H/A:H')!)
    expect(glibc).toBe(7.0) // local+high-complexity chain — the spec engine's honest read
    expect(severityOf(glibc)).toBe('High')
  })
})

describe('v91 assets', () => {
  test('branch-fw-02 and proxy-01 joined the external perimeter inventory', () => {
    const fw = VM_ASSETS.find((a) => a.id === 'branch-fw-02')
    expect(fw).toBeDefined()
    expect(fw!.zone).toBe('external')
    expect(fw!.internetFacing).toBe(true)
    expect(fw!.osFamily).toBe('appliance')
    const px = VM_ASSETS.find((a) => a.id === 'proxy-01')
    expect(px).toBeDefined()
    expect(px!.zone).toBe('external')
    expect(px!.tags).toContain('proxy')
    expect(VM_ASSETS.length).toBe(29) // +5 modern AI/K8s/IdP/CI/OT assets (wave 7)
  })

  test('the v91 dormant rows exist and stay hidden until a credentialed scan', () => {
    const cats = buildFindings(now)
    const dormant = cats.filter((c) => c.finding.dormant)
    const dormantChecks = new Set(dormant.map((c) => c.check.id))
    // the three new dormant rows are local-only checks
    for (const id of ['arctic-lan-authbypass', 'glibc-qualys-failopen']) {
      expect(dormantChecks.has(id)).toBe(true)
    }
    // all dormant v91 rows are credentialed-only (a discovery scan can never wake them)
    for (const c of dormant) {
      if (['arctic-lan-authbypass', 'glibc-qualys-failopen'].includes(c.check.id)) {
        expect(c.finding.credentialedOnly).toBe(true)
      }
    }
  })

  test('every matrix row resolves to a real check + asset (no dangling refs)', () => {
    const cats = buildFindings(now)
    expect(cats.every((c) => c.check && c.asset)).toBe(true)
    // new checks that appear in the matrix are attached to the new assets
    const slaughter = cats.find((c) => c.check.id === 'slaughter-fixadmin')!
    expect(slaughter.asset.hostname).toBe('branch-fw-02')
    const squid = cats.find((c) => c.check.id === 'squid-cache-overflow')!
    expect(squid.asset.hostname).toBe('proxy-01')
  })
})
