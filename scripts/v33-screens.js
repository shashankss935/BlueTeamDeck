// v33 visual verification — flat-ops pass, both themes, key views.
const { chromium } = require('playwright')

const shots = [
  { name: 'v33-dashboard-dark', view: 'dashboard', theme: 'dark' },
  { name: 'v33-dashboard-light', view: 'dashboard', theme: 'light' },
  { name: 'v33-triage-dark', view: 'triage', theme: 'dark' },
  { name: 'v33-triage-light', view: 'triage', theme: 'light' },
]

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  const base = 'http://localhost:3000'

  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(4000)
  // dismiss the first-visit tour permanently for this capture run
  await page.evaluate(() => {
    try { localStorage.setItem('soc-tour-done', '1') } catch {}
  })

  for (const s of shots) {
    await page.evaluate((t) => {
      try { localStorage.setItem('theme', t) } catch {}
    }, s.theme)
    await page.goto(`${base}/?v=${Date.now()}`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(2500)
    const clicked = await page.evaluate((label) => {
      const items = [...document.querySelectorAll('aside button, nav button, button')]
      const el = items.find((x) => x.textContent && x.textContent.trim().toLowerCase().includes(label.toLowerCase()))
      if (el) { el.click(); return true }
      return false
    }, s.view === 'dashboard' ? 'Command Center' : 'Alert Triage')
    console.log('nav:', s.view, clicked)
    await page.waitForTimeout(2200)
    await page.screenshot({ path: `/home/z/my-project/scripts/${s.name}.png` })
    console.log('shot:', s.name)
  }

  await browser.close()
  console.log('done')
})()
