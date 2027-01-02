import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { instantLogout } from '../src/lib/soc/account-scope'

describe('instant logout (optimistic UI, async server revoke)', () => {
  test('navigates synchronously without waiting for a slow server revoke', () => {
    const order: string[] = []
    let resolveFetch: (() => void) | undefined
    const slowFetch = ((_url: string, init?: RequestInit) => {
      order.push(`fetch keepalive=${String(init?.keepalive)}`)
      return new Promise<Response>((resolve) => {
        resolveFetch = () => resolve(new Response('{}'))
      })
    }) as typeof fetch

    const started = instantLogout('/login', {
      fetchFn: slowFetch,
      clearCache: () => order.push('clear'),
      navigate: (href) => order.push(`navigate ${href}`),
    })

    // Server promise is still pending, yet UI already navigated.
    expect(started).toBe(true)
    expect(order).toEqual(['fetch keepalive=true', 'clear', 'navigate /login?loggedOut=1'])
    resolveFetch?.()
  })

  test('double click is ignored while logout is in flight', () => {
    let navigations = 0
    const again = instantLogout('/login', {
      fetchFn: (async () => new Response('{}')) as typeof fetch,
      clearCache: () => {},
      navigate: () => { navigations += 1 },
    })
    expect(again).toBe(false)
    expect(navigations).toBe(0)
  })

  test('every logout surface uses instantLogout, none waits in .finally/await', () => {
    for (const file of [
      'src/components/soc/soc-app.tsx',
      'src/components/soc/profile-view.tsx',
      'src/components/soc/settings-drawer.tsx',
      'src/components/soc/auth-wall.tsx',
      'src/components/soc/academy/account-bar.tsx',
    ]) {
      const src = readFileSync(file, 'utf8')
      expect(src).toContain('instantLogout(')
      expect(src).not.toContain("action: 'logout'")
    }
    const wall = readFileSync('src/components/soc/auth-wall.tsx', 'utf8')
    expect(wall).toContain("params.get('loggedOut') === '1'")
    expect(wall).toContain('currentUser && !justLoggedOut')
  })
})
