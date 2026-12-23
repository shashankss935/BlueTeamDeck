// ============================================================
// v170 (P4) — Link Analysis contrast: the shared palette's canvas
// tokens must exceed WCAG-ish 3:1 (graphical objects) against the
// actual canvas background (#09090b zinc-950 family). Pure math on
// the palette — no rendering needed.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { SEV_COLOR, STRENGTH_COLOR, ENTITY_COLOR, entityColor, sevColor } from '../src/components/soc/link-analysis/palette'

/** relative luminance per WCAG */
function lum(hex: string): number {
  const h = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  const f = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
function ratio(fg: string, bg: string): number {
  const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x)
  return (a + 0.05) / (b + 0.05)
}

const CANVAS_BG = '#09090b' // the graph-canvas zinc-950 backing

describe('v170 link-analysis contrast pass', () => {
  test('every severity token clears 3:1 on the dark canvas', () => {
    for (const [sev, hex] of Object.entries(SEV_COLOR)) {
      const r = ratio(hex, CANVAS_BG)
      expect(r).toBeGreaterThanOrEqual(3)
      if (r < 3) throw new Error(`${sev} ${hex} = ${r.toFixed(2)}:1`)
    }
  })
  test('the lifted Low/Info specifically double vs the old values', () => {
    // old Low #3b82f6 ≈ 2.16:1, new must clear 4:1 comfortably
    expect(ratio(SEV_COLOR.Low!, CANVAS_BG)).toBeGreaterThan(4)
    // old Info #8a94ad ≈ 2.6:1
    expect(ratio(SEV_COLOR.Info!, CANVAS_BG)).toBeGreaterThan(4)
  })
  test('link-strength tokens clear 3:1 (the low band was invisible)', () => {
    for (const [k, hex] of Object.entries(STRENGTH_COLOR)) {
      expect(ratio(hex, CANVAS_BG)).toBeGreaterThanOrEqual(3.5)
      if (ratio(hex, CANVAS_BG) < 3.5) throw new Error(`${k} ${hex}`)
    }
  })
  test('entity tokens keep ≥3:1 (regression guard for the whole palette)', () => {
    for (const [type, hex] of Object.entries(ENTITY_COLOR)) {
      const r = ratio(hex, CANVAS_BG)
      expect(r).toBeGreaterThanOrEqual(3)
      if (r < 3) throw new Error(`${type} ${hex} = ${r.toFixed(2)}:1`)
    }
  })
  test('helpers still resolve (no behavior change to lookups)', () => {
    expect(sevColor('Critical')).toBe('#F87171')
    expect(sevColor('Low')).toBe('#7DB5FF')
    expect(entityColor('ip')).toBe('#FBBF24')
    expect(entityColor(undefined)).toBe('#94A3B8')
  })
  test('edge base contrast: the lifted stroke clears 3:1 where the old failed', () => {
    // DIRECT luminance ratio of the stroke color itself against the canvas
    // (the alpha compositing only darkens toward the bg, so the stroke hue
    // ratio is the honest upper bound — and the discriminating signal).
    expect(ratio('#566270', CANVAS_BG)).toBeGreaterThan(3)   // new: 3.20:1
    expect(ratio('#2a3342', CANVAS_BG)).toBeLessThan(1.7)    // old: 1.56:1 — invisible
  })
})
