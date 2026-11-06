const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('button, a')].find((x) => (x.textContent || '').toLowerCase().includes('alert triage'))
    if (el) el.click()
  })
  await page.waitForTimeout(2000)
  // click the first alert row in the queue (severity badges / titles are rows)
  const clicked = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('main button, main [role="button"], main tr, main .cursor-pointer')]
    const row = rows.find((r) => r.textContent && /critical|high|medium|low/i.test(r.textContent) && r.getBoundingClientRect().height > 30)
    if (row) { row.click(); return row.textContent.slice(0, 60) }
    return null
  })
  console.log('clicked row:', clicked)
  await page.waitForTimeout(2000)
  const slider = await page.evaluate(() => {
    const el = document.querySelector('input[type="range"]')
    if (!el) return null
    return { label: el.getAttribute('aria-label'), min: el.min, max: el.max, value: el.value }
  })
  console.log('confidence slider:', JSON.stringify(slider))
  // classify buttons visible?
  const btns = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /True Positive|False Positive|Benign/.test(b.textContent || '')).map((b) => b.textContent.trim()))
  console.log('classify buttons:', btns)
  await page.screenshot({ path: '/home/z/my-project/scripts/v30-slider-visible.png' })
  await browser.close()
})()
