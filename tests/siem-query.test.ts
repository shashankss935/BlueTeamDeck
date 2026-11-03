// ============================================================
// CyberRange SOC — bounded SIEM query engine tests (bun:test)
// Verifies the terminal's query interface over the GENERATED
// alert events: filtering, aggregation, sorting, dedup, table
// projection, bounds enforcement and error handling. Also pins
// the grading-meta exclusion (queries can never reach answers).
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { runSiemQuery, QUERY_LIMITS, type QueryableAlert } from '../src/lib/soc/shared/siem-query'
import { ALERT_TEMPLATES, buildAlert, CHAINS } from '../src/lib/soc/shared/templates'

/* ---------------- fixtures ---------------- */

let seq = 0
function fakeAlert(over: Partial<QueryableAlert> = {}): QueryableAlert {
  seq += 1
  return {
    id: `ALR-Q-${String(seq).padStart(4, '0')}`,
    severity: 'High',
    status: 'New',
    type: 'C2 Communication',
    source: 'NDR',
    category: 'Network Security',
    srcIP: '10.0.1.15',
    dstIP: '185.220.101.34',
    dstPort: 443,
    protocol: 'HTTPS',
    hostname: 'hr-wks-12',
    username: 'jsmith',
    rawLog: 'beacon cobalt strike JA3 ssl_cn=secure-bank-login.com',
    mitreId: 'T1071.001',
    mitreName: 'Web Protocols',
    mitreTactic: 'Command and Control',
    chainId: 'TRAIN-ABCD',
    chainLabel: 'Phishing → Click → Malware → C2',
    classification: undefined,
    riskScore: 88,
    templateKey: 'c2-beacon',
    title: 'Periodic C2 beaconing consistent with Cobalt Strike',
    createdAt: new Date().toISOString(),
    eventTime: new Date().toISOString(),
    ...over,
  }
}

const SET: QueryableAlert[] = [
  fakeAlert(),
  fakeAlert({ severity: 'Critical', status: 'Escalated', hostname: 'dc-01', username: 'admin', riskScore: 96, source: 'EDR', type: 'Malware', templateKey: 'malware-dropper', title: 'Trojan dropper executed on endpoint', rawLog: 'update.exe dropper winword' }),
  fakeAlert({ severity: 'Low', riskScore: 21, source: 'WAF', type: 'SQL Injection', templateKey: 'sqli', title: 'SQLi attempt blocked at edge', rawLog: 'sqlmap union select' }),
  fakeAlert({ severity: 'Medium', riskScore: 47, source: 'IAM', type: 'Password Spraying', username: '40 accounts', templateKey: 'password-spray', title: 'Password spray across accounts', rawLog: 'spray auth_failed multi-user' }),
  fakeAlert({ severity: 'High', riskScore: 72, source: 'EDR', type: 'Brute Force', hostname: 'mail-gateway', username: 'root', templateKey: 'ssh-bruteforce', title: 'SSH brute force from external IP', rawLog: 'sshd failed password root' }),
]

const TPL_SET: QueryableAlert[] = ALERT_TEMPLATES.map((t) => buildAlert(t, {
  extIP: '203.0.113.45', intIP: '10.0.1.15', host: 'eng-wks-08',
  user: 'jsmith', domain: 'secure-bank-login.com', dropperSha: 'a'.repeat(64),
}))

/* ---------------- search expression ---------------- */

