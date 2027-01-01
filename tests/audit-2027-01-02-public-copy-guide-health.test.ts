// ============================================================
// AUDIT 2027-01-02 (fix piece 2) — public copy / Identity Vault
// leftovers / Guide missing-signal / health trim regression pins.
// Names only (no module numbers); Guide OFF stays zero-help.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { serverGuideGate } from '../src/lib/soc/server-guide-gate'

const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8')

describe('public copy counts + login contradiction', () => {
  test('landing + metadata say 1,135 templates, never the stale 743', () => {
    const wall = read('src/components/soc/auth-wall.tsx')
    const layout = read('src/app/layout.tsx')
    expect(wall).toContain('1,135 templates')
    expect(wall).not.toContain('743 templates')
    expect(layout).toContain('1,135 alert templates')
    expect(layout).not.toContain('743')
    expect(layout).toContain('https://blueteamdeck.vercel.app')
    expect(layout).not.toContain('http://localhost:3000')
  })

  test('login note no longer contradicts Create account', () => {
    const wall = read('src/components/soc/auth-wall.tsx')
    expect(wall).not.toContain('Seats are invite-only')
    expect(wall).toContain('Create a learner account')
    expect(wall).toContain('expiring guest link')
  })

  test('robots disallows app surfaces and points at the sitemap', () => {
    const robots = read('public/robots.txt')
    expect(robots).toContain('Disallow: /api/')
    expect(robots).toContain('Disallow: /login')
    expect(robots).toContain('Disallow: /signup')
    expect(robots).toContain('Sitemap: https://blueteamdeck.vercel.app/sitemap.xml')
    const sitemap = read('src/app/sitemap.ts')
    expect(sitemap).toContain('/verify')
    expect(sitemap).not.toContain('/login')
    expect(sitemap).not.toContain('/signup')
  })
})

describe('Identity Vault Microsoft leftovers', () => {
  test('auth wall, blades, proxy addresses and download names are clean', () => {
    const wall = read('src/components/soc/auth-wall.tsx')
    expect(wall).toContain("label: 'Identity Vault'")
    expect(wall).not.toContain('Identity & Entra ID')
    const blades = read('src/components/soc/entra-investigation-blades.tsx')
    expect(blades).not.toContain('entra.microsoft.com')
    const panel = read('src/components/soc/entra-investigation-panel.tsx')
    expect(panel).not.toContain('entra.microsoft.com')
    expect(panel).toContain('identity-vault-signins-')
    expect(panel).toContain('identity-vault-case-')
    expect(panel).not.toContain('`entra-')
    const hunt = read('src/components/soc/entra-investigation-hunt.tsx')
    expect(hunt).toContain('identity-vault-kql-results.csv')
    const lib = read('src/lib/soc/shared/entra-investigation.ts')
    expect(lib).not.toContain('onmicrosoft')
    expect(lib).toContain('@corp.example')
    expect(read('src/lib/soc/shared/entra-investigation-siems.ts')).not.toContain('entra.microsoft.com')
  })
})

describe('Guide missing signal', () => {
  test('alert-scoped surfaces fail closed when the signal is missing/unknown', async () => {
    for (const clientMode of [null, undefined, '', 'bogus']) {
      const gate = await serverGuideGate({ clientMode, actor: null, requireSignal: true })
      expect(gate.off).toBe(true)
      expect(gate.mode).toBe('off')
      expect(gate.reason).toBe('missing-signal')
    }
  })

  test('explicit learn/guided still passes; general surfaces keep learner default', async () => {
    expect((await serverGuideGate({ clientMode: 'guided', actor: null, requireSignal: true })).off).toBe(false)
    expect((await serverGuideGate({ clientMode: 'learn', actor: null, requireSignal: true })).off).toBe(false)
    // Voice/interview clients that send no signal must not break.
    const general = await serverGuideGate({ clientMode: null, actor: null })
    expect(general.off).toBe(false)
    expect(general.reason).toBe('learner-default')
  })

  test('guide + ai-assist routes opt in; ai-assist client sends the signal', () => {
    expect(read('src/app/api/soc/guide/route.ts')).toContain('requireSignal: true')
    expect(read('src/app/api/soc/ai-assist/route.ts')).toContain('requireSignal: true')
    expect(read('src/components/soc/triage-tabs.tsx')).toContain('GUIDE_MODE_HEADER]: storedGuideMode()')
  })
})

describe('health trim', () => {
  test('public payload carries no uptime/mode/latency/feed telemetry', () => {
    const health = read('src/app/api/health/route.ts')
    for (const banned of ['uptimeSec', 'dbLatencyMs', 'netFeed', 'intensity']) {
      expect(health).not.toContain(banned)
    }
    expect(health).toContain("status: 'ok'")
    expect(health).toContain('checkedAt')
    expect(health).toContain('serverless-auto-feed') // client engineless probe
  })
})
