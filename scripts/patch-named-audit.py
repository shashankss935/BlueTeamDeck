#!/usr/bin/env python3
"""Patch measureTarget in the named audit to resolve oklab fg colors via scratch div."""
p = '/home/z/my-project/scripts/p0-2-named-audit.cjs'
data = open(p, 'rb').read()

old = """async function measureTarget(page, jsExpr) {
  return page.evaluate(`
    (() => {
      const el = (${jsExpr});
      if (!el) return { found: false }
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      return { found: true, visible: r.width > 2 && r.height > 2, color: cs.color, fontSize: cs.fontSize, fontWeight: cs.fontWeight, text: (el.textContent||'').trim().slice(0,50) }
    })()
  `)
}""".encode('utf-8')

new = """async function measureTarget(page, jsExpr) {
  return page.evaluate(`
    (() => {
      const el = (${jsExpr});
      if (!el) return { found: false }
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      // v2: resolve fg via scratch (color may be oklab/oklch)
      const scratch = document.createElement('div')
      document.body.appendChild(scratch)
      scratch.style.background = 'transparent'
      scratch.style.background = cs.color
      const resolved = getComputedStyle(scratch).backgroundColor
      const open = resolved ? resolved.indexOf('(') : -1
      let fg = null
      if (open >= 0) {
        const parts = resolved.slice(open + 1, resolved.lastIndexOf(')')).split(',').map((x) => parseFloat(x))
        if (parts.length >= 3 && !parts.some((x) => Number.isNaN(x))) fg = { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 }
      }
      scratch.remove()
      return { found: true, visible: r.width > 2 && r.height > 2, color: cs.color, fg, fontSize: cs.fontSize, fontWeight: cs.fontWeight, text: (el.textContent||'').trim().slice(0,50) }
    })()
  `)
}""".encode('utf-8')

assert data.count(old) == 1, 'measureTarget anchor not found'
data = data.replace(old, new)

old2 = b"      const fg = parseRgb(info.color)\n      if (!fg || !bg) { results[theme][name] = { ...info, ratio: null }; continue }"
new2 = b"      const fg = info.fg || parseRgb(info.color)\n      if (!fg || !bg) { results[theme][name] = { ...info, ratio: null }; continue }"
assert data.count(old2) == 1, 'fg fallback anchor not found'
data = data.replace(old2, new2)
open(p, 'wb').write(data)
print('oklab fg resolution installed')
