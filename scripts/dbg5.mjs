import { chromium } from 'playwright'
const EXE = '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell'
const browser = await chromium.launch({ executablePath: EXE })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.addInitScript(() => { try { localStorage.setItem('soc-tour-done', '1') } catch {} })
const page = await ctx.newPage()
await page.goto('http://localhost:3000/#/coldcase', { waitUntil: 'domcontentloaded', timeout: 90000 })
await page.reload({ waitUntil: 'domcontentloaded', timeout: 90000 })
await page.waitForTimeout(5000)
console.log('locator p[title]:', await page.locator('[data-soc-guide="coldcase.shelf"] p[title]').count())
console.log('locator p:', await page.locator('[data-soc-guide="coldcase.shelf"] p').count())
console.log('locator shelf:', await page.locator('[data-soc-guide="coldcase.shelf"]').count())
console.log('innerHTML head:', (await page.locator('[data-soc-guide="coldcase.shelf"]').first().innerHTML().catch(() => 'N/A')).slice(0, 300))
await browser.close()
