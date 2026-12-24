// ============================================================
// v202 — Sigma Console: live-stream rule engine + coverage join.
// Tests the promoted layer directly (sigma-rule.ts + sigma-ops.ts):
//   1. the parser rejects malformed YAML with readable errors
//   2. a real rule fires on real alert shapes (sigmaEventOf projection)
//   3. the coverage join math (IOA / sigma / catalog / gap)
//   4. the API route contract (parse error → 400; live pool run)
// Convention: real store, real ingest — like v171-timed-shift-store.
// ============================================================

import { describe, expect, test, beforeEach } from 'bun:test'
import { parseSigmaYaml, evalCondition, matchSelection } from '@/lib/soc/sigma-rule'
import {
  sigmaEventOf, runSigmaRule, sigmaCoverage, techniqueOfTag,
  type SigmaEventSource,
} from '@/lib/soc/sigma-ops'
import { resetStoreForTests, ingestAlert } from '@/lib/soc/store'
import { POST, GET } from '@/app/api/soc/sigma/route'
import type { EngineAlert } from '@/lib/soc/shared/ids'
import { TEST_COOKIE } from './authed'

/* ---- a real template gen, driven through the real ingest path ---- */

function fakeAlert(p: Partial<EngineAlert>): EngineAlert {
  return {
    id: 'ALT-TEST-1',
    type: 'Brute Force',
    source: 'IAM',
    severity: 'High',
    title: 'Password spraying against the identity plane',
    description: 'One source tests one password across many accounts.',
    srcIP: '185.2.44.9',
    dstIP: '10.0.0.9',
    srcPort: 53133,
    dstPort: 443,
    protocol: 'TCP',
    hostname: 'idp-01',
    username: 'svc-idp',
    rawLog: 'ts=... src=185.2.44.9 result=failure distinct_users=38 failures=41',
    createdAt: new Date().toISOString(),
    mitreId: 'T1110.003',
    mitreName: 'Password Spraying',
    mitreTactic: 'Credential Access',
    groundTruth: { verdict: 'true-positive', why: '' },
    triageGuide: [],
    why: '',
    actions: [],
    enrichment: {},
    ...p,
  } as EngineAlert
}

const spray = fakeAlert({})
const benign = fakeAlert({
  id: 'ALT-TEST-2',
  type: 'Software Install',
  source: 'EDR',
  title: 'SCCM deployed a browser update',
  rawLog: 'ts=... app="Chrome 121" result=success user=svc-sccm',
  mitreId: 'T1218',
  severity: 'Low',
})

beforeEach(() => {
  resetStoreForTests()
})

describe('v202 sigma-rule (promoted parser)', () => {
  test('rejects missing title and detection', () => {
    const r = parseSigmaYaml('status: experimental\n')
    expect(r.ok).toBe(false)
    expect(r.errors.some((e) => e.includes('title'))).toBe(true)
    expect(r.errors.some((e) => e.includes('detection'))).toBe(true)
  })

  test('parses a full rule with tags', () => {
    const r = parseSigmaYaml(`title: spray hunt
status: experimental
detection:
  sel:
    raw_log|contains: distinct_users
  condition: sel
tags:
  - attack.t1110.003
`)
    expect(r.ok).toBe(true)
    expect(r.rule?.tags).toEqual(['attack.t1110.003'])
  })
})

describe('v202 sigmaEventOf projection', () => {
  test('carries both naming families and numbers stay numbers', () => {
    const ev = sigmaEventOf(spray)
    expect(ev.mitre_id).toBe('T1110.003')
    expect(ev.technique).toBe('T1110.003')
    expect(ev.raw_log).toContain('distinct_users')
    expect(ev.dst_port).toBe(443)
    expect(typeof ev.dst_port).toBe('number')
  })
})

describe('v202 runSigmaRule on the live shapes', () => {
  test('fires on spray, stays silent on benign, carries why', () => {
    const parsed = parseSigmaYaml(`title: spray
status: experimental
detection:
  sel_src:
    src_ip|startswith: '185.2.'
  sel_result:
    raw_log|contains: 'result=failure'
  condition: sel_src and sel_result
level: high
tags:
  - attack.t1110.003
`)
    expect(parsed.ok).toBe(true)
    const run = runSigmaRule(parsed.rule!, [spray, benign])
    expect(run.fired.map((f) => f.alert.id)).toEqual(['ALT-TEST-1'])
    expect(run.silent.map((s) => s.id)).toEqual(['ALT-TEST-2'])
    expect(run.fired[0]!.why.join(' ')).toContain('sel_src')
  })

  test('numeric modifier |gte works on dst_port (both directions)', () => {
    // threshold 100: both alerts (dstPort 443) fire
    const low = parseSigmaYaml(`title: high ports
detection:
  sel:
    dst_port|gte: '100'
  condition: sel
`)
    expect(low.ok).toBe(true)
    const runLow = runSigmaRule(low.rule!, [spray, benign])
    expect(runLow.fired).toHaveLength(2)
    // threshold 1000: 443 < 1000 → nothing fires
    const high = parseSigmaYaml(`title: higher ports
detection:
  sel:
    dst_port|gte: '1000'
  condition: sel
`)
    expect(high.ok).toBe(true)
    const runHigh = runSigmaRule(high.rule!, [spray, benign])
    expect(runHigh.fired).toHaveLength(0)
    expect(runHigh.silent).toHaveLength(2)
  })

  test('condError surfaces and the run still returns', () => {
    const parsed = parseSigmaYaml(`title: broken cond
detection:
  sel:
    title|contains: spray
  condition: nosuch and also sel
`)
    expect(parsed.ok).toBe(true)
    const run = runSigmaRule(parsed.rule!, [spray])
    expect(run.condError).toBeTruthy()
  })
})

