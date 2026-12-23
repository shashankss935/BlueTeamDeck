import { chromium } from 'playwright'
const EXE = '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell'
const browser = await chromium.launch({ executablePath: EXE })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.addInitScript(() => { try { localStorage.setItem('soc-tour-done', '1') } catch {} })
const page = await ctx.newPage()
await page.goto('http://localhost:3000/#/vuln', { waitUntil: 'domcontentloaded', timeout: 90000 })
await page.waitForTimeout(12000)
const info = await page.evaluate(() => ({
  tour: !!document.querySelector('[class*="tour" i]'),
  recharts: document.querySelectorAll('.recharts-wrapper').length,
  headings: Array.from(document.querySelectorAll('h1,h2,h3')).slice(0, 8).map((h) => h.textContent.trim()),
  text: document.body.innerText.slice(0, 400),
}))
console.log(JSON.stringify(info, null, 1))
await browser.close()
