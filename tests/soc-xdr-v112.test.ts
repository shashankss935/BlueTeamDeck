// v112 tests — enterprise SOC stack data layer: NDR (Zeek sessions +
// verdicts), SOAR (actions/audit/case/SLA), EDR/XDR (process tree,
// correlation, KQL-lite), TIP (registry/import/feed health), UEBA
// (baselines/anomalies/risk), MDR (debrief/efficacy/run tracking).
import { describe, test, expect } from 'bun:test'
import type { WirePacket } from '../src/lib/soc/wire'
import {
  zeekSessions, ndrVerdicts,
  RESPONSE_ACTION_CATALOG, soarAudit, setAuditStatus, caseTasks, slaState,
  processTree, xdrCorrelate, kqlLite,
  tipImport, iocExpired, feedHealth,
  detectAnomalies, entityRisk,
  DEBRIEF_SECTIONS, containmentEfficacy, buildPlaybookRun,
} from '../src/lib/soc/shared/xdr'

const T0 = Date.parse('2026-11-22T09:00:00Z')
let n = 0
function pkt(p: Partial<WirePacket>): WirePacket {
  n += 1
  return {
    t: T0 + n * 1000, no: n, len: 200,
    proto: 'TCP', src: '10.20.0.15', dst: '198.51.100.9',
    sport: 51000, dport: 443, flags: 'FSA', info: 'TCP', hex: 'ab'.repeat(40),
    ioc: false, ...p,
  } as WirePacket
}

describe('v112 NDR — Zeek sessionization', () => {
  test('bidirectional 5-tuples fold into one conn with orig/resp split + tls fields', () => {
    const pkts = [
      pkt({ proto: 'TLS', info: 'Client Hello (SNI=cdn-updates.example)' }),
      pkt({ proto: 'TLS', src: '198.51.100.9', dst: '10.20.0.15', sport: 443, dport: 51000, info: 'Server Hello, Certificate (issuer=Let\'s Encrypt, CN=other.example)' }),
      pkt({ proto: 'TCP', info: 'ACK' }),
    ]
    const s = zeekSessions(pkts)
    expect(s.length).toBe(1)
    const c = s[0]
    expect(c.uid).toMatch(/^C[0-9a-f]{8}$/)
    expect(c.service).toBe('tls')
    expect(c.orig).toBe('10.20.0.15')
    expect(c.origPkts).toBe(2)
    expect(c.respPkts).toBe(1)
    expect(c.sni).toBe('cdn-updates.example')
    expect(c.certCn).toBe('other.example')
    expect(c.certIssuer).toBe("Let's Encrypt")
    expect(c.ja3).toMatch(/^[0-9a-f]{16}$/)
    expect(c.connState).toBe('SF')
  })

  test('dns rows capture qname/qtype; http rows capture method/uri/host', () => {
    const s = zeekSessions([
      pkt({ proto: 'DNS', dport: 53, sport: 53001, dst: '198.51.100.2', info: 'Standard query TXT 8f2a1c9d.evil-cdn.example' }),
      pkt({ proto: 'HTTP', dport: 80, info: 'POST /upload.php → files-portal.example' }),
    ])
    const dns = s.find((x) => x.service === 'dns')!
    expect(dns.dnsQuery).toBe('8f2a1c9d.evil-cdn.example')
    expect(dns.dnsQtype).toBe('TXT')
    const http = s.find((x) => x.service === 'http')!
    expect(http.httpMethod).toBe('POST')
    expect(http.httpUri).toBe('/upload.php')
    expect(http.httpHost).toBe('files-portal.example')
  })
})

