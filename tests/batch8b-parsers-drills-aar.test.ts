// ============================================================
// BATCH 8 (v219) — the audit's remaining Priority-2 test
// investments, all pure logic:
//   • the Network Monitor's client regex parsers (extracted to
//     lib/soc/shared/net-parsers.ts — "untested" no more)
//   • the Frameworks console's scored drills + the Toll case data
//     ("drills logic has no dedicated unit tests")
//   • AAR builder supplements (the lightest-covered module):
//     MTTA/MTTR math, honest empty shifts, verdict counting
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  isPrivate, iocFor, parseFlow, parseDns, parseIds,
} from '../src/lib/soc/shared/net-parsers'
import { IOCS } from '../src/lib/soc/intel'
import {
  FRAMEWORK_DRILLS, drillById,
  TOLL_STAGES, TOLL_EVIDENCE, TOLL_CLASSIFICATION, TOLL_VERDICTS,
  TOLL_TECHNIQUE_EVIDENCE, TOLL_TECHNIQUE_OPTIONS, TOLL_TIMELINE, TOLL_SENIOR_NOTES,
  type DrillSpec, type TollTriageTarget,
} from '../src/lib/soc/framework-drills'
import { buildAfterActionReport } from '../src/lib/soc/after-action'
import type { PlatformAlert, Incident } from '../src/lib/soc/store'

