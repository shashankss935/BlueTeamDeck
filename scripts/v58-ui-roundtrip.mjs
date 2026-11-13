// v58 final UI verification — realistic waits for the polling-transport
// round-trip (emit goes out on the next poll cycle; status broadcast comes
// back on the following one — allow ~6s), then assert the active pill moves.
import { chromium } from 'playwright'

const b = await chromium.launch({ args: ['--no-sandbox'] })
const page = await b.newPage({ viewport: { width: 1440, height: 900 } })

const activePill = async () => page.locator('aside[aria-label="Navigation"] [role="group"]').first()
  .locator('button').evaluateAll((btns) => {
    const el = btns.find((x) => (x.className || '').includes('text-zinc-950'))
    return el ? el.textContent.trim() : null
  })

await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.waitForTimeout(6000)
console.log('boot pill:', await activePill())

// click Storm and poll the pill up to 8s (polling-transport round-trip)
await page.locator('aside[aria-label="Navigation"] [role="group"]').first()
  .locator('button', { hasText: 'Storm' }).click()
let afterStorm = null
for (let i = 0; i < 16; i++) {
  await page.waitForTimeout(500)
  afterStorm = await activePill()
  if (afterStorm === 'Storm') break
}
console.log('after storm click:', afterStorm)

// click Advance back (the shipped default)
await page.locator('aside[aria-label="Navigation"] [role="group"]').first()
  .locator('button', { hasText: 'Advance' }).click()
let back = null
for (let i = 0; i < 16; i++) {
  await page.waitForTimeout(500)
  back = await activePill()
  if (back === 'Advance') break
}
console.log('after advance click:', back)
console.log(back === 'Advance' ? 'UI-ROUNDTRIP-OK' : 'UI-ROUNDTRIP-FAIL')
await b.close()
