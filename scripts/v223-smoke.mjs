#!/usr/bin/env bun
// ============================================================
// v223-smoke.mjs — v223 AUTH WALL runtime smoke (local standalone).
//
// Boots the freshly-built standalone server (PORT 3199) and probes
// the wall over real HTTP — the layer the handler-level test suite
// cannot see: cookies, the proxy header set, page rendering, the
// server-side boundary on / and /login, honest provider states.
//
// Exit 0 = every probe PASS; 1 = any FAIL. Throwaway account uses a
// reserved-domain fake; the serverless seed fallback copies the db,
// so the probe user lands in a temp copy, never in db/custom.db.
// ============================================================
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const BASE = 'http://127.0.0.1:3199'
const PORT = 3199
const results = []

function record(name, ok, detail = '') {
  results.push({ name, ok, detail })
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

async function waitFor(tries = 90, gapMs = 1000) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(`${BASE}/api/soc/auth`, { signal: AbortSignal.timeout(3000) })
      if (res.status) return true
    } catch { /* booting */ }
    await new Promise((r) => setTimeout(r, gapMs))
  }
  return false
}

// ---- boot the standalone production server ----
const SERVER = join(process.cwd(), '.next', 'standalone', 'server.js')
if (!existsSync(SERVER)) {
  console.error('[smoke] FATAL: .next/standalone/server.js missing — run the build first')
  process.exit(1)
}
const child = spawn('bun', ['--smol', SERVER], {
  cwd: process.cwd(),
  env: { ...process.env, PORT: String(PORT), HOSTNAME: '127.0.0.1', NODE_ENV: 'production', DATABASE_URL: '' },
  stdio: 'ignore', detached: true,
})
child.unref()

