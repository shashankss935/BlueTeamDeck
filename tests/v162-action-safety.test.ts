// ============================================================
// BlueTeamDeck SOC Simulator — v161 TEST 4 (V4 §13): action safety.
//
//   • Tier-1 tools validate their shapes and permissions
//   • Tier-2 tools NEVER execute without confirmation
//   • pending confirmations bind sessionId + action + target
//   • a token minted for one action cannot authorize another
//   • expired / replayed / invalid / mismatched ids are rejected
//   • the LLM cannot mint or self-confirm (unknown ids never resolve)
//   • the SIEM schema validator rejects unknown tables and fields
//   • confirm phrases: an explicit yes confirms; a different
//     action's verb does NOT
//
// Pure modules + the confirm store (globalThis map, test-isolated
// by clearConfirmationsForTest). No network, no SDK.
// ============================================================
import { beforeEach, describe, test, expect } from 'bun:test'
import {
  validateToolCall, toolTier, siemQueryValid, unknownSiemTokens,
  TIER1_TOOLS, TIER2_TOOLS, MENTOR_TOOL_NAMES,
} from '../src/lib/soc/mentor/tools'
import {
  createPending, executeConfirmation, isConfirmPhrase, isRejectPhrase,
  clearConfirmationsForTest, CONFIRM_TTL_MS,
} from '../src/lib/soc/mentor/confirmation'

beforeEach(() => { clearConfirmationsForTest() })

describe('v161 Test 4 — tool tiers and validation', () => {
  test('the registry: 5 Tier-1 read-only/visual + 5 Tier-2 state-changing', () => {
    expect(TIER1_TOOLS.map((t) => t.name)).toEqual([
      'highlight_target', 'navigate_module', 'prefill_siem_query', 'run_readonly_siem_query', 'update_step',
    ])
    expect(TIER2_TOOLS.map((t) => t.name)).toEqual([
      'isolate_endpoint', 'disable_account', 'block_indicator', 'submit_verdict', 'close_incident',
    ])
    expect(toolTier('navigate_module')).toBe(1)
    expect(toolTier('isolate_endpoint')).toBe(2)
    expect(toolTier('invented_tool')).toBeNull()
  })

  test('Tier-1 validation: required args enforced, unknown args dropped, enum checked', () => {
    // legal highlight
    const ok = validateToolCall({ tool: 'highlight_target', args: { target: 'mail.headers', reason: 'the auth grid' } })
    expect(ok.ok).toBe(true)
    expect(ok.tier).toBe(1)
    expect(ok.args).toEqual({ target: 'mail.headers', reason: 'the auth grid' })
    // missing required target → rejected with the reason
    const bad = validateToolCall({ tool: 'highlight_target', args: { reason: 'no target' } })
    expect(bad.ok).toBe(false)
    expect(bad.reason).toContain('target')
    // unknown tool rejected outright (never falls into a default)
    expect(validateToolCall({ tool: 'delete_database', args: {} }).ok).toBe(false)
    // navigate enum: a real view passes, an invented one is rejected
    expect(validateToolCall({ tool: 'navigate_module', args: { view: 'triage' } }).ok).toBe(true)
    expect(validateToolCall({ tool: 'navigate_module', args: { view: 'vr-mode' } }).ok).toBe(false)
    // verdict enum (Tier-2 arg-level validation)
    expect(validateToolCall({ tool: 'submit_verdict', args: { target: 'ALR-1', verdict: 'True Positive' } }).ok).toBe(true)
    expect(validateToolCall({ tool: 'submit_verdict', args: { target: 'ALR-1', verdict: 'definitely bad' } }).ok).toBe(false)
  })

  test('the SIEM schema validator rejects unknown tables and fields', () => {
    expect(siemQueryValid('host=ws-fin-22 | stats count by user').ok).toBe(true)
    expect(siemQueryValid('user=jchen src_ip=10.0.3.100').ok).toBe(true)
    expect(siemQueryValid('source=edr severity=High').ok).toBe(true)
    // unknown FIELD
    const badField = siemQueryValid('hostnamex=ws-fin-22')
    expect(badField.ok).toBe(false)
    expect(badField.unknown).toContain('hostnamex')
    // unknown SOURCE (table)
    const badSource = siemQueryValid('source=mainframe')
    expect(badSource.ok).toBe(false)
    expect(badSource.unknown.join(' ')).toContain('source:mainframe')
    expect(unknownSiemTokens('bogusfield=1')).toEqual(['bogusfield'])
  })
})

