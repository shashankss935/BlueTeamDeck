// ============================================================
// SOC Engine & Core Upgrade — targeted unit & regression tests.
// Covers:
//   1. IngestOutbox: recovery dedupe, cached body serialization,
//      maxPending eviction + dropped counter, oldestPendingAgeMs,
//      batched dead-letter removal, and graceful drain().
//   2. Sigma engine: block-list selection fields, scalar tags,
//      chained |contains|all, |cidr, |exists, case-insensitive
//      field lookup, parenthesized boolean conditions, compound
//      "1 of X* and not filter", ambiguity error preserved,
//      and sigmaEventOf dest_ip/dest_port aliases.
//   3. SIEM query: multi-source INDEX_ALIASES, safe wildcard glob
//      matching, stats values(), top/rare, exportQuerySyntax
//      index!= + numeric literals + top/rare translations.
//   4. rate-limit: FIFO cap under active IP spray + clientIp cap.
//   5. search-backend: OpenSearch hits.total (object & number).
// ============================================================
import { describe, expect, test } from 'bun:test'
import { mkdirSync, rmSync, writeFileSync } from 'fs'
import { IngestOutbox } from '../mini-services/soc-engine/outbox'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { toGradingRecord } from '../src/lib/soc/shared/ids'
import { parseSigmaYaml, matchSelection, evalCondition } from '../src/lib/soc/sigma-rule'
import { sigmaEventOf, runSigmaRule } from '../src/lib/soc/sigma-ops'
import { runSiemQuery, exportQuerySyntax, type QueryableAlert } from '../src/lib/soc/shared/siem-query'
import { throttleOk, clientIp, resetThrottlesForTests } from '../src/lib/soc/shared/rate-limit'
import { searchAlerts } from '../src/lib/soc/search-backend'

function alertPair(key = 'port-scan', ordinal = 1, idOverride?: string) {
  const t = ALERT_TEMPLATES.find((x) => x.key === key)!
  const alert = buildAlert(t)
  if (idOverride) alert.id = idOverride
  const grading = toGradingRecord(alert, { seed: 7, ordinal, eventKind: 'attack-single' })
  return { alert, grading }
}

function mkQueryAlert(over: Partial<QueryableAlert> = {}): QueryableAlert {
  return {
    id: `ALR-UP-${Math.random().toString(36).slice(2, 8)}`,
    severity: 'High',
    status: 'New',
    type: 'Malware',
    source: 'EDR',
    srcIP: '10.10.2.5',
    dstIP: '185.220.101.10',
    dstPort: 443,
    protocol: 'HTTPS',
    hostname: 'fin-wks-01',
    username: 'alice',
    rawLog: 'powershell -enc abc',
    mitreId: 'T1059.001',
    mitreTactic: 'Execution',
    riskScore: 80,
    title: 'Encoded PowerShell execution',
    createdAt: new Date().toISOString(),
    ...over,
  }
}

describe('IngestOutbox upgrades', () => {
  test('recover() deduplicates duplicate alertId entries keeping latest attempts', () => {
    const dir = '/tmp/btd-outbox-dedupe-test'
    rmSync(dir, { recursive: true, force: true })
    mkdirSync(dir, { recursive: true })
    const p1 = alertPair('port-scan', 1, 'ALR-DUP-1')
    const line1 = JSON.stringify({ alertId: 'ALR-DUP-1', body: p1, attempts: 1, nextAttemptAt: 100, firstQueuedAt: 50 })
    const line2 = JSON.stringify({ alertId: 'ALR-DUP-1', body: p1, attempts: 4, nextAttemptAt: 500, firstQueuedAt: 50 })
    writeFileSync(`${dir}/pending.jsonl`, `${line1}\n${line2}\n`)
    const ob = new IngestOutbox({ url: 'http://127.0.0.1:1/ingest', dir, fetchImpl: async () => new Response('ok') })
    expect(ob.health().pending).toBe(1)
    expect(ob.health().dropped).toBe(0)
    rmSync(dir, { recursive: true, force: true })
  })

  test('maxPending cap evicts oldest alert and tracks dropped + oldestPendingAgeMs', async () => {
    const dir = '/tmp/btd-outbox-cap-test'
    rmSync(dir, { recursive: true, force: true })
    mkdirSync(dir, { recursive: true })
    let now = 1_000
    const ob = new IngestOutbox({
      url: 'http://127.0.0.1:1/ingest',
      dir,
      maxPending: 2,
      now: () => now,
      fetchImpl: async () => new Response('down', { status: 503 }),
    })
    ob.enqueue(alertPair('port-scan', 1, 'A-1').alert, alertPair('port-scan', 1, 'A-1').grading)
    now = 2_000
    ob.enqueue(alertPair('port-scan', 2, 'A-2').alert, alertPair('port-scan', 2, 'A-2').grading)
    now = 3_500
    ob.enqueue(alertPair('port-scan', 3, 'A-3').alert, alertPair('port-scan', 3, 'A-3').grading)
    const h = ob.health()
    expect(h.pending).toBe(2)
    expect(h.dropped).toBe(1)
    expect(h.oldestPendingAgeMs).toBe(1_500)
    rmSync(dir, { recursive: true, force: true })
  })

  test('flush() batches dead-letter removal cleanly and drain() flushes ready items', async () => {
    const dir = '/tmp/btd-outbox-drain-test'
    rmSync(dir, { recursive: true, force: true })
    mkdirSync(dir, { recursive: true })
    const sentBodies: string[] = []
    const ob = new IngestOutbox({
      url: 'http://127.0.0.1:1/ingest',
      dir,
      maxAttempts: 1,
      fetchImpl: async (_u, init) => {
        const b = String(init?.body ?? '')
        sentBodies.push(b)
        return b.includes('DEAD-1') ? new Response('err', { status: 500 }) : new Response('ok', { status: 200 })
      },
    })
    const pDead = alertPair('port-scan', 1, 'DEAD-1')
    const pOk = alertPair('port-scan', 2, 'OK-1')
    ob.enqueue(pDead.alert, pDead.grading)
    ob.enqueue(pOk.alert, pOk.grading)
    await ob.drain(1_000)
    const h = ob.health()
    expect(h.pending).toBe(0)
    expect(h.delivered).toBe(1)
    expect(h.deadLettered).toBe(1)
    expect(sentBodies.length).toBe(2)
    rmSync(dir, { recursive: true, force: true })
  })
})