describe('v112 NDR — verdict engine', () => {
  test('beacon: regular check-ins flagged with jitter-based severity', () => {
    const pkts = Array.from({ length: 5 }, (_, i) => pkt({ t: T0 + i * 60_000, proto: 'TLS', info: 'Client Hello (SNI=beacon.example)' }))
    const v = ndrVerdicts(zeekSessions(pkts))
    const beacon = v.find((x) => x.kind === 'beacon')
    expect(beacon).toBeTruthy()
    expect(beacon!.severity).toBe('high') // zero jitter
    expect(beacon!.rationale).toMatch(/5 check-ins/)
    expect(beacon!.orig).toBe('10.20.0.15') // v113: originator for the frame pivot
  })

  test('dns-tunnel + exfil + lateral + cleartext creds detected with evidence', () => {
    const sessions = zeekSessions([
      pkt({ proto: 'DNS', dport: 53, info: `Standard query TXT ${'x4f9a2c'.repeat(9)}.tunnel.example` }),
      pkt({ proto: 'HTTP', dport: 80, len: 45_000, info: 'POST /upload → 203.0.113.50' }),
      pkt({ proto: 'TCP', dport: 445, src: '10.20.0.15', dst: '10.20.5.30', info: 'SMB' }),
    ])
    const kinds = ndrVerdicts(sessions).map((v) => v.kind)
    expect(kinds).toContain('dns-tunnel')
    expect(kinds).toContain('lateral')
    expect(kinds).toContain('cleartext-creds')
    // exfil: upload-dominant outbound HTTP (45KB out, 0.2KB in)
    expect(kinds).toContain('exfil')
  })

  test('benign internal TLS web traffic produces no verdicts', () => {
    const pkts = Array.from({ length: 3 }, () => pkt({ proto: 'TLS', info: 'Client Hello (SNI=portal.corp.example)' }))
    expect(ndrVerdicts(zeekSessions(pkts))).toHaveLength(0)
  })
})

describe('v112 SOAR — catalog, audit, case, SLA', () => {
  test('catalog: approval-gated actions produce awaiting-approval audit entries', () => {
    expect(RESPONSE_ACTION_CATALOG.length).toBeGreaterThanOrEqual(8)
    const disable = RESPONSE_ACTION_CATALOG.find((a) => a.id === 'disable-account')!
    expect(disable.approvalRequired).toBeTrue()
    expect(disable.blastRadius).toBe('wide')
    const audit = soarAudit(disable, 'j.doe@corp.example', 'analyst.k', '2026-11-22T09:00:00Z')
    expect(audit.status).toBe('awaiting-approval')
    expect(audit.id).toMatch(/^SA-[0-9A-F]{8}$/)
    const iso = RESPONSE_ACTION_CATALOG.find((a) => a.id === 'isolate-host')!
    const a2 = soarAudit(iso, 'WS-4411', 'analyst.k', '2026-11-22T09:00:00Z')
    expect(a2.status).toBe('executed')
    expect(a2.rollback).toMatch(/Reversible/)
    // v113: approval workflow transitions — approve → executed, deny → denied
    const ledger = [audit, a2]
    const approved = setAuditStatus(ledger, audit.id, 'executed')
    expect(approved.find((e) => e.id === audit.id)?.status).toBe('executed')
    expect(approved.find((e) => e.id === a2.id)?.status).toBe('executed') // untouched
    const denied = setAuditStatus(ledger, audit.id, 'denied')
    expect(denied.find((e) => e.id === audit.id)?.status).toBe('denied')
    expect(denied).toHaveLength(2) // deny is recorded, never dropped
  })

  test('case tasks scale SLA by severity; SLA clock breaches when elapsed', () => {
    const p1 = caseTasks('P1')
    const p3 = caseTasks('P3')
    expect(p1.map((t) => t.phase)).toEqual(['triage', 'contain', 'eradicate', 'report'])
    expect(p3[0].slaMin).toBe(p1[0].slaMin * 16)
    const s = slaState('2026-11-22T09:00:00Z', 10, Date.parse('2026-11-22T09:20:00Z'))
    expect(s.breached).toBeTrue()
    expect(s.remainingMin).toBe(-10)
  })
})

