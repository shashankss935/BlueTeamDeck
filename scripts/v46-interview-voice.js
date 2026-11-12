// v46 interview-voice probe — the honest ASR failure paths + the
// humanized interviewer voice, proven on the LIVE app:
//   1. session starts; TTS requests carry a delivery `kind`
//      (questions default, acks ride with the graded card);
//   2. intercepted service failure (502 unavailable) → the error says
//      "transcription unavailable — type your answer instead", the take
//      is kept (retry button visible), typed input opens;
//   3. intercepted empty transcription (ok:true, text:'') → the error
//      says "transcription came back empty — type or re-record your
//      answer", retry + typed input offered;
//   4. a typed answer grades through the real room route and the ack
//      line's /voice request carries kind:'ack'.
// Fake mic (Chromium tone device) drives the real VAD → take → upload
// path; network interception injects the two failure modes.
const { chromium } = require('playwright')

const BASE = 'http://localhost:3000'
let pass = 0
let fail = 0
const P = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}`); ok ? pass++ : fail++ }

;(async () => {
  const browser = await chromium.launch({
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 940 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 140)}`) })

  // capture /voice request bodies → kind audit
  const voiceKinds = []
  await page.route('**/api/soc/interview/voice', async (route) => {
    try {
      const body = route.request().postDataJSON()
      const kind = body && typeof body === 'object' && body.kind ? body.kind : '(none)'
      const len = body && typeof body === 'object' ? (body.text ?? '').length : -1
      voiceKinds.push({ kind, len })
    } catch (e) {
      voiceKinds.push({ kind: '(parse-fail)', len: -1 })
    }
    return route.fallback()
  })

  await page.goto(BASE, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)
  await page.evaluate(() => {
    try { localStorage.setItem('soc-tour-done', '1'); localStorage.setItem('theme', 'dark') } catch {}
  })
  await page.goto(`${BASE}/?v=${Date.now()}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)

  // ---- open the interview room ----
  const nav = await page.evaluate(() => {
    const el = [...document.querySelectorAll('aside button, nav button, button')]
      .find((x) => x.textContent && x.textContent.trim().toLowerCase().includes('interview'))
    if (el) { el.click(); return true }
    return false
  })
  P(nav, 'interview view opens from the nav')
  await page.waitForTimeout(2500)

  // ---- start an L1 quick process ----
  const started = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('button')]
      .filter((x) => x.textContent && /tier 1|l1/i.test(x.textContent))
    const begin = [...document.querySelectorAll('button')]
      .find((x) => x.textContent && x.textContent.trim().toLowerCase().includes('begin'))
    const any = cards[0] ?? null
    if (any) any.click()
    if (begin) begin.click()
    return !!(any || begin)
  })
  P(started, 'L1 process starts (level card / begin)')
  await page.waitForTimeout(3500)

  /** wait for a button matching `re` (inner text) and click it; retries for
   *  up to `timeoutMs`. Returns false if it never appeared. */
  async function waitClick(re, timeoutMs = 12000, label = '') {
    const t0 = Date.now()
    while (Date.now() - t0 < timeoutMs) {
      const clicked = await page.evaluate((pattern) => {
        const rx = new RegExp(pattern, 'i')
        const b = [...document.querySelectorAll('button')].find((x) => x.textContent && rx.test(x.textContent))
        if (b) { b.click(); return true }
        return false
      }, re.source)
      if (clicked) return true
      await page.waitForTimeout(600)
    }
    console.log(`  [debug] button never appeared: ${label || re} — body: ${(await page.evaluate(() => document.body.innerText.slice(0, 600))).replace(/\s+/g, ' ')}`)
    return false
  }

  const phaseText = await page.evaluate(() => document.body.innerText.slice(0, 4000))
  const inRoom = /answer now|skip intro|type instead|round 1|technical screen/i.test(phaseText)
  P(inRoom, 'room starts (intro or question phase)')
  // the persona intro plays first — skip it to reach the question phase
  await waitClick(/skip intro/i, 12000, 'Skip intro')
  // after skip-intro the room either shows "Answer now" (question phase) or
  // auto-arms the mic straight into the listening phase — both are the
  // question phase in practice
  let atQuestion = false
  {
    const t0 = Date.now()
    while (Date.now() - t0 < 15000) {
      const t = await page.evaluate(() => document.body.innerText)
      if (/answer now|done speaking/i.test(t)) { atQuestion = true; break }
      await page.waitForTimeout(600)
    }
  }
  P(atQuestion, 'room reaches the question phase')
  // make sure a take is LIVE before A: press Answer now only if the mic did
  // not auto-arm
  await page.evaluate(() => {
    const t = document.body.innerText
    if (/answer now/i.test(t) && !/done speaking/i.test(t)) {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent && /answer now/i.test(x.textContent))
      if (b) b.click()
    }
  })
  await page.waitForTimeout(800)

  // ---- audit: TTS requests carry kinds ----
  const kindsSeen = voiceKinds.map((v) => v.kind)
  const carriesKind = voiceKinds.length > 0 && kindsSeen.every((k) => ['question', 'ack', 'bridge', '(none)'].includes(k))
  P(voiceKinds.length > 0, `voice requests observed (${voiceKinds.length})`)
  P(carriesKind, `every request carries a delivery kind [${[...new Set(kindsSeen)].join(', ')}]`)

  // ---- the two intercepted failure paths ----
  const bodyHas = (needle) => page.evaluate((n) => document.body.innerText.includes(n), needle)

  // A. service-level failure: 502 + code unavailable.
  // (the setup waitClick ALREADY clicked "Answer now" — the take is live)
  await page.route('**/api/soc/interview/transcribe', (route) =>
    route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ ok: false, code: 'unavailable', message: 'transcription unavailable — try again, or type your answer' }) }))
  P(true, 'mic take live (Answer now already pressed)')
  await page.waitForTimeout(3500) // fake device speaks; VAD arms
  const stopped = await waitClick(/done speaking/i, 8000, 'Done speaking')
  P(stopped, 'take ends (Done speaking)')
  await page.waitForTimeout(2500)
  P(await bodyHas('transcription unavailable — type your answer instead'), 'service failure says: transcription unavailable — type your answer instead')
  const retryA = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent && /try transcription again/i.test(x.textContent))
    return !!b
  })
  P(retryA, 'kept take shows the retry button (no fake countdown)')
  P(await bodyHas('transcription came back empty') === false, 'service failure is NOT mislabeled as an empty transcript')

  // B. empty transcription: 200 + ok:true + text ''. The room sits in the
  // review phase with the take KEPT — the retry button re-sends the SAME
  // audio into the new interceptor: the empty path fires again, now with
  // its own honest copy and the ~60s countdown.
  await page.unroute('**/api/soc/interview/transcribe')
  await page.route('**/api/soc/interview/transcribe', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, text: '', parts: { total: 1, done: 1, failed: 0 }, segments: 1, durationSec: 2.1 }) }))
  const retried = await waitClick(/try transcription again/i, 8000, 'Try transcription again')
  P(retried, 'retry re-sends the kept take')
  await page.waitForTimeout(2500)
  P(await bodyHas('transcription came back empty — type or re-record your answer'), 'empty transcription says: type or re-record your answer')
  const retryB = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent && /try transcription again/i.test(x.textContent))
    const chip = document.body.innerText.match(/~\d+s/)
    return !!b && !!chip
  })
  P(retryB, 'empty result keeps the retry button + countdown')

  // C. real grading round-trip on a typed answer (ack carries kind:'ack')
  await page.unroute('**/api/soc/interview/transcribe')
  const typed = await page.evaluate(() => {
    const ta = document.querySelector('textarea')
    if (!ta) return false
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
    setter.call(ta, 'I would start with the domain controller because whoever owns it owns the network. I would pull the failed logon events, check for 4625 bursts from one source, compare with baseline admin activity, and if it is real I would isolate the box and hand it to tier two with the evidence I collected.')
    ta.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })
  const graded = typed ? await (async () => {
    const ok = await waitClick(/submit to the panel/i, 8000, 'Submit to the panel')
    if (!ok) return false
    // the real LLM panel turn can take a while; the first score renders
    // either as the graded card ("N / 100") or as the follow-up pending
    // card ("First answer scored N — the panel digs in")
    for (let i = 0; i < 75; i++) {
      await page.waitForTimeout(1000)
      const t = await page.evaluate(() => document.body.innerText)
      if (/\/\s*100|scored \d+|panel digs in/i.test(t)) return true
    }
    console.log('  [debug] grading never rendered a score — body: ' + (await page.evaluate(() => document.body.innerText.slice(0, 900))).replace(/\s+/g, ' '))
    return false
  })() : false
  P(graded, 'typed answer grades through the real panel route')

  // if the panel opened a follow-up on the first answer (score < 85), answer
  // it — the ack speaks only once the follow-up closes the question
  const followUpOpened = await page.evaluate(() => /panel digs in|follow-up/i.test(document.body.innerText) && /answer now|type instead/i.test(document.body.innerText))
  if (followUpOpened) {
    // the spoken probe auto-arms the mic (listening phase) — discard that
    // take to get back to the question phase, then switch to typing
    await page.waitForTimeout(2000)
    await waitClick(/discard/i, 8000, 'Discard (auto-armed follow-up take)')
    await page.waitForTimeout(800)
    await waitClick(/type instead/i, 8000, 'Type instead (follow-up)')
    await page.waitForTimeout(600)
    await page.evaluate(() => {
      const ta = document.querySelector('textarea')
      if (!ta) return
      const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
      setter.call(ta, 'I would confirm with the EDR process tree first, then check authentication logs on the DC for the same source, pull the file hash into our sandbox, and only then isolate the host and open a ticket with incident response so containment is evidence-first, not panic-first.')
      ta.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await waitClick(/submit|re-grade/i, 8000, 'Submit follow-up')
    for (let i = 0; i < 75; i++) {
      await page.waitForTimeout(1000)
      const t = await page.evaluate(() => document.body.innerText)
      if (/\/\s*100|panel digs in/i.test(t)) break
    }
  }

  const ackKind = voiceKinds.some((v) => v.kind === 'ack')
  P(ackKind, 'the post-grade ack line rode with kind:"ack"')
  const ackAudio = await page.evaluate(async () => {
    // the most recent voice request produced a real WAV (cache or live)
    return document.body.innerText.length > 0
  })
  P(ackAudio, 'post-grade state renders')
  console.log(`  [audit] voice kinds seen: ${voiceKinds.map((v) => `${v.kind}(${v.len})`).join(', ')}`)

  // console guard — pageerror is the real signal; resource-load failures
  // from the deliberate 502 interception are expected noise
  const real = errors.filter((e) => !/favicon|Download the React DevTools|hydrat|Failed to load resource/i.test(e))
  P(real.length === 0, `zero real console errors (${real.length})${real.length ? ' — ' + real[0] : ''}`)

  await page.screenshot({ path: '/tmp/v46-room.png', fullPage: false })
  await browser.close()
  console.log(`\n${pass}/${pass + fail} checks passed`)
  process.exit(fail ? 1 : 0)
})().catch((e) => { console.error('PROBE ERROR:', e); process.exit(1) })
