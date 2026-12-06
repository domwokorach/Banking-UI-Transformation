// Performance budgets, measured against the production build (vite build → vite preview).
// Lighthouse scores are produced separately by `npm run lighthouse`.
const { test, expect } = require('@playwright/test');
const { PAGES, open } = require('../support/helpers');

const BUDGET = { totalKB: 700, jsKB: 60, cssKB: 40, cls: 0.05 };

for (const p of PAGES.slice(0, 3)) {
  test.describe(p.name, () => {
    test('stays within transfer-size budgets', async ({ page }) => {
      const pending = [];
      const sizes = { total: 0, js: 0, css: 0 };
      page.on('response', (r) => {
        pending.push(
          r
            .body()
            .then((b) => {
              sizes.total += b.length;
              if (/\.js(\?|$)/.test(r.url())) sizes.js += b.length;
              if (/\.css(\?|$)/.test(r.url())) sizes.css += b.length;
            })
            .catch(() => {}),
        );
      });
      await open(page, p.path);
      await Promise.all(pending);
      expect(sizes.total / 1024, 'total KB').toBeLessThan(BUDGET.totalKB);
      expect(sizes.js / 1024, 'JS KB').toBeLessThan(BUDGET.jsKB);
      expect(sizes.css / 1024, 'CSS KB').toBeLessThan(BUDGET.cssKB);
    });

    test('has no significant cumulative layout shift', async ({ page }) => {
      await page.addInitScript(() => {
        window.__cls = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await open(page, p.path);
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => window.__cls)).toBeLessThan(BUDGET.cls);
    });
  });
}
