// Screenshot the architecture diagram at 2x scale (300dpi-equivalent) for PDF embedding.
// Per pdf skill SKILL.md "Diagram Generation Strategy": page.screenshot for diagram PNGs.
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 900, height: 560 },
    deviceScaleFactor: 2,
  });
  await page.goto('file://' + path.resolve(__dirname, 'diagram.html'));
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.resolve(__dirname, 'diagram.png') });
  await browser.close();
  console.log('diagram.png written');
})();
