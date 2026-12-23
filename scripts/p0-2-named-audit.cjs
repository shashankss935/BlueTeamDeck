// P0-2 NAMED-ELEMENT contrast audit v2 — the exact elements the defect list
// names, PLUS the two checks the systemic scan deliberately delegates here:
//   • the onboarding tour card (a first-visit transient — the systemic scan
//     measures steady state with the tour marked done)
//   • the .text-neon-gradient brand gradient endpoints (background-clip:text
//     ink has no measurable `color`; the gradient STOPS are checked in math
//     against the actual painted backgrounds, large-text threshold 3.0)
const { chromium } = require('playwright')
const fs = require('fs')
const BASE = 'http://127.0.0.1:3000'

const TARGETS = [
  ['pro-technique-panel', "document.querySelector('[class*=pro] , [data-soc-guide*=pro]')", '#/training'],
  ['drill-box', "[...document.querySelectorAll('div,section')].find(d => /drill/i.test(d.className||'') || /drill/i.test(d.textContent||'') && d.querySelectorAll('button').length === 0 && d.getBoundingClientRect().height > 40 && d.getBoundingClientRect().height < 300)", '#/training'],
  ['submit-gate-btn', "[...document.querySelectorAll('button')].find(b => /pass the submit gate|submit gate|submit/i.test(b.textContent||''))", '#/triage'],
  ['selected-category-chip', "document.querySelector('.bg-sd-cobalt, [class*=selected] .rounded-full, .sev-chip')", '#/training'],
  ['micro-check-inset', "[...document.querySelectorAll('div')].find(d => /micro|checklist/i.test((d.getAttribute('data-soc-guide')||'') + ' ' + (d.className||'')) && d.textContent && d.textContent.length < 200)", '#/training'],
  ['coldcase-muted', "document.querySelector('#coldcase p, [class*=cold] .text-sd-sec-mid, [class*=cold] p')", '#/coldcase'],
  ['sigma-code', "document.querySelector('pre, code, textarea')", '#/sigma'],
  ['small-home-helper', "[...document.querySelectorAll('#home p, [class*=home] p')].find(p => (getComputedStyle(p).fontSize||'') === '10.5px' || /text-\\[10/.test(p.className||''))", '#/home'],
]

// gradient stops as defined in globals.css .text-neon-gradient:
//   linear-gradient(100deg, var(--cobalt) 0%, var(--orange) 100%)
//   :root   --cobalt #0047AB  --orange #B93A08 ; painted on sd-base #F6F1E7
//   .dark   --cobalt #9DB8FF  --orange #FF8A3D ; painted on sd-base #12110F
// Every usage is >=20px font-black (large text → threshold 3.0).
const GRADIENT_CASES = [
  { name: 'gradient-stop-cobalt-light', fg: [0x00, 0x47, 0xAB], bg: [0xF6, 0xF1, 0xE7], threshold: 3 },
  { name: 'gradient-stop-orange-light', fg: [0xB9, 0x3A, 0x08], bg: [0xF6, 0xF1, 0xE7], threshold: 3 },
  { name: 'gradient-stop-cobalt-dark', fg: [0x9D, 0xB8, 0xFF], bg: [0x12, 0x11, 0x0F], threshold: 3 },
  { name: 'gradient-stop-orange-dark', fg: [0xFF, 0x8A, 0x3D], bg: [0x12, 0x11, 0x0F], threshold: 3 },
]

function lum(r, g, b) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
function ratio(fg, bg) {
  const l1 = lum(fg[0], fg[1], fg[2]), l2 = lum(bg[0], bg[1], bg[2])
  const [a, b] = l1 > l2 ? [l1, l2] : [l2, l1]
  return (a + 0.05) / (b + 0.05)
}

