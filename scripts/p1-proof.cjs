// P1 proof: evidence-first triage, palette depth, lane de-dup — on the live queue
const { chromium } = require('playwright')
const BASE = 'http://127.0.0.1:3000'
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await page.addInitScript(() => { try { localStorage.setItem('theme', 'dark'); localStorage.setItem('soc-tour-done', '1') } catch {} })

  // 1. triage: open the first alert — first tab Case File, default active
  await page.goto(BASE + '/#/triage', { waitUntil: 'load' })
  await page.waitForTimeout(3500)
  await page.evaluate(() => {
    const row = document.querySelector('.cv-list button, .cv-list [role="button"]')
    if (row) row.click()
  })
  await page.waitForTimeout(2000)
  const triage = await page.evaluate(() => {
    const triggers = [...document.querySelectorAll('[role="tab"]')].map((t) => (t.textContent || '').trim())
    const active = document.querySelector('[role="tab"][data-state="active"], [role="tab"][aria-selected="true"]')
    return { tabs: triggers.slice(0, 6), active: active ? (active.textContent || '').trim() : null }
  })
  console.log('P1-3 evidence-first:', JSON.stringify(triage))
  await page.screenshot({ path: 'download/credit1-run/p1-3-triage-evidence-first.png' })

  // 2. palette depth: alerts + academy lessons
  await page.keyboard.press('Control+k')
  await page.waitForTimeout(700)
  await page.keyboard.type('phish')
  await page.waitForTimeout(700)
  const pal = await page.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"][aria-label="Command palette"]')
    const items = [...dlg.querySelectorAll('[data-idx]')]
    const groups = [...new Set(items.map((i) => i.querySelector('[data-group]')?.getAttribute('data-group') || i.textContent?.slice(0, 0)))]
    return { count: items.length, sample: items.slice(0, 3).map((i) => (i.textContent || '').trim().slice(0, 40)) }
  })
  console.log('P1-6 palette "phish":', JSON.stringify(pal))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  await page.keyboard.press('Control+k')
  await page.waitForTimeout(700)
  await page.keyboard.type('lateral movement')
  await page.waitForTimeout(700)
  const pal2 = await page.evaluate(() => {
    const items = [...document.querySelectorAll('[role="dialog"][aria-label="Command palette"] [data-idx]')]
    return { count: items.length, sample: items.slice(0, 3).map((i) => (i.textContent || '').trim().slice(0, 44)) }
  })
  console.log('P1-6 palette lesson search "lateral movement":', JSON.stringify(pal2))
  await page.keyboard.press('Escape')
  await page.screenshot({ path: 'download/credit1-run/p1-6-palette-depth.png' })

  // 3. lane de-dup: contextbar owns the selects; triage shows read-only chips
  const lane = await page.evaluate(() => {
    const bar = document.querySelector('[aria-label="Case context bar"]')
    return { contextbarSelects: bar ? bar.querySelectorAll('select').length : 0 }
  })
  console.log('P1-4 contextbar selects:', JSON.stringify(lane))
  await browser.close()
})().catch((e) => { console.error(e); process.exit(1) })
