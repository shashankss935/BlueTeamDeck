// v58 visual check — the sidebar "Alert volume" Segmented control now has
// FIVE tiers (calm/normal/busy/advance/storm) inside a w-52 sidebar; verify
// it renders without overflow and Advance is the active pill. Also grabs the
// dashboard engine pill (should read Advance, not Normal).
import { chromium } from 'playwright'

const b = await chromium.launch({ args: ['--no-sandbox'] })
const page = await b.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.waitForTimeout(6000) // engine socket + first status (networkidle never settles: 1s poll)

const sidebar = page.locator('aside[aria-label="Navigation"]')
const seg = sidebar.locator('[role="group"]')
const segCount = await seg.count()
let report = `segmented-groups=${segCount}`
if (segCount > 0) {
  const box = await seg.first().boundingBox()
  const asideBox = await sidebar.boundingBox()
  const opts = await seg.first().locator('button').allTextContents()
  report += ` options=[${opts.join('|')}] box.w=${box ? Math.round(box.width) : 'none'} aside.w=${asideBox ? Math.round(asideBox.width) : 'none'}`
  // overflow = control wider than its sidebar padding box
  if (box && asideBox) report += ` overflow=${box.right > asideBox.right + 1 ? 'YES' : 'no'}`
}
const pills = await sidebar.locator('text=/advance/i').count()
report += ` advance-mentions=${pills}`
const dash = await page.locator('text=/engine intensity/i').first().textContent().catch(() => null)
report += ` dash-pill="${dash ? dash.trim().replace(/\s+/g, ' ').slice(0, 80) : 'none'}"`

await page.screenshot({ path: '/tmp/render/v58-sidebar.png', fullPage: false })
console.log(report)
console.log('pageerrors=' + (errors.length ? errors.join(' ; ') : 'none'))
await b.close()
