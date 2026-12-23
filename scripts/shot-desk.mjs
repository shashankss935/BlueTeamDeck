import { chromium } from 'playwright'
const shots = [
  { url: 'http://localhost:3000/#/home', name: 'dark-home', theme: 'dark' },
  { url: 'http://localhost:3000/#/triage', name: 'dark-triage', theme: 'dark' },
  { url: 'http://localhost:3000/#/command', name: 'dark-command', theme: 'dark' },
  { url: 'http://localhost:3000/#/home', name: 'light-home', theme: 'light' },
]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
for (const s of shots) {
  await page.goto(s.url, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.evaluate((t) => localStorage.setItem('theme', t), s.theme)
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForTimeout(4000)
  await page.screenshot({ path: `/tmp/render/${s.name}.png` })
  console.log('shot', s.name)
}
await browser.close()
