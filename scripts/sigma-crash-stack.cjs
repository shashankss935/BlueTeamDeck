// Capture the exact Sigma crash stack with source locations.
const { chromium } = require('playwright')
const BASE = 'http://127.0.0.1:3000'

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (e) => {
    console.log('=== PAGEERROR ===')
    console.log(e.stack || String(e))
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('=== CONSOLE ERROR ===\n' + m.text())
  })
  await page.goto(BASE + '/#/sigma', { waitUntil: 'load', timeout: 60000 })
  await page.waitForTimeout(4000)
  const body = await page.evaluate(() => document.body.innerText.slice(0, 300))
  console.log('=== BODY ===\n' + body)
  await browser.close()
})().catch((e) => { console.error(e); process.exit(1) })
