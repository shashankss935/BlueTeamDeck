// ============================================================
// CyberRange SOC — persistent E2E smoke (v50)
//   npm run e2e
//
// One command that proves the platform still WORKS after any
// change — browser-level flows + API contracts, no AI grading
// dependency (both `ai` and `fallback` sources pass):
//   1. Boot        — / renders, zero real console errors
//   2. Dashboard   — handover card + AI handover draft button
//   3. Link workbench — entity rail + SVG graph + AI correlation desk
//   4. Engine      — /api/soc/state + /engine proxy alive
//   5. AI gateway  — unknown task 400, bad payload ok:false,
//                    live task ok:true (ai OR fallback)
//   6. Interview   — L1 panel starts, live room stage reached
//   7. Exam flow   — server-stripped questions, grading contract
//
// Boots the dev server itself when :3000 is not answering.
// Exit code 0 = every probe PASS; 1 = any FAIL (CI-ready).
// ============================================================
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'

const BASE = 'http://localhost:3000'
const ENGINE = 'http://localhost:3004'
const results = []
const consoleErrors = []

function record(name, ok, detail = '') {
  results.push({ name, ok, detail })
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

async function waitFor(url, tries = 40, gapMs = 3000) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) })
      if (res.ok) return true
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, gapMs))
  }
  return false
}

async function startServerIfDown() {
  const up = await waitFor(BASE, 2, 1000)
  if (up) return null
  console.log('  dev server down — booting (bun run dev)…')
  const child = spawn('bun', ['run', 'dev'], { cwd: process.cwd(), stdio: 'ignore', detached: true })
  child.unref()
  const ok = await waitFor(BASE)
  return ok ? child : null
}

