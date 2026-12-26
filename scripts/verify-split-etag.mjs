#!/usr/bin/env node
// 50x-upgrade (Part 1 gate probe) — live browser verification of the
// public/app split + ETag sync against the running standalone server.
//
//   node scripts/verify-split-etag.mjs [port]
//
// Proves:
//   1. Anonymous `/` renders the LANDING (RangeMark + Sign in) and never
//      pulls a shell chunk in its initial document.
//   2. Signed-in `/` boots the WORKSPACE through the dynamic gate
//      (module rail + Alert Triage entry rendered, store hydrated).
//   3. /api/soc/state answers 200 with an ETag, then 304 on If-None-Match.
//   4. Login page renders the form for anonymous browsers.
import { chromium } from 'playwright'

const PORT = process.argv[2] || '3111'
const BASE = `http://localhost:${PORT}`
let failures = 0
const ok = (name, cond, detail = '') => {
  if (cond) console.log(`(pass) ${name}${detail ? ' — ' + detail : ''}`)
  else { failures++; console.log(`(fail) ${name}${detail ? ' — ' + detail : ''}`) }
}

const browser = await chromium.launch()
try {
  // ---- 1. anonymous landing ----
  const anon = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const ap = await anon.newPage()
  const anonChunks = []
  ap.on('response', (r) => { if (r.url().includes('/_next/static/chunks/')) anonChunks.push(r.url()) })
  await ap.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 30000 })
  const landing = await ap.content()
  ok('anonymous / shows the landing', /Log in|Create account|hands-on SOC training/i.test(landing))
  ok('anonymous / has NO workspace rail', !(await ap.locator('text=Alert Triage').count()) || !(await ap.locator('nav').count()))
  const shellChunkHits = anonChunks.filter((u) => /2d9e7cde|dfd4ed34|eabf37ac/.test(u))
  ok('anonymous / never fetches the shell chunk', shellChunkHits.length === 0, `${anonChunks.length} chunks fetched`)
  // login page
  await ap.goto(`${BASE}/login`, { waitUntil: 'networkidle', timeout: 30000 })
  ok('anonymous /login shows the form', (await ap.locator('input[type=password]').count()) > 0)
  await anon.close()

  // ---- 2. signed-in workspace through the dynamic gate ----
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  const consoleErrors = []
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  // register+login via API for a fresh deterministic learner
  const uname = `splitprobe${Date.now() % 100000}`
  await fetch(`${BASE}/api/soc/auth`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'register', identifier: uname, password: 'Split-Probe-1!x', displayName: 'Split Probe' }),
  })
  const loginR = await fetch(`${BASE}/api/soc/auth`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'login', identifier: uname, password: 'Split-Probe-1!x' }),
  })
  const loginJ = await loginR.json().catch(() => null)
  const cookie = loginR.headers.get('set-cookie')?.split(';')[0] ?? ''
  ok('probe learner can log in', !!loginJ?.ok && !!cookie)
  await ctx.addCookies([{ name: cookie.split('=')[0], value: cookie.split('=').slice(1).join('='), url: BASE }])
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: 30000 })
  // the dynamic shell needs a beat to download + boot the store — the rail
  // renders `button[data-view=triage]`; the FIRST match can sit in a
  // viewport-hidden nav (mobile bottom bar), so wait for ANY visible one.
  await page.locator('button[data-view="triage"]').filter({ visible: true }).first().waitFor({ timeout: 45000 })
  ok('signed-in / boots the workspace rail (Alert Triage visible)', true)
  // Wait for the HomeView module content (the last lazy piece) — poll until
  // innerText exceeds the empty-shell threshold (rail + chrome alone is
  // ~1–2 KB; the loaded module takes it well past 3.5 KB).
  let wsReady = false
  for (let i = 0; i < 20; i++) {
    const len = await page.evaluate(() => document.body.innerText.length)
    if (len > 3500) { wsReady = true; break }
    await page.waitForTimeout(500)
  }
  ok('signed-in workspace renders module content', wsReady)
  // Engine 502/503 on the /engine/ proxy is the HONEST no-engine marker
  // (this probe serves standalone without the companion engine) — filter it.
  const realErrors = consoleErrors.filter((e) => !/\/engine\/|502|503|net::ERR/i.test(e))
  ok('zero app console errors on signed-in boot (engine-absent 502/503 excluded)',
    realErrors.length === 0, realErrors.slice(0, 2).join(' | ') || 'clean')

  // ---- 3. ETag/304 on /api/soc/state ----
  const r1 = await fetch(`${BASE}/api/soc/state`, { headers: { cookie } })
  const etag = r1.headers.get('etag')
  const raw1 = await r1.text()
  ok('state returns an ETag', !!etag, etag ?? 'absent')
  const r2 = await fetch(`${BASE}/api/soc/state`, { headers: { cookie, 'if-none-match': etag ?? '' } })
  ok('unchanged state answers 304', r2.status === 304, `status=${r2.status} bytes=${(await r2.text()).length}`)
  const r3 = await fetch(`${BASE}/api/soc/state`, { headers: { cookie, 'if-none-match': '"stale-tag"' } })
  ok('stale tag gets full 200 again', r3.status === 200, `status=${r3.status}`)
  const raw3 = await r3.text()
  ok('200 payload size sane', raw3.length > 1000 && raw3.length < 500000, `${raw3.length} bytes`)
  void raw1
  await ctx.close()
} finally {
  await browser.close()
}
console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAIL`)
process.exit(failures === 0 ? 0 : 1)