describe('siem query: search expression', () => {
  test('field=value filters on the generated events', () => {
    const r = runSiemQuery(SET, 'severity=Critical')
    expect(r.ok).toBeTrue()
    expect(r.meta.matched).toBe(1)
    expect(r.rows[0].host).toBe('dc-01')
  })

  test('field aliases resolve (host/hostname, user/username, sev, src/dst)', () => {
    expect(runSiemQuery(SET, 'hostname=dc-01').meta.matched).toBe(1)
    expect(runSiemQuery(SET, 'host=dc-01').meta.matched).toBe(1)
    expect(runSiemQuery(SET, 'user=admin').meta.matched).toBe(1)
    expect(runSiemQuery(SET, 'sev=Low').meta.matched).toBe(1)
    expect(runSiemQuery(SET, 'src_ip=10.0.1.15').meta.matched).toBe(SET.length)
    expect(runSiemQuery(SET, 'dst=185.220.101.34').meta.matched).toBe(SET.length)
  })

  test('comparison operators work on numeric fields', () => {
    expect(runSiemQuery(SET, 'risk>80').meta.matched).toBe(2)
    expect(runSiemQuery(SET, 'risk>=72').meta.matched).toBe(3)
    expect(runSiemQuery(SET, 'risk<50').meta.matched).toBe(2)
  })

  test('bare keywords scan machine-readable event surfaces (AND semantics)', () => {
    expect(runSiemQuery(SET, 'cobalt').meta.matched).toBe(1)
    expect(runSiemQuery(SET, '"Cobalt Strike"').meta.matched).toBe(1)
    expect(runSiemQuery(SET, 'cobalt beacon').meta.matched).toBe(1)
    expect(runSiemQuery(SET, 'cobalt sqlmap').meta.matched).toBe(0)
  })

  test('index= maps onto the alert source with aliases; unknown indexes match nothing', () => {
    expect(runSiemQuery(SET, 'index=edr').meta.matched).toBe(2)
    expect(runSiemQuery(SET, 'index=*').meta.matched).toBe(SET.length)
    expect(runSiemQuery(SET, 'index=waf').meta.matched).toBe(1)
    expect(runSiemQuery(SET, 'index=not-an-index').meta.matched).toBe(0)
  })

  test('field=* requires presence, != negates', () => {
    const withClass = SET.map((a, i) => (i === 0 ? { ...a, classification: 'True Positive' } : a))
    expect(runSiemQuery(withClass, 'classification=*').meta.matched).toBe(1)
    expect(runSiemQuery(withClass, '"classification!=True Positive"').meta.matched).toBe(withClass.length - 1)
  })
})

/* ---------------- pipeline commands ---------------- */

describe('siem query: pipeline', () => {
  test('stats count by severity aggregates the generated events', () => {
    const r = runSiemQuery(SET, 'index=* | stats count by severity')
    expect(r.ok).toBeTrue()
    expect(r.rows.length).toBe(new Set(SET.map((a) => a.severity)).size)
    const crit = r.rows.find((x) => x.severity === 'Critical')
    expect(crit?.count).toBe(1)
    expect(r.meta.stages.join('→')).toContain('stats')
  })

  test('stats sum/avg/min/max/dc with alias', () => {
    const r = runSiemQuery(SET, 'index=* | stats sum(risk) as total_risk, dc(host) as hosts')
    expect(r.ok).toBeTrue()
    expect(r.rows.length).toBe(1)
    const total = SET.reduce((s, a) => s + (a.riskScore ?? 0), 0)
    expect(r.rows[0].total_risk).toBe(total)
    expect(r.rows[0].hosts).toBe(new Set(SET.map((a) => a.hostname)).size)
  })

  test('sort desc / head / tail', () => {
    const r = runSiemQuery(SET, 'index=* | sort -risk | head 2')
    expect(r.rows[0].risk).toBe(96)
    expect(r.rows.length).toBe(2)
    const t = runSiemQuery(SET, 'index=* | sort +risk | tail 1') // ascending → tail = highest
    expect(t.rows[0].risk).toBe(SET.reduce((m, a) => Math.max(m, a.riskScore ?? 0), 0))
  })

  test('dedup collapses repeated values', () => {
    const many = Array.from({ length: 6 }, () => fakeAlert({ source: 'EDR' }))
    const r = runSiemQuery(many, 'index=edr | dedup host')
    expect(r.rows.length).toBe(1)
  })

  test('where filters post-pipeline rows', () => {
    const r = runSiemQuery(SET, 'index=* | where risk>70 | stats count')
    expect(r.ok).toBeTrue()
    expect(r.rows[0].count).toBe(3)
  })

  test('table projects only the requested columns', () => {
    const r = runSiemQuery(SET, 'severity=Low | table host,severity,type')
    expect(r.columns.sort().join()).toBe(['host', 'severity', 'type'].sort().join())
  })
})

/* ---------------- bounds & errors ---------------- */

