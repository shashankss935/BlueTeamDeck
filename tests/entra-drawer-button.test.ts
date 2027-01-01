import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

const triage = readFileSync('src/components/soc/triage-view.tsx', 'utf8')
const shell = readFileSync('src/components/soc/soc-app.tsx', 'utf8')
const panel = readFileSync('src/components/soc/entra-investigation-panel.tsx', 'utf8')
const directoryHome = readFileSync('src/components/soc/entra-directory-home.tsx', 'utf8')

describe('Identity Vault drawer entry points', () => {
  test('Alert Triage header has a clear Identity Vault button', () => {
    expect(triage).toContain('data-entra-button')
    expect(triage).toContain('> Identity Vault')
    expect(triage).toContain('aria-haspopup="dialog"')
  })

  test('button opens a left-side drawer with the workbench', () => {
    expect(triage).toContain('data-entra-drawer')
    expect(triage).toContain('inset-y-0 left-0')
    expect(triage).toContain('<EntraInvestigationPanel alert={selected}')
    expect(triage).toContain('guided={guided}')
  })

  test('left sidebar also has an Identity Vault button', () => {
    expect(shell).toContain('data-entra-sidebar-button')
    expect(shell).toContain("setView('triage')")
    expect(shell).toContain('btd:open-entra')
    expect(shell).toContain('>Identity Vault<')
  })

  test('Identity Vault uses the premium search-first design', () => {
    expect(directoryHome).toContain('data-vault-hero')
    expect(directoryHome).toContain('data-vault-empty')
    expect(directoryHome).toContain('vault-avatar')
    expect(triage).toContain('vault-drawer')
    expect(triage).toContain('Close Identity Vault')
  })

  test('visible Identity Vault UI does not use the Microsoft product name', () => {
    for (const source of [triage, shell, panel, directoryHome]) {
      expect(source).not.toContain('Entra ID')
      expect(source).not.toContain('Microsoft Entra')
    }
    expect(directoryHome).toContain('Identity Vault')
    expect(panel).toContain('<span>Identity Vault</span>')
  })
})
