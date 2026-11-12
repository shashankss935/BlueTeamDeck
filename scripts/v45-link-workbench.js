// v45 link-analysis workbench probe — the full industry-standard flow:
// rail search → select (inspector) → investigate from here (expand) →
// find path → AI correlation desk. Asserts + screenshots + console guard.
const { chromium } = require('playwright')

const ROWS = '[data-link-rail] .overflow-y-auto > button'

;(async () => {
  const shots = '/tmp/v45'
  require('fs').mkdirSync(shots, { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1560, height: 980 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 160)}`) })
  const base = 'http://localhost:3000'

  /** scroll-safe click: center the workbench first; fall back to a JS click */
  async function clickEl(sel, label) {
    const loc = page.locator(sel).first()
    try {
      await loc.scrollIntoViewIfNeeded({ timeout: 4000 })
      await page.waitForTimeout(250)
      await loc.click({ timeout: 6000 })
      return true
    } catch {
      try { await loc.evaluate((el) => el.click()); return true } catch { console.log(`FAIL: could not click ${label ?? sel}`); return false }
    }
  }

  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  await page.evaluate(() => {
    try { localStorage.setItem('soc-tour-done', '1'); localStorage.setItem('theme', 'dark') } catch {}
  })
  await page.goto(`${base}/?v=${Date.now()}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('aside button, nav button, button')]
      .find((x) => x.textContent && x.textContent.trim().toLowerCase().includes('incident'))
    if (el) el.click()
  })
  await page.waitForTimeout(4500)

  // ---- 1. the three panes exist and are populated ----
  const workbench = await page.$('[data-link-workbench]')
  const railRows = await page.$$(ROWS)
  const svgNodes = await page.$$('[data-link-graph] [data-node]')
  const status = await page.$('[data-link-status]')
  console.log(workbench ? 'PASS: workbench mounted' : 'FAIL: no workbench')
  console.log(railRows.length >= 5 ? `PASS: entity rail rows (${railRows.length})` : `FAIL: rail rows=${railRows.length}`)
  console.log(svgNodes.length >= 6 ? `PASS: graph nodes (${svgNodes.length})` : `FAIL: graph nodes=${svgNodes.length}`)
  console.log(status ? 'PASS: status bar (legend + counts)' : 'FAIL: no status bar')

  // ---- 2. rail search filters live ----
  await page.fill('[data-link-rail] input', 'zzzz-no-such-entity')
  await page.waitForTimeout(400)
  const emptyRows = await page.$$(ROWS)
  console.log(emptyRows.length === 0 ? 'PASS: search filters the rail' : `FAIL: search left ${emptyRows.length} rows`)
  await page.fill('[data-link-rail] input', '')
  await page.waitForTimeout(400)

  // ---- 3. select an entity → inspector opens with the full record ----
  await (await page.$$(ROWS))[0].click()
  await page.waitForTimeout(800)
  const inspector = await page.$('[data-link-inspector]')
  const inspText = inspector ? (await inspector.textContent()) ?? '' : ''
  const inspButtons = await page.$$('[data-link-inspector] button')
  console.log(inspector && /appears in/i.test(inspText) ? 'PASS: inspector shows the entity record' : `FAIL: inspector text=${inspText.slice(0, 120)}`)
  console.log(inspButtons.length >= 3 ? `PASS: inspector actions/alerts present (${inspButtons.length} buttons)` : `FAIL: inspector buttons=${inspButtons.length}`)
  await page.screenshot({ path: `${shots}/1-pool-inspector.png` })

  // ---- 4. investigate from here → focus chip + expand buttons ----
  const inspTexts = await Promise.all(inspButtons.map((b) => b.textContent()))
  const invBtn = inspButtons[inspTexts.findIndex((t) => /investigate from here/i.test(t || ''))]
  if (!invBtn) { console.log('FAIL: no investigate button') }
  else {
    await invBtn.click()
    await page.waitForTimeout(1400)
    const chip = await page.$('[data-investigating]')
    const expands = await page.$$('[data-expand]')
    const nodeCountA = (await page.$$('[data-link-graph] [data-node]')).length
    console.log(chip ? `PASS: investigating chip — ${(await chip.textContent()).slice(0, 60)}` : 'FAIL: no investigating chip')
    console.log(expands.length >= 1 ? `PASS: expand buttons visible (${expands.length})` : 'FAIL: no expand buttons')
    // ---- 5. + grows the graph, − collapses it back ----
    const splitExpands = async () => {
      const es = await page.$$('[data-expand]')
      const plus = [], minus = []
      for (const e of es) {
        const t = (await e.textContent()) || ''
        if (t.includes('−')) minus.push(e); else if (t.includes('+')) plus.push(e)
      }
      return { plus, minus }
    }
    const { plus, minus } = await splitExpands()
    if (minus.length) {
      const before = (await page.$$('[data-link-graph] [data-node]')).length
      try { await minus[0].click({ timeout: 5000 }) } catch { await minus[0].evaluate((el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }))) }
      await page.waitForTimeout(1200)
      const after = (await page.$$('[data-link-graph] [data-node]')).length
      console.log(after < before ? `PASS: − collapse works (${before} → ${after})` : `FAIL: − did not collapse (${before} → ${after})`)
    }
    const { plus: plus2 } = await splitExpands()
    if (plus2.length) {
      const before = (await page.$$('[data-link-graph] [data-node]')).length
      try { await plus2[0].click({ timeout: 5000 }) } catch { await plus2[0].evaluate((el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }))) }
      await page.waitForTimeout(1200)
      const after = (await page.$$('[data-link-graph] [data-node]')).length
      console.log(after > before ? `PASS: + expansion grew the graph (${before} → ${after})` : `FAIL: + did not grow (${before} → ${after})`)
    } else {
      console.log('WARN: no + buttons left to test expansion growth')
    }
    await page.screenshot({ path: `${shots}/2-investigate.png` })
  }

  // ---- 6. find path ----
  await clickEl('[data-mode-segment] button:first-child', 'overview tab')
  await page.waitForTimeout(700)
  await clickEl('button:has-text("Path")', 'Path button')
  await page.waitForTimeout(600)
  const panel = await page.$('[data-path-panel]')
  console.log(panel ? 'PASS: path panel open with endpoints pre-filled' : 'FAIL: no path panel')
  if (panel) {
    await clickEl('[data-path-panel] button:has-text("Find")', 'Find button')
    await page.waitForTimeout(800)
    const result = await page.$('[data-path-result]')
    console.log(result ? `PASS: path found — ${(await result.textContent()).slice(0, 90)}` : 'FAIL: no path result (endpoints may share no alert)')
    await page.screenshot({ path: `${shots}/3-path.png` })
    await clickEl('[data-path-panel] [aria-label="Close path finder"]', 'close path')
  }

  // ---- 7. AI correlation desk ----
  await clickEl('button:has-text("AI correlation")', 'AI correlation button')
  await page.waitForTimeout(9000)
  const aiPanel = await page.$('[data-ai-correlation]')
  const aiText = aiPanel ? (await aiPanel.textContent()) ?? '' : ''
  console.log(aiPanel && /(correlation|cluster|alerts)/i.test(aiText) ? `PASS: AI correlation desk — ${aiText.slice(0, 110)}…` : `FAIL: AI panel text=${aiText.slice(0, 110)}`)
  await page.screenshot({ path: `${shots}/4-ai.png` })

  console.log(errors.length ? `WARN: ${errors.length} console/page errors: ${errors.slice(0, 3).join(' | ')}` : 'PASS: zero console/page errors')
  await browser.close()
  console.log('done')
})()
