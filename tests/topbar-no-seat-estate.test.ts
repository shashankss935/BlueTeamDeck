import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
describe('topbar', () => {
  test('seat/estate dropdowns removed, logic kept', () => {
    const s = readFileSync('src/components/soc/soc-app.tsx', 'utf8')
    expect(s).not.toContain('Mixed seat')
    expect(s).not.toContain('All estates')
    expect(s).toContain('seatMode')
    expect(s).toContain('estateMode')
  })
})
