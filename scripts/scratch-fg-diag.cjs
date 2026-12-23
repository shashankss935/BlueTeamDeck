const { chromium } = require('playwright')
const BASE = 'http://127.0.0.1:3000'
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await page.addInitScript(() => { try { localStorage.setItem('theme', 'dark') } catch {} })
  await page.goto(BASE + '/#/sigma', { waitUntil: 'load' })
  await page.waitForTimeout(2500)
  const out = await page.evaluate(() => {
    const el = document.querySelector('pre, code, textarea')
    if (!el) return { found: false }
    const cs = getComputedStyle(el)
    const scratch = document.createElement('div')
    document.body.appendChild(scratch)
    scratch.style.background = 'transparent'
    scratch.style.background = cs.color
    const asBg = getComputedStyle(scratch).backgroundColor
    scratch.style.background = 'transparent'
    scratch.style.color = 'black'
    scratch.style.color = cs.color
    const asFg = getComputedStyle(scratch).color
    const probe = document.createElement('span')
    probe.style.color = cs.color
    probe.textContent = 'x'
    document.body.appendChild(probe)
    const probeColor = getComputedStyle(probe).color
    probe.remove()
    scratch.remove()
    return { color: cs.color, asBg, asFg, probeColor }
  })
  console.log(JSON.stringify(out, null, 1))
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
