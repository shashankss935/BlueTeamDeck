import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * v91c regression guard: `.glass-modal` must NEVER declare `position`.
 *
 * It is unlayered CSS, so a `position` there beats Tailwind's layered
 * `.fixed` utility in the cascade and demotes Radix sheets/dialogs to
 * in-flow elements at the end of the document — the drawer renders below
 * the fold behind its own overlay ("blank screen" bug the user hit on the
 * Vulnerability Management finding detail). Fixed-position hosts already
 * anchor the ::after glass rim, so the class needs no position.
 */
describe('glass material vs Tailwind utilities', () => {
  const css = readFileSync(resolve(import.meta.dir, '../src/app/globals.css'), 'utf8')

  test('.glass-modal rule declares no position', () => {
    const m = css.match(/\.glass-modal\s*\{([^}]*)\}/)
    expect(m).not.toBeNull()
    expect(m![1]).not.toMatch(/position\s*:/)
  })

  test('SheetContent keeps its fixed positioning utility', () => {
    const src = readFileSync(resolve(import.meta.dir, '../src/components/ui/sheet.tsx'), 'utf8')
    expect(src).toMatch(/"glass-modal [^"]*\bfixed\b/)
  })

  test('DialogContent keeps its fixed positioning utility', () => {
    const src = readFileSync(resolve(import.meta.dir, '../src/components/ui/dialog.tsx'), 'utf8')
    expect(src).toMatch(/"glass-modal [^"]*\bfixed\b/)
  })
})
