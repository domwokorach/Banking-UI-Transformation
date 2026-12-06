// Usage: node tools/shoot.js <page> <width> <out.png> [height]  - full-page screenshot of a demo page.
const { chromium } = require('@playwright/test');
(async () => {
  const [page, width, out, height] = process.argv.slice(2);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: +width, height: +(height || 900) } });
  const p = await ctx.newPage();
  const errors = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(`http://localhost:4173/${page}`);
  await p.waitForLoadState('networkidle');
  await p.screenshot({ path: out, fullPage: true });
  console.log('errors:', errors);
  await browser.close();
})();
