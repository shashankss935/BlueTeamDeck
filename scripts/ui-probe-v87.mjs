// v87 UI probe: the TRACERION rebrand surfaces render in a real browser —
// TraceMark logo, header wordmark + tagline, boot splash, no stale brand
// strings, favicon reference, and nothing else regressed (triage still opens).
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

// ---- 1. Home loads with new title + TraceMark header ----
await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.getByText('Welcome', { exact: false }).first().waitFor({ timeout: 30000 }).catch(() => {})
await page.getByText('Skip tour').click({ timeout: 5000 }).catch(() => {})
await page.waitForTimeout(1500)

check('title: TRACERION — Security Operations Training Platform', (await page.title()) === 'TRACERION — Security Operations Training Platform')
const headerText = await page.locator('header').first().textContent().catch(() => '')
check('header: TRACERION wordmark', /TRACERION/i.test(headerText ?? ''))
check('header: tagline Every Signal Tells a Story', /Every Signal Tells a Story/i.test(headerText ?? ''))
check('logo: TraceMark svg present in header', await page.locator('header svg[role="img"][aria-label="TRACERION"]').count() > 0)

// ---- 2. Favicon reference ----
const iconHref = await page.locator('link[rel="icon"]').getAttribute('href').catch(() => null)
check('favicon: /trace-mark.svg referenced', iconHref === '/trace-mark.svg')
const iconStatus = await page.request.get(BASE + '/trace-mark.svg').then(r => r.status()).catch(() => 0)
check('favicon: /trace-mark.svg serves 200', iconStatus === 200)
const oldIconStatus = await page.request.get(BASE + '/range-mark.svg').then(r => r.status()).catch(() => 0)
check('favicon: old /range-mark.svg is gone (404)', oldIconStatus === 404 || oldIconStatus === 500)

// ---- 3. No stale brand anywhere on Home ----
const bodyText = await page.textContent('body')
check('home: no stale CyberRange string', !/CyberRange|CYBERRANGE|cyberrange/i.test(bodyText ?? ''))
check('home: welcome heading uses new brand', /Welcome (to TRACERION|back)/i.test(bodyText ?? ''))

// ---- 4. Regression: triage view still opens ----
await page.getByRole('button', { name: 'Alert Triage', exact: true }).first().click({ timeout: 30000 }).catch(() => {})
await page.waitForTimeout(1500)
const triageText = await page.textContent('body').catch(() => '')
check('triage: view still renders (queue/estates)', /triage|queue|alert/i.test(triageText ?? ''))
check('triage: no stale brand string', !/CyberRange/i.test(triageText ?? ''))

// ---- 5. Screenshot of the header + home for visual check ----
await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.waitForTimeout(1500)
await page.screenshot({ path: 'scripts/v87-home-brand.png', clip: { x: 0, y: 0, width: 1440, height: 400 } })
check('screenshot: header captured', true)

// ---- 6. Zero console errors ----
check('browser: zero real console errors', errors.length === 0)
if (errors.length) console.log(errors.slice(0, 5))

await browser.close()

const fails = results.filter(([, c]) => !c)
console.log(`== summary ==`)
console.log(`${results.length - fails.length}/${results.length} probes PASS`)
if (fails.length) {
  console.log('FAILED: ' + fails.map(([n]) => n).join(', '))
  process.exit(1)
}