describe('v112 EDR/XDR — process tree, correlation, KQL-lite', () => {
  test('suspicious descendants roll the flag up the whole subtree', () => {
    const evs = [
      { pid: 100, ppid: 4, user: 'SYSTEM', host: 'WS-4411', cmdline: 'C:\\Windows\\explorer.exe', t: '2026-11-22T09:00:00Z' },
      { pid: 220, ppid: 100, user: 'k.cohen', host: 'WS-4411', cmdline: 'powershell.exe -nop -w hidden', t: '2026-11-22T09:02:00Z' },
      { pid: 331, ppid: 220, user: 'k.cohen', host: 'WS-4411', cmdline: 'mimikatz.exe', t: '2026-11-22T09:03:00Z' },
    ]
    const tree = processTree(evs)
    expect(tree.length).toBe(1)
    const root = tree[0]
    expect(root.depth).toBe(0)
    expect(root.suspiciousSubtree).toBeTrue() // rolled up from descendants
    expect(root.children[0].children[0].depth).toBe(2)
    expect(root.children[0].suspiciousSubtree).toBeTrue()
  })

  test('xdrCorrelate merges domain sightings into one sorted timeline', () => {
    const r = xdrCorrelate('k.cohen', {
      endpoint: [{ t: '2026-11-22T09:01:00Z', domain: 'endpoint', detail: 'logon k.cohen on WS-4411' }],
      identity: [{ t: '2026-11-22T08:58:00Z', domain: 'identity', detail: 'k.cohen MFA push approved' }],
      network: [{ t: '2026-11-22T09:04:00Z', domain: 'network', detail: 'k.cohen workstation beacon' }],
    })
    expect(r.coverage).toEqual(['endpoint', 'identity', 'network'])
    expect(r.timeline.map((x) => x.domain)).toEqual(['identity', 'endpoint', 'network'])
  })

  test('kql-lite filters user:/host:/process: terms ANDed', () => {
    const rows = [
      { user: 'k.cohen', host: 'WS-4411', process: 'powershell.exe' },
      { user: 'j.doe', host: 'WS-4411', process: 'excel.exe' },
      { user: 'k.cohen', host: 'SRV-09', process: 'cmd.exe' },
    ]
    expect(kqlLite(rows, 'user:k.cohen host:WS-4411')).toHaveLength(1)
    expect(kqlLite(rows, 'process:exe').length).toBe(3)
  })
})

describe('v112 TIP — registry, import, feed health', () => {
  test('bulk import classifies, tags, dedupes and skips non-indicators', () => {
    const recs = tipImport([
      '# threat feed dump 2026-11-22',
      '203.0.113.77 #c2,梯度 tlp:red conf:90 campaign:Gradient-Dropper',
      '203.0.113.77',
      'evil-cdn.example',
      'https://evil-cdn.example/payload.bin',
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      'not-an-indicator!!',
    ].join('\n'), 'feed-13')
    expect(recs.length).toBe(4)
    const ip = recs.find((r) => r.value === '203.0.113.77')!
    expect(ip.type).toBe('ipv4')
    expect(ip.tlp).toBe('red')
    expect(ip.confidence).toBe(90)
    expect(ip.campaign).toBe('Gradient-Dropper')
    expect(ip.sightings).toBe(2)
    expect(ip.tags).toContain('c2')
    const h = recs.find((r) => r.type === 'sha256')!
    expect(h.value).toMatch(/^e3b0c442/)
  })

  test('expiry check + feed health statuses by freshness', () => {
    const now = Date.now()
    expect(iocExpired({ type: 'ipv4', value: '203.0.113.1', confidence: 50, tlp: 'amber', tags: [], sightings: 1, firstSeen: '', lastSeen: '', expiresAt: new Date(now - 3600e3).toISOString() })).toBeTrue()
    const health = feedHealth([
      { feed: 'OTX', lastSync: new Date(now - 2 * 3600e3).toISOString(), iocs: 900 },
      { feed: 'CINS', lastSync: new Date(now - 100 * 3600e3).toISOString(), iocs: 40 },
    ])
    expect(health[0].status).toBe('ok')
    expect(health[0].freshnessHours).toBe(2)
    expect(health[1].status).toBe('stale')
  })
})

