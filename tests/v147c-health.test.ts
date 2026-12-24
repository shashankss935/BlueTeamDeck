// v147c (audit P0-3) — /api/health contract + supervision self-heal.
import { describe, test, expect } from 'bun:test'
import { GET } from '../src/app/api/health/route'

describe('v147c P0-3: health endpoint', () => {
  test('GET returns 200 + JSON with the supervision fields (public posture)', async () => {
    const res = await GET(new Request('http://localhost/api/health') as never)
    expect(res.status).toBe(200)
    const d = await res.json()
    expect(d.status).toBe('ok')
    expect(typeof d.uptimeSec).toBe('number')
    expect(['up', 'down']).toContain(d.engine)
    expect(typeof d.checkedAt).toBe('string')
  })
})
