// P0-2 SYSTEMIC RENDERED SCAN: every visible text node in every module,
// both themes — measured fg vs composited bg, flags < 4.5 (or < 3 large text).
// Sampled per module; results aggregated per unique (fg,bg,fontSize) pair.
const { chromium } = require('playwright')
const fs = require('fs')
const BASE = 'http://127.0.0.1:3000'

const MODULES = ['home','dashboard','triage','incidents','coldcase','network','intel','hunt','mail','detections','sigma','vulns','playbooks','terminal','frameworks','training','academy','interview','career','admin','aar']

function lum(r, g, b) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

async function scanPage(page) {
  return page.evaluate(() => {
    const scratch = document.createElement('div')
    document.body.appendChild(scratch)
    const resolveColor = (str, asBackground) => {
      scratch.style.background = 'transparent'
      scratch.style.background = str
      let r = getComputedStyle(scratch).backgroundColor
      if (r.includes('oklab') || r.includes('oklch') || r.includes('color(')) {
        // canvas fallback resolves any css color
        const cv = document.createElement('canvas')
        cv.width = 1; cv.height = 1
        const cx = cv.getContext('2d')
        try { cx.fillStyle = str; cx.fillRect(0, 0, 1, 1); const p = cx.getImageData(0, 0, 1, 1).data; return { r: p[0], g: p[1], b: p[2], a: p[3] / 255 } } catch { return null }
      }
      if (!r || r === 'transparent') return null
      const open = r.indexOf('(')
      if (open < 0) return null
      const parts = r.slice(open + 1, r.lastIndexOf(')')).split(',').map((x) => parseFloat(x))
      if (parts.length < 3 || parts.some((x) => Number.isNaN(x))) return null
      return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 }
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const rows = []
    let tn
    while ((tn = walker.nextNode())) {
      const t = (tn.textContent || '').trim()
      if (!t || t.length > 60) continue
      const el = tn.parentElement
      if (!el) continue
      if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue
      const r = el.getBoundingClientRect()
      if (r.width < 4 || r.height < 4) continue
      const st = getComputedStyle(el)
      if (st.visibility === 'hidden' || st.display === 'none') continue
      // effective bg: walk ancestors
      let node = el, acc = null
      while (node && node !== document.documentElement) {
        const c = getComputedStyle(node)
        const p = resolveColor(c.backgroundColor)
        if (p) {
          if (p.a >= 0.999) { acc = p; break }
          acc = acc
            ? { r: p.r * p.a + acc.r * (1 - p.a), g: p.g * p.a + acc.g * (1 - p.a), b: p.b * p.a + acc.b * (1 - p.a), a: 1 }
            : p
        }
        if (c.backgroundImage && c.backgroundImage !== 'none') { node = null; break }
        node = node.parentElement
      }
      if (!acc) acc = resolveColor(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255 }
      if (acc.a != null && acc.a < 0.999) {
        const base = resolveColor(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255 }
        acc = { r: acc.r * acc.a + base.r * (1 - acc.a), g: acc.g * acc.a + base.g * (1 - acc.g), b: acc.b * acc.a + base.b * (1 - acc.b) }
      }
      const fg = resolveColor(st.color)
      if (!fg) continue
      const fs = parseFloat(st.fontSize)
      const fw = parseInt(st.fontWeight) || 400
      rows.push({
        text: t.slice(0, 40),
        cls: (el.className || '').toString().slice(0, 60),
        fg: [Math.round(fg.r), Math.round(fg.g), Math.round(fg.b)],
        bg: [Math.round(acc.r), Math.round(acc.g), Math.round(acc.b)],
        fs, fw,
        large: fs >= 24 || (fs >= 18.66 && fw >= 700),
      })
    }
    scratch.remove()
    return rows
  })
}

;(async () => {
  const browser = await chromium.launch()
  const fails = { dark: {}, light: {} }
  const stats = { dark: { scanned: 0, fail: 0 }, light: { scanned: 0, fail: 0 } }
  const themes = process.env.SCAN_THEME ? [process.env.SCAN_THEME] : ['dark', 'light']
  for (const theme of themes) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await ctx.newPage()
    await page.addInitScript((t) => { try { localStorage.setItem('theme', t) } catch {} }, theme)
    for (const mod of MODULES) {
      await page.goto(BASE + '/#/' + mod, { waitUntil: 'load' }).catch(() => {})
      await page.waitForTimeout(1500)
      const rows = await scanPage(page).catch(() => [])
      for (const r of rows) {
        stats[theme].scanned++
        const l1 = lum(r.fg[0], r.fg[1], r.fg[2]), l2 = lum(r.bg[0], r.bg[1], r.bg[2])
        const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1]
        const ratio = (hi + 0.05) / (lo + 0.05)
        const th = r.large ? 3 : 4.5
        if (ratio < th) {
          stats[theme].fail++
          const key = `fg:rgb(${r.fg}) bg:rgb(${r.bg}) ${r.fs}px/${r.fw} → ${ratio.toFixed(2)}`
          if (!fails[theme][key]) fails[theme][key] = { count: 0, example: `${mod}: ${r.text}`, cls: r.cls }
          fails[theme][key].count++
        }
      }
    }
    await ctx.close()
  }
  await browser.close()
  const out = { stats, fails }
  fs.writeFileSync('/tmp/p0-2-systemic-scan.json', JSON.stringify(out, null, 1))
  for (const t of ['dark', 'light']) {
    console.log(`\n=== ${t}: scanned ${stats[t].scanned} text nodes, ${stats[t].fail} below threshold ===`)
    const entries = Object.entries(fails[t]).sort((a, b) => b[1].count - a[1].count).slice(0, 25)
    for (const [k, v] of entries) console.log(`  [${v.count}x] ${k}\n        e.g. ${v.example}`)
  }
})().catch((e) => { console.error(e); process.exit(1) })