describe('v202 coverage join', () => {
  test('techniqueOfTag extracts attack.tXXXX[.YYY]', () => {
    expect(techniqueOfTag('attack.t1110.003')).toBe('T1110.003')
    expect(techniqueOfTag('attack.t1059')).toBe('T1059')
    expect(techniqueOfTag('attack.invalid')).toBeNull()
    expect(techniqueOfTag('detection.engineering')).toBeNull()
  })

  test('the join counts, and gaps are zero-coverage rows', () => {
    const cov = sigmaCoverage([])
    expect(cov.totalTechniques).toBeGreaterThan(50)
    // T1110 family: IOA has rules covering password spraying
    const t1110 = cov.techniques.find((t) => t.id === 'T1110')
    expect(t1110?.ioa).toBeGreaterThan(0)
    expect(t1110?.gap).toBe(false)
    // sigma column is 0 for all with no saved rules — the stock matrix
    expect(cov.techniques.every((t) => t.sigma === 0)).toBe(true)
    // gap math: every gap row has ioa 0 and sigma 0
    expect(cov.gaps.every((g) => g.ioa === 0 && g.sigma === 0)).toBe(true)
    expect(cov.coveredCount + cov.gapCount).toBe(cov.totalTechniques)
  })

  test('a saved rule with attack.T1059 tags flips the sigma column', () => {
    const cov = sigmaCoverage([{ title: 'psh', tags: ['attack.t1059.001'] }])
    const t1059 = cov.techniques.find((t) => t.id === 'T1059')
    const t1059001 = cov.techniques.find((t) => t.id === 'T1059.001')
    expect(t1059?.sigma).toBe(1) // sub-technique rule partially covers the parent
    expect(t1059001?.sigma).toBe(1)
    const t1110 = cov.techniques.find((t) => t.id === 'T1110')
    expect(t1110?.sigma).toBe(0) // unrelated rule changes nothing
  })
})

describe('v202 API route contract', () => {
  test('POST malformed YAML → 400 with readable errors', async () => {
    const req = new Request('http://x/api/soc/sigma', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: TEST_COOKIE },
      body: JSON.stringify({ yaml: 'title: no detection\n' }),
    })
    const res = await POST(req as never)
    expect(res.status).toBe(400)
    const j = await res.json()
    expect(j.ok).toBe(false)
    expect(Array.isArray(j.errors)).toBe(true)
  })

  test('POST a rule against the ingested pool → fires on the ingested spray', async () => {
    ingestAlert(spray)
    ingestAlert(benign)
    const req = new Request('http://x/api/soc/sigma', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: TEST_COOKIE },
      body: JSON.stringify({
        yaml: `title: live spray hunt
detection:
  sel:
    raw_log|contains: result=failure
  condition: sel
`,
      }),
    })
    const res = await POST(req as never)
    expect(res.status).toBe(200)
    const j = await res.json()
    expect(j.ok).toBe(true)
    expect(j.firedCount).toBe(1)
    expect(j.fired[0].alert.id).toBe('ALT-TEST-1')
    // no grading truth leaks: fired rows carry public fields only
    expect(j.fired[0].alert.groundTruth).toBeUndefined()
    expect(j.fired[0].alert.evidence).toBeUndefined()
  })

  test('GET returns the stock coverage matrix', async () => {
    const res = await GET(new Request('http://x/api/soc/sigma', { headers: { cookie: TEST_COOKIE } }) as never)
    expect(res.status).toBe(200)
    const j = await res.json()
    expect(j.ok).toBe(true)
    expect(j.coverage.totalTechniques).toBeGreaterThan(50)
    expect(j.coverage.gapCount).toBeGreaterThan(0)
  })

  test('POST rate limit: the 21st call in a window is 429', async () => {
    const mk = () => new Request('http://x/api/soc/sigma', {
      method: 'POST', headers: { 'Content-Type': 'application/json', cookie: TEST_COOKIE },
      body: JSON.stringify({ yaml: 'title: x\ndetection:\n  sel:\n    title|contains: x\n  condition: sel\n' }),
    })
    let last = 200
    for (let i = 0; i < 22; i++) last = (await POST(mk() as never)).status
    expect(last).toBe(429)
  })
})