describe('v112 UEBA — anomalies + entity risk', () => {
  const profile = {
    user: 'k.cohen', peerGroup: 'finance-team',
    activeHours: Array.from({ length: 24 }, (_, h) => (h >= 8 && h <= 18 ? 5 : 0)),
    typicalSources: ['vpn.corp.example', '10.20.0.'],
    avgSessionMin: 240, filesPerDay: 20, countries: ['DE'],
  }

  test('off-hours + impossible travel + mass access each score with evidence', () => {
    const a = detectAnomalies(profile, [
      { kind: 'logon', hour: 3, t: '2026-11-22T03:00:00Z' },
      { kind: 'logon', country: 'BR', t: '2026-11-22T03:05:00Z' },
      { kind: 'file-access', files: 120, t: '2026-11-22T03:10:00Z' },
    ])
    const kinds = a.map((x) => x.kind)
    expect(kinds).toContain('off-hours')
    expect(kinds).toContain('impossible-travel')
    expect(kinds).toContain('mass-file-access')
    expect(kinds).toContain('data-staging')
    const off = a.find((x) => x.kind === 'off-hours')!
    expect(off.evidence).toMatch(/03:00/)
    expect(off.deviationSigma).toBe(4)
  })

  test('entity risk: worst carries, corroboration adds, calm when empty', () => {
    const a = detectAnomalies(profile, [{ kind: 'logon', hour: 3, t: '' }, { kind: 'logon', country: 'BR', t: '' }, { kind: 'file-access', files: 200, t: '' }])
    const r = entityRisk(a)
    expect(r.score).toBeGreaterThanOrEqual(88) // impossible-travel 88 + 6 corroboration, capped
    expect(r.band).toBe('alert')
    expect(r.driver).toMatch(/impossible-travel/)
    expect(entityRisk([]).band).toBe('calm')
  })
})

describe('v112 MDR — debrief, efficacy, run tracking', () => {
  test('debrief has the 7 standard sections with prompts', () => {
    expect(DEBRIEF_SECTIONS.map((s) => s.id)).toEqual(['timeline', 'root-cause', 'scope', 'containment', 'detection-gap', 'lessons', 'actions'])
    expect(DEBRIEF_SECTIONS.filter((s) => s.required).length).toBe(6)
  })

  test('containment efficacy computes deltas with good/bad flags', () => {
    const rows = containmentEfficacy({ alertsPerDayBefore: 200, alertsPerDayAfter: 150, dwellHoursBefore: 48, dwellHoursAfter: 12, hostsIsolated: 3, credsRotated: 7 })
    expect(rows[0].delta).toBe('-25%')
    expect(rows[0].good).toBeTrue()
    expect(rows[1].delta).toBe('−36h')
  })

  test('run tracking: elapsed time drives step status and progress', () => {
    const run = buildPlaybookRun('phishing', [
      { label: 'Validate alert', owner: 'L1', slaMin: 10 },
      { label: 'Block sender', owner: 'L1', slaMin: 10, auto: true },
      { label: 'Approve disable', owner: 'L2', slaMin: 30, approval: true },
    ], '2026-11-22T09:00:00Z', Date.parse('2026-11-22T09:15:00Z'))
    expect(run.id).toMatch(/^RUN-[0-9A-F]{6}$/)
    expect(run.steps[0].status).toBe('blocked') // 15min elapsed > step-0 window (10min)
    expect(run.steps[1].status).toBe('in-progress') // window opened at 10min
    expect(run.steps[2].status).toBe('queued') // window opens at 20min
    expect(run.overdue).toBe(1)
    expect(run.progressPct).toBeGreaterThanOrEqual(0)
  })
})
