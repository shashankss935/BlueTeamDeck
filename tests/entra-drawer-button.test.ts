import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

const triage = readFileSync('src/components/soc/triage-view.tsx', 'utf8')
const shell = readFileSync('src/components/soc/soc-app.tsx', 'utf8')

describe('Entra ID drawer entry points', () => {
  test('Alert Triage header has a clear Entra ID button', () => {
    expect(triage).toContain('data-entra-button')
    expect(triage).toContain('> Entra ID')
    expect(triage).toContain('aria-haspopup="dialog"')
  })

  test('button opens a left-side drawer with the workbench', () => {
    expect(triage).toContain('data-entra-drawer')
    expect(triage).toContain('inset-y-0 left-0')
    expect(triage).toContain('<EntraInvestigationPanel alert={selected}')
    expect(triage).toContain('guided={guided}')
  })

  test('left sidebar also has an Entra ID button', () => {
    expect(shell).toContain('data-entra-sidebar-button')
    expect(shell).toContain("setView('triage')")
    expect(shell).toContain('btd:open-entra')
  })
})
