// proof shots: intel LIVE/SIM separation + incidents INC-WORKED, both themes
const { chromium } = require('playwright')
const BASE = 'http://127.0.0.1:3000'

;(async () => {
  const browser = await chromium.launch()
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await ctx.newPage()
    await page.addInitScript((t) => { try { localStorage.setItem('theme', t); localStorage.setItem('soc-tour-done', '1') } catch {} }, theme)
    await page.goto(BASE + '/#/intel', { waitUntil: 'load' })
    await page.waitForTimeout(3200)
    await page.screenshot({ path: `/home/z/my-project/download/credit1-run/p0-5-intel-${theme}.png` })
    const simChips = await page.evaluate(() => [...document.querySelectorAll('span')].filter((s) => (s.textContent || '').trim() === 'simulated estate').length)
    console.log(`${theme} intel: ${simChips} "simulated estate" chips`)
    await page.goto(BASE + '/#/incidents', { waitUntil: 'load' })
    await page.waitForTimeout(3200)
    await page.screenshot({ path: `/home/z/my-project/download/credit1-run/p0-6-incidents-${theme}.png` })
    const worked = await page.evaluate(() => {
      const body = document.body.innerText
      return { hasWorked: body.includes('INC-WORKED') || body.includes('Worked example'), hasClosed: body.includes('Closed') }
    })
    console.log(`${theme} incidents:`, JSON.stringify(worked))
    await ctx.close()
  }
  await browser.close()
})().catch((e) => { console.error(e); process.exit(1) })