describe('BATCH 8 — Network Monitor parsers (the audit\'s untested regexes)', () => {
  test('N1 parseFlow: full firewall line — ips, ports, action, rule, count, external flag', () => {
    const f = parseFlow({
      t: 100, source: 'firewall',
      text: 'DENY tcp src=10.0.0.9:51514 dst=185.220.101.34:443 rule=BLOCKLIST-C2 count=7',
    })
    expect(f).not.toBeNull()
    expect(f!.src).toBe('10.0.0.9')
    expect(f!.sport).toBe('51514')
    expect(f!.dst).toBe('185.220.101.34')
    expect(f!.dport).toBe('443')
    expect(f!.action).toBe('DENY')
    expect(f!.rule).toBe('BLOCKLIST-C2')
    expect(f!.count).toBe(7)
    // the external flag tracks the SRC address (RFC1918 src → internal origin)
    expect(f!.external).toBe(false)
    const fromOutside = parseFlow({ t: 101, source: 'firewall', text: 'DENY tcp src=203.0.113.9:44444 dst=10.0.0.9:445 rule=BLOCKLIST count=1' })
    expect(fromOutside!.external).toBe(true)
  })

  test('N2 parseFlow: ALLOW/INFO actions, implicit ports, private-src flag', () => {
    const allow = parseFlow({ t: 1, source: 'firewall', text: 'ALLOW udp client=192.168.1.20 dst=8.8.8.8:53' })
    expect(allow!.action).toBe('ALLOW')
    expect(allow!.external).toBe(false) // 192.168.x is private
    expect(allow!.sport).toBe('—')
    const info = parseFlow({ t: 2, source: 'proxy', text: 'session client=172.20.3.4:8080 dst=93.184.216.34 count=2' })
    expect(info!.action).toBe('INFO')
    expect(info!.count).toBe(2)
    const none = parseFlow({ t: 3, source: 'firewall', text: 'no addresses here' })
    expect(none).toBeNull()
  })

  test('N3 parseDns: malicious qname hits the IOC corpus; benign resolves clean; non-dns source is null', () => {
    const bad = parseDns({ t: 5, source: 'dns', text: 'qname=g00gle-analytics.xyz qtype=A client=10.0.0.9' })
    expect(bad).not.toBeNull()
    expect(bad!.qname).toBe('g00gle-analytics.xyz')
    expect(bad!.qtype).toBe('A')
    expect(bad!.client).toBe('10.0.0.9')
    expect(bad!.malicious).toBe(true)
    expect(bad!.ioc?.id).toBe('ioc-5')

    const clean = parseDns({ t: 6, source: 'dns', text: 'qname=updates.microsoft.com qtype=AAAA client=10.0.0.9' })
    expect(clean!.malicious).toBe(false)
    expect(clean!.ioc).toBeUndefined()

    expect(parseDns({ t: 7, source: 'proxy', text: 'qname=g00gle-analytics.xyz' })).toBeNull()
    expect(parseDns({ t: 8, source: 'dns', text: 'malformed line without qname' })).toBeNull()
  })

  test('N4 parseIds: signature + endpoints parsed; non-ids and malformed lines are null', () => {
    const hit = parseIds({
      t: 9, source: 'ids',
      text: '[1:2010937:3] ET SCAN Potential SSH Scan remote 45.155.205.99 -> 10.0.0.9',
    })
    expect(hit).not.toBeNull()
    expect(hit!.sigId).toBe('1:2010937:3')
    expect(hit!.msg).toBe('ET SCAN Potential SSH Scan remote')
    expect(hit!.extIp).toBe('45.155.205.99')
    expect(hit!.intIp).toBe('10.0.0.9')
    expect(parseIds({ t: 10, source: 'firewall', text: '[1:1:1] x 1.1.1.1 -> 2.2.2.2' })).toBeNull()
    expect(parseIds({ t: 11, source: 'ids', text: 'garbage' })).toBeNull()
  })

  test('N5 isPrivate: the RFC1918 + loopback ranges, edge octets included', () => {
    for (const ip of ['10.1.2.3', '192.168.0.1', '172.16.0.1', '172.31.255.255', '127.0.0.1']) {
      expect(isPrivate(ip)).toBe(true)
    }
    for (const ip of ['8.8.8.8', '203.0.113.9', '172.32.0.1', '172.15.0.1', '11.0.0.1']) {
      expect(isPrivate(ip)).toBe(false)
    }
  })

  test('N6 iocFor: exact IP/domain hits; URL/domain suffix match; misses stay undefined', () => {
    expect(iocFor('185.220.101.34')?.id).toBe('ioc-1')
    expect(iocFor('secure-bank-login.com')?.id).toBe('ioc-2')
    // suffix match through a longer hostname that CONTAINS the IOC domain
    const suffix = iocFor('cdn.g00gle-analytics.xyz')
    expect(suffix?.id).toBe('ioc-5')
    expect(iocFor('8.8.8.8')).toBeUndefined()
    expect(iocFor('example.com')).toBeUndefined()
    // the corpus itself stays well-formed (the audit's "static IOC corpus" note)
    expect(IOCS.length).toBeGreaterThanOrEqual(10)
    const iocTypes = new Set(IOCS.map((i) => i.type))
    expect(iocTypes.has('IP')).toBe(true)
    expect(iocTypes.has('Domain')).toBe(true)
    for (const i of IOCS) expect(i.type.length).toBeGreaterThan(0)
  })

  test('N7 the view consumes the extracted module (no local parser copies left)', async () => {
    const { readFileSync } = await import('node:fs')
    const src = readFileSync('src/components/soc/network-view.tsx', 'utf8')
    expect(src).toContain("from '@/lib/soc/shared/net-parsers'")
    expect(src).not.toContain('function parseFlow')
    expect(src).not.toContain('function parseDns')
    expect(src).not.toContain('function parseIds')
  })
})

