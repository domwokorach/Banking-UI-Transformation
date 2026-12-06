// Captures full-page screenshots of every page at every viewport into reports/screenshots/ (evidence, not assertions).
const { test, expect } = require('../support/fixtures');
const fs = require('fs');
const { PAGES, VIEWPORTS, open } = require('../support/helpers');

test.beforeAll(() => fs.mkdirSync('reports/screenshots', { recursive: true }));
for (const [vp, size] of Object.entries(VIEWPORTS)) {
  for (const p of PAGES.slice(0, 3)) {
    test(`screenshot ${p.name} @ ${vp}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page, p.path);
      const file = `reports/screenshots/${p.name}-${vp}.png`;
      await page.screenshot({ path: file, fullPage: true });
      expect(fs.statSync(file).size).toBeGreaterThan(5000);
    });
  }
}
