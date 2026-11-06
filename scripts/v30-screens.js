// v30 visual verification — screenshot the five new UI surfaces in both themes.
const { chromium } = require('playwright')

const shots = [
  { name: 'daily-card', view: 'dashboard', theme: 'dark' },
  { name: 'coldcase', view: 'coldcase', theme: 'dark' },
  { name: 'interview', view: 'interview', theme: 'dark' },
  { name: 'career-insights', view: 'career', theme: 'dark' },
  { name: 'triage-confidence', view: 'triage', theme: 'dark' },
  { name: 'daily-card-light', view: 'dashboard', theme: 'light' },
  { name: 'coldcase-light', view: 'coldcase', theme: 'light' },
  { name: 'interview-light', view: 'interview', theme: 'light' },
]

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  const base = 'http://localhost:3000'

  // land once to let the store boot + set theme (networkidle never fires —
  // the app polls continuously by design)
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)

  for (const s of shots) {
    // theme via localStorage before reload
    await page.evaluate((t) => {
      try { localStorage.setItem('theme', t) } catch {}
    }, s.theme)
    await page.goto(`${base}/#${s.view}`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1500)
    // the app is a SPA — nav by clicking the sidebar item
    const clicked = await page.evaluate((label) => {
      const items = [...document.querySelectorAll('nav a, nav button, [aria-current]')]
      const el = items.find((x) => x.textContent && x.textContent.trim().toLowerCase().includes(label.toLowerCase()))
      if (el) { el.click(); return true }
      return false
    }, labelOf(s.view))
    if (!clicked) {
      // fallback: any button with the label anywhere
      await page.evaluate((label) => {
        const el = [...document.querySelectorAll('button')].find((x) => x.textContent && x.textContent.trim().toLowerCase().includes(label.toLowerCase()))
        if (el) el.click()
      }, labelOf(s.view))
    }
    await page.waitForTimeout(1800)
    await page.screenshot({ path: `/home/z/my-project/scripts/v30-${s.name}.png` })
    console.log('shot:', s.name)
  }

  await browser.close()
  console.log('done')
})()

function labelOf(view) {
  return ({
    dashboard: 'Command Center',
    coldcase: 'Cold Cases',
    interview: 'Interview Room',
    career: 'Career Progress',
    triage: 'Alert Triage',
  })[view] ?? view
}