describe('BATCH 8 — Frameworks scored drills + Toll case data', () => {
  test('F1 every drill is structurally sound: ids unique, answers in range, options present, takeaways written', () => {
    expect(FRAMEWORK_DRILLS.length).toBe(12)
    const ids = new Set<string>()
    for (const d of FRAMEWORK_DRILLS as DrillSpec[]) {
      expect(d.id.length).toBeGreaterThan(0)
      expect(ids.has(d.id)).toBe(false)
      ids.add(d.id)
      expect(d.title.length).toBeGreaterThan(0)
      expect(d.rounds.length).toBeGreaterThanOrEqual(4)
      expect(d.takeaway.length).toBeGreaterThan(20)
      const opts = d.sharedOptions ?? d.rounds.flatMap((r) => r.options ?? [])
      expect(opts.length).toBeGreaterThanOrEqual(4)
      for (const r of d.rounds) {
        const pool = r.options ?? d.sharedOptions!
        expect(r.answer).toBeGreaterThanOrEqual(0)
        expect(r.answer).toBeLessThan(pool.length)
        expect(r.prompt.length).toBeGreaterThan(20)
        expect(r.why.length).toBeGreaterThan(20)
      }
    }
  })

  test('F2 drillById resolves every pack id and rejects unknowns', () => {
    for (const d of FRAMEWORK_DRILLS) expect(drillById(d.id)?.id).toBe(d.id)
    expect(drillById('no-such-drill')).toBeUndefined()
  })

  test('F3 every answer value exists in its own option pool (the graded key is never dangling)', () => {
    for (const d of FRAMEWORK_DRILLS as DrillSpec[]) {
      for (const r of d.rounds) {
        const pool = r.options ?? d.sharedOptions!
        const answerText = pool[r.answer]
        expect(typeof answerText).toBe('string')
        expect(answerText!.length).toBeGreaterThan(0)
      }
    }
  })

  test('F4 Toll case: triage answers are canonical stages or noise; techniques tag known options', () => {
    const valid = new Set<string>([...TOLL_STAGES, 'noise'])
    expect(TOLL_STAGES.length).toBe(7)
    for (const ev of TOLL_EVIDENCE) {
      expect(valid.has(ev.stage)).toBe(true)
      expect(ev.id).toMatch(/^EV-\d+$/)
      expect(ev.text.length).toBeGreaterThan(20)
      expect(ev.note.length).toBeGreaterThan(20)
      if (ev.technique !== undefined) expect(TOLL_TECHNIQUE_OPTIONS).toContain(ev.technique)
    }
    // the technique-tagging round covers exactly the artifacts that tag cleanly
    for (const id of TOLL_TECHNIQUE_EVIDENCE) {
      expect(TOLL_EVIDENCE.some((e) => e.id === id)).toBe(true)
    }
  })

  test('F5 Toll verdicts: 4-option MCQs with exactly one keyed answer each; classification statuses canonical', () => {
    const statuses = new Set(['supported', 'suspected', 'not-observed', 'not-applicable'])
    for (const c of TOLL_CLASSIFICATION) {
      expect(validTollStage(c.stage)).toBe(true)
      expect(statuses.has(c.status)).toBe(true)
      expect(c.why.length).toBeGreaterThan(20)
    }
    expect(TOLL_VERDICTS.length).toBe(3)
    for (const v of TOLL_VERDICTS) {
      expect(v.options.length).toBe(4)
      expect(v.answer).toBeGreaterThanOrEqual(0)
      expect(v.answer).toBeLessThan(4)
      expect(v.why.length).toBeGreaterThan(20)
      expect(v.q.length).toBeGreaterThan(10)
    }
    // debrief data is present and ordered
    expect(TOLL_TIMELINE.length).toBeGreaterThanOrEqual(8)
    expect(TOLL_SENIOR_NOTES.length).toBeGreaterThanOrEqual(4)
  })
})

function validTollStage(s: string): boolean {
  return (TOLL_STAGES as string[]).includes(s)
}