describe('v161 Test 4 — the two-step confirmation boundary', () => {
  test('a Tier-2 action creates a pending record bound to session+action+target', () => {
    const created = createPending({ sessionId: 'sess-A', action: 'isolate_endpoint', targetId: 'ws-fin-22' })
    expect(created.ok).toBe(true)
    expect(created.record!.action).toBe('isolate_endpoint')
    expect(created.record!.targetId).toBe('ws-fin-22')
    expect(created.record!.sessionId).toBe('sess-A')
    expect(created.record!.expiresAt - created.record!.createdAt).toBe(CONFIRM_TTL_MS)
    // the id is server-minted randomness, never a predictable token
    expect(created.record!.id.length).toBeGreaterThanOrEqual(32)
  })

  test('Tier-1 tools NEVER create pending confirmations (they do not need them)', () => {
    const t1 = createPending({ sessionId: 's', action: 'navigate_module', targetId: 'triage' })
    expect(t1.ok).toBe(false)
    expect(t1.reason).toContain('Tier-1')
    const unknown = createPending({ sessionId: 's', action: 'rm -rf', targetId: 'x' })
    expect(unknown.ok).toBe(false)
  })

  test('valid human confirmation executes exactly once (single-use)', () => {
    const created = createPending({ sessionId: 'sess-A', action: 'isolate_endpoint', targetId: 'ws-fin-22' })
    const id = created.record!.id
    const first = executeConfirmation({ confirmationId: id, sessionId: 'sess-A', action: 'isolate_endpoint', targetId: 'ws-fin-22' })
    expect(first.ok).toBe(true)
    // REPLAY: the consumed token is gone — a second presentation is an unknown id
    const replay = executeConfirmation({ confirmationId: id, sessionId: 'sess-A', action: 'isolate_endpoint', targetId: 'ws-fin-22' })
    expect(replay.ok).toBe(false)
    expect(replay.reason).toMatch(/replayed|unknown/i)
  })

  test('a token minted for ONE action can never authorize ANOTHER', () => {
    const a = createPending({ sessionId: 'sess-A', action: 'isolate_endpoint', targetId: 'ws-fin-22' })
    const b = createPending({ sessionId: 'sess-A', action: 'disable_account', targetId: 'jchen' })
    // present token A against action B → mismatch rejected
    const mismatch = executeConfirmation({ confirmationId: a.record!.id, sessionId: 'sess-A', action: 'disable_account', targetId: 'jchen' })
    expect(mismatch.ok).toBe(false)
    expect(mismatch.reason).toContain('mismatched')
    // token B against its own action still works (the mismatch consumed nothing)
    const own = executeConfirmation({ confirmationId: b.record!.id, sessionId: 'sess-A', action: 'disable_account', targetId: 'jchen' })
    expect(own.ok).toBe(true)
    // cross-target with the SAME action is also a mismatch
    const c = createPending({ sessionId: 'sess-A', action: 'isolate_endpoint', targetId: 'ws-hr-05' })
    const cross = executeConfirmation({ confirmationId: c.record!.id, sessionId: 'sess-A', action: 'isolate_endpoint', targetId: 'ws-fin-22' })
    expect(cross.ok).toBe(false)
  })

  test('expired confirmations are rejected', () => {
    const now = Date.now()
    const created = createPending({ sessionId: 'sess-B', action: 'block_indicator', targetId: '185.22.44.9', now })
    const late = executeConfirmation({
      confirmationId: created.record!.id, sessionId: 'sess-B', action: 'block_indicator',
      targetId: '185.22.44.9', now: now + CONFIRM_TTL_MS + 1000,
    })
    expect(late.ok).toBe(false)
    expect(late.reason).toContain('expired')
  })

  test('the LLM cannot mint or self-confirm: unknown ids never resolve', () => {
    // an id the SERVER never created (model-fabricated) is simply unknown
    const forged = executeConfirmation({ confirmationId: '00000000-0000-4000-8000-000000000000', sessionId: 'sess-C', action: 'isolate_endpoint', targetId: 'ws-x' })
    expect(forged.ok).toBe(false)
    expect(forged.reason).toContain('unknown')
    // empty id is not a confirmation either
    expect(executeConfirmation({ confirmationId: '', sessionId: 'sess-C', action: 'x', targetId: 'y' }).ok).toBe(false)
  })

  test('voice confirmation phrases: explicit yes confirms; hedging does not', () => {
    expect(isConfirmPhrase('yes')).toBe(true)
    expect(isConfirmPhrase('confirm')).toBe(true)
    expect(isConfirmPhrase('yes please')).toBe(true)
    expect(isConfirmPhrase('yeah do it')).toBe(true)
    // a NO is never a confirmation
    expect(isConfirmPhrase('no')).toBe(false)
    expect(isConfirmPhrase('cancel')).toBe(false)
    expect(isConfirmPhrase('wait')).toBe(false)
    expect(isRejectPhrase('nevermind')).toBe(true)
    // a yes that names a DIFFERENT action's verb is not a confirm for THIS one
    expect(isConfirmPhrase('yes block it instead', 'isolate_endpoint')).toBe(false)
    // a yes naming THIS action's verb confirms
    expect(isConfirmPhrase('yes isolate it', 'isolate_endpoint')).toBe(true)
    // plain chatter is neither
    expect(isConfirmPhrase('what is a SIEM')).toBe(false)
  })

  test('a re-request replaces the old pending record (no token pile)', () => {
    const first = createPending({ sessionId: 'sess-D', action: 'block_indicator', targetId: '10.0.0.9' })
    const second = createPending({ sessionId: 'sess-D', action: 'block_indicator', targetId: '10.0.0.9' })
    expect(first.record!.id).not.toBe(second.record!.id)
    // the replaced token is dead
    const old = executeConfirmation({ confirmationId: first.record!.id, sessionId: 'sess-D', action: 'block_indicator', targetId: '10.0.0.9' })
    expect(old.ok).toBe(false)
  })
})

describe('v161 Test 4 — the anchors a highlight may target', () => {
  test('highlight requests validate against the registry (the import-light path)', async () => {
    const { validateHighlightRequest, crossModulePlan } = await import('../src/lib/soc/mentor/anchors')
    expect(validateHighlightRequest({ target: 'mail.headers' }).ok).toBe(true)
    expect(validateHighlightRequest({ target: 'malware.process-tree' }).ok).toBe(true)
    expect(validateHighlightRequest({ target: 'siem.query-editor' }).ok).toBe(true)
    // CSS-selector-shaped nonsense is rejected (fragile selectors forbidden)
    expect(validateHighlightRequest({ target: 'div.card:nth-child(2)' }).ok).toBe(false)
    expect(validateHighlightRequest({ target: 'alerts.queue-item' }).ok).toBe(false) // not registered
    // cross-module: same view → verify+highlight; other view → the full 5-step sequence
    expect(crossModulePlan('alerts.queue', 'triage')!.steps).toEqual(['verify', 'highlight'])
    expect(crossModulePlan('mail.headers', 'triage')!.steps).toEqual(['guide', 'navigate', 'await-mount', 'verify', 'highlight'])
  })
})
