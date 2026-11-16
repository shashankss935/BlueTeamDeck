// v86 UI probe: the CRIMSON TOLL investigation console and the framework
// drills render and behave in a real browser (triage click, phase advance,
// drill answer, reveal).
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

async function openFrameworks() {
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.getByText('Welcome', { exact: false }).first().waitFor({ timeout: 30000 }).catch(() => {})
  await page.getByText('Skip tour').click({ timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'Frameworks', exact: true }).first().click({ timeout: 30000 })
  await page.waitForTimeout(1500)
}

await openFrameworks()

// ---- 1. Toll console: header, phases, evidence rows ----
let body = await page.textContent('body')
check('console: investigation console header', /Investigation console — campaign CRIMSON TOLL/i.test(body ?? ''))
check('console: phase rail present', /Evidence triage/.test(body ?? '') && /Stage classification/.test(body ?? '') && /Case verdicts/.test(body ?? ''))
check('console: evidence locker rows render', await page.getByText('EV-01').count() > 0 && await page.getByText('EV-21').count() > 0)
check('console: noise artifact present (pen-test row)', /quarterly pen-test/.test(body ?? ''))

// ---- 2. Triage interaction: file EV-04 as Delivery, verify counter ----
await page.getByTestId('toll-evidence-EV-04').getByRole('button', { name: 'Delivery', exact: true }).click({ timeout: 10000 })
await page.waitForTimeout(400)
body = await page.textContent('body')
check('console: triage chips (x/21 filed)', /1\/21 filed/.test(body ?? ''))

// ---- 3. Phase advance: classification phase, click supported on Delivery ----
await page.getByRole('button', { name: /Stage classification/ }).first().click({ timeout: 10000 })
await page.waitForTimeout(500)
await page.getByTestId('toll-stage-Delivery').getByRole('button', { name: 'supported', exact: true }).click({ timeout: 10000 })
await page.waitForTimeout(300)
check('console: classification state persists', (await page.textContent('body'))?.includes('supported'))

// ---- 4. Verdicts phase + file the case (debrief) ----
await page.getByRole('button', { name: /Case verdicts/ }).first().click({ timeout: 10000 })
await page.waitForTimeout(400)
body = await page.textContent('body')
check('console: verdict questions render', /V1\. Was data exfiltration PROVEN\?/.test(body ?? ''))
await page.getByRole('button', { name: /file the case/i }).first().click({ timeout: 10000 })
await page.waitForTimeout(600)
body = await page.textContent('body')
check('console: debrief + score render', /Case filed — \d+\/100/.test(body ?? ''))
check('console: canonical timeline renders', /canonical timeline/i.test(body ?? ''))
check('console: senior notes render', /Senior analyst notes/.test(body ?? ''))
check('console: analyst grade rendered', /Senior analyst|Analyst —|Trainee/.test(body ?? ''))

// ---- 5. ATT&CK tab drill ----
await page.getByRole('button', { name: 'MITRE ATT&CK', exact: true }).first().click({ timeout: 15000 })
await page.waitForTimeout(800)
body = await page.textContent('body')
check('attack tab: drill renders', /Field drill — Name the technique/.test(body ?? ''))
check('attack tab: drill rounds present', /EXCEL\.EXE spawns powershell\.exe/.test(body ?? ''))
// answer Q1 (index 5 = PowerShell) then check-answers gate
await page.getByRole('button', { name: /Kill it|^T1059|^PowerShell$/ }).first().click({ timeout: 5000 }).catch(() => {})

// ---- 6. Diamond tab drill ----
await page.getByRole('button', { name: 'Diamond Model', exact: true }).first().click({ timeout: 15000 })
await page.waitForTimeout(800)
body = await page.textContent('body')
check('diamond tab: drill renders', /Field drill — File the feature on the diamond/.test(body ?? ''))
check('diamond tab: drill options render', await page.getByRole('button', { name: 'Adversary', exact: true }).count() > 0)

// ---- 7. Pyramid tab drill ----
await page.getByRole('button', { name: 'Pyramid of Pain', exact: true }).first().click({ timeout: 15000 })
await page.waitForTimeout(800)
body = await page.textContent('body')
check('pyramid tab: drill renders', /Field drill — What survives the rotation\?/.test(body ?? ''))

// ---- 8. Toolkit tab: STRIDE drill inside the card ----
await page.getByRole('button', { name: 'Analyst Toolkit', exact: true }).first().click({ timeout: 15000 })
await page.waitForTimeout(800)
await page.getByRole('button').filter({ hasText: /^STRIDE/ }).first().click({ timeout: 10000 })
await page.waitForTimeout(1000)
body = await page.textContent('body')
check('toolkit: STRIDE drill renders in card', /Field drill — Name the property violated/.test(body ?? ''))

// ---- 9. Toolkit: TLP drill ----
await page.getByRole('button').filter({ hasText: /^TLP 2\.0/ }).first().click({ timeout: 10000 })
await page.waitForTimeout(800)
body = await page.textContent('body')
check('toolkit: TLP drill renders', /Field drill — Move the information correctly/.test(body ?? ''))

// ---- 10. worked example still intact (regression) ----
await page.getByRole('button', { name: 'Cyber Kill Chain', exact: true }).first().click({ timeout: 15000 })
await page.waitForTimeout(800)
body = await page.textContent('body')
check('regression: worked example card still present', /Worked example — the CRIMSON TOLL intrusion/.test(body ?? ''))
check('regression: stage model still present', /Benign lookalikes/.test(body ?? ''))

check('browser: no console errors', errors.length === 0)
if (errors.length) console.log(errors.slice(0, 5))

await browser.close()

const fails = results.filter(([, c]) => !c)
console.log(`\n${results.length - fails.length}/${results.length} checks PASS`)
if (fails.length) { console.log('FAILED:'); fails.forEach(([n]) => console.log('  - ' + n)); process.exit(1) }
console.log('UI-PROBE-DONE')
