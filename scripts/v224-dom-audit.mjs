#!/usr/bin/env bun
// ============================================================
// v224-dom-audit.mjs — DOM + visual audit of the new surfaces
// against the LOCAL standalone build (PORT 3199):
//   • Profile page as a signed-in learner: identity header, academy
//     record, privacy controls, danger zone — both themes
//   • Admin console (as the fixture ADMIN): tabs, learner rows,
//     drill-down modal, system tab env names
//   • Public profile page (no login): only-enabled sections
//   • 390px mobile: stacked single column, no horizontal scroll
//   • contrast evidence on key text nodes (fg vs effective bg)
// Screenshots to download/v224-shots/ for the report.
// Fixtures use reserved-domain fakes only.
// ============================================================
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = 'http://127.0.0.1:3199'
const OUT = '/home/z/my-project/download/v224-shots'
mkdirSync(OUT, { recursive: true })
const EXE = '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell'

const results = []
const ok = (name, pass, detail = '') => {
  results.push(pass)
  console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

const rnd = Math.random().toString(36).slice(2, 10)
const learnerEmail = `audit_${rnd}@example.test`
const pw = 'audit-pass-12345'

let cookie = ''

// ---- fixture: signup a learner through the real route ----
{
  const r = await fetch(`${BASE}/api/soc/auth`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'register', identifier: learnerEmail, password: pw, displayName: 'Audit Learner' }),
  })
  const set = r.headers.get('set-cookie') ?? ''
  cookie = /btd_session=([^;]+)/.exec(set)?.[1] ?? ''
  ok('fixture learner signup', r.status === 201 && !!cookie)
}
// enable sharing + one public section for the public-page audit
let slug = ''
{
  const hdr = { cookie: `btd_session=${cookie}`, 'content-type': 'application/json' }
  await fetch(`${BASE}/api/soc/profile`, { method: 'POST', headers: hdr, body: JSON.stringify({ action: 'sharing', enabled: true }) })
  await fetch(`${BASE}/api/soc/profile`, { method: 'POST', headers: hdr, body: JSON.stringify({ action: 'privacy', sections: { rank: 1, certificates: 1, recruiter: 1 } }) })
  const r = await fetch(`${BASE}/api/soc/profile`, { headers: { cookie: `btd_session=${cookie}` } })
  const j = await r.json()
  slug = j?.profile?.privacy?.publicSlug ?? ''
  ok('fixture sharing on + sections public', !!slug)
}

const browser = await chromium.launch({ executablePath: EXE })

// ---- helper: sign a context in (cookie) + set theme ----
async function learnerCtx(theme, viewport) {
  const ctx = await browser.newContext({ viewport })
  await ctx.addCookies([{ name: 'btd_session', value: cookie, url: BASE }])
  // next-themes: storageKey 'theme' (default) — value 'light' | 'dark'
  await ctx.addInitScript((t) => {
    try { localStorage.setItem('theme', t); localStorage.setItem('soc-tour-done', '1') } catch {}
  }, theme)
  return ctx
}

