// P0-2 contrast audit v2 — browser-composited pixel sampling via tiny PNG decode.
const { chromium } = require('playwright')
const zlib = require('zlib')
const fs = require('fs')
const BASE = 'http://127.0.0.1:3000'

const TARGETS = [
  ['guide-next-btn', "[...document.querySelectorAll('button')].find(b => /^next$/i.test((b.textContent||'').trim()))", '#/training'],
  ['guide-strip-tip', "document.querySelector('[data-soc-guide] .text-sd-sec-mid, .guide-hint span, [class*=GuideHint] span')", '#/triage'],
  ['muted-metadata', "document.querySelector('.font-mono.text-sd-sec-dim, .text-sd-sec-dim')", '#/home'],
  ['sigma-helper', "document.querySelector('section span[class*=text-sd-sec]')", '#/sigma'],
  ['coldcase-sub', "document.querySelector('p.text-sd-sec-mid, .text-sd-sec-mid')", '#/coldcase'],
  ['home-prose', "document.querySelector('p.text-sm.leading-relaxed.text-sd-sec')", '#/home'],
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
function decodePngCenter(buf) {
  const b = Buffer.from(buf)
  let off = 8, idat = [], width = 0, height = 0
  while (off < b.length) {
    const len = b.readUInt32BE(off)
    const type = b.toString('ascii', off + 4, off + 8)
    if (type === 'IHDR') {
      width = b.readUInt32BE(off + 8); height = b.readUInt32BE(off + 12)
      const bitDepth = b[off + 16], colorType = b[off + 17]
      if (bitDepth !== 8 || (colorType !== 6 && colorType !== 2)) return null
    } else if (type === 'IDAT') idat.push(b.subarray(off + 8, off + 8 + len))
    off += 12 + len
  }
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const bpp = 4
  const stride = width * bpp
  const out = Buffer.alloc(height * stride)
  let pos = 0, prev = Buffer.alloc(stride)
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++]
    const line = raw.subarray(pos, pos + stride); pos += stride
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[y * stride + x - bpp] : 0
      const bb = prev[x] || 0
      const c = x >= bpp ? prev[x - bpp] : 0
      let v = line[x]
      if (filter === 1) v = (v + a) & 0xff
      else if (filter === 2) v = (v + bb) & 0xff
      else if (filter === 3) v = (v + ((a + bb) >> 1)) & 0xff
      else if (filter === 4) {
        const p = a + bb - c, pa = Math.abs(p - a), pb = Math.abs(p - bb), pc = Math.abs(p - c)
        v = (v + (pa <= pb && pa <= pc ? a : pb <= pc ? bb : c)) & 0xff
      }
      out[y * stride + x] = v
    }
    prev = out.subarray(y * stride, (y + 1) * stride)
  }
  const cx = Math.floor(width / 2), cy = Math.floor(height / 2)
  const i = cy * stride + cx * 4
  return { r: out[i], g: out[i + 1], b: out[i + 2] }
}

;(async () => {
  const browser = await chromium.launch()
  const results = {}
  for (const theme of ['dark', 'light']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    await page.addInitScript((t) => { try { localStorage.setItem('theme', t) } catch {} }, theme)
    results[theme] = {}
    for (const [name, jsExpr, hash] of TARGETS) {
      await page.goto(BASE + hash, { waitUntil: 'load' }).catch(() => {})
      await page.waitForTimeout(1800)
      // ensure the theme REALLY resolved (hydration/system can override storage)
      const cls = await page.evaluate(() => document.documentElement.className)
      if (!cls.includes(theme)) {
        await page.evaluate(() => {
          const btn = [...document.querySelectorAll('button')].find(b => /theme|light|dark|sun|moon/i.test(b.getAttribute('aria-label') || '') || (b.title || '').match(/theme|light|dark/i))
          if (btn) btn.click()
        }).catch(() => {})
        await page.waitForTimeout(400)
      }
      const info = await page.evaluate(`
        (() => {
          const el = (${jsExpr});
          if (!el) return { found: false }
          const r = el.getBoundingClientRect()
          if (r.width < 2 || r.height < 2) return { found: true, visible: false, text: (el.textContent||'').trim().slice(0,40) }
          const cs = getComputedStyle(el)
          return { found: true, visible: true, x: r.x, y: r.y, w: r.width, h: r.height, color: cs.color, fontSize: cs.fontSize, fontWeight: cs.fontWeight, text: (el.textContent||'').trim().slice(0,40) }
        })()
      `)
      if (!info.found) { results[theme][name] = { found: false }; continue }
      if (!info.visible) { results[theme][name] = info; continue }
      // effective background: scratch-div resolution (no regex in template)
      const bgInfo = await page.evaluate(`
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
          const bodyP = parse(getComputedStyle(document.body).backgroundColor)
          const htmlP = parse(getComputedStyle(document.documentElement).backgroundColor)
          const base = bodyP || htmlP || { r: 255, g: 255, b: 255, a: 1 }
          if (!acc) return base
          if (acc.a != null && acc.a < 0.999) {
            return { r: acc.r * acc.a + base.r * (1 - acc.a), g: acc.g * acc.a + base.g * (1 - acc.a), b: acc.b * acc.a + base.b * (1 - acc.a), a: 1 }
          }
          return acc
        })()
      `)
      const fg = parseRgb(info.color)
      const large = parseFloat(info.fontSize) >= 24 || (parseFloat(info.fontSize) >= 18.66 && +info.fontWeight >= 700)
      const px = bgInfo
      if (!fg || !px) { results[theme][name] = { ...info, ratio: null, note: 'unparsed' }; continue }
      const r = ratio(fg, px)
      results[theme][name] = { found: true, text: info.text, fg: info.color, bgPx: `rgb(${px.r},${px.g},${px.b})`, fontSize: info.fontSize, ratio: +r.toFixed(2), threshold: large ? 3 : 4.5, pass: r >= (large ? 3 : 4.5) }
    }
    await ctx.close()
  }
  await browser.close()
  fs.writeFileSync('/tmp/p0-2-contrast-before.json', JSON.stringify(results, null, 2))
  const flat = []
  for (const t of Object.keys(results)) for (const [k, v] of Object.entries(results[t])) {
    flat.push(`${t} ${k}: ${v.ratio != null ? `ratio=${v.ratio} threshold=${v.threshold} pass=${v.pass} [${v.text}]` : v.found ? (v.visible ? `UNPARSED [${v.text}]` : 'not-visible') : 'not-found'}`)
  }
  console.log(flat.join('\n'))
})().catch((e) => { console.error(e); process.exit(1) })
