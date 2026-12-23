import { chromium } from 'playwright'
const EXE = '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell'
const browser = await chromium.launch({ executablePath: EXE })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.addInitScript(() => { try { localStorage.setItem('soc-tour-done', '1') } catch {} })
const page = await ctx.newPage()
// replicate the verify flow: mail first (with click), then coldcase
await page.goto('http://localhost:3000/#/mail', { waitUntil: 'domcontentloaded', timeout: 90000 })
await page.reload({ waitUntil: 'domcontentloaded', timeout: 90000 })
await page.waitForTimeout(5000)
let msgBtn = null
for (const t of ['Re:', 'Invoice', 'Your', 'Urgent', 'FW:', 'Update', 'Action']) {
  const c = await page.locator(`button:has-text("${t}")`).count()
  if (c > 0) { msgBtn = page.locator(`button:has-text("${t}")`).first(); break }
}
if (msgBtn) { try { await msgBtn.click({ timeout: 10000 }) } catch {} }
await page.waitForTimeout(3500)
await page.goto('http://localhost:3000/#/coldcase', { waitUntil: 'domcontentloaded', timeout: 90000 })
await page.reload({ waitUntil: 'domcontentloaded', timeout: 90000 })
await page.waitForTimeout(5000)
const dump = await page.evaluate(() => ({
  hash: location.hash,
  mainText: document.querySelector('main')?.innerText?.slice(0, 250) || '(none)',
  shelf: !!document.querySelector('[data-soc-guide="coldcase.shelf"]'),
  pTitle: document.querySelectorAll('[data-soc-guide="coldcase.shelf"] p[title]').length,
  loading: document.body.innerText.includes('Opening the archive'),
  empty: document.body.innerText.includes('No cold cases yet'),
}))
console.log(JSON.stringify(dump, null, 1))
await browser.close()
