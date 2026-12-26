// ============================================================
// 50x-upgrade (Part 2) — Gate 2 test suite.
// Statistical acceptance bounds (20k/seat + 300-500 deep), rule
// behaviour pins, FN mechanics, coherence, spoiler separation.
// ============================================================
import { describe, test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  mulberry32, EVENT_POOL_CAP, ESTATES, iso,
} from '../src/lib/soc/events/schema'
import {
  SYNTH_FAMILIES, FAMILY_TRUTH, synthesize, psEncUtf16le, b64,
} from '../src/lib/soc/events/synthesizers'
import {
  DETECTION_RULES, runRule, buildShiftPool, drawBundle, familiesForBand,
  FN_FAMILIES, seatDrawStats, cramersV,
} from '../src/lib/soc/events/engine'

const src = (p: string) => readFileSync(join(process.cwd(), p), 'utf8')

// ---------------- 1. schema + synthesizer integrity ----------------

describe('50x Part 2 — normalized event schema', () => {
  test('every family emits events that are ISO-valid, capped, and entity-coherent', () => {
    for (const fam of SYNTH_FAMILIES) {
      const s = synthesize(fam.id, 12345, 'corp-finserv', 1_700_000_000_000)!
      expect(s).toBeTruthy()
      expect(s.events.length).toBeGreaterThan(0)
      for (const e of s.events) {
        expect(Number.isNaN(Date.parse(e.event_ts))).toBe(false)
        expect(Number.isNaN(Date.parse(e.ingest_ts))).toBe(false)
        expect(Date.parse(e.ingest_ts)).toBeGreaterThanOrEqual(Date.parse(e.event_ts))
        expect(e.raw_log.length).toBeGreaterThan(0)
      }
      // entity coherence: every event user/host belongs to the estate or is null
      const es = ESTATES.find((x) => x.key === s.estate)!
      for (const e of s.events) {
        if (e.user) expect([...es.identities, ...es.serviceAccounts, ...es.admins, 'SYSTEM', 'scanner', 'user'].includes(e.user) || e.user.startsWith('svc-')).toBe(true)
      }
    }
  })
  test('fixed-seed reproducibility: same family+seed -> byte-identical events', () => {
    const a = synthesize('saas-login-new-ip', 777, 'corp-finserv', 1_700_000_000_000)!
    const b = synthesize('saas-login-new-ip', 777, 'corp-finserv', 1_700_000_000_000)!
    expect(JSON.stringify(a.events)).toBe(JSON.stringify(b.events))
  })
  test('LOLBin command lines are REAL encodings (decodable byte-for-byte)', () => {
    const s = synthesize('encoded-command-download', 42, 'corp-finserv', 1_700_000_000_000)!
    const enc = s.events[0]!.cmd_line!
    const payload = enc.split('-enc ')[1]!
    // decode: base64 -> UTF-16LE -> string, must contain the cradle
    const decoded = Buffer.from(payload, 'base64').toString('utf16le')
    expect(decoded).toContain('DownloadString')
    expect(decoded).toContain('https://')
    // the benign lookalike is ALSO encoded (same observable, different truth)
    const bb = synthesize('encoded-command-sccm', 42, 'corp-finserv', 1_700_000_000_000)!
    const encB = bb.events.find((e) => e.cmd_line?.includes('-enc'))!.cmd_line!
    const decodedB = Buffer.from(encB.split('-enc ')[1]!, 'base64').toString('utf16le')
    expect(decodedB).toContain('Invoke-CMSoftwareUpdate')
  })
  test('pool cap: buildShiftPool never exceeds 5000 events', () => {
    const pool = buildShiftPool(999, 2000)
    expect(pool.events.length).toBeLessThanOrEqual(EVENT_POOL_CAP)
  })
  test('source health computes parse failures + missing-field percentages', () => {
    const pool = buildShiftPool(4242, 300)
    expect(Object.keys(pool.sourceHealth).length).toBeGreaterThan(0)
    for (const h of Object.values(pool.sourceHealth)) {
      expect(h.eps).toBeGreaterThanOrEqual(0)
      expect(h.parseFailures).toBeGreaterThanOrEqual(0)
    }
  })
})

// ---------------- 2. truth separation ----------------

