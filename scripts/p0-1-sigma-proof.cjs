// P0-1 proof: (a) repeated Sigma loads all pass; (b) forced-error shows
// the in-shell boundary + Retry + draft restored.
const { chromium } = require('playwright')
const BASE = 'http://127.0.0.1:3000'

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))

  // (a) repeated loads — cold, warm, after other modules
  const results = []
  for (let i = 0; i < 6; i++) {
    if (i > 0) {
      const other = i % 2 === 0 ? 'triage' : 'home'
      await page.goto(BASE + '/#/' + other, { waitUntil: 'load' })
      await page.waitForTimeout(700)
    }
    await page.goto(BASE + '/#/sigma', { waitUntil: 'load' })
    await page.waitForTimeout(1600)
    const state = await page.evaluate(() => ({
      crashed: document.body.innerText.includes("couldn't load") ||
              document.body.innerText.includes('Application error'),
      boundary: Boolean(document.querySelector('[data-module-boundary]')),
      matrixRows: document.querySelectorAll('table tbody tr').length,
      heading: (document.querySelector('h1')?.textContent || '').trim(),
    }))
    results.push({ attempt: i + 1, ...state })
  }
  console.log('=== (a) repeated loads ===')
  results.forEach((r) => console.log(JSON.stringify(r)))
  const pass = results.filter((r) => !r.crashed && !r.boundary && r.matrixRows > 0).length
  console.log(`PASS ${pass}/6`)

  // (b) forced error: break the coverage API so the module throws, then Retry
  console.log('=== (b) forced-error boundary test ===')
  await page.goto(BASE + '/#/sigma', { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  // type a distinctive draft into the YAML editor
  const draftText = 'title: P0-1-DRAFT-MARKER-xyz'
  await page.evaluate(() => {
    const ta = document.querySelector('textarea')
    if (ta) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
      setter.call(ta, 'title: P0-1-DRAFT-MARKER-xyz')
      ta.dispatchEvent(new Event('input', { bubbles: true }))
    }
  })
  await page.waitForTimeout(300)
  const stored = await page.evaluate(() => localStorage.getItem('btd-draft-sigma'))
  console.log('draft stored:', JSON.stringify(stored))
  // force the module to throw: poison coverage state via the module's fetch
  await page.route('**/api/soc/sigma', (route) => route.fulfill({ status: 200, body: JSON.stringify({ ok: true, coverage: { techniques: null } }) }))
  await page.reload({ waitUntil: 'load' })
  await page.waitForTimeout(2000)
  const boundaryState = await page.evaluate(() => ({
    boundaryShown: Boolean(document.querySelector('[data-module-boundary="sigma"]')),
    bodyHasAppError: document.body.innerText.includes('Application error'),
    railAlive: Boolean(document.querySelector('nav a, nav button')),
  }))
  console.log('boundary shown:', JSON.stringify(boundaryState))
  await page.unroute('**/api/soc/sigma')
  // Retry
  await page.click('[data-boundary-retry]').catch((e) => console.log('retry click failed:', String(e)))
  await page.waitForTimeout(2500)
  const after = await page.evaluate(() => ({
    boundaryGone: !document.querySelector('[data-module-boundary="sigma"]'),
    matrixRows: document.querySelectorAll('table tbody tr').length,
    draftRestored: (document.querySelector('textarea')?.value || '').includes('P0-1-DRAFT-MARKER-xyz'),
  }))
  console.log('after retry:', JSON.stringify(after))
  await browser.close()
  const allOk = pass === 6 && boundaryState.boundaryShown && !boundaryState.bodyHasAppError &&
               after.boundaryGone && after.matrixRows > 0 && after.draftRestored
  console.log(allOk ? 'P0-1 ALL PASS' : 'P0-1 FAILURES PRESENT')
  process.exit(allOk ? 0 : 1)
})().catch((e) => { console.error(e); process.exit(1) })
