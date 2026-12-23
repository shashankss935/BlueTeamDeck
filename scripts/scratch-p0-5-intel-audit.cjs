// P0-5 probe — Intel module LIVE/SIM separation audit:
// which panels present live internet data vs simulated feed data, and is
// every live claim honest when keys are missing (serverless, no AI keys)?
const { chromium } = require('playwright')
const BASE = 'http://127.0.0.1:3000'

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await page.addInitScript(() => { try { localStorage.setItem('theme', 'light'); localStorage.setItem('soc-tour-done', '1') } catch {} })
  await page.goto(BASE + '/#/intel', { waitUntil: 'load' })
  await page.waitForTimeout(3500)

  // 1. inventory the panel headings + any LIVE/SIM chips on screen
  const inv = await page.evaluate(() => {
    const out = []
    for (const el of document.querySelectorAll('h1,h2,h3,h4,[class*=eyebrow],summary')) {
      const t = (el.textContent || '').trim().slice(0, 60)
      if (t) out.push(t)
    }
    const chips = []
    for (const el of document.querySelectorAll('span,button')) {
      const t = (el.textContent || '').trim()
      if (/live|sim|radar|static|degraded|unreachable|simulated/i.test(t) && t.length < 70) chips.push(t)
    }
    return { headings: [...new Set(out)].slice(0, 30), chips: [...new Set(chips)].slice(0, 25) }
  })
  console.log('== PANEL HEADINGS ==')
  inv.headings.forEach((h) => console.log('  ', h))
  console.log('== LIVE/SIM CHIPS ON SCREEN ==')
  inv.chips.forEach((c) => console.log('  ', c))

  // 2. does the World Watch panel show an honest no-keys state? hit the API raw
  const ww = await page.evaluate(async () => {
    const r = await fetch('/api/soc/world-watch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'quick' }) })
    let body = null
    try { body = await r.json() } catch { body = 'unparseable' }
    return { status: r.status, body: body && typeof body === 'object' ? JSON.stringify(body).slice(0, 400) : body }
  })
  console.log('== world-watch POST (no AI keys in this env) ==')
  console.log('  status:', ww.status)
  console.log('  body:', String(ww.body).slice(0, 300))

  // 3. what does the panel RENDER after a scan attempt (the honest-failure state)?
  const panelState = await page.evaluate(() => {
    const dlg = [...document.querySelectorAll('div')].find((d) => /AI Threat Radar|Scan the live web/i.test(d.textContent || '') && d.getBoundingClientRect().height > 100 && d.getBoundingClientRect().height < 3000)
    if (!dlg) return { found: false }
    const err = [...dlg.querySelectorAll('div')].find((d) => /(failed|error|unreachable|no .*key|not configured|offline)/i.test(d.textContent || ''))
    return { found: true, hasErrorState: Boolean(err), errorText: err ? (err.textContent || '').trim().slice(0, 200) : null, snippet: (dlg.textContent || '').slice(0, 400) }
  })
  console.log('== RADAR PANEL STATE ==')
  console.log(JSON.stringify(panelState, null, 1).slice(0, 900))
  await browser.close()
})().catch((e) => { console.error(e); process.exit(1) })