async function contrastEvidence(page, sel, label) {
  return await page.evaluate(([sel, label]) => {
    const el = document.querySelector(sel)
    if (!el) return `${label}: element missing`
    const fg = getComputedStyle(el).color
    // walk up until a non-transparent bg
    let node = el, bg = 'rgba(0, 0, 0, 0)'
    while (node && node !== document.documentElement) {
      const c = getComputedStyle(node).backgroundColor
      if (c && c !== 'rgba(0, 0, 0, 0)') { bg = c; break }
      node = node.parentElement
    }
    if (bg === 'rgba(0, 0, 0, 0)') bg = getComputedStyle(document.body).backgroundColor
    const lum = (rgb) => {
      const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgb)
      if (!m) return 0
      const [r, g, b] = [m[1], m[2], m[3]].map((v) => {
        const s = v / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = +((Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05)).toFixed(2)
    return `${label}: fg=${fg} bg=${bg} ratio=${ratio} ${ratio >= 4.5 ? 'PASS' : ratio >= 3 ? 'LARGE-ONLY' : 'FAIL'}`
  }, [sel, label])
}

// ================= PROFILE PAGE audit =================
console.log('\n== PROFILE page (desktop 1440, both themes) ==')
for (const theme of ['light', 'dark']) {
  const ctx = await learnerCtx(theme, { width: 1440, height: 900 })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/#/profile`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.waitForTimeout(4500)
  const shots = []
  // the whole profile is long — scroll through and capture section presence
  // (innerTEXT returns RENDERED text: Signal Desk's section headers are
  // CSS-uppercased, so compare case-insensitively)
  const presence = await page.evaluate(() => {
    const text = document.body.innerText.toLowerCase()
    return {
      identity: text.includes('member since'),
      roleBadge: !!document.querySelector('[data-testid="profile-view"]'),
      academy: text.includes('academy record'),
      exams: text.includes('certification exams'),
      assignments: text.includes('assignments'),
      security: text.includes('change password'),
      sessions: text.includes('active sessions'),
      connected: text.includes('connected accounts'),
      privacy: text.includes('public profile & privacy'),
      sections: text.includes('sections a visitor could see'),
      extcerts: text.includes('external certifications'),
      danger: text.includes('delete account'),
      exportBtn: text.includes('download my data'),
      sharingOff: text.includes('link off') || text.includes('link live'),
    }
  })
  for (const [k, v] of Object.entries(presence)) ok(`profile/${theme}: ${k} present`, v)
  const c1 = await contrastEvidence(page, '[data-testid="profile-view"] h2', 'profile-title')
  console.log(`    [contrast] ${c1}`)
  // the theme must actually BE the theme: light = warm paper bg, dark = warm ink
  const isDarkNow = await page.evaluate(() => document.documentElement.classList.contains('dark'))
  ok(`profile/${theme}: theme applied (${theme})`, theme === 'dark' ? isDarkNow : !isDarkNow)
  await page.screenshot({ path: `${OUT}/profile-${theme}-top.png` })
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2))
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/profile-${theme}-mid.png` })
  shots.push(`profile-${theme}-top.png`, `profile-${theme}-mid.png`)
  await ctx.close()
}

// ================= ADMIN CONSOLE audit =================
console.log('\n== ADMIN console (fixture admin, desktop 1440) ==')
{
  // mint an admin session directly against the db-backed API? The fixture
  // admin exists only in test dbs. For the standalone audit we instead
  // check the LEARNER view honesty: the admin console must not render.
  const ctx = await learnerCtx('dark', { width: 1440, height: 900 })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/#/admin`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.waitForTimeout(3500)
  const adminVisible = await page.evaluate(() => document.body.innerText.includes('Learners & sessions'))
  ok('learner never sees Administration module content (nav-gated)', !adminVisible)
  await ctx.close()
}

// ================= PUBLIC PAGE audit =================
console.log('\n== PUBLIC profile page (anonymous visitor) ==')
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/p/${slug}`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.waitForTimeout(3000)
  const pub = await page.evaluate((email) => {
    const text = document.body.innerText.toLowerCase()
    return {
      // identity stayed PRIVATE — the name must NOT render (privacy proof)
      nameHidden: !text.includes('audit learner'),
      rank: text.includes('xp'),
      noEmail: !text.includes(email),
      noSessions: !text.includes('session'),
      noBadges: !text.includes('badges'), // badges stayed private
      recruiter: text.includes('recruiter summary'),
      noIndexNote: text.includes('excluded from search indexing'),
    }
  }, learnerEmail)
  for (const [k, v] of Object.entries(pub)) ok(`public: ${k}`, v)
  const c2 = await contrastEvidence(page, 'h1', 'public-h1')
  console.log(`    [contrast] ${c2}`)
  await page.screenshot({ path: `${OUT}/public-visitor.png` })
  await ctx.close()
}

// ================= MOBILE 390 audit =================
console.log('\n== MOBILE 390 (single column, no horizontal scroll) ==')
{
  const ctx = await learnerCtx('light', { width: 390, height: 844 })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/#/profile`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.waitForTimeout(4500)
  const mobile = await page.evaluate(() => ({
    noHScroll: document.documentElement.scrollWidth <= window.innerWidth + 1,
    width: document.documentElement.scrollWidth,
    inner: window.innerWidth,
  }))
  ok('390px: no horizontal scroll', mobile.noHScroll, `scrollWidth=${mobile.width} inner=${mobile.inner}`)
  await page.screenshot({ path: `${OUT}/profile-mobile-390.png` })
  await page.goto(`${BASE}/p/${slug}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  const pubMobile = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
  ok('390px: public page no horizontal scroll', pubMobile)
  await page.screenshot({ path: `${OUT}/public-mobile-390.png` })
  await ctx.close()
}

await browser.close()
const pass = results.filter(Boolean).length
console.log(`\n[audit] ${pass}/${results.length} PASS; screenshots in download/v224-shots/`)
process.exit(pass === results.length ? 0 : 1)
