import { chromium } from 'playwright'
// v222 P1 verification shots — changed modules, both themes, 1440 + 390.
const SHOTS = [
  { route: '#/home', name: 'v222-home', themes: ['dark', 'light'] },
  { route: '#/triage', name: 'v222-triage', themes: ['dark', 'light'] },
  { route: '#/dashboard', name: 'v222-command', themes: ['dark', 'light'] },
  { route: '#/mail', name: 'v222-mail', themes: ['dark', 'light'] },
  { route: '#/vulns', name: 'v222-vulns', themes: ['dark', 'light'] },
  { route: '#/network', name: 'v222-network', themes: ['dark', 'light'] },
  { route: '#/detections', name: 'v222-ioa', themes: ['dark'] },
  { route: '#/coldcase', name: 'v222-coldcase', themes: ['dark'] },
  { route: '#/playbooks', name: 'v222-playbooks', themes: ['dark'] },
]
const browser = await chromium.launch({ executablePath: '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell' })
for (const [vp, tag] of [[{ width: 1440, height: 900 }, '1440'], [{ width: 390, height: 844 }, '390']]) {
  const page = await browser.newPage({ viewport: vp })
  for (const s of SHOTS) {
    for (const theme of s.themes) {
      await page.goto(`http://localhost:3000/${s.route}`, { waitUntil: 'domcontentloaded', timeout: 90000 })
      await page.evaluate((t) => { try { localStorage.setItem('theme', t); localStorage.setItem('soc-tour-done', '1') } catch {} }, theme)
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 90000 })
      await page.waitForTimeout(4500)
      const path = `/tmp/render/${s.name}-${theme}-${tag}.png`
      await page.screenshot({ path })
      console.log('shot', path)
    }
  }
  // mobile: only the key trio
  await page.close()
}
await browser.close()
console.log('DONE')
