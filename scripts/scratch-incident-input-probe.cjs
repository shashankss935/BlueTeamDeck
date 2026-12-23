const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch()
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
  await p.addInitScript(() => { try { localStorage.setItem('soc-tour-done', '1') } catch {} })
  await p.goto('http://127.0.0.1:3000/#/incidents', { waitUntil: 'load' })
  await p.waitForTimeout(3000)
  const r = await p.evaluate(() => {
    return [...document.querySelectorAll('input')].map((el) => ({
      cls: (el.className || '').toString().slice(0, 50),
      aria: el.getAttribute('aria-label'), placeholder: (el.getAttribute('placeholder') || '').slice(0, 30),
      visible: el.offsetParent !== null,
    })).filter((x) => !x.aria)
  })
  console.log(JSON.stringify(r, null, 1).slice(0, 800))
  await b.close()
})().catch((e) => { console.error(e); process.exit(1) })
