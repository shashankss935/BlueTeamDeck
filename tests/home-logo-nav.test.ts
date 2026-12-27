import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
describe('home via logo', () => {
  test('Home removed from menu, brand goes Home, route kept', () => {
    const s = readFileSync('src/components/soc/soc-app.tsx', 'utf8')
    expect(s).toContain("const menuItems = navItems.filter((n) => n.id !== 'home')")
    expect(s).toContain('menuItems.filter((n) => n.group === grp)')
    expect(s).not.toContain("{ id: 'home', label: 'Home', short: 'Home'")
    expect(s).toContain('data-testid="brand-home"')
    expect(s).toContain('aria-label="BlueTeamDeck — go to Home"')
    expect(s).toContain("onClick={() => setView('home')}")
    expect(s).toContain("home: '#/home'")
    expect(s).toContain("view === 'home' ? <HomeView />")
  })
})
