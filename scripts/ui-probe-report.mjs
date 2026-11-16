// v85 UI probe: the investigation-report panel (Case Room) and the
// worked-example cards (Frameworks) render in a real browser.
import { chromium } from 'playwright'

const BASE = 'http://localhost:3100'

const ok = (name, cond) => console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}`)

const browser = await chromium.launch()
const page = await browser.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(String(e)))

// ---- Case Room: open a Training case, check the report panel ----
await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.getByText('Welcome', { exact: false }).first().waitFor({ timeout: 30000 }).catch(() => {})
// skip the onboarding tour if it is up (same as e2e-smoke), then wait it out
await page.getByText('Skip tour').click({ timeout: 5000 }).catch(() => {})
await page.waitForTimeout(1200)
// sidebar nav button (role+name), then the Training Lab sub-tab
await page.getByRole('button', { name: 'Training Lab', exact: true }).click({ timeout: 30000 })
await page.getByRole('button', { name: /Case Room/i }).first().click({ timeout: 30000 })
await page.waitForTimeout(1500)
// pick a scenario card (sets `picked`; Open case enables), then open
await page.getByText('Impossible travel sign-in', { exact: false }).first().click({ timeout: 30000 })
await page.getByRole('button', { name: /Open case/i }).first().click({ timeout: 30000 })
await page.waitForTimeout(3000)
const body = await page.textContent('body')
ok('case room: workspace rendered', /Case query/.test(body ?? ''))
ok('case room: report panel present', /Investigation report — deep dive/.test(body ?? ''))
ok('case room: deep-dive fields present', /User Behavior Analysis \(UEBA\)/.test(body ?? '') && /Destination Reputation/.test(body ?? ''))
ok('case room: summary field present', /Summary & Recommendations \(phase 4\)/.test(body ?? ''))
// fill one field and save (target by placeholder — the field's hint)
const ueba = page.getByPlaceholder('Is this activity anomalous for the user? First-time destination? Unusual volume?')
await ueba.fill('First-time beacon-shaped egress for this user.')
await page.getByRole('button', { name: /Save report/i }).click({ timeout: 15000 })
await page.waitForTimeout(2000)
// the app is a zero-popup build (no toasts) — verify persistence instead:
// reload; the open case + saved draft must restore from the server
await page.reload({ waitUntil: 'domcontentloaded' })
await page.getByText('Skip tour').click({ timeout: 5000 }).catch(() => {})
await page.waitForTimeout(1000)
// the app boots to the default view — walk back to the Case Room
await page.getByRole('button', { name: 'Training Lab', exact: true }).click({ timeout: 30000 })
await page.getByRole('button', { name: /Case Room/i }).first().click({ timeout: 30000 })
await page.waitForTimeout(4000)
const body2 = (await page.textContent('body')) ?? ''
ok('case room: case restored after reload', /Case query/.test(body2))
ok('case room: saved deep-dive draft restored', /First-time beacon-shaped egress/.test(body2))

// ---- Frameworks: kill-chain tab shows worked-example cards ----
await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.getByText('Welcome', { exact: false }).first().waitFor({ timeout: 30000 }).catch(() => {})
await page.getByText('Skip tour').click({ timeout: 5000 }).catch(() => {})
await page.waitForTimeout(1200)
await page.getByRole('button', { name: 'Frameworks', exact: true }).click({ timeout: 30000 })
await page.waitForTimeout(1500)
const fbody = await page.textContent('body')
ok('frameworks: kill chain tab present', /Cyber Kill Chain/i.test(fbody ?? ''))
ok('frameworks: worked-example card present', /Worked example — the CRIMSON TOLL intrusion/.test(fbody ?? ''))
ok('frameworks: three-column card sections', /What happened/.test(fbody ?? '') && /Defender view/.test(fbody ?? ''))
// click stage 7 and re-check
await page.locator('button', { hasText: 'Actions on Objectives' }).first().click({ timeout: 15000 })
await page.waitForTimeout(600)
const s7 = await page.textContent('body')
ok('frameworks: stage 7 example (Mimikatz thread)', /credential/i.test(s7 ?? '') && /freight-rates/.test(s7 ?? ''))

ok('browser: no console errors', errors.length === 0)
if (errors.length) console.log(errors.slice(0, 5))
await browser.close()
console.log('UI-PROBE-DONE')
