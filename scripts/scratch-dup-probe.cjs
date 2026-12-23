const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch()
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
  await p.addInitScript(() => { try { localStorage.setItem('soc-tour-done', '1') } catch {} })
  await p.goto('http://127.0.0.1:3000/#/triage', { waitUntil: 'load' })
  await p.waitForTimeout(3000)
  const r = await p.evaluate(() => {
    const els = [...document.querySelectorAll('#queue-search-input')]
    const gs = [...document.querySelectorAll('vulns g, main g[tabindex], main g[role]')]
    return { dupCount: els.length, gs: gs.length }
  })
  console.log(JSON.stringify(r))
  await b.close()
})().catch((e) => { console.error(e); process.exit(1) })
