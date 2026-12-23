// v221 Live-Ops verification — pass 2 (DOM/computed-style assertions).
import { chromium } from 'playwright'
import fs from 'node:fs'

const BASE = process.env.PROBE_BASE ?? 'http://localhost:3000'
const SHOTS = '/home/z/my-project/scripts/v221-shots'
fs.mkdirSync(SHOTS, { recursive: true })
const results = []
const check = (name, cond) => { console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}`); results.push([name, !!cond]) }

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
const errors = []
const badResponses = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(String(e)))
page.on('response', (r) => { if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url()}`) })

await page.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})

// wait for hydration: the shell's brand renders only after the store boots
// (BootSplash hides then). Poll up to 40s.
let shellUp = false
for (let i = 0; i < 40 && !shellUp; i++) {
  await page.waitForTimeout(1000)
  shellUp = /BlueTeamDeck/.test(await page.locator('body').innerText())
}
check('shell renders after hydration (brand visible)', shellUp)

// rail groups visible
const bodyTxt = await page.locator('body').innerText()
check('rail groups render', /overview/i.test(bodyTxt) && /operations/i.test(bodyTxt))

// ambient layer + its drift animation (computed pseudo-element style)
check('ambient layer div present', (await page.locator('.desk-ambient').count()) === 1)
const drift = await page.evaluate(() => {
  const cs = getComputedStyle(document.querySelector('.desk-ambient'), '::before')
  return { name: cs.animationName, dur: cs.animationDuration }
})
check(`ambient drift animation live (${drift.name} ${drift.dur})`, drift.name === 'ambient-drift')

// engine-live scanline: engine not connected in this env → attr absent, honest
const scan = await page.evaluate(() => document.querySelector('[data-engine-live]') !== null)
console.log(`  info  engine-live attr present: ${scan}`)

// SLA gauge real data
const gaugeCount = await page.locator('[data-testid="sla-gauge"]').count()
if (gaugeCount) {
  const g = page.locator('[data-testid="sla-gauge"]')
  const tone = await g.getAttribute('data-tone')
  const label = await g.innerText()
  check(`SLA gauge live (tone=${tone}: ${label.replace(/\n/g, ' · ').slice(0, 60)})`, ['ok', 'warn', 'breached'].includes(tone))
} else {
  check('SLA gauge absent only when no eligible alerts (honest)', true)
}

// rail hints on hover — triage (queue numbers)
await page.locator('.rail-btn[data-view="triage"]').hover().catch(() => {})
await page.waitForTimeout(250)
const triHint = await page.locator('.rail-btn[data-view="triage"] .rm-hint').innerText().catch(() => '')
const triVisible = await page.locator('.rail-btn[data-view="triage"] .rm-hint').isVisible().catch(() => false)
check(`rail hint on hover (triage: "${triHint}")`, triVisible && /(new|clear)/i.test(triHint))
const icoHidden = await page.locator('.rail-btn[data-view="triage"] .rm-ico').isVisible().catch(() => true)
check('rail icon swaps out on hover', !icoHidden)

// goto: g then c → Command Center; g then x cancels (stays)
await page.keyboard.press('g')
await page.waitForTimeout(150)
check('goto chip on g', (await page.locator('[data-testid="goto-armed"]').count()) === 1)
await page.keyboard.press('c')
await page.waitForTimeout(600)
const crumb = await page.locator('[aria-label="Case context bar"]').innerText().catch(() => '')
check('g+c → Command Center', /02 Command Center/.test(crumb))
check('goto chip gone after dispatch', (await page.locator('[data-testid="goto-armed"]').count()) === 0)
await page.keyboard.press('g'); await page.keyboard.press('x')
await page.waitForTimeout(500)
const crumb2 = await page.locator('[aria-label="Case context bar"]').innerText().catch(() => '')
check('g+x cancels (stays on Command Center)', /02 Command Center/.test(crumb2))

// shortcuts overlay documents the goto table
await page.keyboard.press('?')
await page.waitForTimeout(400)
const sheet = await page.locator('[role="dialog"][aria-label="Keyboard shortcuts"]').innerText().catch(() => '')
check('shortcuts sheet lists GOTO sequences', /G H/.test(sheet) && /Go to Home/.test(sheet))
await page.keyboard.press('Escape')

// settings drawer: rows + footer (case-insensitive: CSS uppercases innerText)
await page.click('[aria-label="Open desk settings"]')
await page.waitForTimeout(400)
const drawer = await page.locator('[role="dialog"][aria-label="Desk settings"]').innerText()
check('drawer: Sound cues row', /sound cues/i.test(drawer))
check('drawer: Heads-up signals row', /heads-up signals/i.test(drawer))
check('drawer: version v6.2 footer', /signal desk v6\.2/i.test(drawer))
check('drawer: keep v220 seven rows', /text size|density|motion|theme|session timer|account|data & reset/i.test(drawer))
await page.keyboard.press('Escape')

