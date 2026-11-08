// v34 visual verification — Deep Sentinel (navy × cobalt), both themes.
const { chromium } = require('playwright')

const shots = [
  { name: 'v34-dashboard-dark', view: 'Command Center', theme: 'dark' },
  { name: 'v34-dashboard-light', view: 'Command Center', theme: 'light' },
  { name: 'v34-triage-dark', view: 'Alert Triage', theme: 'dark' },
  { name: 'v34-incidents-dark', view: 'Incidents', theme: 'dark' },
  { name: 'v34-hunt-dark', view: 'Threat Hunt', theme: 'dark' },
  { name: 'v34-terminal-dark', view: 'SIEM Terminal', theme: 'dark' },
  { name: 'v34-academy-light', view: 'Academy', theme: 'light' },
  { name: 'v34-career-dark', view: 'Career Progress', theme: 'dark' },
]

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  const base = 'http://localhost:3000'

  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(4000)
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
    }, s.view)
    console.log('nav:', s.view, clicked)
    await page.waitForTimeout(2200)
    await page.screenshot({ path: `/home/z/my-project/scripts/${s.name}.png` })
    console.log('shot:', s.name)
  }

  await browser.close()
  console.log('done')
})()
