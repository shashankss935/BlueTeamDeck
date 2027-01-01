import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

describe('workflow desk placement', () => {
  test('removed from sidebar menu, accessed from Incident Room, deep link kept', () => {
    const app = readFileSync('src/components/soc/soc-app.tsx', 'utf8')
    const incidents = readFileSync('src/components/soc/incidents-view.tsx', 'utf8')
    expect(app).not.toContain('href="/workflow"')
    expect(app).not.toContain('Workflow Desk')
    expect(incidents).toContain('href="/workflow"')
    expect(incidents).toContain('Workflow Desk')
  })
})