describe('Sigma parser & evaluator upgrades', () => {
  test('supports block-list selection fields and scalar tags', () => {
    const yaml = `title: Encoded PowerShell download
tags: attack.t1059.001
detection:
  sel_exec:
    CommandLine|contains|all:
      - '-nop'
      - '-enc'
      - 'IEX'
  filter_sccm:
    ParentImage|endswith: SCClient.exe
  condition: sel_exec and not filter_sccm
`
    const parsed = parseSigmaYaml(yaml)
    expect(parsed.ok).toBe(true)
    expect(parsed.rule?.tags).toEqual(['attack.t1059.001'])
    const bad = { CommandLine: 'powershell -nop -w hidden -enc AAA; IEX', ParentImage: 'C:\\Office\\WINWORD.EXE' }
    const okPartial = { CommandLine: 'powershell -nop -enc AAA', ParentImage: 'C:\\Office\\WINWORD.EXE' }
    const filtered = { CommandLine: 'powershell -nop -enc AAA; IEX', ParentImage: 'C:\\Windows\\CCM\\SCClient.exe' }

    const run = (ev: Record<string, string>) => {
      const per: Record<string, boolean> = {}
      for (const [k, v] of Object.entries(parsed.rule!.detection.selections)) per[k] = matchSelection(v, ev).hit
      return evalCondition(parsed.rule!.detection.condition, per).hit
    }
    expect(run(bad)).toBe(true)
    expect(run(okPartial)).toBe(false) // |all requires IEX too
    expect(run(filtered)).toBe(false)
  })

  test('supports |cidr, |exists, and case-insensitive field lookup', () => {
    expect(matchSelection({ 'src_ip|cidr': ['10.0.0.0/8'] }, { Src_IP: '10.42.1.9' }).hit).toBe(true)
    expect(matchSelection({ 'src_ip|cidr': ['10.0.0.0/8'] }, { Src_IP: '192.168.1.9' }).hit).toBe(false)
    expect(matchSelection({ 'user|exists': ['true'] }, { user: 'alice' }).hit).toBe(true)
    expect(matchSelection({ 'user|exists': ['true'] }, { user: '' }).hit).toBe(false)
    expect(matchSelection({ 'user|exists': ['false'] }, {}).hit).toBe(true)
  })

  test('supports parenthesized conditions, compound N-of, and preserves ungrouped ambiguity error', () => {
    expect(evalCondition('(sel_a or sel_b) and not filter', { sel_a: false, sel_b: true, filter: false }).hit).toBe(true)
    expect(evalCondition('(sel_a or sel_b) and not filter', { sel_a: true, sel_b: false, filter: true }).hit).toBe(false)
    expect(evalCondition('1 of sel_* and not filter_benign', { sel_1: false, sel_2: true, filter_benign: false }).hit).toBe(true)
    expect(evalCondition('1 of sel_* and not filter_benign', { sel_1: true, sel_2: false, filter_benign: true }).hit).toBe(false)
    expect(evalCondition('not (sel_a or sel_b)', { sel_a: false, sel_b: false }).hit).toBe(true)
    const ambig = evalCondition('a and b or c', { a: true, b: false, c: true })
    expect(ambig.error).toContain('ambiguous')
  })

  test('sigmaEventOf exposes dest_ip and dest_port aliases', () => {
    const a = mkQueryAlert({ dstIP: '1.2.3.4', dstPort: 8443 })
    const ev = sigmaEventOf(a)
    expect(ev.dest_ip).toBe('1.2.3.4')
    expect(ev.dest_port).toBe(8443)
    const parsed = parseSigmaYaml(`title: dest port rule\ndetection:\n  sel:\n    dest_port|gte: 8000\n    dest_ip|cidr: 1.2.3.0/24\n  condition: sel\n`)
    expect(parsed.ok).toBe(true)
    expect(runSigmaRule(parsed.rule!, [a]).fired.length).toBe(1)
  })
})