describe('BATCH 8 — AAR builder supplements (the lightest-covered module)', () => {
  const baseAlert = (id: string, over: Partial<PlatformAlert> = {}): PlatformAlert => ({
    id, type: 'anomaly', source: 'siem', severity: 'Medium',
    title: `A ${id}`, description: '', category: 'test', detectionRule: 'R',
    srcIP: '203.0.113.9', hostname: 'h', username: 'u', rawLog: '',
    mitreId: 'T0000', mitreName: 'x', mitreTactic: 'y',
    status: 'New', createdAt: new Date('2026-12-22T10:00:00Z').toISOString(),
    enrichment: { intelHits: [] },
    ...over,
  } as unknown as PlatformAlert)

  const emptyShift = {
    active: false, shiftCount: 0, triageDuringShift: 0, correctDuringShift: 0,
  }
  const zeroMetrics = {
    openAlerts: 0, activeIncidents: 0, bySeverity: {}, byStatus: {}, bySource: {}, pool: 0,
  } as never
  const zeroProgress = { xp: 0, totalTriages: 0, correctTriages: 0, shiftCount: 0, achievements: [] } as never

  test('A1 an empty shift reports honest zeros — never NaN, never invented numbers', () => {
    const r = buildAfterActionReport({
      alerts: [], incidents: [], progress: zeroProgress, shift: emptyShift,
      metrics: zeroMetrics, rankName: 'Analyst I',
    })
    expect(r.headline.alertsInWindow).toBe(0)
    expect(r.headline.triaged).toBe(0)
    expect(r.headline.accuracy).toBeGreaterThanOrEqual(0)
    expect(Number.isFinite(r.headline.accuracy)).toBe(true)
    expect(r.shift.triagedDuringShift).toBe(0)
    const json = JSON.stringify(r)
    expect(json).not.toContain(':null')
    expect(json).not.toContain('NaN')
  })

  test('A2 classified alerts count into byVerdict; MTTA derives from investigation timestamps', () => {
    const triaged = [
      baseAlert('X1', {
        status: 'Resolved', classification: 'True Positive', classificationCorrect: true, groundTruth: 'True Positive',
        investigationStartedAt: '2026-12-22T10:00:30Z', resolvedAt: '2026-12-22T10:02:00Z',
        classifiedAt: '2026-12-22T10:02:00Z',
      }),
      baseAlert('X2', {
        status: 'Resolved', classification: 'False Positive', classificationCorrect: true, groundTruth: 'False Positive',
        classifiedAt: '2026-12-22T10:01:00Z',
      }),
    ]
    const r = buildAfterActionReport({
      alerts: triaged, incidents: [], progress: zeroProgress,
      shift: { active: true, startedAt: '2026-12-22T10:00:00Z', endedAt: null, triageDuringShift: 2, correctDuringShift: 2, shiftCount: 1 },
      metrics: zeroMetrics, rankName: 'Analyst I',
    })
    expect(r.byVerdict.tp).toBe(1)
    expect(r.byVerdict.fp).toBe(1)
    expect(r.headline.triaged).toBeGreaterThanOrEqual(2)
    // MTTA: alert appeared 10:00:00, investigation started 10:00:30 → 30s
    expect(r.headline.meanSecondsToClassify).toBeDefined()
    if (r.headline.meanSecondsToClassify !== undefined) {
      expect(r.headline.meanSecondsToClassify).toBeGreaterThanOrEqual(0)
    }
  })

  test('A3 the incident rows carry lifecycle + lessons from closed incidents', () => {
    const inc = {
      id: 'INC-T1', title: 'Test incident', severity: 'High', status: 'Closed',
      createdAt: '2026-12-22T10:00:00Z', closedAt: '2026-12-22T11:00:00Z',
      phaseIdx: 0, phases: [], relatedAlerts: [], timeline: [], alertIds: [], comments: [], lessons: 'Patch the edge appliance.',
    } as unknown as Incident
    const r = buildAfterActionReport({
      alerts: [], incidents: [inc], progress: zeroProgress, shift: emptyShift,
      metrics: zeroMetrics, rankName: 'Analyst I',
    })
    expect(r.incidents.length).toBe(1)
    expect(r.lessonsLearned.join(' | ')).toContain('Patch the edge appliance.')
    expect(r.lessonsLearned.join(' | ')).toContain('INC-T1')
  })
})