const PARSER_INIT = `(function(){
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
    const alphaOf = () => { const m = /\\/\\s*([\\d.]+)%?\\s*$/.exec(body); if (!m) return 1; return m[1].endsWith('%') ? parseFloat(m[1]) / 100 : parseFloat(m[1]) }
    let m
    if ((m = /^oklab\\(\\s*([\\d.%\\-eE]+)[\\s,]+([\\d.\\-eE]+)[\\s,]+([\\d.\\-eE]+)/.exec(s))) {
      const L = m[1].endsWith('%') ? parseFloat(m[1]) / 100 : parseFloat(m[1])
      const [r, g, b] = oklabToSrgb(L, parseFloat(m[2]), parseFloat(m[3]))
      return { r: r * 255, g: g * 255, b: b * 255, a: alphaOf() }
    }
    if ((m = /^oklch\\(\\s*([\\d.%\\-eE]+)[\\s,]+([\\d.\\-eE]+)[\\s,]+([\\d.\\-eE]+)/.exec(s))) {
      const L = m[1].endsWith('%') ? parseFloat(m[1]) / 100 : parseFloat(m[1])
      const rad = parseFloat(m[3]) * Math.PI / 180
      const [r, g, b] = oklabToSrgb(L, Math.cos(rad) * parseFloat(m[2]), Math.sin(rad) * parseFloat(m[2]))
      return { r: r * 255, g: g * 255, b: b * 255, a: alphaOf() }
    }
    if ((m = /^rgba?\\(\\s*([\\d.]+)[\\s,]+([\\d.]+)[\\s,]+([\\d.]+)(?:[\\s,/]+([\\d.]+%?))?\\s*\\)/.exec(s))) {
      const a = m[4] == null ? 1 : (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]))
      return { r: parseFloat(m[1]), g: parseFloat(m[2]), b: parseFloat(m[3]), a }
    }
    if ((m = /^#([0-9a-f]{3,8})$/i.exec(s))) {
      const h = m[1]
      if (h.length === 3) return { r: parseInt(h[0]+h[0],16), g: parseInt(h[1]+h[1],16), b: parseInt(h[2]+h[2],16), a: 1 }
      if (h.length === 6) return { r: parseInt(h.slice(0,2),16), g: parseInt(h.slice(2,4),16), b: parseInt(h.slice(4,6),16), a: 1 }
      if (h.length === 8) return { r: parseInt(h.slice(0,2),16), g: parseInt(h.slice(2,4),16), b: parseInt(h.slice(4,6),16), a: parseInt(h.slice(6,8),16)/255 }
    }
    if (s === 'black') return { r: 0, g: 0, b: 0, a: 1 }
    if (s === 'white') return { r: 255, g: 255, b: 255, a: 1 }
    return null
  }
})()`

// true-paint text-node scan restricted to a root element (same algorithm as
// the systemic scanner: elementsFromPoint paint stack, exact alpha math)
const SCAN_ROOT_JS = `(rootSel) => {
  const resolveColor = (str) => window.__parseCssColor(str)
  const root = document.querySelector(rootSel)
  if (!root) return { found: false, rows: [] }
  const rows = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let tn
  while ((tn = walker.nextNode())) {
    const t = (tn.textContent || '').trim()
    if (!t || t.length > 60) continue
    const el = tn.parentElement
    if (!el) continue
    const st = getComputedStyle(el)
    if (st.visibility === 'hidden' || st.display === 'none') continue
    const range = document.createRange()
    range.selectNodeContents(tn)
    const gr = range.getBoundingClientRect()
    if (gr.width < 2 || gr.height < 2) continue
    const cx = Math.min(Math.max(gr.left + 4, gr.left + gr.width / 2), gr.right - 4)
    const cy = Math.min(Math.max(gr.top + 2, gr.top + gr.height / 2), gr.bottom - 2)
    let stack
    try { stack = document.elementsFromPoint(cx, cy) } catch { continue }
    const idx = stack.indexOf(el)
    if (idx < 0) continue
    const layers = []
    let opaque = null
    for (let j = idx; j < stack.length; j++) {
      const col = resolveColor(getComputedStyle(stack[j]).backgroundColor)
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
    let f = [fg.r, fg.g, fg.b]
    if (fg.a < 0.999) f = [fg.r * fg.a + base.r * (1 - fg.a), fg.g * fg.a + base.g * (1 - fg.a), fg.b * fg.a + base.b * (1 - fg.a)]
    const fs = parseFloat(st.fontSize), fw = parseInt(st.fontWeight) || 400
    rows.push({ text: t.slice(0, 40), fg: [Math.round(f[0]), Math.round(f[1]), Math.round(f[2])], bg: [Math.round(base.r), Math.round(base.g), Math.round(base.b)], fs, fw, large: fs >= 24 || (fs >= 18.66 && fw >= 700) })
  }
  return { found: true, rows }
}`

async function scanRoot(page, rootSel) {
  const expr = `(() => { const rootSel = ${JSON.stringify(rootSel)}; const fn = ${SCAN_ROOT_JS}; return fn(rootSel) })()`
  return page.evaluate(expr)
}