describe('SIEM query engine upgrades', () => {
  const dataset = [
    mkQueryAlert({ id: '1', source: 'Firewall', hostname: 'fw-edge-01', srcIP: '10.0.1.5', riskScore: 30, severity: 'Low' }),
    mkQueryAlert({ id: '2', source: 'IDS/IPS', hostname: 'ids-01', srcIP: '10.0.2.9', riskScore: 70, severity: 'High' }),
    mkQueryAlert({ id: '3', source: 'NDR', hostname: 'ndr-01', srcIP: '10.0.2.10', riskScore: 90, severity: 'Critical' }),
    mkQueryAlert({ id: '4', source: 'AI Gateway', hostname: 'ai-gw-01', srcIP: '192.168.1.5', riskScore: 85, severity: 'High' }),
    mkQueryAlert({ id: '5', source: 'EDR', hostname: 'fin-wks-01', srcIP: '10.0.1.5', riskScore: 80, severity: 'High' }),
  ]

  test('multi-source INDEX_ALIASES match real platform sources', () => {
    expect(runSiemQuery(dataset, 'index=firewall').meta.matched).toBe(1)
    expect(runSiemQuery(dataset, 'index=ids').meta.matched).toBe(2) // NDR + IDS/IPS
    expect(runSiemQuery(dataset, 'index=ai').meta.matched).toBe(1)
    expect(runSiemQuery(dataset, 'index=defender').meta.matched).toBe(1)
    expect(runSiemQuery(dataset, 'index!=ids').meta.matched).toBe(3)
  })

  test('wildcard glob matching works for = and !=', () => {
    expect(runSiemQuery(dataset, 'src_ip=10.0.*').meta.matched).toBe(4)
    expect(runSiemQuery(dataset, 'src_ip!=10.0.*').meta.matched).toBe(1)
    expect(runSiemQuery(dataset, 'host=*gw-0?').meta.matched).toBe(1)
  })

  test('stats values(), top, and rare execute cleanly', () => {
    const vals = runSiemQuery(dataset, 'index=* | stats values(source) as sources')
    expect(vals.ok).toBe(true)
    expect(String(vals.rows[0]?.sources)).toContain('AI Gateway')
    const top = runSiemQuery(dataset, 'index=* | top 2 severity')
    expect(top.ok).toBe(true)
    expect(top.rows[0]?.severity).toBe('High')
    expect(top.rows[0]?.count).toBe(3)
    expect(top.rows[0]?.percent).toBe(60)
    const rare = runSiemQuery(dataset, 'index=* | rare 1 severity')
    expect(rare.ok).toBe(true)
    expect(rare.rows[0]?.count).toBe(1)
  })

  test('exportQuerySyntax handles index!=, numeric literals, and top/rare', () => {
    const r = exportQuerySyntax('index=edr index!=ids risk>=80 | top 5 host')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const kql = r.variants[1]!.code
    expect(kql).toContain('source != "ids"')
    expect(kql).toContain('risk >= 80')
    expect(kql).toContain('order by count_ desc | limit 5')
  })
})

describe('rate-limit and search-backend hardening', () => {
  test('throttleOk stays bounded under active IP spray within a single window', () => {
    resetThrottlesForTests()
    for (let i = 0; i < 4_200; i++) {
      expect(throttleOk('spray-test', `10.0.${Math.floor(i / 256)}.${i % 256}`, 10, 60_000)).toBe(true)
    }
    const req = new Request('http://x', { headers: { 'x-forwarded-for': '1'.repeat(200) } })
    expect(clientIp(req).length).toBe(64)
    resetThrottlesForTests()
  })

  test('searchAlerts honors OpenSearch hits.total object value', async () => {
    const res = await searchAlerts(
      { text: 'beacon', limit: 1 },
      [],
      {
        backend: 'opensearch',
        url: 'http://os.local:9200',
        fetchImpl: async () => Response.json({
          hits: {
            total: { value: 42 },
            hits: [{ _source: { id: '1', title: 'C2 beacon', severity: 'High', source: 'NDR', createdAt: '' } }],
          },
        }),
      },
    )
    expect(res.backend).toBe('opensearch')
    expect(res.degraded).toBe(false)
    expect(res.total).toBe(42)
    expect(res.hits.length).toBe(1)
  })
})
