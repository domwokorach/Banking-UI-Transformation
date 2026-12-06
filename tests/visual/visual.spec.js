// Visual regression: pixel snapshots of each page at three viewports (baselines created with --update-snapshots).
const { test, expect } = require('../support/fixtures');

const VIEWPORTS = { mobile: { width: 375, height: 800 }, tablet: { width: 820, height: 1000 }, desktop: { width: 1280, height: 900 } };
const PAGES = [
  ['entry', 'index.html'],
  ['dashboard', 'dashboard.html'],
  ['statement', 'statement.html'],
];

for (const [name, file] of PAGES) {
  for (const [vp, size] of Object.entries(VIEWPORTS)) {
    test(`${name} @ ${vp}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(file);
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`${name}-${vp}.png`, { fullPage: true, maxDiffPixelRatio: 0.002 });
    });
  }
}
