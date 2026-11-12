// v39 visual verification — Interview Room with the new mic process.
// Verifies the room renders, a session starts, and the voice-panel UI
// (mic orb, part counter captions) is intact after the recorder rewrite.
const { chromium } = require('playwright')

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  const base = 'http://localhost:3000'

  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(4000)
  await page.evaluate(() => {
    try { localStorage.setItem('soc-tour-done', '1') } catch {}
  })

  // open the Interview view
  const clicked = await page.evaluate(() => {
    const items = [...document.querySelectorAll('aside button, nav button, button')]
    const el = items.find((x) => x.textContent && x.textContent.toLowerCase().includes('interview'))
    if (el) { el.click(); return true }
    return false
  })
  console.log('nav → interview:', clicked)
  await page.waitForTimeout(2500)
  await page.screenshot({ path: '/home/z/my-project/scripts/v39-interview-idle.png' })

  // start an L1 voice panel session (voice panels tab is the default)
  const started = await page.evaluate(() => {
    const items = [...document.querySelectorAll('button')]
    const el = items.find((x) => x.textContent && /begin|start|deep|standard/i.test(x.textContent))
    if (el) { el.click(); return el.textContent.trim() }
    return null
  })
  console.log('start button:', started)
  await page.waitForTimeout(6000)
  await page.screenshot({ path: '/home/z/my-project/scripts/v39-interview-live.png' })

  const state = await page.evaluate(() => document.body.innerText.slice(0, 900))
  console.log('--- room text ---')
  console.log(state)

  console.log('console/page errors:', errors.length ? errors.slice(0, 5) : 'none')
  await browser.close()
  console.log('done')
})()
