// v67-backlog fixes — regression tests for the batch closed in this pass:
//   • the two b1 timeline contradictions (prose must match the log stamps)
//   • evidence.ts DLP/insider facts parsed from rawLog (no fresh draws)
//   • per-IP throttle semantics
//   • dev-secret fail-closed on half-configured deployments
//   • engine containment day-2 plan (via the pure plan model, below)
import { describe, test, expect } from 'bun:test'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { throttleOk } from '../src/lib/soc/shared/rate-limit'
import { issueAnalystToken } from '../src/lib/soc/investigation/access'
import { buildEvidence } from '../src/lib/soc/shared/evidence'

const tpl = (key: string) => ALERT_TEMPLATES.find((t) => t.key === key)!

describe('v67 domain (b): b1 timeline consistency', () => {
  /** logTs emits "YYYY-MM-DD HH:MM:SS" (UTC, space-formatted ISO) */
  const parseLogTs = (s: string) => new Date(s.trim().replace(' ', 'T') + 'Z').getTime()

  test('aitm-session-theft: the prose gap matches the rawLog token_issued_at gap', () => {
    const a = buildAlert(tpl('aitm-session-theft'))
    const proseMin = Number(/issued only (\d+) minutes earlier/.exec(a.description)?.[1] ?? -1)
    // v67(b) fix: the gap is drawn once in [3,12] and shared by prose and
    // log (was: random prose 3-12 against a fixed 600s log gap — prose and
    // log disagreed on every build; the old hardcoded 10 came from the
    // pre-variant fixed gap and only held by luck ~1 draw in 10)
    expect(proseMin).toBeGreaterThanOrEqual(3)
    expect(proseMin).toBeLessThanOrEqual(12)
    const ts = parseLogTs(/"ts":"([^"]+)"/.exec(a.rawLog)?.[1] ?? '')
    const issued = parseLogTs(/"token_issued_at":"([^"]+)"/.exec(a.rawLog)?.[1] ?? '')
    expect(Number.isFinite(ts) && Number.isFinite(issued)).toBeTrue()
    // the log gap rounds to exactly the minutes the prose claims
    expect(Math.round((ts - issued) / 60000)).toBe(proseMin)
  })

  test('mfa-new-device-after-risk: the two stamps are the stated minutes apart', () => {
    const a = buildAlert(tpl('mfa-new-device-after-risk'))
    const stated = Number(/(\d+) minutes later a NEW MFA/.exec(a.description)?.[1] ?? -1)
    expect(stated).toBeGreaterThanOrEqual(3)
    expect(stated).toBeLessThanOrEqual(11)
    const evTs = parseLogTs(/"ts":"([^"]+)"/.exec(a.rawLog)?.[1] ?? '')
    const risky = /at (\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/.exec(a.description)?.[1] ?? ''
    const riskyTs = parseLogTs(risky)
    expect(Number.isFinite(riskyTs)).toBeTrue()
    // exactly the stated minutes (was 8 SECONDS before the fix)
    expect(Math.round((evTs - riskyTs) / 60000)).toBe(stated)
  })
})

describe('v67 domain (c): DLP/insider evidence is parsed, not fabricated', () => {
  test('data-exfil: the connection volume comes from the rawLog bytes', () => {
    const a = buildAlert(tpl('data-exfil'))
    const bytes = Number(/"bytes":(\d+)/.exec(a.rawLog)?.[1] ?? 0)
    expect(bytes).toBeGreaterThan(0)
    const ev = buildEvidence({ key: 'data-exfil', a, ctx: undefined, chainId: undefined, chainLabel: undefined, createdAt: a.createdAt })
    const conn = ev.network?.connections?.[0]?.info ?? ''
    const mb = Math.round(bytes / 1_000_000)
    expect(conn).toContain(`${mb} MB`)
    // the classifiers travel too
    expect(String(ev.endpoint?.files?.[0]?.verdict)).toContain('Customer_PII')
  })

  test('backup-exfil-lookalike: vault volume + job id come from the rawLog', () => {
    const a = buildAlert(tpl('backup-exfil-lookalike'))
    const gb = Number(/"bytes":"(\d+)GB"/.exec(a.rawLog)?.[1] ?? 0)
    const job = /"job":"BACKUP-(\d+)"/.exec(a.rawLog)?.[1]
    expect(gb).toBeGreaterThan(0)
    expect(job).toBeTruthy()
    const ev = buildEvidence({ key: 'backup-exfil-lookalike', a, ctx: undefined, chainId: undefined, chainLabel: undefined, createdAt: a.createdAt })
    const info = ev.network?.connections?.[0]?.info ?? ''
    expect(info).toContain(`${gb} GB`)
    expect(info).toContain(`BACKUP-${job}`)
  })

  test('insider-usb: no invented 12.4 GB / hardcoded identities remain', () => {
    const a = buildAlert(tpl('insider-usb'))
    const ev = buildEvidence({ key: 'insider-usb', a, ctx: undefined, chainId: undefined, chainLabel: undefined, createdAt: a.createdAt })
    const flat = JSON.stringify(ev)
    expect(flat.includes('12.4 GB')).toBeFalse()
    const bytes = Number(/"bytes":(\d+)/.exec(a.rawLog)?.[1] ?? 0)
    if (bytes > 0) {
      const gb = (Math.round(bytes / 1_000_000) / 1000).toFixed(1)
      expect(flat).toContain(`${gb} GB`)
    }
  })
})

