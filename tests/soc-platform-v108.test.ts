// v108 tests — the SIEM alert record + Entra user panel + auto-teach
// helpers: the "standard platform behavior" contract:
//   · Splunk-style rawLog parsing and structured field extraction
//   · entity pivoting: account → user drawer, host → endpoint, ip/domain
//     → network, mailbox → email, cloud → cloud (Defender XDR routing)
//   · alertEntities: alert's own user/host appended when the template
//     has no explicit entity list
//   · Entra-style derivations: location stats, user/sign-in risk bands,
//     display identity initials/UPN
//   · auto-teach pacing: bounded, scales with reading load
import { describe, test, expect } from 'bun:test'
import { parseRawLogFields, structuredFields, alertEntities, entityPivotTarget } from '../src/components/soc/training/siem-alert-record'
import { locationStats, userRiskLevel, signInRiskLevel, entraIdentity } from '../src/components/soc/training/entra-user-panel'
import { pbStepDuration, PLAYBOOKS } from '../src/lib/soc/training/playbooks'
import type { AlertEntity, AuthEntry, EngineAlert, IdentityMeta } from '../src/lib/soc/shared/ids'

const baseAlert: EngineAlert = {
  id: 'ALT-1', type: 'Phishing', source: 'Email Gateway', severity: 'High',
  title: 'Suspicious attachment', description: 'test',
  srcIP: '8.8.8.8', dstIP: '10.0.0.5', srcPort: 443, dstPort: 443, protocol: 'tcp',
  hostname: 'WS-01', username: 'a.silva', rawLog: 'ts=2026-11-22 from="evil@x.com" subject="hi" attachment="a.docm" sha256=deadbeef',
  mitreId: 'T1566.001', mitreName: 'Phishing', mitreTactic: 'Initial Access',
  groundTruth: { verdict: 'TP', confidence: 'high', explanation: '', rationale: '' } as EngineAlert['groundTruth'],
  triageGuide: '', why: '', actions: ['Isolate host'],
  enrichment: {} as EngineAlert['enrichment'],
  createdAt: '2026-11-22T10:00:00Z',
}

describe('v108 SIEM alert record helpers', () => {
  test('parseRawLogFields: quoted and bare tokens, dedup keys, cap', () => {
    const f = parseRawLogFields('a="quoted value" b=bare c=1 a="dup"')
    expect(f.map((x) => x.key)).toEqual(['a', 'b', 'c'])
    expect(f[0].value).toBe('quoted value')
    expect(f[1].value).toBe('bare')
    const many = parseRawLogFields(Array.from({ length: 30 }, (_, i) => `k${i}=v${i}`).join(' '), 18)
    expect(many.length).toBe(18)
  })

  test('structuredFields: always src/dst/host/user, ports+protocol when present, no junk', () => {
    const f = structuredFields(baseAlert)
    const keys = f.map((x) => x.key)
    expect(keys).toContain('src_ip'); expect(keys).toContain('dst_port'); expect(keys).toContain('protocol')
    expect(f.find((x) => x.key === 'user')?.value).toBe('a.silva')
    const bare = structuredFields({ ...baseAlert, srcPort: null, dstPort: null, protocol: '' })
    expect(bare.map((x) => x.key)).not.toContain('dst_port')
    expect(bare.map((x) => x.key)).not.toContain('protocol')
  })

  test('alertEntities: appends subject account + source host when missing, no dupes', () => {
    const e = alertEntities(baseAlert)
    expect(e.some((x) => x.type === 'account' && x.value === 'a.silva')).toBeTrue()
    expect(e.some((x) => x.type === 'host' && x.value === 'WS-01')).toBeTrue()
    const withEntities = alertEntities({
      ...baseAlert,
      entities: [
        { type: 'account', value: 'a.silva', role: 'primary' },
        { type: 'host', value: 'WS-01' },
        { type: 'domain', value: 'x.com' },
      ],
    })
    expect(withEntities.filter((x) => x.type === 'account').length).toBe(1)
    expect(withEntities.filter((x) => x.type === 'host').length).toBe(1)
    expect(withEntities.length).toBe(3)
  })

  test('entityPivotTarget: XDR-standard routing with tab fallbacks', () => {
    expect(entityPivotTarget({ type: 'account', value: 'u' })).toEqual({ kind: 'user' })
    expect(entityPivotTarget({ type: 'host', value: 'h' }, { endpoint: {} } as never)).toEqual({ kind: 'tab', tab: 'endpoint' })
    expect(entityPivotTarget({ type: 'host', value: 'h' }, undefined)).toEqual({ kind: 'tab', tab: 'overview' })
    expect(entityPivotTarget({ type: 'ip', value: '1.2.3.4' }, { network: {} } as never)).toEqual({ kind: 'tab', tab: 'network' })
    expect(entityPivotTarget({ type: 'ip', value: '1.2.3.4' }, undefined)).toEqual({ kind: 'tab', tab: 'logs' })
    expect(entityPivotTarget({ type: 'domain', value: 'd.com' }, undefined)).toEqual({ kind: 'tab', tab: 'logs' })
    expect(entityPivotTarget({ type: 'mailbox', value: 'm@x' }, { email: {} } as never)).toEqual({ kind: 'tab', tab: 'email' })
    expect(entityPivotTarget({ type: 'cloud-account', value: 'ci' }, { cloud: {} } as never)).toEqual({ kind: 'tab', tab: 'cloud' })
    expect(entityPivotTarget({ type: 'file', value: 'f' })).toEqual({ kind: 'tab', tab: 'logs' })
    expect(entityPivotTarget({ type: 'process', value: 'p' })).toEqual({ kind: 'tab', tab: 'logs' })
  })
})

