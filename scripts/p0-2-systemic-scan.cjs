// P0-2 SYSTEMIC RENDERED SCAN v2 — every visible text node in every module,
// both themes — measured fg vs TRUE PAINTED composited bg, flags < 4.5
// (< 3 large text).
//
// v2 changes (why the rework):
//   • TRUE-PAINT background: document.elementsFromPoint at the glyph-box
//     center gives the real paint stack — sibling underlays (the Segmented
//     moving pill, z-layered chips) count as backgrounds now, and text
//     fully covered by a higher opaque layer (tour scrim, drawers) is
//     skipped as occluded instead of being scored against a wrong bg.
//   • exact compositing: partial-alpha layers (tints, /70 opacities)
//     composite bottom-up over the first opaque layer; fg alpha (e.g.
//     text-sd-ink/70) is composited over the effective bg too.
//   • oklab/oklch parser: Tailwind 4 emits oklab() colors; the old canvas
//     premultiply round-trip mis-read alpha (phantom solid bgs). Now the
//     color math is exact, alpha included.
//   • gradient ink skipped: background-clip:text text has no measurable
//     "color" (transparent) — the gradient endpoints are checked
//     separately in the named audit; the scanner no longer false-flags.
//   • steady-state measurement: the init script marks the onboarding tour
//     done (a dismissible first-visit transient); the tour card itself is
//     contrast-checked in the named audit, not here.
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
    const resolveColor = (str) => window.__parseCssColor(str)

    const rows = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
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
      // gradient ink: background-clip:text means the paint color is the
      // gradient, not `color` — checked separately (named audit).
      if (st.webkitBackgroundClip === 'text' || st.backgroundClip === 'text') continue
      // range rect of the actual text glyphs (robust hit-testing)
      const range = document.createRange()
      range.selectNodeContents(tn)
      const gr = range.getBoundingClientRect()
      if (gr.width < 2 || gr.height < 2) continue
      const cx = Math.min(Math.max(gr.left + 4, gr.left + gr.width / 2), gr.right - 4)
      const cy = Math.min(Math.max(gr.top + 2, gr.top + gr.height / 2), gr.bottom - 2)
      let stack
      try { stack = document.elementsFromPoint(cx, cy) } catch { continue }
      const idx = stack.indexOf(el)
      if (idx < 0) continue // occluded or outside the viewport
      // occlusion: an element painted ABOVE us (not our ancestor/descendant)
      // with an opaque background hides this text entirely
      let hidden = false
      for (let j = 0; j < idx; j++) {
        const above = stack[j]
        if (above.contains(el) || el.contains(above)) continue
        const c = getComputedStyle(above)
        const col = resolveColor(c.backgroundColor)
        if (col && col.a >= 0.999) { hidden = true; break }
      }
      if (hidden) continue
      // TRUE-PAINT background: collect layers at this point top→down until
      // the first opaque; composite bottom-up over it (exact alpha math).
      const layers = []
      let opaque = null
      for (let j = idx; j < stack.length; j++) {
        const c = getComputedStyle(stack[j])
        const col = resolveColor(c.backgroundColor)
        if (!col) continue
        if (col.a >= 0.999) { opaque = col; break }
        layers.push(col)
      }
      let base = opaque || resolveColor(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 }
      for (let j = layers.length - 1; j >= 0; j--) {
        const l = layers[j]
        base = { r: l.r * l.a + base.r * (1 - l.a), g: l.g * l.a + base.g * (1 - l.a), b: l.b * l.a + base.b * (1 - l.a), a: 1 }
      }
      const fg = resolveColor(st.color)
      if (!fg) continue
      const fs = parseFloat(st.fontSize)
      const fw = parseInt(st.fontWeight) || 400
      rows.push({
        text: t.slice(0, 40),
        cls: (el.className || '').toString().slice(0, 90),
        fg: [Math.round(fg.r), Math.round(fg.g), Math.round(fg.b)],
        fgA: fg.a,
        bg: [Math.round(base.r), Math.round(base.g), Math.round(base.b)],
        fs, fw,
        large: fs >= 24 || (fs >= 18.66 && fw >= 700),
      })
    }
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
    await page.addInitScript((t) => {
      try {
        localStorage.setItem('theme', t)
        localStorage.setItem('soc-tour-done', '1') // steady state — tour is a first-visit transient, checked in the named audit
      } catch {}
      const srgbFromLinear = (c) => c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055
      const oklabToSrgb = (L, a, b) => {
        const l_ = L + 0.3963377774 * a + 0.2158037573 * b
        const m_ = L - 0.1055613458 * a - 0.0638541728 * b
        const s_ = L - 0.0894841775 * a - 1.2914855480 * b
        const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_
        return [
          Math.min(1, Math.max(0, +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)),
          Math.min(1, Math.max(0, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)),
          Math.min(1, Math.max(0, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)),
        ].map(srgbFromLinear)
      }
      window.__parseCssColor = (str) => {
        if (!str || str === 'transparent' || str === 'none') return null
        const s = str.trim()
        const body = s.slice(s.indexOf('(') + 1, s.lastIndexOf(')'))
        const alphaOf = () => {
          const m = /\/\s*([\d.]+)%?\s*$/.exec(body)
          if (!m) return 1
          return m[1].endsWith('%') ? parseFloat(m[1]) / 100 : parseFloat(m[1])
        }
        let m
        if ((m = /^oklab\(\s*([\d.%\-eE]+)[\s,]+([\d.\-eE]+)[\s,]+([\d.\-eE]+)/.exec(s))) {
          const L = m[1].endsWith('%') ? parseFloat(m[1]) / 100 : parseFloat(m[1])
          const [r, g, b] = oklabToSrgb(L, parseFloat(m[2]), parseFloat(m[3]))
          return { r: r * 255, g: g * 255, b: b * 255, a: alphaOf() }
        }
        if ((m = /^oklch\(\s*([\d.%\-eE]+)[\s,]+([\d.\-eE]+)[\s,]+([\d.\-eE]+)/.exec(s))) {
          const L = m[1].endsWith('%') ? parseFloat(m[1]) / 100 : parseFloat(m[1])
          const rad = parseFloat(m[3]) * Math.PI / 180
          const [r, g, b] = oklabToSrgb(L, Math.cos(rad) * parseFloat(m[2]), Math.sin(rad) * parseFloat(m[2]))
          return { r: r * 255, g: g * 255, b: b * 255, a: alphaOf() }
        }
        if ((m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)/.exec(s))) {
          const a = m[4] == null ? 1 : (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]))
          return { r: parseFloat(m[1]), g: parseFloat(m[2]), b: parseFloat(m[3]), a }
        }
        if ((m = /^#([0-9a-f]{3,8})$/i.exec(s))) {
          const h = m[1]
          if (h.length === 3) return { r: parseInt(h[0] + h[0], 16), g: parseInt(h[1] + h[1], 16), b: parseInt(h[2] + h[2], 16), a: 1 }
          if (h.length === 6) return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 }
          if (h.length === 8) return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: parseInt(h.slice(6, 8), 16) / 255 }
        }
        if (s === 'black') return { r: 0, g: 0, b: 0, a: 1 }
        if (s === 'white') return { r: 255, g: 255, b: 255, a: 1 }
        return null
      }
    }, theme)
    for (const mod of MODULES) {
      await page.goto(BASE + '/#/' + mod, { waitUntil: 'load' }).catch(() => {})
      await page.waitForTimeout(1400)
      const rows = await scanPage(page).catch(() => [])
      for (const r of rows) {
        stats[theme].scanned++
        let fg = r.fg
        if (r.fgA != null && r.fgA < 0.999) {
          fg = [
            Math.round(r.fg[0] * r.fgA + r.bg[0] * (1 - r.fgA)),
            Math.round(r.fg[1] * r.fgA + r.bg[1] * (1 - r.fgA)),
            Math.round(r.fg[2] * r.fgA + r.bg[2] * (1 - r.fgA)),
          ]
        }
        const l1 = lum(fg[0], fg[1], fg[2]), l2 = lum(r.bg[0], r.bg[1], r.bg[2])
        const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1]
        const ratio = (hi + 0.05) / (lo + 0.05)
        const th = r.large ? 3 : 4.5
        if (ratio < th) {
          stats[theme].fail++
          const key = `fg:rgb(${fg}) bg:rgb(${r.bg}) ${r.fs}px/${r.fw} → ${ratio.toFixed(2)}`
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
    const entries = Object.entries(fails[t]).sort((a, b) => b[1].count - a[1].count).slice(0, 40)
    for (const [k, v] of entries) console.log(`  [${v.count}x] ${k}\n        e.g. ${v.example} | ${v.cls}`)
  }
  const total = stats.dark.fail + stats.light.fail
  console.log(`\nTOTAL FAILING: ${total}`)
  process.exit(total === 0 ? 0 : 1)
})().catch((e) => { console.error(e); process.exit(1) })
