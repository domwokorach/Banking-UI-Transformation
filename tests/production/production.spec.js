// Runs against the production build (`vite build` → dist/, served by `vite preview` on :4174).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { PAGES, watch, open } = require('../support/helpers');

const DIST = path.join(__dirname, '..', '..', 'dist');

test.describe('dist/ contents', () => {
  test('contains all three pages, hashed bundles, data, icons and fonts; no source maps', () => {
    for (const f of [
      'index.html',
      'entry.html',
      'engineering-demo.html',
      'dashboard.html',
      'statement.html',
      'data/accounts.json',
      'data/transactions.json',
      'data/notifications.json',
      'assets/icons/sprite.svg',
      'assets/images/meridian-banner.svg',
      'assets/images/meridian-mark.svg',
    ]) {
      expect(fs.existsSync(path.join(DIST, f)), f).toBe(true);
    }
    const files = fs.readdirSync(path.join(DIST, 'assets'));
    expect(files.some((f) => /^main-.+\.js$/.test(f))).toBe(true);
    expect(files.some((f) => /^main-.+\.css$/.test(f))).toBe(true);
    expect(files.filter((f) => f.endsWith('.map'))).toEqual([]);
  });
  test('built output has no localhost URLs, test hooks, secrets or third-party brands', () => {
    const all = (d) =>
      fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(path.join(d, e.name)) : [path.join(d, e.name)]));
    const bad = [];
    for (const f of all(DIST).filter((f) => /\.(html|js|css|json|svg)$/.test(f))) {
      const t = fs.readFileSync(f, 'utf8');
      if (/localhost|127\.0\.0\.1|lloyds|sourceMappingURL|console\.log/i.test(t)) bad.push(path.relative(DIST, f));
      if (/(api[_-]?key|secret|token)\s*[:=]\s*["'][^"']{8,}/i.test(t)) bad.push(`secret: ${path.relative(DIST, f)}`);
    }
    expect(bad).toEqual([]);
  });
});

for (const p of PAGES) {
  test(`built ${p.name} runs cleanly: no errors, 404s or external requests`, async ({ page }) => {
    const log = watch(page);
    await open(page, p.path);
    expect(log.errors).toEqual([]);
    expect(log.failed).toEqual([]);
    expect(log.external).toEqual([]);
    const brokenImgs = await page.$$eval('img', (is) => is.filter((i) => !i.complete || !i.naturalWidth).map((i) => i.src));
    expect(brokenImgs).toEqual([]);
    await expect(page.locator('.demo-badge').first()).toBeVisible();
  });
}

test('built app is fully functional: accounts render, transfer works, statement paginates, mobile menu opens', async ({ page }) => {
  await open(page, 'dashboard.html');
  await expect(page.locator('.account')).toHaveCount(3);
  await page.locator('.account').first().getByRole('button', { name: 'Make a transfer' }).click();
  await page.getByLabel('Amount (£)').fill('10');
  await page.getByRole('button', { name: /Confirm/ }).click();
  await expect(page.locator('.account__balance').first()).toContainText('£820.00');
  await open(page, 'statement.html');
  await expect(page.locator('.pager__status')).toHaveText(/Page 1 of/);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.locator('[data-menu-toggle]').click();
  await expect(page.locator('#primary-nav')).toBeVisible();
});

test('static assets are served with correct content types and cacheable hashed names', async ({ request }) => {
  const html = await (await request.get('index.html')).text();
  const css = html.match(/href="\.?\/?(assets\/[^"]+\.css)"/)?.[1];
  expect(css).toBeTruthy();
  const r = await request.get(css);
  expect(r.headers()['content-type']).toContain('text/css');
  expect(css).toMatch(/-[\w-]{8}\.css$/);
});