describe('v108 Entra panel derivations', () => {
  const history: AuthEntry[] = [
    { ts: '2026-11-20T09:00:00Z', user: 'a.silva', result: 'success', method: 'SSL VPN', src: '10.1.1.4', geo: 'São Paulo BR' },
    { ts: '2026-11-20T09:30:00Z', user: 'a.silva', result: 'success', method: 'SSL VPN', src: '10.1.1.4', geo: 'São Paulo BR' },
    { ts: '2026-11-21T08:00:00Z', user: 'a.silva', result: 'failure', method: 'SSL VPN', src: '45.9.x.x', geo: 'Amsterdam NL', note: 'MFA denied' },
    { ts: '2026-11-22T08:53:00Z', user: 'a.silva', result: 'success', method: 'SSL VPN', src: '185.9.x.x', geo: 'Amsterdam NL' },
  ]

  test('locationStats: distinct geos ordered by count, failures counted, first/last tracked', () => {
    const locs = locationStats(history)
    // both geos have count 2 → tie broken alphabetically (stable order)
    expect(locs.map((l) => l.geo)).toEqual(['Amsterdam NL', 'São Paulo BR'])
    expect(locs[0].count).toBe(2)
    expect(locs[0].failures).toBe(1)
    expect(locs[0].first).toBe('2026-11-21T08:00:00Z')
    expect(locs[0].last).toBe('2026-11-22T08:53:00Z')
    expect(locs[1].count).toBe(2)
    expect(locs[1].failures).toBe(0)
    // clear majority orders by count
    const majority: AuthEntry[] = [...history, { ...history[0] }]
    expect(locationStats(majority)[0].geo).toBe('São Paulo BR')
    expect(locationStats([])).toEqual([])
  })

  test('risk bands: user risk from signals, sign-in risk from failure ratio', () => {
    const id = (n: number) => ({ riskSignals: Array.from({ length: n }, (_, i) => `sig${i}`) }) as IdentityMeta
    expect(userRiskLevel(id(0))).toBe('Low')
    expect(userRiskLevel(id(2))).toBe('Medium')
    expect(userRiskLevel(id(5))).toBe('High')
    expect(signInRiskLevel(history)).toBe('Medium') // 1/4 = 0.25
    expect(signInRiskLevel([])).toBe('Low')
    const allFail: AuthEntry[] = Array.from({ length: 4 }, () => history[2])
    expect(signInRiskLevel(allFail)).toBe('High')
  })

  test('entraIdentity: HR name wins, initials derived, UPN normalized', () => {
    const e1 = entraIdentity('a.silva', { type: 'account', value: 'ana.silva' }, { employee: 'Ana Silva', title: 'Sales', department: 'Sales', manager: 'M', site: 'HQ', hireDate: '2020-01-01', status: 'active — on site', flags: [] })
    expect(e1.display).toBe('Ana Silva')
    expect(e1.initials).toBe('AS')
    expect(e1.upn).toBe('a.silva@corp.example')
    const e2 = entraIdentity('j.chen')
    expect(e2.display).toBe('j.chen')
    expect(e2.initials).toBe('JC')
    const e3 = entraIdentity('svc_backup')
    expect(e3.initials).toBe('SB')
  })
})

describe('v108 auto-teach pacing', () => {
  test('bounded, scales with reading load, half-second quantized', () => {
    const tiny = { id: 'x', name: 'n', question: 'q', detail: 'd', actions: ['a'], teach: 't', pitfalls: ['p'] }
    expect(pbStepDuration(tiny)).toBe(9000) // base + 1 action + 1 pitfall, rounded to 500
    const degenerate = { id: 'x', name: 'n', question: 'q', detail: '', actions: [], teach: '', pitfalls: [] }
    expect(pbStepDuration(degenerate)).toBe(7000) // true floor
    const huge = { id: 'x', name: 'n', question: 'q', detail: 'd'.repeat(3000), actions: ['a', 'b', 'c', 'd'], teach: 't'.repeat(3000), pitfalls: ['p', 'p2'] }
    expect(pbStepDuration(huge)).toBe(16000) // cap
    const mid = { id: 'x', name: 'n', question: 'q', detail: 'd'.repeat(200), actions: ['a', 'b', 'c'], teach: 't'.repeat(200), pitfalls: ['p'] }
    const dMid = pbStepDuration(mid)
    expect(dMid).toBeGreaterThan(9000)
    expect(dMid).toBeLessThanOrEqual(16000)
    expect(dMid % 500).toBe(0) // rounded to half-seconds for the pace bar
  })

  test('every authored step gets a sane duration', () => {
    for (const pb of PLAYBOOKS) {
      for (const lvl of ['L1', 'L2', 'L3'] as const) {
        for (const s of pb.levels[lvl].steps) {
          const d = pbStepDuration(s)
          expect(d).toBeGreaterThanOrEqual(7000)
          expect(d).toBeLessThanOrEqual(16000)
        }
      }
    }
  })
})
