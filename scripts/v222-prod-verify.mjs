import { chromium } from 'playwright'
const EXE = '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell'
const results = []
const ok = (name, pass, detail = '') => { results.push(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`) }

const browser = await chromium.launch({ executablePath: EXE })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('soc-tour-done', '1')
    localStorage.setItem('btd-last-view', 'vulns')
  } catch {}
})
const page = await ctx.newPage()

async function openRoute(route) {
  await page.goto(`https://blueteamdeck.vercel.app/${route}`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 90_000 }).catch(() => {})
  await page.waitForTimeout(5000)
}
async function svgAttrs() {
  return await page.evaluate(() => {
    const out = []
    for (const el of document.querySelectorAll('.recharts-wrapper svg *')) {
      out.push(el.getAttribute('stroke') || '', el.getAttribute('fill') || '', el.getAttribute('stopColor') || '')
    }
    return out.filter(Boolean)
  })
}

// ---------- Home ----------
await openRoute('#/home')
const cont = await page.locator('button:has-text("Continue:")').count()
ok('home.continue-chip', cont === 1, `found ${cont}`)
const donow = await page.locator('[data-testid="do-now-panel"] ol > li').count()
ok('home.do-now-cap-3', donow > 0 && donow <= 3, `${donow} items`)

// ---------- Triage ----------
await openRoute('#/triage')
const rows = await page.locator('[data-alert-row]').count()
ok('triage.queue-rows-present', rows > 0, `${rows} rows`)
const sevBadges = await page.locator('[data-alert-row] .sev-chip').count()
const riskChips = await page.locator('[data-alert-row] span[title*="Risk score"]').count()
const middot = await page.locator('[data-alert-row] span[title*="Owned by"]').count()
ok('triage.severity-signal', sevBadges >= rows, `${sevBadges}/${rows}`)
ok('triage.risk-signal', riskChips >= rows, `${riskChips}/${rows}`)
ok('triage.tier-demoted-to-tooltip', middot > 0, `${middot} meta fragments`)

// ---------- Command ----------
await openRoute('#/dashboard')
const boardChip = await page.locator('[data-testid="board-guide"] span[title*="SLA"]').count()
ok('command.board-tooltip-chip', boardChip === 1, `${boardChip}`)
const cmdAttrs = await svgAttrs()
ok('command.charts-rendered', cmdAttrs.length > 10, `${cmdAttrs.length} attrs`)
const neonRe = /^#(4D9FFF|8A7CF6|F87171|34d399|34D399|fb923c|fbbf24|EF4444|f97316|f59e0b|10b981)/i
ok('command.no-neon-chart-colors', cmdAttrs.every((s) => !neonRe.test(s)), '')
ok('command.token-strokes-present', cmdAttrs.some((s) => s.includes('var(--')), '')

// ---------- Vulns ----------
await openRoute('#/vulns')
const vulnAttrs = await svgAttrs()
const vulnNeonRe = /^#(fbbf24|ef4444|f97316|f59e0b|FBBF24|EF4444|F97316|F59E0B)/i
ok('vulns.charts-rendered', vulnAttrs.length > 10, `${vulnAttrs.length} attrs`)
ok('vulns.no-raw-hex-chart', vulnAttrs.every((s) => !vulnNeonRe.test(s)), '')
ok('vulns.token-chart', vulnAttrs.some((s) => s.includes('var(--')), '')
const trendWidth = await page.evaluate(() => {
  const panels = Array.from(document.querySelectorAll('.glass-card'))
  const p = panels.find((x) => x.textContent.includes('Open exposures — 30 day trend'))
  if (!p) return { ratio: 0 }
  const w = p.querySelector('.recharts-wrapper')?.getBoundingClientRect().width || 0
  const path = p.querySelector('.recharts-area path')?.getBoundingClientRect().width || 0
  return { ratio: w ? path / w : 0 }
})
ok('vulns.trend-fills-chart-width', trendWidth.ratio >= 0.75, `path/wrapper = ${trendWidth.ratio.toFixed(2)}`)

// ---------- Network ----------
await openRoute('#/network')
const netAttrs = await svgAttrs()
ok('network.charts-rendered', netAttrs.length > 10, `${netAttrs.length} attrs`)
ok('network.no-neon', netAttrs.every((s) => !/^#(4D9FFF|8A7CF6|FBBF24)/i.test(s)), '')
ok('network.cobalt-series', netAttrs.some((s) => s.includes('var(--color-sd-cobalt')), '')

// ---------- Mail ----------
await openRoute('#/mail')
let msgBtn = null
for (const t of ['Re:', 'Invoice', 'Your', 'Urgent', 'FW:', 'Update', 'Action']) {
  const c = await page.locator(`button:has-text("${t}")`).count()
  if (c > 0) { msgBtn = page.locator(`button:has-text("${t}")`).first(); break }
}
let opened = false
if (msgBtn) { try { await msgBtn.click({ timeout: 10_000 }); opened = true } catch {} }
await page.waitForTimeout(3500)
const pills = await page.locator('[data-soc-guide="mail.auth-strip"] span[title^="SPF"], [data-soc-guide="mail.auth-strip"] span[title^="DKIM"], [data-soc-guide="mail.auth-strip"] span[title^="DMARC"]').count()
ok('mail.auth-strip-3-pills', pills === 3, `${pills} pills (opened=${opened})`)
const drill = await page.locator('[data-soc-guide="mail.auth-strip"] button:has-text("drill-down in Analysis")').count()
ok('mail.auth-drill-link', drill === 1, `${drill}`)

// ---------- Cold cases ----------
await openRoute('#/coldcase')
const noCases = await page.locator('text=No cold cases yet').count()
if (noCases > 0) {
  ok('coldcase.empty-state-honest', true, 'archive empty on dev seed — card probe N/A')
} else {
  const factLine = await page.locator('[data-soc-guide="coldcase.shelf"] p[title]').count()
  ok('coldcase.fact-line', factLine > 0, `${factLine} cards`)
}
const boiler = await page.locator('text=never dispositioned before it slid out').count()
ok('coldcase.boilerplate-gone', boiler === 0)

// ---------- Playbooks ----------
await openRoute('#/playbooks')
let started = false
// open the first library runbook cover, then check the step list
const cover = page.locator('[data-pb-cover]').first()
try { await cover.click({ timeout: 10_000 }); started = true } catch { /* library render race */ }
await page.waitForTimeout(2500)
const nextUp = await page.locator('span:has-text("next up")').count()
ok('playbooks.next-up-state', nextUp >= 1, `${nextUp} chips (runbook opened: ${started})`)

// ---------- IOA ----------
await openRoute('#/detections')
const ioaAttrs = await svgAttrs()
ok('ioa.charts-rendered', ioaAttrs.length > 5, `${ioaAttrs.length} attrs`)
ok('ioa.no-raw-chart-hex', ioaAttrs.every((s) => !/^#(f59e0b|10b981|F59E0B|10B981)/i.test(s)), '')
ok('ioa.mint-verified-token', ioaAttrs.some((s) => s.includes('var(--sev-verified)') || s.includes('var(--color-sd-mint') || s.includes('var(--color-sd-cobalt')), '')

// ---------- Light theme ----------
await page.evaluate(() => { try { localStorage.setItem('theme', 'light') } catch {} })
await openRoute('#/vulns')
const isLight = await page.evaluate(() => !document.documentElement.classList.contains('dark'))
const lightAttrs = await svgAttrs()
ok('light-theme-renders-charts', isLight && lightAttrs.length > 5, `light=${isLight}, ${lightAttrs.length} attrs`)
await page.evaluate(() => { try { localStorage.setItem('theme', 'dark') } catch {} })

await browser.close()
console.log(results.join('\n'))
const fails = results.filter((r) => r.startsWith('FAIL')).length
console.log(`\n${results.length - fails}/${results.length} PASS`)
process.exit(fails ? 1 : 0)
