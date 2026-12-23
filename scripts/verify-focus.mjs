import { chromium } from 'playwright'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://localhost:3000/#/home', { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.waitForTimeout(4000)
const before = await page.evaluate(() => ({
  railVisible: !!document.querySelector('aside.rail-wrap') && getComputedStyle(document.querySelector('aside.rail-wrap')).display !== 'none',
  shell: document.querySelector('[data-shell]')?.getAttribute('data-shell'),
}))
await page.click('[title*="Focus mode"]')
await page.waitForTimeout(600)
const after = await page.evaluate(() => ({
  railVisible: !!document.querySelector('aside.rail-wrap') && getComputedStyle(document.querySelector('aside.rail-wrap')).display !== 'none',
  shell: document.querySelector('[data-shell]')?.getAttribute('data-shell'),
  banner: document.querySelector('.kbd-sd')?.textContent ?? 'MISSING',
}))
// Escape exits
await page.keyboard.press('Escape')
await page.waitForTimeout(600)
const exited = await page.evaluate(() => ({
  shell: document.querySelector('[data-shell]')?.getAttribute('data-shell'),
  railVisible: !!document.querySelector('aside.rail-wrap') && getComputedStyle(document.querySelector('aside.rail-wrap')).display !== 'none',
}))
console.log(JSON.stringify({ before, after, exited }, null, 2))
await browser.close()
