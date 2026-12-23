// Diagnostic: is the LIGHT theme actually applying? Compare body class + a known token.
const { chromium } = require('playwright')
const BASE = 'http://127.0.0.1:3000'
;(async () => {
  const browser = await chromium.launch()
  for (const theme of ['dark', 'light']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await ctx.newPage()
    await page.addInitScript((t) => { try { localStorage.setItem('theme', t) } catch {} }, theme)
    await page.goto(BASE + '/#/sigma', { waitUntil: 'load' })
    await page.waitForTimeout(2500)
    const info = await page.evaluate(() => {
      const el = document.querySelector('section span[class*="text-sd-sec"]')
      const probe = document.querySelector('h1')
      return {
        htmlClass: document.documentElement.className,
        lsTheme: localStorage.getItem('theme'),
        targetColor: el ? getComputedStyle(el).color : null,
        targetClass: el ? el.className : null,
        h1Color: probe ? getComputedStyle(probe).color : null,
        bodyBg: getComputedStyle(document.body).backgroundColor,
      }
    })
    console.log(theme, JSON.stringify(info))
    await ctx.close()
  }
  await browser.close()
})().catch((e) => { console.error(e); process.exit(1) })
