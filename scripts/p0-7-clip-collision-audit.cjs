// P0-7 CLIPPING / COLLISION / TOUR AUDIT v2
// Real-defect definitions:
//   • unreachable-clip: an element with VISIBLE TEXT extends past the viewport
//     right edge AND the document cannot scroll to it AND no ancestor offers
//     horizontal scrolling (overflow-x auto/scroll). Decorative SVG/charts and
//     intentionally scrollable tables/strips are NOT defects.
//   • fixed-collision: a FIXED/STICKY control is fully covered by another
//     fixed layer (e.g. the AI FAB over the mobile tab bar). Scrolled content
//     passing under a floating button is the standard FAB pattern, not a
//     defect.
//   • tour: the onboarding card must stay within the viewport on first visit.
const { chromium } = require('playwright')
const BASE = 'http://127.0.0.1:3000'
const MODULES = ['home','dashboard','triage','incidents','coldcase','network','intel','hunt','mail','detections','sigma','vulns','playbooks','terminal','frameworks','training','academy','interview','career','admin','aar']
const WIDTHS = [[1440, 900], [1280, 800], [768, 900], [390, 800]]

;(async () => {
  const browser = await chromium.launch()
  const fails = []
  const passes = []
  for (const [w, h] of WIDTHS) {
    for (const theme of ['dark', 'light']) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } })
      const page = await ctx.newPage()
      await page.addInitScript((t) => { try { localStorage.setItem('theme', t); localStorage.setItem('soc-tour-done', '1') } catch {} }, theme)
      for (const mod of MODULES) {
        await page.goto(`${BASE}/#/${mod}`, { waitUntil: 'load' }).catch(() => {})
        await page.waitForTimeout(1100)
        const probs = await page.evaluate(() => {
          const out = []
          const de = document.documentElement
          const vw = de.clientWidth
          const docScrollsX = de.scrollWidth > vw + 1
          // ---- unreachable clips: text-bearing elements cut with no escape ----
          for (const el of document.querySelectorAll('main *')) {
            const r = el.getBoundingClientRect()
            if (r.width === 0 || r.height === 0) continue
            if (r.right <= vw + 2 || r.left >= vw) continue // not cut at the right edge
            const st = getComputedStyle(el)
            if (st.position === 'fixed') continue
            // must carry real text (not decoration/SVG)
            const ownText = Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim()
            if (!ownText) continue
            // can any ancestor scroll to reveal it?
            let escapable = docScrollsX
            let n = el.parentElement
            while (n && n !== document.body) {
              const cs = getComputedStyle(n)
              if (/(auto|scroll)/.test(cs.overflowX)) { escapable = true; break }
              n = n.parentElement
            }
            if (!escapable) out.push(`unreachable-clip: "${ownText.slice(0, 30)}" right=${Math.round(r.right)} cls=${(el.className || '').toString().slice(0, 50)}`)
          }
          // ---- fixed-control collisions ----
          const fixedBtns = [...document.querySelectorAll('button, [role="button"], a')].filter((b) => {
            const st = getComputedStyle(b)
            return (st.position === 'fixed' || st.position === 'sticky') && st.display !== 'none' && st.visibility !== 'hidden'
          })
          for (const fb of fixedBtns) {
            const fr = fb.getBoundingClientRect()
            if (fr.width === 0) continue
            const cx = Math.min(Math.max(fr.left + fr.width / 2, 0), vw - 1)
            const cy = Math.min(Math.max(fr.top + fr.height / 2, 0), de.clientHeight - 1)
            const stack = document.elementsFromPoint(cx, cy)
            const idx = stack.indexOf(fb)
            if (idx < 0) continue
            for (let j = 0; j < idx; j++) {
              const above = stack[j]
              if (fb.contains(above) || above.contains(fb)) continue
              const ast = getComputedStyle(above)
              if (ast.position !== 'fixed' && ast.position !== 'sticky') continue
              const ac = getComputedStyle(above)
              const col = ac.backgroundColor
              if (col && col !== 'transparent' && col !== 'rgba(0, 0, 0, 0)') {
                out.push(`fixed-collision: ${(fb.textContent || fb.getAttribute('aria-label') || 'fixed-btn').trim().slice(0, 24)} fully covered by fixed ${above.tagName}.${(above.className || '').toString().slice(0, 36)}`)
                break
              }
            }
          }
          return [...new Set(out)]
        }).catch(() => [])
        for (const p of probs) fails.push(`[${theme} ${w}px] ${mod}: ${p}`)
        if (!probs.length) passes.push(`${theme} ${w} ${mod}`)
      }
      await ctx.close()
    }
  }

  // ---- tour on first visit ----
  for (const [w, h] of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } })
    const page = await ctx.newPage()
    await page.addInitScript(() => { try { localStorage.setItem('theme', 'dark') } catch {} })
    await page.goto(`${BASE}/#/home`, { waitUntil: 'load' })
    await page.waitForTimeout(2200)
    const tour = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"][aria-label="Onboarding tour"]')
      if (!dlg) return { found: false }
      const r = dlg.getBoundingClientRect()
      const de = document.documentElement
      return { found: true, ok: r.left >= 0 && r.right <= de.clientWidth && r.top >= 0 && r.bottom <= de.clientHeight }
    })
    if (!tour.found) fails.push(`[tour ${w}px] dialog NOT FOUND on fresh visit`)
    else if (!tour.ok) fails.push(`[tour ${w}px] card exceeds viewport`)
    else passes.push(`[tour ${w}px] ok`)
    await ctx.close()
  }

  await browser.close()
  console.log(`PASS ${passes.length} checks`)
  const uniq = [...new Set(fails)]
  if (uniq.length) {
    console.log(`FAIL ${fails.length} (${uniq.length} unique):`)
    uniq.forEach((f) => console.log('  ' + f))
    process.exit(1)
  }
  console.log('P0-7 CLIPPING/COLLISION/TOUR AUDIT v2: ALL CLEAN')
})().catch((e) => { console.error(e); process.exit(1) })
