// Screenshot the architecture diagram at 2x for print quality (300dpi equivalent).
// Per pdf skill SKILL.md "Diagram Generation Strategy": Playwright screenshot is the
// sanctioned pipeline for diagrams embedded as sub-elements in a ReportLab document.
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 900, height: 700 } });
  await page.goto('file://' + path.resolve(__dirname, 'architecture.html'));
  await page.waitForTimeout(400);
  const el = await page.$('#cv');
  await el.screenshot({ path: path.resolve(__dirname, 'architecture.png') });
  await browser.close();
  console.log('architecture.png written');
})();
