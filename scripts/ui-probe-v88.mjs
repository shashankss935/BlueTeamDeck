// v88 UI probe — Guided mode pinned to every module.
// Verifies in a real browser: the header pin renders on all 19 modules, each
// module shows its GuidedHint strip while ON and none while OFF, the state
// persists across a reload (profile flag), the triage toggle stays in sync
// with the header pin, and no console errors appear anywhere.
// Determinism: the profile flag persists across probe runs, so the probe
// SEEDS guided=ON through the action API before asserting, and after every
// toggle it polls the SERVER flag (/api/soc/state) as the source of truth
// before reading UI state (act() patches land ~2.5s after the click).
import { chromium } from 'playwright'

const BASE = process.env.PROBE_BASE ?? 'http://localhost:3000'
const ok = (name, cond) => console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}`)
const results = []
const check = (name, cond) => { ok(name, cond); results.push([name, cond]) }

// NAV labels (soc-app.tsx) → SocView ids, all 19 rendered modules.
const NAV = [
  ['Home', 'home'], ['Command Center', 'dashboard'], ['Alert Triage', 'triage'],
  ['Incidents', 'incidents'], ['Cold Cases', 'coldcase'], ['Network Monitor', 'network'],
  ['Threat Intel', 'intel'], ['Threat Hunt', 'hunt'], ['Mail & Malware', 'mail'],
  ['IOA Detections', 'detections'], ['Vulnerabilities', 'vulns'], ['Playbooks', 'playbooks'],
  ['SIEM Terminal', 'terminal'], ['After-Action Report', 'aar'], ['Frameworks', 'frameworks'],
  ['Training Lab', 'training'], ['Academy', 'academy'], ['Interview Room', 'interview'],
  ['Career Progress', 'career'],
]

const browser = await chromium.launch()
const page = await browser.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(String(e)))

// Click a sidebar item and wait until it really owns the page (aria-current),
// because labels can carry live badges ("Alert Triage100") and a failed
// click must not silently pass as a visit to the wrong view.
async function gotoView(label) {
  const btn = page.getByRole('button', { name: label }).first()
  await btn.click({ timeout: 10000 })
  for (let i = 0; i < 25; i++) {
    if ((await btn.getAttribute('aria-current').catch(() => null)) === 'page') return true
    await page.waitForTimeout(200)
  }
  return false
}

const pin = page.getByRole('switch', { name: 'Pinned guided mode' })
const serverGuided = async () =>
  (await page.request.get(BASE + '/api/soc/state').then(r => r.json()).catch(() => null))?.progress?.guidedMode ?? null

async function waitServer(expected, timeoutMs = 10000) {
  const start = Date.now()
  let v = null
  while (Date.now() - start < timeoutMs) {
    v = await serverGuided()
    if (v === expected) return true
    await page.waitForTimeout(300)
  }
  return v === expected
}

async function waitPin(expected, timeoutMs = 10000) {
  const start = Date.now()
  let v = null
  while (Date.now() - start < timeoutMs) {
    v = await pin.getAttribute('aria-checked').catch(() => null)
    if (v === expected) return true
    await page.waitForTimeout(250)
  }
  return v === expected
}

async function waitHints(target, timeoutMs = 10000) {
  const start = Date.now()
  let n = -1
  while (Date.now() - start < timeoutMs) {
    n = await page.getByTestId('guided-hint').count()
    if (n === target) return true
    await page.waitForTimeout(250)
  }
  return n === target
}

async function waitSwitchChecked(loc, expected, timeoutMs = 10000) {
  const start = Date.now()
  let v = null
  while (Date.now() - start < timeoutMs) {
    v = await loc.getAttribute('aria-checked').catch(() => null)
    if (v === expected) return true
    await page.waitForTimeout(250)
  }
  return v === expected
}

// ---- 0. Deterministic start: seed guided=ON and reload ----
await page.request.post(BASE + '/api/soc/action', { data: { type: 'guided-mode', enabled: true } })
await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.getByText('Welcome', { exact: false }).first().waitFor({ timeout: 30000 }).catch(() => {})
await page.getByText('Skip tour').click({ timeout: 5000 }).catch(() => {})
check('seed: server flag ON before assertions', await waitServer(true, 8000))
await page.waitForTimeout(1200)

// ---- 1. Header pin exists and reflects the seeded ON state ----
check('header: pinned guided-mode switch present', (await pin.count()) === 1)
check('seed: pin renders ON', await waitPin('true'))

// ---- 2. Every module renders its own GuidedHint strip while ON ----
let visited = 0
const missingOn = []
for (const [label, id] of NAV) {
  const arrived = await gotoView(label)
  const visible = (await page.getByTestId('guided-hint').count()) > 0
  if (arrived && visible) visited += 1
  else missingOn.push(id)
}
check(`hint strip renders on all 19 modules while ON, navigation verified (${visited})`, visited === NAV.length && missingOn.length === 0)

// ---- 3. Toggle OFF from the header pin ----
await gotoView('Frameworks')
await pin.click({ timeout: 5000 })
check('toggle: server flag flips OFF', await waitServer(false))
check('toggle: pin reflects OFF', await waitPin('false'))
check('toggle: hint strip disappears everywhere (exam conditions)', await waitHints(0))

// ---- 4. OFF state holds on other modules ----
await gotoView('Home')
await gotoView('Alert Triage')
check('off: no hint strip on Home or Alert Triage', (await page.getByTestId('guided-hint').count()) === 0)

// ---- 5. Persistence: reload keeps the profile flag ----
await page.reload({ waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2500)
const pinAfterReload = page.getByRole('switch', { name: 'Pinned guided mode' })
check('persist: server flag still OFF after reload', (await serverGuided()) === false)
check('persist: pin still OFF after reload', (await pinAfterReload.getAttribute('aria-checked')) === 'false')
check('persist: no hint strip after reload', (await page.getByTestId('guided-hint').count()) === 0)

// ---- 6. Back ON: strips return on the visited module ----
await pinAfterReload.click({ timeout: 5000 })
check('on again: server flag flips ON', await waitServer(true))
check('on again: pin reflects ON', await waitPin('true'))
check('on again: hint strip returns', await waitHints(1))

// ---- 7. Sync: triage's own toggle matches the header pin ----
check('nav: Alert Triage reachable after reload', await gotoView('Alert Triage'))
const triageSwitch = page.getByRole('switch', { name: 'Toggle guided mode' })
check('triage: local toggle present', (await triageSwitch.count()) === 1)
check('triage: local toggle in sync with header pin (ON)', await waitSwitchChecked(triageSwitch, 'true'))
await triageSwitch.click({ timeout: 5000 })
check('triage: flipping local toggle flips the server flag OFF', await waitServer(false))
check('triage: hint strip gone again', await waitHints(0))
// leave the platform in guided ON (the friendly default)
await pin.click({ timeout: 5000 })
check('restore: guided mode left ON', await waitServer(true))

check('browser: no console errors', errors.length === 0)
if (errors.length) console.log('  errors:', errors.slice(0, 5))

await browser.close()
const failed = results.filter(([, c]) => !c).length
console.log(`\n${results.length - failed}/${results.length} checks ${failed ? 'FAIL' : 'PASS'}`)
process.exit(failed ? 1 : 0)
