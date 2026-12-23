const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
  const p = await ctx.newPage()
  await p.addInitScript(() => { try { localStorage.setItem('soc-tour-done', '1'); localStorage.removeItem('btd-guide-hidden') } catch {} })
  await p.goto('http://127.0.0.1:3000/#/hunt', { waitUntil: 'load' })
  await p.waitForTimeout(3000)
  const r = await p.evaluate(() => {
    const sec = document.querySelector('[data-testid^="guide-overlay-"]')
    if (!sec) return { found: false }
    const rect = sec.getBoundingClientRect()
    const toggle = sec.querySelector('button[aria-expanded]')
    return {
      found: true,
      collapsedHeight: Math.round(rect.height),
      hasToggle: Boolean(toggle),
      expanded: toggle ? toggle.getAttribute('aria-expanded') === 'true' : null,
      bodyVisible: (sec.textContent || '').includes('Where to look'),
    }
  })
  console.log('slim strip collapsed:', JSON.stringify(r))
  // expand it
  await p.evaluate(() => { document.querySelector('[data-testid^="guide-overlay-"] button[aria-expanded]')?.click() })
  await p.waitForTimeout(600)
  const r2 = await p.evaluate(() => {
    const sec = document.querySelector('[data-testid^="guide-overlay-"]')
    return { expandedHeight: Math.round(sec.getBoundingClientRect().height), bodyVisible: (sec.textContent || '').includes('Where to look') }
  })
  console.log('slim strip expanded:', JSON.stringify(r2))
  await p.screenshot({ path: 'download/credit1-run/p1-1-guide-slim-strip.png' })
  await b.close()
})().catch((e) => { console.error(e); process.exit(1) })
