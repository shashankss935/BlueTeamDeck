const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch()
  const p = await (await b.newContext({ viewport: { width: 390, height: 800 } })).newPage()
  await p.addInitScript(() => { try { localStorage.setItem('theme', 'dark'); localStorage.setItem('soc-tour-done', '1') } catch {} })
  await p.goto('http://127.0.0.1:3000/#/training', { waitUntil: 'load' })
  await p.waitForTimeout(3500)
  const r = await p.evaluate(() => {
    const out = []
    for (const btn of document.querySelectorAll('button')) {
      const t = (btn.textContent || '').trim()
      if (/What is an alert|How the 12 modules|words you will|attackers actua|What is a SOC/.test(t)) {
        const rc = btn.getBoundingClientRect()
        const st = getComputedStyle(btn)
        let cl = rc.height, anc = null
        let n = btn
        while (n && n !== document.body && cl < 15) { n = n.parentElement; if (!n) break; anc = (n.className || '').toString().slice(0, 50); cl = n.getBoundingClientRect().height }
        out.push({ text: t.slice(0, 30), rect: [Math.round(rc.width), Math.round(rc.height)], cls: (btn.className || '').toString().slice(0, 60), display: st.display, overflowAnc: anc })
      }
    }
    return out
  })
  console.log(JSON.stringify(r, null, 1))
  await b.close()
})().catch((e) => { console.error(e); process.exit(1) })
