const { chromium } = require('playwright')
const BASE = 'http://127.0.0.1:3000'
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await page.addInitScript((t) => { try { localStorage.setItem('theme', t) } catch {} }, 'light')
  // fresh visit: tour opens. walk several modules like the scan does
  for (const mod of ['home','triage','training']) {
    await page.goto(BASE + '/#/' + mod, { waitUntil: 'load' })
    await page.waitForTimeout(1600)
    const state = await page.evaluate(() => {
      const out = { tourOpen: !!document.querySelector('[role="dialog"][aria-label="Onboarding tour"]'), fixedLayers: [] }
      for (const el of document.body.querySelectorAll('*')) {
        const c = getComputedStyle(el)
        if (c.position === 'fixed' && c.display !== 'none') {
          out.fixedLayers.push({ tag: el.tagName, cls: (el.className||'').toString().slice(0,60), bg: c.backgroundColor, z: c.zIndex })
        }
      }
      // find "Your training path" bg per scan algorithm
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      let tn
      while ((tn = walker.nextNode())) {
        if ((tn.textContent||'').trim().startsWith('Your training path')) {
          const el = tn.parentElement; const st = getComputedStyle(el)
          out.trainingPath = { color: st.color, fs: st.fontSize }
          break
        }
      }
      return out
    })
    console.log(mod, JSON.stringify(state).slice(0, 600))
  }
  await browser.close()
})().catch((e) => { console.error(e); process.exit(1) })
