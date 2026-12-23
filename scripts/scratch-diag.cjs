const { chromium } = require('playwright')
const BASE = 'http://127.0.0.1:3000'
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await page.addInitScript(() => { try { localStorage.setItem('theme', 'dark') } catch {} })
  await page.goto(BASE + '/#/training', { waitUntil: 'load' })
  await page.waitForTimeout(2500)
  const info = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find(b => /^next$/i.test((b.textContent||'').trim()))
    if (!btn) return { btn: false }
    const walk = []
    let n = btn
    while (n && n !== document.documentElement && walk.length < 8) {
      const c = getComputedStyle(n)
      walk.push({ tag: n.tagName, cls: (n.className||'').toString().slice(0,40), bg: c.backgroundColor, img: (c.backgroundImage||'none').slice(0,40) })
      n = n.parentElement
    }
    return { btn: true, walk, bodyBg: getComputedStyle(document.body).backgroundColor, htmlBg: getComputedStyle(document.documentElement).backgroundColor }
  })
  console.log(JSON.stringify(info, null, 1))
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
