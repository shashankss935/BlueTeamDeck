import { describe, test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { isLiveCertAttempt, CERT_TIME_LIMIT_SEC, CERT_DEADLINE_GRACE_SEC } from '../src/lib/soc/pbq/exam-shape'

const read = (p: string) => readFileSync(p, 'utf8')
const now = Date.now()
const row = (ageSec: number, mode = 'cert', status = 'open') => ({
  mode, status, startedAt: new Date(now - ageSec * 1000),
})

describe('cert lock vs AI study plan', () => {
  test('live cert window locks, stale open attempt does not', () => {
    expect(isLiveCertAttempt(row(60), now)).toBe(true)
    expect(isLiveCertAttempt(row(CERT_TIME_LIMIT_SEC), now)).toBe(true)
    expect(isLiveCertAttempt(row(CERT_TIME_LIMIT_SEC + CERT_DEADLINE_GRACE_SEC), now)).toBe(true)
    // stale: past deadline+grace — cannot be submitted, must not lock AI forever
    expect(isLiveCertAttempt(row(CERT_TIME_LIMIT_SEC + CERT_DEADLINE_GRACE_SEC + 1), now)).toBe(false)
    expect(isLiveCertAttempt(row(24 * 3600), now)).toBe(false)
    expect(isLiveCertAttempt(row(60, 'practice'), now)).toBe(false)
    expect(isLiveCertAttempt(row(60, 'cert', 'submitted'), now)).toBe(false)
  })

  test('gate uses live check and exposes resume/abandon info', () => {
    const gate = read('src/lib/soc/server-guide-gate.ts')
    expect(gate).toContain('isLiveCertAttempt')
    expect(gate).toContain('certAttempt')
    const ai = read('src/app/api/soc/ai/route.ts')
    expect(ai).toContain('certAttempt: guideGate.certAttempt')
    expect(ai).toContain('abandon it to unlock')
  })

  test('abandon action clears lock as failed submitted attempt', () => {
    const src = read('src/app/api/soc/academy/exam-attempt/route.ts')
    expect(src).toContain("b.action === 'abandon'")
    expect(src).toContain('finishExamAttempt')
    expect(src).toContain('passed: false')
    const view = read('src/components/soc/academy-view.tsx')
    expect(view).toContain('Resume exam')
    expect(view).toContain('Abandon exam')
    expect(view).toContain("action: 'abandon'")
  })
})