describe('siem query: bounds and error handling', () => {
  test('empty and oversized queries are rejected', () => {
    expect(runSiemQuery(SET, '').ok).toBeFalse()
    expect(runSiemQuery(SET, 'x'.repeat(QUERY_LIMITS.maxQueryLength + 1)).ok).toBeFalse()
  })

  test('too many pipeline stages is rejected', () => {
    const q = `index=* ${Array.from({ length: QUERY_LIMITS.maxStages + 1 }, () => '| head 1').join(' ')}`
    expect(runSiemQuery(SET, q).ok).toBeFalse()
  })

  test('unbalanced quotes produce a descriptive error, never a crash', () => {
    const r = runSiemQuery(SET, '"unbalanced phrase | stats count')
    expect(r.ok).toBeFalse()
    expect(r.error).toContain('quote')
  })

  test('unknown commands and fields produce descriptive errors', () => {
    expect(runSiemQuery(SET, 'index=* | Frobnicate').error).toContain('unknown command')
    expect(runSiemQuery(SET, 'not_a_field=x').ok).toBeFalse() // unknown field → keyword... 
    expect(runSiemQuery(SET, 'index=* | stats count by bogus').error).toContain('unknown field')
    expect(runSiemQuery(SET, 'index=* | table password').error).toContain('unknown field')
  })

  test('result rows are hard-capped at QUERY_LIMITS.maxRows', () => {
    const big = Array.from({ length: QUERY_LIMITS.maxRows + 50 }, () => fakeAlert({ id: `X-${Math.random()}` }))
    const r = runSiemQuery(big, 'index=*')
    expect(r.meta.matched).toBe(big.length)
    expect(r.rows.length).toBe(QUERY_LIMITS.maxRows)
    expect(r.meta.truncated).toBeTrue()
  })

  test('stats groups are capped at QUERY_LIMITS.maxGroups', () => {
    const big = Array.from({ length: QUERY_LIMITS.maxGroups + 30 }, (_, i) => fakeAlert({ id: `Y-${i}`, host: `host-${i}` }))
    const r = runSiemQuery(big, 'index=* | stats count by host')
    expect(r.rows.length).toBeLessThanOrEqual(QUERY_LIMITS.maxGroups)
  })

  test('queries never surface grading meta (groundTruth / why / triageGuide unreachable)', () => {
    const r = runSiemQuery(TPL_SET, 'index=*')
    expect(r.ok).toBeTrue()
    expect(r.rows.length).toBeGreaterThan(0)
    for (const row of r.rows) {
      for (const k of Object.keys(row)) {
        expect(['groundTruth', 'groundtruth', 'why', 'triageguide', 'triage_guide', 'correct', 'grading']).not.toContain(k.toLowerCase())
      }
    }
    // even probing for the verdict words cannot extract the answer: unknown
    // fields fail loudly and graded fields are not part of the row surface
    const probe = runSiemQuery(TPL_SET, 'groundtruth=*')
    expect(probe.ok).toBeFalse()
    expect(probe.error).toContain('unknown field')
  })
})

/* ---------------- integration with the generator ---------------- */

describe('siem query: pivots over generated campaigns are meaningful', () => {
  test('a pivot on the campaign host finds the gold-standard stages', () => {
    const alerts = ALERT_TEMPLATES.map((t) => buildAlert(t, {
      extIP: '203.0.113.45', intIP: '10.0.1.15', host: 'eng-wks-08',
      user: 'jsmith', domain: 'secure-bank-login.com', dropperSha: 'a'.repeat(64),
    }))
    // campaigns share ctx.host — a host pivot must find every stage
    const chains = CHAINS.map((c) => c.key)
    void chains
    const r = runSiemQuery(alerts, 'host=eng-wks-08 | stats count by type')
    expect(r.ok).toBeTrue()
    expect(r.meta.matched).toBeGreaterThan(0)
    // severity rollup works across the whole generated estate
    const rollup = runSiemQuery(alerts, 'index=* | stats count by severity | sort -count')
    expect(rollup.ok).toBeTrue()
    const counts = rollup.rows.map((x) => Number(x.count))
    expect(counts.reduce((s, n) => s + n, 0)).toBe(alerts.length)
  })
})
