// Phase A baseline audit — live DOM measurements against the running dev server.
// Produces /tmp/baseline-audit.json with raw evidence for the v222 report.
const { chromium } = require('playwright')
const fs = require('fs')

const BASE = 'http://127.0.0.1:3000'
const OUT = '/tmp/baseline-audit.json'
const SHOTS = '/tmp/v222-shots'
fs.mkdirSync(SHOTS, { recursive: true })

const MODULES = [
  'home', 'dashboard', 'triage', 'incidents', 'network', 'intel', 'vulns',
  'mail', 'ioa', 'sigma', 'hunt', 'playbooks', 'terminal', 'frameworks',
  'training', 'academy', 'career', 'coldcase', 'interview', 'link', 'admin',
]

async function measure(page, view) {
  return page.evaluate(() => {
    const r = {}
    const header = document.querySelector('header, [data-shellhead], .shellhead')
    r.headerHeight = header ? Math.round(header.getBoundingClientRect().height) : null
    // guide strip/panel
    const guide = document.querySelector('[data-guide], .guide-strip, .guide-panel, [class*="guide"]')
    if (guide) {
      const b = guide.getBoundingClientRect()
      r.guideHeight = Math.round(b.height)
      r.guideText = (guide.textContent || '').slice(0, 80)
    }
    // first real content block top
    const main = document.querySelector('main, [role="main"], #content, .view-sweep')
    if (main) r.contentTop = Math.round(main.getBoundingClientRect().top)
    // horizontal overflow
    r.hScroll = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
    // counters visible
    r.counters = []
    document.querySelectorAll('[data-counter], .font-mono').forEach((el) => {
      const t = (el.textContent || '').trim()
      if (t && t.length < 40 && /\d/.test(t)) r.counters.push(t)
    })
    r.counters = r.counters.slice(0, 12)
    // page title / heading
    const h1 = document.querySelector('h1, h2')
    r.heading = h1 ? h1.textContent.trim().slice(0, 60) : null
    return r
  })
}

;(async () => {
  const browser = await chromium.launch()
  const results = { theme: {}, sigmaRepro: [], toasts: {}, triageControls: {} }
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })

  await page.goto(BASE + '/#/', { waitUntil: 'load', timeout: 60000 })
  await page.waitForTimeout(2500)

  for (const theme of ['dark', 'light']) {
    // toggle theme via the settings store (localStorage) — fresh context per theme
    await page.evaluate((t) => {
      try { localStorage.setItem('theme', t) } catch {}
    }, theme)
    await page.reload({ waitUntil: 'load' })
    await page.waitForTimeout(2000)
    const per = {}
    for (const m of MODULES) {
      await page.goto(`${BASE}/#/${m}`, { waitUntil: 'load', timeout: 60000 }).catch(() => {})
      await page.waitForTimeout(1200)
      per[m] = await measure(page)
    }
    results.theme[theme] = per
  }

  // Sigma repro: 6 loads alternating with other modules
  for (let i = 0; i < 6; i++) {
    const other = i % 2 === 0 ? 'triage' : 'home'
    if (i > 0) {
      await page.goto(BASE + '/#/' + other, { waitUntil: 'load' }).catch(() => {})
    }
    await page.waitForTimeout(800)
    await page.goto(`${BASE}/#/sigma`, { waitUntil: 'load', timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(1500)
    const crashed = await page.evaluate(() =>
      document.body.innerText.includes("couldn't load") ||
      document.body.innerText.toLowerCase().includes('application error'))
    results.sigmaRepro.push({ attempt: i + 1, crashed, errors: errors.slice(-3) })
  }

  // Toasts: find the heads-up signal rail + bell copy
  await page.goto(`${BASE}/#/triage`, { waitUntil: 'load' }).catch(() => {})
  await page.waitForTimeout(3500)
  results.toasts.bellCopy = await page.evaluate(() => {
    const els = [...document.querySelectorAll('button, [role="button"]')]
    const bell = els.find((e) => (e.getAttribute('aria-label') || '').toLowerCase().includes('notif') || e.querySelector('[class*="bell"], svg.lucide-bell'))
    if (!bell) return null
    return bell.getAttribute('aria-label') || 'bell-found-no-label'
  })
  results.toasts.headsupDom = await page.evaluate(() => {
    const el = document.querySelector('[data-headsup], [class*="heads-up"], [class*="headsup"]')
    return el ? el.outerHTML.slice(0, 300) : 'not-found-in-dom'
  })

  // Triage duplicate controls inventory
  await page.goto(`${BASE}/#/triage`, { waitUntil: 'load' }).catch(() => {})
  await page.waitForTimeout(1500)
  results.triageControls = await page.evaluate(() => {
    const txt = document.body.innerText
    const count = (needle) => (txt.match(new RegExp(needle, 'gi')) || []).length
    return {
      seatMentions: count('\\bSEAT\\b|Operate as|Seat\\b'),
      estateMentions: count('ESTATE|Estate'),
      trainAtLevel: count('TRAIN AT LEVEL|Train at level'),
      guideMode: count('GUIDE MODE|Guide mode'),
      generatedCounter: count('generated'),
    }
  })

  results.jsErrors = errors.slice(0, 20)
  await browser.close()
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2))
  console.log('WROTE', OUT)
  // quick summary
  for (const theme of ['dark', 'light']) {
    const g = results.theme[theme].home
    console.log(`[${theme}] home: header=${g.headerHeight} contentTop=${g.contentTop} guide=${g.guideHeight || 'none'} hScroll=${g.hScroll}`)
  }
  console.log('sigma crashed attempts:', results.sigmaRepro.filter((r) => r.crashed).length, '/6')
  console.log('triage:', JSON.stringify(results.triageControls))
  console.log('jsErrors:', results.jsErrors.length)
})().catch((e) => { console.error(e); process.exit(1) })