;(async () => {
  const browser = await chromium.launch()
  const results = {}

  // ---------- 1. named elements (informational + measured) ----------
  for (const theme of ['dark', 'light']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await ctx.newPage()
    await page.addInitScript((t) => { try { localStorage.setItem('theme', t); localStorage.setItem('soc-tour-done', '1') } catch {} }, theme)
    await page.addInitScript(PARSER_INIT)
    results[theme] = {}
    for (const [name, jsExpr, hash] of TARGETS) {
      await page.goto(BASE + hash, { waitUntil: 'load' }).catch(() => {})
      await page.waitForTimeout(1800)
      const info = await page.evaluate(`(() => {
        const el = (${jsExpr});
        if (!el) return { found: false }
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return { found: true, visible: r.width > 2 && r.height > 2, color: cs.color, fontSize: cs.fontSize, fontWeight: cs.fontWeight, text: (el.textContent||'').trim().slice(0,40) }
      })()`)
      if (!info.found) { results[theme][name] = { found: false }; continue }
      if (!info.visible) { results[theme][name] = { found: true, visible: false }; continue }
      const fg = await page.evaluate('(c) => window.__parseCssColor(c)', info.color)
      const bgArr = await page.evaluate(`(() => {
        const el = (${jsExpr});
        const resolveColor = (str) => window.__parseCssColor(str)
        const r = el.getBoundingClientRect()
        const cx = Math.min(Math.max(r.left + 4, r.left + r.width / 2), r.right - 4)
        const cy = Math.min(Math.max(r.top + 2, r.top + r.height / 2), r.bottom - 2)
        const stack = document.elementsFromPoint(cx, cy)
        const idx = stack.indexOf(el)
        if (idx < 0) return null
        const layers = []
        let opaque = null
        for (let j = idx; j < stack.length; j++) {
          const col = resolveColor(getComputedStyle(stack[j]).backgroundColor)
          if (!col) continue
          if (col.a >= 0.999) { opaque = col; break }
          layers.push(col)
        }
        let base = opaque || resolveColor(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 }
        for (let j = layers.length - 1; j >= 0; j--) { const l = layers[j]; base = { r: l.r * l.a + base.r * (1 - l.a), g: l.g * l.a + base.g * (1 - l.g), b: l.b * l.a + base.b * (1 - l.b) } }
        return [Math.round(base.r), Math.round(base.g), Math.round(base.b)]
      })()`)
      if (!fg || !bgArr) { results[theme][name] = { found: true, text: info.text, ratio: null }; continue }
      const large = parseFloat(info.fontSize) >= 24 || (parseFloat(info.fontSize) >= 18.66 && +info.fontWeight >= 700)
      const r = ratio([fg.r, fg.g, fg.b], bgArr)
      results[theme][name] = { text: info.text, fg: info.color, bg: `rgb(${bgArr.join(',')})`, fontSize: info.fontSize, ratio: +r.toFixed(2), threshold: large ? 3 : 4.5, pass: r >= (large ? 3 : 4.5) }
    }

    // ---------- 2. tour card (fresh visit → tour auto-opens) ----------
    const tourCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const tpage = await tourCtx.newPage()
    await tpage.addInitScript((t) => { try { localStorage.setItem('theme', t) } catch {} }, theme) // NO tour-done → tour opens
    await tpage.addInitScript(PARSER_INIT)
    await tpage.goto(BASE + '/#/home', { waitUntil: 'load' })
    await tpage.waitForTimeout(2200)
    const tour = await scanRoot(tpage, '[role="dialog"][aria-label="Onboarding tour"]')
    const tourRows = []
    for (const row of (tour.rows || [])) {
      const r = ratio(row.fg, row.bg)
      tourRows.push({ text: row.text, fg: `rgb(${row.fg.join(',')})`, bg: `rgb(${row.bg.join(',')})`, fs: row.fs, ratio: +r.toFixed(2), threshold: row.large ? 3 : 4.5, pass: r >= (row.large ? 3 : 4.5) })
    }
    results[theme]['tour-card'] = { found: tour.found, nodes: tourRows.length, all: tourRows.length > 0 && tourRows.every((x) => x.pass), rows: tourRows }
    await tourCtx.close()
    await ctx.close()
  }
  await browser.close()

  // ---------- 3. gradient endpoint math ----------
  const grad = {}
  for (const c of GRADIENT_CASES) {
    const r = ratio(c.fg, c.bg)
    grad[c.name] = { fg: `rgb(${c.fg.join(',')})`, bg: `rgb(${c.bg.join(',')})`, ratio: +r.toFixed(2), threshold: c.threshold, pass: r >= c.threshold }
  }
  results['gradient-ink'] = grad

  fs.writeFileSync('/tmp/p0-2-named.json', JSON.stringify(results, null, 2))
  let total = 0, passed = 0
  for (const t of ['dark', 'light']) for (const [k, v] of Object.entries(results[t])) {
    if (k === 'tour-card') {
      console.log(`${t} tour-card: ${v.found ? v.nodes + ' nodes, all pass=' + v.all : 'not-found'}`)
      if (v.found) { total++; if (v.all) passed++ }
      if (v.rows) v.rows.slice(0, 6).forEach((x) => console.log(`    ${x.text.slice(0, 30)} ratio=${x.ratio}/${x.threshold} pass=${x.pass}`))
      continue
    }
    console.log(`${t} ${k}: ${v.ratio != null ? `ratio=${v.ratio}/${v.threshold} pass=${v.pass} [${(v.text||'').slice(0,32)}]` : v.found ? (v.visible ? 'UNPARSED' : 'not-visible') : 'not-found'}`)
    if (v.ratio != null) { total++; if (v.pass) passed++ }
  }
  for (const [k, v] of Object.entries(grad)) {
    console.log(`gradient ${k}: ratio=${v.ratio}/${v.threshold} pass=${v.pass}`)
    total++; if (v.pass) passed++
  }
  console.log(`\nNAMED AUDIT: ${passed}/${total} measured checks pass`)
})().catch((e) => { console.error(e); process.exit(1) })
