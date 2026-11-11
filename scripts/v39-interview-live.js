// v39 visual verification — LIVE interview room with the new mic process.
const { chromium } = require('playwright')

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  const base = 'http://localhost:3000'

  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)

  // dismiss tour if present + open interview view
  await page.evaluate(() => {
    try {
      localStorage.setItem('soc-tour-done', '1')
      localStorage.setItem('soc-tour-v3-done', '1')
    } catch {}
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3000)
  // kill any lingering tour overlay
  await page.evaluate(() => {
    document.querySelectorAll('[data-tour], .tour-overlay, [class*="tour"]').forEach((el) => el.remove())
    document.querySelectorAll('button').forEach((b) => { if (/skip|close/i.test(b.textContent || '')) try { b.click() } catch {} })
  })
  await page.evaluate(() => {
    const items = [...document.querySelectorAll('aside button, nav button, button')]
    const el = items.find((x) => x.textContent && x.textContent.toLowerCase().includes('interview'))
    if (el) el.click()
  })
  await page.waitForTimeout(2000)

  // click the real Begin interview button
  const began = await page.evaluate(() => {
    const items = [...document.querySelectorAll('button')]
    const el = items.find((x) => x.textContent && /begin interview/i.test(x.textContent))
    if (el) { el.click(); return true }
    return false
  })
  console.log('began:', began)
  await page.waitForTimeout(9000) // let the intro speak + first question
  await page.screenshot({ path: '/home/z/my-project/scripts/v39-interview-question.png' })

  const txt = await page.evaluate(() => document.body.innerText)
  const room = txt.slice(txt.indexOf('Interview Room'))
  console.log('--- room excerpt ---')
  console.log(room.slice(0, 1200))
  console.log('--- checks ---')
  console.log('has mic orb caption:', /speak your answer|your turn is coming|listening/i.test(room))
  console.log('has interviewer:', /interviewer/i.test(room))
  console.log('console/page errors:', errors.length ? errors.slice(0, 6) : 'none')

  await browser.close()
  console.log('done')
})()
