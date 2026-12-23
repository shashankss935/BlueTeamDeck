// probe: why does "Your training path" measure bg rgb(0,0,0) in light theme?
const { chromium } = require('playwright')
const BASE = 'http://127.0.0.1:3000'

;(async () => {
  const browser = await chromium.launch()
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await ctx.newPage()
    await page.addInitScript((t) => { try { localStorage.setItem('theme', t); localStorage.setItem('soc-tour-done', '1') } catch {} }, theme)
    await page.goto(BASE + '/#/training', { waitUntil: 'load' })
    await page.waitForTimeout(2500)
    const info = await page.evaluate(() => {
      const out = []
      for (const needle of ['Your training path', 'start here', 'Investigation method']) {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        let tn
        while ((tn = walker.nextNode())) {
          if ((tn.textContent || '').trim().startsWith(needle)) {
            const el = tn.parentElement
            const chain = []
            let n = el
            while (n && n !== document.documentElement) {
              const c = getComputedStyle(n)
              chain.push({
                tag: n.tagName, cls: (n.className || '').toString().slice(0, 70),
                bg: c.backgroundColor, bgImg: (c.backgroundImage || 'none').slice(0, 60),
                opacity: c.opacity,
              })
              n = n.parentElement
            }
            out.push({ needle, chain })
            break
          }
        }
      }
      return out
    })
    console.log(`\n##### ${theme} #####`)
    for (const r of info) {
      console.log('== ' + r.needle)
      r.chain.forEach((c, i) => console.log(`  ${i}. <${c.tag}> ${c.cls} | bg=${c.bg} | img=${c.bgImg} | op=${c.opacity}`))
    }
    await ctx.close()
  }
  await browser.close()
})().catch((e) => { console.error(e); process.exit(1) })
