const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch()
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
  await p.addInitScript(() => { try { localStorage.setItem('soc-tour-done', '1') } catch {} })
  await p.goto('http://127.0.0.1:3000/#/vulns', { waitUntil: 'load' })
  await p.waitForTimeout(3000)
  const r = await p.evaluate(() => {
    const els = [...document.querySelectorAll('g')].filter((g) => g.getAttribute('tabindex') != null || g.getAttribute('role') === 'button' || g.hasAttribute('tabindex'))
    return els.map((g) => ({ tab: g.getAttribute('tabindex'), role: g.getAttribute('role'), cls: (g.getAttribute('class') || '').slice(0, 40), html: g.outerHTML.slice(0, 150) }))
  })
  console.log(JSON.stringify(r, null, 1))
  await b.close()
})().catch((e) => { console.error(e); process.exit(1) })
