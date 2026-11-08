// Complete documentation screenshots — every view + interactive states.
// Output: /home/z/my-project/scripts/docpdf/shots/*.png (1440x900)
const { chromium } = require('playwright')
const fs = require('fs')
const zlib = require('zlib')

const OUT = '/home/z/my-project/scripts/docpdf/shots'
fs.mkdirSync(OUT, { recursive: true })

const VIEWS = [
  'dashboard', 'triage', 'incidents', 'coldcase', 'network',
  'intel', 'hunt', 'mail', 'detections', 'vulns',
  'playbooks', 'terminal', 'aar', 'frameworks', 'training',
  'academy', 'interview', 'career',
]

async function firstAlertTitle() {
  const res = await fetch('http://localhost:3000/api/soc/state')
  const buf = Buffer.from(await res.arrayBuffer())
  let json
  try { json = JSON.parse(zlib.gunzipSync(buf).toString('utf8')) }
  catch { json = JSON.parse(buf.toString('utf8')) }
  const a = (json.alerts || [])[0]
  return a ? a.title : null
}

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const base = 'http://localhost:3000'

  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)
  await page.evaluate(() => { try { localStorage.setItem('soc-tour-done', '1') } catch {} })
  await page.evaluate(() => { try { localStorage.setItem('theme', 'dark') } catch {} })
  await page.goto(`${base}/?boot=${Date.now()}`, { waitUntil: 'domcontentloaded' })

  await page.waitForFunction(() => document.querySelector('aside button[data-view]'), null, { timeout: 20000 })

  // 1. plain views — already captured in the previous run; skipped on re-run
  if (!process.env.SKIP_PLAIN) {
    await page.waitForTimeout(420)
    await page.screenshot({ path: `${OUT}/25-boot.png` })
    console.log('shot: 25-boot')
    for (let i = 0; i < VIEWS.length; i++) {
      const v = VIEWS[i]
      await page.click(`aside button[data-view="${v}"]`)
      await page.waitForTimeout(2400)
      await page.screenshot({ path: `${OUT}/${String(i + 1).padStart(2, '0')}-${v}.png` })
      console.log('shot:', v)
    }
  }

  // 2. triage alert detail — open the newest alert
  await page.click('aside button[data-view="triage"]')
  await page.waitForTimeout(1800)
  const title = await firstAlertTitle()
  if (title) {
    const esc = title.replace(/"/g, '\\"').slice(0, 60)
    const el = await page.$(`button:has-text("${esc}")`)
    if (el) { await el.click(); await page.waitForTimeout(2600) }
  }
  await page.screenshot({ path: `${OUT}/03-triage-detail.png` })
  console.log('shot: triage-detail')

  // 3. terminal with a live query result
  await page.click('aside button[data-view="terminal"]')
  await page.waitForTimeout(1800)
  await page.click('input[aria-label="SIEM query input"]')
  await page.fill('input[aria-label="SIEM query input"]', 'query index=* | stats count by severity')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(2000)
  await page.screenshot({ path: `${OUT}/13-terminal-query.png` })
  console.log('shot: terminal-query')

  // 4. training scenario workspace — start an L1 guided scenario
  await page.click('aside button[data-view="training"]')
  await page.waitForTimeout(1800)
  const startBtn = await page.$('button:has-text("Start scenario")')
  if (startBtn) {
    await startBtn.click()
    await page.waitForTimeout(4500)
    await page.screenshot({ path: `${OUT}/17-training-scenario.png` })
    console.log('shot: training-scenario')
  }

  // 5. academy lesson reader — open first course
  await page.click('aside button[data-view="academy"]')
  await page.waitForTimeout(2200)
  const courseBtn = (await page.$$('button:has-text("Continue course"), button:has-text("Start course"), button:has-text("Open course")'))[0]
  if (courseBtn) {
    await courseBtn.click()
    await page.waitForTimeout(2400)
    await page.screenshot({ path: `${OUT}/19-academy-lesson.png` })
    console.log('shot: academy-lesson')
  }

  // 6. command palette (Ctrl+K)
  await page.keyboard.press('Control+k')
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${OUT}/22-command-palette.png` })
  console.log('shot: palette')
  await page.keyboard.press('Escape')

  // 7. light theme pass
  await page.evaluate(() => { try { localStorage.setItem('theme', 'light') } catch {} })
  await page.goto(`${base}/?light=${Date.now()}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('aside button[data-view]'), null, { timeout: 20000 })
  await page.waitForTimeout(2200)
  await page.screenshot({ path: `${OUT}/23-dashboard-light.png` })
  console.log('shot: dashboard-light')
  await page.click('aside button[data-view="triage"]')
  await page.waitForTimeout(2200)
  await page.screenshot({ path: `${OUT}/24-triage-light.png` })
  console.log('shot: triage-light')

  // restore dark
  await page.evaluate(() => { try { localStorage.setItem('theme', 'dark') } catch {} })

  await browser.close()
  console.log('ALL DONE')
})().catch((e) => { console.error('FATAL', e); process.exit(1) })
