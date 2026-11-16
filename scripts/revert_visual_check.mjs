// Revert visual check — the restored CyberRange SOC branding renders in a
// real browser: RangeMark logo in header, old wordmark + tagline, favicon
// reference, and NO TRACERION/TraceMark strings anywhere on the page.
import { chromium } from 'playwright'

const BASE = process.env.PROBE_BASE ?? 'http://localhost:3000'
const ok = (name, cond) => console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}`)
const results = []
const check = (name, cond) => { ok(name, cond); results.push([name, cond]) }

const browser = await chromium.launch()
const page = await browser.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(String(e)))

// ---- 1. Home loads with restored title ----
await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.getByText('Welcome', { exact: false }).first().waitFor({ timeout: 30000 }).catch(() => {})
await page.getByText('Skip tour').click({ timeout: 5000 }).catch(() => {})
await page.waitForTimeout(1500)

check('title: CyberRange SOC — Security Operations Training Platform',
  (await page.title()) === 'CyberRange SOC — Security Operations Training Platform')

// ---- 2. Favicon reference is range-mark.svg ----
const iconHref = await page.locator('link[rel="icon"]').first().getAttribute('href').catch(() => null)
check('favicon: /range-mark.svg referenced', iconHref === '/range-mark.svg')

// ---- 3. Old favicon asset serves ----
const favStatus = await page.request.get(BASE + '/range-mark.svg').then(r => r.status()).catch(() => 0)
check('favicon: /range-mark.svg serves 200', favStatus === 200)
const fav404 = await page.request.get(BASE + '/trace-mark.svg').then(r => r.status()).catch(() => 0)
check('trace-mark.svg is gone (404)', fav404 === 404 || fav404 === 404)

// ---- 4. Header: RangeMark svg + CyberRange wordmark, no TRACERION ----
const headerText = (await page.locator('header').first().textContent().catch(() => '')) ?? ''
check('header: CyberRange SOC wordmark', /CyberRange/i.test(headerText))
check('header: no TRACERION wordmark', !/TRACERION/i.test(headerText))
const logoCount = await page.locator('header svg[aria-label="CyberRange SOC"]').count()
check('header: RangeMark logo svg present', logoCount > 0)

// ---- 5. Whole page: no rebrand strings, no new tagline ----
const bodyText = (await page.locator('body').textContent().catch(() => '')) ?? ''
check('page: no TRACERION anywhere', !/TRACERION/i.test(bodyText))
check('page: no "Every Signal Tells a Story" tagline', !/Every Signal Tells a Story/i.test(bodyText))

// ---- 6. Boot splash / DOM not showing stale brand ----
const html = await page.content()
check('html: no trace-mark reference', !/trace-mark/i.test(html))

// ---- 7. Screenshot for pixel check ----
await page.locator('header').first().screenshot({ path: 'scripts/revert-header.png' }).catch(() => {})
await page.screenshot({ path: 'scripts/revert-home.png', fullPage: false }).catch(() => {})

check('browser: no console errors', errors.length === 0)
if (errors.length) console.log('  errors:', errors.slice(0, 5))

await browser.close()

const failed = results.filter(([, c]) => !c).length
console.log(`\n${results.length - failed}/${results.length} checks ${failed ? 'FAIL' : 'PASS'}`)
process.exit(failed ? 1 : 0)
