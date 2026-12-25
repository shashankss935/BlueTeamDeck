#!/usr/bin/env node
// ============================================================
// verify-profile-guest-v256.mjs — v256 LIVE click-through
// verification for A.2/A.4/A.5/A.6/A.7 against the real server:
//
//   1. Learner signs up through the REAL /signup form, opens Profile:
//      asserts the Personal-scope banner, Personal workspace record
//      starting at zero, NO shared-floor stats (generated/SLA/
//      lifetime) presented as personal, rail "Personal profile" note.
//      Screenshots: desktop light/dark + mobile.
//   2. Learner enables public sharing (real API) — an anonymous
//      browser sees the read-only showcase with Log in / Create
//      learner account; a SIGNED-IN admin browser on the same URL
//      shows "You are signed in as …" + Continue/Switch (A.5).
//   3. Fixture-admin logs in, opens Administration: console renders,
//      "test fixture accounts … hidden" note (A.7), guest-links tab.
//   4. Admin creates a guest link; a fresh browser redeems it: guest
//      banner ("Guest profile", "Full learner access to check all
//      modules"), certificates honestly blocked for guests (A.6),
//      admin console unreachable for the guest.
//
// Exit 0 = every assertion held. Screenshots → RENDER_OUT.
// Env: PREVIEW_BASE (default http://127.0.0.1:3100), RENDER_OUT
// ============================================================
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'

const BASE = process.env.PREVIEW_BASE ?? 'http://127.0.0.1:3100'
const OUT = process.env.RENDER_OUT ?? '/tmp/render-v256'
mkdirSync(OUT, { recursive: true })

const errors = []
const fails = []
const passes = []
const ok = (name) => { passes.push(name) }
const bad = (name, detail) => { fails.push(`${name}: ${detail ?? ''}`) }

function arm(browser, ctx) {
  ctx.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
}

async function fillAuth(page, email, pw, name) {
  // hydration race guard: fill → verify → refill until React owns the values.
  // The LOGIN identifier input has no type attr (autoComplete="username");
  // the SIGNUP email input is type="email". Handle both.
  await page.waitForSelector('input', { timeout: 20000 })
  const pickSelectors = async () => {
    const emailTyped = await page.locator('input[type="email"]').count()
    return {
      id: emailTyped > 0 ? 'input[type="email"]' : 'input[autocomplete="username"]',
      pw: 'input[type="password"]',
    }
  }
  for (let attempt = 0; attempt < 8; attempt++) {
    const sel = await pickSelectors()
    await page.fill(sel.id, email).catch(() => null)
    await page.fill(sel.pw, pw).catch(() => null)
    // signup display-name field: the remaining typeless/text input
    for (const inp of await page.locator('form input[type="text"], form input:not([type])').all()) {
      const ac = (await inp.getAttribute('autocomplete')) ?? ''
      if (ac !== 'username') await inp.fill(name).catch(() => null)
    }
    await page.waitForTimeout(350)
    const got = await page.evaluate(({ email, pw }) => {
      const inputs = [...document.querySelectorAll('form input')]
      const idEl = inputs.find((i) => i.type === 'email') ?? inputs.find((i) => i.getAttribute('autocomplete') === 'username')
      const pwEl = inputs.find((i) => i.type === 'password')
      return { e: idEl?.value ?? '', p: pwEl?.value ?? '' }
    }, { email, pw })
    if (got.e === email && got.p === pw) break
  }
  await Promise.all([
    page.waitForURL((u) => !String(u).includes('/signup') && !String(u).includes('/login'), { timeout: 30000 }).catch(() => null),
    page.click('button[type="submit"]').catch(() => page.keyboard.press('Enter')),
  ])
  await page.waitForSelector('[data-view]', { state: 'attached', timeout: 30000 })
}

const browser = await chromium.launch()

