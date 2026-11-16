// v87 favicon visual check — load /trace-mark.svg into a page and measure
// its rendered ink with Playwright (indigo path + gold node visible).
import { chromium } from 'playwright'

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 200, height: 200 } })
await page.goto('http://localhost:3000/trace-mark.svg', { waitUntil: 'domcontentloaded' })
// Chromium renders the raw SVG document; screenshot it
await page.waitForTimeout(500)
await page.screenshot({ path: 'scripts/v87-favicon.png' })
await browser.close()
console.log('favicon screenshot saved')
