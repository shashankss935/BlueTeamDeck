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
// 1. vulns trend chart width vs path extent
await open('#/vulns')
const trend = await page.evaluate(() => {
  const panels = Array.from(document.querySelectorAll('.glass-card'))
  const p = panels.find((x) => x.textContent.includes('Open exposures — 30 day trend'))
  if (!p) return { found: false }
  const w = p.querySelector('.recharts-wrapper')
  const path = p.querySelector('.recharts-area path')
  const grid = p.querySelector('.recharts-cartesian-grid rect, .recharts-cartesian-grid line')
  const xr = w?.getBoundingClientRect()
  const pr = path?.getBoundingClientRect()
  const gr = grid?.getBoundingClientRect()
  return { found: true, wrapperW: Math.round(xr?.width || 0), pathW: Math.round(pr?.width || 0), gridW: Math.round(gr?.width || 0), pathD: path?.getAttribute('d')?.slice(0, 80) }
})
console.log('TREND:', JSON.stringify(trend, null, 1))
// 2. coldcase fact line
await open('#/coldcase')
const cc = await page.evaluate(() => {
  const shelf = document.querySelector('[data-soc-guide="coldcase.shelf"]')
  const ps = shelf ? shelf.querySelectorAll('p') : []
  return { shelfFound: !!shelf, pCount: ps.length, first3: Array.from(ps).slice(0, 3).map((p) => ({ title: p.getAttribute('title')?.slice(0, 40) || null, text: p.textContent.trim().slice(0, 60) })) }
})
console.log('COLDCASE:', JSON.stringify(cc, null, 1))
// 3. playbooks
await open('#/playbooks')
const pb1 = await page.evaluate(() => ({ text: document.querySelector('main')?.innerText?.slice(0, 500) }))
console.log('PB BEFORE:', JSON.stringify(pb1.text))
// click the first playbook in the library list
const pbBtn = page.locator('button:has-text("Playbook"), li button, .glass-card button').first()
try { await pbBtn.click({ timeout: 8000 }) } catch (e) { console.log('click err', String(e).slice(0, 80)) }
await page.waitForTimeout(3000)
const pb2 = await page.evaluate(() => ({
  nextUp: document.querySelectorAll('span').length,
  text: document.querySelector('main')?.innerText?.slice(0, 500),
  hasNextUpChip: Array.from(document.querySelectorAll('span')).some((s) => s.textContent.trim() === 'next up'),
}))
console.log('PB AFTER:', JSON.stringify({ hasNextUpChip: pb2.hasNextUpChip, text: pb2.text.slice(0, 300) }, null, 1))
await browser.close()