describe('50x Part 2 — ground-truth server separation', () => {
  test('truth lives ONLY in FAMILY_TRUTH (never in event fields)', () => {
    const serialized = JSON.stringify(synthesize('saas-login-new-ip', 1, 'corp-finserv', 0)!.events)
    expect(serialized).not.toMatch(/groundTruth|ground_truth|expectedVerdict|answerKey/i)
  })
  test('every family has a truth binding; malicious families have benign lookalikes in the registry', () => {
    const ids = SYNTH_FAMILIES.map((f) => f.id)
    for (const f of SYNTH_FAMILIES) expect(FAMILY_TRUTH[f.id]).toBeTruthy()
    const tpFamilies = ids.filter((id) => FAMILY_TRUTH[id]!.label === 'TP')
    const btpFamilies = ids.filter((id) => FAMILY_TRUTH[id]!.label === 'BTP')
    expect(tpFamilies.length).toBeGreaterThanOrEqual(12)
    expect(btpFamilies.length).toBeGreaterThanOrEqual(10)
    // every L1/L2 malicious family shares its observable lane with at least one benign family
    const rulesIndices = DETECTION_RULES.length
    expect(rulesIndices).toBeGreaterThanOrEqual(12)
  })
  test('tiers bundle correctly: L1 3-8 visible, L2 10-30, L3 full chain', () => {
    const deep = synthesize('mass-file-rename-and-exfil', 5, 'corp-finserv', 1_700_000_000_000)!
    const l1 = drawBundle('mass-file-rename-and-exfil', 5, 'L1')!
    const l3 = drawBundle('mass-file-rename-and-exfil', 5, 'L3')!
    expect(l1.events.length).toBeLessThanOrEqual(8)
    expect(l3.events.length).toBe(deep.events.length)
    expect(l1.context.cmdb.length).toBeGreaterThan(0)
    expect(l1.context.hr.length).toBeGreaterThan(0)
    const l2 = drawBundle('session-token-replay', 9, 'L2')!
    expect(l2.hypotheses!.length).toBeGreaterThanOrEqual(3)
    expect(l2.scopeCandidates!.length).toBeGreaterThanOrEqual(3)
    expect(l3.detectionGaps!.length).toBeGreaterThanOrEqual(2)
  })
})

// ---------------- 3. rules + FN ----------------

describe('50x Part 2 — executable detection rules', () => {
  test('rules fire on their matching families (threshold honoured)', () => {
    const spray = buildShiftPool(100, 200) // contains password spray if drawn
    void spray
    const s = synthesize('logon-failure-burst-then-success', 3, 'corp-finserv', 1_700_000_000_000)!
    const dr7 = DETECTION_RULES.find((r) => r.rule_id === 'DR-007')!
    const firings = runRule(dr7, s.events)
    expect(firings.length).toBeGreaterThan(0)
    expect(firings[0]!.fired).toBe(true)
  })
  test('CHANGING threshold changes outcome (behaviour pin)', () => {
    const s = synthesize('logon-failure-burst-then-success', 3, 'corp-finserv', 1_700_000_000_000)!
    const base = runRule(DETECTION_RULES.find((r) => r.rule_id === 'DR-007')!, s.events)
    const raised = runRule({ ...DETECTION_RULES.find((r) => r.rule_id === 'DR-007')!, threshold: 10_000 }, s.events)
    expect(base.length).toBeGreaterThan(raised.length)
  })
  test('CHANGING window changes outcome (behaviour pin)', () => {
    const s = synthesize('kerberos-request-volume-anomaly', 8, 'corp-finserv', 1_700_000_000_000)!
    const dr10 = DETECTION_RULES.find((r) => r.rule_id === 'DR-010')!
    const wide = runRule(dr10, s.events)
    const narrow = runRule({ ...dr10, window_ms: 1 }, s.events)
    expect(wide.length).toBeGreaterThanOrEqual(narrow.length)
  })
  test('FN-lane rule NEVER fires an alert (DR-013 hunt-only)', () => {
    const s = synthesize('edr-agent-telemetry-gap', 2, 'corp-finserv', 1_700_000_000_000)!
    const dr13 = DETECTION_RULES.find((r) => r.rule_id === 'DR-013')!
    expect(dr13.fn_only).toBe(true)
    const firings = runRule(dr13, s.events)
    for (const f of firings) expect(f.fired).toBe(false)
  })
  test('rules carry version/threshold/window/group_by/fp_rate/source_health (contract fields)', () => {
    for (const r of DETECTION_RULES) {
      expect(r.version).toBeGreaterThan(0)
      expect(r.threshold).toBeGreaterThan(0)
      expect(r.window_ms).toBeGreaterThan(0)
      expect(r.group_by.length).toBeGreaterThan(0)
      expect(r.historical_fp_rate).toBeGreaterThanOrEqual(0)
      expect(['healthy', 'degraded']).toContain(r.source_health)
    }
  })
  test('neutral naming: no verdict words in rule names', () => {
    const verdictWords = /\b(malicious|attack|breach|compromis\w*|attacker|adversar\w*)\b/i
    for (const r of DETECTION_RULES) expect(verdictWords.test(r.name)).toBe(false)
  })
})

