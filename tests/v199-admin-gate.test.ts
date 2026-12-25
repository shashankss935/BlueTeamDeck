// ============================================================
// v199 U8 — the reset action is admin-gated when SOC_ADMIN_TOKEN
// is configured (FEATURE_STATUS row: "unauthenticated reset —
// debug risk"). Mirrors tests/v60-auth.test.ts's source-pinning
// style for routes + tests/ingest-auth.test.ts's unit style for
// the extracted gate module.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { adminGateOk, adminTokenConfigured } from '../src/lib/soc/admin-gate'

const req = (token?: string) => ({
  headers: { get: (name: string) => (name === 'x-soc-admin-token' ? (token ?? null) : null) },
})

const LONG = 'a-long-random-admin-token'

describe('v199 U8: the reset admin gate (unit level)', () => {
  test('no configured token → open (single-user training default)', () => {
    delete process.env.SOC_ADMIN_TOKEN
    expect(adminTokenConfigured()).toBeUndefined()
    expect(adminGateOk(req()).ok).toBeTrue()
    expect(adminGateOk(req('anything')).ok).toBeTrue()
  })

  test('configured token → wrong/missing presentation is rejected', () => {
    process.env.SOC_ADMIN_TOKEN = LONG
    expect(adminGateOk(req()).reason).toBe('admin-token-required')
    expect(adminGateOk(req('wrong-token')).ok).toBeFalse()
    expect(adminGateOk(req('short')).ok).toBeFalse()
  })

  test('configured token → correct presentation passes (timing-safe)', () => {
    process.env.SOC_ADMIN_TOKEN = LONG
    expect(adminGateOk(req(LONG)).ok).toBeTrue()
    expect(adminGateOk(req(LONG)).reason).toBeNull()
  })

  test('a configured but too-short token (<8 chars) is treated as unset', () => {
    process.env.SOC_ADMIN_TOKEN = 'short'
    expect(adminTokenConfigured()).toBeUndefined()
    expect(adminGateOk(req()).ok).toBeTrue()
  })
})

describe('v199 U8: the action route wires the gate before resetProgress', () => {
  const src = readFileSync(new URL('../src/app/api/soc/action/route.ts', import.meta.url), 'utf8')

  test('v223: reset is ROLE-gated (ADMIN session; the token gate retired)', () => {
    expect(src).toContain("case 'reset':")
    expect(src).toContain("actor?.role !== 'ADMIN'")
    expect(src).toContain("'admin only'")
    expect(src).toContain('status: 403')
    // the shared admin-token import is GONE from routing
    expect(src).not.toContain('adminGateOk')
  })

  test('reset still calls resetProgress after the gate passes', () => {
    expect(src).toContain('return ship(await resetProgress())')
  })

  test('non-destructive actions are NOT gated (the training box stays usable)', () => {
    // classify/shift/guided-mode stay non-admin actions. v233 wrapped
    // 'classify' in a block for the server-side PROOF gate (not an
    // admin gate); v256 routes the outcome through bank() so the
    // verdict reaches the actor's own profile row — the byte pattern
    // changed again, the invariant did not: classify must carry NO
    // admin-only check, only the proof gate.
    expect(src).toContain("case 'classify': {")
    expect(src).toContain('const r = await classifyAlert(')
    expect(src).toContain("bank('classify'")
    expect(src).toContain('Proof gate: pin evidence on the proof board')
    // no admin gate inside the classify case (the only admin gate is reset)
    const classifyCase = src.slice(src.indexOf("case 'classify':"), src.indexOf("case 'investigate':"))
    expect(classifyCase).not.toContain('ADMIN')
    expect(src).toContain("case 'shift': { const r = await shiftAction(")
  })
})

// always leave the env clean
if (process.env.SOC_ADMIN_TOKEN) delete process.env.SOC_ADMIN_TOKEN