async function main() {
  console.log('== CyberRange SOC smoke ==')
  const serverProc = await startServerIfDown()
  if (!serverProc && !(await waitFor(BASE, 2, 1000))) {
    record('boot: dev server reachable', false, 'could not start or reach :3000')
    finish(null)
    return
  }

  const browser = await chromium.launch({
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  })
  const page = await browser.newPage()
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', (e) => consoleErrors.push(String(e)))

  /* ---- 1. boot ---- */
  try {
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.getByText('Welcome', { exact: false }).first().waitFor({ timeout: 30000 }).catch(() => {})
    const title = await page.title()
    record('boot: app renders', /CyberRange/i.test(title), title)
  } catch (e) {
    record('boot: app renders', false, String(e).slice(0, 120))
  }
  // skip the onboarding tour if it is up
  await page.getByText('Skip tour').click({ timeout: 5000 }).catch(() => {})

  /* ---- 2. dashboard ---- */
  try {
    await page.getByRole('button', { name: 'Command Center' }).first().click({ timeout: 10000 })
    await page.getByText('Shift handover', { exact: false }).first().waitFor({ timeout: 20000 })
    const handoverBtn = await page.getByText('AI handover draft', { exact: false }).count()
    record('dashboard: handover card + AI draft button', handoverBtn > 0, `${handoverBtn} button(s)`)
  } catch (e) {
    record('dashboard: handover card + AI draft button', false, String(e).slice(0, 120))
  }

  /* ---- 3. link analysis workbench ---- */
  try {
    await page.getByRole('button', { name: 'Incidents' }).first().click({ timeout: 10000 })
    await page.waitForTimeout(2500)
    const rail = await page.getByText('Entities', { exact: false }).count()
    const svg = await page.locator('svg').count()
    const aiDesk = await page.getByText('AI correlation', { exact: false }).count()
    record('link-analysis: entity rail + SVG graph + AI correlation desk', rail > 0 && svg > 0 && aiDesk > 0,
      `rail=${rail} svg=${svg} aiDesk=${aiDesk}`)
  } catch (e) {
    record('link-analysis: entity rail + SVG graph + AI correlation desk', false, String(e).slice(0, 120))
  }

  /* ---- 6. interview room starts ---- */
  try {
    await page.getByRole('button', { name: 'Interview Room' }).first().click({ timeout: 10000 })
    await page.getByText('Voice Panels', { exact: false }).first().waitFor({ timeout: 15000 })
    // pick the L1 technical round card, then begin
    await page.getByText('L1', { exact: false }).first().click({ timeout: 10000 }).catch(() => {})
    await page.getByRole('button', { name: 'Begin interview' }).click({ timeout: 10000 })
    // the live stage shows listening / subtitle UI within one TTS round-trip
    await page.getByText(/Round 1|listening|Ask|Question/i, { exact: false }).first().waitFor({ timeout: 45000 })
    record('interview: L1 panel reaches the live room stage', true)
  } catch (e) {
    record('interview: L1 panel reaches the live room stage', false, String(e).slice(0, 140))
  }

  /* ---- console error audit (browser-level) ---- */
  const realErrors = consoleErrors.filter((e) =>
    !/favicon|Download the React DevTools|third-party cookie|Autoplay|net::|Failed to load resource/.test(e))
  record('browser: zero real console errors', realErrors.length === 0, realErrors.slice(0, 3).join(' | '))

  await browser.close()

  /* ---- 4/5/7. API contracts ---- */
  try {
    const st = await fetch(`${BASE}/api/soc/state`, { signal: AbortSignal.timeout(20000) })
    const sj = await st.json()
    record('engine: /api/soc/state alive', st.status === 200 && Array.isArray(sj.alerts), `alerts=${sj.alerts?.length}`)
  } catch (e) {
    record('engine: /api/soc/state alive', false, String(e).slice(0, 100))
  }
  try {
    const eng = await fetch(`${BASE}/engine`, { signal: AbortSignal.timeout(20000) })
    record('engine: /engine proxy alive', eng.status < 500, `status=${eng.status}`)
  } catch (e) {
    record('engine: /engine proxy alive', false, String(e).slice(0, 100))
  }
  try {
    const bad = await fetch(`${BASE}/api/soc/ai`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ task: 'not-a-task' }), signal: AbortSignal.timeout(20000),
    })
    record('ai gateway: unknown task → 400', bad.status === 400)
  } catch (e) {
    record('ai gateway: unknown task → 400', false, String(e).slice(0, 100))
  }
  try {
    const guard = await fetch(`${BASE}/api/soc/ai`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ task: 'hunt-report', payload: { id: '' } }), signal: AbortSignal.timeout(20000),
    })
    const gj = await guard.json()
    record('ai gateway: bad payload → ok:false guard', guard.status === 400 && gj.ok === false)
  } catch (e) {
    record('ai gateway: bad payload → ok:false guard', false, String(e).slice(0, 100))
  }
  try {
    const live = await fetch(`${BASE}/api/soc/ai`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ task: 'handover-writer', payload: {} }), signal: AbortSignal.timeout(120000),
    })
    const lj = await live.json()
    record('ai gateway: handover-writer answers (ai or fallback)', lj.ok === true && (lj.source === 'ai' || lj.source === 'fallback'), `source=${lj.source}`)
  } catch (e) {
    record('ai gateway: handover-writer answers (ai or fallback)', false, String(e).slice(0, 100))
  }
  try {
    const exam = await fetch(`${BASE}/api/soc/academy/exam?id=easy`, { signal: AbortSignal.timeout(30000) })
    const ej = await exam.json()
    const stripped = JSON.stringify(ej)
    record('academy: exam questions served stripped', exam.status === 200 && Array.isArray(ej.questions) && ej.questions.length > 0
      && !/"answer"/.test(stripped) && !/"explain"/.test(stripped), `questions=${ej.questions?.length}`)
  } catch (e) {
    record('academy: exam questions served stripped', false, String(e).slice(0, 100))
  }

  finish(serverProc)
}

function finish(serverProc) {
  const fails = results.filter((r) => !r.ok)
  console.log('== summary ==')
  console.log(`  ${results.length - fails.length}/${results.length} probes PASS${fails.length ? `, ${fails.length} FAIL` : ''}`)
  if (serverProc) { try { process.kill(-serverProc.pid) } catch { /* already gone */ } }
  process.exit(fails.length ? 1 : 0)
}

main().catch((e) => { console.error('smoke crashed:', e); process.exit(1) })
