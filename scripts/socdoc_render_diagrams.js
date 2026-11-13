// Render the two SOC-engine diagrams to PNG @2x via Playwright.
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
  const file = 'file://' + path.resolve('/home/z/my-project/scripts/socdoc_diagrams.html');
  await page.goto(file, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  for (const name of ['architecture', 'pipeline']) {
    const el = page.locator(`#d1[data-name="${name}"], #d2[data-name="${name}"]`);
    await el.screenshot({ path: `/home/z/my-project/scripts/assets/${name}.png` });
    console.log('saved', name);
  }
  await browser.close();
})();
