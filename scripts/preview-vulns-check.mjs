#!/usr/bin/env node
// ============================================================
// preview-vulns-check.mjs — v254 authed render smoke.
// Signs up a throwaway account through the REAL /signup flow
// (works against whatever DATABASE_URL the server resolved),
// walks to the #/vulns findings view, waits for the DataTable
// (deferred search input), opens an inspection drawer, saves
// screenshots to RENDER_OUT (default /tmp/render) and reports
// console/page errors. Exit 0 = the table rendered clean.
//
// Usage: node scripts/preview-vulns-check.mjs   (dev server on :3000)
// Env:   PREVIEW_BASE (default http://127.0.0.1:3000)
//        RENDER_OUT   (default /tmp/render)
// ============================================================
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'

const BASE = process.env.PREVIEW_BASE ?? 'http://127.0.0.1:3000'
const OUT = process.env.RENDER_OUT ?? '/tmp/render'
mkdirSync(OUT, { recursive: true })

const errors = []
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })

const email = `ui-check-${Date.now()}@example.test`
const pw = 'ui-check-pass-123456'
const summary = { base: BASE, email, steps: [] }

try {
  // 1. sign up through the real form (generic fill: email/password typed,
  //    anything else gets a text value, so extra fields never block us)
  await page.goto(BASE + '/signup', { waitUntil: 'networkidle' })
  for (const inp of await page.locator('input').all()) {
    const t = (await inp.getAttribute('type')) ?? 'text'
    if (t === 'email') await inp.fill(email)
    else if (t === 'password') await inp.fill(pw)
    else if (t === 'text' || t === '') await inp.fill('UI Check')
  }
  await Promise.all([
    page.waitForURL((u) => !String(u).includes('signup'), { timeout: 30000 }).catch(() => null),
    page.click('button[type="submit"]').catch(() => page.keyboard.press('Enter')),
  ])
  // 2. wait for the app shell (any data-view nav button; attached is enough —
  //    a collapsed sidebar rail still leaves the buttons non-"visible" to
  //    Playwright's strict visibility rule)
  await page.waitForSelector('[data-view]', { state: 'attached', timeout: 30000 })
  await page.waitForLoadState('networkidle').catch(() => null)
  summary.steps.push('signed up + app shell mounted')

  // 3. open the Vulnerability Management module via its nav button, then
  //    its Findings tab (the view opens on Overview by default — the
  //    DataTable only mounts inside Findings)
  const searchSel = 'input[aria-label="Search Vulnerability findings"]'
  await page.locator('[data-view="vulns"]').first().click({ timeout: 15000 })
    .catch(() => page.goto(BASE + '/#/vulns', { waitUntil: 'load', timeout: 30000 }))
  const tabBtn = page.getByRole('tab', { name: 'Findings' })
  let tabHit = await tabBtn.waitFor({ state: 'visible', timeout: 25000 }).then(() => true, () => false)
  if (tabHit) {
    await tabBtn.first().click().catch(() => null)
  } else {
    const alt = page.locator('button:has-text("Findings")').first()
    tabHit = await alt.waitFor({ state: 'visible', timeout: 10000 }).then(() => true, () => false)
    if (tabHit) await alt.click().catch(() => null)
  }
  summary.steps.push(tabHit ? 'opened the Findings tab' : 'Findings tab not found — searching anyway')
  await page.waitForSelector(searchSel, { timeout: 45000 })
  summary.steps.push('vulns findings view mounted (DataTable search input present)')

  // 4. inventory the table surface
  await page.waitForTimeout(800)
  const rows = await page.locator('table[aria-label="Vulnerability findings"] tbody tr').count()
  const chips = await page.locator('[role="group"][aria-label="Severity"] button').count()
  await page.screenshot({ path: `${OUT}/vulns-table.png`, fullPage: false })
  summary.rows = rows
  summary.severityChips = chips
  summary.steps.push(`table rendered: ${rows} body rows, ${chips} severity chips`)

  // 5. open the first inspection drawer
  const exp = page.locator('button[aria-label="Expand row details"]').first()
  if ((await exp.count()) > 0) {
    await exp.click()
    await page.waitForSelector(".dt-drawer[data-open='true']", { state: 'attached', timeout: 8000 })
    await page.waitForTimeout(500)
    await page.screenshot({ path: `${OUT}/vulns-drawer.png`, fullPage: false })
    const fields = await page.locator(".dt-drawer[data-open='true'] .grid > div").count()
    summary.drawerFields = fields
    summary.steps.push(`inspection drawer opened: ${fields} detail fields`)
  } else {
    summary.steps.push('no expandable rows (empty estate) — drawer not exercised')
  }
} catch (e) {
  errors.push('flow: ' + e.message)
  await page.screenshot({ path: `${OUT}/vulns-error.png`, fullPage: false }).catch(() => null)
} finally {
  summary.errors = errors
  writeFileSync(`${OUT}/vulns-summary.json`, JSON.stringify(summary, null, 2))
  console.log(JSON.stringify(summary, null, 2))
  await browser.close()
}
process.exit(errors.length ? 1 : 0)