let exitCode = 1
try {
  if (!(await waitFor())) throw new Error('standalone server never answered on :3199')
  console.log('[smoke] server up — probing the wall…\n')

  const rnd = Math.random().toString(36).slice(2, 10)
  const email = `smoke_${rnd}@example.test`
  const pw = 'smoke-pass-12345'

  // ---- public pages ----
  {
    const r = await fetch(`${BASE}/`)
    const html = await r.text()
    record('GET / anonymous → 200 landing (server wall)', r.status === 200)
    record('landing names the product + both entry doors',
      html.includes('BlueTeamDeck') && html.includes('Log in') && html.includes('Create account'), '')
    record('landing module teaser present (21 workspaces)', html.includes('The 21 workspaces'))
    record('landing leaks NO app chrome/data (no store boot, no queue)',
      !html.includes('Continue where you left off') && !html.includes('data-queue') && !html.includes('"alerts"'))
  }
  {
    const r = await fetch(`${BASE}/login`)
    const html = await r.text()
    record('GET /login → 200 login view', r.status === 200 && html.includes('Log in'))
    record('unconfigured providers honestly absent (no Continue with Google button)',
      !html.includes('Continue with Google</button') && !html.includes('/api/auth/google/start"'))
  }
  {
    const r = await fetch(`${BASE}/signup`)
    record('GET /signup → 200 signup view', r.status === 200)
  }
  {
    const r = await fetch(`${BASE}/verify/does-not-exist`)
    record('GET /verify/<id> stays public (no 401 wall)', r.status !== 401, `status=${r.status}`)
  }

  // ---- security headers (proxy.ts) ----
  {
    const r = await fetch(`${BASE}/login`)
    const h = r.headers
    const csp = h.get('content-security-policy') ?? ''
    record('CSP default-src self', csp.includes("default-src 'self'"))
    record('X-Frame-Options DENY + nosniff + referrer policy',
      h.get('x-frame-options') === 'DENY' && (h.get('x-content-type-options') ?? '') === 'nosniff' && !!h.get('referrer-policy'))
  }

  // ---- public APIs ----
  {
    const r = await fetch(`${BASE}/api/soc/auth`)
    const d = await r.json()
    record('GET /api/soc/auth → 200, user:null, honest provider flags',
      r.status === 200 && d.ok === true && d.user === null && d.providers?.google === false && d.providers?.apple === false)
    const h = await fetch(`${BASE}/api/health`)
    record('GET /api/health → public (no 401)', h.status === 200)
  }

  // ---- the wall on app APIs ----
  {
    const r = await fetch(`${BASE}/api/soc/state`)
    const d = await r.json()
    record('GET /api/soc/state anonymous → 401 sign-in-required, no data',
      r.status === 401 && d.ok === false && /sign in required/i.test(d.error ?? '') && JSON.stringify(d).length < 200)
    const m = await fetch(`${BASE}/api/soc/metrics`)
    record('GET /api/soc/metrics anonymous → 401', m.status === 401)
    const a = await fetch(`${BASE}/api/soc/admin/users`)
    record('GET /api/soc/admin/users anonymous → 401', a.status === 401)
    const e = await fetch(`${BASE}/api/soc/academy/exam?id=easy&mode=cert`)
    record('cert exam anonymous → 401', e.status === 401)
  }

  // ---- signup + session lifecycle ----
  let cookie = ''
  {
    const r = await fetch(`${BASE}/api/soc/auth`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'register', identifier: email, password: pw, displayName: 'Smoke Probe' }),
    })
    const d = await r.json()
    const set = r.headers.get('set-cookie') ?? ''
    cookie = /btd_session=([^;]+)/.exec(set)?.[1] ?? ''
    record('email signup → 201 + LEARNER + httpOnly session cookie',
      r.status === 201 && d.ok === true && d.user?.role === 'LEARNER' && !!cookie && /httponly/i.test(set))
    record('cookie SameSite=Lax + Path=/', /samesite=lax/i.test(set) && /path=\//i.test(set))
  }
  {
    const r = await fetch(`${BASE}/api/soc/auth`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'register', identifier: email, password: pw }),
    })
    const d = await r.json()
    const set = r.headers.get('set-cookie') ?? ''
    record('duplicate signup indistinguishable from success (no leak, no session)',
      r.status === 201 && d.ok === true && d.user === null && !/btd_session=/.test(set))
  }
  {
    const hdr = { cookie: `btd_session=${cookie}` }
    const r = await fetch(`${BASE}/api/soc/state`, { headers: hdr })
    record('GET /api/soc/state with session → 200', r.status === 200)
    const a = await fetch(`${BASE}/api/soc/admin/users`, { headers: hdr })
    record('admin route with LEARNER session → 403', a.status === 403)
  }
  {
    // CSRF: cookie-authenticated state-changing POST with a foreign Origin
    const r = await fetch(`${BASE}/api/soc/action`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: `btd_session=${cookie}`, origin: 'https://evil.example' },
      body: JSON.stringify({ action: 'ping' }),
    })
    const d = await r.json().catch(() => ({}))
    record('cross-origin POST with session cookie → 403', r.status === 403 || /cross-origin|rejected/i.test(d.error ?? d.message ?? ''), `status=${r.status}`)
  }
  {
    const r1 = await fetch(`${BASE}/api/soc/auth`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'login', identifier: email, password: 'wrong-password' }),
    })
    const d1 = await r1.json()
    const r2 = await fetch(`${BASE}/api/soc/auth`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'login', identifier: `ghost_${rnd}@example.test`, password: pw }),
    })
    const d2 = await r2.json()
    record('login errors generic + identical for wrong-password vs unknown-email',
      r1.status === 401 && r2.status === 401 && JSON.stringify(d1) === JSON.stringify(d2), JSON.stringify(d1))
  }
  {
    const r = await fetch(`${BASE}/api/soc/auth`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'login', identifier: email, password: pw }),
    })
    const d = await r.json()
    const set = r.headers.get('set-cookie') ?? ''
    const fresh = /btd_session=([^;]+)/.exec(set)?.[1] ?? ''
    record('email login → 200 + fresh session', r.status === 200 && d.ok === true && !!fresh)
    // logout revokes server-side: the replayed old cookie must die
    const lo = await fetch(`${BASE}/api/soc/auth`, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: `btd_session=${fresh}` },
      body: JSON.stringify({ action: 'logout' }),
    })
    record('logout → 200', lo.status === 200)
    const replay = await fetch(`${BASE}/api/soc/state`, { headers: { cookie: `btd_session=${fresh}` } })
    record('replayed logged-out cookie → 401 (server-side revocation)', replay.status === 401)
  }
  {
    // body cap on the auth surface (4 KiB): an oversized JSON → 413
    const big = 'x'.repeat(8192)
    const r = await fetch(`${BASE}/api/soc/auth`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'login', identifier: big, password: big }),
    })
    record('oversized auth body → 413', r.status === 413, `status=${r.status}`)
  }

  // ---- v224 (PROFILE PAGE + ADMIN CONSOLE): the new surfaces ----
  {
    // anonymous profile API → 401 with no data
    const anonProfile = await fetch(`${BASE}/api/soc/profile`)
    const anonBody = await anonProfile.text()
    record('v224: anonymous profile GET → 401, no data', anonProfile.status === 401 && !anonBody.includes('@'))
    // anonymous admin console → 401
    const anonConsole = await fetch(`${BASE}/api/soc/admin/console?view=learners`)
    record('v224: anonymous admin console GET → 401', anonConsole.status === 401)
  }
  if (cookie) {
    const hdr = { cookie: `btd_session=${cookie}` }
    // learner session: profile GET 200 with full slice + privacy defaults
    const prof = await fetch(`${BASE}/api/soc/profile`, { headers: hdr })
    const profJson = await prof.json().catch(() => null)
    record('v224: learner profile GET → 200 + private defaults',
      prof.status === 200 && profJson?.profile?.privacy?.publicEnabled === false && profJson?.profile?.privacy?.publicSlug === null)
    // learner session: admin console → 403 (server-enforced, every view)
    let all403 = true
    for (const view of ['learners', 'assignments', 'invites', 'analytics', 'system', 'export-learners']) {
      const c = await fetch(`${BASE}/api/soc/admin/console?view=${view}`, { headers: hdr })
      if (c.status !== 403) all403 = false
    }
    const drill = await fetch(`${BASE}/api/soc/admin/console?view=learner&id=x`, { headers: hdr })
    record('v224: LEARNER → admin console 403 on every view + drill-down', all403 && drill.status === 403)
    // rename round-trip
    const rn = await fetch(`${BASE}/api/soc/profile`, {
      method: 'POST', headers: { 'content-type': 'application/json', ...hdr },
      body: JSON.stringify({ action: 'rename', displayName: 'Smoke Learner' }),
    })
    record('v224: rename → 200', rn.status === 200)
    // sharing ON → slug minted; public projection renders without email; OFF → 404 everywhere
    const share = await fetch(`${BASE}/api/soc/profile`, {
      method: 'POST', headers: { 'content-type': 'application/json', ...hdr },
      body: JSON.stringify({ action: 'sharing', enabled: true }),
    })
    const shareJson = await share.json().catch(() => null)
    const slug = shareJson?.slug ?? ''
    record('v224: public sharing ON → opaque slug minted', share.status === 200 && slug.length >= 8, `slug=${slug.slice(0, 4)}…`)
    if (slug) {
      const pub = await fetch(`${BASE}/api/soc/profile/public/${slug}`)
      const pubText = await pub.text()
      record('v224: public projection renders (enabled, no email leak)',
        pub.status === 200 && pubText.includes('"enabled":true') && !pubText.includes(email))
      const pageOn = await fetch(`${BASE}/p/${slug}`)
      record('v224: /p/[slug] HTML page renders 200', pageOn.status === 200)
      const off = await fetch(`${BASE}/api/soc/profile`, {
        method: 'POST', headers: { 'content-type': 'application/json', ...hdr },
        body: JSON.stringify({ action: 'sharing', enabled: false }),
      })
      const gone = await fetch(`${BASE}/api/soc/profile/public/${slug}`)
      const pageGone = await fetch(`${BASE}/p/${slug}`)
      record('v224: sharing OFF kills the link (API 404 + page 404)',
        off.status === 200 && gone.status === 404 && pageGone.status === 404)
    }
    // export → own JSON download, no secrets/ground truth
    const exp = await fetch(`${BASE}/api/soc/profile`, {
      method: 'POST', headers: { 'content-type': 'application/json', ...hdr },
      body: JSON.stringify({ action: 'export' }),
    })
    const expText = await exp.text()
    record('v224: data export → JSON download, no secrets',
      exp.status === 200 && (exp.headers.get('content-disposition') ?? '').includes('attachment')
      && !expText.includes('passwordHash') && !expText.includes('groundTruth'))
    // signed-in / still renders the full app shell
    const home = await fetch(`${BASE}/`, { headers: hdr })
    const homeText = await home.text()
    record('v224: signed-in / renders the app shell', home.status === 200 && homeText.length > 5000)
  }

  {
    // rate limit: flood the auth POST until the throttle answers 429
    let saw429 = false
    for (let i = 0; i < 14 && !saw429; i++) {
      const r = await fetch(`${BASE}/api/soc/auth`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'login', identifier: `flood_${i}_${rnd}@example.test`, password: 'nope-nope-nope' }),
      })
      if (r.status === 429) saw429 = true
    }
    record('auth flood → 429 throttle fires', saw429)
  }
} catch (err) {
  console.error('[smoke] fatal:', err.message)
} finally {
  try { process.kill(-child.pid, 'SIGKILL') } catch { /* already gone */ }
}

const pass = results.filter((r) => r.ok).length
console.log(`\n[smoke] ${pass}/${results.length} PASS`)
exitCode = pass === results.length ? 0 : 1
process.exit(exitCode)
