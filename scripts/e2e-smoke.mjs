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
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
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

function listFiles(dir, exts, out = []) {
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) listFiles(p, exts, out)
    else if (exts.some((e) => name.endsWith(e))) out.push(p)
  }
  return out
}

/** U3 (v211.2) — the answer-key leak scan. The upgrade-lesson quiz banks,
 *  the guided-walkthrough checks and the professor part checks carry
 *  answer indices + explanations; those strings must NEVER appear in a
 *  client chunk. needles.txt lives next to this script and is generated
 *  from the server-only answer data (one distinctive 60-char explain
 *  slice per question). */
function scanBundleForAnswerKeys() {
  const needlesFile = join(import.meta.dir, 'u3-answer-needles.txt')
  const chunksDir = join(import.meta.dir, '..', '.next', 'static', 'chunks')
  if (!existsSync(needlesFile) || !existsSync(chunksDir)) {
    record('u3 bundle scan: answer-key needles absent from every client chunk', false,
      existsSync(needlesFile) ? 'no client build found (.next/static/chunks)' : 'needles file missing (scripts/u3-answer-needles.txt)')
    return
  }
  const needles = readFileSync(needlesFile, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l.length > 20)
  const chunks = listFiles(chunksDir, ['.js', '.mjs'])
  const hits = []
  for (const f of chunks) {
    const src = readFileSync(f, 'utf8')
    for (const n of needles) {
      if (src.includes(n)) { hits.push(`${f.split('/').pop()} ← ${n.slice(0, 30)}…`); break }
    }
  }
  record('u3 bundle scan: answer-key needles absent from every client chunk', hits.length === 0,
    hits.length ? `${hits.length} chunk(s) carry answer keys: ${hits.slice(0, 5).join(' | ')}` : `${chunks.length} chunks scanned, ${needles.length} needles`)
}