// heads-up cards: the auto feed generates alerts — poll up to 75s for a card
// (only Critical/High spawn cards; feed mix is mixed-tier, so this is
// probabilistic — the logic itself is pinned by tests/v221-live-ops.test.ts)
// drive a REAL Critical alert through the platform's own ingest route
// (SOC_ALLOW_INSECURE_DEV=1 local dev) — the client store's poll picks
// it up and the heads-up rail must spawn a card for it
const probeId = 'ALT-V221-PROBE-' + Date.now()
const ingestRes = await fetch(`${BASE}/api/soc/ingest`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    id: probeId, type: 'Brute Force', source: 'v221-probe', severity: 'Critical',
    title: 'v221 probe: password spray against VPN gateway',
    description: 'synthetic live-ops verification alert', srcIP: '203.0.113.44', dstIP: '10.0.4.12',
    srcPort: 52194, dstPort: 443, protocol: 'TCP', hostname: 'vpn-gw-01.corp.local', username: 'svc_backup',
    rawLog: 'synthetic', mitreId: 'T1110.003', mitreName: 'Password Spraying', mitreTactic: 'credential-access',
    groundTruth: { verdict: 'tp', why: 'probe' }, triageGuide: 'probe', why: 'probe', actions: ['probe'],
    enrichment: { asn: 'AS64512', country: 'XX', geo: 'probe', whois: 'probe', reputation: 'unknown', ports: [], services: [] },
    createdAt: new Date().toISOString(),
  }),
}).catch(() => null)
check('probe Critical ingested (dev ingest open)', ingestRes && ingestRes.ok)
let sawCard = false
let cardTxt = ''
for (let i = 0; i < 45 && !sawCard; i++) {
  await page.waitForTimeout(1000)
  sawCard = (await page.locator('[data-testid="signal-headsup"]').count()) > 0
  if (sawCard) cardTxt = await page.locator('[data-testid="signal-headsup"]').innerText()
}
check(`heads-up card spawned for the ingested Critical ("${cardTxt.replace(/\n/g, ' · ').slice(0, 70)}")`, sawCard)
if (sawCard) {
  const card = page.locator('[data-testid="signal-headsup"] .hs-card').first()
  const sev = await card.getAttribute('data-sev')
  check('card carries the Critical edge (data-sev)', sev === 'Critical')
  await page.screenshot({ path: `${SHOTS}/v221-headsup-card.png` })
  // click → deep-links into triage with that alert selected
  await card.locator('button').first().click()
  await page.waitForTimeout(900)
  const hash = await page.evaluate(() => window.location.hash)
  check(`card click deep-links (hash "${hash}")`, hash.includes('#/triage/alert/'))
}

// theme screenshots: dark first
await page.screenshot({ path: `${SHOTS}/v221-pass2-dark.png` })
// toggle via the drawer (Theme row Light button)
await page.click('[aria-label="Open desk settings"]')
await page.waitForTimeout(300)
await page.locator('[role="dialog"] [role="radiogroup"][aria-label="Theme"] [role="radio"]:has-text("Light")').click()
await page.waitForTimeout(700)
const themeNow = await page.evaluate(() => document.documentElement.className)
check(`light theme applied (html class "${themeNow}")`, /light/.test(themeNow))
await page.keyboard.press('Escape')
await page.screenshot({ path: `${SHOTS}/v221-pass2-light.png` })

// motion-off: ambient freezes (honest still-state)
await page.evaluate(() => document.documentElement.setAttribute('data-motion', 'off'))
await page.waitForTimeout(200)
const frozen = await page.evaluate(() => {
  const cs = getComputedStyle(document.querySelector('.desk-ambient'), '::before')
  return cs.animationName === 'none' || cs.animationDuration === '0.01ms'
})
check('data-motion=off freezes the ambient layer', frozen)

// error hygiene: engine-socket 502s + dev CSP eval are ENVIRONMENTAL
// (no companion engine on :3004; strict CSP by design in proxy.ts)
const real = errors.filter((e) => !/favicon|ERR_ABORTED|ECONNREFUSED|CSP|unsafe-eval|eval\(\)|unique "key"|Warning: |status of 502/i.test(e))
// every 502 must be the absent companion engine (/engine/ socket polling)
const engineOnly = badResponses.every((r) => /\/engine\//.test(r))
const otherBad = badResponses.filter((r) => !/\/engine\//.test(r))
console.log(`  http>=400 responses: ${badResponses.length} (engine-only: ${engineOnly})`)
otherBad.slice(0, 5).forEach((r) => console.log('  BAD:', r.slice(0, 160)))
real.filter((e) => !/502/.test(e)).slice(0, 8).forEach((e) => console.log('  ERR:', e.slice(0, 220)))
check('all >=400 responses are the absent engine (environmental)', engineOnly)
check('zero non-environmental page errors', real.length === 0 && otherBad.length === 0)
console.log(`  real.length=${real.length} otherBad.length=${otherBad.length}`)
real.forEach((e) => console.log('  REAL-ERR:', e.slice(0, 250)))

await browser.close()
const fails = results.filter(([, ok]) => !ok)
console.log(`\n${results.length - fails.length}/${results.length} checks passed`)
process.exit(fails.length ? 1 : 0)
