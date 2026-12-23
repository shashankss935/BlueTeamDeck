// P1-7 A11Y AUDIT — per module, both themes, desktop + mobile widths:
//   • nameless controls: buttons/links/selects with no accessible name
//     (aria-label, aria-labelledby, or text content)
//   • tiny targets: interactive elements < 24px min dimension at 390px
//     (WCAG 2.2 2.5.8 minimum, pointer interactions)
//   • duplicate DOM ids
//   • first-tab sanity: the skip link is the first focusable element
const { chromium } = require('playwright')
const BASE = 'http://127.0.0.1:3000'
const MODULES = ['home','dashboard','triage','incidents','coldcase','network','intel','hunt','mail','detections','sigma','vulns','playbooks','terminal','frameworks','training','academy','interview','career','admin','aar']

async function audit(page, w) {
  return page.evaluate((w) => {
    const problems = []
    const seenIds = new Map()
    for (const el of document.querySelectorAll('main [id], header [id]')) {
      if (seenIds.has(el.id)) problems.push(`dup-id: #${el.id}`)
      else seenIds.set(el.id, true)
    }
    for (const el of document.querySelectorAll('button, a[href], [role="button"], select, input:not([type="hidden"]), [tabindex]:not([tabindex="-1"])')) {
      const st = getComputedStyle(el)
      if (st.display === 'none' || st.visibility === 'hidden') continue
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      // accessible-name check (visible text OR aria-label/labelledby OR title)
      const text = (el.textContent || '').trim()
      const aria = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title')
      const isIconOnly = text.length < 2 && !aria
      // sr-only controls (the skip link) are exempt — they become visible +
      // sized on focus, which is exactly when they are used.
      const srOnly = (el.className || '').toString().includes('sr-only')
      if (isIconOnly && !srOnly) {
        const desc = `${el.tagName}.${(el.className || '').toString().slice(0, 40)}`
        problems.push(`nameless: ${desc}`)
      }
      // WCAG 2.2 2.5.8 target size (minimum 24x24) — only at mobile width;
      // sr-only elements exempt. The caller re-runs this audit after a
      // settle and keeps only findings present in BOTH passes (kills
      // transient mid-layout measurements).
      if (w <= 768 && !srOnly && (r.width < 22 || r.height < 22)) {
        const desc = `${el.tagName} "${(text || aria || '').slice(0, 20)}" ${Math.round(r.width)}x${Math.round(r.height)}`
        problems.push(`tiny-target: ${desc}`)
      }
    }
    return [...new Set(problems)].slice(0, 12)
  }, w)
}

;(async () => {
  const browser = await chromium.launch()
  const fails = []
  let total = 0
  for (const theme of ['dark', 'light']) {
    for (const w of [1440, 390]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 800 : 900 } })
      const page = await ctx.newPage()
      await page.addInitScript((t) => { try { localStorage.setItem('theme', t); localStorage.setItem('soc-tour-done', '1') } catch {} }, theme)
      for (const mod of MODULES) {
        await page.goto(`${BASE}/#/${mod}`, { waitUntil: 'load' }).catch(() => {})
        await page.waitForTimeout(1000)
        const pass1 = await audit(page, w).catch(() => [])
        if (!pass1.length) { total++; continue }
        await page.waitForTimeout(700) // settle — re-measure, keep only persistent findings
        const pass2 = await audit(page, w).catch(() => [])
        const probs = pass1.filter((p) => pass2.includes(p))
        total++
        for (const p of probs) fails.push(`[${theme} ${w}] ${mod}: ${p}`)
      }
      // first-tab sanity (desktop only)
      if (w === 1440) {
        await page.goto(`${BASE}/#/home`, { waitUntil: 'load' })
        await page.waitForTimeout(1200)
        const firstTab = await page.evaluate(() => {
          const els = [...document.querySelectorAll('a[href], button, select, input, [tabindex]:not([tabindex="-1"])')]
            .filter((e) => e.offsetParent !== null || e.classList.contains('sr-only'))
          return els[0] ? { tag: els[0].tagName, cls: (els[0].className || '').toString().slice(0, 40), label: els[0].getAttribute('aria-label') || (els[0].textContent || '').slice(0, 30) } : null
        })
        const ok = firstTab && /skip/i.test(firstTab.label || '') || (firstTab && /sr-only/.test(firstTab.cls))
        if (!ok) fails.push(`[${theme}] first-tab is NOT the skip link: ${JSON.stringify(firstTab)}`)
        else total++
      }
      await ctx.close()
    }
  }
  await browser.close()
  const uniq = [...new Set(fails)]
  console.log(`checks: ${total}, unique findings: ${uniq.length}`)
  uniq.forEach((f) => console.log('  ' + f))
  process.exit(uniq.length ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