try {
  // ---------- 1. LEARNER: sign up, open Profile ----------
  const learner = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  arm(browser, learner)
  const lp = await learner.newPage()
  const email = `learner-live-${Date.now()}@example.net`
  const pw = 'LiveLearnerPass-123456'
  await lp.goto(BASE + '/signup', { waitUntil: 'networkidle' })
  await fillAuth(lp, email, pw, 'Live Learner')
  ok('learner signed up through the real form')

  await lp.goto(BASE + '/#/profile', { waitUntil: 'load' })
  await lp.waitForSelector('[data-testid="profile-view"]', { timeout: 30000 })
  await lp.waitForTimeout(1200)
  const bodyText = await lp.evaluate(() => document.body.innerText)

  if (bodyText.includes('Personal — this account only')) ok('Profile shows the Personal-scope banner')
  else bad('Profile personal banner', 'missing "Personal — this account only"')

  if (bodyText.includes('Personal workspace record')) ok('Profile shows the Personal workspace record panel')
  else bad('Personal workspace record', 'panel missing')

  if (bodyText.includes('no verdicts yet on this account')) ok('workspace counters start honest-zero for the new learner')
  else bad('workspace zero', 'expected "no verdicts yet on this account"')

  // shared stats must not be presented AS PERSONAL: the old unlabeled
  // chips/gauges are the leak; the Personal banner NAMING them as the
  // shared floor is the required labelling, so those are allowed.
  const unlabeledLeaks = []
  if (bodyText.includes('generated · lifetime')) unlabeledLeaks.push('generated · lifetime')
  if (/SLA breached/i.test(bodyText)) unlabeledLeaks.push('SLA breached')
  if (/alert rate/i.test(bodyText)) unlabeledLeaks.push('alert rate')
  if (unlabeledLeaks.length === 0) ok('Profile presents no unlabeled shared-floor stats (old chips gone; banner labels remain)')
  else bad('Profile shared stats', `unlabeled: ${unlabeledLeaks.join(', ')}`)

  if (bodyText.includes('Personal profile') || bodyText.includes('Personal Academy record')) ok('rail/panels carry Personal labelling')
  else bad('Personal labelling', 'not found')

  await lp.screenshot({ path: `${OUT}/profile-learner-light.png`, fullPage: false })

  // dark theme pass
  await lp.evaluate(() => { try { localStorage.setItem('theme', 'dark') } catch {} })
  await lp.goto(BASE + '/#/profile', { waitUntil: 'load' })
  await lp.waitForSelector('[data-testid="profile-view"]', { timeout: 30000 })
  await lp.waitForTimeout(900)
  const isDark = await lp.evaluate(() => document.documentElement.dataset.theme === 'dark' || document.documentElement.classList.contains('dark'))
  if (isDark) ok('dark theme applied on Profile')
  else bad('dark theme', 'documentElement not marked dark')
  await lp.screenshot({ path: `${OUT}/profile-learner-dark.png`, fullPage: false })
  await lp.evaluate(() => { try { localStorage.setItem('theme', 'light') } catch {} })

  // mobile pass
  const mob = await learner.newPage()
  await mob.setViewportSize({ width: 390, height: 844 })
  await mob.goto(BASE + '/#/profile', { waitUntil: 'load' })
  await mob.waitForSelector('[data-testid="profile-view"]', { timeout: 30000 })
  await mob.waitForTimeout(900)
  const overflow = await mob.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  if (overflow <= 2) ok(`mobile profile: no horizontal overflow (${overflow}px)`)
  else bad('mobile overflow', `${overflow}px horizontal overflow`)
  await mob.screenshot({ path: `${OUT}/profile-learner-mobile.png`, fullPage: false })

  // ---------- 2. PUBLIC PROFILE: opt-in + signed-in visitor flow ----------
  const share = await lp.evaluate(async () => {
    const r = await fetch('/api/soc/profile', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'sharing', enabled: true }) })
    return r.json()
  })
  const profSlice = await lp.evaluate(async () => {
    const r = await fetch('/api/soc/profile', { cache: 'no-store' })
    const j = await r.json()
    return { slug: j.profile?.privacy?.publicSlug ?? null, sections: j.profile?.privacy?.sections }
  })
  if (share.ok && profSlice.slug) ok(`public link Active (slug ${String(profSlice.slug).slice(0, 6)}…)`)
  else bad('public link enable', JSON.stringify(share))

  const anon = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  arm(browser, anon)
  const ap = await anon.newPage()
  await ap.goto(`${BASE}/p/${profSlice.slug}`, { waitUntil: 'networkidle' })
  const anonText = await ap.evaluate(() => document.body.innerText)
  if (anonText.includes('Log in') && anonText.includes('Create learner account')) ok('anonymous visitor gets Log in / Create learner account (no session minted)')
  else bad('anonymous public page', 'missing login/signup buttons')
  if (anonText.includes('does not sign you in')) ok('read-only disclaimer present')
  else bad('public disclaimer', 'missing')
  await ap.screenshot({ path: `${OUT}/public-profile-anon.png`, fullPage: false })

  // signed-in ADMIN visiting the same public link
  const adminEmail = 'admin@example.test'
  const adminPw = 'fixture-admin-pass-12345'
  const adm = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  arm(browser, adm)
  const adp = await adm.newPage()
  await adp.goto(BASE + '/login', { waitUntil: 'networkidle' })
  const hasPanel = await adp.evaluate(() => document.body.innerText)
  await fillAuth(adp, adminEmail, adminPw, 'Admin')
  ok('admin signed in via the real login form')
  await adp.goto(`${BASE}/p/${profSlice.slug}`, { waitUntil: 'networkidle' })
  const adminPubText = await adp.evaluate(() => document.body.innerText)
  if (adminPubText.includes('You are signed in as')) ok('signed-in visitor sees the explicit signed-in state')
  else bad('signed-in public state', 'missing "You are signed in as"')
  if (adminPubText.includes('Continue to my account')) ok('Continue to my account offered (no silent redirect into the admin account)')
  else bad('continue button', 'missing')
  if (adminPubText.includes('Switch account')) ok('Switch account offered')
  else bad('switch button', 'missing')
  await adp.screenshot({ path: `${OUT}/public-profile-signedin-admin.png`, fullPage: false })

  // ---------- 3. ADMIN CONSOLE ----------
  await adp.goto(BASE + '/', { waitUntil: 'networkidle' })
  // wait for the DESKTOP rail (the first raw [data-view] match is the
  // hidden mobile tab-bar button, which never becomes visible at 1280px)
  await adp.locator('aside [data-view]').first().waitFor({ state: 'visible', timeout: 30000 })
  await adp.waitForTimeout(1000)
  // hydration-safe navigation: click Administration, wait for the console
  // tabs, retry the click if the app was still booting
  let tabsSeen = false
  for (let attempt = 0; attempt < 5 && !tabsSeen; attempt++) {
    const adminBtns = adp.locator('[data-view="admin"]')
    for (let i = 0; i < await adminBtns.count(); i++) {
      if (await adminBtns.nth(i).isVisible().catch(() => false)) {
        await adminBtns.nth(i).click({ timeout: 15000 }).catch(() => null)
        break
      }
    }
    tabsSeen = await adp
      .locator('[role="tab"]:has-text("Guest links")')
      .first()
      .waitFor({ state: 'visible', timeout: 6000 })
      .then(() => true, () => false)
  }
  if (tabsSeen) ok('admin console opened with its tab rail')
  else bad('admin console tabs', 'Guest links tab never appeared')
  await adp.waitForTimeout(1500)
  const adminText = await adp.evaluate(() => document.body.innerText)
  if (adminText.includes('Admin console')) ok('admin console renders for the admin')
  else bad('admin console', 'title missing')
  const hiddenNote = await adp.locator('[data-testid="fixtures-hidden-note"]').count()
  if (hiddenNote > 0) ok('fixture-accounts hidden note shown (A.7)')
  else bad('fixtures note', 'not rendered')
  if (/guest links/i.test(adminText)) ok('guest-links tab present')
  else bad('guest links tab', 'missing')
  await adp.screenshot({ path: `${OUT}/admin-console.png`, fullPage: false })

  // ---------- 4. GUEST LINK ----------
  const guestLink = await adp.evaluate(async () => {
    const r = await fetch('/api/soc/admin/console', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'guest-link-create', label: 'live-check', maxUses: 1, expiresInHours: 168 }) })
    return r.json()
  })
  if (guestLink.ok && guestLink.url) ok(`guest link created (${guestLink.url.slice(0, 30)}…)`)
  else bad('guest link create', JSON.stringify(guestLink))

  const gctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  arm(browser, gctx)
  const gp = await gctx.newPage()
  await gp.goto(BASE + guestLink.url, { waitUntil: 'load' })
  // the redeem 302 may target the localhost alias while the session
  // cookie is host-only for 127.0.0.1 — return to the cookie's origin
  // so the guest session actually mounts
  await gp.goto(BASE + '/#/home', { waitUntil: 'load' })
  await gp.waitForSelector('[data-view]', { state: 'attached', timeout: 30000 })
  await gp.waitForTimeout(1500)
  const guestText = await gp.evaluate(() => document.body.innerText)
  if (guestText.includes('Guest profile')) ok('guest banner: labelled Guest')
  else bad('guest banner', 'missing "Guest profile" label')
  if (guestText.includes('Full learner access to check all modules')) ok('guest banner: full-access wording (A.6 default)')
  else bad('guest full access', 'missing banner text')
  if (/Expires/.test(guestText)) ok('guest banner: expiry shown')
  else bad('guest expiry', 'missing')
  const certs = await gp.evaluate(async () => {
    const r = await fetch('/api/soc/certificates', { cache: 'no-store' })
    return { status: r.status, body: await r.json() }
  })
  if (certs.body?.guest === true || String(certs.body?.message ?? '').includes('guest')) ok('guest certificates honestly blocked (temporary profile)')
  else bad('guest certs', JSON.stringify(certs).slice(0, 120))
  const adminWall = await gp.evaluate(async () => {
    const r = await fetch('/api/soc/admin/console?view=learners', { cache: 'no-store' })
    return r.status
  })
  if (adminWall === 403) ok('guest → admin console API is 403 (role wall)')
  else bad('guest admin wall', `status ${adminWall}`)
  await gp.screenshot({ path: `${OUT}/guest-banner.png`, fullPage: false })
  await gp.evaluate(() => { try { localStorage.setItem('theme', 'dark') } catch {} })
  await gp.goto(BASE + '/#/profile', { waitUntil: 'load' })
  await gp.waitForSelector('[data-testid="profile-view"]', { timeout: 30000 })
  await gp.waitForTimeout(900)
  await gp.screenshot({ path: `${OUT}/guest-profile-dark.png`, fullPage: false })
  const guestProfileText = await gp.evaluate(() => document.body.innerText)
  if (guestProfileText.includes('Guest') && guestProfileText.includes('Personal — this account only')) ok('guest Profile: Personal labelling + Guest role chip')
  else bad('guest profile', 'labels missing')
} catch (e) {
  bad('flow', e.message)
} finally {
  const summary = { base: BASE, passes, fails, consoleErrors: errors }
  writeFileSync(`${OUT}/live-summary.json`, JSON.stringify(summary, null, 2))
  console.log(JSON.stringify(summary, null, 2))
  await browser.close()
  process.exit(fails.length || errors.length ? 1 : 0)
}