async function main() {
  console.log('== CyberRange SOC smoke ==')
  /* ---- 0. U3 answer-key bundle scan (static, before any server boot) ---- */
  scanBundleForAnswerKeys()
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

  /* ---- v199 U5/U6: Hunt + Detection Engineering mode E2E ----
   * FEATURE_STATUS rows 29/30: both modes were Verified-Code only. These
   * probes run each mode end-to-end through the training API: start →
   * graded decisions with a real answer → complete (the full loop the
   * browser exercises), with verdict-stripping checked on the wire. */
  try {
    const start = await fetch(`${BASE}/api/soc/training`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'start', selection: { level: 'L3', mode: 'hunt', categories: [], difficulty: 'advanced', length: 'standard', skills: [], seed: 991 } }),
      signal: AbortSignal.timeout(30000),
    })
    const sj = await start.json()
    const huntKinds = (sj.decisions ?? []).map((d) => d.kind)
    const strippedHunt = JSON.stringify(sj.decisions ?? [])
    record('hunt mode E2E: L3 hunt starts + hypothesis script compiles',
      start.status === 200 && sj.ok === true
      && huntKinds.includes('hypothesis') && huntKinds.includes('query-select')
      && huntKinds.includes('summary')
      && !/"verdict"\s*:\s*"(correct|partial|incorrect)"/.test(strippedHunt),
      `kinds=${huntKinds.join(',')}`.slice(0, 80))
    // answer one hunt decision end-to-end (the graded loop)
    const d0 = sj.decisions?.[0]
    if (d0?.options?.length) {
      const dec = await fetch(`${BASE}/api/soc/training`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'decide', decisionId: d0.id, answer: [d0.options[0].id] }),
        signal: AbortSignal.timeout(20000),
      })
      const dj = await dec.json()
      record('hunt mode E2E: decision grades server-side', dec.status === 200 && dj.decision?.verdict !== undefined && !!dj.decision?.feedback, `verdict=${dj.decision?.verdict}`)
    } else {
      // written answers (hypothesis/summary) submit a string
      const dec = await fetch(`${BASE}/api/soc/training`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'decide', decisionId: d0.id, answer: 'Hypothesis: lateral movement via scheduled task persistence on an endpoint, testable via process lineage and autoruns telemetry.' }),
        signal: AbortSignal.timeout(20000),
      })
      const dj = await dec.json()
      record('hunt mode E2E: decision grades server-side', dec.status === 200 && dj.decision?.verdict !== undefined && !!dj.decision?.feedback, `verdict=${dj.decision?.verdict}`)
    }
    await fetch(`${BASE}/api/soc/training`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'abandon' }), signal: AbortSignal.timeout(10000),
    }).catch(() => {})
  } catch (e) {
    record('hunt mode E2E: L3 hunt starts + hypothesis script compiles', false, String(e).slice(0, 100))
    record('hunt mode E2E: decision grades server-side', false, 'start failed')
  }

  try {
    const start = await fetch(`${BASE}/api/soc/training`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'start', selection: { level: 'L3', mode: 'detection', categories: [], difficulty: 'advanced', length: 'standard', skills: [], seed: 992 } }),
      signal: AbortSignal.timeout(30000),
    })
    const sj = await start.json()
    const detKinds = (sj.decisions ?? []).map((d) => d.kind)
    const hasTune = detKinds.includes('tune') || detKinds.includes('rule-review')
    record('detection mode E2E: L3 detection starts + rule-review/tune script compiles',
      start.status === 200 && sj.ok === true
      && hasTune && detKinds.includes('summary'),
      `kinds=${detKinds.join(',')}`.slice(0, 80))
    const d0 = sj.decisions?.[0]
    if (d0?.options?.length) {
      const dec = await fetch(`${BASE}/api/soc/training`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'decide', decisionId: d0.id, answer: [d0.options[0].id] }),
        signal: AbortSignal.timeout(20000),
      })
      const dj = await dec.json()
      record('detection mode E2E: decision grades server-side', dec.status === 200 && dj.decision?.verdict !== undefined && !!dj.decision?.feedback, `verdict=${dj.decision?.verdict}`)
    } else {
      const dec = await fetch(`${BASE}/api/soc/training`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'decide', decisionId: d0.id, answer: 'Rule fires on any office parent spawning encoded PowerShell; recommend parent-child constraint plus encoding-length threshold to cut the benign installer noise.' }),
        signal: AbortSignal.timeout(20000),
      })
      const dj = await dec.json()
      record('detection mode E2E: decision grades server-side', dec.status === 200 && dj.decision?.verdict !== undefined && !!dj.decision?.feedback, `verdict=${dj.decision?.verdict}`)
    }
    await fetch(`${BASE}/api/soc/training`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'abandon' }), signal: AbortSignal.timeout(10000),
    }).catch(() => {})
  } catch (e) {
    record('detection mode E2E: L3 detection starts + rule-review/tune script compiles', false, String(e).slice(0, 100))
    record('detection mode E2E: decision grades server-side', false, 'start failed')
  }

  // ============================================================
  // v200 probe — Guide Mode (the platform-wide teaching layer):
  //   ON  → the guide overlay teaches on every module visited
  //         (how this works + how to investigate) and the master
  //         switch sits in the header.
  //   OFF → NOTHING renders anywhere (overlay, hint, coach all
  //         vanish — exam conditions).
  // ============================================================
  try {
    const { chromium } = await import('playwright')
    const browser = await chromium.launch()
    const page = await browser.newPage()
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 45000 })
    // the platform streams (engine socket) — networkidle never settles; wait
    // for the shell itself instead
    await page.waitForSelector('[data-testid="guide-mode-switch"]', { timeout: 45000 })

    // ON (default for a fresh profile): the overlay + hint teach
    const taught = []
    for (const v of ['triage', 'coldcase', 'mail', 'hunt', 'intel', 'detections', 'network', 'incidents']) {
      await page.locator(`button[data-view="${v}"]`).last().click()
      // the overlay mounts after a rAF + a 0ms localStorage hydrate timer —
      // poll for it up to 5s instead of a fixed sleep (engine streams can
      // delay the first paint of a module under load)
      let overlay = null
      for (let i = 0; i < 25 && !overlay; i++) {
        overlay = await page.$(`[data-testid="guide-overlay-${v}"]`)
        if (!overlay) await page.waitForTimeout(200)
      }
      const works = overlay ? await overlay.evaluate((n) => n.textContent ?? '') : ''
      taught.push({
        v,
        overlay: !!overlay,
        teaches: /how this module works/i.test(works) && /How to investigate here/i.test(works),
        hasSteps: /step walkthrough/i.test(works),
      })
    }
    const allOverlay = taught.every((t) => t.overlay)
    const allTeach = taught.every((t) => t.teaches)
    const allSteps = taught.every((t) => t.hasSteps)
    record('guide mode ON: overlay teaches how-it-works + investigation on every module', allOverlay && allTeach && allSteps,
      `${taught.length} modules — overlay=${taught.filter((t) => t.overlay).length} teach=${taught.filter((t) => t.teaches).length} steps=${taught.filter((t) => t.hasSteps).length}`)

    // OFF: flip the master switch; overlay, hint and coach must all vanish
    await page.locator(`button[data-view="triage"]`).last().click()
    await page.waitForTimeout(500)
    await page.click('[data-testid="guide-mode-switch"] button[role="switch"]')
    await page.waitForTimeout(900)
    const gone = []
    for (const v of ['triage', 'coldcase', 'mail', 'hunt', 'intel', 'detections']) {
      await page.locator(`button[data-view="${v}"]`).last().click()
      await page.waitForTimeout(500)
      const overlay = await page.$(`[data-testid="guide-overlay-${v}"]`)
      const hint = await page.$('[data-testid="guided-hint"]')
      const coach = v === 'triage' ? await page.$('[data-soc-guide="triage.coach"]') : null
      gone.push({ v, overlay, hint, coach })
    }
    const clean = gone.every((g) => !g.overlay && !g.hint && (g.v !== 'triage' || !g.coach))
    record('guide mode OFF: overlay, hint and coach render nothing (exam conditions)', clean,
      gone.map((g) => `${g.v}:${g.overlay ? 'OVERLAY-STILL-UP' : 'clean'}`).join(' '))

    // switch back ON: teaching returns
    await page.click('[data-testid="guide-mode-switch"] button[role="switch"]')
    await page.waitForTimeout(700)
    await page.locator(`button[data-view="hunt"]`).last().click()
    await page.waitForTimeout(700)
    const back = await page.$('[data-testid="guide-overlay-hunt"]')
    record('guide mode ON again: teaching returns after re-enable', !!back)
    await browser.close()
  } catch (e) {
    record('guide mode ON: overlay teaches how-it-works + investigation on every module', false, String(e).slice(0, 100))
    record('guide mode OFF: overlay, hint and coach render nothing (exam conditions)', false, 'browser probe failed')
    record('guide mode ON again: teaching returns after re-enable', false, 'browser probe failed')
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
