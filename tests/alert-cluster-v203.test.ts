// ============================================================
// CyberRange SOC — v203 alert repeat-cluster tests (bun:test)
// The queue's noise signature: the same detection on the same
// entity firing again gets a repeatCount chip. Server-side
// fingerprint, view-safe derived count:
//   1. Pure fingerprint — template + entity tuple
//   2. ingest counts prior same-cluster alerts (1, 2, 3…)
//   3. Different entity / different template → no cluster
//   4. The count ships through the view contract (no leak field added)
// Run: bun test tests/alert-cluster-v203.test.ts
// ============================================================
import { describe, expect, test } from 'bun:test'
import { ALERT_TEMPLATES, buildAlert } from '@/lib/soc/shared/templates'
import { alertClusterKey, ingestAlert, resetStoreForTests } from '@/lib/soc/store'
import type { EngineAlert } from '@/lib/soc/shared/ids'

resetStoreForTests()

function base(over: Partial<EngineAlert>): EngineAlert {
  const t = ALERT_TEMPLATES.find((x) => x.key === 'password-spray') ?? ALERT_TEMPLATES[0]!
  return { ...buildAlert(t), ...over } as EngineAlert
}

/* ---------------- 1. the pure fingerprint ---------------- */

describe('v203 alertClusterKey', () => {
  test('same template + same entity → same key', () => {
    const a = base({ id: 'ALT-1', templateKey: 'password-spray', hostname: 'dc-01', username: 'jdoe', srcIP: '10.0.0.9' })
    const b = base({ id: 'ALT-2', templateKey: 'password-spray', hostname: 'dc-01', username: 'jdoe', srcIP: '10.0.0.9' })
    expect(alertClusterKey(a)).toBe(alertClusterKey(b))
  })

  test('any single differing component splits the cluster', () => {
    const a = base({ id: 'ALT-1', templateKey: 'ssh-bruteforce', hostname: 'dc-01', username: 'jdoe', srcIP: '10.0.0.9' })
    expect(alertClusterKey({ ...a, templateKey: 'password-spray' } as EngineAlert)).not.toBe(alertClusterKey(a))
    expect(alertClusterKey({ ...a, hostname: 'ws-42' } as EngineAlert)).not.toBe(alertClusterKey(a))
    expect(alertClusterKey({ ...a, username: 'asmith' } as EngineAlert)).not.toBe(alertClusterKey(a))
    expect(alertClusterKey({ ...a, srcIP: '10.9.9.9' } as EngineAlert)).not.toBe(alertClusterKey(a))
  })

  test('a missing templateKey degrades to the alert type (legacy alerts still cluster)', () => {
    const a = base({ id: 'ALT-3', templateKey: undefined, type: 'legacy-thing' })
    expect(alertClusterKey(a)).toContain('legacy-thing')
  })
})

/* ---------------- 2. ingest counting ---------------- */

describe('v203 repeat counting on ingest', () => {
  test('the first alert counts 1, the same cluster again counts 2, 3…', () => {
    const mk = (id: string): EngineAlert => base({ id, templateKey: 'password-spray', hostname: 'dc-01', username: 'jdoe', srcIP: '10.0.0.9' })
    const first = ingestAlert(mk('ALT-101'))
    expect(first.alert.repeatCount).toBe(1)
    const second = ingestAlert(mk('ALT-102'))
    expect(second.alert.repeatCount).toBe(2)
    const third = ingestAlert(mk('ALT-103'))
    expect(third.alert.repeatCount).toBe(3)
  })

  test('a different entity on the same template starts its own cluster', () => {
    ingestAlert(base({ id: 'ALT-201', templateKey: 'password-spray', hostname: 'dc-01', username: 'jdoe', srcIP: '10.0.0.9' }))
    const otherHost = ingestAlert(base({ id: 'ALT-202', templateKey: 'password-spray', hostname: 'ws-42', username: 'jdoe', srcIP: '10.0.0.9' }))
    expect(otherHost.alert.repeatCount).toBe(1)
  })

  test('the same entity under a different detection does not cluster', () => {
    ingestAlert(base({ id: 'ALT-301', templateKey: 'password-spray', hostname: 'dc-01', username: 'jdoe', srcIP: '10.0.0.9' }))
    const other = ingestAlert(base({ id: 'ALT-302', templateKey: 'ssh-bruteforce', hostname: 'dc-01', username: 'jdoe', srcIP: '10.0.0.9' }))
    expect(other.alert.repeatCount).toBe(1)
  })

  test('a re-posted id is idempotent and never inflates the count', () => {
    const a = base({ id: 'ALT-401', templateKey: 'password-spray', hostname: 'dc-01', username: 'jdoe', srcIP: '10.0.0.9' })
    const first = ingestAlert(a)
    const again = ingestAlert(a)
    expect(again.stored).toBe(false)
    // the re-post returns the SAME stored record — identical object, count frozen
    expect(again.alert).toBe(first.alert)
    expect(again.alert.repeatCount).toBe(first.alert.repeatCount)
    // and the next NEW alert in the cluster counts exactly one more
    const next = ingestAlert(base({ id: 'ALT-402', templateKey: 'password-spray', hostname: 'dc-01', username: 'jdoe', srcIP: '10.0.0.9' }))
    expect(next.alert.repeatCount).toBe((first.alert.repeatCount ?? 1) + 1)
  })
})