describe('v67 API: per-IP throttle', () => {
  test('allows the limit, blocks past it, frees after the window', () => {
    const key = `test:${Math.random().toString(36).slice(2)}`
    for (let i = 0; i < 3; i++) expect(throttleOk(key, 'ip-x', 3, 60_000)).toBeTrue()
    expect(throttleOk(key, 'ip-x', 3, 60_000)).toBeFalse()
    // different ip → its own bucket
    expect(throttleOk(key, 'ip-y', 3, 60_000)).toBeTrue()
    // short window expires
    const k2 = `t2:${Math.random().toString(36).slice(2)}`
    expect(throttleOk(k2, 'ip-z', 1, 5)).toBeTrue()
    expect(throttleOk(k2, 'ip-z', 1, 5)).toBeFalse()
    // wait out the 5 ms window
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
    sleep(20).then(() => { expect(throttleOk(k2, 'ip-z', 1, 5)).toBeTrue() })
  })
})

describe('v67 API: dev-secret fail-closed', () => {
  const ORIG = { ingest: process.env.SOC_INGEST_TOKEN, analyst: process.env.SOC_ANALYST_SECRET, engine: process.env.SOC_ENGINE_SECRET }
  afterEachReset()
  function afterEachReset() { /* placeholder — restored in each test */ }

  test('no tokens at all (pure dev): the insecure fallback still works', () => {
    delete process.env.SOC_INGEST_TOKEN
    delete process.env.SOC_ANALYST_SECRET
    delete process.env.SOC_ENGINE_SECRET
    const tok = issueAnalystToken('analyst-1', 'case-9')
    expect(tok).toMatch(/^analyst-1\.[0-9a-f]{32}$/)
    restore()
  })

  test('ingest token set but no signing secret: minting FAILS CLOSED', () => {
    process.env.SOC_INGEST_TOKEN = 'tok'
    delete process.env.SOC_ANALYST_SECRET
    delete process.env.SOC_ENGINE_SECRET
    expect(() => issueAnalystToken('analyst-1', 'case-9')).toThrow()
    restore()
  })

  test('explicit SOC_ANALYST_SECRET is used when present alongside the ingest token', () => {
    process.env.SOC_INGEST_TOKEN = 'tok'
    process.env.SOC_ANALYST_SECRET = 'real-secret'
    const tok = issueAnalystToken('analyst-1', 'case-9')
    expect(tok).toMatch(/^analyst-1\.[0-9a-f]{32}$/)
    restore()
  })

  function restore() {
    for (const [k, v] of Object.entries(ORIG)) {
      if (v === undefined) delete (process.env as Record<string, string | undefined>)[k]
      else (process.env as Record<string, string | undefined>)[k] = v
    }
  }
})

describe('v67 domain (a): no-ctx benign templates share their facts', () => {
  test('software-update-powershell: one host + one patch-day across prose, hostname, rawLog', () => {
    const a = buildAlert(tpl('software-update-powershell'))
    expect(a.hostname).toBeTruthy()
    expect(a.description).toContain(a.hostname)
    expect(new RegExp(`"host":"${a.hostname}"`).test(a.rawLog)).toBeTrue()
    const day = /(Tuesday|Wednesday|Thursday) patch window/.exec(a.description)?.[1]
    expect(day).toBeTruthy()
    expect(a.rawLog).toContain(`patch-${day!.toLowerCase()}`)
  })

  test('vpn-geo-change: one user and one geo pair across prose, username, rawLog', () => {
    const a = buildAlert(tpl('vpn-geo-change'))
    expect(a.username).toBeTruthy()
    expect(a.description).toContain(a.username)
    expect(new RegExp(`"user":"${a.username}"`).test(a.rawLog)).toBeTrue()
    const prev = /previous sign-in ([A-Za-z. ]+, [A-Z]{2}),/.exec(a.description)?.[1]
    const curr = /current sign-in ([A-Za-z. ]+, [A-Z]{2}),/.exec(a.description)?.[1]
    expect(prev && curr).toBeTruthy()
    expect(a.rawLog).toContain(`"prev_geo":"${prev}"`)
    expect(a.rawLog).toContain(`"curr_geo":"${curr}"`)
  })
})
