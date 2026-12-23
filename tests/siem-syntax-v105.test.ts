// v105 SIEM query-syntax export tests:
//   • SPL identity — the soc-query grammar runs as-is in Splunk
//   • Sentinel KQL — structural translation (summarize/order/limit/project,
//     per-table header, free-text `search`, `where` chain)
//   • Elastic ES|QL — FROM/WHERE/STATS/SORT/LIMIT/KEEP pipeline
//   • index= terms are carried by the table header, NOT as where-conditions
//   • honesty: unknown stages are flagged, never silently dropped
import { describe, test, expect } from 'bun:test'
import { exportQuerySyntax } from '../src/lib/soc/shared/siem-query'

describe('v105 exportQuerySyntax — three-dialect export', () => {
  const q = 'index=edr severity>=High host=prod-web-01 | stats count by host | sort -count | head 10'
  const r = exportQuerySyntax(q)

  test('exports three variants', () => {
    expect(r.ok).toBe(true)
    expect(r.variants?.length).toBe(3)
  })

  test('SPL: identity (runs as-is)', () => {
    const spl = r.variants![0]
    expect(spl.engine).toBe('Splunk SPL')
    expect(spl.code).toBe(q)
  })

  test('KQL: table header + where chain + summarize + order + limit', () => {
    const kql = r.variants![1]
    expect(kql.engine).toContain('Sentinel')
    expect(kql.code).toContain('edr_CL')
    expect(kql.code).toContain('| where severity >= "High" and host == "prod-web-01"')
    expect(kql.code).toContain('| summarize count() by host')
    expect(kql.code).toContain('| order by count desc')
    expect(kql.code).toContain('| limit 10')
  })

  test('ES|QL: FROM + WHERE + STATS + SORT + LIMIT', () => {
    const es = r.variants![2]
    expect(es.engine).toContain('Elastic')
    expect(es.code).toContain('FROM edr_CL')
    expect(es.code).toContain('| WHERE severity >= "High" AND host == "prod-web-01"')
    expect(es.code).toContain('| STATS count() BY host')
    expect(es.code).toContain('| SORT count DESC')
    expect(es.code).toContain('| LIMIT 10')
  })

  test('index= never leaks into where-conditions; * maps to soc-*', () => {
    const r2 = exportQuerySyntax('index=* severity>=High')
    const kql = r2.variants![1]
    expect(kql.code).toContain('soc-*')
    expect(kql.code).not.toContain('index=')
    expect(kql.code).toContain('| where severity >= "High"')
  })

  test('free-text phrases become a KQL search line (valid syntax)', () => {
    const r3 = exportQuerySyntax('index=dns "beacon"')
    const kql = r3.variants![1]
    expect(kql.code).toContain('| search "beacon"')
    expect(kql.code).not.toContain('| where')
    const es = r3.variants![2]
    // ES|QL honesty: free text is flagged as a KQL-bar/MATCH job, not faked
    expect(es.code).toContain('KQL search bar or MATCH()')
  })

  test('unknown pipeline stage is flagged, not dropped', () => {
    // where-translation failures and unknown commands both keep a visible marker
    const r4 = exportQuerySyntax('index=edr | frobnicate x')
    expect(r4.ok).toBe(true)
    expect(r4.variants![1].code).toContain('no direct KQL equivalent')
    expect(r4.variants![2].code).toContain('no direct ES|QL equivalent')
  })

  test('dedup carries the semantic-difference note in KQL', () => {
    const r5 = exportQuerySyntax('index=edr | dedup host')
    expect(r5.variants![1].code).toContain('distinct host')
    expect(r5.variants![1].code).toContain('dedup keeps the newest row')
  })

  test('empty query errors honestly', () => {
    expect(exportQuerySyntax('').ok).toBe(false)
  })
})
