import { chromium } from 'playwright'
const EXE = '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell'
const browser = await chromium.launch({ executablePath: EXE })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.addInitScript(() => { try { localStorage.setItem('soc-tour-done', '1') } catch {} })
const page = await ctx.newPage()
for (const r of ['#/command', '#/vuln']) {
  await page.goto(`http://localhost:3000/${r}`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.waitForTimeout(6000)
  const info = await page.evaluate(() => ({
    hash: location.hash,
    h1: document.querySelector('h1')?.textContent?.slice(0, 60) || null,
    h2s: Array.from(document.querySelectorAll('h2')).slice(0, 6).map((x) => x.textContent.trim().slice(0, 40)),
    recharts: document.querySelectorAll('.recharts-wrapper').length,
    mainText: document.querySelector('main')?.innerText?.slice(0, 200) || '(no main)',
  }))
  console.log(r, JSON.stringify(info, null, 1))
}
await browser.close()
