import { describe, expect, test } from 'bun:test'
import { TEST_COOKIE, ADMIN_COOKIE, fixtureUserId } from './authed'
import { userForRequest } from '../src/lib/soc/auth'

describe('authed fixture smoke', () => {
  test('learner cookie resolves a LEARNER actor', async () => {
    const req = new Request('http://localhost/api/soc/state', { headers: { cookie: TEST_COOKIE } })
    const a = await userForRequest(req)
    expect(a?.role).toBe('LEARNER')
    expect(a?.email).toBe('learner@example.test')
    expect(fixtureUserId('learner')).not.toBe('fixture-user-not-created')
  })
  test('admin cookie resolves an ADMIN actor', async () => {
    const req = new Request('http://localhost/api/soc/state', { headers: { cookie: ADMIN_COOKIE } })
    const a = await userForRequest(req)
    expect(a?.role).toBe('ADMIN')
  })
})
