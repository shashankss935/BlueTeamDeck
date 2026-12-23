// BATCH 12 DOM verification — computed styles + structure assertions
import { chromium } from 'playwright'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://localhost:3000/#/home', { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.waitForTimeout(4500)

const checks = await page.evaluate(() => {
  const cs = (sel, prop) => { const el = document.querySelector(sel); return el ? getComputedStyle(el)[prop] : 'MISSING' }
  const root = document.documentElement
  const dark = root.classList.contains('dark')
  return {
    htmlDarkClass: dark,
    bodyBg: cs('body', 'backgroundColor'),
    railBtnCount: document.querySelectorAll('.rail-btn').length,
    railNumbers: Array.from(document.querySelectorAll('.rail-btn .rn')).slice(0, 4).map((e) => e.textContent),
    navgroupLabels: Array.from(document.querySelectorAll('.navgroup')).map((e) => e.textContent),
    xpRing: !!document.querySelector('.xp-ring'),
    rateSpark: !!document.querySelector('.spark-draw'),
    enginePill: document.querySelector('button.rounded-full')?.textContent?.trim() ?? 'MISSING',
    contextbar: !!document.querySelector('[aria-label="Case context bar"]'),
    seatSelect: !!document.querySelector('[aria-label="Seat mode"]'),
    eyebrow: document.querySelector('.eyebrow')?.textContent ?? 'MISSING',
    focusBtn: !!document.querySelector('[aria-pressed][title*="Focus mode"]'),
    brandColors: cs('.rail-btn', 'color'),
  }
})
console.log(JSON.stringify(checks, null, 2))
await browser.close()
