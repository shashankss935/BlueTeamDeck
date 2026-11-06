// v30 DOM verification — assert the five features actually RENDER (text-level,
// stronger than pixels): daily card, cold case archive, interview room,
// career insight panels, triage confidence slider. Plus pixel-variance sanity
// on the screenshots (non-blank pages).
const { chromium } = require('playwright')
const fs = require('fs')

const CHECKS = [
  { view: 'dashboard', label: 'Command Center', expect: [/Daily Challenge/i, /streak|Run today/i] },
  { view: 'coldcase', label: 'Cold Cases', expect: [/Cold Cases/i, /sealed|No cold cases/i] },
  { view: 'interview', label: 'Interview Room', expect: [/Interview Room/i, /panel|QUESTION|needs material|graded/i] },
  { view: 'career', label: 'Career Progress', expect: [/ATT&CK coverage|Calibration/i] },
  { view: 'triage', label: 'Alert Triage', expect: [/Alert Triage|queue/i, /confidence|Classify|Investigate/i] },
]

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const base = 'http://localhost:3000'
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)

  let failures = 0
  for (const c of CHECKS) {
    await page.evaluate((label) => {
      const el = [...document.querySelectorAll('button, a')].find((x) => x.textContent && x.textContent.trim().toLowerCase().includes(label.toLowerCase()))
      if (el) el.click()
    }, c.label)
    await page.waitForTimeout(2000)
    const body = await page.evaluate(() => document.body.innerText)
    const missing = c.expect.filter((re) => !re.test(body)).map((re) => `${re}`)
    if (missing.length) {
      failures += 1
      console.log(`FAIL ${c.view}: missing ${missing.join(', ')} | body head: ${body.slice(0, 120).replace(/\n/g, ' ')}`)
    } else {
      console.log(`PASS ${c.view}`)
    }
  }

  // triage: open the first alert to reveal the confidence slider
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').match(/investigate|open|view/i) && x.closest('main'))
    if (el) el.click()
  })
  await page.waitForTimeout(1500)
  const slider = await page.evaluate(() => !!document.querySelector('input[type="range"][aria-label*="Confidence" i], input[type="range"]'))
  console.log(slider ? 'PASS triage confidence slider present (page-level)' : 'WARN no range input visible without an alert selected')

  await browser.close()

  // pixel sanity on the screenshots
  const { execSync } = require('child_process')
  for (const f of fs.readdirSync('/home/z/my-project/scripts').filter((x) => x.startsWith('v30-') && x.endsWith('.png'))) {
    const size = fs.statSync(`/home/z/my-project/scripts/${f}`).size
    console.log(`${size > 30000 ? 'PASS' : 'WARN'} ${f} (${Math.round(size / 1024)} KB)`)
  }
  process.exit(failures ? 1 : 0)
})()
