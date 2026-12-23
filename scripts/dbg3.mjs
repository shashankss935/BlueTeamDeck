import { chromium } from 'playwright'
const EXE = '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell'
const browser = await chromium.launch({ executablePath: EXE })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.addInitScript(() => { try { localStorage.setItem('soc-tour-done', '1') } catch {} })
const page = await ctx.newPage()
async function open(r) {
  await page.goto(`http://localhost:3000/${r}`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.waitForTimeout(5000)
}
// vulns: chart surface widths by panel title
await open('#/vulns')
const charts = await page.evaluate(() => Array.from(document.querySelectorAll('.recharts-wrapper')).map((w) => {
  const panel = w.closest('.glass-card, section, [class*="rounded"]')
  return { w: Math.round(w.getBoundingClientRect().width), panel: panel?.querySelector('h3,h2,h1,[class*="title"]')?.textContent?.slice(0, 60) || '?' }
}))
console.log('VULNS CHARTS:', JSON.stringify(charts, null, 1))
// mail: list buttons
await open('#/mail')
const mailBtns = await page.evaluate(() => Array.from(document.querySelectorAll('button')).map((b) => b.textContent.trim().slice(0, 60)).filter((t) => t.length > 5).slice(0, 14))
console.log('MAIL BUTTONS:', JSON.stringify(mailBtns, null, 1))
// coldcase
await open('#/coldcase')
const cc = await page.evaluate(() => ({
  text: document.querySelector('main')?.innerText?.slice(0, 300),
  cards: document.querySelectorAll('[data-soc-guide="coldcase.shelf"] > *').length,
}))
console.log('COLDCASE:', JSON.stringify(cc, null, 1))
// playbooks
await open('#/playbooks')
const pb = await page.evaluate(() => ({
  text: document.querySelector('main')?.innerText?.slice(0, 400),
}))
console.log('PLAYBOOKS:', JSON.stringify(pb, null, 1))
// network
await open('#/network')
const net = await page.evaluate(() => ({
  text: document.querySelector('main')?.innerText?.slice(0, 300),
  charts: document.querySelectorAll('.recharts-wrapper').length,
}))
console.log('NETWORK:', JSON.stringify(net, null, 1))
await browser.close()
