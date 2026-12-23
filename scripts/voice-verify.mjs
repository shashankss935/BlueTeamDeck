// Verify the voice-assistant fix + engine status in a real browser:
//   1. app loads, engine NOT offline
//   2. the VoiceHub orb (float slot) is present in the DOM
//   3. clicking the orb opens the teaching panel (mic UI, not dead)
// Run: node scripts/voice-verify.mjs
import { chromium } from 'playwright'

const BASE = process.env.PROBE_BASE ?? 'http://localhost:3000'
const results = []
const check = (name, cond) => { console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}`); results.push([name, cond]) }

const browser = await chromium.launch()
const page = await browser.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(String(e)))

await page.goto(`${BASE}/#/hunt`, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(3500)

let body = await page.locator('body').innerText()
check('app renders (hunt view)', body.length > 100)
check('engine not shown as offline', !/engine offline/i.test(body))

// the float slot band + voice orb (mic icon button inside the slot)
const slot = page.locator('[data-testid="float-slot"]')
check('float slot rendered', (await slot.count()) > 0)
const orbBtns = slot.locator('button')
const orbCount = await orbBtns.count()
check('voice orb/FAB present in slot', orbCount > 0)

// open the voice panel: click the first slot button (voice orb / phone FAB)
if (orbCount > 0) {
  await orbBtns.first().click().catch((e) => console.log('  click err:', String(e).slice(0, 120)))
  await page.waitForTimeout(2500)
  body = await page.locator('body').innerText()
  // panel markers: hands-free teaching hub UI
  const panelUp = /voice|listen|mic|teach|lecture|transcript|hands[- ]free|speak/i.test(body)
  check('voice panel opens on orb click', panelUp)
  check('no crash boundary after opening', !(await page.locator('text=/something went wrong|application error/i').count()))
}

// hydration sanity across a second view
await page.goto(`${BASE}/#/triage`, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2000)
check('second view renders + no errors', (await page.locator('body').innerText()).length > 100)

console.log(`\nconsole/page errors captured: ${errors.length}`)
errors.slice(0, 6).forEach((e) => console.log('  ERR:', e.slice(0, 160)))
check('zero page errors', errors.filter((e) => !/favicon|net::ERR_ABORTED/.test(e)).length === 0)

await browser.close()
const fails = results.filter(([, c]) => !c)
console.log(`\n${results.length - fails.length}/${results.length} checks passed`)
process.exit(fails.length ? 1 : 0)
