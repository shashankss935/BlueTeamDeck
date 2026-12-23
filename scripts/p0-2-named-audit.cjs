// P0-2 NAMED-ELEMENT contrast audit — the exact elements the defect list names.
const { chromium } = require('playwright')
const BASE = 'http://127.0.0.1:3000'

const TARGETS = [
  // [name, locator JS, hash, optional pre-click JS]
  ['pro-technique-panel', "document.querySelector('[class*=pro] , [data-soc-guide*=pro]')", '#/training'],
  ['drill-box', "[...document.querySelectorAll('div,section')].find(d => /drill/i.test(d.className||'') || /drill/i.test(d.textContent||'') && d.querySelectorAll('button').length === 0 && d.getBoundingClientRect().height > 40 && d.getBoundingClientRect().height < 300)", '#/training'],
  ['submit-gate-btn', "[...document.querySelectorAll('button')].find(b => /pass the submit gate|submit gate|submit/i.test(b.textContent||''))", '#/triage'],
  ['selected-category-chip', "document.querySelector('.bg-sd-cobalt, [class*=selected] .rounded-full, .sev-chip')", '#/training'],
  ['micro-check-inset', "[...document.querySelectorAll('div')].find(d => /micro|checklist/i.test((d.getAttribute('data-soc-guide')||'') + ' ' + (d.className||'')) && d.textContent && d.textContent.length < 200)", '#/training'],
  ['coldcase-muted', "document.querySelector('#coldcase p, [class*=cold] .text-sd-sec-mid, [class*=cold] p')", '#/coldcase'],
  ['sigma-code', "document.querySelector('pre, code, textarea')", '#/sigma'],
  ['small-home-helper', "[...document.querySelectorAll('#home p, [class*=home] p')].find(p => (getComputedStyle(p).fontSize||'') === '10.5px' || /text-\\[10/.test(p.className||''))", '#/home'],
]

function lum(r, g, b) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
function ratio(fg, bg) {
  const l1 = lum(fg.r, fg.g, fg.b), l2 = lum(bg.r, bg.g, bg.b)
  const [a, b] = l1 > l2 ? [l1, l2] : [l2, l1]
  return (a + 0.05) / (b + 0.05)
}
function parseRgb(s) {
  const m = s.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/)
  return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : +m[4] } : null
}

async function measureTarget(page, jsExpr) {
  return page.evaluate(`
    (() => {
      const el = (${jsExpr});
      if (!el) return { found: false }
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      // v3: resolve fg via canvas (parses oklab/oklch/color() too)
      let fg = null
      try {
        const cv = document.createElement('canvas')
        cv.width = 1; cv.height = 1
        const cx = cv.getContext('2d')
        cx.fillStyle = '#000'
        cx.fillStyle = cs.color
        cx.fillRect(0, 0, 1, 1)
        const px = cx.getImageData(0, 0, 1, 1).data
        fg = { r: px[0], g: px[1], b: px[2], a: px[3] / 255 }
      } catch (e) { fg = null }
      return { found: true, visible: r.width > 2 && r.height > 2, color: cs.color, fg, fontSize: cs.fontSize, fontWeight: cs.fontWeight, text: (el.textContent||'').trim().slice(0,50) }
    })()
  `)
}
async function effectiveBg(page, jsExpr) {
  return page.evaluate(`
    (() => {
      const el = (${jsExpr});
      if (!el) return null
      const scratch = document.createElement('div')
      document.body.appendChild(scratch)
      const parse = (str) => {
        scratch.style.background = 'transparent'
        scratch.style.background = str
        const r = getComputedStyle(scratch).backgroundColor
        if (!r || r === 'transparent') return null
        const open = r.indexOf('(')
        if (open < 0) return null
        const parts = r.slice(open + 1, r.lastIndexOf(')')).split(',').map((x) => parseFloat(x))
        if (parts.length < 3 || parts.some((x) => Number.isNaN(x))) return null
        return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 }
      }
      let node = el, acc = null
      while (node && node !== document.documentElement) {
        const c = getComputedStyle(node)
        const p = parse(c.backgroundColor)
        if (p) {
          if (p.a >= 0.999) { acc = p; break }
          acc = acc
            ? { r: p.r * p.a + acc.r * (1 - p.a), g: p.g * p.a + acc.g * (1 - p.a), b: p.b * p.a + acc.b * (1 - p.a), a: 1 }
            : p
        }
        if (c.backgroundImage && c.backgroundImage !== 'none') break
        node = node.parentElement
      }
      scratch.remove()
      const base = parse(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255 }
      if (!acc) return base
      if (acc.a != null && acc.a < 0.999) return { r: acc.r * acc.a + base.r * (1 - acc.a), g: acc.g * acc.a + base.g * (1 - acc.g), b: acc.b * acc.a + base.b * (1 - acc.b) }
      return acc
    })()
  `)
}

;(async () => {
  const browser = await chromium.launch()
  const results = {}
  for (const theme of ['dark', 'light']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await ctx.newPage()
    await page.addInitScript((t) => { try { localStorage.setItem('theme', t) } catch {} }, theme)
    results[theme] = {}
    for (const [name, jsExpr, hash] of TARGETS) {
      await page.goto(BASE + hash, { waitUntil: 'load' }).catch(() => {})
      await page.waitForTimeout(2200)
      const info = await measureTarget(page, jsExpr)
      if (!info.found) { results[theme][name] = { found: false }; continue }
      if (!info.visible) { results[theme][name] = { found: true, visible: false, text: info.text }; continue }
      const bg = await effectiveBg(page, jsExpr)
      const fg = info.fg || parseRgb(info.color)
      if (!fg || !bg) { results[theme][name] = { ...info, ratio: null }; continue }
      const large = parseFloat(info.fontSize) >= 24 || (parseFloat(info.fontSize) >= 18.66 && +info.fontWeight >= 700)
      const r = ratio(fg, bg)
      results[theme][name] = { text: info.text, fg: info.color, bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`, fontSize: info.fontSize, ratio: +r.toFixed(2), threshold: large ? 3 : 4.5, pass: r >= (large ? 3 : 4.5) }
    }
    await ctx.close()
  }
  await browser.close()
  require('fs').writeFileSync('/tmp/p0-2-named-before.json', JSON.stringify(results, null, 2))
  const flat = []
  for (const t of Object.keys(results)) for (const [k, v] of Object.entries(results[t])) {
    flat.push(`${t} ${k}: ${v.ratio != null ? `ratio=${v.ratio}/${v.threshold} pass=${v.pass} [${(v.text||'').slice(0,32)}]` : v.found ? (v.visible ? 'UNPARSED' : 'not-visible') : 'not-found'}`)
  }
  console.log(flat.join('\n'))
})().catch((e) => { console.error(e); process.exit(1) })