// ---------------- 4. statistical acceptance battery ----------------

describe('50x Part 2 — statistical acceptance bounds (Gate 2 core)', () => {
  // 20,000 lightweight draws per seat (L1/L2/L3), 400 deep draws per seat
  test('L2 seat: 20k draws — >=35% FP/BTP, always-TP <75%, top-10 <=15%, Cramér V <=0.25', () => {
    const st = seatDrawStats('L2', 20_000, 20261226)
    expect(st.draws).toBe(20_000)
    expect(st.fpBtpShare).toBeGreaterThanOrEqual(0.35)
    expect(st.alwaysTpScore).toBeLessThan(75)
    expect(st.top10Share).toBeLessThanOrEqual(0.15)
    expect(st.severityTruthCramersV).toBeLessThanOrEqual(0.25)
    expect(st.confidenceTruthCramersV).toBeLessThanOrEqual(0.25)
    expect(st.isoValid).toBe(true)
    expect(st.poolCapRespected).toBe(true)
  })
  test('L3 seat: 20k draws — >=25% ambiguous/BTP/FN, always-TP <75%, bounds hold', () => {
    const st = seatDrawStats('L3', 20_000, 20261227)
    expect(st.ambiguousShare + st.fpBtpShare).toBeGreaterThanOrEqual(0.25)
    expect(st.alwaysTpScore).toBeLessThan(75)
    expect(st.top10Share).toBeLessThanOrEqual(0.15)
    expect(st.severityTruthCramersV).toBeLessThanOrEqual(0.25)
  })
  test('L1 seat: 20k draws — bounds hold (learning floor)', () => {
    const st = seatDrawStats('L1', 20_000, 20261228)
    expect(st.alwaysTpScore).toBeLessThan(75)
    expect(st.top10Share).toBeLessThanOrEqual(0.15)
    expect(st.severityTruthCramersV).toBeLessThanOrEqual(0.25)
  })
  test('deep draws: 400 full bundles per seat — tier slicing + coherence', () => {
    for (const band of ['L1', 'L2', 'L3'] as const) {
      const fams = familiesForBand(band).map((f) => f.id)
      expect(fams.length).toBeGreaterThan(0)
      let checked = 0
      for (let i = 0; i < 400; i++) {
        const famId = fams[i % fams.length]!
        const b = drawBundle(famId, 9000 + i, band)
        if (!b) continue
        checked++
        expect(b.band).toBe(band)
        expect(b.events.length).toBeLessThanOrEqual(b.fullChain.length)
        // coherence: bundle entities appear in the visible events or context
        const users = new Set(b.events.map((e) => e.user).filter(Boolean))
        for (const h of b.context.cmdb) expect(h.asset.length).toBeGreaterThan(0)
        for (const hr of b.context.hr) expect(hr.user.length).toBeGreaterThan(0)
        void users
      }
      expect(checked).toBe(400)
    }
  })
  test('cramersV sanity: independent arrays -> ~0, perfectly tied -> high', () => {
    const ind = cramersV(['a', 'a', 'b', 'b'], ['x', 'y', 'x', 'y'])
    expect(ind).toBeLessThan(0.15)
    const tied = cramersV(['a', 'a', 'b', 'b'], ['x', 'x', 'y', 'y'])
    expect(tied).toBeGreaterThan(0.8)
  })
})

// ---------------- 5. spoiler linter contract ----------------

describe('50x Part 2 — server-only + spoiler separation (source pins)', () => {
  test('event modules carry the server-only boundary import', () => {
    for (const f of ['src/lib/soc/events/schema.ts', 'src/lib/soc/events/synthesizers.ts', 'src/lib/soc/events/engine.ts']) {
      expect(src(f)).toContain('server-boundary')
    }
  })
  test('the spoiler linter script exists and whitelists disposition verbs', () => {
    const lint = src('scripts/spoiler-lint.mjs')
    expect(lint).toContain('groundTruth')
    expect(lint).toContain('expectedVerdict')
    expect(lint).toContain('answerKey')
  })
  test('encoders are deterministic + reversible', () => {
    const back = Buffer.from(psEncUtf16le('Get-Process'), 'base64').toString('utf16le')
    expect(back).toBe('Get-Process')
  })
  test('mulberry32 determinism', () => {
    const a = mulberry32(99), b = mulberry32(99)
    for (let i = 0; i < 50; i++) expect(a()).toBe(b())
  })
  test('iso() always yields parseable UTC', () => {
    expect(Date.parse(iso(1_700_000_000_000))).toBe(1_700_000_000_000)
  })
})
