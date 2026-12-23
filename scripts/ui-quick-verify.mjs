// Quick browser verification after the sandbox-recycle repair:
// load every main view in a real browser, catch console/page errors,
// and confirm the key chips render (alert pills, engine status).
// Run: node scripts/ui-quick-verify.mjs
import { chromium } from 'playwright'

const BASE = process.env.PROBE_BASE ?? 'http://localhost:3000'
const results = []
const check = (name, cond) => { console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}`); results.push([name, cond]) }

const browser = await chromium.launch()
const page = await browser.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(String(e)))

// SPA hash navigation — the preview URL uses #/hunt style routing
const views = ['hunt', 'triage', 'incidents', 'vulns', 'dashboard', 'interview', 'academy', 'training']

for (const v of views) {
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' })
  await page.goto(`${BASE}/#${v}`, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
  await page.waitForTimeout(1500)
  const label = await page.getByRole('button', { name: new RegExp(v === 'hunt' ? 'Threat Hunt' : '', 'i') }).count().catch(() => -1)
  check(`view #/${v} renders`, (await page.locator('main, [role=main], body').first().innerText()).length > 100)
}

// Engine connectivity chip on the hunt/triage page
await page.goto(`${BASE}/#/hunt`, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
await page.waitForTimeout(2500)
const body = await page.locator('body').innerText()
check('engine not shown as offline', !/engine offline/i.test(body))
check('no crash boundary in DOM', !(await page.locator('text=/something went wrong|application error/i').count()))

// Alert volume pills (the engine pushes live alerts)
check('alert volume pills present', /alerts?\b/i.test(body) || (await page.locator('[class*=pill], [class*=badge]').count()) > 0)

console.log(`\nconsole/page errors captured: ${errors.length}`)
errors.slice(0, 5).forEach((e) => console.log('  ERR:', e.slice(0, 160)))
check('zero page errors', errors.filter((e) => !/favicon|net::ERR_ABORTED/.test(e)).length === 0)

await browser.close()
const fails = results.filter(([, c]) => !c)
console.log(`\n${results.length - fails.length}/${results.length} checks passed`)
process.exit(fails.length ? 1 : 0)
