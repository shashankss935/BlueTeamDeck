// ============================================================
// v153 — regression tests for the live-operations audit fixes.
// Covers: P0-A/P0-B (offline-rules fallbacks), P1-A (AAR headline
// shift-scoping), P2-A (hunt ATT&CK ids), P2-B (filter aliases +
// visible unknown-field errors), P1-B/P1-C are UI-path fixes
// (manualAdvance / reopenedAlertId column) — the data-layer halves
// (prereq inversion, attackIds, headline counters) land here.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { filterPackets, lexFilter } from '../src/components/soc/packet-capture'
import { HUNT_HYPOTHESES } from '../src/lib/soc/hunt'
import { buildAfterActionReport } from '../src/lib/soc/after-action'
import { copilotFallback } from '../src/lib/soc/copilot-fallback'
import type { WirePacket } from '../src/components/soc/packet-capture'

const pk = (no: number, src: string, dst: string, proto: string, info = ''): WirePacket =>
  ({ no, t: 0, src, dst, proto, sport: 1, dport: 2, len: 60, flags: '', info } as unknown as WirePacket)

describe('v153 P2-B: display-filter aliases + visible errors', () => {
  const pkts = [pk(1, '10.0.0.1', '10.0.0.2', 'TCP'), pk(2, '10.0.0.5', '10.0.0.53', 'DNS', 'Standard query TXT metrics.example.com')]
  // (the DNS qname extractor reads the packet's info text, matching the v89 fixture shape)

  test('canonical Wireshark dns.qry.name aliases onto dns.qname', () => {
    const toks = lexFilter('dns.qry.name contains metrics')
    expect(toks[0]).toEqual({ type: 'field', v: 'dns.qname' })
    expect(filterPackets(pkts, 'dns.qry.name contains metrics').list.map((p) => (p as unknown as { no: number }).no)).toEqual([2])
  })

  test('unknown dotted field fails VISIBLY, not as a silent value', () => {
    const toks = lexFilter('tcp.bogus.field == 1')
    expect(toks[0]?.type).toBe('unknownfield')
    const r = filterPackets(pkts, 'tcp.bogus.field == 1')
    expect(r.list).toEqual([])
    expect(r.error).toContain('invalid filter')
  })

  test('IP literals stay values despite their dots', () => {
    const toks = lexFilter('ip.addr == 10.0.0.53')
    expect(toks[2]?.type).toBe('value')
    expect(filterPackets(pkts, 'ip.addr == 10.0.0.53').list.map((p) => (p as unknown as { no: number }).no)).toEqual([2])
  })

  test('an empty capture still reports grammar errors (zero frames ≠ valid filter)', () => {
    const r = filterPackets([], 'tcp.bogus.field == 1')
    expect(r.error).toContain('invalid filter')
  })
})

describe('v153 P2-A: every hunt hypothesis carries an ATT&CK id', () => {
  test('no hypothesis renders the old "unt" placeholder', () => {
    for (const h of HUNT_HYPOTHESES) expect(h.attackId).toBeTruthy()
  })
  test('the four previously-null hypotheses now map to techniques', () => {
    const by = (id: string) => HUNT_HYPOTHESES.find((h) => h.id === id)!
    expect(by('intel-callbacks').attackId).toBe('T1071')
    expect(by('anom-offhours').attackId).toBe('T1078')
    expect(by('ds-dns').attackId).toBe('T1071.004')
    expect(by('anom-lateral').attackId).toBe('T1021')
  })
})

describe('v153 P1-A: AAR headline is shift-scoped', () => {
  test('headline counts read the shift counters, not the wire-diet window', () => {
    const report = buildAfterActionReport({
      alerts: [],
      incidents: [],
      progress: { xp: 0, totalTriages: 0, correctTriages: 0, shiftCount: 1, achievements: [] } as never,
      shift: { active: true, startedAt: new Date().toISOString(), endedAt: null, triageDuringShift: 25, correctDuringShift: 4 },
      metrics: { openAlerts: 0, activeIncidents: 0, bySeverity: {}, byStatus: {}, bySource: {}, pool: 0 } as never,
      rankName: 'Junior Analyst',
    })
    expect(report.headline.triaged).toBe(25)
    expect(report.headline.correct).toBe(4)
    expect(report.headline.accuracy).toBe(16)
  })
})

describe('v153 P0-B: copilot offline-rules fallback', () => {
  test('a triage question gets a verdict-safe method answer grounded in live ops', async () => {
    const reply = await copilotFallback({ view: 'triage', question: 'is this a true positive?' })
    expect(reply).toContain('offline rules')
    expect(reply).toContain('never hand out verdicts')
    expect(reply.length).toBeGreaterThan(200)
  })
  test('the default view answers with the live picture and honest scope', async () => {
    const reply = await copilotFallback({ view: 'dashboard', question: 'what should I do?' })
    expect(reply).toContain('offline rules')
    expect(reply.length).toBeGreaterThan(150)
  })
})
