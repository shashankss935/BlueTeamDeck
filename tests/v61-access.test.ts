// ============================================================
// v61.1 — ACCESS-CONTROL TESTS (post-review security fixes)
// The tier is server-side case state. The client header can only
// DOWNGRADE. Forged elevation must fail on every privileged action.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { canOpenAt, effectiveTier, tierAfterHandoff } from '../src/lib/soc/investigation/access'
import { tierCan, validateHandoff } from '../src/lib/soc/investigation'

describe('v61.1: tier authority lives in the case row, not the request', () => {
  test('analysts always OPEN at L1 — no client-supplied opening tier', () => {
    expect(canOpenAt('analyst', 'L3')).toBe('L1')
    expect(canOpenAt('analyst', 'L2')).toBe('L1')
    expect(canOpenAt('analyst', 'L1')).toBe('L1')
  })

  test('admin/instructor may open at any tier (documented instructional bypass)', () => {
    expect(canOpenAt('admin', 'L3')).toBe('L3')
    expect(canOpenAt('admin', 'L1')).toBe('L1')
  })

  test('FORGED ELEVATION: x-soc-tier:L3 on an L1 case acts as L1', () => {
    expect(effectiveTier('L1', 'L3', 'analyst')).toBe('L1')
    expect(effectiveTier('L1', 'L2', 'analyst')).toBe('L1')
    expect(effectiveTier('L2', 'L3', 'analyst')).toBe('L2')
  })

  test('header DOWNGRADE is allowed (practicing below your case tier)', () => {
    expect(effectiveTier('L2', 'L1', 'analyst')).toBe('L1')
    expect(effectiveTier('L3', 'L1', 'analyst')).toBe('L1')
  })

  test('admin acts at the case tier regardless of header', () => {
    expect(effectiveTier('L1', 'L1', 'admin')).toBe('L1')
    expect(effectiveTier('L3', 'L1', 'admin')).toBe('L3')
  })
})

describe('v61.1: forged headers cannot run privileged TOOLS on an L1 case', () => {
  test('the effective tier (L1) fails the tool matrix for L2/L3 tools', () => {
    // forged L3 header, L1 case => effective L1
    const forged = effectiveTier('L1', 'L3', 'analyst')
    expect(forged).toBe('L1')
    // every privileged tool is denied at that tier
    for (const tool of ['isolate-host', 'reset-account', 'handoff-l3', 'close-case'] as const) {
      expect(tierCan(forged, tool), `L1 must not run ${tool}`).toBe(false)
    }
    // and the L1-allowed tools still work (no lockout)
    for (const tool of ['query', 'evidence-collect', 'block-ip', 'handoff-l2'] as const) {
      expect(tierCan(forged, tool)).toBe(true)
    }
  })

  test('L3 handoff gate also demands evidence — even at a real L2 case tier', () => {
    // the gate layer beneath the tier layer: a caller that DID reach L2
    // legitimately still cannot jump to L3 without citing evidence
    const noEvidence = validateHandoff({ fromTier: 'L2', toTier: 'L3', brief: 'Investigated the phishing-to-C2 chain and found beacon egress; needs forensics.' }, [])
    expect(noEvidence.ok).toBe(false)
    const withEvidence = validateHandoff({ fromTier: 'L2', toTier: 'L3', brief: 'Investigated the phishing-to-C2 chain and found beacon egress; needs forensics.' }, ['evd-1'])
    expect(withEvidence.ok).toBe(true)
  })

  test('tier advances ONLY through the handoff path (tierAfterHandoff is monotonic)', () => {
    expect(tierAfterHandoff('L1', 'L2')).toBe('L2')
    expect(tierAfterHandoff('L1', 'L3')).toBe('L3')
    // a downward "handoff" never lowers the stored tier
    expect(tierAfterHandoff('L3', 'L1')).toBe('L3')
  })
})

describe('v61.1: replay cannot reveal the blueprint mid-case (guard contract)', () => {
  test('replay is a CLOSED-case debrief: the route contract refuses open cases', async () => {
    // the route-level guard is exercised by tests below against the pure
    // contract used in the route; here we pin the contract itself
    const { replayAllowed } = await import('../src/lib/soc/investigation/access')
    // open case => never
    expect(replayAllowed('open')).toBe(false)
    expect(replayAllowed('escalated')).toBe(false)
    // closed => debrief time
    expect(replayAllowed('closed')).toBe(true)
  })
})
