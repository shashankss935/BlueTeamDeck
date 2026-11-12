// v44 visual verification — link analysis graph upgrade (incidents room)
const { chromium } = require('playwright')

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 })
  const base = 'http://localhost:3000'

  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)
  await page.evaluate(() => {
    try {
      localStorage.setItem('soc-tour-done', '1')
      localStorage.setItem('theme', 'dark')
    } catch {}
  })
  await page.goto(`${base}/?v=${Date.now()}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)

  // nav to Incidents
  const clicked = await page.evaluate(() => {
    const items = [...document.querySelectorAll('aside button, nav button, button')]
    const el = items.find((x) => x.textContent && x.textContent.trim().toLowerCase().includes('incident'))
    if (el) { el.click(); return true }
    return false
  })
  console.log('nav incidents:', clicked)
  await page.waitForTimeout(4500) // let the pool settle

  await page.screenshot({ path: '/home/z/my-project/scripts/v44-graph-pool.png' })
  console.log('shot: pool (default view)')

  // zoom into the middle of the canvas (wheel is non-passive-safe in chromium)
  const canvas = await page.$('canvas')
  if (canvas) {
    const box = await canvas.boundingBox()
    if (box) {
      const cx = box.x + box.width / 2
      const cy = box.y + box.height / 2
      await page.mouse.move(cx, cy)
      for (let i = 0; i < 8; i++) {
        await page.mouse.wheel(0, -240)
        await page.waitForTimeout(60)
      }
      await page.waitForTimeout(1200)
      await page.screenshot({ path: '/home/z/my-project/scripts/v44-graph-zoomed.png' })
      console.log('shot: zoomed (alert labels should appear)')

      // pan check — drag the canvas background
      await page.mouse.move(cx, cy)
      await page.mouse.down()
      await page.mouse.move(cx - 180, cy - 90, { steps: 8 })
      await page.mouse.up()
      await page.waitForTimeout(600)
      await page.screenshot({ path: '/home/z/my-project/scripts/v44-graph-panned.png' })
      console.log('shot: panned')
    }
  }

  // console errors?
  const errors = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

  // click a legend chip (toggle a type off) and re-shoot
  const chip = await page.$('button[class*="press"][title^="Hide"]')
  if (chip) {
    await chip.click()
    await page.waitForTimeout(1500)
    await page.screenshot({ path: '/home/z/my-project/scripts/v44-graph-filtered.png' })
    console.log('shot: legend filter applied')
  } else {
    console.log('legend chip not found')
  }

  console.log('console errors:', errors.length ? errors : 'none')
  await browser.close()
  console.log('done')
})()
