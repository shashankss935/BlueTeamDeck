// v44 interaction probe — hover tooltip + click-to-pivot on the link graph
const { chromium } = require('playwright')

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const base = 'http://localhost:3000'

  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3000)
  await page.evaluate(() => {
    try {
      localStorage.setItem('soc-tour-done', '1')
      localStorage.setItem('theme', 'dark')
    } catch {}
  })
  await page.goto(`${base}/?v=${Date.now()}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('aside button, nav button, button')]
      .find((x) => x.textContent && x.textContent.trim().toLowerCase().includes('incident'))
    if (el) el.click()
  })
  await page.waitForTimeout(4000)

  const canvas = await page.$('canvas')
  if (!canvas) { console.log('FAIL: no canvas'); await browser.close(); return }
  const box = await canvas.boundingBox()

  // sweep a coarse grid until a tooltip appears (hover over some node)
  let found = null
  outer:
  for (let gx = 0.1; gx <= 0.95; gx += 0.07) {
    for (let gy = 0.1; gy <= 0.95; gy += 0.07) {
      const x = box.x + box.width * gx
      const y = box.y + box.height * gy
      await page.mouse.move(x, y)
      await page.waitForTimeout(70)
      const tip = await page.$('.glass-pop')
      if (tip) {
        const text = await tip.textContent()
        found = { x, y, text: (text ?? '').trim().slice(0, 160) }
        break outer
      }
    }
  }
  if (!found) { console.log('FAIL: no hover tooltip found on grid sweep'); await browser.close(); return }
  console.log('PASS: hover tooltip ->', JSON.stringify(found.text))

  // click wherever the tooltip is — entity pivots to triage, alert opens triage
  await page.mouse.click(found.x, found.y)
  await page.waitForTimeout(1500)
  const onTriage = await page.evaluate(() => {
    const el = [...document.querySelectorAll('aside button, nav button, button')]
      .find((x) => x.className && String(x.className).includes('bg-cyan-500') && x.textContent && x.textContent.toLowerCase().includes('triage'))
    return !!el || (document.body.textContent || '').includes('Alert Triage')
  })
  console.log(onTriage ? 'PASS: click navigated to the triage workspace' : 'WARN: click did not navigate (node may have drifted under the cursor)')

  await browser.close()
  console.log('done')
})()
